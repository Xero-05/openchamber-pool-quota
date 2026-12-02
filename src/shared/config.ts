import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  PoolBoardConfig,
  PoolQuotaConfig,
  PublicPoolBoardConfig,
  PublicPoolQuotaConfig,
} from './types.ts';

export const DEFAULT_BOARD_URL = 'http://127.0.0.1:18380';
export const DEFAULT_BOARD_ID = 'default';

export const deriveBoardNameFromUrl = (rawUrl: string): string => {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === '127.0.0.1' || host === 'localhost' || host === '::1') return 'Local';
    const parts = host.split('.').filter(Boolean);
    const meaningful = parts.length >= 2 ? parts[parts.length - 2]! : (parts[0] ?? host);
    return meaningful.charAt(0).toUpperCase() + meaningful.slice(1);
  } catch {
    return 'Board';
  }
};

export const slugifyBoardId = (raw: string, existingIds: Set<string>): string => {
  const base = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28) || 'board';
  if (!existingIds.has(base)) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!existingIds.has(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
};

export const DEFAULT_CONFIG: PoolQuotaConfig = {
  url: DEFAULT_BOARD_URL,
  passcode: '',
  showAis: true,
  compactQuota: true,
  activeBoardId: DEFAULT_BOARD_ID,
  boards: [
    {
      id: DEFAULT_BOARD_ID,
      name: 'Local',
      url: DEFAULT_BOARD_URL,
      passcode: '',
      showAis: true,
      enabled: true,
    },
  ],
};

export const normalizeBoardUrl = (raw: string): string => {
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_BOARD_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Board URL must start with http:// or https://');
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Invalid board URL');
  }
};

export const sharedConfigPath = (env: NodeJS.ProcessEnv = process.env): string => {
  const homeDir = env.HOME?.trim() || env.USERPROFILE?.trim() || os.homedir();
  return path.join(homeDir, '.config', 'opencode', 'pool-quota.json');
};

export const serviceDataConfigPath = (env: NodeJS.ProcessEnv = process.env): string | null => {
  const dir = env.OPENCHAMBER_SERVICE_DATA_DIR?.trim();
  return dir ? path.join(dir, 'config.json') : null;
};

type RawBoardEntry = Partial<{
  id: unknown;
  name: unknown;
  url: unknown;
  passcode: unknown;
  showAis: unknown;
  enabled: unknown;
}>;

type RawConfigFile = Partial<{
  url: unknown;
  passcode: unknown;
  showAis: unknown;
  compactQuota: unknown;
  activeBoardId: unknown;
  statusBoardFilter: unknown;
  boards: unknown;
}>;

const readJsonFileSafe = (filePath: string): { data: RawConfigFile; mtimeMs: number } | null => {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return null;
    const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return { data: parsed as RawConfigFile, mtimeMs: stat.mtimeMs };
  } catch {
    return null;
  }
};

const parseBool = (value: unknown): boolean | undefined => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === '1' || lower === 'true' || lower === 'yes' || lower === 'on') return true;
    if (lower === '0' || lower === 'false' || lower === 'no' || lower === 'off') return false;
  }
  return undefined;
};

const normalizeRawBoards = (rawBoards: unknown): PoolBoardConfig[] | null => {
  if (!Array.isArray(rawBoards)) return null;
  const seenIds = new Set<string>();
  const out: PoolBoardConfig[] = [];
  for (const item of rawBoards) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as RawBoardEntry;
    if (typeof rec.url !== 'string' || !rec.url.trim()) continue;
    let url: string;
    try {
      url = normalizeBoardUrl(rec.url);
    } catch {
      continue;
    }
    const rawName = typeof rec.name === 'string' && rec.name.trim()
      ? rec.name.trim().slice(0, 32)
      : deriveBoardNameFromUrl(url);
    const rawId = typeof rec.id === 'string' && rec.id.trim()
      ? slugifyBoardId(rec.id, seenIds)
      : slugifyBoardId(rawName, seenIds);
    seenIds.add(rawId);
    const passcode = typeof rec.passcode === 'string' ? rec.passcode : '';
    const showAis = parseBool(rec.showAis) ?? true;
    const enabled = parseBool(rec.enabled) ?? true;
    out.push({ id: rawId, name: rawName, url, passcode, showAis, enabled });
  }
  return out.length > 0 ? out : null;
};

