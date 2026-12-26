document.addEventListener('DOMContentLoaded', () => {
  const configForm = document.getElementById('config-form');
  const advancedBtn = document.getElementById('advanced-btn');
  const advancedPanel = document.getElementById('advanced-panel');
  const advancedArrow = document.getElementById('advanced-arrow');
  const testPlasmaBtn = document.getElementById('test-plasma-btn');
  const testMonadBtn = document.getElementById('test-monad-btn');
  const testAlertBtn = document.getElementById('test-alert-btn');
  const testMorphoBtn = document.getElementById('test-morpho-btn');
  
  const tokenInput = document.getElementById('telegramBotToken');
  const toggleTokenBtn = document.getElementById('toggle-token-btn');
  const githubTokenInput = document.getElementById('githubToken');
  const toggleGithubTokenBtn = document.getElementById('toggle-github-token-btn');

  // Default values
  const DEFAULTS = {
    telegramBotToken: '',
    telegramChatId: '',
    githubToken: '',
    utilizationThreshold: 94.0,
    checkIntervalMinutes: 40,

    // Plasma Defaults
    plasmaRpcUrl: 'https://rpc.plasma.to',
    plasmaAssetAddress: '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
    plasmaPoolAddress: '0x925a2A7214Ed92428B5b1B090F80b25700095e12',
    plasmaDataProviderAddress: '0xf2D6E38B407e31E7E7e4a16E6769728b76c7419F',

    // Monad Defaults
    monadRpcUrl: 'https://rpc.monad.xyz',
    monadAssetAddress: '0xe7cd86e13AC4309349F30B3435a9d337750fC82D',
    monadPoolAddress: '0x69a5F9AD4f96ebf0a0C792dD42a01cC5C0102fef',
    monadDataProviderAddress: '0xB65A68B98274ef7D9a60E0C0747dD1BEc3D32fad',

    // Ethereum Defaults
    rpcUrl: 'https://ethereum-rpc.publicnode.com',
    assetAddress: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    poolAddress: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
    dataProviderAddress: '0x0a16f2FCC0D44FaE41cc54e079281D84A363bECD',
    
    // Morpho Defaults
    morphoUtilizationThreshold: 94.0,
    morphoVaultAddress: '0xeE8F4eC5672F09119b96Ab6fB59C27E1b7e44b61',
    morphoChainId: 8453
  };

  // State
  let settings = { ...DEFAULTS };
  let lastUpdateTime = null;
  let isMorphoAllocExpanded = false;
  let latestMorphoAllocations = null;

  const POOL_CHART_CONFIG = {
    plasma: {
      cardId: 'chart-card-plasma',
      historyFile: 'history-plasma.json',
      valueField: 'totalSupplyM',
      title: 'Total Supply',
      color: '#c084fc',
      dotClass: 'purple',
      gradId: 'chart-grad-plasma'
    },
    monad: {
      cardId: 'chart-card-monad',
      historyFile: 'history-monad.json',
      valueField: 'totalSupplyM',
      title: 'Total Supply',
      color: '#f472b6',
      dotClass: 'pink',
      gradId: 'chart-grad-monad'
    },
    ethereum: {
      cardId: 'chart-card-ethereum',
      historyFile: 'history-aave.json',
      valueField: 'totalSupplyM',
      title: 'Total Supply',
      color: '#38bdf8',
      dotClass: 'blue',
      gradId: 'chart-grad-ethereum'
    },
    morpho: {
      cardId: 'chart-card-morpho',
      historyFile: 'history-morpho.json',
      valueField: 'totalAssetsM',
      title: 'Total Assets (AUM)',
      color: '#34d399',
      dotClass: 'green',
      gradId: 'chart-grad-morpho'
    }
  };

  const TIMEFRAME_DAYS = {
    '1w': 7,
    '1m': 30,
    '6m': 180,
    '1y': 365
  };

  const chartStates = {
    plasma: { timeframe: '1m', history: [], liveM: null, lastRenderKey: '' },
    monad: { timeframe: '1m', history: [], liveM: null, lastRenderKey: '' },
    ethereum: { timeframe: '1m', history: [], liveM: null, lastRenderKey: '' },
    morpho: { timeframe: '1m', history: [], liveM: null, lastRenderKey: '' }
  };

  const POOL_BREACH_CONFIG = {
    ethereum: { paneId: 'breach-pane-ethereum', dotId: 'tab-dot-ethereum', labelId: 'tab-label-ethereum', file: 'breach-stats-aave.json' },
    plasma: { paneId: 'breach-pane-plasma', dotId: 'tab-dot-plasma', labelId: 'tab-label-plasma', file: 'breach-stats-plasma.json' },
    monad: { paneId: 'breach-pane-monad', dotId: 'tab-dot-monad', labelId: 'tab-label-monad', file: 'breach-stats-monad.json' },
    morpho: { paneId: 'breach-pane-morpho', dotId: 'tab-dot-morpho', labelId: 'tab-label-morpho', file: 'breach-stats-morpho.json' }
  };

  const breachStates = {
    ethereum: { stats: null, liveUtil: null },
    plasma: { stats: null, liveUtil: null },
    monad: { stats: null, liveUtil: null },
    morpho: { stats: null, liveUtil: null }
  };

  const NOTES_STORAGE_KEY = 'aave_notifier_pool_notes';
  const NOTES_GITHUB_OWNER = 'Godonz';
  const NOTES_GITHUB_REPO = 'aave-plasma-notifier';
  const NOTES_GITHUB_PATH = 'notes.json';
  const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const POOL_NOTE_META = {
    ethereum: { title: 'โน้ต: Aave V3 USDT (Ethereum)', dotClass: 'blue' },
    plasma: { title: 'โน้ต: Aave V3.5 USDT0 (Plasma)', dotClass: 'purple' },
    monad: { title: 'โน้ต: Aave V3 USDT0 (Monad)', dotClass: 'pink' },
    morpho: { title: 'โน้ต: Morpho USDC Vault (Base)', dotClass: 'green' }
  };

  let poolNotes = { ethereum: [], plasma: [], monad: [], morpho: [] };
  let activeNotePool = null;
  let editingNoteId = null;
  let notesSyncQueue = Promise.resolve();
  let notesLastSyncState = 'idle'; // 'idle' | 'syncing' | 'synced' | 'local-only' | 'error'
  let notesRemoteInitialized = false;

  // Protocol detection warning banner
  if (window.location.protocol === 'file:') {
    showToast('⚠️ Note: You are viewing this file locally. Settings will save in your local browser.', 'success');
  }

  // Toggle advanced section
  advancedBtn.addEventListener('click', () => {
    const isShowing = advancedPanel.classList.toggle('show');
    advancedArrow.style.transform = isShowing ? 'rotate(90deg)' : 'rotate(0deg)';
  });

  // Toggle token password visibility
  toggleTokenBtn.addEventListener('click', () => {
    const type = tokenInput.getAttribute('type') === 'password' ? 'text' : 'password';
    tokenInput.setAttribute('type', type);
    toggleTokenBtn.innerHTML = type === 'text' 
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
  });

  if (toggleGithubTokenBtn && githubTokenInput) {
    toggleGithubTokenBtn.addEventListener('click', () => {
      const type = githubTokenInput.getAttribute('type') === 'password' ? 'text' : 'password';
      githubTokenInput.setAttribute('type', type);
      toggleGithubTokenBtn.innerHTML = type === 'text'
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
    });
  }

  // Toast notification
  function showToast(message, type = 'success') {
    const toast = document.getElementById('toast-banner');
    const toastMsg = document.getElementById('toast-message');
    const toastIcon = document.getElementById('toast-icon');
    
    toast.className = `toast show ${type}`;
    toastMsg.textContent = message;
    
    if (type === 'success') {
      toastIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else {
      toastIcon.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    }
    
    setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }

  // Load configuration from Browser localStorage & GitHub config.json
  async function loadConfig() {
    try {
      const stored = localStorage.getItem('aave_notifier_settings');
      if (stored) {
        settings = { ...DEFAULTS, ...JSON.parse(stored) };
      }

      // Try fetching latest cloud config from repo if online
      try {
        const repoConfigRes = await fetch('https://raw.githubusercontent.com/Godonz/aave-plasma-notifier/main/config.json?cacheBust=' + Date.now());
        if (repoConfigRes.ok) {
          const repoConfig = await repoConfigRes.json();
          if (repoConfig.utilizationThreshold !== undefined) {
            settings.utilizationThreshold = parseFloat(repoConfig.utilizationThreshold);
          }
          if (repoConfig.morphoUtilizationThreshold !== undefined) {
            settings.morphoUtilizationThreshold = parseFloat(repoConfig.morphoUtilizationThreshold);
          }
          if (repoConfig.checkIntervalMinutes !== undefined) {
            settings.checkIntervalMinutes = parseFloat(repoConfig.checkIntervalMinutes);
          }
          
          if (repoConfig.plasmaRpcUrl) settings.plasmaRpcUrl = repoConfig.plasmaRpcUrl;
          if (repoConfig.plasmaAssetAddress) settings.plasmaAssetAddress = repoConfig.plasmaAssetAddress;
          if (repoConfig.plasmaPoolAddress) settings.plasmaPoolAddress = repoConfig.plasmaPoolAddress;
          if (repoConfig.plasmaDataProviderAddress) settings.plasmaDataProviderAddress = repoConfig.plasmaDataProviderAddress;

          if (repoConfig.monadRpcUrl) settings.monadRpcUrl = repoConfig.monadRpcUrl;
          if (repoConfig.monadAssetAddress) settings.monadAssetAddress = repoConfig.monadAssetAddress;
          if (repoConfig.monadPoolAddress) settings.monadPoolAddress = repoConfig.monadPoolAddress;
          if (repoConfig.monadDataProviderAddress) settings.monadDataProviderAddress = repoConfig.monadDataProviderAddress;

          if (repoConfig.rpcUrl) settings.rpcUrl = repoConfig.rpcUrl;
          if (repoConfig.assetAddress) settings.assetAddress = repoConfig.assetAddress;
          if (repoConfig.poolAddress) settings.poolAddress = repoConfig.poolAddress;
          if (repoConfig.dataProviderAddress) settings.dataProviderAddress = repoConfig.dataProviderAddress;
          if (repoConfig.morphoVaultAddress) settings.morphoVaultAddress = repoConfig.morphoVaultAddress;
          if (repoConfig.morphoChainId) settings.morphoChainId = repoConfig.morphoChainId;
        }
      } catch (fetchErr) {
        console.log("Using local settings, remote config fetch skipped:", fetchErr.message);
      }
      
      // Populate inputs
      document.getElementById('telegramBotToken').value = settings.telegramBotToken || '';
      document.getElementById('telegramChatId').value = settings.telegramChatId || '';
      if (document.getElementById('githubToken')) {
        document.getElementById('githubToken').value = settings.githubToken || '';
      }
      document.getElementById('utilizationThreshold').value = settings.utilizationThreshold;
      document.getElementById('checkIntervalMinutes').value = settings.checkIntervalMinutes;
      settings.morphoUtilizationThreshold = settings.utilizationThreshold;

      // Plasma inputs
      if (document.getElementById('plasmaRpcUrl')) document.getElementById('plasmaRpcUrl').value = settings.plasmaRpcUrl;
      if (document.getElementById('plasmaAssetAddress')) document.getElementById('plasmaAssetAddress').value = settings.plasmaAssetAddress;
      if (document.getElementById('plasmaPoolAddress')) document.getElementById('plasmaPoolAddress').value = settings.plasmaPoolAddress;
      if (document.getElementById('plasmaDataProviderAddress')) document.getElementById('plasmaDataProviderAddress').value = settings.plasmaDataProviderAddress;

      // Monad inputs
      if (document.getElementById('monadRpcUrl')) document.getElementById('monadRpcUrl').value = settings.monadRpcUrl;
      if (document.getElementById('monadAssetAddress')) document.getElementById('monadAssetAddress').value = settings.monadAssetAddress;
      if (document.getElementById('monadPoolAddress')) document.getElementById('monadPoolAddress').value = settings.monadPoolAddress;
      if (document.getElementById('monadDataProviderAddress')) document.getElementById('monadDataProviderAddress').value = settings.monadDataProviderAddress;

      // Ethereum inputs
      document.getElementById('rpcUrl').value = settings.rpcUrl;
      document.getElementById('assetAddress').value = settings.assetAddress;
      document.getElementById('poolAddress').value = settings.poolAddress;
      document.getElementById('dataProviderAddress').value = settings.dataProviderAddress;

      // Morpho settings loading
      document.getElementById('morphoVaultAddress').value = settings.morphoVaultAddress;
      document.getElementById('morphoChainId').value = settings.morphoChainId;
      
      console.log("Settings loaded successfully.");
    } catch (err) {
      showToast('Error reading settings: ' + err.message, 'error');
    }
  }

  // GitHub API Sync Helper: updates config.json in repository
  async function syncConfigToGitHub(token, newSettings) {
    const owner = 'Godonz';
    const repo = 'aave-plasma-notifier';
    const path = 'config.json';
    
    // 1. Get current config.json SHA and contents
    const getRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      }
    });

    let sha = null;
    let existingContent = {};
    if (getRes.ok) {
      const data = await getRes.json();
      sha = data.sha;
      try {
        existingContent = JSON.parse(decodeURIComponent(escape(atob(data.content.replace(/\s/g, '')))));
      } catch (e) {}
    }

    const thresholdVal = parseFloat(newSettings.utilizationThreshold);
    const mergedConfig = {
      ...existingContent,
      utilizationThreshold: thresholdVal,
      morphoUtilizationThreshold: thresholdVal,
      checkIntervalMinutes: parseFloat(newSettings.checkIntervalMinutes),
      plasmaRpcUrl: newSettings.plasmaRpcUrl || existingContent.plasmaRpcUrl || 'https://rpc.plasma.to',
      plasmaAssetAddress: newSettings.plasmaAssetAddress || existingContent.plasmaAssetAddress || '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb',
      plasmaPoolAddress: newSettings.plasmaPoolAddress || existingContent.plasmaPoolAddress || '0x925a2A7214Ed92428B5b1B090F80b25700095e12',
      plasmaDataProviderAddress: newSettings.plasmaDataProviderAddress || existingContent.plasmaDataProviderAddress || '0xf2D6E38B407e31E7E7e4a16E6769728b76c7419F',
      monadRpcUrl: newSettings.monadRpcUrl || existingContent.monadRpcUrl || 'https://rpc.monad.xyz',
      monadAssetAddress: newSettings.monadAssetAddress || existingContent.monadAssetAddress || '0xe7cd86e13AC4309349F30B3435a9d337750fC82D',
      monadPoolAddress: newSettings.monadPoolAddress || existingContent.monadPoolAddress || '0x69a5F9AD4f96ebf0a0C792dD42a01cC5C0102fef',
      monadDataProviderAddress: newSettings.monadDataProviderAddress || existingContent.monadDataProviderAddress || '0xB65A68B98274ef7D9a60E0C0747dD1BEc3D32fad',
      rpcUrl: newSettings.rpcUrl || existingContent.rpcUrl || 'https://ethereum-rpc.publicnode.com',
      assetAddress: newSettings.assetAddress || existingContent.assetAddress || '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      poolAddress: newSettings.poolAddress || existingContent.poolAddress || '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
      dataProviderAddress: newSettings.dataProviderAddress || existingContent.dataProviderAddress || '0x0a16f2FCC0D44FaE41cc54e079281D84A363bECD',
      morphoVaultAddress: newSettings.morphoVaultAddress || existingContent.morphoVaultAddress || '0xeE8F4eC5672F09119b96Ab6fB59C27E1b7e44b61',
      morphoChainId: parseInt(newSettings.morphoChainId) || existingContent.morphoChainId || 8453
    };

    const contentBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(mergedConfig, null, 2))));
    const commitMsg = `Update bot config (Pool Limit: ${mergedConfig.utilizationThreshold}%, Interval: ${mergedConfig.checkIntervalMinutes}m)`;

    const putRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message: commitMsg,
        content: contentBase64,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) {
      const err = await putRes.json();
      throw new Error(err.message || 'GitHub API returned error');
    }
  }

  // Save config to Browser localStorage & optionally sync with GitHub
  configForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(configForm);
    const updated = {};
    
    formData.forEach((val, key) => {
      if (key === 'utilizationThreshold' || key === 'checkIntervalMinutes' || key === 'morphoChainId') {
        updated[key] = parseFloat(val);
      } else {
        updated[key] = typeof val === 'string' ? val.trim() : val;
      }
    });

    // Mirror utilizationThreshold to morphoUtilizationThreshold
    updated.morphoUtilizationThreshold = updated.utilizationThreshold;

    try {
      settings = { ...DEFAULTS, ...updated };
      localStorage.setItem('aave_notifier_settings', JSON.stringify(settings));

      const submitBtn = configForm.querySelector('button[type="submit"]');
      const origBtnText = submitBtn.textContent;

      if (settings.githubToken) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Syncing to GitHub...';
        showToast('Saving and syncing to GitHub Cloud...', 'success');

        try {
          await syncConfigToGitHub(settings.githubToken, settings);
          showToast('✅ บันทึกและซิงค์การตั้งค่าไปยัง GitHub เรียบร้อยแล้ว!');
        } catch (syncErr) {
          console.error("Sync error:", syncErr);
          showToast('⚠️ Saved locally, but GitHub sync failed: ' + syncErr.message, 'error');
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = origBtnText;
        }
      } else {
        showToast('💾 Settings saved locally! (Enter GitHub Token above to auto-sync with cloud bot)');
      }

      setNotesSyncStatus(settings.githubToken ? 'synced' : 'local-only');
      if (settings.githubToken && !notesRemoteInitialized && countTotalNotes(poolNotes) > 0) {
        persistPoolNotes('Sync local pool notes to GitHub', { silentToast: true });
      }
      
      refreshAllMetrics();
    } catch (err) {
      showToast('Failed to save settings: ' + err.message, 'error');
    }
  });

  // Client-side JSON-RPC call wrapper
  async function ethCall(rpcUrl, to, data) {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_call',
        params: [{ to, data }, 'latest']
      })
    });
    
    if (!res.ok) {
      throw new Error(`RPC HTTP Error: ${res.status}`);
    }
    
    const payload = await res.json();
    if (payload.error) {
      throw new Error(`RPC Reverted: ${payload.error.message}`);
    }
    return payload.result;
  }

  // Generic Aave V3 Reserve Fetcher
  async function fetchAaveDataGeneric(rpcUrl, assetAddress, dataProviderAddress, poolAddress) {
    const paddedAsset = assetAddress.replace('0x', '').toLowerCase().padStart(64, '0');
    const getReserveDataSelector = '0x35ea6a75' + paddedAsset;

    // 1. Fetch from Data Provider
    const providerResult = await ethCall(rpcUrl, dataProviderAddress, getReserveDataSelector);
    const providerHex = providerResult.replace('0x', '');
    const providerChunks = [];
    for (let i = 0; i < providerHex.length; i += 64) {
      providerChunks.push(BigInt('0x' + providerHex.slice(i, i + 64)));
    }

    if (providerChunks.length < 12) {
      throw new Error(`Unexpected Data Provider size`);
    }

    const totalAToken = providerChunks[2];
    const totalVariableDebt = providerChunks[4];
    const liquidityRate = providerChunks[5];

    // 2. Fetch from Pool Configuration Map
    const poolResult = await ethCall(rpcUrl, poolAddress, getReserveDataSelector);
    const poolHex = poolResult.replace('0x', '');
    const configHex = poolHex.slice(0, 64);
    const configVal = BigInt('0x' + configHex);

    // Extract configuration values
    const decimals = Number((configVal / (2n ** 48n)) % 256n);
    const borrowCap = Number((configVal / (2n ** 80n)) % (2n ** 36n));
    const supplyCap = Number((configVal / (2n ** 116n)) % (2n ** 36n));

    const divisor = Math.pow(10, decimals);
    const totalSupply = Number(totalAToken) / divisor;
    const totalBorrow = Number(totalVariableDebt) / divisor;

    const supplyCapBase = supplyCap * divisor;
    const borrowCapBase = borrowCap * divisor;

    // Supply APY compounded
    const liquidityRateDecimal = Number(liquidityRate) / 1e27;
    const netApy = (Math.pow(1 + liquidityRateDecimal / 31536000, 31536000) - 1) * 100;

    // Utilization
    const utilization = totalSupply > 0 ? (totalBorrow / totalSupply) * 100 : 0.0;

    return {
      netApy,
      utilization,
      totalSupply,
      supplyCap: supplyCapBase,
      totalBorrow,
      borrowCap: borrowCapBase
    };
  }

  async function fetchPlasmaData() {
    return await fetchAaveDataGeneric(
      settings.plasmaRpcUrl,
      settings.plasmaAssetAddress,
      settings.plasmaDataProviderAddress,
      settings.plasmaPoolAddress
    );
  }

  async function fetchMonadData() {
    return await fetchAaveDataGeneric(
      settings.monadRpcUrl,
      settings.monadAssetAddress,
      settings.monadDataProviderAddress,
      settings.monadPoolAddress
    );
  }

  async function fetchAaveData() {
    return await fetchAaveDataGeneric(
      settings.rpcUrl,
      settings.assetAddress,
      settings.dataProviderAddress,
      settings.poolAddress
    );
  }

  // Query Morpho Vault allocations from Morpho GraphQL API
  async function fetchMorphoData() {
    const query = `
    {
      vaultByAddress(address: "${settings.morphoVaultAddress.toLowerCase()}", chainId: ${parseInt(settings.morphoChainId)}) {
        address
        name
        symbol
        asset {
          decimals
        }
        state {
          totalAssets
          apy
          fee
          allocation {
            supplyAssets
            supplyCap
            market {
              marketId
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

    const res = await fetch("https://api.morpho.org/graphql", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    });

    const payload = await res.json();
    if (payload.errors) {
      throw new Error(payload.errors[0].message);
    }

    const vault = payload.data.vaultByAddress;
    if (!vault) {
      throw new Error(`Vault not found`);
    }

    const decimals = vault.asset.decimals;
    const totalAssets = Number(vault.state.totalAssets) / Math.pow(10, decimals);
    const netApy = vault.state.apy * 100;
    const fee = vault.state.fee * 100;

    const allocations = [];
    if (vault.state.allocation) {
      for (const alloc of vault.state.allocation) {
        const supplyAssets = Number(alloc.supplyAssets) / Math.pow(10, decimals);
        const supplyCap = Number(alloc.supplyCap) / Math.pow(10, decimals);
        
        if (supplyAssets === 0 && (!alloc.market || !alloc.market.collateralAsset)) {
          continue;
        }

        const collateralSymbol = alloc.market && alloc.market.collateralAsset 
          ? alloc.market.collateralAsset.symbol 
          : 'USDC (Idle)';
        
        const loanSymbol = alloc.market && alloc.market.loanAsset ? alloc.market.loanAsset.symbol : 'USDC';
        const marketDecimals = alloc.market && alloc.market.loanAsset ? alloc.market.loanAsset.decimals : decimals;
        const marketId = alloc.market ? alloc.market.marketId : null;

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
          marketSupplyApy,
          marketId
        });
      }
    }

    return {
      name: vault.name,
      symbol: vault.symbol,
      totalAssets,
      netApy,
      fee,
      allocations
    };
  }

  // Format helper to Millions
  function formatM(val) {
    if (val === undefined || val === null || isNaN(val)) return '--M';
    const num = val / 1000000.0;
    return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
  }

  function formatCap(val) {
    if (val === undefined || val === null || isNaN(val)) return '--M';
    if (val === 0 || val >= 1e12) return 'No Cap';
    return formatM(val);
  }

  const MORPHO_CHAIN_NAMES = {
    1: 'ethereum',
    8453: 'base',
    137: 'polygon'
  };

  function getExpandHintLabel(remainingCount, hasHiddenBreach) {
    if (isMorphoAllocExpanded) {
      return 'Show less';
    }
    return `${hasHiddenBreach ? '⚠️ ' : ''}+${remainingCount} more`;
  }

  function updateMorphoExpandUI(remainingCount, hasHiddenBreach) {
    const largestRow = document.querySelector('#morpho-allocations-list .allocation-row.largest');
    const extraContainer = document.querySelector('#morpho-allocations-list .allocations-extra');
    const hintText = document.querySelector('#morpho-allocations-list .alloc-expand-text');
    const hintBadge = document.querySelector('#morpho-allocations-list .alloc-expand-hint');

    if (largestRow) {
      largestRow.setAttribute('aria-expanded', String(isMorphoAllocExpanded));
    }
    if (extraContainer) {
      extraContainer.classList.toggle('expanded', isMorphoAllocExpanded);
    }
    if (hintText) {
      hintText.textContent = getExpandHintLabel(remainingCount, hasHiddenBreach);
    }
    if (hintBadge) {
      hintBadge.classList.toggle('has-warning', !isMorphoAllocExpanded && hasHiddenBreach);
    }
  }

  function toggleMorphoAllocations() {
    if (!latestMorphoAllocations || latestMorphoAllocations.length <= 1) return;
    isMorphoAllocExpanded = !isMorphoAllocExpanded;
    const remainingCount = latestMorphoAllocations.length - 1;
    const hasHiddenBreach = latestMorphoAllocations
      .slice(1)
      .some(a => a.collateralSymbol !== 'USDC (Idle)' && a.marketUtilization >= settings.morphoUtilizationThreshold);
    updateMorphoExpandUI(remainingCount, hasHiddenBreach);
  }

  function createAllocationRow(alloc, chainName, options = {}) {
    const { isLargest = false, remainingCount = 0, hasHiddenBreach = false } = options;
    const isBreached = alloc.collateralSymbol !== 'USDC (Idle)' && alloc.marketUtilization >= settings.morphoUtilizationThreshold;

    const item = document.createElement('div');
    let rowClass = 'allocation-row';
    if (isBreached) rowClass += ' error';
    if (isLargest) rowClass += ' largest';
    if (isLargest && remainingCount > 0) {
      rowClass += ' expandable';
      item.setAttribute('role', 'button');
      item.setAttribute('tabindex', '0');
      item.setAttribute('aria-expanded', String(isMorphoAllocExpanded));
      item.title = 'Click to show/hide other allocations';
      item.addEventListener('click', (e) => {
        if (e.target.closest('.alloc-link-btn')) return;
        toggleMorphoAllocations();
      });
      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleMorphoAllocations();
        }
      });
    }
    item.className = rowClass;

    const label = document.createElement('div');
    label.className = 'allocation-label';
    const symbolClass = alloc.collateralSymbol.toLowerCase().replace(/[^a-z0-9]/g, '');

    const leftGroup = document.createElement('div');
    leftGroup.className = 'alloc-left';

    const badge = document.createElement('span');
    badge.className = `token-badge token-${symbolClass}`;
    badge.textContent = alloc.collateralSymbol;
    leftGroup.appendChild(badge);

    if (alloc.marketId) {
      const link = document.createElement('a');
      link.href = `https://app.morpho.org/${chainName}/market/${alloc.marketId}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'alloc-link-btn';
      link.title = `Open ${alloc.collateralSymbol} Market on Morpho`;
      link.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
      leftGroup.appendChild(link);
    }

    const sizeSpan = document.createElement('span');
    sizeSpan.className = 'alloc-size';
    sizeSpan.textContent = formatM(alloc.supplyAssets);

    label.appendChild(leftGroup);
    label.appendChild(sizeSpan);

    const footer = document.createElement('div');
    footer.className = 'allocation-footer';

    const val = document.createElement('span');
    val.className = 'allocation-util';
    if (alloc.collateralSymbol === 'USDC (Idle)') {
      val.textContent = 'Idle';
      val.style.color = 'var(--text-muted)';
    } else {
      val.textContent = `${alloc.marketUtilization.toFixed(1)}%`;
    }
    footer.appendChild(val);

    if (isLargest && remainingCount > 0) {
      const hint = document.createElement('span');
      hint.className = `alloc-expand-hint${!isMorphoAllocExpanded && hasHiddenBreach ? ' has-warning' : ''}`;
      hint.innerHTML = `
        <span class="alloc-expand-text">${getExpandHintLabel(remainingCount, hasHiddenBreach)}</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
      `;
      footer.appendChild(hint);
    }

    item.appendChild(label);
    item.appendChild(footer);
    return item;
  }

  function renderMorphoAllocations(allocations) {
    const listContainer = document.getElementById('morpho-allocations-list');
    const headerLabel = document.getElementById('morpho-alloc-header');
    if (!listContainer) return;

    listContainer.innerHTML = '';

    if (!allocations || allocations.length === 0) {
      latestMorphoAllocations = [];
      if (headerLabel) headerLabel.classList.remove('alloc-header-clickable');
      listContainer.innerHTML = '<div class="alloc-empty">No active allocations</div>';
      return;
    }

    const sorted = [...allocations].sort((a, b) => b.supplyAssets - a.supplyAssets);
    latestMorphoAllocations = sorted;

    const chainName = MORPHO_CHAIN_NAMES[parseInt(settings.morphoChainId)] || 'base';
    const remaining = sorted.slice(1);
    const hasHiddenBreach = remaining.some(
      a => a.collateralSymbol !== 'USDC (Idle)' && a.marketUtilization >= settings.morphoUtilizationThreshold
    );

    if (headerLabel) {
      headerLabel.classList.toggle('alloc-header-clickable', remaining.length > 0);
    }

    // Show the single largest underlying allocation by default
    listContainer.appendChild(createAllocationRow(sorted[0], chainName, {
      isLargest: true,
      remainingCount: remaining.length,
      hasHiddenBreach
    }));

    // Collapsible section for the remaining underlying allocations
    if (remaining.length > 0) {
      const extraWrapper = document.createElement('div');
      extraWrapper.className = `allocations-extra${isMorphoAllocExpanded ? ' expanded' : ''}`;

      const extraInner = document.createElement('div');
      extraInner.className = 'allocations-extra-inner';
      remaining.forEach((alloc) => {
        extraInner.appendChild(createAllocationRow(alloc, chainName));
      });

      extraWrapper.appendChild(extraInner);
      listContainer.appendChild(extraWrapper);
    }
  }

  function formatChartAxisVal(millions, span) {
    if (millions >= 1000) {
      const billions = millions / 1000;
      const decimals = span < 300 ? 2 : 1;
      return `${billions.toFixed(decimals)}B`;
    }
    const decimals = span < 12 ? 1 : 0;
    return `${millions.toFixed(decimals)}M`;
  }

  function formatChartFullVal(millions) {
    if (millions >= 1000) {
      return `${(millions / 1000).toFixed(2)}B`;
    }
    return `${millions.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
  }

  function formatChartDelta(diff, pct) {
    const sign = diff > 0 ? '+' : diff < 0 ? '-' : '';
    const absM = Math.abs(diff);
    const valStr = absM >= 1000
      ? `${(absM / 1000).toFixed(2)}B`
      : `${absM.toFixed(1)}M`;
    return `${sign}${valStr} (${sign}${Math.abs(pct).toFixed(1)}%)`;
  }

  function formatChartAxisDate(ms, tf) {
    const d = new Date(ms);
    if (tf === '1w') {
      return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' });
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  }

  function formatChartTooltipDate(dateStr) {
    const d = new Date(`${dateStr}T00:00:00Z`);
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
  }

  // Fritsch-Carlson monotone cubic spline so the line is smooth without overshooting peaks/valleys
  function buildMonotonePath(points) {
    const n = points.length;
    if (n === 0) return '';
    if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    if (n === 2) {
      return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
    }

    const d = [];
    for (let i = 0; i < n - 1; i++) {
      const dx = points[i + 1].x - points[i].x;
      d.push(dx > 0 ? (points[i + 1].y - points[i].y) / dx : 0);
    }

    const m = new Array(n).fill(0);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    }

    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) {
        m[i] = 0;
        m[i + 1] = 0;
      } else {
        const a = m[i] / d[i];
        const b = m[i + 1] / d[i];
        const mag = a * a + b * b;
        if (mag > 9) {
          const tau = 3 / Math.sqrt(mag);
          m[i] = tau * a * d[i];
          m[i + 1] = tau * b * d[i];
        }
      }
    }

    let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < n - 1; i++) {
      const dx = (points[i + 1].x - points[i].x) / 3;
      const c1x = points[i].x + dx;
      const c1y = points[i].y + m[i] * dx;
      const c2x = points[i + 1].x - dx;
      const c2y = points[i + 1].y - m[i + 1] * dx;
      path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${points[i + 1].x.toFixed(1)} ${points[i + 1].y.toFixed(1)}`;
    }
    return path;
  }

  function getChartSeries(poolKey) {
    const cfg = POOL_CHART_CONFIG[poolKey];
    const state = chartStates[poolKey];
    const byDate = new Map();

    for (const entry of state.history) {
      if (!entry || !entry.date) continue;
      const val = Number(entry[cfg.valueField]);
      if (!isNaN(val)) {
        byDate.set(entry.date, val);
      }
    }

    if (state.liveM !== null && !isNaN(state.liveM)) {
      const todayStr = new Date().toISOString().slice(0, 10);
      byDate.set(todayStr, Number(state.liveM.toFixed(2)));
    }

    const allPoints = Array.from(byDate.entries())
      .map(([date, val]) => ({
        date,
        ms: Date.parse(`${date}T00:00:00Z`),
        val
      }))
      .sort((a, b) => a.ms - b.ms);

    if (allPoints.length === 0) return [];

    const days = TIMEFRAME_DAYS[state.timeframe] || 30;
    const latestMs = allPoints[allPoints.length - 1].ms;
    const cutoffMs = latestMs - (days - 1) * 86400000;
    const filtered = allPoints.filter(p => p.ms >= cutoffMs);
    return filtered.length > 0 ? filtered : allPoints.slice(-1);
  }

  function bindChartHover(plotArea, plotPoints, cfg) {
    const hoverLine = plotArea.querySelector('.chart-hover-line');
    const hoverDot = plotArea.querySelector('.chart-hover-dot');
    const tooltip = plotArea.querySelector('.chart-tooltip');
    const tooltipDate = plotArea.querySelector('.chart-tooltip-date');
    const tooltipVal = plotArea.querySelector('.chart-tooltip-val');
    if (!hoverLine || !hoverDot || !tooltip || plotPoints.length === 0) return;

    const showAtClientX = (clientX) => {
      const rect = plotArea.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const targetX = ratio * 1000;

      let nearest = plotPoints[0];
      let minDist = Math.abs(nearest.x - targetX);
      for (let i = 1; i < plotPoints.length; i++) {
        const dist = Math.abs(plotPoints[i].x - targetX);
        if (dist < minDist) {
          minDist = dist;
          nearest = plotPoints[i];
        }
      }

      const leftPct = nearest.x / 10;
      const topPct = nearest.y / 3;

      hoverLine.style.display = 'block';
      hoverLine.style.left = `${leftPct}%`;

      hoverDot.style.display = 'block';
      hoverDot.style.left = `${leftPct}%`;
      hoverDot.style.top = `${topPct}%`;
      hoverDot.style.background = cfg.color;
      hoverDot.style.boxShadow = `0 0 10px ${cfg.color}`;

      tooltipDate.textContent = formatChartTooltipDate(nearest.date);
      tooltipVal.textContent = nearest.val >= 1000
        ? `${formatChartFullVal(nearest.val)} (${nearest.val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M)`
        : formatChartFullVal(nearest.val);

      tooltip.style.display = 'block';
      const clampedX = Math.max(14, Math.min(86, leftPct));
      tooltip.style.left = `${clampedX}%`;
      if (nearest.y < 115) {
        tooltip.style.top = `calc(${topPct}% + 14px)`;
        tooltip.style.transform = 'translate(-50%, 0)';
      } else {
        tooltip.style.top = `${topPct}%`;
        tooltip.style.transform = 'translate(-50%, -118%)';
      }
    };

    const hideHover = () => {
      hoverLine.style.display = 'none';
      hoverDot.style.display = 'none';
      tooltip.style.display = 'none';
    };

    plotArea.addEventListener('mousemove', (e) => showAtClientX(e.clientX));
    plotArea.addEventListener('mouseleave', hideHover);
    plotArea.addEventListener('touchstart', (e) => {
      if (e.touches[0]) showAtClientX(e.touches[0].clientX);
    }, { passive: true });
    plotArea.addEventListener('touchmove', (e) => {
      if (e.touches[0]) showAtClientX(e.touches[0].clientX);
    }, { passive: true });
    plotArea.addEventListener('touchend', hideHover);
  }

  function renderSupplyChart(poolKey, force = false) {
    const cfg = POOL_CHART_CONFIG[poolKey];
    const state = chartStates[poolKey];
    const card = document.getElementById(cfg.cardId);
    if (!card) return;

    const series = getChartSeries(poolKey);
    const tf = state.timeframe;
    const renderKey = `${tf}|${series.map(p => `${p.date}:${p.val.toFixed(2)}`).join(',')}`;
    if (!force && state.lastRenderKey === renderKey) return;
    state.lastRenderKey = renderKey;

    if (series.length === 0) {
      card.innerHTML = '<div class="chart-empty">No history recorded yet</div>';
      return;
    }

    const values = series.map(p => p.val);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const avgVal = values.reduce((acc, v) => acc + v, 0) / values.length;

    let yMin;
    let yMax;
    if (maxVal === minVal) {
      const pad = Math.max(maxVal * 0.04, 1);
      yMin = Math.max(0, minVal - pad);
      yMax = maxVal + pad;
    } else {
      const effectiveSpan = Math.max(maxVal - minVal, maxVal * 0.015);
      const mid = (minVal + maxVal) / 2;
      yMin = Math.max(0, mid - effectiveSpan * 0.62);
      yMax = mid + effectiveSpan * 0.62;
    }
    const ySpan = Math.max(0.01, yMax - yMin);
    const yMid = (yMin + yMax) / 2;

    const PLOT_TOP = 18;
    const PLOT_BOTTOM = 282;
    const valToY = (v) => PLOT_BOTTOM - ((v - yMin) / ySpan) * (PLOT_BOTTOM - PLOT_TOP);

    const tMin = series[0].ms;
    const tMax = series[series.length - 1].ms;
    const plotPoints = series.map(p => ({
      ...p,
      x: tMax > tMin ? ((p.ms - tMin) / (tMax - tMin)) * 1000 : 500,
      y: valToY(p.val)
    }));

    const avgY = valToY(avgVal);
    const avgTopPct = Math.max(10, Math.min(88, avgY / 3));

    const firstVal = series[0].val;
    const lastVal = series[series.length - 1].val;
    const diff = lastVal - firstVal;
    const pct = firstVal > 0 ? (diff / firstVal) * 100 : 0;
    const deltaClass = diff > 0.01 ? 'pos' : diff < -0.01 ? 'neg' : '';
    const deltaHTML = series.length >= 2
      ? `<span class="chart-delta ${deltaClass}">${formatChartDelta(diff, pct)}</span>`
      : '';

    const linePath = plotPoints.length >= 2 ? buildMonotonePath(plotPoints) : '';
    const areaPath = plotPoints.length >= 2
      ? `${linePath} L ${plotPoints[plotPoints.length - 1].x.toFixed(1)} 300 L ${plotPoints[0].x.toFixed(1)} 300 Z`
      : '';

    const tfButtonsHTML = ['1w', '1m', '6m', '1y']
      .map(key => `<button type="button" class="chart-tf-btn${tf === key ? ' active' : ''}" data-tf="${key}">${key}</button>`)
      .join('');

    let xLabelsHTML = '';
    if (tMax === tMin) {
      xLabelsHTML = `<span>${formatChartAxisDate(tMin, tf)}</span>`;
    } else {
      const steps = 3;
      const seen = new Set();
      const labels = [];
      for (let i = 0; i <= steps; i++) {
        const ms = tMin + ((tMax - tMin) * i) / steps;
        const text = formatChartAxisDate(ms, tf);
        if (!seen.has(text) || i === steps) {
          seen.add(text);
          labels.push(`<span>${text}</span>`);
        }
      }
      xLabelsHTML = labels.join('');
    }

    const latestPt = plotPoints[plotPoints.length - 1];

    card.innerHTML = `
      <div class="chart-header">
        <div class="chart-title-wrap">
          <span class="chart-dot ${cfg.dotClass}"></span>
          <span class="chart-title">${cfg.title}</span>
          ${deltaHTML}
        </div>
        <div class="chart-timeframes">${tfButtonsHTML}</div>
      </div>
      <div class="chart-body">
        <div class="chart-y-axis">
          <span>${formatChartAxisVal(yMax, ySpan)}</span>
          <span>${formatChartAxisVal(yMid, ySpan)}</span>
          <span>${formatChartAxisVal(yMin, ySpan)}</span>
        </div>
        <div class="chart-plot-area">
          <svg class="chart-svg" viewBox="0 0 1000 300" preserveAspectRatio="none">
            <defs>
              <linearGradient id="${cfg.gradId}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${cfg.color}" stop-opacity="0.28"></stop>
                <stop offset="100%" stop-color="${cfg.color}" stop-opacity="0.01"></stop>
              </linearGradient>
            </defs>
            <line x1="0" y1="${PLOT_TOP}" x2="1000" y2="${PLOT_TOP}" stroke="rgba(255,255,255,0.05)" stroke-width="1" vector-effect="non-scaling-stroke"></line>
            <line x1="0" y1="150" x2="1000" y2="150" stroke="rgba(255,255,255,0.05)" stroke-width="1" vector-effect="non-scaling-stroke"></line>
            <line x1="0" y1="${PLOT_BOTTOM}" x2="1000" y2="${PLOT_BOTTOM}" stroke="rgba(255,255,255,0.06)" stroke-width="1" vector-effect="non-scaling-stroke"></line>
            <line x1="0" y1="${avgY.toFixed(1)}" x2="1000" y2="${avgY.toFixed(1)}" stroke="rgba(255,255,255,0.28)" stroke-width="1.2" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"></line>
            ${areaPath ? `<path d="${areaPath}" fill="url(#${cfg.gradId})"></path>` : ''}
            ${linePath ? `<path d="${linePath}" fill="none" stroke="${cfg.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"></path>` : ''}
          </svg>
          <div class="chart-avg-pill" style="top: ${avgTopPct.toFixed(1)}%">Avg ${formatChartFullVal(avgVal)}</div>
          <div class="chart-live-dot" style="left: ${(latestPt.x / 10).toFixed(2)}%; top: ${(latestPt.y / 3).toFixed(2)}%; background: ${cfg.color}; box-shadow: 0 0 8px ${cfg.color};"></div>
          <div class="chart-hover-line"></div>
          <div class="chart-hover-dot"></div>
          <div class="chart-tooltip">
            <div class="chart-tooltip-date"></div>
            <div class="chart-tooltip-val"></div>
          </div>
        </div>
      </div>
      <div class="chart-x-axis">${xLabelsHTML}</div>
    `;

    card.querySelectorAll('.chart-tf-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTf = btn.dataset.tf;
        if (nextTf && chartStates[poolKey].timeframe !== nextTf) {
          chartStates[poolKey].timeframe = nextTf;
          renderSupplyChart(poolKey, true);
        }
      });
    });

    const plotArea = card.querySelector('.chart-plot-area');
    if (plotArea) {
      bindChartHover(plotArea, plotPoints, cfg);
    }
  }

  async function loadAllPoolHistories() {
    await Promise.all(
      Object.entries(POOL_CHART_CONFIG).map(async ([poolKey, cfg]) => {
        try {
          const res = await fetch(`./${cfg.historyFile}?t=${Date.now()}`);
          if (res.ok) {
            const rows = await res.json();
            if (Array.isArray(rows)) {
              chartStates[poolKey].history = rows;
            }
          }
        } catch (err) {
          console.warn(`Failed to load ${cfg.historyFile}:`, err);
        }
        renderSupplyChart(poolKey);
      })
    );
  }

  const BKK_OFFSET_MS = 7 * 3600 * 1000;
  const BKK_MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function getBkkMonthStartMs(year, monthIndex) {
    return Date.UTC(year, monthIndex, 1) - BKK_OFFSET_MS;
  }

  function formatBkkDate(ms, includeYear = false) {
    const d = new Date(ms + BKK_OFFSET_MS);
    const base = `${BKK_MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
    return includeYear ? `${base}, ${d.getUTCFullYear()}` : base;
  }

  function formatBkkMonthYear(ms) {
    const d = new Date(ms + BKK_OFFSET_MS);
    return `${BKK_MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }

  function formatBkkDateTime(ms) {
    const d = new Date(ms + BKK_OFFSET_MS);
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${formatBkkDate(ms)} ${hh}:${mm}`;
  }

  function formatDurationShort(mins) {
    if (mins < 60) return '';
    if (mins >= 1440) {
      const days = Math.floor(mins / 1440);
      const remHours = Math.floor((mins % 1440) / 60);
      return remHours > 0 ? `(${days}d ${remHours}h)` : `(${days}d)`;
    }
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `(${h}h ${m}m)` : `(${h}h)`;
  }

  function buildThreeMonthBreachSummary(stats, liveUtil, nowMs = Date.now()) {
    const startedMs = stats && stats.trackingStartedAt ? Date.parse(stats.trackingStartedAt) : nowMs;
    const safeStartMs = Number.isNaN(startedMs) ? nowMs : startedMs;

    const nowShifted = new Date(nowMs + BKK_OFFSET_MS);
    const curYear = nowShifted.getUTCFullYear();
    const curMonth = nowShifted.getUTCMonth();

    const startShifted = new Date(safeStartMs + BKK_OFFSET_MS);
    const firstMonthStart = Math.min(
      getBkkMonthStartMs(curYear, curMonth),
      getBkkMonthStartMs(startShifted.getUTCFullYear(), startShifted.getUTCMonth())
    );

    const intervals = [];
    if (stats && Array.isArray(stats.events)) {
      for (const ev of stats.events) {
        const s = Date.parse(ev.start);
        const e = Date.parse(ev.end);
        if (!Number.isNaN(s) && !Number.isNaN(e) && e >= s) {
          intervals.push({
            threshold: Number(ev.threshold),
            startMs: s,
            endMs: e,
            minutes: typeof ev.minutes === 'number' ? ev.minutes : Math.max(1, Math.round((e - s) / 60000)),
            peakUtil: Number(ev.peakUtil || ev.threshold),
            isActive: false
          });
        }
      }
    }

    const activeFlags = { 94: false, 96: false };
    if (stats && stats.active) {
      for (const th of [94, 96]) {
        const entry = stats.active[String(th)];
        if (entry && entry.start) {
          const s = Date.parse(entry.start);
          const lastSeen = Date.parse(entry.lastSeen || entry.start);
          if (!Number.isNaN(s)) {
            const safeLastSeen = Number.isNaN(lastSeen) ? s : lastSeen;
            const stillAbove = liveUtil === null || liveUtil >= th;
            const endMs = stillAbove ? Math.max(s, nowMs) : Math.max(s, safeLastSeen);
            const livePeak = liveUtil !== null && liveUtil >= th ? liveUtil : th;
            const peakUtil = Math.max(Number(entry.peakUtil || th), livePeak);
            activeFlags[th] = stillAbove;
            intervals.push({
              threshold: th,
              startMs: s,
              endMs,
              minutes: Math.max(1, Math.round((endMs - s) / 60000)),
              peakUtil: Number(peakUtil.toFixed(2)),
              isActive: stillAbove
            });
          }
        }
      }
    }

    const months = [];
    let total3m94Raw = 0;
    let total3m96Raw = 0;

    for (let m = 0; m < 3; m++) {
      const mStart = getBkkMonthStartMs(curYear, curMonth - m);
      if (m > 0 && mStart < firstMonthStart) break;
      const mEnd = getBkkMonthStartMs(curYear, curMonth - m + 1);

      let m94 = 0;
      let m96 = 0;
      for (const iv of intervals) {
        const overlapMs = Math.min(iv.endMs, mEnd) - Math.max(iv.startMs, mStart);
        if (overlapMs > 0) {
          const mins = overlapMs / 60000;
          if (iv.threshold === 94) m94 += mins;
          else if (iv.threshold === 96) m96 += mins;
        }
      }

      total3m94Raw += m94;
      total3m96Raw += m96;

      months.push({
        mStart,
        mEnd,
        title: m === 0 ? 'This Month' : m === 1 ? 'Last Month' : `${m}m Ago`,
        rangeLabel: formatBkkMonthYear(mStart),
        isCurrent: m === 0,
        min94: m94 > 0 ? Math.max(1, Math.round(m94)) : 0,
        min96: m96 > 0 ? Math.max(1, Math.round(m96)) : 0
      });
    }

    const windowStart = months[months.length - 1].mStart;
    const windowEnd = months[0].mEnd;
    const windowIntervals = intervals.filter(
      (iv) => Math.min(iv.endMs, windowEnd) - Math.max(iv.startMs, windowStart) > 0
    );

    let count3m94 = 0;
    let count3m96 = 0;
    for (const iv of windowIntervals) {
      if (iv.threshold === 94) count3m94++;
      else if (iv.threshold === 96) count3m96++;
    }

    const total3m94 = months.reduce((sum, mk) => sum + mk.min94, 0);
    const total3m96 = months.reduce((sum, mk) => sum + mk.min96, 0);
    const monthCount = Math.max(1, months.length);
    const recentEvents = [...windowIntervals]
      .sort((a, b) => b.startMs - a.startMs)
      .slice(0, 8);

    return {
      trackingSinceLabel: formatBkkDate(safeStartMs, true),
      total3m94,
      total3m96,
      count3m94,
      count3m96,
      avgPerMonth94: total3m94Raw > 0 ? Math.max(1, Math.round(total3m94Raw / monthCount)) : 0,
      avgPerMonth96: total3m96Raw > 0 ? Math.max(1, Math.round(total3m96Raw / monthCount)) : 0,
      active94: activeFlags[94] || (liveUtil !== null && liveUtil >= 94),
      active96: activeFlags[96] || (liveUtil !== null && liveUtil >= 96),
      months,
      recentEvents
    };
  }

  function renderBreachPane(poolKey) {
    const cfg = POOL_BREACH_CONFIG[poolKey];
    const state = breachStates[poolKey];
    const pane = document.getElementById(cfg.paneId);
    const dot = document.getElementById(cfg.dotId);

    const summary = buildThreeMonthBreachSummary(state.stats, state.liveUtil);

    if (dot) {
      dot.classList.toggle('active', summary.active94 || summary.active96);
      dot.classList.toggle('critical', summary.active96);
    }

    const labelEl = cfg.labelId ? document.getElementById(cfg.labelId) : null;
    if (labelEl) {
      const min94Str = `${summary.total3m94.toLocaleString()} min`;
      const min96Str = `${summary.total3m96.toLocaleString()} min`;
      const cls94 = summary.total3m94 > 0 ? 'tab-min-count has-val t94' : 'tab-min-count';
      const cls96 = summary.total3m96 > 0 ? 'tab-min-count has-val t96' : 'tab-min-count';
      labelEl.innerHTML = `Util &gt;94% <span class="${cls94}">(${min94Str})</span> / &gt;96% <span class="${cls96}">(${min96Str})</span>`;
    }

    if (!pane) return;

    const sub94Parts = [];
    const dur94 = formatDurationShort(summary.total3m94);
    if (dur94) sub94Parts.push(dur94);
    if (summary.count3m94 > 0) {
      sub94Parts.push(`${summary.count3m94} episode${summary.count3m94 > 1 ? 's' : ''}`);
    } else {
      sub94Parts.push('No breaches in 3M');
    }

    const sub96Parts = [];
    const dur96 = formatDurationShort(summary.total3m96);
    if (dur96) sub96Parts.push(dur96);
    if (summary.count3m96 > 0) {
      sub96Parts.push(`${summary.count3m96} episode${summary.count3m96 > 1 ? 's' : ''}`);
    } else {
      sub96Parts.push('No breaches in 3M');
    }

    const monthsHTML = summary.months.map((mk) => `
      <div class="breach-week-row${mk.isCurrent ? ' current' : ''}">
        <div class="breach-week-info">
          <span class="breach-week-title">${mk.title}</span>
          <span class="breach-week-dates">${mk.rangeLabel}</span>
        </div>
        <div class="breach-week-pills">
          <span class="breach-pill t94${mk.min94 === 0 ? ' zero' : ''}">&gt;94%: ${mk.min94.toLocaleString()} min</span>
          <span class="breach-pill t96${mk.min96 === 0 ? ' zero' : ''}">&gt;96%: ${mk.min96.toLocaleString()} min</span>
        </div>
      </div>
    `).join('');

    const eventsHTML = summary.recentEvents.length > 0
      ? `<div class="breach-event-list">${summary.recentEvents.map((ev) => {
          const startStr = formatBkkDateTime(ev.startMs);
          const sameDay = !ev.isActive && formatBkkDate(ev.startMs) === formatBkkDate(ev.endMs);
          const endStr = ev.isActive
            ? 'Now'
            : sameDay
              ? formatBkkDateTime(ev.endMs).split(' ').pop()
              : formatBkkDateTime(ev.endMs);
          const thClass = ev.threshold === 96 ? 't96' : 't94';
          return `
            <div class="breach-event-row">
              <div class="breach-event-left">
                <span class="breach-pill ${thClass}">&gt;${ev.threshold}%</span>
                <span class="breach-event-time">${startStr} - ${endStr}</span>
              </div>
              <div class="breach-event-right">
                <span>${ev.minutes.toLocaleString()} min</span>
                <span class="breach-peak">(peak ${ev.peakUtil.toFixed(1)}%)</span>
              </div>
            </div>
          `;
        }).join('')}</div>`
      : '<div class="breach-empty">No &gt;94% or &gt;96% breaches recorded yet</div>';

    pane.innerHTML = `
      <div class="metric-row">
        <div class="metric-card breach-stat-card t94">
          <div class="breach-stat-header">
            <span class="metric-label">&gt; 94% (3 Months)</span>
            ${summary.active94 ? '<span class="breach-live-pill">ACTIVE</span>' : ''}
          </div>
          <span class="metric-value">${summary.total3m94.toLocaleString()} min</span>
          <span class="metric-sub">${sub94Parts.join(' · ')}</span>
        </div>

        <div class="metric-card breach-stat-card t96">
          <div class="breach-stat-header">
            <span class="metric-label">&gt; 96% (3 Months)</span>
            ${summary.active96 ? '<span class="breach-live-pill">ACTIVE</span>' : ''}
          </div>
          <span class="metric-value">${summary.total3m96.toLocaleString()} min</span>
          <span class="metric-sub">${sub96Parts.join(' · ')}</span>
        </div>
      </div>

      <div class="metric-row full-width">
        <div class="metric-card breach-weekly-card">
          <div class="breach-section-header">
            <span class="metric-label">Monthly Breakdown (Last 3 Months)</span>
            <span class="breach-since-tag">Since ${summary.trackingSinceLabel}</span>
          </div>
          <div class="breach-week-list">${monthsHTML}</div>
          <div class="breach-avg-row">
            <span>Monthly Average</span>
            <span>&gt;94%: <strong>${summary.avgPerMonth94.toLocaleString()} min/mo</strong> · &gt;96%: <strong>${summary.avgPerMonth96.toLocaleString()} min/mo</strong></span>
          </div>
        </div>
      </div>

      <div class="metric-row full-width">
        <div class="metric-card breach-events-card">
          <div class="breach-section-header">
            <span class="metric-label">Recent Episodes</span>
            <span class="breach-footnote">Checked every ~15 min (ICT)</span>
          </div>
          ${eventsHTML}
        </div>
      </div>
    `;
  }

  async function loadAllBreachStats() {
    await Promise.all(
      Object.entries(POOL_BREACH_CONFIG).map(async ([poolKey, cfg]) => {
        try {
          const res = await fetch(`./${cfg.file}?t=${Date.now()}`);
          if (res.ok) {
            const data = await res.json();
            if (data && typeof data === 'object') {
              breachStates[poolKey].stats = data;
            }
          }
        } catch (err) {
          console.warn(`Failed to load ${cfg.file}:`, err);
        }
        renderBreachPane(poolKey);
      })
    );
  }

  const PANEL_FIRE_IDS = {
    ethereum: 'panel-ethereum',
    plasma: 'panel-plasma',
    monad: 'panel-monad',
    morpho: 'panel-morpho'
  };

  const FIRE_PAD = { left: 30, top: 42, right: 30, bottom: 24 };
  const fireInstances = new Map();
  let fireRafId = null;
  let fireLastFrameMs = 0;

  function traceRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function spawnFireParticle(pw, ph, isCritical, isEmber) {
    const perim = 2 * (pw + ph);
    const u = Math.random() * perim;
    const speedMult = isCritical ? 1.25 : 1.0;

    let x;
    let y;
    let vx;
    let vy;
    let edge;

    if (u < pw) {
      edge = 0; // Top edge
      x = FIRE_PAD.left + u;
      y = FIRE_PAD.top + (Math.random() * 4 - 2);
      vx = (Math.random() - 0.5) * 18;
      vy = -(42 + Math.random() * 54) * speedMult;
    } else if (u < pw + ph) {
      edge = 1; // Right edge
      x = FIRE_PAD.left + pw + (Math.random() * 4 - 2);
      y = FIRE_PAD.top + (u - pw);
      vx = (16 + Math.random() * 26) * speedMult;
      vy = -(28 + Math.random() * 44) * speedMult;
    } else if (u < 2 * pw + ph) {
      edge = 2; // Bottom edge
      x = FIRE_PAD.left + (u - pw - ph);
      y = FIRE_PAD.top + ph + (Math.random() * 4 - 2);
      vx = (Math.random() - 0.5) * 20;
      vy = (14 + Math.random() * 18) * speedMult;
    } else {
      edge = 3; // Left edge
      x = FIRE_PAD.left + (Math.random() * 4 - 2);
      y = FIRE_PAD.top + (u - 2 * pw - ph);
      vx = -(16 + Math.random() * 26) * speedMult;
      vy = -(28 + Math.random() * 44) * speedMult;
    }

    if (isEmber) {
      return {
        isEmber: true,
        edge,
        x,
        y,
        vx: vx * 1.15 + (Math.random() - 0.5) * 22,
        vy: edge === 2 ? (22 + Math.random() * 18) : -(45 + Math.random() * 65) * speedMult,
        radius: 1.4 + Math.random() * (isCritical ? 2.2 : 1.7),
        life: (0.45 + Math.random() * 0.55) * (edge === 2 ? 0.6 : 1),
        maxLife: 0,
        seed: Math.random() * Math.PI * 2
      };
    }

    const baseLife = edge === 2 ? (0.28 + Math.random() * 0.24) : (0.36 + Math.random() * 0.34);
    return {
      isEmber: false,
      edge,
      x,
      y,
      vx,
      vy,
      radius: (10 + Math.random() * 13) * (isCritical ? 1.18 : 1.0),
      stretchY: edge === 2 ? 1.25 : 1.65,
      life: baseLife,
      maxLife: baseLife,
      seed: Math.random() * Math.PI * 2
    };
  }

  function syncFireCanvasSize(inst) {
    const pw = inst.panel.offsetWidth;
    const ph = inst.panel.offsetHeight;
    if (!pw || !ph) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cw = pw + FIRE_PAD.left + FIRE_PAD.right;
    const ch = ph + FIRE_PAD.top + FIRE_PAD.bottom;
    const targetW = Math.round(cw * dpr);
    const targetH = Math.round(ch * dpr);

    if (inst.pw !== pw || inst.ph !== ph || inst.canvas.width !== targetW || inst.canvas.height !== targetH) {
      inst.pw = pw;
      inst.ph = ph;
      inst.cw = cw;
      inst.ch = ch;
      inst.dpr = dpr;
      inst.canvas.width = targetW;
      inst.canvas.height = targetH;
      inst.particles = [];
    }
    return true;
  }

  function stepAndDrawFire(inst, dt, nowSec) {
    if (!syncFireCanvasSize(inst)) return;

    const { ctx, pw, ph, cw, ch, dpr, isCritical } = inst;
    const targetFlames = isCritical ? 190 : 145;
    const targetEmbers = isCritical ? 54 : 36;

    while (inst.particles.length < targetFlames + targetEmbers) {
      const isEmber = inst.particles.length >= targetFlames;
      const p = spawnFireParticle(pw, ph, isCritical, isEmber);
      p.maxLife = p.life;
      // Pre-age initial batch slightly so fire starts immediately without a blank frame
      if (inst.particles.length < targetFlames) {
        p.life *= Math.random() * 0.9 + 0.1;
      }
      inst.particles.push(p);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, cw, ch);
    traceRoundedRect(ctx, FIRE_PAD.left + 2, FIRE_PAD.top + 2, pw - 4, ph - 4, 18);
    ctx.clip('evenodd');

    // Flickering molten rim stroke along the outer edge so there are zero cold gaps
    const flicker = 0.5 + 0.5 * Math.sin(nowSec * 14 + pw);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    traceRoundedRect(ctx, FIRE_PAD.left, FIRE_PAD.top, pw, ph, 20);
    ctx.lineWidth = isCritical ? 9 : 7;
    ctx.strokeStyle = `rgba(255, 52, 0, ${(isCritical ? 0.52 : 0.38) + 0.16 * flicker})`;
    ctx.stroke();

    ctx.lineWidth = isCritical ? 3.5 : 2.6;
    ctx.strokeStyle = `rgba(255, 205, 85, ${(isCritical ? 0.8 : 0.65) + 0.2 * flicker})`;
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < inst.particles.length; i++) {
      let p = inst.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        p = spawnFireParticle(pw, ph, isCritical, p.isEmber);
        p.maxLife = p.life;
        inst.particles[i] = p;
      }

      const age = 1 - Math.max(0, p.life / p.maxLife);
      const turb = Math.sin(nowSec * 10 + p.seed + age * 5) * (p.isEmber ? 36 : 24);

      if (p.edge === 0 || p.edge === 2) {
        p.x += (p.vx + turb) * dt;
        p.y += p.vy * dt;
      } else {
        p.x += (p.vx * (1 - age * 0.45) + turb * 0.4) * dt;
        p.y += p.vy * dt;
      }

      const alpha = p.isEmber
        ? Math.sin(Math.min(1, age) * Math.PI) * 0.95
        : Math.pow(1 - age, 0.72) * (isCritical ? 0.52 : 0.44);

      if (alpha <= 0.01) continue;

      if (p.isEmber) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2.2);
        g.addColorStop(0, `rgba(255, 250, 185, ${alpha})`);
        g.addColorStop(0.45, `rgba(255, 130, 20, ${alpha * 0.8})`);
        g.addColorStop(1, 'rgba(255, 30, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const r = p.radius * (1 - age * 0.35);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(1, p.stretchY);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        if (age < 0.35) {
          g.addColorStop(0, `rgba(255, 240, 165, ${alpha})`);
          g.addColorStop(0.45, `rgba(255, 138, 18, ${alpha * 0.78})`);
          g.addColorStop(1, 'rgba(255, 38, 0, 0)');
        } else {
          g.addColorStop(0, `rgba(255, 118, 15, ${alpha})`);
          g.addColorStop(0.55, `rgba(225, 28, 0, ${alpha * 0.65})`);
          g.addColorStop(1, 'rgba(130, 0, 0, 0)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function tickFireLoop(nowMs) {
    if (fireInstances.size === 0) {
      fireRafId = null;
      fireLastFrameMs = 0;
      return;
    }

    if (!document.hidden) {
      const dt = fireLastFrameMs ? Math.min((nowMs - fireLastFrameMs) / 1000, 0.05) : 0.016;
      const nowSec = nowMs / 1000;
      fireInstances.forEach((inst) => stepAndDrawFire(inst, dt, nowSec));
    }
    fireLastFrameMs = nowMs;
    fireRafId = requestAnimationFrame(tickFireLoop);
  }

  function ensureFireLoop() {
    if (fireRafId === null && fireInstances.size > 0) {
      fireLastFrameMs = performance.now();
      fireRafId = requestAnimationFrame(tickFireLoop);
    }
  }

  function setPanelFireState(poolKey, util) {
    const panelId = PANEL_FIRE_IDS[poolKey];
    const panel = panelId ? document.getElementById(panelId) : null;
    if (!panel) return;

    const isOnFire = typeof util === 'number' && !Number.isNaN(util) && util >= 94;
    const isCritical = isOnFire && util >= 96;

    panel.classList.toggle('on-fire', isOnFire);
    panel.classList.toggle('critical-fire', isCritical);

    if (isOnFire) {
      let inst = fireInstances.get(poolKey);
      if (!inst) {
        let canvas = panel.querySelector(':scope > .panel-fire-canvas');
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvas.className = 'panel-fire-canvas';
          canvas.setAttribute('aria-hidden', 'true');
          panel.appendChild(canvas);
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        inst = { panel, canvas, ctx, pw: 0, ph: 0, cw: 0, ch: 0, dpr: 1, particles: [], isCritical };
        fireInstances.set(poolKey, inst);
      }
      inst.isCritical = isCritical;
      ensureFireLoop();
    } else if (fireInstances.has(poolKey)) {
      const inst = fireInstances.get(poolKey);
      inst.particles = [];
      inst.ctx.clearRect(0, 0, inst.canvas.width, inst.canvas.height);
      fireInstances.delete(poolKey);
    }
  }

  function formatThaiDateTime(isoOrMs) {
    const ms = typeof isoOrMs === 'number' ? isoOrMs : Date.parse(isoOrMs);
    const safeMs = Number.isNaN(ms) ? Date.now() : ms;
    const d = new Date(safeMs + BKK_OFFSET_MS);
    const day = d.getUTCDate();
    const mon = THAI_MONTHS[d.getUTCMonth()];
    const year = d.getUTCFullYear();
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const mm = String(d.getUTCMinutes()).padStart(2, '0');
    return `${day} ${mon} ${year} · ${hh}:${mm} น.`;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const binary = atob(String(b64 || '').replace(/\s/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function getActiveGithubToken() {
    const inputEl = document.getElementById('githubToken');
    return ((inputEl && inputEl.value) || settings.githubToken || '').trim();
  }

  function sanitizeNotesList(arr) {
    if (!Array.isArray(arr)) return [];
    const cleaned = [];
    for (const item of arr) {
      if (!item || typeof item.text !== 'string') continue;
      const text = item.text.trim();
      if (!text) continue;
      const entry = {
        id: item.id || `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text,
        createdAt: item.createdAt || new Date().toISOString()
      };
      if (item.updatedAt) {
        entry.updatedAt = item.updatedAt;
      }
      cleaned.push(entry);
    }
    return cleaned;
  }

  function normalizeNotesPayload(parsed) {
    const src = parsed && typeof parsed === 'object' ? parsed : {};
    return {
      ethereum: sanitizeNotesList(src.ethereum),
      plasma: sanitizeNotesList(src.plasma),
      monad: sanitizeNotesList(src.monad),
      morpho: sanitizeNotesList(src.morpho)
    };
  }

  function countTotalNotes(notesObj) {
    const src = notesObj || {};
    return ['ethereum', 'plasma', 'monad', 'morpho'].reduce(
      (sum, key) => sum + (Array.isArray(src[key]) ? src[key].length : 0),
      0
    );
  }

  function setNotesSyncStatus(state, customText) {
    notesLastSyncState = state;
    const statusEl = document.getElementById('notes-sync-status');
    if (!statusEl) return;

    const hasToken = Boolean(getActiveGithubToken());
    const resolvedState = state === 'idle' ? (hasToken ? 'synced' : 'local-only') : state;
    let text = customText || '';
    let modifierClass = '';

    if (resolvedState === 'syncing') {
      text = text || 'กำลังซิงค์โน้ตออนไลน์...';
      modifierClass = 'syncing';
    } else if (resolvedState === 'synced') {
      text = text || 'ซิงค์ออนไลน์อัตโนมัติ (GitHub)';
      modifierClass = 'synced';
    } else if (resolvedState === 'error') {
      text = text || 'บันทึกในเครื่องแล้ว · ซิงค์ออนไลน์ไม่สำเร็จ';
      modifierClass = 'local-only';
    } else {
      text = text || 'อ่านออนไลน์ได้ · ใส่ GitHub Token ด้านซ้ายเพื่อบันทึกออนไลน์';
      modifierClass = 'local-only';
    }

    statusEl.textContent = text;
    statusEl.className = modifierClass ? `notes-storage-hint ${modifierClass}` : 'notes-storage-hint';
  }

  function loadPoolNotes() {
    try {
      const raw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          poolNotes = normalizeNotesPayload(parsed);
        }
      }
    } catch (err) {
      console.warn('Failed to load pool notes:', err);
      poolNotes = { ethereum: [], plasma: [], monad: [], morpho: [] };
    }
  }

  function savePoolNotes() {
    try {
      poolNotes = normalizeNotesPayload(poolNotes);
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(poolNotes));
    } catch (err) {
      showToast('บันทึกโน้ตไม่สำเร็จ: ' + err.message, 'error');
    }
  }

  async function fetchOnlinePoolNotes() {
    const token = getActiveGithubToken();
    const apiHeaders = { Accept: 'application/vnd.github+json' };
    if (token) {
      apiHeaders['Authorization'] = `Bearer ${token}`;
    }

    const candidates = [
      async () => {
        const res = await fetch(
          `https://api.github.com/repos/${NOTES_GITHUB_OWNER}/${NOTES_GITHUB_REPO}/contents/${NOTES_GITHUB_PATH}?ref=main`,
          { cache: 'no-store', headers: apiHeaders }
        );
        if (!res.ok) throw new Error(`GitHub API ${res.status}`);
        const data = await res.json();
        if (!data || !data.content) throw new Error('Empty GitHub content');
        return JSON.parse(base64ToUtf8(data.content));
      },
      async () => {
        const res = await fetch(
          `https://raw.githubusercontent.com/${NOTES_GITHUB_OWNER}/${NOTES_GITHUB_REPO}/main/${NOTES_GITHUB_PATH}?t=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) throw new Error(`Raw GitHub ${res.status}`);
        return await res.json();
      }
    ];

    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      candidates.push(async () => {
        const res = await fetch(`./${NOTES_GITHUB_PATH}?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`Local ${res.status}`);
        return await res.json();
      });
    }

    for (const loadCandidate of candidates) {
      try {
        const parsed = await loadCandidate();
        if (parsed && typeof parsed === 'object') {
          return {
            notes: normalizeNotesPayload(parsed),
            updatedAt: parsed.updatedAt || null
          };
        }
      } catch (err) {
        console.debug('Notes remote candidate skipped:', err.message);
      }
    }
    return null;
  }

  async function syncNotesToGitHub(token, notesObj, commitMsg) {
    const apiUrl = `https://api.github.com/repos/${NOTES_GITHUB_OWNER}/${NOTES_GITHUB_REPO}/contents/${NOTES_GITHUB_PATH}`;
    const headers = {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json'
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      let sha = null;
      const getRes = await fetch(`${apiUrl}?ref=main`, {
        cache: 'no-store',
        headers
      });

      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha || null;
      } else if (getRes.status !== 404) {
        const errPayload = await getRes.json().catch(() => ({}));
        throw new Error(errPayload.message || `GitHub GET ${getRes.status}`);
      }

      const payload = {
        ...normalizeNotesPayload(notesObj),
        updatedAt: new Date().toISOString()
      };
      const contentBase64 = utf8ToBase64(JSON.stringify(payload, null, 2) + '\n');

      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: {
          ...headers,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: commitMsg || 'Update online pool notes',
          content: contentBase64,
          branch: 'main',
          ...(sha ? { sha } : {})
        })
      });

      if (putRes.status === 409 && attempt === 0) {
        continue;
      }

      if (!putRes.ok) {
        const errPayload = await putRes.json().catch(() => ({}));
        throw new Error(errPayload.message || `GitHub API error ${putRes.status}`);
      }

      return payload;
    }

    throw new Error('GitHub conflict retry failed');
  }

  async function persistPoolNotes(commitMsg, { successToast = '', silentToast = false } = {}) {
    savePoolNotes();
    const token = getActiveGithubToken();

    if (!token) {
      setNotesSyncStatus('local-only');
      if (!silentToast && successToast) {
        showToast(`${successToast} (บันทึกในเครื่อง · ใส่ GitHub Token ด้านซ้ายเพื่อซิงค์ออนไลน์)`);
      }
      return false;
    }

    const snapshotPayload = normalizeNotesPayload(poolNotes);
    let syncedOk = false;

    notesSyncQueue = notesSyncQueue.then(async () => {
      setNotesSyncStatus('syncing');
      try {
        await syncNotesToGitHub(token, snapshotPayload, commitMsg);
        notesRemoteInitialized = true;
        syncedOk = true;
        setNotesSyncStatus('synced');
        if (!silentToast && successToast) {
          showToast(`${successToast} และซิงค์ออนไลน์แล้ว`);
        }
      } catch (err) {
        console.error('Notes GitHub sync failed:', err);
        setNotesSyncStatus('error');
        if (!silentToast) {
          showToast('บันทึกในเครื่องแล้ว แต่ซิงค์ออนไลน์ไม่สำเร็จ: ' + err.message, 'error');
        }
      }
    });

    await notesSyncQueue;
    return syncedOk;
  }

  async function loadOnlinePoolNotes({ silent = true } = {}) {
    const remote = await fetchOnlinePoolNotes();
    if (!remote) {
      setNotesSyncStatus('idle');
      return;
    }

    const remoteHasNotes = countTotalNotes(remote.notes) > 0;
    const localHasNotes = countTotalNotes(poolNotes) > 0;

    if (!remote.updatedAt && !remoteHasNotes && localHasNotes) {
      if (getActiveGithubToken()) {
        await persistPoolNotes('Migrate local pool notes to GitHub', { silentToast: silent });
      } else {
        setNotesSyncStatus('local-only');
      }
      return;
    }

    notesRemoteInitialized = Boolean(remote.updatedAt || remoteHasNotes);
    poolNotes = remote.notes;
    savePoolNotes();
    updateAllNoteBadges();
    if (activeNotePool) {
      renderNotesList(activeNotePool);
    }
    setNotesSyncStatus(getActiveGithubToken() ? 'synced' : 'local-only');
  }

  function updateAllNoteBadges() {
    for (const poolKey of Object.keys(POOL_NOTE_META)) {
      const count = (poolNotes[poolKey] || []).length;
      const badge = document.getElementById(`note-count-${poolKey}`);
      if (badge) {
        badge.textContent = String(count);
        badge.classList.toggle('has-notes', count > 0);
      }
    }
    if (activeNotePool) {
      const modalBadge = document.getElementById('notes-modal-count');
      if (modalBadge) {
        const count = (poolNotes[activeNotePool] || []).length;
        modalBadge.textContent = String(count);
        modalBadge.classList.toggle('has-notes', count > 0);
      }
    }
  }

  function resetNoteComposer() {
    editingNoteId = null;
    const textarea = document.getElementById('notes-textarea');
    const saveBtn = document.getElementById('notes-save-btn');
    const cancelBtn = document.getElementById('notes-cancel-edit-btn');
    if (textarea) textarea.value = '';
    if (saveBtn) saveBtn.textContent = 'บันทึกโน้ต';
    if (cancelBtn) cancelBtn.style.display = 'none';
  }

  function renderNotesList(poolKey) {
    const listEl = document.getElementById('notes-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const notes = [...(poolNotes[poolKey] || [])].sort(
      (a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)
    );

    if (notes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'notes-empty';
      empty.textContent = 'ยังไม่มีโน้ตสำหรับพูลนี้ พิมพ์ข้อความด้านบนแล้วกด "บันทึกโน้ต" ได้เลยครับ';
      listEl.appendChild(empty);
      return;
    }

    for (const note of notes) {
      const item = document.createElement('div');
      item.className = 'note-item';

      const meta = document.createElement('div');
      meta.className = 'note-item-meta';

      const timeGroup = document.createElement('div');
      timeGroup.className = 'note-item-time-group';

      const timeSpan = document.createElement('span');
      timeSpan.className = 'note-item-time';
      let timeText = formatThaiDateTime(note.createdAt);
      if (note.updatedAt) {
        timeText += ` (แก้ไข ${formatThaiDateTime(note.updatedAt)})`;
      }
      timeSpan.textContent = timeText;
      timeGroup.appendChild(timeSpan);

      const actions = document.createElement('div');
      actions.className = 'note-item-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'note-action-btn';
      editBtn.textContent = 'แก้ไข';
      editBtn.addEventListener('click', () => {
        editingNoteId = note.id;
        const textarea = document.getElementById('notes-textarea');
        const saveBtn = document.getElementById('notes-save-btn');
        const cancelBtn = document.getElementById('notes-cancel-edit-btn');
        if (textarea) {
          textarea.value = note.text;
          textarea.focus();
        }
        if (saveBtn) saveBtn.textContent = 'อัปเดตโน้ต';
        if (cancelBtn) cancelBtn.style.display = 'inline-flex';
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'note-action-btn delete';
      delBtn.textContent = 'ลบ';
      delBtn.addEventListener('click', async () => {
        poolNotes[poolKey] = (poolNotes[poolKey] || []).filter((n) => n.id !== note.id);
        if (editingNoteId === note.id) {
          resetNoteComposer();
        }
        updateAllNoteBadges();
        renderNotesList(poolKey);
        await persistPoolNotes(`Delete pool note (${poolKey})`, { successToast: 'ลบโน้ตเรียบร้อยแล้ว' });
      });

      actions.appendChild(editBtn);
      actions.appendChild(delBtn);
      meta.appendChild(timeGroup);
      meta.appendChild(actions);

      const body = document.createElement('div');
      body.className = 'note-item-body';
      body.textContent = note.text;

      item.appendChild(meta);
      item.appendChild(body);
      listEl.appendChild(item);
    }
  }

  function openNotesModal(poolKey) {
    const meta = POOL_NOTE_META[poolKey];
    const overlay = document.getElementById('notes-modal-overlay');
    const titleEl = document.getElementById('notes-modal-title');
    const dotEl = document.getElementById('notes-modal-dot');
    const textarea = document.getElementById('notes-textarea');
    if (!meta || !overlay) return;

    activeNotePool = poolKey;
    resetNoteComposer();

    if (titleEl) titleEl.textContent = meta.title;
    if (dotEl) dotEl.className = `chart-dot ${meta.dotClass}`;

    setNotesSyncStatus(notesLastSyncState === 'syncing' ? 'syncing' : 'idle');
    updateAllNoteBadges();
    renderNotesList(poolKey);
    overlay.classList.add('show');
    if (textarea) {
      setTimeout(() => textarea.focus(), 40);
    }
    loadOnlinePoolNotes({ silent: true });
  }

  function closeNotesModal() {
    const overlay = document.getElementById('notes-modal-overlay');
    if (overlay) overlay.classList.remove('show');
    activeNotePool = null;
    resetNoteComposer();
  }

  async function saveCurrentNote() {
    if (!activeNotePool) return;
    const poolKey = activeNotePool;
    const textarea = document.getElementById('notes-textarea');
    const saveBtn = document.getElementById('notes-save-btn');
    if (!textarea) return;

    const text = textarea.value.trim();
    if (!text) {
      showToast('กรุณาพิมพ์ข้อความก่อนบันทึก', 'error');
      textarea.focus();
      return;
    }

    const list = poolNotes[poolKey] || [];
    const nowIso = new Date().toISOString();
    const isEdit = Boolean(editingNoteId);

    if (isEdit) {
      const idx = list.findIndex((n) => n.id === editingNoteId);
      if (idx >= 0) {
        list[idx] = {
          id: list[idx].id,
          text,
          createdAt: list[idx].createdAt || nowIso,
          updatedAt: nowIso
        };
      }
    } else {
      list.unshift({
        id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        text,
        createdAt: nowIso
      });
    }

    poolNotes[poolKey] = list;
    resetNoteComposer();
    updateAllNoteBadges();
    renderNotesList(poolKey);

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'กำลังบันทึก...';
    }
    try {
      const commitMsg = `${isEdit ? 'Update' : 'Add'} pool note (${poolKey})`;
      const successToast = isEdit ? 'อัปเดตโน้ตเรียบร้อยแล้ว' : 'บันทึกโน้ตเรียบร้อยแล้ว';
      await persistPoolNotes(commitMsg, { successToast });
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = editingNoteId ? 'อัปเดตโน้ต' : 'บันทึกโน้ต';
      }
    }
  }

  // Update Plasma, Monad, Ethereum, and Morpho UI metrics in parallel
  async function refreshAllMetrics() {
    const lblStatus = document.getElementById('lbl-status');
    const statusIndicator = document.getElementById('status-indicator');

    lblStatus.textContent = 'Updating...';
    lblStatus.style.color = 'var(--text-secondary)';

    let plasmaError = null;
    let monadError = null;
    let ethError = null;
    let morphoError = null;

    // 1. Fetch & Render Aave Plasma
    try {
      const data = await fetchPlasmaData();
      if (document.getElementById('val-plasma-net-apy')) {
        document.getElementById('val-plasma-net-apy').textContent = data.netApy.toFixed(2) + '%';
      }
      if (document.getElementById('val-plasma-utilization')) {
        document.getElementById('val-plasma-utilization').textContent = data.utilization.toFixed(2) + '%';
      }

      const gauge = document.getElementById('util-plasma-gauge');
      const strokeDasharray = 238.76;
      const offset = strokeDasharray - (strokeDasharray * Math.min(100, data.utilization) / 100);
      if (gauge) {
        gauge.style.strokeDashoffset = offset;
        if (data.utilization >= settings.utilizationThreshold) {
          gauge.classList.add('warning');
        } else {
          gauge.classList.remove('warning');
        }
      }

      if (document.getElementById('val-plasma-total-supply')) {
        document.getElementById('val-plasma-total-supply').textContent = formatM(data.totalSupply);
      }
      if (document.getElementById('val-plasma-total-borrow')) {
        document.getElementById('val-plasma-total-borrow').textContent = formatM(data.totalBorrow);
      }
      chartStates.plasma.liveM = data.totalSupply / 1e6;
      renderSupplyChart('plasma');
      breachStates.plasma.liveUtil = data.utilization;
      renderBreachPane('plasma');
      setPanelFireState('plasma', data.utilization);
    } catch (err) {
      console.error("Aave Plasma error:", err);
      plasmaError = err.message;
    }

    // 2. Fetch & Render Aave Monad
    try {
      const data = await fetchMonadData();
      if (document.getElementById('val-monad-net-apy')) {
        document.getElementById('val-monad-net-apy').textContent = data.netApy.toFixed(2) + '%';
      }
      if (document.getElementById('val-monad-utilization')) {
        document.getElementById('val-monad-utilization').textContent = data.utilization.toFixed(2) + '%';
      }

      const gauge = document.getElementById('util-monad-gauge');
      const strokeDasharray = 238.76;
      const offset = strokeDasharray - (strokeDasharray * Math.min(100, data.utilization) / 100);
      if (gauge) {
        gauge.style.strokeDashoffset = offset;
        if (data.utilization >= settings.utilizationThreshold) {
          gauge.classList.add('warning');
        } else {
          gauge.classList.remove('warning');
        }
      }

      if (document.getElementById('val-monad-total-supply')) {
        document.getElementById('val-monad-total-supply').textContent = formatM(data.totalSupply);
      }
      if (document.getElementById('val-monad-total-borrow')) {
        document.getElementById('val-monad-total-borrow').textContent = formatM(data.totalBorrow);
      }
      chartStates.monad.liveM = data.totalSupply / 1e6;
      renderSupplyChart('monad');
      breachStates.monad.liveUtil = data.utilization;
      renderBreachPane('monad');
      setPanelFireState('monad', data.utilization);
    } catch (err) {
      console.error("Aave Monad error:", err);
      monadError = err.message;
    }

    // 3. Fetch & Render Aave Ethereum
    try {
      const data = await fetchAaveData();
      if (document.getElementById('val-net-apy')) {
        document.getElementById('val-net-apy').textContent = data.netApy.toFixed(2) + '%';
      }
      if (document.getElementById('val-utilization')) {
        document.getElementById('val-utilization').textContent = data.utilization.toFixed(2) + '%';
      }

      const gauge = document.getElementById('util-gauge');
      const strokeDasharray = 238.76;
      const offset = strokeDasharray - (strokeDasharray * Math.min(100, data.utilization) / 100);
      if (gauge) {
        gauge.style.strokeDashoffset = offset;
        if (data.utilization >= settings.utilizationThreshold) {
          gauge.classList.add('warning');
        } else {
          gauge.classList.remove('warning');
        }
      }

      if (document.getElementById('val-total-supply')) {
        document.getElementById('val-total-supply').textContent = formatM(data.totalSupply);
      }
      if (document.getElementById('val-total-borrow')) {
        document.getElementById('val-total-borrow').textContent = formatM(data.totalBorrow);
      }
      chartStates.ethereum.liveM = data.totalSupply / 1e6;
      renderSupplyChart('ethereum');
      breachStates.ethereum.liveUtil = data.utilization;
      renderBreachPane('ethereum');
      setPanelFireState('ethereum', data.utilization);
    } catch (err) {
      console.error("Aave Ethereum error:", err);
      ethError = err.message;
    }

    // 3. Fetch & Render Morpho
    try {
      const data = await fetchMorphoData();
      if (document.getElementById('morpho-net-apy')) {
        document.getElementById('morpho-net-apy').textContent = data.netApy.toFixed(2) + '%';
      }
      const morphoMeter = document.getElementById('morpho-apy-meter');
      if (morphoMeter) {
        const pct = Math.min(100, Math.max(10, (data.netApy / 10) * 100));
        morphoMeter.style.width = `${pct.toFixed(1)}%`;
      }
      if (document.getElementById('morpho-total-assets')) {
        document.getElementById('morpho-total-assets').textContent = formatM(data.totalAssets);
      }

      chartStates.morpho.liveM = data.totalAssets / 1e6;
      renderSupplyChart('morpho');
      renderMorphoAllocations(data.allocations);

      let primaryAlloc = null;
      for (const alloc of data.allocations) {
        if (alloc.collateralSymbol === 'USDC (Idle)') continue;
        if (!primaryAlloc || alloc.supplyAssets > primaryAlloc.supplyAssets) {
          primaryAlloc = alloc;
        }
      }
      breachStates.morpho.liveUtil = primaryAlloc ? primaryAlloc.marketUtilization : null;
      renderBreachPane('morpho');
      setPanelFireState('morpho', primaryAlloc ? primaryAlloc.marketUtilization : 0);
    } catch (err) {
      console.error("Morpho error:", err);
      morphoError = err.message;
    }

    // Status footer update
    const errors = [plasmaError, monadError, ethError, morphoError].filter(Boolean);
    if (errors.length > 0) {
      statusIndicator.className = 'status-dot error';
      lblStatus.textContent = errors.length === 4 ? 'Offline' : 'Partial Error';
      lblStatus.style.color = 'var(--accent-red)';
    } else {
      statusIndicator.className = 'status-dot';
      lblStatus.textContent = 'ONLINE';
      lblStatus.style.color = 'var(--accent-green)';
    }

    lastUpdateTime = new Date();
    document.getElementById('lbl-last-check').textContent = lastUpdateTime.toLocaleTimeString();
  }

  // Telegram test dispatcher helper
  async function dispatchTelegramTest(token, chatId, message) {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown'
      })
    });
    
    const payload = await res.json();
    if (!payload.ok) {
      throw new Error(payload.description);
    }
  }

  // Plasma Test Trigger
  if (testPlasmaBtn) {
    testPlasmaBtn.addEventListener('click', async () => {
      const token = document.getElementById('telegramBotToken').value;
      const chatId = document.getElementById('telegramChatId').value;
      
      if (!token || !chatId) {
        showToast('Please fill out the Telegram Bot Token and Chat ID to run a test.', 'error');
        return;
      }

      testPlasmaBtn.disabled = true;
      const originalText = testPlasmaBtn.innerHTML;
      testPlasmaBtn.innerHTML = 'Sending...';

      try {
        const data = await fetchPlasmaData();
        const message = `*[TEST MESSAGE]*\n` +
                        `Aave Plasma Pool Alert\n\n` +
                        `• *Total Supply:* ${formatM(data.totalSupply)}\n` +
                        `• *Net APY:* ${data.netApy.toFixed(2)}%\n` +
                        `• *Utilization:* ${data.utilization.toFixed(2)}%`;

        await dispatchTelegramTest(token, chatId, message);
        showToast('Plasma test alert sent to Telegram successfully!');
        document.getElementById('lbl-last-alert').textContent = new Date().toLocaleTimeString();
      } catch (err) {
        showToast('Plasma test failed: ' + err.message, 'error');
      } finally {
        testPlasmaBtn.disabled = false;
        testPlasmaBtn.innerHTML = originalText;
      }
    });
  }

  // Monad Test Trigger
  if (testMonadBtn) {
    testMonadBtn.addEventListener('click', async () => {
      const token = document.getElementById('telegramBotToken').value;
      const chatId = document.getElementById('telegramChatId').value;

      if (!token || !chatId) {
        showToast('Please fill out the Telegram Bot Token and Chat ID to run a test.', 'error');
        return;
      }

      testMonadBtn.disabled = true;
      const originalText = testMonadBtn.innerHTML;
      testMonadBtn.innerHTML = 'Sending...';

      try {
        const data = await fetchMonadData();
        const message = `*[TEST MESSAGE]*\n` +
                        `Aave Monad Pool Alert\n\n` +
                        `• *Total Supply:* ${formatM(data.totalSupply)}\n` +
                        `• *Net APY:* ${data.netApy.toFixed(2)}%\n` +
                        `• *Utilization:* ${data.utilization.toFixed(2)}%`;

        await dispatchTelegramTest(token, chatId, message);
        showToast('Monad test alert sent to Telegram successfully!');
        document.getElementById('lbl-last-alert').textContent = new Date().toLocaleTimeString();
      } catch (err) {
        showToast('Monad test failed: ' + err.message, 'error');
      } finally {
        testMonadBtn.disabled = false;
        testMonadBtn.innerHTML = originalText;
      }
    });
  }

  // Ethereum Test Trigger
  if (testAlertBtn) {
    testAlertBtn.addEventListener('click', async () => {
      const token = document.getElementById('telegramBotToken').value;
      const chatId = document.getElementById('telegramChatId').value;
      
      if (!token || !chatId) {
        showToast('Please fill out the Telegram Bot Token and Chat ID to run a test.', 'error');
        return;
      }

      testAlertBtn.disabled = true;
      const originalText = testAlertBtn.innerHTML;
      testAlertBtn.innerHTML = 'Sending...';

      try {
        const data = await fetchAaveData();
        const message = `*[TEST MESSAGE]*\n` +
                        `Aave Ethereum Pool Alert\n\n` +
                        `• *Total Supply:* ${formatM(data.totalSupply)}\n` +
                        `• *Net APY:* ${data.netApy.toFixed(2)}%\n` +
                        `• *Utilization:* ${data.utilization.toFixed(2)}%`;

        await dispatchTelegramTest(token, chatId, message);
        showToast('Ethereum test alert sent to Telegram successfully!');
        document.getElementById('lbl-last-alert').textContent = new Date().toLocaleTimeString();
      } catch (err) {
        showToast('Ethereum test failed: ' + err.message, 'error');
      } finally {
        testAlertBtn.disabled = false;
        testAlertBtn.innerHTML = originalText;
      }
    });
  }

  // Morpho Test Trigger
  if (testMorphoBtn) {
    testMorphoBtn.addEventListener('click', async () => {
      const token = document.getElementById('telegramBotToken').value;
      const chatId = document.getElementById('telegramChatId').value;
      
      if (!token || !chatId) {
        showToast('Please fill out the Telegram Bot Token and Chat ID to run a test.', 'error');
        return;
      }

      testMorphoBtn.disabled = true;
      const originalText = testMorphoBtn.innerHTML;
      testMorphoBtn.innerHTML = 'Sending...';

      try {
        const data = await fetchMorphoData();
        
        const threshold = parseFloat(document.getElementById('utilizationThreshold').value || settings.utilizationThreshold || '94.0');
        
        let primaryAlloc = null;
        data.allocations.forEach(alloc => {
          if (alloc.collateralSymbol === 'USDC (Idle)') return;
          if (!primaryAlloc || alloc.supplyAssets > primaryAlloc.supplyAssets) {
            primaryAlloc = alloc;
          }
        });

        const isBreached = primaryAlloc && primaryAlloc.marketUtilization >= threshold;

        const utilLine = primaryAlloc
          ? `• *Utilization:* ${primaryAlloc.marketUtilization.toFixed(2)}%${isBreached ? ' (BREACHED)' : ''}`
          : `• *Utilization:* N/A`;

        const message = `*[TEST MESSAGE]*\n` +
                        `Morpho Base Vault Status\n` +
                        `*Vault:* ${data.name}\n\n` +
                        `*Total Vault Assets:* ${formatM(data.totalAssets)}\n` +
                        `*Vault Net APY:* ${data.netApy.toFixed(2)}%\n` +
                        `${utilLine}`;

        await dispatchTelegramTest(token, chatId, message);
        showToast('Morpho test alert sent to Telegram successfully!');
        document.getElementById('lbl-last-alert').textContent = new Date().toLocaleTimeString();
      } catch (err) {
        showToast('Morpho test alert failed: ' + err.message, 'error');
      } finally {
        testMorphoBtn.disabled = false;
        testMorphoBtn.innerHTML = originalText;
      }
    });
  }

  const morphoAllocHeader = document.getElementById('morpho-alloc-header');
  if (morphoAllocHeader) {
    morphoAllocHeader.addEventListener('click', toggleMorphoAllocations);
  }

  // Per-pool panel tab switcher (Overview <-> Util >94% / >96%)
  document.querySelectorAll('.panel-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pool = btn.dataset.pool;
      const targetTab = btn.dataset.tab;
      if (!pool || !targetTab) return;

      document.querySelectorAll(`.panel-tab-btn[data-pool="${pool}"]`).forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === targetTab);
      });
      document.querySelectorAll(`.panel-pane[data-pool="${pool}"]`).forEach((pane) => {
        pane.classList.toggle('active', pane.dataset.pane === targetTab);
      });
    });
  });

  // Per-pool Notes modal controls
  document.querySelectorAll('.btn-note').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.pool) {
        openNotesModal(btn.dataset.pool);
      }
    });
  });

  const notesOverlay = document.getElementById('notes-modal-overlay');
  const notesCloseBtn = document.getElementById('notes-modal-close');
  const notesSaveBtn = document.getElementById('notes-save-btn');
  const notesCancelEditBtn = document.getElementById('notes-cancel-edit-btn');
  const notesTextarea = document.getElementById('notes-textarea');
  const notesExportBtn = document.getElementById('notes-export-btn');
  const notesImportBtn = document.getElementById('notes-import-btn');
  const notesImportInput = document.getElementById('notes-import-input');

  if (notesSaveBtn) notesSaveBtn.addEventListener('click', saveCurrentNote);
  if (notesCancelEditBtn) notesCancelEditBtn.addEventListener('click', resetNoteComposer);
  if (notesCloseBtn) notesCloseBtn.addEventListener('click', closeNotesModal);
  if (notesOverlay) {
    notesOverlay.addEventListener('click', (e) => {
      if (e.target === notesOverlay) closeNotesModal();
    });
  }
  if (notesTextarea) {
    notesTextarea.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        saveCurrentNote();
      }
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeNotePool) {
      closeNotesModal();
    }
  });

  if (notesExportBtn) {
    notesExportBtn.addEventListener('click', () => {
      const today = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(poolNotes, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `defi-pool-notes-${today}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('ส่งออกไฟล์โน้ตเรียบร้อยแล้ว');
    });
  }

  if (notesImportBtn && notesImportInput) {
    notesImportBtn.addEventListener('click', () => {
      notesImportInput.value = '';
      notesImportInput.click();
    });
    notesImportInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          if (!parsed || typeof parsed !== 'object') {
            throw new Error('Invalid JSON structure');
          }
          let importedCount = 0;
          for (const poolKey of Object.keys(POOL_NOTE_META)) {
            const incoming = Array.isArray(parsed[poolKey]) ? parsed[poolKey] : [];
            const existing = poolNotes[poolKey] || [];
            const seenIds = new Set(existing.map((n) => n.id));
            for (const note of incoming) {
              if (note && typeof note.text === 'string' && note.text.trim()) {
                const id = note.id || `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
                if (!seenIds.has(id)) {
                  seenIds.add(id);
                  const importedNote = {
                    id,
                    text: note.text.trim(),
                    createdAt: note.createdAt || new Date().toISOString()
                  };
                  if (note.updatedAt) {
                    importedNote.updatedAt = note.updatedAt;
                  }
                  existing.push(importedNote);
                  importedCount++;
                }
              }
            }
            poolNotes[poolKey] = existing;
          }
          updateAllNoteBadges();
          if (activeNotePool) renderNotesList(activeNotePool);
          await persistPoolNotes('Import pool notes', {
            successToast: `นำเข้าโน้ตเพิ่ม ${importedCount} รายการเรียบร้อยแล้ว`
          });
        } catch (err) {
          showToast('นำเข้าไฟล์ไม่สำเร็จ: ' + err.message, 'error');
        }
      };
      reader.readAsText(file, 'utf8');
    });
  }

  // Initial load
  loadPoolNotes();
  updateAllNoteBadges();
  loadAllPoolHistories();
  loadAllBreachStats();
  loadConfig().finally(() => {
    refreshAllMetrics();
    loadOnlinePoolNotes({ silent: true });
  });

  // Refresh live metrics every 10s, breach stats every 60s, history files every 5m
  setInterval(refreshAllMetrics, 10000);
  setInterval(loadAllBreachStats, 60000);
  setInterval(loadAllPoolHistories, 300000);
});
