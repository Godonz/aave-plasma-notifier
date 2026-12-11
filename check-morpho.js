const fs = require('fs');
const path = require('path');
const { updateBreachStats } = require('./breach-tracker');

// 1. Load Configurations from config.json (Single Source of Truth) or Environment Variables
const CONFIG_FILE = path.join(__dirname, 'config.json');
let config = {};
try {
  if (fs.existsSync(CONFIG_FILE)) {
    config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
  }
} catch (err) {
  console.warn("Could not read config.json:", err.message);
}

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const SEND_ALWAYS = process.env.SEND_ALWAYS === 'true';
const TRACK_BREACH_ONLY = process.env.TRACK_BREACH_ONLY === 'true';
const BREACH_STATS_FILE = path.join(__dirname, 'breach-stats-morpho.json');

const UTILIZATION_THRESHOLD = parseFloat(
  config.morphoUtilizationThreshold !== undefined ? config.morphoUtilizationThreshold : (process.env.MORPHO_UTILIZATION_THRESHOLD || '94.0')
);
const CHECK_INTERVAL_MINUTES = parseFloat(
  config.checkIntervalMinutes !== undefined ? config.checkIntervalMinutes : (process.env.CHECK_INTERVAL_MINUTES || '40')
);

const VAULT_ADDRESS = (process.env.MORPHO_VAULT_ADDRESS || config.morphoVaultAddress || '0xeE8F4eC5672F09119b96Ab6fB59C27E1b7e44b61').toLowerCase();
const CHAIN_ID = parseInt(process.env.MORPHO_CHAIN_ID || config.morphoChainId || '8453');

function formatMillions(value) {
  return (value / 1000000.0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
}

async function fetchWithRetry(url, options, retries = 3, delayMs = 5000) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
      }
      
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const text = await response.text();
        throw new Error(`Invalid response format (expected JSON, got: ${contentType}). Content preview: ${text.slice(0, 100)}`);
      }

      return await response.json();
    } catch (err) {
      console.warn(`Request failed (attempt ${i + 1}/${retries}): ${err.message}`);
      if (i === retries - 1) throw err;
      console.log(`Waiting ${delayMs / 1000}s before retrying...`);
      await new Promise(resolve => setTimeout(resolve, delayMs));
    }
  }
}

async function getVaultData() {
  const query = `
  {
    vaultByAddress(address: "${VAULT_ADDRESS}", chainId: ${CHAIN_ID}) {
      address
      name
      symbol
      asset {
        decimals
      }
      state {
        totalAssets
        apy
        allocation {
          supplyAssets
          supplyCap
          market {
            lltv
            collateralAsset {
              symbol
            }
            loanAsset {
              symbol
              decimals
            }
            state {
              supplyAssets
              borrowAssets
              utilization
              supplyApy
            }
          }
        }
      }
    }
  }
  `;

  console.log(`Querying Morpho API for vault allocations: ${VAULT_ADDRESS} on chain ${CHAIN_ID}...`);
  const payload = await fetchWithRetry("https://api.morpho.org/graphql", {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query })
  });

  if (payload.errors) {
    throw new Error(`GraphQL Error: ${payload.errors[0].message}`);
  }

  const vault = payload.data.vaultByAddress;
  if (!vault) {
    throw new Error(`Vault not found for address ${VAULT_ADDRESS}`);
  }

  const decimals = vault.asset.decimals;
  const totalAssets = Number(vault.state.totalAssets) / Math.pow(10, decimals);
  const vaultApy = vault.state.apy * 100;

  const allocations = [];
  if (vault.state.allocation) {
    for (const alloc of vault.state.allocation) {
      const supplyAssets = Number(alloc.supplyAssets) / Math.pow(10, decimals);
      const supplyCap = Number(alloc.supplyCap) / Math.pow(10, decimals);
      
      // Skip allocations that have zero assets and no collateral (e.g. idle placeholder)
      if (supplyAssets === 0 && (!alloc.market || !alloc.market.collateralAsset)) {
        continue;
      }

      const collateralSymbol = alloc.market && alloc.market.collateralAsset 
        ? alloc.market.collateralAsset.symbol 
        : 'USDC (Idle)';
      
      const loanSymbol = alloc.market && alloc.market.loanAsset ? alloc.market.loanAsset.symbol : 'USDC';
      const marketDecimals = alloc.market && alloc.market.loanAsset ? alloc.market.loanAsset.decimals : decimals;

      let marketSupply = 0;
      let marketBorrow = 0;
      let marketUtilization = 0;
      let marketSupplyApy = 0;

      if (alloc.market && alloc.market.state) {
        const div = Math.pow(10, marketDecimals);
        marketSupply = Number(alloc.market.state.supplyAssets) / div;
        marketBorrow = Number(alloc.market.state.borrowAssets) / div;
        marketUtilization = (alloc.market.state.utilization || 0) * 100;
        marketSupplyApy = (alloc.market.state.supplyApy || 0) * 100;
      }

      allocations.push({
        collateralSymbol,
        loanSymbol,
        supplyAssets,
        supplyCap,
        marketSupply,
        marketBorrow,
        marketUtilization,
        marketSupplyApy
      });
    }
  }

  return {
    name: vault.name,
    symbol: vault.symbol,
    totalAssets,
    vaultApy,
    allocations
  };
}

