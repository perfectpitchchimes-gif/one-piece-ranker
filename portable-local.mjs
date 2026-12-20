import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import vm from 'node:vm';
import { loadEnvFiles } from './server/env.mjs';
import { createRateLimiter } from './server/rate-limit.mjs';
import { createCommunityStore, CommunityError } from './server/community.mjs';
import { createGeminiBattleEngine, GeminiBattleError } from './server/gemini-battle.mjs';
import { ARC_IDS } from './server/arcs.mjs';
import { EGGHEAD_VITALS } from './server/egghead-vitals.mjs';

const ROOT = dirname(fileURLToPath(import.meta.url));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
};

const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

const contained = (base, target) => {
  const rel = relative(base, target);
  return Boolean(rel) && rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel);
};

async function buildPortraitLoader(publicRoot) {
  const idToRelPath = new Map();
  try {
    const idxSrc = await readFile(resolve(publicRoot, 'assets', 'portrait-index.js'), 'utf8');
    const ctx = vm.createContext({});
    vm.runInContext(
      idxSrc + '\n;this.__OUT__ = { assets: LOCAL_PORTRAIT_ASSETS, records: LOCAL_PORTRAITS };',
      ctx
    );
    const assets = ctx.__OUT__?.assets || {};
    const records = ctx.__OUT__?.records || {};
    for (const [id, rec] of Object.entries(records)) {
      if (rec?.asset && assets[rec.asset]) {
        idToRelPath.set(Number(id), assets[rec.asset]);
      }
    }
    // Prefer upgraded high-res portraits when available in portrait-upgrades.manifest.json
    try {
      const upg = JSON.parse(
        await readFile(resolve(publicRoot, 'assets', 'portrait-upgrades.manifest.json'), 'utf8')
      );
      for (const item of upg.sourceUpgrades || []) {
        if (Number.isInteger(item.id) && item.displayAsset) {
          const candidate = `assets/portraits/${item.displayAsset}.webp`;
          idToRelPath.set(item.id, assets[item.displayAsset] || candidate);
        }
      }
    } catch {
      // Optional upgrade manifest
    }
    // Also load portrait-additions-data.js (Dr. Vegapunk #1233, Ochoku #1231, Silver Axe #1232)
    try {
      const addSrc = await readFile(resolve(publicRoot, 'assets', 'portrait-additions-data.js'), 'utf8');
      const addCtx = vm.createContext({});
      vm.runInContext(addSrc + '\n;this.__ADD__ = PORTRAIT_ADDITIONS;', addCtx);
      for (const [id, rec] of Object.entries(addCtx.__ADD__ || {})) {
        if (rec?.src) idToRelPath.set(Number(id), rec.src);
      }
    } catch {
      // Optional additions
    }
    // Also load Egghead expansion portraits (IDs 1258..1320)
    try {
      const eggSrc = await readFile(resolve(publicRoot, 'assets', 'egghead-expansion.js'), 'utf8');
      const eggCtx = vm.createContext({});
      vm.runInContext(eggSrc, eggCtx);
      for (const [id, rec] of Object.entries(eggCtx.EGGHEAD_PORTRAITS || {})) {
        if (rec?.src) idToRelPath.set(Number(id), rec.src);
      }
    } catch {
      // Optional Egghead expansion
    }
  } catch {
    // Portrait index optional in minimal test harnesses
  }

  return async function loadPortraitBytes(charId) {
    const rel = idToRelPath.get(Number(charId));
    if (!rel) return null;
    const fullPath = resolve(publicRoot, rel);
    if (!contained(publicRoot, fullPath)) return null;
    try {
      const buffer = await readFile(fullPath);
      const ext = extname(fullPath).toLowerCase();
      const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.png' ? 'image/png' : 'image/webp';
      return { buffer, mimeType };
    } catch {
      return null;
    }
  };
}

async function buildFighterLookup(rootDir, catalog) {
  const roster = new Map();
  let curatedEvidence = [];
  try {
    const baseData = JSON.parse(await readFile(resolve(rootDir, 'worker', 'data', 'data.json'), 'utf8'));
    for (const entry of baseData.roster || []) {
      roster.set(entry.id, { id: entry.id, name: entry.name });
    }
    curatedEvidence = baseData.evidence || [];
  } catch {
    // Fallback below
  }

  let summaries = {};
  try {
    const rawSummaries = JSON.parse(
      await readFile(resolve(rootDir, 'public', 'assets', 'character-summaries.json'), 'utf8')
    );
    const list = Array.isArray(rawSummaries?.profiles)
      ? rawSummaries.profiles
      : Array.isArray(rawSummaries?.entries)
        ? rawSummaries.entries
        : null;
    if (list) {
      for (const e of list) summaries[e.id] = e;
    } else if (rawSummaries && typeof rawSummaries === 'object') {
      summaries = rawSummaries;
    }
  } catch {
    // Optional
  }

  // Also read character-db-index.js so affiliation/species/era/abilities enrich Gemini grounding
  let dbMetaById = {};
  try {
    const dbSrc = await readFile(resolve(rootDir, 'public', 'assets', 'character-db-index.js'), 'utf8');
    const dbCtx = vm.createContext({ window: {} });
    dbCtx.globalThis = dbCtx;
    vm.runInContext(dbSrc, dbCtx);
    dbMetaById = dbCtx.window?.CharacterDBIndex?.BY_ID || dbCtx.CharacterDBIndex?.BY_ID || {};
  } catch {
    // Optional DB index
  }

  // Merge Egghead expansion roster (IDs 1258..1320) & Egghead-era profile summaries
  try {
    const eggSrc = await readFile(resolve(rootDir, 'public', 'assets', 'egghead-expansion.js'), 'utf8');
    const eggCtx = vm.createContext({});
    vm.runInContext(eggSrc, eggCtx);
    for (const row of eggCtx.EGGHEAD_ROSTER_ADDITIONS || []) {
      const [name, aff, race, saga, notes, id] = row;
      if (Number.isInteger(id)) {
        roster.set(id, { id, name, aff, race, saga, notes });
      }
    }
    for (const [id, text] of Object.entries(eggCtx.EGGHEAD_PROFILE_UPDATES || {})) {
      if (typeof text === 'string' && text.trim()) summaries[id] = text;
    }
  } catch {
    // Optional Egghead expansion
  }

  function getFighterProfile(id) {
    const base = roster.get(id);
    if (!base) return null;
    const catChar = catalog?.characters?.[String(id)];
    const facts = Array.isArray(catChar?.facts)
      ? catChar.facts
          .filter(f => f.status === 'reviewed' && ['in_scope', 'not_applied'].includes(f.cutoffStatus))
          .slice(0, 12)
          .map(f => ({ field: f.field, value: f.displayValue || f.value }))
      : [];
    const summaryEntry = summaries[id] || summaries[String(id)];
    const summaryText = typeof summaryEntry === 'string'
      ? summaryEntry
      : summaryEntry?.description || summaryEntry?.summary || summaryEntry?.text || '';
    const meta = dbMetaById[id] || dbMetaById[String(id)] || null;
    return {
      id: base.id,
      name: catChar?.name || base.name,
      affiliation: meta?.aff || base.aff || undefined,
      species: meta?.sp || base.race || undefined,
      heightCm: Number.isFinite(meta?.h) ? meta.h : undefined,
      era: meta?.era || base.saga || undefined,
      summary: summaryText || undefined,
      reviewedFacts: facts.length ? facts : undefined
    };
  }

  return { roster, validCharacterIds: new Set(roster.keys()), curatedEvidence, getFighterProfile };
}