export const resolveBoards = (cfg: PoolQuotaConfig): PoolBoardConfig[] => {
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
      enabled: true,
    },
  ];
};

export const getActiveBoard = (cfg: PoolQuotaConfig, requestedBoardId?: string | null): PoolBoardConfig => {
  const boards = resolveBoards(cfg);
  const reqId = requestedBoardId?.trim();
  if (reqId) {
    const byId = boards.find((b) => b.id === reqId || b.name.toLowerCase() === reqId.toLowerCase());
    if (byId) return byId;
  }
  const activeId = cfg.activeBoardId?.trim();
  if (activeId) {
    const active = boards.find((b) => b.id === activeId);
    if (active) return active;
  }
  return boards[0]!;
};

export const getEnabledBoards = (cfg: PoolQuotaConfig): PoolBoardConfig[] => {
  const boards = resolveBoards(cfg);
  const enabled = boards.filter((b) => b.enabled);
  return enabled.length > 0 ? enabled : [getActiveBoard(cfg)];
};

export const boardToConfig = (board: PoolBoardConfig, compactQuota: boolean): PoolQuotaConfig => ({
  url: board.url,
  passcode: board.passcode,
  showAis: board.showAis,
  compactQuota,
  activeBoardId: board.id,
  boards: [board],
});

const syncLegacyFields = (
  boards: PoolBoardConfig[],
  activeBoardId: string,
  compactQuota: boolean,
  statusBoardFilter?: string,
): PoolQuotaConfig => {
  const active = boards.find((b) => b.id === activeBoardId) ?? boards[0]!;
  const normalizedFilter = statusBoardFilter && (statusBoardFilter === 'all' || boards.some((b) => b.id === statusBoardFilter))
    ? statusBoardFilter
    : 'all';
  return {
    url: active.url,
    passcode: active.passcode,
    showAis: active.showAis,
    compactQuota,
    activeBoardId: active.id,
    statusBoardFilter: normalizedFilter,
    boards,
  };
};

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): PoolQuotaConfig => {
  const sharedPath = sharedConfigPath(env);
  const dataPath = serviceDataConfigPath(env);

  const shared = readJsonFileSafe(sharedPath);
  const service = dataPath && dataPath !== sharedPath ? readJsonFileSafe(dataPath) : null;

  // Pick the newer file as primary so edits from either OpenChamber or OpenCode TUI win immediately.
  const ordered: RawConfigFile[] = [];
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
  let boards: PoolBoardConfig[] | null = null;
  let activeBoardId = DEFAULT_BOARD_ID;
  let statusBoardFilter = 'all';

  for (const item of ordered) {
    if (typeof item.url === 'string' && item.url.trim()) {
      try {
        url = normalizeBoardUrl(item.url);
      } catch {
        // Keep previous valid URL
      }
    }
    if (typeof item.passcode === 'string') {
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
    if (typeof item.activeBoardId === 'string' && item.activeBoardId.trim()) {
      activeBoardId = item.activeBoardId.trim();
    }
    if (typeof item.statusBoardFilter === 'string' && item.statusBoardFilter.trim()) {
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
        enabled: true,
      },
    ];
    activeBoardId = DEFAULT_BOARD_ID;
  }

  // Optional environment overrides apply to the active board
  const activeIdx = Math.max(0, boards.findIndex((b) => b.id === activeBoardId));
  const active = { ...boards[activeIdx]! };
  if (typeof env.POOL_QUOTA_URL === 'string' && env.POOL_QUOTA_URL.trim()) {
    try {
      active.url = normalizeBoardUrl(env.POOL_QUOTA_URL);
    } catch {
      // Ignore malformed env URL
    }
  }
  if (typeof env.POOL_QUOTA_PASSCODE === 'string' && env.POOL_QUOTA_PASSCODE.length > 0) {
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
  boards = boards.map((b, idx) => (idx === activeIdx ? active : b));

  return syncLegacyFields(boards, active.id, compactQuota, statusBoardFilter);
};

const writeFileSecure = (filePath: string, content: string): void => {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, content, { encoding: 'utf8', mode: 0o600 });
  try {
    fs.chmodSync(tmpPath, 0o600);
  } catch {
    // Windows chmod is best-effort
  }
  fs.renameSync(tmpPath, filePath);
};

