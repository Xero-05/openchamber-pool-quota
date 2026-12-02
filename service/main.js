// src/service/main.ts
import http from "node:http";

// src/service/handler.ts
import crypto3 from "node:crypto";
// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = new WeakMap;
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== undefined)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1000));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;
// node_modules/@openchamber/sdk/dist/status-view.js
var GUEST_STATUS_VIEW_ROWS_MAX = 16;
var GUEST_STATUS_VIEW_CHART_POINTS_MAX = 120;
var GUEST_STATUS_VIEW_NOTE_MAX = 300;
// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);
// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 60000;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_SCHEDULE_IDLE_MS = 10 * 60000;
var MENTIONS_IDLE_MS = 10 * 60000;
// node_modules/@openchamber/sdk/dist/file-editor.js
var patternExpressions = new Map;
// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 60000;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
var HOST_PUSH_TYPES = new Set([
  "workspace",
  "shells",
  "ready",
  "directory",
  "session",
  "connection",
  "settings",
  "session-lifecycle",
  "item",
  "resolve",
  "action",
  "service-event",
  "status-control-event",
  "popover-closed",
  "file-open",
  "file-snapshot",
  "file-saved",
  "generate-late",
  "microphone-audio",
  "microphone-ended"
]);
// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 60000;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 60000;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_PATH = "/quota";
var QUOTA_PROVIDER_WIRE_VERSION = 1;
var QUOTA_PROVIDER_METHODS = ["usage.read"];
var QUOTA_PROVIDER_ERROR_MESSAGE_MAX = 2000;
var QUOTA_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_WINDOWS_MAX = 32;
var QUOTA_PROVIDER_MODELS_MAX = 64;
var QUOTA_PROVIDER_NAME_MAX = 128;
var QUOTA_PROVIDER_LABEL_MAX = 128;
var isQuotaProviderMethod = (value) => QUOTA_PROVIDER_METHODS.some((method) => method === value);
var readQuotaProviderRequest = (body) => {
  let wire;
  try {
    const parsed = JSON.parse(body);
    if (Object(parsed) !== parsed || parsed === null)
      return null;
    wire = parsed;
  } catch {
    return null;
  }
  const { v, requestId, method, provider, input } = wire;
  if (v !== QUOTA_PROVIDER_WIRE_VERSION)
    return null;
  if (String(requestId) !== requestId || requestId.length === 0)
    return null;
  if (String(provider) !== provider || provider.length === 0)
    return null;
  if (String(method) !== method || !isQuotaProviderMethod(method))
    return null;
  if (Object(input) !== input || input === null || input === undefined || Array.isArray(input))
    return null;
  const { credentials } = input;
  if (Object(credentials) !== credentials || credentials === null || Array.isArray(credentials))
    return null;
  if (Object.values(Object(credentials)).some((credential) => Object(credential) !== credential || credential === null || Array.isArray(credential)))
    return null;
  return { v: QUOTA_PROVIDER_WIRE_VERSION, requestId, method, provider, input: { credentials } };
};
// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);
// src/shared/config.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var DEFAULT_BOARD_URL = "http://127.0.0.1:18380";
var DEFAULT_BOARD_ID = "default";
var deriveBoardNameFromUrl = (rawUrl) => {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === "127.0.0.1" || host === "localhost" || host === "::1")
      return "Local";
    const parts = host.split(".").filter(Boolean);
    const meaningful = parts.length >= 2 ? parts[parts.length - 2] : parts[0] ?? host;
    return meaningful.charAt(0).toUpperCase() + meaningful.slice(1);
  } catch {
    return "Board";
  }
};
var slugifyBoardId = (raw, existingIds) => {
  const base = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28) || "board";
  if (!existingIds.has(base))
    return base;
  for (let i = 2;i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!existingIds.has(candidate))
      return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};
var DEFAULT_CONFIG = {
  url: DEFAULT_BOARD_URL,
  passcode: "",
  showAis: true,
  compactQuota: true,
  activeBoardId: DEFAULT_BOARD_ID,
  boards: [
    {
      id: DEFAULT_BOARD_ID,
      name: "Local",
      url: DEFAULT_BOARD_URL,
      passcode: "",
      showAis: true,
      enabled: true
    }
  ]
};
var normalizeBoardUrl = (raw) => {
  const trimmed = raw.trim();
  if (!trimmed)
    return DEFAULT_BOARD_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Board URL must start with http:// or https://");
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, "");
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : "Invalid board URL");
  }
};
var sharedConfigPath = (env = process.env) => {
  const homeDir = env.HOME?.trim() || env.USERPROFILE?.trim() || os.homedir();
  return path.join(homeDir, ".config", "opencode", "pool-quota.json");
};
var serviceDataConfigPath = (env = process.env) => {
  const dir = env.OPENCHAMBER_SERVICE_DATA_DIR?.trim();
  return dir ? path.join(dir, "config.json") : null;
};
var readJsonFileSafe = (filePath) => {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile())
      return null;
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    return { data: parsed, mtimeMs: stat.mtimeMs };
  } catch {
    return null;
  }
};
var parseBool = (value) => {
  if (typeof value === "boolean")
    return value;
  if (typeof value === "string") {
    const lower = value.trim().toLowerCase();
    if (lower === "1" || lower === "true" || lower === "yes" || lower === "on")
      return true;
    if (lower === "0" || lower === "false" || lower === "no" || lower === "off")
      return false;
  }
  return;
};
var normalizeRawBoards = (rawBoards) => {
  if (!Array.isArray(rawBoards))
    return null;
  const seenIds = new Set;
  const out = [];
  for (const item of rawBoards) {
    if (!item || typeof item !== "object" || Array.isArray(item))
      continue;
    const rec = item;
    if (typeof rec.url !== "string" || !rec.url.trim())
      continue;
    let url;
    try {
      url = normalizeBoardUrl(rec.url);
    } catch {
      continue;
    }
    const rawName = typeof rec.name === "string" && rec.name.trim() ? rec.name.trim().slice(0, 32) : deriveBoardNameFromUrl(url);
    const rawId = typeof rec.id === "string" && rec.id.trim() ? slugifyBoardId(rec.id, seenIds) : slugifyBoardId(rawName, seenIds);
    seenIds.add(rawId);
    const passcode = typeof rec.passcode === "string" ? rec.passcode : "";
    const showAis = parseBool(rec.showAis) ?? true;
    const enabled = parseBool(rec.enabled) ?? true;
    out.push({ id: rawId, name: rawName, url, passcode, showAis, enabled });
  }
  return out.length > 0 ? out : null;
};
var resolveBoards = (cfg) => {
  if (Array.isArray(cfg.boards) && cfg.boards.length > 0) {
    return cfg.boards;
  }
  return [
    {
      id: cfg.activeBoardId?.trim() || DEFAULT_BOARD_ID,
      name: deriveBoardNameFromUrl(cfg.url),
      url: cfg.url,
      passcode: cfg.passcode,
      showAis: cfg.showAis,
      enabled: true
    }
  ];
};
var getActiveBoard = (cfg, requestedBoardId) => {
  const boards = resolveBoards(cfg);
  const reqId = requestedBoardId?.trim();
  if (reqId) {
    const byId = boards.find((b) => b.id === reqId || b.name.toLowerCase() === reqId.toLowerCase());
    if (byId)
      return byId;
  }
  const activeId = cfg.activeBoardId?.trim();
  if (activeId) {
    const active = boards.find((b) => b.id === activeId);
    if (active)
      return active;
  }
  return boards[0];
};
var getEnabledBoards = (cfg) => {
  const boards = resolveBoards(cfg);
  const enabled = boards.filter((b) => b.enabled);
  return enabled.length > 0 ? enabled : [getActiveBoard(cfg)];
};
var syncLegacyFields = (boards, activeBoardId, compactQuota, statusBoardFilter) => {
  const active = boards.find((b) => b.id === activeBoardId) ?? boards[0];
  const normalizedFilter = statusBoardFilter && (statusBoardFilter === "all" || boards.some((b) => b.id === statusBoardFilter)) ? statusBoardFilter : "all";
  return {
    url: active.url,
    passcode: active.passcode,
    showAis: active.showAis,
    compactQuota,
    activeBoardId: active.id,
    statusBoardFilter: normalizedFilter,
    boards
  };
};
var loadConfig = (env = process.env) => {
  const sharedPath = sharedConfigPath(env);
  const dataPath = serviceDataConfigPath(env);
  const shared = readJsonFileSafe(sharedPath);
  const service = dataPath && dataPath !== sharedPath ? readJsonFileSafe(dataPath) : null;
  const ordered = [];
  if (shared && service) {
    if (shared.mtimeMs >= service.mtimeMs) {
      ordered.push(service.data, shared.data);
    } else {
      ordered.push(shared.data, service.data);
    }
  } else if (shared) {
    ordered.push(shared.data);
  } else if (service) {
    ordered.push(service.data);
  }
  let url = DEFAULT_CONFIG.url;
  let passcode = DEFAULT_CONFIG.passcode;
  let showAis = DEFAULT_CONFIG.showAis;
  let compactQuota = DEFAULT_CONFIG.compactQuota;
  let boards = null;
  let activeBoardId = DEFAULT_BOARD_ID;
  let statusBoardFilter = "all";
  for (const item of ordered) {
    if (typeof item.url === "string" && item.url.trim()) {
      try {
        url = normalizeBoardUrl(item.url);
      } catch {}
    }
    if (typeof item.passcode === "string") {
      passcode = item.passcode;
    }
    const boolVal = parseBool(item.showAis);
    if (boolVal !== undefined) {
      showAis = boolVal;
    }
    const compactVal = parseBool(item.compactQuota);
    if (compactVal !== undefined) {
      compactQuota = compactVal;
    }
    const parsedBoards = normalizeRawBoards(item.boards);
    if (parsedBoards) {
      boards = parsedBoards;
    }
    if (typeof item.activeBoardId === "string" && item.activeBoardId.trim()) {
      activeBoardId = item.activeBoardId.trim();
    }
    if (typeof item.statusBoardFilter === "string" && item.statusBoardFilter.trim()) {
      statusBoardFilter = item.statusBoardFilter.trim();
    }
  }
  if (!boards) {
    boards = [
      {
        id: DEFAULT_BOARD_ID,
        name: deriveBoardNameFromUrl(url),
        url,
        passcode,
        showAis,
        enabled: true
      }
    ];
    activeBoardId = DEFAULT_BOARD_ID;
  }
  const activeIdx = Math.max(0, boards.findIndex((b) => b.id === activeBoardId));
  const active = { ...boards[activeIdx] };
  if (typeof env.POOL_QUOTA_URL === "string" && env.POOL_QUOTA_URL.trim()) {
    try {
      active.url = normalizeBoardUrl(env.POOL_QUOTA_URL);
    } catch {}
  }
  if (typeof env.POOL_QUOTA_PASSCODE === "string" && env.POOL_QUOTA_PASSCODE.length > 0) {
    active.passcode = env.POOL_QUOTA_PASSCODE;
  }
  const envShowAis = parseBool(env.POOL_QUOTA_SHOW_AIS);
  if (envShowAis !== undefined) {
    active.showAis = envShowAis;
  }
  const envCompact = parseBool(env.POOL_QUOTA_COMPACT);
  if (envCompact !== undefined) {
    compactQuota = envCompact;
  }
  boards = boards.map((b, idx) => idx === activeIdx ? active : b);
  return syncLegacyFields(boards, active.id, compactQuota, statusBoardFilter);
};
var writeFileSecure = (filePath, content) => {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, { encoding: "utf8", mode: 384 });
  try {
    fs.chmodSync(tmpPath, 384);
  } catch {}
  fs.renameSync(tmpPath, filePath);
};
var persistFullConfig = (next, env = process.env) => {
  const payload = `${JSON.stringify(next, null, 2)}
`;
  const targets = new Set([sharedConfigPath(env)]);
  const dataPath = serviceDataConfigPath(env);
  if (dataPath)
    targets.add(dataPath);
  let wroteAny = false;
  let lastError = null;
  for (const target of targets) {
    try {
      writeFileSecure(target, payload);
      wroteAny = true;
    } catch (err) {
      lastError = err;
    }
  }
  if (!wroteAny && lastError) {
    throw lastError;
  }
  return next;
};
var saveConfig = (patch, env = process.env) => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const targetId = patch.boardId?.trim() || patch.activeBoardId?.trim() || getActiveBoard(current).id;
  const idx = Math.max(0, boards.findIndex((b) => b.id === targetId));
  const target = { ...boards[idx] };
  if (patch.name !== undefined && patch.name.trim()) {
    target.name = patch.name.trim().slice(0, 32);
  }
  if (patch.url !== undefined) {
    target.url = normalizeBoardUrl(patch.url);
  }
  if (patch.clearPasscode === true) {
    target.passcode = "";
  } else if (typeof patch.passcode === "string" && patch.passcode.length > 0) {
    target.passcode = patch.passcode;
  }
  if (typeof patch.showAis === "boolean") {
    target.showAis = patch.showAis;
  }
  if (typeof patch.enabled === "boolean") {
    target.enabled = patch.enabled;
  }
  boards[idx] = target;
  const nextActiveId = patch.activeBoardId?.trim() && boards.some((b) => b.id === patch.activeBoardId?.trim()) ? patch.activeBoardId.trim() : getActiveBoard(current).id;
  const nextCompact = typeof patch.compactQuota === "boolean" ? patch.compactQuota : current.compactQuota;
  const nextFilter = typeof patch.statusBoardFilter === "string" && patch.statusBoardFilter.trim() ? patch.statusBoardFilter.trim() : current.statusBoardFilter;
  return persistFullConfig(syncLegacyFields(boards, nextActiveId, nextCompact, nextFilter), env);
};
var upsertBoard = (input, env = process.env) => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const normalizedUrl = normalizeBoardUrl(input.url);
  const existingIdx = input.id?.trim() ? boards.findIndex((b) => b.id === input.id.trim()) : -1;
  let savedBoard;
  if (existingIdx >= 0) {
    const prev = boards[existingIdx];
    let nextPasscode = prev.passcode;
    if (input.clearPasscode === true) {
      nextPasscode = "";
    } else if (typeof input.passcode === "string" && input.passcode.length > 0) {
      nextPasscode = input.passcode;
    }
    savedBoard = {
      id: prev.id,
      name: input.name?.trim() ? input.name.trim().slice(0, 32) : prev.name,
      url: normalizedUrl,
      passcode: nextPasscode,
      showAis: typeof input.showAis === "boolean" ? input.showAis : prev.showAis,
      enabled: typeof input.enabled === "boolean" ? input.enabled : prev.enabled
    };
    boards[existingIdx] = savedBoard;
  } else {
    const name = input.name?.trim() ? input.name.trim().slice(0, 32) : deriveBoardNameFromUrl(normalizedUrl);
    const seenIds = new Set(boards.map((b) => b.id));
    const id = slugifyBoardId(input.id?.trim() || name, seenIds);
    savedBoard = {
      id,
      name,
      url: normalizedUrl,
      passcode: input.clearPasscode === true ? "" : typeof input.passcode === "string" ? input.passcode : "",
      showAis: typeof input.showAis === "boolean" ? input.showAis : true,
      enabled: typeof input.enabled === "boolean" ? input.enabled : true
    };
    boards.push(savedBoard);
  }
  const nextActiveId = input.setActive !== false ? savedBoard.id : getActiveBoard(current).id;
  const next = persistFullConfig(syncLegacyFields(boards, nextActiveId, current.compactQuota, current.statusBoardFilter), env);
  return { config: next, board: savedBoard };
};
var deleteBoard = (boardId, env = process.env) => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  if (boards.length <= 1) {
    throw new Error("至少需要保留一个看板配置");
  }
  const filtered = boards.filter((b) => b.id !== boardId.trim());
  if (filtered.length === boards.length) {
    throw new Error(`未找到看板：${boardId}`);
  }
  if (!filtered.some((b) => b.enabled)) {
    filtered[0] = { ...filtered[0], enabled: true };
  }
  const nextActiveId = filtered.some((b) => b.id === current.activeBoardId) ? current.activeBoardId ?? filtered[0].id : filtered[0].id;
  return persistFullConfig(syncLegacyFields(filtered, nextActiveId, current.compactQuota, current.statusBoardFilter), env);
};
var setActiveBoard = (boardId, env = process.env) => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const found = boards.find((b) => b.id === boardId.trim());
  if (!found) {
    throw new Error(`未找到看板：${boardId}`);
  }
  return persistFullConfig(syncLegacyFields(boards, found.id, current.compactQuota, current.statusBoardFilter), env);
};
var toPublicBoard = (b) => ({
  id: b.id,
  name: b.name,
  url: b.url,
  hasPasscode: b.passcode.length > 0,
  showAis: b.showAis,
  enabled: b.enabled
});
var toPublicConfig = (cfg, selectedBoardId) => {
  const boards = resolveBoards(cfg);
  const active = getActiveBoard(cfg, selectedBoardId);
  return {
    url: active.url,
    hasPasscode: active.passcode.length > 0,
    showAis: active.showAis,
    compactQuota: cfg.compactQuota,
    activeBoardId: active.id,
    boards: boards.map(toPublicBoard)
  };
};

