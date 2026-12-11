// breach-tracker.js
// Tracks >= 94% and >= 96% utilization episode intervals (start-to-end) per pool.
// Writes to disk only when state changes meaningfully to avoid noisy git commits.

const fs = require('fs');

const THRESHOLDS = [94, 96];
const MAX_GAP_MS = 90 * 60 * 1000;
const FALLBACK_WINDOW_MS = 15 * 60 * 1000;
const HEARTBEAT_MS = 45 * 60 * 1000;
const RETENTION_MS = 365 * 86400 * 1000;

function createEmptyStats(poolName, nowMs) {
  return {
    pool: poolName,
    trackingStartedAt: new Date(nowMs).toISOString(),
    active: { '94': null, '96': null },
    events: []
  };
}

function loadBreachStats(filePath, poolName, nowMs = Date.now()) {
  if (!fs.existsSync(filePath)) {
    return { stats: createEmptyStats(poolName, nowMs), valid: false };
  }

  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!raw || typeof raw !== 'object') {
      return { stats: createEmptyStats(poolName, nowMs), valid: false };
    }

    const active = { '94': null, '96': null };
    for (const th of THRESHOLDS) {
      const key = String(th);
      const entry = raw.active && raw.active[key];
      if (entry && typeof entry.start === 'string') {
        active[key] = {
          start: entry.start,
          lastSeen: typeof entry.lastSeen === 'string' ? entry.lastSeen : entry.start,
          peakUtil: typeof entry.peakUtil === 'number' ? entry.peakUtil : th
        };
      }
    }

    const stats = {
      pool: raw.pool || poolName,
      trackingStartedAt: typeof raw.trackingStartedAt === 'string' ? raw.trackingStartedAt : new Date(nowMs).toISOString(),
      active,
      events: Array.isArray(raw.events) ? raw.events : []
    };
    return { stats, valid: true };
  } catch (err) {
    console.warn(`Failed to parse ${filePath}, reinitializing:`, err.message);
    return { stats: createEmptyStats(poolName, nowMs), valid: false };
  }
}

function closeEpisode(events, threshold, startIso, endMs, peakUtil) {
  const startMs = Date.parse(startIso);
  const safeEndMs = Math.max(startMs, endMs);
  const minutes = Math.max(1, Math.round((safeEndMs - startMs) / 60000));
  events.push({
    threshold,
    start: startIso,
    end: new Date(safeEndMs).toISOString(),
    minutes,
    peakUtil: Number(peakUtil.toFixed(2))
  });
}

function updateBreachStats(filePath, poolName, currentUtil, nowMs = Date.now()) {
  const { stats, valid } = loadBreachStats(filePath, poolName, nowMs);
  if (typeof currentUtil !== 'number' || Number.isNaN(currentUtil)) {
    return { changed: false, stats };
  }

  const util = Number(currentUtil.toFixed(2));
  const nowIso = new Date(nowMs).toISOString();
  let changed = !valid;

  for (const th of THRESHOLDS) {
    const key = String(th);
    const entry = stats.active[key];

    if (entry) {
      const startMs = Date.parse(entry.start);
      const lastSeenMs = Date.parse(entry.lastSeen || entry.start);
      const safeStartMs = Number.isNaN(startMs) ? nowMs : startMs;
      const safeLastSeenMs = Number.isNaN(lastSeenMs) ? safeStartMs : lastSeenMs;
      const peak = Math.max(Number(entry.peakUtil || th), th);
      const gapMs = nowMs - safeLastSeenMs;

      if (gapMs > MAX_GAP_MS) {
        // Stale gap guard: close the old episode near its last seen check rather than inflating hours.
        closeEpisode(stats.events, th, new Date(safeStartMs).toISOString(), safeLastSeenMs + FALLBACK_WINDOW_MS, peak);
        stats.active[key] = util >= th ? { start: nowIso, lastSeen: nowIso, peakUtil: util } : null;
        changed = true;
      } else if (util >= th) {
        const elapsedSinceSeen = nowMs - safeLastSeenMs;
        if (elapsedSinceSeen >= HEARTBEAT_MS || util >= peak + 0.25) {
          entry.lastSeen = nowIso;
          entry.peakUtil = Math.max(peak, util);
          changed = true;
        }
      } else {
        closeEpisode(stats.events, th, new Date(safeStartMs).toISOString(), nowMs, peak);
        stats.active[key] = null;
        changed = true;
      }
    } else if (util >= th) {
      stats.active[key] = {
        start: nowIso,
        lastSeen: nowIso,
        peakUtil: util
      };
      changed = true;
    }
  }

  const cutoffMs = nowMs - RETENTION_MS;
  const retained = stats.events.filter((ev) => {
    const endMs = Date.parse(ev && ev.end);
    return !Number.isNaN(endMs) && endMs >= cutoffMs;
  });
  if (retained.length !== stats.events.length) {
    stats.events = retained;
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, JSON.stringify(stats, null, 2) + '\n', 'utf8');
    console.log(`Updated ${filePath} saved.`);
  }

  return { changed, stats };
}

module.exports = {
  THRESHOLDS,
  loadBreachStats,
  updateBreachStats
};