async function readJsonBody(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('Request too large.');
      err.status = 413;
      err.code = 'PAYLOAD_TOO_LARGE';
      throw err;
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  try {
    return JSON.parse(text);
  } catch {
    const err = new Error('Invalid JSON body.');
    err.status = 400;
    err.code = 'INVALID_JSON';
    throw err;
  }
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function envPositiveInt(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function formatRetryWait(sec) {
  const s = Math.max(1, Math.ceil(Number(sec) || 1));
  if (s < 60) return `${s}s`;
  const mins = Math.ceil(s / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
}

export function createPortableHandler({
  publicRoot,
  catalog = null,
  fighterLookup,
  gemini = null,
  community = null,
  rateLimiter = null,
  geminiLimits = null,
  host = '127.0.0.1',
  port = 4173,
  allowPublicHost = false
}) {
  const limits = {
    battleHourly: geminiLimits?.battleHourly ?? envPositiveInt('GEMINI_BATTLE_HOURLY_LIMIT', 18),
    battleDaily: geminiLimits?.battleDaily ?? envPositiveInt('GEMINI_BATTLE_DAILY_LIMIT', 45),
    panelHourly: geminiLimits?.panelHourly ?? envPositiveInt('GEMINI_PANEL_HOURLY_LIMIT', 18),
    panelDaily: geminiLimits?.panelDaily ?? envPositiveInt('GEMINI_PANEL_DAILY_LIMIT', 45),
    globalBattleDaily: geminiLimits?.globalBattleDaily ?? envPositiveInt('GEMINI_GLOBAL_DAILY_BATTLE_LIMIT', 300),
    globalPanelDaily: geminiLimits?.globalPanelDaily ?? envPositiveInt('GEMINI_GLOBAL_DAILY_PANEL_LIMIT', 300)
  };
  const localAddress = `http://${host}:${port}`;
  const isAllowedHost = raw => {
    if (!raw) return false;
    if (allowPublicHost) return true;
    return raw === `${host}:${port}` || raw === `localhost:${port}` || raw === `127.0.0.1:${port}`;
  };

  const isOriginAllowed = (req, expectedHost) => {
    const origin = req.headers.origin;
    if (!origin) return false;
    if (origin === `http://${expectedHost}` || origin === `https://${expectedHost}`) return true;
    if (!allowPublicHost) return false;
    const forwardedProto = req.headers['x-forwarded-proto']?.split(',')[0].trim();
    const forwardedHost = req.headers['x-forwarded-host']?.split(',')[0].trim() || expectedHost;
    if (forwardedProto && origin === `${forwardedProto}://${forwardedHost}`) return true;
    return false;
  };

  const getClientIp = req => {
    const realIp = req.headers['x-real-ip'];
    if (typeof realIp === 'string' && realIp.trim()) return realIp.trim();
    const fwd = req.headers['x-forwarded-for'];
    if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
    return req.socket?.remoteAddress || 'local';
  };

  const battleRulesForIp = ip => [
    { bucket: 'gemini-battle-hr', key: ip, limit: limits.battleHourly, windowMs: HOUR_MS, scope: 'hourly' },
    { bucket: 'gemini-battle-day', key: ip, limit: limits.battleDaily, windowMs: DAY_MS, scope: 'daily' },
    { bucket: 'gemini-battle-global-day', key: 'all', limit: limits.globalBattleDaily, windowMs: DAY_MS, scope: 'global' }
  ];

  const panelRulesForIp = ip => [
    { bucket: 'gemini-panel-hr', key: ip, limit: limits.panelHourly, windowMs: HOUR_MS, scope: 'hourly' },
    { bucket: 'gemini-panel-day', key: ip, limit: limits.panelDaily, windowMs: DAY_MS, scope: 'daily' },
    { bucket: 'gemini-panel-global-day', key: 'all', limit: limits.globalPanelDaily, windowMs: DAY_MS, scope: 'global' }
  ];

  const buildQuotaSummary = ip => {
    if (!rateLimiter || typeof rateLimiter.peek !== 'function') return null;
    const summarize = rules => {
      const [hr, day, glob] = rules.map(r => rateLimiter.peek(r.bucket, r.key, r));
      const remaining = Math.min(hr.remaining, day.remaining, glob.remaining);
      const retryAfterSec = !hr.allowed ? hr.retryAfterSec : !day.allowed ? day.retryAfterSec : !glob.allowed ? glob.retryAfterSec : 0;
      const blockedScope = !hr.allowed ? 'hourly' : !day.allowed ? 'daily' : !glob.allowed ? 'global' : null;
      return {
        remaining,
        hourlyRemaining: hr.remaining,
        hourlyLimit: hr.limit,
        dailyRemaining: day.remaining,
        dailyLimit: day.limit,
        globalDailyRemaining: glob.remaining,
        globalDailyLimit: glob.limit,
        retryAfterSec,
        blockedScope
      };
    };
    return {
      battle: summarize(battleRulesForIp(ip)),
      panel: summarize(panelRulesForIp(ip))
    };
  };

  const formatQuotaError = (kindLabel, failed) => {
    const wait = formatRetryWait(failed.retryAfterSec);
    if (failed.scope === 'global') {
      return `The server's shared daily ${kindLabel} cap (${failed.limit}/day) has been reached. Try again in ${wait}.`;
    }
    if (failed.scope === 'daily') {
      return `You reached the daily ${kindLabel} limit (${failed.limit}/24h). Try again in ${wait}.`;
    }
    return `You reached the hourly ${kindLabel} limit (${failed.limit}/hr). Try again in ${wait}.`;
  };

  const sendJson = (res, status, body, extraHeaders = {}) => {
    res.writeHead(status, {
      ...BASE_HEADERS,
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders
    });
    res.end(JSON.stringify(body));
  };

  const sendError = (res, status, code, message, extraHeaders = {}) =>
    sendJson(res, status, { code, error: message, accepted: false }, extraHeaders);

  return async (req, res) => {
    try {
      const reqHost = req.headers.host;
      if (!isAllowedHost(reqHost)) {
        return sendError(res, 403, 'ORIGIN_REJECTED', 'Open the Ranker from its valid host address.');
      }
      if (req.headers['sec-fetch-site'] === 'cross-site') {
        return sendError(res, 403, 'ORIGIN_REJECTED', 'Cross-site requests are not allowed.');
      }
      if (req.headers.origin && !isOriginAllowed(req, reqHost)) {
        return sendError(res, 403, 'ORIGIN_REJECTED', 'Request origin rejected.');
      }
      if (!req.url?.startsWith('/') || req.url.startsWith('//')) {
        return sendError(res, 400, 'INVALID_REQUEST', 'Invalid URL.');
      }

      let url, path;
      try {
        url = new URL(req.url, `http://${reqHost}`);
        path = decodeURIComponent(url.pathname);
      } catch {
        return sendError(res, 400, 'INVALID_REQUEST', 'Invalid URL.');
      }
      if (path.includes('\\') || path.includes('\0')) {
        return sendError(res, 400, 'INVALID_REQUEST', 'Invalid URL.');
      }

      // Health check for hosting platforms
      if (path === '/api/health' && req.method === 'GET') {
        return sendJson(res, 200, {
          ok: true,
          hostMode: allowPublicHost ? 'public' : 'local',
          geminiEnabled: Boolean(gemini),
          communityEnabled: Boolean(community)
        });
      }

      // Existing v28 private cloud sync route (remains local-only)
      if (path === '/api/save' || path.startsWith('/api/save/')) {
        return sendError(res, 503, 'LOCAL_ONLY', 'Saved in this browser. Use Export JSON backup or publish to Community.');
      }

      // Existing v28 legacy hosted battle status (kept intact so v28 Battle UI never breaks)
      if (path === '/api/battle/status' && req.method === 'GET') {
        return sendJson(res, 200, {
          state: 'blocked',
          mode: 'blocked',
          enabled: false,
          activeRunId: null,
          latestRunId: null,
          disabledReason: gemini ? 'use-gemini-arena' : 'local-only',
          historyEnabled: false,
          hosted: false,
          model: null,
          imageModel: null
        });
      }
      if (path.startsWith('/api/battle/')) {
        return sendError(res, 503, 'LOCAL_ONLY', 'Legacy hosted OpenAI battle route is disabled. Use the Gemini Battle Arena.');
      }

      // ---- NEW: Gemini Battle Arena routes ----
      if (path === '/api/gemini-battle/status' && req.method === 'GET') {
        const ip = getClientIp(req);
        return sendJson(res, 200, {
          enabled: Boolean(gemini),
          provider: gemini ? 'gemini' : null,
          textModel: gemini?.textModel || null,
          imageModel: gemini?.imageModel || null,
          panelSupported: Boolean(gemini),
          quota: gemini ? buildQuotaSummary(ip) : null
        });
      }

      if (path === '/api/gemini-battle/analyze' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini) {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY in .env.local (or host env vars) to enable Gemini Battle Arena.');
        }
        try {
          const body = await readJsonBody(req, 2048);
          const leftId = body?.left;
          const rightId = body?.right;
          const leftPartnerId = Number.isInteger(body?.leftPartner) ? body.leftPartner : null;
          const rightPartnerId = Number.isInteger(body?.rightPartner) ? body.rightPartner : null;
          if (!Number.isInteger(leftId) || !Number.isInteger(rightId) || leftId === rightId) {
            return sendError(res, 400, 'INVALID_MATCH', 'Choose two different roster characters.');
          }
          const allChosen = [leftId, rightId, leftPartnerId, rightPartnerId].filter(Number.isInteger);
          if (new Set(allChosen).size !== allChosen.length) {
            return sendError(res, 400, 'INVALID_MATCH', 'Every fighter in a 2v2 tag-team battle must be distinct.');
          }
          const leftFighter = fighterLookup.getFighterProfile(leftId);
          const rightFighter = fighterLookup.getFighterProfile(rightId);
          const leftPartner = leftPartnerId !== null ? fighterLookup.getFighterProfile(leftPartnerId) : null;
          const rightPartner = rightPartnerId !== null ? fighterLookup.getFighterProfile(rightPartnerId) : null;
          if (!leftFighter || !rightFighter || (leftPartnerId !== null && !leftPartner) || (rightPartnerId !== null && !rightPartner)) {
            return sendError(res, 400, 'INVALID_MATCH', 'Unknown character ID.');
          }
          const ip = getClientIp(req);
          if (rateLimiter) {
            const check = typeof rateLimiter.checkAll === 'function'
              ? rateLimiter.checkAll(battleRulesForIp(ip))
              : { allowed: true };
            if (!check.allowed) {
              return sendJson(
                res,
                429,
                {
                  code: 'RATE_LIMITED',
                  error: formatQuotaError('battle narration', check.failed),
                  accepted: false,
                  retryAfterSec: check.failed.retryAfterSec,
                  quota: buildQuotaSummary(ip)
                },
                { 'Retry-After': String(check.failed.retryAfterSec) }
              );
            }
          }
          const evidence = fighterLookup.curatedEvidence.filter(
            e => Array.isArray(e.ids) && e.ids.includes(leftId) && e.ids.includes(rightId)
          );
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const analysis = await gemini.analyzeBattle({
            leftFighter,
            rightFighter,
            leftPartner,
            rightPartner,
            curatedEvidence: evidence,
            stage: typeof body?.stage === 'string' ? body.stage : 'dynamic',
            mode: typeof body?.mode === 'string' ? body.mode : 'canon',
            signal: ac.signal
          });
          let battleId = null;
          if (community) {
            try {
              const saved = community.saveBattle({
                leftId,
                rightId,
                leftName: leftFighter.name,
                rightName: rightFighter.name,
                leftPartnerId: leftPartner?.id ?? null,
                leftPartnerName: leftPartner?.name ?? null,
                rightPartnerId: rightPartner?.id ?? null,
                rightPartnerName: rightPartner?.name ?? null,
                stage: analysis.stage || 'neutral',
                mode: analysis.mode || 'canon',
                verdict: analysis.verdict,
                confidence: analysis.confidence,
                headline: analysis.headline,
                summary: analysis.summary,
                playByPlay: analysis.playByPlay,
                reasoning: analysis.reasoning,
                uncertainty: analysis.uncertainty,
                scenePrompt: analysis.scenePrompt
              });
              battleId = saved.id;
            } catch {
              // Archive persistence is non-fatal
            }
          }
          return sendJson(res, 200, { ...analysis, battleId, quota: buildQuotaSummary(ip) });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Battle narration failed.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/gemini-battle/panel' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini) {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY in .env.local (or host env vars) to enable Battle Panel generation.');
        }
        try {
          const body = await readJsonBody(req, 16384);
          const leftId = body?.left;
          const rightId = body?.right;
          const leftPartnerId = Number.isInteger(body?.leftPartner) ? body.leftPartner : null;
          const rightPartnerId = Number.isInteger(body?.rightPartner) ? body.rightPartner : null;
          if (!Number.isInteger(leftId) || !Number.isInteger(rightId) || leftId === rightId) {
            return sendError(res, 400, 'INVALID_MATCH', 'Choose two different roster characters.');
          }
          const allChosen = [leftId, rightId, leftPartnerId, rightPartnerId].filter(Number.isInteger);
          if (new Set(allChosen).size !== allChosen.length) {
            return sendError(res, 400, 'INVALID_MATCH', 'Every fighter in a 2v2 tag-team battle must be distinct.');
          }
          const leftFighter = fighterLookup.getFighterProfile(leftId);
          const rightFighter = fighterLookup.getFighterProfile(rightId);
          const leftPartner = leftPartnerId !== null ? fighterLookup.getFighterProfile(leftPartnerId) : null;
          const rightPartner = rightPartnerId !== null ? fighterLookup.getFighterProfile(rightPartnerId) : null;
          if (!leftFighter || !rightFighter || (leftPartnerId !== null && !leftPartner) || (rightPartnerId !== null && !rightPartner)) {
            return sendError(res, 400, 'INVALID_MATCH', 'Unknown character ID.');
          }
          const ip = getClientIp(req);
          if (rateLimiter) {
            const check = typeof rateLimiter.checkAll === 'function'
              ? rateLimiter.checkAll(panelRulesForIp(ip))
              : { allowed: true };
            if (!check.allowed) {
              return sendJson(
                res,
                429,
                {
                  code: 'RATE_LIMITED',
                  error: formatQuotaError('manga panel', check.failed),
                  accepted: false,
                  retryAfterSec: check.failed.retryAfterSec,
                  quota: buildQuotaSummary(ip)
                },
                { 'Retry-After': String(check.failed.retryAfterSec) }
              );
            }
          }
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const panel = await gemini.generateBattlePanel({
            leftFighter,
            rightFighter,
            leftPartner,
            rightPartner,
            scenePrompt: typeof body?.scenePrompt === 'string' ? body.scenePrompt : '',
            verdict: typeof body?.verdict === 'string' ? body.verdict : '',
            headline: typeof body?.headline === 'string' ? body.headline : '',
            summary: typeof body?.summary === 'string' ? body.summary : '',
            playByPlay: Array.isArray(body?.playByPlay) ? body.playByPlay : [],
            mode: typeof body?.mode === 'string' ? body.mode : 'canon',
            style: typeof body?.style === 'string' ? body.style : 'manga',
            stage: typeof body?.stage === 'string' ? body.stage : 'dynamic',
            signal: ac.signal
          });
          if (community && typeof body?.battleId === 'string') {
            try {
              if (Array.isArray(panel.pages) && panel.pages.length > 1 && typeof community.attachBattlePages === 'function') {
                community.attachBattlePages(body.battleId, panel.pages);
              } else {
                community.attachBattlePanel(body.battleId, {
                  style: panel.style,
                  styleLabel: panel.styleLabel,
                  imageSize: panel.imageSize || '2K',
                  dataUrl: panel.dataUrl,
                  interactionId: panel.interactionId || null,
                  pageIndex: 0
                });
              }
            } catch {
              // Non-fatal
            }
          }
          return sendJson(res, 200, { ...panel, quota: buildQuotaSummary(ip) });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Battle panel generation failed.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/gemini-battle/edit-panel' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini || typeof gemini.editBattlePanel !== 'function') {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY to enable Nano Banana 3 multi-turn spread editing.');
        }
        try {
          const body = await readJsonBody(req, 8192);
          const interactionId = typeof body?.interactionId === 'string' ? body.interactionId.trim() : '';
          const instruction = typeof body?.instruction === 'string' ? body.instruction.trim() : '';
          const preset = typeof body?.preset === 'string' ? body.preset.trim() : '';
          if (!interactionId) {
            return sendError(res, 400, 'INVALID_EDIT', 'Generate a battle spread first before editing it.');
          }
          if (!preset && !instruction) {
            return sendError(res, 400, 'INVALID_EDIT', 'Choose an edit preset or describe what to tweak.');
          }
          const ip = getClientIp(req);
          if (rateLimiter) {
            const check = typeof rateLimiter.checkAll === 'function'
              ? rateLimiter.checkAll(panelRulesForIp(ip))
              : { allowed: true };
            if (!check.allowed) {
              return sendJson(
                res,
                429,
                {
                  code: 'RATE_LIMITED',
                  error: formatQuotaError('manga panel edit', check.failed),
                  accepted: false,
                  retryAfterSec: check.failed.retryAfterSec,
                  quota: buildQuotaSummary(ip)
                },
                { 'Retry-After': String(check.failed.retryAfterSec) }
              );
            }
          }
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const editPageIdx = Number.isInteger(body?.pageIndex) ? body.pageIndex : 0;
          const editStyle = typeof body?.style === 'string' ? body.style : 'manga';
          const sourceImage = editStyle === 'chapter6' && community && typeof body?.battleId === 'string' && typeof community.getBattleImage === 'function'
            ? community.getBattleImage(body.battleId, editPageIdx)
            : null;
          const edited = await gemini.editBattlePanel({
            interactionId,
            instruction,
            preset,
            style: editStyle,
            imageSize: typeof body?.imageSize === 'string' ? body.imageSize : '',
            sourceImage,
            signal: ac.signal
          });
          if (community && typeof body?.battleId === 'string') {
            try {
              community.attachBattlePanel(body.battleId, {
                style: edited.style,
                styleLabel: edited.styleLabel,
                imageSize: edited.imageSize || '2K',
                dataUrl: edited.dataUrl,
                interactionId: edited.interactionId || interactionId,
                pageIndex: editPageIdx
              });
            } catch {
              // Non-fatal
            }
          }
          return sendJson(res, 200, { ...edited, quota: buildQuotaSummary(ip) });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Battle spread edit failed.';
          return sendError(res, status, code, msg);
        }
      }

      // ---- Cached Full-Body Transparent Character Cutouts (Nano Banana 3 v1beta RGBA) ----
      const cutoutImgMatch = req.method === 'GET' && path.match(/^\/api\/character-cutout\/(\d+)\/image$/i);
      if (cutoutImgMatch) {
        if (!community || typeof community.getCharacterCutout !== 'function') {
          return sendError(res, 404, 'NOT_FOUND', 'Character cutout unavailable.');
        }
        const cutout = community.getCharacterCutout(Number(cutoutImgMatch[1]));
        if (!cutout?.buffer) return sendError(res, 404, 'NOT_FOUND', 'Character cutout not cached yet.');
        res.writeHead(200, {
          ...BASE_HEADERS,
          'Content-Type': cutout.mimeType,
          'Content-Length': cutout.buffer.length,
          'Cache-Control': 'public, max-age=604800'
        });
        return res.end(cutout.buffer);
      }

      if (path === '/api/gemini-battle/auto-fix' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini || typeof gemini.autoFixBattleSpread !== 'function') {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY to enable accuracy verification.');
        }
        try {
          const body = await readJsonBody(req, 16_000_000);
          const leftId = body?.left;
          const rightId = body?.right;
          const leftPartnerId = Number.isInteger(body?.leftPartner) ? body.leftPartner : null;
          const rightPartnerId = Number.isInteger(body?.rightPartner) ? body.rightPartner : null;
          if (!Number.isInteger(leftId) || !Number.isInteger(rightId) || leftId === rightId) {
            return sendError(res, 400, 'INVALID_FIGHTERS', 'Valid fighter IDs are required.');
          }
          const leftFighter = fighterLookup.getFighterProfile(leftId);
          const rightFighter = fighterLookup.getFighterProfile(rightId);
          const leftPartner = leftPartnerId !== null ? fighterLookup.getFighterProfile(leftPartnerId) : null;
          const rightPartner = rightPartnerId !== null ? fighterLookup.getFighterProfile(rightPartnerId) : null;
          if (!leftFighter || !rightFighter) {
            return sendError(res, 400, 'INVALID_FIGHTERS', 'Unknown character ID.');
          }
          const pageIdx = Number.isInteger(body?.pageIndex) ? body.pageIndex : 0;
          let spreadImg = community && typeof body?.battleId === 'string' && typeof community.getBattleImage === 'function'
            ? community.getBattleImage(body.battleId, pageIdx)
            : null;
          if (!spreadImg && typeof body?.dataUrl === 'string') {
            const m = body.dataUrl.match(/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/);
            if (m) spreadImg = { mimeType: m[1], buffer: Buffer.from(m[2], 'base64') };
          }
          if (!spreadImg?.buffer) {
            return sendError(res, 400, 'INVALID_EDIT', 'No spread image found to verify.');
          }
          const ip = getClientIp(req);
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const result = await gemini.autoFixBattleSpread({
            spreadBuffer: spreadImg.buffer,
            spreadMimeType: spreadImg.mimeType,
            leftFighter,
            leftPartner,
            rightFighter,
            rightPartner,
            verdict: typeof body?.verdict === 'string' ? body.verdict : '',
            style: typeof body?.style === 'string' ? body.style : 'manga',
            imageSize: typeof body?.imageSize === 'string' ? body.imageSize : '2K',
            isFinalSpread: body?.isFinalSpread !== false,
            signal: ac.signal
          });
          if (result.patched && community && typeof body?.battleId === 'string') {
            try {
              community.attachBattlePanel(body.battleId, {
                style: result.style,
                styleLabel: result.styleLabel,
                imageSize: result.imageSize || '2K',
                dataUrl: result.dataUrl,
                interactionId: result.interactionId || body?.interactionId || null,
                pageIndex: pageIdx
              });
            } catch {
              // Non-fatal
            }
          }
          return sendJson(res, 200, { ...result, quota: buildQuotaSummary(ip) });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Accuracy verification failed.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/gemini-battle/next-page' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini || typeof gemini.continueBattleChapter !== 'function') {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY to enable multi-spread chapter continuation.');
        }
        try {
          const body = await readJsonBody(req, 8192);
          const interactionId = typeof body?.interactionId === 'string' ? body.interactionId.trim() : '';
          if (!interactionId) {
            return sendError(res, 400, 'INVALID_CONTINUATION', 'Generate Pages 1–2 first before drawing the next spread.');
          }
          const pageIndex = Math.max(1, Math.min(3, Number(body?.pageIndex) || 1));
          const ip = getClientIp(req);
          if (rateLimiter) {
            const check = typeof rateLimiter.checkAll === 'function'
              ? rateLimiter.checkAll(panelRulesForIp(ip))
              : { allowed: true };
            if (!check.allowed) {
              return sendJson(
                res,
                429,
                {
                  code: 'RATE_LIMITED',
                  error: formatQuotaError('manga chapter spread', check.failed),
                  accepted: false,
                  retryAfterSec: check.failed.retryAfterSec,
                  quota: buildQuotaSummary(ip)
                },
                { 'Retry-After': String(check.failed.retryAfterSec) }
              );
            }
          }
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const nextSpread = await gemini.continueBattleChapter({
            interactionId,
            pageIndex,
            direction: typeof body?.direction === 'string' ? body.direction : '',
            style: typeof body?.style === 'string' ? body.style : 'manga',
            imageSize: typeof body?.imageSize === 'string' ? body.imageSize : '',
            leftName: typeof body?.leftName === 'string' ? body.leftName : 'Fighter 1',
            rightName: typeof body?.rightName === 'string' ? body.rightName : 'Fighter 2',
            verdict: typeof body?.verdict === 'string' ? body.verdict : '',
            headline: typeof body?.headline === 'string' ? body.headline : '',
            summary: typeof body?.summary === 'string' ? body.summary : '',
            signal: ac.signal
          });
          if (community && typeof body?.battleId === 'string') {
            try {
              community.appendBattlePage(body.battleId, {
                style: nextSpread.style,
                styleLabel: nextSpread.styleLabel,
                imageSize: nextSpread.imageSize || '2K',
                dataUrl: nextSpread.dataUrl,
                interactionId: nextSpread.interactionId || interactionId
              });
            } catch {
              // Non-fatal
            }
          }
          return sendJson(res, 200, { ...nextSpread, quota: buildQuotaSummary(ip) });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Could not draw next manga spread.';
          return sendError(res, status, code, msg);
        }
      }

      // ---- Hall of Clashes Battle Archive routes (fast lazy-loaded images) ----
      const archiveImgMatch = req.method === 'GET' && path.match(/^\/api\/gemini-battle\/archive\/([a-f0-9-]{36})\/image$/i);
      if (archiveImgMatch) {
        if (!community || typeof community.getBattleImage !== 'function') {
          return sendError(res, 404, 'NOT_FOUND', 'Image unavailable.');
        }
        const pageIdx = Math.max(0, Math.min(3, Number(url.searchParams.get('page')) || 0));
        const img = community.getBattleImage(archiveImgMatch[1], pageIdx);
        if (!img?.buffer) return sendError(res, 404, 'NOT_FOUND', 'Battle panel image not found.');
        res.writeHead(200, {
          ...BASE_HEADERS,
          'Content-Type': img.mimeType,
          'Content-Length': img.buffer.length,
          'Cache-Control': 'public, max-age=86400'
        });
        return res.end(img.buffer);
      }

      if (path === '/api/gemini-battle/archive' && req.method === 'GET') {
        if (!community) return sendJson(res, 200, { battles: [], total: 0 });
        const reqLimit = Number(url.searchParams.get('limit'));
        const limit = Number.isInteger(reqLimit) && reqLimit > 0 ? reqLimit : null;
        const battles = community.listBattles(limit, { includeInlineData: false });
        return sendJson(res, 200, { battles, total: battles.length });
      }

      if (path === '/api/gemini-battle/archive/cheer' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Archive unavailable.');
        try {
          const body = await readJsonBody(req, 512);
          return sendJson(res, 200, community.cheerBattle(body?.id));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not cheer battle.';
          return sendError(res, status, code, msg);
        }
      }

      // ---- Custom Transparent Pirate Jolly Roger routes (Nano Banana 3 native alpha) ----
      const jrImgMatch = req.method === 'GET' && path.match(/^\/api\/community\/jolly-roger\/([a-f0-9-]{36})\/image$/i);
      if (jrImgMatch) {
        if (!community || typeof community.getJollyRogerImage !== 'function') {
          return sendError(res, 404, 'NOT_FOUND', 'Jolly Roger unavailable.');
        }
        const img = community.getJollyRogerImage(jrImgMatch[1]);
        if (!img?.buffer) return sendError(res, 404, 'NOT_FOUND', 'Jolly Roger not found.');
        res.writeHead(200, {
          ...BASE_HEADERS,
          'Content-Type': img.mimeType,
          'Content-Length': img.buffer.length,
          'Cache-Control': 'public, max-age=86400'
        });
        return res.end(img.buffer);
      }

      if (path === '/api/community/jolly-roger' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!gemini || typeof gemini.generateJollyRoger !== 'function') {
          return sendError(res, 503, 'GEMINI_UNCONFIGURED', 'Set GEMINI_API_KEY to generate transparent Jolly Roger emblems.');
        }
        try {
          const body = await readJsonBody(req, 4096);
          const ip = getClientIp(req);
          if (rateLimiter && typeof rateLimiter.checkAll === 'function') {
            const check = rateLimiter.checkAll([
              { key: `jolly:h:${ip}`, limit: 3, windowMs: HOUR_MS, scope: 'hourly' },
              { key: `jolly:d:${ip}`, limit: 6, windowMs: DAY_MS, scope: 'daily' },
              { key: 'jolly:global:d', limit: 100, windowMs: DAY_MS, scope: 'global' }
            ]);
            if (!check.allowed) {
              return sendJson(
                res,
                429,
                {
                  code: 'RATE_LIMITED',
                  error: formatQuotaError('Jolly Roger emblem', check.failed),
                  retryAfterSec: check.failed.retryAfterSec
                },
                { 'Retry-After': String(check.failed.retryAfterSec) }
              );
            }
          }
          const favId = Number.isInteger(body?.favoriteCharId) ? body.favoriteCharId : null;
          const favoriteChar = favId !== null ? fighterLookup.getFighterProfile(favId) : null;
          const ac = new AbortController();
          res.on('close', () => { if (!res.writableEnded) ac.abort(); });
          const generated = await gemini.generateJollyRoger({
            prompt: typeof body?.prompt === 'string' ? body.prompt : '',
            displayName: typeof body?.displayName === 'string' ? body.displayName : '',
            favoriteChar,
            signal: ac.signal
          });
          let attached = null;
          if (community && (body?.editToken || body?.passcode)) {
            try {
              attached = community.setJollyRoger({
                editToken: body.editToken,
                passcode: body.passcode,
                dataUrl: generated.dataUrl
              });
            } catch {
              // Non-fatal if user hasn't synced yet — still return preview dataUrl!
            }
          }
          return sendJson(res, 200, {
            ...generated,
            jollyRogerUrl: attached?.jollyRogerUrl || null,
            attached: Boolean(attached)
          });
        } catch (err) {
          const status = err instanceof GeminiBattleError ? err.status : err?.status || 500;
          const code = err instanceof GeminiBattleError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof GeminiBattleError || err?.status ? err.message : 'Jolly Roger generation failed.';
          return sendError(res, status, code, msg);
        }
      }

      // ---- NEW: Community Aggregate Leaderboard routes ----
      if (path === '/api/community/summary' && req.method === 'GET') {
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        return sendJson(res, 200, community.getAggregate());
      }

      if (path === '/api/community/ranker' && req.method === 'GET') {
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        try {
          const id = url.searchParams.get('id') || '';
          return sendJson(res, 200, community.getSubmission(id));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : 500;
          const code = err instanceof CommunityError ? err.code : 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError ? err.message : 'Could not load ranker.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/community/submit' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        if (rateLimiter) {
          const lim = rateLimiter.check('community', getClientIp(req), { limit: 60, windowMs: 10 * 60 * 1000 });
          if (!lim.allowed) {
            return sendError(res, 429, 'RATE_LIMITED', `Too many community syncs. Try again in ${formatRetryWait(lim.retryAfterSec)}.`, {
              'Retry-After': String(lim.retryAfterSec)
            });
          }
        }
        try {
          const body = await readJsonBody(req, 131072);
          const saved = community.submitRanking(body);
          return sendJson(res, 200, saved);
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not save ranking.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/community/restore' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        if (rateLimiter) {
          const lim = rateLimiter.check('community-restore', getClientIp(req), { limit: 15, windowMs: 10 * 60 * 1000 });
          if (!lim.allowed) {
            return sendError(res, 429, 'RATE_LIMITED', `Too many restore attempts. Try again in ${formatRetryWait(lim.retryAfterSec)}.`, {
              'Retry-After': String(lim.retryAfterSec)
            });
          }
        }
        try {
          const body = await readJsonBody(req, 1024);
          return sendJson(res, 200, community.restoreByPasscode(body?.passcode));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not restore crew logbook.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/community/submission' && req.method === 'DELETE') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        try {
          const body = await readJsonBody(req, 1024);
          return sendJson(res, 200, community.deleteSubmission(body?.editToken, body?.passcode));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not remove submission.';
          return sendError(res, status, code, msg);
        }
      }

      // ---- NEW: Crew Hotness Consensus routes ----
      if (path === '/api/hotness/summary' && req.method === 'GET') {
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        return sendJson(res, 200, community.getHotnessSummary());
      }

      if (path === '/api/hotness/submit' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        if (rateLimiter) {
          const lim = rateLimiter.check('hotness-community', getClientIp(req), { limit: 60, windowMs: 10 * 60 * 1000 });
          if (!lim.allowed) {
            return sendError(res, 429, 'RATE_LIMITED', `Too many hotness syncs. Try again in ${formatRetryWait(lim.retryAfterSec)}.`, {
              'Retry-After': String(lim.retryAfterSec)
            });
          }
        }
        try {
          const body = await readJsonBody(req, 65536);
          const saved = community.upsertHotnessSubmission(body);
          return sendJson(res, 200, saved);
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not save hotness ranking.';
          return sendError(res, status, code, msg);
        }
      }

      if (path === '/api/hotness/restore' && req.method === 'POST') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        if (rateLimiter) {
          const lim = rateLimiter.check('hotness-restore', getClientIp(req), { limit: 15, windowMs: 10 * 60 * 1000 });
          if (!lim.allowed) {
            return sendError(res, 429, 'RATE_LIMITED', `Too many restore attempts. Try again in ${formatRetryWait(lim.retryAfterSec)}.`, {
              'Retry-After': String(lim.retryAfterSec)
            });
          }
        }
        try {
          const body = await readJsonBody(req, 1024);
          return sendJson(res, 200, community.restoreHotnessByPasscode(body?.passcode));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not restore Hotness list.';
          return sendError(res, status, code, msg);
        }
      }

      if ((path === '/api/hotness/submission' || /^\/api\/hotness\/submissions\/[a-f0-9-]{36}$/i.test(path)) && req.method === 'DELETE') {
        if (!isOriginAllowed(req, reqHost)) {
          return sendError(res, 403, 'ORIGIN_REJECTED', 'Same-origin header required.');
        }
        if (!community) return sendError(res, 503, 'COMMUNITY_DISABLED', 'Community leaderboard is disabled.');
        try {
          const body = await readJsonBody(req, 1024);
          const matchId = path.startsWith('/api/hotness/submissions/') ? path.split('/').pop() : (body?.id || null);
          return sendJson(res, 200, community.deleteHotnessSubmission(matchId, body?.editToken));
        } catch (err) {
          const status = err instanceof CommunityError ? err.status : err?.status || 500;
          const code = err instanceof CommunityError ? err.code : err?.code || 'INTERNAL_ERROR';
          const msg = err instanceof CommunityError || err?.status ? err.message : 'Could not remove hotness submission.';
          return sendError(res, status, code, msg);
        }
      }

      if (!['GET', 'HEAD'].includes(req.method)) {
        return sendError(res, 405, 'METHOD_NOT_ALLOWED', 'Method not allowed.');
      }

      // Existing v28 Dossier Reference Catalog routes (+ Egghead 1258-1320 Vivre Card support)
      if (path === '/api/catalog/status' || path === '/api/catalog/character') {
        if (!catalog) return sendError(res, 503, 'CATALOG_UNAVAILABLE', 'Reference catalog is missing from the local copy.');
        if (path.endsWith('/status') && !url.search) {
          return sendJson(res, 200, { version: catalog.version, ...catalog.metadata, eggheadVitalsCount: Object.keys(EGGHEAD_VITALS).length });
        }
        const raw = url.searchParams.get('id');
        if (
          !path.endsWith('/character') ||
          !/^(0|[1-9]\d{0,3})$/.test(raw || '') ||
          [...url.searchParams.keys()].length !== 1
        ) {
          return sendError(res, 400, 'BAD_CHARACTER', 'Unknown character.');
        }
        if (Object.hasOwn(catalog.characters, raw)) {
          const { id, name, identityStatus, facts: references } = catalog.characters[raw];
          const facts = references.filter(
            f =>
              f.status === 'reviewed' &&
              ['in_scope', 'not_applied'].includes(f.cutoffStatus) &&
              (catalog.cutoffChapter == null || f.cutoffChapter == null || f.cutoffChapter <= catalog.cutoffChapter)
          );
          const sources = [...new Set(facts.flatMap(f => f.sources))]
            .filter(sid => Object.hasOwn(catalog.sources, sid))
            .map(sid => ({ id: sid, ...catalog.sources[sid] }));
          facts.sort((a, b) => (a.field < b.field ? -1 : a.field > b.field ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
          return sendJson(res, 200, {
            version: catalog.version,
            cutoffChapter: catalog.cutoffChapter,
            id,
            name,
            identityStatus,
            facts,
            sources
          });
        }
        const numId = Number(raw);
        if (Object.hasOwn(EGGHEAD_VITALS, numId)) {
          const vit = EGGHEAD_VITALS[numId];
          const fighter = fighterLookup?.get?.(numId) || null;
          const srcId = `egghead-canon-ch${vit.ch || 1104}`;
          const facts = [];
          const pushFact = (field, value, idx = 0) => {
            if (!value) return;
            facts.push({
              id: `egghead-${numId}-${field}-${idx}`,
              characterId: numId,
              field,
              value,
              status: 'reviewed',
              cutoffStatus: 'in_scope',
              cutoffChapter: vit.ch || 1104,
              sources: [srcId]
            });
          };
          if (fighter?.affiliation) pushFact('affiliation', fighter.affiliation);
          if (fighter?.species) pushFact('race', fighter.species);
          if (vit.ch) pushFact('firstAppearance', `Manga Chapter ${vit.ch}`);
          if (vit.o) pushFact('ocean_of_origin', vit.o);
          if (vit.pl) pushFact('place_of_origin', vit.pl);
          if (vit.note) pushFact('identityNotes', vit.note);
          (vit.ab || []).forEach((v, i) => pushFact('abilities', v, i));
          (vit.eq || []).forEach((v, i) => pushFact('equipment', v, i));
          return sendJson(res, 200, {
            version: 'v28-egghead-1104',
            cutoffChapter: 1104,
            id: numId,
            name: fighter?.name || `Character #${numId}`,
            identityStatus: 'established',
            facts,
            sources: [{
              id: srcId,
              title: `One Piece Manga (Egghead Arc, Chapter ${vit.ch || 1104})`,
              kind: 'primary_manga',
              reviewStatus: 'reviewed'
            }]
          });
        }
        return sendError(res, 400, 'BAD_CHARACTER', 'Unknown character.');
      }

      if (
        path.startsWith('/api/') ||
        path.startsWith('/key-') ||
        ['/manga.html', '/manga-client.js'].includes(path) ||
        path.split('/').some(x => x.startsWith('.'))
      ) {
        return sendError(res, 404, 'NOT_FOUND', 'Not found.');
      }

      const asked = resolve(publicRoot, '.' + (path === '/' ? '/index.html' : path));
      if (!contained(publicRoot, asked)) return sendError(res, 404, 'NOT_FOUND', 'Not found.');
      let file, info;
      try {
        file = await realpath(asked);
        if (!contained(publicRoot, file)) throw new Error();
        info = await stat(file);
        if (!info.isFile()) throw new Error();
      } catch {
        return sendError(res, 404, 'NOT_FOUND', 'Not found.');
      }
      const type = TYPES[extname(file).toLowerCase()];
      if (!type) return sendError(res, 404, 'NOT_FOUND', 'Not found.');
      const isImmutableAsset = /^\/assets\/(portraits|hotness-portraits|trophies|brand|journal|audio)\//.test(path);
      const cacheControl = isImmutableAsset ? 'public, max-age=31536000, immutable' : 'no-store';
      const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
      if (rangeHeader && /^bytes=\d*-\d*$/.test(rangeHeader) && info.size > 0) {
        const [rawStart, rawEnd] = rangeHeader.slice(6).split('-');
        let start = rawStart === '' ? Math.max(0, info.size - Number(rawEnd || 0)) : Number(rawStart);
        let end = rawEnd === '' ? info.size - 1 : Number(rawEnd);
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= info.size || end < start) {
          res.writeHead(416, { ...BASE_HEADERS, 'Content-Range': `bytes */${info.size}` });
          return res.end();
        }
        end = Math.min(end, info.size - 1);
        const chunkLen = end - start + 1;
        res.writeHead(206, {
          ...BASE_HEADERS,
          'Accept-Ranges': 'bytes',
          'Cache-Control': cacheControl,
          'Content-Type': type,
          'Content-Range': `bytes ${start}-${end}/${info.size}`,
          'Content-Length': chunkLen
        });
        if (req.method === 'HEAD') return res.end();
        const stream = createReadStream(file, { start, end });
        stream.on('error', () => res.destroy());
        res.on('close', () => stream.destroy());
        return stream.pipe(res);
      }
      res.writeHead(200, {
        ...BASE_HEADERS,
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl,
        'Content-Type': type,
        'Content-Length': info.size
      });
      if (req.method === 'HEAD') return res.end();
      const stream = createReadStream(file);
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      if (res.headersSent) res.destroy();
      else sendError(res, 500, 'LOCAL_ERROR', 'The Ranker server could not process this request.');
    }
  };
}