const persistFullConfig = (
  next: PoolQuotaConfig,
  env: NodeJS.ProcessEnv = process.env,
): PoolQuotaConfig => {
  const payload = `${JSON.stringify(next, null, 2)}\n`;
  const targets = new Set<string>([sharedConfigPath(env)]);
  const dataPath = serviceDataConfigPath(env);
  if (dataPath) targets.add(dataPath);

  let wroteAny = false;
  let lastError: unknown = null;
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

export const saveConfig = (
  patch: Partial<{
    boardId: string;
    name: string;
    url: string;
    passcode: string;
    showAis: boolean;
    compactQuota: boolean;
    clearPasscode: boolean;
    activeBoardId: string;
    statusBoardFilter: string;
    enabled: boolean;
  }>,
  env: NodeJS.ProcessEnv = process.env,
): PoolQuotaConfig => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const targetId = patch.boardId?.trim() || patch.activeBoardId?.trim() || getActiveBoard(current).id;
  const idx = Math.max(0, boards.findIndex((b) => b.id === targetId));
  const target = { ...boards[idx]! };

  if (patch.name !== undefined && patch.name.trim()) {
    target.name = patch.name.trim().slice(0, 32);
  }
  if (patch.url !== undefined) {
    target.url = normalizeBoardUrl(patch.url);
  }
  if (patch.clearPasscode === true) {
    target.passcode = '';
  } else if (typeof patch.passcode === 'string' && patch.passcode.length > 0) {
    target.passcode = patch.passcode;
  }
  if (typeof patch.showAis === 'boolean') {
    target.showAis = patch.showAis;
  }
  if (typeof patch.enabled === 'boolean') {
    target.enabled = patch.enabled;
  }

  boards[idx] = target;
  const nextActiveId = patch.activeBoardId?.trim() && boards.some((b) => b.id === patch.activeBoardId?.trim())
    ? patch.activeBoardId.trim()
    : getActiveBoard(current).id;
  const nextCompact = typeof patch.compactQuota === 'boolean' ? patch.compactQuota : current.compactQuota;
  const nextFilter = typeof patch.statusBoardFilter === 'string' && patch.statusBoardFilter.trim()
    ? patch.statusBoardFilter.trim()
    : current.statusBoardFilter;

  return persistFullConfig(syncLegacyFields(boards, nextActiveId, nextCompact, nextFilter), env);
};