// src/service/client.ts
import crypto from "node:crypto";
var SNAPSHOT_TTL_MS = 8000;
var HISTORY_TTL_MS = 20000;
var REQUEST_TIMEOUT_MS = 1e4;
var FRESH_REQUEST_TIMEOUT_MS = 12000;
var snapshotCache = new Map;
var historyCache = new Map;
var clearBoardCache = (board) => {
  if (!board) {
    snapshotCache.clear();
    historyCache.clear();
    return;
  }
  const prefix = cacheKeyOf(board);
  snapshotCache.delete(prefix);
  for (const k of historyCache.keys()) {
    if (k.startsWith(`${prefix}|`)) {
      historyCache.delete(k);
    }
  }
};
var passcodeFingerprint = (passcode) => passcode.length > 0 ? crypto.createHash("sha256").update(passcode).digest("hex").slice(0, 8) : "open";
var cacheKeyOf = (cfg) => `${cfg.url}|${passcodeFingerprint(cfg.passcode)}`;
var buildHeaders = (cfg, etag) => {
  const headers = {
    Accept: "application/json"
  };
  if (cfg.passcode) {
    headers["X-View-Passcode"] = cfg.passcode;
  }
  if (etag) {
    headers["If-None-Match"] = etag;
  }
  return headers;
};
var parsePositiveHeaderInt = (res, headerName) => {
  const raw = res.headers.get(headerName);
  if (raw === null)
    return null;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : null;
};
var fetchBoardSnapshot = async (cfg, options = {}) => {
  const now = Date.now();
  const key = cacheKeyOf(cfg);
  const bypassCache = Boolean(options.force || options.fresh);
  const useFresh = options.fresh ?? Boolean(options.force);
  const cached = snapshotCache.get(key) ?? null;
  if (!bypassCache && cached && now - cached.fetchedAtMs < SNAPSHOT_TTL_MS) {
    return { ok: true, data: cached.data, fetchedAtMs: cached.fetchedAtMs };
  }
  const snapshotUrl = useFresh ? `${cfg.url}/api/snapshot?view=compact&fresh=1` : `${cfg.url}/api/snapshot?view=compact`;
  let response;
  try {
    response = await fetch(snapshotUrl, {
      method: "GET",
      headers: buildHeaders(cfg, cached?.etag),
      signal: AbortSignal.timeout(options.timeoutMs ?? (useFresh ? FRESH_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS))
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: "unreachable",
      message: `无法连接看板 ${cfg.url}（${detail}）。请确认看板服务在线，或在左侧 Pool Quota 面板检查地址。`,
      fetchedAtMs: Date.now()
    };
  }
  if (response.status === 401 || response.status === 403) {
    snapshotCache.delete(key);
    return {
      ok: false,
      code: "unauthorized",
      status: response.status,
      message: cfg.passcode ? "访问口令不正确，请在左侧 Pool Quota 面板重新填写访问口令。" : "看板已开启口令保护，请打开左侧 Pool Quota 面板填写访问口令。",
      fetchedAtMs: Date.now()
    };
  }
  if (response.status === 304 && cached) {
    const cloned = structuredClone(cached.data);
    const headerGenMs = parsePositiveHeaderInt(response, "X-Generated-At-Ms");
    if (headerGenMs !== null) {
      cloned.generated_at_ms = headerGenMs;
    }
    const nextEtag = response.headers.get("ETag")?.trim() || cached.etag;
    const fetchedAtMs = Date.now();
    snapshotCache.set(key, { key, fetchedAtMs, data: cloned, etag: nextEtag });
    return { ok: true, data: cloned, fetchedAtMs };
  }
  if (!response.ok) {
    return {
      ok: false,
      code: "http",
      status: response.status,
      message: `看板返回 HTTP ${response.status}，请稍后重试。`,
      fetchedAtMs: Date.now()
    };
  }
  let parsed;
  try {
    parsed = await response.json();
  } catch {
    return {
      ok: false,
      code: "invalid",
      message: "看板返回的不是合法 JSON，请确认看板地址填写正确。",
      fetchedAtMs: Date.now()
    };
  }
  if (!parsed || typeof parsed !== "object" || !("antigravity" in parsed) || !("aistudio" in parsed)) {
    return {
      ok: false,
      code: "invalid",
      message: "看板 JSON 结构不符合 Pool Status Board 格式。",
      fetchedAtMs: Date.now()
    };
  }
  const data = parsed;
  const fetchedAtMs = Date.now();
  const etag = response.headers.get("ETag")?.trim() || undefined;
  snapshotCache.set(key, { key, fetchedAtMs, data, etag });
  return { ok: true, data, fetchedAtMs };
};
var fetchAntigravityHistory = async (cfg, params) => {
  const windowKind = params.window ?? "5h";
  const range = params.range ?? (windowKind === "7d" ? "7d" : "24h");
  const key = `${cacheKeyOf(cfg)}|${params.accountId}|${windowKind}|${range}`;
  const now = Date.now();
  const cached = historyCache.get(key);
  if (!params.force && cached && now - cached.fetchedAtMs < HISTORY_TTL_MS) {
    return { ok: true, data: cached.data, fetchedAtMs: cached.fetchedAtMs };
  }
  const query = new URLSearchParams({
    account: params.accountId,
    window: windowKind,
    range
  });
  let response;
  try {
    response = await fetch(`${cfg.url}/api/antigravity/history?${query.toString()}`, {
      method: "GET",
      headers: buildHeaders(cfg, cached?.etag),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      code: "unreachable",
      message: `无法拉取历史曲线：${detail}`,
      fetchedAtMs: Date.now()
    };
  }
  if (response.status === 401 || response.status === 403) {
    historyCache.delete(key);
    return {
      ok: false,
      code: "unauthorized",
      status: response.status,
      message: "历史曲线接口需要有效访问口令。",
      fetchedAtMs: Date.now()
    };
  }
  if (response.status === 304 && cached) {
    const cloned = structuredClone(cached.data);
    const headerToSec = parsePositiveHeaderInt(response, "X-History-To-Sec");
    if (headerToSec !== null) {
      cloned.to_sec = headerToSec;
    }
    const nextEtag = response.headers.get("ETag")?.trim() || cached.etag;
    const fetchedAtMs = Date.now();
    historyCache.set(key, { fetchedAtMs, data: cloned, etag: nextEtag });
    return { ok: true, data: cloned, fetchedAtMs };
  }
  if (!response.ok) {
    return {
      ok: false,
      code: "http",
      status: response.status,
      message: `历史曲线接口返回 HTTP ${response.status}。`,
      fetchedAtMs: Date.now()
    };
  }
  try {
    const data = await response.json();
    const fetchedAtMs = Date.now();
    const etag = response.headers.get("ETag")?.trim() || undefined;
    historyCache.set(key, { fetchedAtMs, data, etag });
    return { ok: true, data, fetchedAtMs };
  } catch {
    return {
      ok: false,
      code: "invalid",
      message: "历史曲线返回的不是合法 JSON。",
      fetchedAtMs: Date.now()
    };
  }
};

// src/service/panel-projection.ts
import crypto2 from "node:crypto";
var shortHash = (payload) => crypto2.createHash("sha256").update(JSON.stringify(payload)).digest("hex").slice(0, 12);
var isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
var isPositiveFinite = (value) => typeof value === "number" && Number.isFinite(value) && value > 0;
var projectAccountHistory = (h) => {
  if (!h)
    return;
  const cacheFields = {
    ...isFiniteNumber(h.cache_hit_rate) ? { cache_hit_rate: h.cache_hit_rate } : {},
    ...isFiniteNumber(h.cache_hit_rate_24h) ? { cache_hit_rate_24h: h.cache_hit_rate_24h } : {},
    ...isPositiveFinite(h.cache_saved_cost) ? { cache_saved_cost: h.cache_saved_cost } : {}
  };
  if (h.has_recent_buckets && Array.isArray(h.recent_buckets) && h.recent_buckets.length > 0) {
    return {
      has_recent_buckets: true,
      recent_window_minutes: h.recent_window_minutes || 200,
      recent_window_success: h.recent_window_success || 0,
      recent_window_failure: h.recent_window_failure || 0,
      recent_window_rate: h.recent_window_rate ?? null,
      recent_buckets: h.recent_buckets.map((b) => ({
        ...b.time ? { time: b.time } : {},
        success: b.success || 0,
        failed: b.failed || 0
      })),
      ...cacheFields
    };
  }
  if (Array.isArray(h.recent_bars) && h.recent_bars.length > 0) {
    return {
      has_recent_buckets: false,
      recent_success_rate: h.recent_success_rate ?? null,
      recent_bars: h.recent_bars.map((b) => ({ ok: Boolean(b.ok) })),
      ...cacheFields
    };
  }
  const hasCacheRate = isFiniteNumber(h.cache_hit_rate);
  const hasSuccessRate = isFiniteNumber(h.success_rate);
  if (h.available && (hasCacheRate || hasSuccessRate)) {
    return {
      available: true,
      ...cacheFields,
      ...hasSuccessRate ? { success_rate: h.success_rate } : {}
    };
  }
  return;
};
var sortRecordKeys = (input) => {
  if (!input || typeof input !== "object")
    return;
  const entries = Object.entries(input).filter(([, count]) => typeof count === "number" && Number.isFinite(count) && count > 0).sort(([a], [b]) => a.localeCompare(b));
  if (entries.length === 0)
    return;
  const out = {};
  for (const [k, v] of entries) {
    out[k] = v;
  }
  return out;
};
var projectPanelSnapshot = (snap, cfg) => {
  const ag = snap.antigravity;
  const ais = snap.aistudio;
  const rawAccounts = Array.isArray(ag?.accounts) ? ag.accounts : [];
  const projectedAccounts = rawAccounts.map((acct) => {
    const projectedHistory = projectAccountHistory(acct.history);
    const projectedWindows = (Array.isArray(acct.windows) ? acct.windows : []).map((w) => ({
      key: w.key,
      label: w.label,
      group: w.group,
      remaining_percent: w.remaining_percent,
      reset_at_ms: w.reset_at_ms,
      observed_at_ms: w.observed_at_ms,
      stale: Boolean(w.stale),
      has_current_usage: Boolean(w.has_current_usage),
      current_requests: w.current_requests ?? 0,
      current_tokens: w.current_tokens ?? 0,
      current_cost: w.current_cost ?? 0,
      has_forecast: Boolean(w.has_forecast),
      ...w.forecast_basis ? { forecast_basis: w.forecast_basis } : {},
      forecast_cost: w.forecast_cost ?? 0,
      ...typeof w.post_sample_cost_usd === "number" && Number.isFinite(w.post_sample_cost_usd) && w.post_sample_cost_usd > 0 ? { post_sample_cost_usd: w.post_sample_cost_usd } : {},
      ...typeof w.post_sample_tokens === "number" && Number.isFinite(w.post_sample_tokens) && w.post_sample_tokens > 0 ? { post_sample_tokens: w.post_sample_tokens } : {},
      ...typeof w.post_sample_requests === "number" && Number.isFinite(w.post_sample_requests) ? { post_sample_requests: w.post_sample_requests } : {},
      ...typeof w.estimated_remaining_percent === "number" && Number.isFinite(w.estimated_remaining_percent) ? { estimated_remaining_percent: w.estimated_remaining_percent } : {}
    }));
    return {
      id: acct.id,
      code_name: acct.code_name,
      tier: acct.tier,
      status: acct.status,
      status_label: acct.status_label,
      ...projectedHistory ? { history: projectedHistory } : {},
      windows: projectedWindows,
      has_history: Boolean(acct.has_history)
    };
  });
  const sortedTiers = projectedAccounts.length > 1 ? sortRecordKeys(ag?.summary?.tier_counts) : undefined;
  const multiSummaryCache = projectedAccounts.length > 1 ? {
    ...isFiniteNumber(ag?.summary?.weighted_cache_hit_rate) ? { weighted_cache_hit_rate: ag.summary.weighted_cache_hit_rate } : {},
    ...isFiniteNumber(ag?.summary?.weighted_cache_hit_rate_24h) ? { weighted_cache_hit_rate_24h: ag.summary.weighted_cache_hit_rate_24h } : {},
    ...isPositiveFinite(ag?.summary?.total_cache_saved_cost) ? { total_cache_saved_cost: ag.summary.total_cache_saved_cost } : {}
  } : {};
  const projectedAis = cfg.showAis ? {
    online: Boolean(ais?.online),
    status: ais?.status || "unknown",
    ...ais?.status_message ? { status_message: ais.status_message } : {},
    next_reset_ms: ais?.next_reset_ms ?? 0,
    account_counts: {
      enabled: ais?.account_counts?.enabled ?? 0,
      ready: ais?.account_counts?.ready ?? 0
    },
    playground: {
      requests: ais?.playground?.requests ?? 0
    },
    models: (Array.isArray(ais?.models) ? ais.models : []).map((m) => ({
      id: m.id,
      label: m.label,
      eligible_accounts: m.eligible_accounts,
      available_accounts: m.available_accounts,
      cooling_accounts: m.cooling_accounts,
      limit_requests: m.limit_requests,
      used_requests: m.used_requests,
      effective_remaining_requests: m.effective_remaining_requests,
      limit_tokens: m.limit_tokens,
      used_tokens: m.used_tokens,
      effective_remaining_tokens: m.effective_remaining_tokens,
      effective_percent: m.effective_percent
    }))
  } : {
    online: Boolean(ais?.online),
    status: ais?.status || "unknown",
    ...ais?.status_message ? { status_message: ais.status_message } : {},
    account_counts: {
      enabled: ais?.account_counts?.enabled ?? 0,
      ready: ais?.account_counts?.ready ?? 0
    }
  };
  return {
    generated_at_ms: Number.isFinite(snap.generated_at_ms) ? snap.generated_at_ms : 0,
    antigravity: {
      online: Boolean(ag?.online),
      status: ag?.status || "unknown",
      ...ag?.status_message ? { status_message: ag.status_message } : {},
      summary: {
        active_accounts: ag?.summary?.active_accounts ?? projectedAccounts.length,
        ...sortedTiers ? { tier_counts: sortedTiers } : {},
        ...multiSummaryCache
      },
      accounts: projectedAccounts
    },
    aistudio: projectedAis
  };
};
var projectPanelHistory = (hist) => {
  const series = (Array.isArray(hist.series) ? hist.series : []).map((s) => {
    const hasCycleResets = Array.isArray(s.cycle_resets) && s.cycle_resets.length > 0;
    const hasFallbackResets = !hasCycleResets && Array.isArray(s.resets) && s.resets.length >= 2;
    const hasEstPoint = Array.isArray(s.estimated_point) && s.estimated_point.length >= 2 && typeof s.estimated_point[0] === "number" && Number.isFinite(s.estimated_point[0]) && typeof s.estimated_point[1] === "number" && Number.isFinite(s.estimated_point[1]);
    return {
      key: s.key,
      group: s.group,
      label: s.label,
      remaining: s.remaining,
      points: Array.isArray(s.points) ? s.points : [],
      ...hasCycleResets ? { cycle_resets: s.cycle_resets } : {},
      ...hasFallbackResets ? { resets: s.resets } : {},
      ...hasEstPoint ? { estimated_point: [s.estimated_point[0], s.estimated_point[1]] } : {}
    };
  });
  return {
    account_id: hist.account_id,
    window: hist.window,
    range: hist.range,
    ...typeof hist.to_sec === "number" && Number.isFinite(hist.to_sec) && hist.to_sec > 0 ? { to_sec: hist.to_sec } : {},
    series
  };
};
var computeSnapshotRev = (projectedSnap, publicCfg) => shortHash({
  config: publicCfg,
  snapshot: {
    ...projectedSnap,
    generated_at_ms: 0
  }
});
var computeHistoryRev = (projectedHist) => shortHash({
  account_id: projectedHist.account_id,
  window: projectedHist.window,
  range: projectedHist.range,
  series: projectedHist.series.map((s) => ({
    key: s.key,
    group: s.group,
    label: s.label,
    points: s.points,
    cycle_resets: s.cycle_resets ?? [],
    resets: s.resets ?? []
  }))
});
var negotiatePanelState = (params) => {
  const projectedSnap = projectPanelSnapshot(params.snapshot, params.publicConfig);
  const projectedHist = params.history ? projectPanelHistory(params.history) : null;
  const currentRev = computeSnapshotRev(projectedSnap, params.publicConfig);
  const currentHrev = projectedHist ? computeHistoryRev(projectedHist) : "";
  const clientRev = params.clientRev?.trim() ?? "";
  const clientHrev = params.clientHrev?.trim() ?? "";
  const revMatches = Boolean(clientRev) && clientRev === currentRev;
  const hrevMatches = currentHrev !== "" && Boolean(clientHrev) && clientHrev === currentHrev;
  const noHistoryUnchanged = currentHrev === "" && !clientHrev;
  if (revMatches && (hrevMatches || noHistoryUnchanged)) {
    return {
      ok: true,
      unchanged: true,
      rev: currentRev,
      ...currentHrev ? { hrev: currentHrev } : {},
      generatedAtMs: projectedSnap.generated_at_ms,
      fetchedAtMs: params.fetchedAtMs
    };
  }
  if (hrevMatches) {
    return {
      ok: true,
      rev: currentRev,
      hrev: currentHrev,
      historyUnchanged: true,
      config: params.publicConfig,
      snapshot: projectedSnap,
      error: null,
      errorCode: null,
      fetchedAtMs: params.fetchedAtMs
    };
  }
  return {
    ok: true,
    rev: currentRev,
    ...currentHrev ? { hrev: currentHrev } : {},
    config: params.publicConfig,
    snapshot: projectedSnap,
    history: projectedHist,
    error: null,
    errorCode: null,
    fetchedAtMs: params.fetchedAtMs
  };
};
var negotiatePanelHistory = (params) => {
  const projectedHist = projectPanelHistory(params.history);
  const currentHrev = computeHistoryRev(projectedHist);
  const clientHrev = params.clientHrev?.trim() ?? "";
  if (clientHrev && clientHrev === currentHrev) {
    return {
      ok: true,
      unchanged: true,
      hrev: currentHrev,
      ...projectedHist.to_sec ? { toSec: projectedHist.to_sec } : {}
    };
  }
  return {
    ok: true,
    hrev: currentHrev,
    ...projectedHist
  };
};

// src/shared/format.ts
var clampPercent = (value) => {
  if (!Number.isFinite(value))
    return 0;
  return Math.max(0, Math.min(100, value));
};
var round1 = (value) => Math.round(value * 10) / 10;
var formatPercent = (value) => {
  const clamped = clampPercent(value);
  if (Math.abs(clamped - Math.round(clamped)) < 0.05) {
    return `${Math.round(clamped)}%`;
  }
  return `${clamped.toFixed(1)}%`;
};
var formatUsd = (value) => {
  if (!Number.isFinite(value) || value < 0)
    return "$0";
  if (value >= 100)
    return `$${Math.round(value)}`;
  if (value >= 10)
    return `$${value.toFixed(1)}`;
  return `$${value.toFixed(2)}`;
};
var formatTokens = (tokens) => {
  if (!Number.isFinite(tokens) || tokens <= 0)
    return "0";
  if (tokens >= 1e9)
    return `${(tokens / 1e9).toFixed(2)}B`;
  if (tokens >= 1e6) {
    const m = tokens / 1e6;
    return m >= 100 ? `${Math.round(m)}M` : `${m.toFixed(1)}M`;
  }
  if (tokens >= 1000)
    return `${Math.round(tokens / 1000)}K`;
  return String(Math.round(tokens));
};
var formatCountdown = (resetAtMs, nowMs = Date.now()) => {
  if (!resetAtMs || !Number.isFinite(resetAtMs) || resetAtMs <= nowMs)
    return "即将重置";
  const sec = Math.max(0, Math.floor((resetAtMs - nowMs) / 1000));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor(sec % 86400 / 3600);
  const mins = Math.floor(sec % 3600 / 60);
  if (days > 0)
    return `${days}d ${hours}h`;
  if (hours > 0)
    return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
};
var formatSampleFreshness = (observedAtMs, nowMs = Date.now()) => {
  if (!observedAtMs || !Number.isFinite(observedAtMs) || observedAtMs <= 0)
    return null;
  const obsMs = observedAtMs > 1000000000000 ? observedAtMs : observedAtMs * 1000;
  const diffSec = Math.max(0, Math.floor((nowMs - obsMs) / 1000));
  if (diffSec < 60)
    return "刚刚采样";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60)
    return `采样 ${mins}m 前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24)
    return `采样 ${hours}h 前`;
  const days = Math.floor(hours / 24);
  return `采样 ${days}d 前`;
};
var forecastLabelFor = (basis, compact = false) => {
  if (basis === "previous")
    return compact ? "参考" : "上期参考";
  return compact ? "预测" : "满额预测";
};
var toneForRemaining = (remainingPercent) => {
  const rem = clampPercent(remainingPercent);
  if (rem <= 20)
    return "error";
  if (rem <= 50)
    return "warning";
  return "success";
};
var formatAgWindowValueLabel = (win) => {
  const rem = formatPercent(win.remaining_percent);
  if (win.has_current_usage && win.current_cost > 0) {
    if (win.has_forecast && win.forecast_cost > 0) {
      const tag = forecastLabelFor(win.forecast_basis, false);
      return `剩 ${rem} · ${formatUsd(win.current_cost)} / ${tag}${formatUsd(win.forecast_cost)}`;
    }
    return `剩 ${rem} · 已用${formatUsd(win.current_cost)}`;
  }
  return `剩 ${rem}`;
};
var formatAgWindowCompactValueLabel = (win) => {
  if (win.has_current_usage && win.current_cost > 0) {
    const rem = formatPercent(win.remaining_percent);
    if (win.has_forecast && win.forecast_cost > 0) {
      return `${rem} · ${formatUsd(win.current_cost)}/${formatUsd(win.forecast_cost)}`;
    }
    return `${rem} · ${formatUsd(win.current_cost)}`;
  }
  return null;
};
var MOBILE_COMPACT_ROW_MAX_PX = 282;
var MOBILE_COMPACT_GAP_PX = 12;
var isRequestsOnlyAisModel = (model) => !Number.isFinite(model.limit_tokens) || (model.limit_tokens ?? 0) <= 0;
var estimateMobileTextWidthPx = (text) => {
  let width = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 11904 && code <= 40959 || code >= 63744 && code <= 64255 || code >= 65280 && code <= 65519) {
      width += 14;
    } else if (ch >= "0" && ch <= "9") {
      width += 8.4;
    } else if (ch === "%") {
      width += 11;
    } else if (ch === "/" || ch === "·" || ch === "-") {
      width += 5;
    } else if (ch === "(" || ch === ")") {
      width += 4.5;
    } else if (ch === "." || ch === ":" || ch === ",") {
      width += 4;
    } else if (ch === " ") {
      width += 4;
    } else if (ch === "i" || ch === "l" || ch === "j" || ch === "I") {
      width += 3.5;
    } else if (ch === "f" || ch === "r" || ch === "t") {
      width += 5;
    } else if (ch === "m" || ch === "w" || ch === "M" || ch === "W") {
      width += 11.6;
    } else if (ch >= "a" && ch <= "z") {
      width += 7.8;
    } else if (ch >= "A" && ch <= "Z") {
      width += 9.4;
    } else {
      width += 8.4;
    }
  }
  return round1(width);
};
var formatAisModelValueLabel = (model) => {
  const acct = `${model.available_accounts}/${model.eligible_accounts}号`;
  const remReq = `${model.effective_remaining_requests}次`;
  const pct = formatPercent(model.effective_percent);
  if (isRequestsOnlyAisModel(model)) {
    return `${acct} · ${pct} · 剩${remReq}`;
  }
  const remTok = formatTokens(model.effective_remaining_tokens);
  return `${acct} · ${pct} · 剩${remReq}/${remTok}`;
};
var formatAisModelCompactValueLabel = (model) => {
  const modelKey = model.id || model.label || "";
  const idLen = modelKey.length;
  const elig = Math.max(0, Math.round(model.eligible_accounts || 0));
  const avail = Math.max(0, Math.round(model.available_accounts || 0));
  const rawLeftPx = estimateMobileTextWidthPx(`${modelKey} · 每日`);
  const leftWidthPx = Math.max(rawLeftPx, idLen >= 27 ? 215 : idLen >= 22 ? 192 : 0);
  const budgetPx = MOBILE_COMPACT_ROW_MAX_PX - MOBILE_COMPACT_GAP_PX - leftWidthPx;
  const pickFitting = (candidates) => {
    for (const candidate of candidates) {
      if (estimateMobileTextWidthPx(candidate) <= budgetPx) {
        return candidate;
      }
    }
    return candidates[candidates.length - 1];
  };
  if (elig <= 0) {
    return pickFitting(["0/0号", "0/0"]);
  }
  if (avail <= 0) {
    if (idLen > 20) {
      return "耗尽";
    }
    return pickFitting([`0/${elig}·耗尽`, "耗尽"]);
  }
  if (avail < elig) {
    const pct = `${Math.round(clampPercent(model.effective_percent))}%`;
    if (idLen > 22) {
      return pickFitting([`${pct}·${avail}`, `${avail}/${elig}`, pct]);
    }
    return pickFitting([`${avail}/${elig}·${pct}`, `${pct}·${avail}`, `${avail}/${elig}`, pct]);
  }
  return null;
};
var truncate = (value, max) => value.length <= max ? value : `${value.slice(0, Math.max(1, max - 1))}…`;

// src/service/quota-view.ts
var WINDOW_ORDER = ["gemini_5h", "gemini_weekly", "claude_5h", "claude_weekly", "argon_weekly"];
var safeKey = (raw) => {
  const trimmed = raw.trim() || "window";
  if (trimmed === "__proto__" || trimmed === "constructor" || trimmed === "prototype") {
    return `w_${trimmed}`;
  }
  return truncate(trimmed, QUOTA_PROVIDER_NAME_MAX);
};
var safeLabel = (raw) => truncate(raw.trim(), QUOTA_PROVIDER_LABEL_MAX);
var sortAgWindows = (windows) => [...windows].sort((a, b) => {
  const ia = WINDOW_ORDER.indexOf(a.key);
  const ib = WINDOW_ORDER.indexOf(b.key);
  if (ia !== -1 && ib !== -1)
    return ia - ib;
  if (ia !== -1)
    return -1;
  if (ib !== -1)
    return 1;
  return a.label.localeCompare(b.label);
});
var toAgQuotaWindow = (win, compact) => {
  const remaining = clampPercent(win.remaining_percent);
  const used = round1(clampPercent(100 - remaining));
  const rawLabel = compact ? formatAgWindowCompactValueLabel(win) : formatAgWindowValueLabel(win);
  const out = {
    usedPercent: used,
    ...rawLabel ? { valueLabel: safeLabel(rawLabel) } : {}
  };
  if (Number.isFinite(win.duration_seconds) && win.duration_seconds > 0) {
    out.windowSeconds = Math.round(win.duration_seconds);
  }
  if (Number.isFinite(win.reset_at_ms) && win.reset_at_ms > 0) {
    out.resetAt = Math.round(win.reset_at_ms);
  }
  return out;
};
var buildQuotaErrorData = (message) => ({
  ok: false,
  configured: true,
  error: truncate(message || "无法读取双号池快照", QUOTA_PROVIDER_ERROR_MESSAGE_MAX),
  usage: null
});
var buildQuotaUsageData = (snapshot, cfg) => {
  const windows = {};
  const ag = snapshot.antigravity;
  const ais = snapshot.aistudio;
  const pushWindow = (name, win) => {
    if (Object.keys(windows).length >= QUOTA_PROVIDER_WINDOWS_MAX)
      return;
    windows[safeKey(name)] = win;
  };
  const compact = cfg.compactQuota;
  if (ag?.online && Array.isArray(ag.accounts) && ag.accounts.length > 0) {
    if (ag.accounts.length === 1) {
      const only = ag.accounts[0];
      for (const win of sortAgWindows(only.windows ?? [])) {
        pushWindow(win.label || win.key, toAgQuotaWindow(win, compact));
      }
    } else {
      for (const avg of ag.summary?.window_averages ?? []) {
        const remaining = clampPercent(avg.avg_remaining_percent);
        const used = round1(clampPercent(100 - remaining));
        let earliestReset = null;
        let durationSeconds = null;
        for (const acct of ag.accounts) {
          const match = acct.windows?.find((w) => w.key === avg.key);
          if (!match)
            continue;
          if (durationSeconds === null && match.duration_seconds > 0) {
            durationSeconds = Math.round(match.duration_seconds);
          }
          if (match.reset_at_ms > 0 && (earliestReset === null || match.reset_at_ms < earliestReset)) {
            earliestReset = Math.round(match.reset_at_ms);
          }
        }
        const entry = {
          usedPercent: used,
          valueLabel: safeLabel(compact ? `${formatPercent(remaining)} · ${avg.account_count}号` : `均剩 ${formatPercent(remaining)} (${avg.account_count}号)`)
        };
        if (durationSeconds !== null)
          entry.windowSeconds = durationSeconds;
        if (earliestReset !== null)
          entry.resetAt = earliestReset;
        pushWindow(avg.label || avg.key, entry);
      }
      for (const acct of ag.accounts) {
        for (const win of sortAgWindows(acct.windows ?? [])) {
          if (Object.keys(windows).length >= QUOTA_PROVIDER_WINDOWS_MAX - (cfg.showAis ? 1 : 0))
            break;
          pushWindow(`${acct.code_name} · ${win.label || win.key}`, toAgQuotaWindow(win, compact));
        }
      }
    }
  } else if (ag && !ag.online) {
    pushWindow("Antigravity", {
      usedPercent: null,
      valueLabel: safeLabel(ag.status_message || "离线")
    });
  }
  let models;
  if (cfg.showAis) {
    if (ais?.online) {
      const aisModels = Array.isArray(ais.models) ? ais.models : [];
      const activeModels = aisModels.filter((m) => m.eligible_accounts > 0);
      const minPct = activeModels.length > 0 ? Math.min(...activeModels.map((m) => clampPercent(m.effective_percent))) : 100;
      const zeroCount = activeModels.filter((m) => m.available_accounts === 0).length;
      const ready = ais.account_counts?.ready ?? 0;
      const enabled = ais.account_counts?.enabled ?? 0;
      const summaryLabel = compact ? zeroCount > 0 ? `${ready}/${enabled}号 · ${zeroCount}耗尽` : `${ready}/${enabled}号 · ${formatPercent(minPct)}` : zeroCount > 0 ? `${ready}/${enabled}号 · ${zeroCount}模型耗尽 · 最低${formatPercent(minPct)}` : `${ready}/${enabled}号就绪 · 最低 ${formatPercent(minPct)}`;
      const aisSummaryWin = {
        usedPercent: round1(clampPercent(100 - minPct)),
        windowSeconds: 86400,
        valueLabel: safeLabel(summaryLabel)
      };
      if (Number.isFinite(ais.next_reset_ms) && ais.next_reset_ms > 0) {
        aisSummaryWin.resetAt = Math.round(ais.next_reset_ms);
      }
      pushWindow(compact ? "AIS 号池" : "AIStudio 号池 (Playground)", aisSummaryWin);
      if (aisModels.length > 0) {
        models = {};
        for (const model of aisModels.slice(0, QUOTA_PROVIDER_MODELS_MAX)) {
          const rem = clampPercent(model.effective_percent);
          const rawModelLabel = compact ? formatAisModelCompactValueLabel(model) : formatAisModelValueLabel(model);
          const modelWin = {
            usedPercent: round1(clampPercent(100 - rem)),
            windowSeconds: 86400,
            ...rawModelLabel ? { valueLabel: safeLabel(rawModelLabel) } : {}
          };
          if (Number.isFinite(ais.next_reset_ms) && ais.next_reset_ms > 0) {
            modelWin.resetAt = Math.round(ais.next_reset_ms);
          }
          models[safeKey(model.id || model.label)] = {
            windows: {
              daily: modelWin
            }
          };
        }
      }
    } else if (ais) {
      pushWindow(compact ? "AIS 号池" : "AIStudio 号池", {
        usedPercent: null,
        valueLabel: safeLabel(ais.status_message || "离线")
      });
    }
  }
  const agCount = ag?.summary?.active_accounts ?? ag?.accounts?.length ?? 0;
  const aisReady = ais?.account_counts?.ready ?? 0;
  const aisEnabled = ais?.account_counts?.enabled ?? 0;
  const planLabel = cfg.showAis ? safeLabel(`AG ${agCount}号 · AIS ${aisReady}/${aisEnabled}号`) : safeLabel(`Antigravity ${agCount}号 · AIS已隐藏`);
  return {
    ok: true,
    configured: true,
    planLabel,
    usage: {
      windows,
      ...models && Object.keys(models).length > 0 ? { models } : {}
    }
  };
};
var buildMultiBoardQuotaUsageData = (entries, cfg) => {
  if (entries.length === 0) {
    return buildQuotaErrorData("尚未配置任何可用看板");
  }
  if (entries.length === 1) {
    const only = entries[0];
    if (!only.result.ok) {
      return buildQuotaErrorData(`[${only.board.name}] ${only.result.message}`);
    }
    return buildQuotaUsageData(only.result.data, {
      url: only.board.url,
      passcode: only.board.passcode,
      showAis: only.board.showAis,
      compactQuota: cfg.compactQuota
    });
  }
  const allFailed = entries.every((e) => !e.result.ok);
  if (allFailed) {
    const msg = entries.map((e) => !e.result.ok ? `${e.board.name}: ${e.result.message}` : "").filter(Boolean).join("；");
    return buildQuotaErrorData(msg || "所有看板均无法连接");
  }
  const windows = {};
  const models = {};
  const compact = cfg.compactQuota;
  const pushWindow = (name, win) => {
    if (Object.keys(windows).length >= QUOTA_PROVIDER_WINDOWS_MAX)
      return;
    windows[safeKey(name)] = win;
  };
  const aisBoardsOnline = entries.filter((e) => e.board.showAis && e.result.ok && e.result.data.aistudio?.online).length;
  const perBoardMaxWins = Math.max(2, Math.floor(QUOTA_PROVIDER_WINDOWS_MAX / entries.length));
  for (const entry of entries) {
    const { board, result } = entry;
    const prefix = `${board.name} · `;
    if (!result.ok) {
      pushWindow(`${board.name}`, {
        usedPercent: null,
        valueLabel: safeLabel(result.code === "unauthorized" ? "口令无效" : "离线")
      });
      continue;
    }
    const snap = result.data;
    const ag = snap.antigravity;
    const ais = snap.aistudio;
    let addedForBoard = 0;
    if (ag?.online && Array.isArray(ag.accounts) && ag.accounts.length > 0) {
      const agBudget = Math.max(1, perBoardMaxWins - (board.showAis && ais?.online ? 1 : 0));
      if (ag.accounts.length === 1) {
        const only = ag.accounts[0];
        for (const win of sortAgWindows(only.windows ?? [])) {
          if (addedForBoard >= agBudget)
            break;
          pushWindow(`${prefix}${win.label || win.key}`, toAgQuotaWindow(win, compact));
          addedForBoard += 1;
        }
      } else {
        for (const avg of ag.summary?.window_averages ?? []) {
          if (addedForBoard >= agBudget)
            break;
          const remaining = clampPercent(avg.avg_remaining_percent);
          const used = round1(clampPercent(100 - remaining));
          let earliestReset = null;
          let durationSeconds = null;
          for (const acct of ag.accounts) {
            const match = acct.windows?.find((w) => w.key === avg.key);
            if (!match)
              continue;
            if (durationSeconds === null && match.duration_seconds > 0) {
              durationSeconds = Math.round(match.duration_seconds);
            }
            if (match.reset_at_ms > 0 && (earliestReset === null || match.reset_at_ms < earliestReset)) {
              earliestReset = Math.round(match.reset_at_ms);
            }
          }
          const winObj = {
            usedPercent: used,
            valueLabel: safeLabel(compact ? `${formatPercent(remaining)} · ${avg.account_count}号` : `均剩 ${formatPercent(remaining)} (${avg.account_count}号)`)
          };
          if (durationSeconds !== null)
            winObj.windowSeconds = durationSeconds;
          if (earliestReset !== null)
            winObj.resetAt = earliestReset;
          pushWindow(`${prefix}${avg.label || avg.key}`, winObj);
          addedForBoard += 1;
        }
      }
    } else if (ag && !ag.online) {
      pushWindow(`${prefix}Antigravity`, {
        usedPercent: null,
        valueLabel: safeLabel(ag.status_message || "离线")
      });
      addedForBoard += 1;
    }
    if (board.showAis && ais?.online) {
      const aisModels = Array.isArray(ais.models) ? ais.models : [];
      const activeModels = aisModels.filter((m) => m.eligible_accounts > 0);
      const minPct = activeModels.length > 0 ? Math.min(...activeModels.map((m) => clampPercent(m.effective_percent))) : 100;
      const zeroCount = activeModels.filter((m) => m.available_accounts === 0).length;
      const ready = ais.account_counts?.ready ?? 0;
      const enabled = ais.account_counts?.enabled ?? 0;
      const summaryLabel = compact ? zeroCount > 0 ? `${ready}/${enabled}号 · ${zeroCount}耗尽` : `${ready}/${enabled}号 · ${formatPercent(minPct)}` : `${ready}/${enabled}号就绪 · 最低 ${formatPercent(minPct)}`;
      const aisSummaryWin = {
        usedPercent: round1(clampPercent(100 - minPct)),
        windowSeconds: 86400,
        valueLabel: safeLabel(summaryLabel)
      };
      if (Number.isFinite(ais.next_reset_ms) && ais.next_reset_ms > 0) {
        aisSummaryWin.resetAt = Math.round(ais.next_reset_ms);
      }
      pushWindow(`${prefix}${compact ? "AIS" : "AIStudio 号池"}`, aisSummaryWin);
      for (const model of aisModels) {
        if (Object.keys(models).length >= QUOTA_PROVIDER_MODELS_MAX)
          break;
        const rem = clampPercent(model.effective_percent);
        const rawModelLabel = compact ? formatAisModelCompactValueLabel(model) : formatAisModelValueLabel(model);
        const modelWin = {
          usedPercent: round1(clampPercent(100 - rem)),
          windowSeconds: 86400,
          ...rawModelLabel ? { valueLabel: safeLabel(rawModelLabel) } : {}
        };
        if (Number.isFinite(ais.next_reset_ms) && ais.next_reset_ms > 0) {
          modelWin.resetAt = Math.round(ais.next_reset_ms);
        }
        const key = aisBoardsOnline > 1 ? safeKey(`${board.name}/${model.id || model.label}`) : safeKey(model.id || model.label);
        models[key] = { windows: { daily: modelWin } };
      }
    }
  }
  const onlineNames = entries.filter((e) => e.result.ok).map((e) => e.board.name);
  const planLabel = safeLabel(`${onlineNames.length}/${entries.length}看板 · ${entries.map((e) => e.board.name).join(" + ")}`);
  return {
    ok: true,
    configured: true,
    planLabel,
    usage: {
      windows,
      ...Object.keys(models).length > 0 ? { models } : {}
    }
  };
};

// src/service/status-view.ts
var WINDOW_ORDER2 = ["gemini_5h", "gemini_weekly", "claude_5h", "claude_weekly"];
var CORE_AIS_MODELS = ["gemini-4-carbon", "gemini-4-neon", "gemini-4-argon", "gemini-4-hydrogen"];
var toKebabId = (raw, fallback) => {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
  return cleaned || fallback;
};
var shortAgLabel = (win) => {
  switch (win.key) {
    case "gemini_5h":
      return "AG Gemini 5h";
    case "gemini_weekly":
      return "AG Gemini 7d";
    case "claude_5h":
      return "AG Claude 5h";
    case "claude_weekly":
      return "AG Claude 7d";
    default:
      return truncate(win.label || win.key, 40);
  }
};
var shortModelLabel = (model) => {
  const map = {
    "gemini-4-carbon": "AIS Carbon",
    "gemini-4-neon": "AIS Neon",
    "gemini-4-argon": "AIS Argon",
    "gemini-4-hydrogen": "AIS Hydrogen",
    "gemini-3.1-pro-preview": "AIS 3.1 Pro",
    "gemini-3.8-flash": "AIS 3.8 Flash",
    "gemini-nano-banana-2.1": "AIS Banana 2.1",
    "gemini-3-pro-image": "AIS Banana Pro",
    "gemini-3.1-flash-image": "AIS Banana 2",
    "gemini-3.1-flash-lite-image": "AIS Banana Lite"
  };
  return map[model.id] ?? truncate(`AIS ${model.label || model.id}`, 40);
};
var buildStatusErrorView = (cfg, errorMessage, errorCode) => ({
  rows: [
    {
      kind: "line",
      id: "pool-ais-toggle",
      label: "显示 AIS 号池",
      dot: "warning",
      value: cfg.showAis ? "开启" : "关闭",
      actions: [
        {
          kind: "switch",
          id: "toggle-ais",
          label: "显示 AIS 号池",
          checked: cfg.showAis
        }
      ]
    },
    {
      kind: "note",
      id: "pool-error",
      text: truncate(errorMessage, GUEST_STATUS_VIEW_NOTE_MAX),
      tone: errorCode === "unauthorized" ? "warning" : "error"
    }
  ],
  controls: [
    { kind: "button", id: "refresh", label: "刷新" }
  ]
});
var buildStatusView = (snapshot, history, cfg) => {
  const rows = [];
  const alerts = [];
  const pushRow = (row) => {
    if (rows.length < GUEST_STATUS_VIEW_ROWS_MAX) {
      rows.push(row);
    }
  };
  const agOnline = snapshot.antigravity?.online === true;
  const aisOnline = snapshot.aistudio?.online === true;
  const aisReady = snapshot.aistudio?.account_counts?.ready ?? 0;
  const aisEnabled = snapshot.aistudio?.account_counts?.enabled ?? 0;
  pushRow({
    kind: "line",
    id: "pool-controls",
    label: "AIS 号池",
    dot: agOnline && (!cfg.showAis || aisOnline) ? "success" : "warning",
    value: cfg.showAis ? `${aisReady}/${aisEnabled}号就绪` : "已隐藏",
    valueTone: cfg.showAis ? "default" : "muted",
    actions: [
      {
        kind: "switch",
        id: "toggle-ais",
        label: "显示 AIS 号池",
        checked: cfg.showAis
      }
    ]
  });
  const agAccounts = snapshot.antigravity?.accounts ?? [];
  const primaryAccount = agAccounts[0];
  if (primaryAccount && primaryAccount.windows.length > 0) {
    const sorted = [...primaryAccount.windows].sort((a, b) => {
      const ia = WINDOW_ORDER2.indexOf(a.key);
      const ib = WINDOW_ORDER2.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    for (const win of sorted.slice(0, 4)) {
      const rem = clampPercent(win.remaining_percent);
      const tone = toneForRemaining(rem);
      const costPart = win.has_current_usage && win.current_cost > 0 ? win.has_forecast && win.forecast_cost > 0 ? ` · ${formatUsd(win.current_cost)}/${forecastLabelFor(win.forecast_basis, true)}${formatUsd(win.forecast_cost)}` : ` · ${formatUsd(win.current_cost)}` : "";
      const resetPart = win.reset_at_ms > 0 ? ` · ${formatCountdown(win.reset_at_ms)}` : "";
      const estRem = typeof win.estimated_remaining_percent === "number" && Number.isFinite(win.estimated_remaining_percent) ? clampPercent(win.estimated_remaining_percent) : null;
      const showEst = estRem !== null && rem - estRem >= 0.25;
      const freshness = formatSampleFreshness(win.observed_at_ms);
      const tooltipParts = [
        `${win.label}: 剩余 ${formatPercent(rem)}`,
        showEst ? `实时估算 ~${estRem.toFixed(1)}%` : "",
        freshness ?? "",
        win.has_current_usage ? `本轮已用 ${formatUsd(win.current_cost)} (${win.current_requests}次)` : "本轮暂无消耗",
        win.has_forecast && win.forecast_cost > 0 ? `${forecastLabelFor(win.forecast_basis, false)} ${formatUsd(win.forecast_cost)}` : "",
        win.reset_at_ms > 0 ? `重置倒计时 ${formatCountdown(win.reset_at_ms)}` : ""
      ].filter(Boolean);
      pushRow({
        kind: "line",
        id: `ag-${toKebabId(win.key, "win")}`,
        label: shortAgLabel(win),
        content: { kind: "bar", value: rem, tone },
        value: truncate(`${formatPercent(rem)}${costPart}${resetPart}`, 80),
        valueTone: tone === "success" ? "default" : tone,
        tooltip: truncate(tooltipParts.join(" · "), 200)
      });
      if (rem < 20) {
        alerts.push(`${win.label} 仅剩 ${formatPercent(rem)}`);
      }
    }
  } else if (!agOnline) {
    alerts.push("Antigravity 号池当前离线");
  }
  const geminiSeries = history?.series?.find((s) => s.key === "gemini_5h" && s.points.length >= 2) ?? history?.series?.find((s) => s.points.length >= 2);
  if (geminiSeries) {
    const rawVals = geminiSeries.points.map((pt) => clampPercent(pt[1]));
    const vals = rawVals.slice(-GUEST_STATUS_VIEW_CHART_POINTS_MAX);
    const step = history?.sample_step_sec && history.sample_step_sec > 0 && history.sample_step_sec <= 3600 ? history.sample_step_sec : 900;
    const latest = vals[vals.length - 1] ?? 0;
    pushRow({
      kind: "line",
      id: "ag-trend-24h",
      label: "24h 剩余趋势",
      content: {
        kind: "chart",
        values: vals,
        max: 100,
        tone: toneForRemaining(latest) === "success" ? "accent" : toneForRemaining(latest),
        unit: "percent",
        step
      },
      value: `${geminiSeries.label} ${formatPercent(latest)}`,
      tooltip: truncate(`${geminiSeries.label} 近 24 小时剩余额度曲线（共 ${vals.length} 个采样点）`, 200)
    });
  }
  if (cfg.showAis) {
    if (aisOnline) {
      const allModels = snapshot.aistudio?.models ?? [];
      const picked = [];
      const seen = new Set;
      for (const id of CORE_AIS_MODELS) {
        const m = allModels.find((item) => item.id === id);
        if (m) {
          picked.push(m);
          seen.add(m.id);
        }
      }
      for (const m of allModels) {
        if (seen.has(m.id))
          continue;
        if (m.available_accounts === 0 || m.effective_percent < 50) {
          picked.push(m);
          seen.add(m.id);
        }
      }
      const maxAisRows = Math.max(0, GUEST_STATUS_VIEW_ROWS_MAX - rows.length - 2);
      for (const model of picked.slice(0, maxAisRows)) {
        const rem = clampPercent(model.effective_percent);
        const tone = model.available_accounts === 0 ? "error" : toneForRemaining(rem);
        const remDetail = isRequestsOnlyAisModel(model) ? (model.used_tokens ?? 0) > 0 ? `剩 ${model.effective_remaining_requests}次 · 已耗 ${formatTokens(model.used_tokens)} tok` : `剩 ${model.effective_remaining_requests}次` : `剩 ${model.effective_remaining_requests}次 / ${formatTokens(model.effective_remaining_tokens)} tok`;
        pushRow({
          kind: "line",
          id: `ais-${toKebabId(model.id, "model")}`,
          label: shortModelLabel(model),
          content: { kind: "bar", value: rem, tone },
          value: truncate(`${model.available_accounts}/${model.eligible_accounts}号 · ${formatPercent(rem)}`, 80),
          valueTone: tone === "success" ? "default" : tone,
          tooltip: truncate(`${model.label}: 可用 ${model.available_accounts}/${model.eligible_accounts} 号 · ${remDetail} · 重置 ${formatCountdown(snapshot.aistudio.next_reset_ms)}`, 200)
        });
      }
      for (const m of allModels) {
        if (m.eligible_accounts > 0 && m.available_accounts === 0) {
          alerts.push(`${m.label} 可用号归零`);
        } else if (CORE_AIS_MODELS.includes(m.id) && m.effective_percent < 20) {
          alerts.push(`${m.label} 仅剩 ${formatPercent(m.effective_percent)}`);
        }
      }
      if (snapshot.aistudio.next_reset_ms > 0 && rows.length < GUEST_STATUS_VIEW_ROWS_MAX - (alerts.length > 0 ? 1 : 0)) {
        pushRow({
          kind: "line",
          id: "ais-reset",
          label: "AIS 每日重置",
          content: {
            kind: "chips",
            chips: [
              { id: "ais-reset-chip", label: `16:00 · ${formatCountdown(snapshot.aistudio.next_reset_ms)}`, tone: "info" },
              { id: "board-link", label: "打开看板", tone: "accent", url: cfg.url }
            ]
          }
        });
      }
    } else {
      alerts.push("AIStudio2API 号池当前离线");
    }
  } else if (rows.length < GUEST_STATUS_VIEW_ROWS_MAX - (alerts.length > 0 ? 1 : 0)) {
    pushRow({
      kind: "line",
      id: "board-shortcut",
      label: "完整看板",
      content: {
        kind: "chips",
        chips: [{ id: "board-link", label: "打开 Pool Status Board", tone: "accent", url: cfg.url }]
      }
    });
  }
  if (alerts.length > 0) {
    pushRow({
      kind: "note",
      id: "quota-alert",
      text: truncate(`预警：${alerts.join("；")}`, GUEST_STATUS_VIEW_NOTE_MAX),
      tone: alerts.some((a) => a.includes("归零") || a.includes("离线")) ? "error" : "warning"
    });
  }
  return {
    rows,
    controls: [
      { kind: "button", id: "refresh", label: "刷新" }
    ]
  };
};
var buildMultiBoardStatusView = (entries, activeBoard, activeHistory, cfg) => {
  if (entries.length <= 1) {
    const only = entries[0];
    if (!only || !only.result.ok) {
      return buildStatusErrorView({ url: activeBoard.url, passcode: activeBoard.passcode, showAis: activeBoard.showAis, compactQuota: cfg.compactQuota }, only && !only.result.ok ? only.result.message : "尚未配置看板", only && !only.result.ok ? only.result.code : "unreachable");
    }
    return buildStatusView(only.result.data, activeHistory, {
      url: activeBoard.url,
      passcode: activeBoard.passcode,
      showAis: activeBoard.showAis,
      compactQuota: cfg.compactQuota
    });
  }
  const filterVal = cfg.statusBoardFilter && entries.some((e) => e.board.id === cfg.statusBoardFilter) ? cfg.statusBoardFilter : "all";
  const selectControl = {
    kind: "select",
    id: "select-status-board",
    label: "显示看板",
    value: filterVal,
    options: [
      { value: "all", label: `全部 (${entries.length})` },
      ...entries.map(({ board }) => ({
        value: board.id,
        label: truncate(board.name, 28)
      }))
    ]
  };
  if (filterVal !== "all") {
    const picked = entries.find((e) => e.board.id === filterVal);
    const singleView = picked.result.ok ? buildStatusView(picked.result.data, activeHistory, {
      url: picked.board.url,
      passcode: picked.board.passcode,
      showAis: picked.board.showAis,
      compactQuota: cfg.compactQuota
    }) : buildStatusErrorView({ url: picked.board.url, passcode: picked.board.passcode, showAis: picked.board.showAis, compactQuota: cfg.compactQuota }, picked.result.message, picked.result.code);
    return {
      rows: singleView.rows,
      controls: [
        selectControl,
        { kind: "button", id: "refresh", label: "刷新" }
      ]
    };
  }
  const rows = [];
  const alerts = [];
  const pushRow = (row) => {
    if (rows.length < GUEST_STATUS_VIEW_ROWS_MAX)
      rows.push(row);
  };
  const maxBoardRows = Math.max(2, Math.floor((GUEST_STATUS_VIEW_ROWS_MAX - 2) / entries.length));
  for (const { board, result } of entries) {
    const bId = toKebabId(board.id, "board");
    if (!result.ok) {
      pushRow({
        kind: "line",
        id: `board-${bId}-err`,
        label: truncate(board.name, 40),
        dot: "error",
        value: result.code === "unauthorized" ? "口令无效" : "离线",
        valueTone: "error"
      });
      alerts.push(`${board.name} 不可达`);
      continue;
    }
    const ag = result.data.antigravity;
    const ais = result.data.aistudio;
    const primary = ag?.accounts?.[0];
    const wins = primary?.windows ?? [];
    const sorted = [...wins].sort((a, b) => {
      const ia = WINDOW_ORDER2.indexOf(a.key);
      const ib = WINDOW_ORDER2.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const hasAisRow = board.showAis && ais?.online;
    const agBudget = Math.max(1, maxBoardRows - (hasAisRow ? 1 : 0));
    for (const win of sorted.slice(0, agBudget)) {
      const rem = clampPercent(win.remaining_percent);
      const tone = toneForRemaining(rem);
      const resetPart = win.reset_at_ms > 0 ? ` · ${formatCountdown(win.reset_at_ms)}` : "";
      const shortWin = win.key === "gemini_5h" ? "G5h" : win.key === "gemini_weekly" ? "G7d" : win.key === "claude_5h" ? "C5h" : win.key === "claude_weekly" ? "C7d" : win.label || win.key;
      pushRow({
        kind: "line",
        id: `b-${bId}-${toKebabId(win.key, "w")}`,
        label: truncate(`${board.name} ${shortWin}`, 40),
        content: { kind: "bar", value: rem, tone },
        value: truncate(`${formatPercent(rem)}${resetPart}`, 80),
        valueTone: tone === "success" ? "default" : tone
      });
      if (rem < 20)
        alerts.push(`${board.name} ${shortWin} 仅剩 ${formatPercent(rem)}`);
    }
    if (hasAisRow && ais) {
      const aisModels = Array.isArray(ais.models) ? ais.models.filter((m) => m.eligible_accounts > 0) : [];
      const minPct = aisModels.length > 0 ? Math.min(...aisModels.map((m) => clampPercent(m.effective_percent))) : 100;
      const ready = ais.account_counts?.ready ?? 0;
      const enabled = ais.account_counts?.enabled ?? 0;
      const tone = toneForRemaining(minPct);
      pushRow({
        kind: "line",
        id: `b-${bId}-ais`,
        label: truncate(`${board.name} AIS`, 40),
        content: { kind: "bar", value: minPct, tone },
        value: truncate(`${ready}/${enabled}号 · ${formatPercent(minPct)}`, 80),
        valueTone: tone === "success" ? "default" : tone
      });
    }
  }
  if (rows.length < GUEST_STATUS_VIEW_ROWS_MAX - (alerts.length > 0 ? 1 : 0)) {
    pushRow({
      kind: "line",
      id: "board-links",
      label: "打开看板",
      content: {
        kind: "chips",
        chips: entries.slice(0, 6).map(({ board }) => ({
          id: `open-${toKebabId(board.id, "b")}`,
          label: truncate(board.name, 20),
          tone: "accent",
          url: board.url
        }))
      }
    });
  }
  if (alerts.length > 0) {
    pushRow({
      kind: "note",
      id: "quota-alert",
      text: truncate(`预警：${alerts.join("；")}`, GUEST_STATUS_VIEW_NOTE_MAX),
      tone: "warning"
    });
  }
  return {
    rows,
    controls: [
      selectControl,
      { kind: "button", id: "refresh", label: "刷新" }
    ]
  };
};

// src/service/handler.ts
var MAX_BODY_BYTES = 64 * 1024;
var sendJson = (res, status, body) => {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
};
var readBody = (req) => new Promise((resolve, reject) => {
  let body = "";
  let bytes = 0;
  req.on("data", (chunk) => {
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_BODY_BYTES) {
      reject(new Error("Request body too large"));
      req.destroy();
      return;
    }
    body += chunk.toString();
  });
  req.on("end", () => resolve(body));
  req.on("error", reject);
});
var parseJsonObject = (raw) => {
  if (!raw.trim())
    return {};
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("JSON body must be an object");
  }
  return parsed;
};
var buildMultiBoardPanelState = async (cfg, options = {}) => {
  const allBoards = resolveBoards(cfg);
  const publicConfig = toPublicConfig(cfg);
  const requestedIds = options.boardIds && options.boardIds.length > 0 ? new Set(options.boardIds.map((id) => id.trim()).filter(Boolean)) : null;
  const selectedBoards = requestedIds ? allBoards.filter((b) => requestedIds.has(b.id)) : allBoards;
  const targets = selectedBoards.length > 0 ? selectedBoards : [getActiveBoard(cfg)];
  const entries = await Promise.all(targets.map(async (board) => {
    const snapRes = await fetchBoardSnapshot(board, { force: options.force, fresh: options.fresh });
    if (!snapRes.ok) {
      return {
        boardId: board.id,
        boardName: board.name,
        boardUrl: board.url,
        showAis: board.showAis,
        enabled: board.enabled,
        snapshot: null,
        history: null,
        error: snapRes.message,
        errorCode: snapRes.code,
        fetchedAtMs: snapRes.fetchedAtMs
      };
    }
    const projectedSnap = projectPanelSnapshot(snapRes.data, { showAis: board.showAis });
    let projectedHist = null;
    let hrev;
    const firstAccountId = snapRes.data.antigravity?.accounts?.[0]?.id;
    if (firstAccountId) {
      const histRes = await fetchAntigravityHistory(board, {
        accountId: firstAccountId,
        window: options.historyWindow ?? "5h",
        range: options.historyRange ?? (options.historyWindow === "7d" ? "7d" : "24h"),
        force: options.force
      });
      if (histRes.ok) {
        projectedHist = projectPanelHistory(histRes.data);
        hrev = computeHistoryRev(projectedHist);
      }
    }
    return {
      boardId: board.id,
      boardName: board.name,
      boardUrl: board.url,
      showAis: board.showAis,
      enabled: board.enabled,
      snapshot: projectedSnap,
      history: projectedHist,
      ...hrev ? { hrev } : {},
      error: null,
      errorCode: null,
      fetchedAtMs: snapRes.fetchedAtMs
    };
  }));
  const primary = entries[0];
  const fetchedAtMs = Math.max(...entries.map((e) => e.fetchedAtMs), Date.now());
  const generatedAtMs = Math.max(...entries.map((e) => e.snapshot?.generated_at_ms ?? 0), 0);
  const rev = crypto3.createHash("sha256").update(JSON.stringify({
    config: publicConfig,
    boards: entries.map((e) => ({
      boardId: e.boardId,
      boardName: e.boardName,
      boardUrl: e.boardUrl,
      showAis: e.showAis,
      enabled: e.enabled,
      snapshot: e.snapshot ? { ...e.snapshot, generated_at_ms: 0 } : null,
      hrev: e.hrev ?? "",
      error: e.error,
      errorCode: e.errorCode
    }))
  })).digest("hex").slice(0, 12);
  const clientRev = options.clientRev?.trim() ?? "";
  if (clientRev && clientRev === rev && !entries.some((e) => e.error)) {
    return {
      ok: true,
      unchanged: true,
      rev,
      generatedAtMs,
      fetchedAtMs
    };
  }
  return {
    ok: true,
    rev,
    ...primary.hrev ? { hrev: primary.hrev } : {},
    config: publicConfig,
    snapshot: primary.snapshot,
    history: primary.history ?? null,
    boards: entries,
    error: entries.every((e) => e.error) ? primary.error : null,
    errorCode: entries.every((e) => e.error) ? primary.errorCode : null,
    fetchedAtMs
  };
};
var buildPanelState = async (cfg, options = {}) => {
  const activeBoard = getActiveBoard(cfg, options.boardId);
  const publicConfig = toPublicConfig(cfg, activeBoard.id);
  const snapRes = await fetchBoardSnapshot(activeBoard, { force: options.force, fresh: options.fresh });
  if (!snapRes.ok) {
    return {
      config: publicConfig,
      snapshot: null,
      history: null,
      error: snapRes.message,
      errorCode: snapRes.code,
      fetchedAtMs: snapRes.fetchedAtMs
    };
  }
  let history = null;
  const firstAccountId = snapRes.data.antigravity?.accounts?.[0]?.id;
  if (firstAccountId) {
    const histRes = await fetchAntigravityHistory(activeBoard, {
      accountId: firstAccountId,
      window: options.historyWindow ?? "5h",
      range: options.historyRange ?? (options.historyWindow === "7d" ? "7d" : "24h"),
      force: options.force
    });
    if (histRes.ok) {
      history = histRes.data;
    }
  }
  return negotiatePanelState({
    publicConfig,
    snapshot: snapRes.data,
    history,
    fetchedAtMs: snapRes.fetchedAtMs,
    clientRev: options.clientRev,
    clientHrev: options.clientHrev
  });
};
var createServiceHandler = (options) => {
  const { serviceToken } = options;
  const getConfig = options.loadConfigFn ?? (() => loadConfig());
  const persistConfig = options.saveConfigFn ?? saveConfig;
  const persistUpsertBoard = options.upsertBoardFn ?? upsertBoard;
  const persistDeleteBoard = options.deleteBoardFn ?? deleteBoard;
  const persistSetActiveBoard = options.setActiveBoardFn ?? setActiveBoard;
  const handleRequest = async (req, res) => {
    if (req.headers.authorization !== `Bearer ${serviceToken}`) {
      sendJson(res, 401, { error: "unauthorized" });
      return;
    }
    const parsedUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    const pathname = parsedUrl.pathname;
    const method = (req.method ?? "GET").toUpperCase();
    if (pathname === "/health" && method === "GET") {
      sendJson(res, 200, { ok: true });
      return;
    }
    if (pathname === QUOTA_PROVIDER_PATH && method === "POST") {
      const raw = await readBody(req);
      const request = readQuotaProviderRequest(raw);
      if (!request) {
        sendJson(res, 400, { error: "invalid quota provider request" });
        return;
      }
      const cfg = getConfig();
      const boards = getEnabledBoards(cfg);
      const entries = await Promise.all(boards.map(async (board) => ({
        board,
        result: await fetchBoardSnapshot(board)
      })));
      const result = {
        ok: true,
        data: buildMultiBoardQuotaUsageData(entries, cfg)
      };
      sendJson(res, 200, result);
      return;
    }
    if (pathname === "/status" && method === "GET") {
      const cfg = getConfig();
      const boards = getEnabledBoards(cfg);
      const filterId = cfg.statusBoardFilter && boards.some((b) => b.id === cfg.statusBoardFilter) ? cfg.statusBoardFilter : "all";
      const targetBoard = filterId !== "all" ? boards.find((b) => b.id === filterId) ?? getActiveBoard(cfg) : getActiveBoard(cfg);
      const entries = await Promise.all(boards.map(async (board) => ({
        board,
        result: await fetchBoardSnapshot(board)
      })));
      let activeHistory = null;
      const targetEntry = entries.find((e) => e.board.id === targetBoard.id) ?? entries[0];
      if (filterId !== "all" && targetEntry?.result.ok) {
        const firstAccountId = targetEntry.result.data.antigravity?.accounts?.[0]?.id;
        if (firstAccountId) {
          const histRes = await fetchAntigravityHistory(targetEntry.board, {
            accountId: firstAccountId,
            window: "5h",
            range: "24h"
          });
          if (histRes.ok)
            activeHistory = histRes.data;
        }
      }
      sendJson(res, 200, buildMultiBoardStatusView(entries, targetEntry?.board ?? targetBoard, activeHistory, cfg));
      return;
    }
    if (pathname === "/status" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const actionId = typeof body.id === "string" ? body.id : "";
      const value = typeof body.value === "string" ? body.value : undefined;
      if (actionId === "select-status-board") {
        const nextFilter = value && value.trim() ? value.trim() : "all";
        persistConfig({ statusBoardFilter: nextFilter });
        sendJson(res, 200, { ok: true, statusBoardFilter: nextFilter });
        return;
      }
      if (actionId === "toggle-ais") {
        const current = getConfig();
        const filterBoard = current.statusBoardFilter && current.statusBoardFilter !== "all" ? getActiveBoard(current, current.statusBoardFilter) : getActiveBoard(current);
        const nextShowAis = value !== undefined ? value === "on" || value === "true" : !filterBoard.showAis;
        persistConfig({ boardId: filterBoard.id, showAis: nextShowAis });
        clearBoardCache(filterBoard);
        sendJson(res, 200, { ok: true, showAis: nextShowAis });
        return;
      }
      if (actionId === "cycle-board") {
        const current = getConfig();
        const boards = getEnabledBoards(current);
        if (boards.length > 1) {
          const curIdx = boards.findIndex((b) => b.id === getActiveBoard(current).id);
          const nextBoard = boards[(curIdx + 1) % boards.length];
          persistSetActiveBoard(nextBoard.id);
          sendJson(res, 200, { ok: true, activeBoardId: nextBoard.id });
          return;
        }
        sendJson(res, 200, { ok: true });
        return;
      }
      if (actionId === "refresh") {
        clearBoardCache();
        const cfg = getConfig();
        const boards = getEnabledBoards(cfg);
        await Promise.all(boards.map((b) => fetchBoardSnapshot(b, { force: true, fresh: true })));
        sendJson(res, 200, { ok: true });
        return;
      }
      sendJson(res, 400, { message: `未知操作：${actionId || "(empty)"}` });
      return;
    }
    if (pathname === "/panel/state" && method === "GET") {
      const refresh = parsedUrl.searchParams.get("refresh") === "1" || parsedUrl.searchParams.get("force") === "1";
      const histWinParam = parsedUrl.searchParams.get("window");
      const historyWindow = histWinParam === "7d" ? "7d" : "5h";
      const historyRange = parsedUrl.searchParams.get("range") || (historyWindow === "7d" ? "7d" : "24h");
      const clientRev = parsedUrl.searchParams.get("rev");
      const clientHrev = parsedUrl.searchParams.get("hrev");
      const boardsParam = parsedUrl.searchParams.get("boards");
      const boardId = parsedUrl.searchParams.get("board");
      const cfg = getConfig();
      if (boardsParam !== null) {
        const boardIds = boardsParam.trim() === "" || boardsParam.trim().toLowerCase() === "all" ? null : boardsParam.split(",").map((s) => s.trim()).filter(Boolean);
        const state = await buildMultiBoardPanelState(cfg, {
          boardIds,
          force: refresh,
          fresh: refresh,
          historyWindow,
          historyRange,
          clientRev
        });
        sendJson(res, 200, state);
        return;
      }
      const state = await buildPanelState(cfg, {
        boardId,
        force: refresh,
        fresh: refresh,
        historyWindow,
        historyRange,
        clientRev,
        clientHrev
      });
      sendJson(res, 200, state);
      return;
    }
    if (pathname === "/panel/boards/select" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        sendJson(res, 400, { error: "missing board id" });
        return;
      }
      const nextCfg = persistSetActiveBoard(id);
      const state = await buildPanelState(nextCfg, { boardId: id, force: false, fresh: false });
      sendJson(res, 200, state);
      return;
    }
    if (pathname === "/panel/boards/delete" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const id = typeof body.id === "string" ? body.id.trim() : "";
      if (!id) {
        sendJson(res, 400, { error: "missing board id" });
        return;
      }
      try {
        const nextCfg = persistDeleteBoard(id);
        clearBoardCache();
        const state = await buildPanelState(nextCfg, { force: false, fresh: false });
        sendJson(res, 200, state);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : "删除失败" });
      }
      return;
    }
    if (pathname === "/panel/boards" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const current = getConfig();
      const existingId = typeof body.id === "string" && body.id.trim() ? body.id.trim() : undefined;
      const existing = existingId ? resolveBoards(current).find((b) => b.id === existingId) : undefined;
      const rawUrl = typeof body.url === "string" && body.url.trim() ? body.url.trim() : existing?.url ?? "";
      if (!rawUrl) {
        sendJson(res, 400, { ok: false, message: "请输入看板地址 URL" });
        return;
      }
      let normalizedUrl;
      try {
        normalizedUrl = normalizeBoardUrl(rawUrl);
      } catch (err) {
        sendJson(res, 400, { ok: false, message: err instanceof Error ? err.message : "看板地址格式无效" });
        return;
      }
      const clearPasscode = body.clearPasscode === true;
      const candidatePasscode = clearPasscode ? "" : typeof body.passcode === "string" && body.passcode.length > 0 ? body.passcode : existing?.passcode ?? "";
      const candidateShowAis = typeof body.showAis === "boolean" ? body.showAis : existing?.showAis ?? true;
      const candidateEnabled = typeof body.enabled === "boolean" ? body.enabled : existing?.enabled ?? true;
      const testFirst = body.testFirst !== false;
      let testSummary = "已保存看板配置";
      if (testFirst) {
        const snapRes = await fetchBoardSnapshot({ url: normalizedUrl, passcode: candidatePasscode }, { force: true, fresh: false, timeoutMs: 8000 });
        if (!snapRes.ok) {
          sendJson(res, 200, { ok: false, code: snapRes.code, message: snapRes.message });
          return;
        }
        const agAccounts = snapRes.data.antigravity?.summary?.active_accounts ?? snapRes.data.antigravity?.accounts?.length ?? 0;
        const aisReady = snapRes.data.aistudio?.account_counts?.ready ?? 0;
        const aisEnabled = snapRes.data.aistudio?.account_counts?.enabled ?? 0;
        testSummary = aisEnabled > 0 ? `连接成功：AG ${agAccounts} 号 · AIS ${aisReady}/${aisEnabled} 号就绪` : `连接成功：AG ${agAccounts} 号`;
      }
      const { config: nextCfg, board: savedBoard } = persistUpsertBoard({
        id: existingId,
        name: typeof body.name === "string" ? body.name : undefined,
        url: normalizedUrl,
        passcode: candidatePasscode,
        clearPasscode,
        showAis: candidateShowAis,
        enabled: candidateEnabled,
        setActive: body.setActive !== false
      });
      clearBoardCache();
      sendJson(res, 200, {
        ok: true,
        saved: true,
        boardId: savedBoard.id,
        summary: testSummary,
        config: toPublicConfig(nextCfg, savedBoard.id)
      });
      return;
    }
    if (pathname === "/panel/config" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const patch = {};
      if (typeof body.boardId === "string" && body.boardId.trim()) {
        patch.boardId = body.boardId.trim();
      }
      if (typeof body.activeBoardId === "string" && body.activeBoardId.trim()) {
        patch.activeBoardId = body.activeBoardId.trim();
      }
      if (typeof body.name === "string" && body.name.trim()) {
        patch.name = body.name.trim();
      }
      if (typeof body.url === "string") {
        patch.url = normalizeBoardUrl(body.url);
      }
      if (typeof body.passcode === "string" && body.passcode.length > 0) {
        patch.passcode = body.passcode;
      }
      if (body.clearPasscode === true) {
        patch.clearPasscode = true;
      }
      if (typeof body.showAis === "boolean") {
        patch.showAis = body.showAis;
      }
      if (typeof body.enabled === "boolean") {
        patch.enabled = body.enabled;
      }
      if (typeof body.compactQuota === "boolean") {
        patch.compactQuota = body.compactQuota;
      }
      const nextCfg = persistConfig(patch);
      clearBoardCache();
      const state = await buildPanelState(nextCfg, { boardId: patch.boardId ?? patch.activeBoardId, force: true, fresh: false });
      sendJson(res, 200, state);
      return;
    }
    if (pathname === "/panel/test" && method === "POST") {
      const body = parseJsonObject(await readBody(req));
      const current = getConfig();
      const targetBoardId = typeof body.boardId === "string" && body.boardId.trim() ? body.boardId.trim() : undefined;
      const activeBoard = getActiveBoard(current, targetBoardId);
      const testUrl = typeof body.url === "string" && body.url.trim() ? normalizeBoardUrl(body.url) : activeBoard.url;
      const clearPasscode = body.clearPasscode === true;
      const testPasscode = clearPasscode ? "" : typeof body.passcode === "string" && body.passcode.length > 0 ? body.passcode : activeBoard.passcode;
      const testShowAis = typeof body.showAis === "boolean" ? body.showAis : activeBoard.showAis;
      const testCompactQuota = typeof body.compactQuota === "boolean" ? body.compactQuota : current.compactQuota;
      const candidate = {
        id: activeBoard.id,
        name: typeof body.name === "string" && body.name.trim() ? body.name.trim() : activeBoard.name,
        url: testUrl,
        passcode: testPasscode,
        showAis: testShowAis,
        enabled: typeof body.enabled === "boolean" ? body.enabled : activeBoard.enabled
      };
      const snapRes = await fetchBoardSnapshot(candidate, { force: true, fresh: false, timeoutMs: 8000 });
      if (!snapRes.ok) {
        sendJson(res, 200, {
          ok: false,
          code: snapRes.code,
          message: snapRes.message
        });
        return;
      }
      let savedCfg = current;
      if (body.save === true) {
        savedCfg = persistConfig({
          boardId: candidate.id,
          name: candidate.name,
          url: candidate.url,
          passcode: candidate.passcode,
          clearPasscode,
          showAis: candidate.showAis,
          enabled: candidate.enabled,
          compactQuota: testCompactQuota
        });
        clearBoardCache();
      }
      const agAccounts = snapRes.data.antigravity?.summary?.active_accounts ?? snapRes.data.antigravity?.accounts?.length ?? 0;
      const aisReady = snapRes.data.aistudio?.account_counts?.ready ?? 0;
      const aisEnabled = snapRes.data.aistudio?.account_counts?.enabled ?? 0;
      sendJson(res, 200, {
        ok: true,
        saved: body.save === true,
        summary: `连接成功：AG ${agAccounts} 号 · AIS ${aisReady}/${aisEnabled} 号就绪`,
        config: toPublicConfig(savedCfg, candidate.id)
      });
      return;
    }
    if (pathname === "/panel/history" && method === "GET") {
      const cfg = getConfig();
      const activeBoard = getActiveBoard(cfg, parsedUrl.searchParams.get("board"));
      const accountId = parsedUrl.searchParams.get("account") ?? "";
      if (!accountId) {
        sendJson(res, 400, { error: "missing account parameter" });
        return;
      }
      const windowKind = parsedUrl.searchParams.get("window") === "7d" ? "7d" : "5h";
      const range = parsedUrl.searchParams.get("range") || (windowKind === "7d" ? "7d" : "24h");
      const clientHrev = parsedUrl.searchParams.get("hrev");
      const histRes = await fetchAntigravityHistory(activeBoard, {
        accountId,
        window: windowKind,
        range,
        force: parsedUrl.searchParams.get("refresh") === "1" || parsedUrl.searchParams.get("force") === "1"
      });
      if (!histRes.ok) {
        sendJson(res, 502, { error: histRes.message });
        return;
      }
      sendJson(res, 200, negotiatePanelHistory({ history: histRes.data, clientHrev }));
      return;
    }
    sendJson(res, 404, { error: "not-found" });
  };
  return (req, res) => {
    handleRequest(req, res).catch((err) => {
      const message = err instanceof Error ? err.message : "internal error";
      if (!res.headersSent) {
        sendJson(res, 500, { error: message });
      }
    });
  };
};

// src/service/main.ts
var port = Number(process.env.OPENCHAMBER_SERVICE_PORT);
var serviceToken = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
if (!Number.isFinite(port) || port <= 0 || !serviceToken) {
  console.error("OPENCHAMBER_SERVICE_PORT and OPENCHAMBER_SERVICE_TOKEN are required");
  process.exit(1);
}
var server = http.createServer(createServiceHandler({ serviceToken }));
server.listen(port, "127.0.0.1");