const HISTORY_FILE = path.join(__dirname, 'history-morpho.json');
const ALERT_STATE_FILE = path.join(__dirname, 'alert-state.json');

function loadAlertState() {
  try {
    if (fs.existsSync(ALERT_STATE_FILE)) {
      return JSON.parse(fs.readFileSync(ALERT_STATE_FILE, 'utf8'));
    }
  } catch (err) {
    console.warn("Failed to load alert-state.json:", err.message);
  }
  return { lastAaveAlertTime: 0, lastMorphoAlertTime: 0 };
}

function saveAlertState(state) {
  try {
    fs.writeFileSync(ALERT_STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
    console.log("Updated alert-state.json saved.");
  } catch (err) {
    console.error("Failed to save alert-state.json:", err.message);
  }
}

function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    }
  } catch (err) {
    console.warn("Failed to load history-morpho.json:", err.message);
  }
  return [];
}

function saveHistory(history) {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
    console.log("Updated history-morpho.json saved.");
  } catch (err) {
    console.error("Failed to save history-morpho.json:", err.message);
  }
}

function getDaysAgoEntry(history, daysAgo) {
  if (!history || history.length === 0) return null;
  const todayStr = new Date().toISOString().slice(0, 10);
  const pastEntries = history.filter(e => e.date < todayStr).sort((a, b) => new Date(a.date) - new Date(b.date));
  
  if (pastEntries.length === 0) return null;

  const today = new Date(todayStr);

  for (let i = pastEntries.length - 1; i >= 0; i--) {
    const entryDate = new Date(pastEntries[i].date);
    const diffDays = Math.round((today - entryDate) / (1000 * 60 * 60 * 24));
    if (daysAgo === 1 && (diffDays === 1 || diffDays === 2)) {
      return pastEntries[i];
    }
    if (daysAgo === 7 && (diffDays >= 6 && diffDays <= 8)) {
      return pastEntries[i];
    }
  }

  if (daysAgo === 1 && pastEntries.length > 0) {
    return pastEntries[pastEntries.length - 1];
  }
  if (daysAgo === 7 && pastEntries.length >= 7) {
    return pastEntries[pastEntries.length - 7];
  }

  return null;
}

function formatComparison(currentVal, pastVal, unit = '%') {
  if (pastVal === undefined || pastVal === null || isNaN(pastVal)) return '';
  const diff = currentVal - pastVal;
  const absFormatted = Math.abs(diff).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + unit;
  
  if (diff > 0) {
    return ` (+${absFormatted})`;
  } else if (diff < 0) {
    return ` (-${absFormatted})`;
  } else {
    return ` (0.00${unit})`;
  }
}