export const upsertBoard = (
  input: {
    id?: string;
    name?: string;
    url: string;
    passcode?: string;
    clearPasscode?: boolean;
    showAis?: boolean;
    enabled?: boolean;
    setActive?: boolean;
  },
  env: NodeJS.ProcessEnv = process.env,
): { config: PoolQuotaConfig; board: PoolBoardConfig } => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const normalizedUrl = normalizeBoardUrl(input.url);
  const existingIdx = input.id?.trim() ? boards.findIndex((b) => b.id === input.id!.trim()) : -1;

  let savedBoard: PoolBoardConfig;
  if (existingIdx >= 0) {
    const prev = boards[existingIdx]!;
    let nextPasscode = prev.passcode;
    if (input.clearPasscode === true) {
      nextPasscode = '';
    } else if (typeof input.passcode === 'string' && input.passcode.length > 0) {
      nextPasscode = input.passcode;
    }
    savedBoard = {
      id: prev.id,
      name: input.name?.trim() ? input.name.trim().slice(0, 32) : prev.name,
      url: normalizedUrl,
      passcode: nextPasscode,
      showAis: typeof input.showAis === 'boolean' ? input.showAis : prev.showAis,
      enabled: typeof input.enabled === 'boolean' ? input.enabled : prev.enabled,
    };
    boards[existingIdx] = savedBoard;
  } else {
    const name = input.name?.trim()
      ? input.name.trim().slice(0, 32)
      : deriveBoardNameFromUrl(normalizedUrl);
    const seenIds = new Set(boards.map((b) => b.id));
    const id = slugifyBoardId(input.id?.trim() || name, seenIds);
    savedBoard = {
      id,
      name,
      url: normalizedUrl,
      passcode: input.clearPasscode === true ? '' : (typeof input.passcode === 'string' ? input.passcode : ''),
      showAis: typeof input.showAis === 'boolean' ? input.showAis : true,
      enabled: typeof input.enabled === 'boolean' ? input.enabled : true,
    };
    boards.push(savedBoard);
  }

  const nextActiveId = input.setActive !== false ? savedBoard.id : getActiveBoard(current).id;
  const next = persistFullConfig(syncLegacyFields(boards, nextActiveId, current.compactQuota, current.statusBoardFilter), env);
  return { config: next, board: savedBoard };
};

export const deleteBoard = (
  boardId: string,
  env: NodeJS.ProcessEnv = process.env,
): PoolQuotaConfig => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  if (boards.length <= 1) {
    throw new Error('至少需要保留一个看板配置');
  }
  const filtered = boards.filter((b) => b.id !== boardId.trim());
  if (filtered.length === boards.length) {
    throw new Error(`未找到看板：${boardId}`);
  }
  // Ensure at least one board stays enabled
  if (!filtered.some((b) => b.enabled)) {
    filtered[0] = { ...filtered[0]!, enabled: true };
  }
  const nextActiveId = filtered.some((b) => b.id === current.activeBoardId)
    ? (current.activeBoardId ?? filtered[0]!.id)
    : filtered[0]!.id;
  return persistFullConfig(syncLegacyFields(filtered, nextActiveId, current.compactQuota, current.statusBoardFilter), env);
};

export const setActiveBoard = (
  boardId: string,
  env: NodeJS.ProcessEnv = process.env,
): PoolQuotaConfig => {
  const current = loadConfig(env);
  const boards = resolveBoards(current).map((b) => ({ ...b }));
  const found = boards.find((b) => b.id === boardId.trim());
  if (!found) {
    throw new Error(`未找到看板：${boardId}`);
  }
  return persistFullConfig(syncLegacyFields(boards, found.id, current.compactQuota, current.statusBoardFilter), env);
};

export const toPublicBoard = (b: PoolBoardConfig): PublicPoolBoardConfig => ({
  id: b.id,
  name: b.name,
  url: b.url,
  hasPasscode: b.passcode.length > 0,
  showAis: b.showAis,
  enabled: b.enabled,
});

export const toPublicConfig = (
  cfg: PoolQuotaConfig,
  selectedBoardId?: string | null,
): PublicPoolQuotaConfig => {
  const boards = resolveBoards(cfg);
  const active = getActiveBoard(cfg, selectedBoardId);
  return {
    url: active.url,
    hasPasscode: active.passcode.length > 0,
    showAis: active.showAis,
    compactQuota: cfg.compactQuota,
    activeBoardId: active.id,
    boards: boards.map(toPublicBoard),
  };
};