// Explicit start only when run directly
if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  loadEnvFiles(ROOT);
  const PORT = Number(process.env.PORT || process.env.RANKER_PORT || 4173);
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    console.error('PORT / RANKER_PORT must be a valid port number.');
    process.exit(1);
  }

  const isCloudOrPublic = Boolean(
    process.env.RENDER ||
    process.env.RAILWAY_ENVIRONMENT ||
    process.env.FLY_APP_NAME ||
    process.env.PUBLIC_MODE === '1' ||
    process.argv.includes('--public')
  );
  const HOST = process.env.HOST || (isCloudOrPublic ? '0.0.0.0' : '127.0.0.1');
  const allowPublicHost = isCloudOrPublic || HOST === '0.0.0.0';
  const ADDRESS = `http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`;

  let publicRoot;
  try {
    publicRoot = await realpath(resolve(ROOT, 'public'));
    if (!(await stat(resolve(publicRoot, 'index.html'))).isFile()) throw new Error();
  } catch {
    console.error('Could not find public/index.html next to portable-local.mjs.');
    process.exit(1);
  }

  let catalog = null;
  try {
    catalog = JSON.parse(await readFile(resolve(ROOT, 'worker', 'data', 'catalog.json'), 'utf8'));
    if (!catalog.version || !catalog.characters || !catalog.sources) catalog = null;
  } catch {
    console.warn('Dossier reference catalog missing or invalid; ranking still runs.');
  }

  const fighterLookup = await buildFighterLookup(ROOT, catalog);
  const loadPortraitBytes = await buildPortraitLoader(publicRoot);
  const rateLimiter = createRateLimiter();

  const dbPath = resolve(process.env.DATA_DIR || resolve(ROOT, 'data'), 'community.sqlite');
  const community = createCommunityStore({
    dbPath,
    validCharacterIds: fighterLookup.validCharacterIds,
    validArcIds: ARC_IDS
  });

  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const gemini = geminiKey
    ? createGeminiBattleEngine({ apiKey: geminiKey, loadPortraitBytes, cutoutStore: community })
    : null;

  const handler = createPortableHandler({
    publicRoot,
    catalog,
    fighterLookup,
    gemini,
    community,
    rateLimiter,
    host: HOST,
    port: PORT,
    allowPublicHost
  });

  const server = createServer(handler);
  server.on('error', e => {
    if (e.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use. Close the existing Ranker window or change PORT.`);
    } else {
      console.error('The web server could not start:', e.message);
    }
    process.exitCode = 1;
  });

  server.listen(PORT, HOST, () => {
    console.log(`One Piece Ranker v28+: ${ADDRESS}`);
    console.log(`Host mode: ${allowPublicHost ? 'shareable/public (0.0.0.0)' : 'local-only (127.0.0.1)'}`);
    console.log(`Gemini Battle Arena: ${gemini ? `LIVE (${gemini.textModel} + ${gemini.imageModel})` : 'offline (set GEMINI_API_KEY in .env.local to enable)'}`);
    console.log(`Community SQLite DB: ${dbPath}`);
    if (process.platform === 'win32' && process.argv.includes('--open')) {
      const child = spawn('cmd.exe', ['/d', '/c', 'start', '', ADDRESS], {
        stdio: 'ignore',
        detached: true,
        windowsHide: true
      });
      child.on('error', () => console.log(`Open ${ADDRESS} in your browser.`));
      child.unref();
    }
  });
}