async function sendTelegramAlert(data, primaryAlloc, isBreached) {
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.warn("Skipping telegram notification: Token or Chat ID not configured.");
    return;
  }

  let assetsStr = formatMillions(data.totalAssets);
  let vaultApyStr = data.vaultApy.toFixed(2) + '%';
  let utilStr = primaryAlloc ? primaryAlloc.marketUtilization.toFixed(2) + '%' : '';

  if (SEND_ALWAYS && !isBreached) {
    const history = loadHistory();
    const curAssetsM = data.totalAssets / 1e6;
    const curApy = data.vaultApy;
    const curUtil = primaryAlloc ? primaryAlloc.marketUtilization : 0;

    const yest = getDaysAgoEntry(history, 1);

    const diffAssets1 = yest ? formatComparison(curAssetsM, yest.totalAssetsM, 'M') : '';
    const diffApy1 = yest ? formatComparison(curApy, yest.vaultApy, '%') : '';
    const diffUtil1 = (yest && primaryAlloc) ? formatComparison(curUtil, yest.utilization, '%') : '';

    assetsStr += `${diffAssets1}`;
    vaultApyStr += `${diffApy1}`;
    if (primaryAlloc) {
      utilStr += `${diffUtil1}`;
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    const existingIndex = history.findIndex(h => h.date === todayStr);
    const todayRecord = {
      date: todayStr,
      vaultApy: Number(curApy.toFixed(2)),
      totalAssetsM: Number(curAssetsM.toFixed(2)),
      utilization: Number(curUtil.toFixed(2))
    };

    if (existingIndex >= 0) {
      history[existingIndex] = todayRecord;
    } else {
      history.push(todayRecord);
    }
    saveHistory(history);
  }

  const prefix = isBreached
    ? "*[UTILIZATION ALERT]*\nMorpho Base Vault Alert"
    : "*[DAILY STATUS]*\nMorpho Base Vault Status";

  const utilLine = primaryAlloc
    ? `• *Utilization:* ${utilStr}${isBreached ? ' (BREACHED)' : ''}`
    : `• *Utilization:* N/A`;

  const message = `${prefix}\n` +
                  `*Vault:* ${data.name}\n\n` +
                  `*Total Vault Assets:* ${assetsStr}\n` +
                  `*Vault Net APY:* ${vaultApyStr}\n` +
                  `${utilLine}`;

  console.log("Sending Telegram Message:\n", message);

  const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: message,
      parse_mode: 'Markdown'
    })
  });
  
  const resPayload = await response.json();
  if (!resPayload.ok) {
    throw new Error(`Telegram API Error: ${resPayload.description}`);
  }
  console.log("Telegram notification sent successfully!");
}

async function run() {
  console.log("Starting Morpho Vault check...");
  try {
    const data = await getVaultData();
    console.log(`Vault: ${data.name} (${data.symbol})`);
    console.log(`Total Assets: ${formatMillions(data.totalAssets)}`);
    console.log(`Vault APY: ${data.vaultApy.toFixed(2)}%`);
    console.log("Allocations found:", data.allocations.length);

    // Find the allocation with the largest supply assets (excluding idle USDC)
    let primaryAlloc = null;
    for (const alloc of data.allocations) {
      if (alloc.collateralSymbol === 'USDC (Idle)') continue;
      if (!primaryAlloc || alloc.supplyAssets > primaryAlloc.supplyAssets) {
        primaryAlloc = alloc;
      }
    }

    if (primaryAlloc) {
      console.log(`Largest Allocated Market: ${primaryAlloc.collateralSymbol}/${primaryAlloc.loanSymbol}`);
      console.log(`- Utilization: ${primaryAlloc.marketUtilization.toFixed(2)}% (Threshold: ${UTILIZATION_THRESHOLD.toFixed(2)}%)`);
      console.log(`- Vault Allocation: ${formatMillions(primaryAlloc.supplyAssets)}`);

      updateBreachStats(BREACH_STATS_FILE, 'morpho', primaryAlloc.marketUtilization);

      if (TRACK_BREACH_ONLY) {
        console.log("Updated Morpho breach stats only (no Telegram notification sent).");
        return;
      }

      const isBreached = primaryAlloc.marketUtilization >= UTILIZATION_THRESHOLD;
      if (isBreached) {
        if (!SEND_ALWAYS) {
          const alertState = loadAlertState();
          const now = Date.now();
          const lastAlert = alertState.lastMorphoAlertTime || 0;
          const elapsedMinutes = (now - lastAlert) / (1000 * 60);

          if (elapsedMinutes < CHECK_INTERVAL_MINUTES) {
            console.log(`[ALERT COOLDOWN] Morpho breached (${primaryAlloc.marketUtilization.toFixed(2)}% >= ${UTILIZATION_THRESHOLD.toFixed(2)}%), but last alert was sent ${elapsedMinutes.toFixed(1)}m ago (Cooldown interval is ${CHECK_INTERVAL_MINUTES}m). Skipping notification.`);
            return;
          }

          console.log("Utilization threshold breached in the primary market!");
          await sendTelegramAlert(data, primaryAlloc, true);
          alertState.lastMorphoAlertTime = now;
          saveAlertState(alertState);
        } else {
          await sendTelegramAlert(data, primaryAlloc, true);
        }
      } else if (SEND_ALWAYS) {
        console.log("Sending forced daily status update...");
        await sendTelegramAlert(data, primaryAlloc, false);
      } else {
        console.log("Primary market utilization is within safe limits. No action needed.");
      }
    } else {
      console.log("No active allocated markets found to monitor.");
      if (SEND_ALWAYS) {
        await sendTelegramAlert(data, null, false);
      }
    }
  } catch (error) {
    console.error("Execution failed:", error);
    process.exit(1);
  }
}

run();
