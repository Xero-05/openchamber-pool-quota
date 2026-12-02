import crypto from 'node:crypto';
import type http from 'node:http';
import {
  QUOTA_PROVIDER_PATH,
  readQuotaProviderRequest,
  type QuotaProviderResult,
} from '@openchamber/sdk';
import {
  deleteBoard,
  getActiveBoard,
  getEnabledBoards,
  loadConfig,
  normalizeBoardUrl,
  resolveBoards,
  saveConfig,
  setActiveBoard,
  toPublicConfig,
  upsertBoard,
} from '../shared/config.ts';
import type {
  PanelBoardStateEntry,
  PanelStateResponse,
  PoolBoardConfig,
  PoolQuotaConfig,
} from '../shared/types.ts';
import {
  clearBoardCache,
  fetchAntigravityHistory,
  fetchBoardSnapshot,
} from './client.ts';
import {
  computeHistoryRev,
  negotiatePanelHistory,
  negotiatePanelState,
  projectPanelHistory,
  projectPanelSnapshot,
} from './panel-projection.ts';
import { buildMultiBoardQuotaUsageData } from './quota-view.ts';
import { buildMultiBoardStatusView } from './status-view.ts';

const MAX_BODY_BYTES = 64 * 1024;

const sendJson = (res: http.ServerResponse, status: number, body: unknown): void => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
};

const readBody = (req: http.IncomingMessage): Promise<string> => new Promise((resolve, reject) => {
  let body = '';
  let bytes = 0;
  req.on('data', (chunk: Buffer | string) => {
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_BODY_BYTES) {
      reject(new Error('Request body too large'));
      req.destroy();
      return;
    }
    body += chunk.toString();
  });
  req.on('end', () => resolve(body));
  req.on('error', reject);
});

const parseJsonObject = (raw: string): Record<string, unknown> => {
  if (!raw.trim()) return {};
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JSON body must be an object');
  }
  return parsed as Record<string, unknown>;
};

export interface ServiceHandlerOptions {
  serviceToken: string;
  loadConfigFn?: () => PoolQuotaConfig;
  saveConfigFn?: typeof saveConfig;
  upsertBoardFn?: typeof upsertBoard;
  deleteBoardFn?: typeof deleteBoard;
  setActiveBoardFn?: typeof setActiveBoard;
}

export const buildMultiBoardPanelState = async (
  cfg: PoolQuotaConfig,
  options: {
    boardIds?: string[] | null;
    force?: boolean;
    fresh?: boolean;
    historyWindow?: '5h' | '7d';
    historyRange?: string;
    clientRev?: string | null;
  } = {},
): Promise<PanelStateResponse> => {
  const allBoards = resolveBoards(cfg);
  const publicConfig = toPublicConfig(cfg);
  const requestedIds = options.boardIds && options.boardIds.length > 0
    ? new Set(options.boardIds.map((id) => id.trim()).filter(Boolean))
    : null;
  const selectedBoards = requestedIds
    ? allBoards.filter((b) => requestedIds.has(b.id))
    : allBoards;
  const targets = selectedBoards.length > 0 ? selectedBoards : [getActiveBoard(cfg)];

  const entries: PanelBoardStateEntry[] = await Promise.all(
    targets.map(async (board): Promise<PanelBoardStateEntry> => {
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
          fetchedAtMs: snapRes.fetchedAtMs,
        };
      }

      const projectedSnap = projectPanelSnapshot(snapRes.data, { showAis: board.showAis });
      let projectedHist = null;
      let hrev: string | undefined;
      const firstAccountId = snapRes.data.antigravity?.accounts?.[0]?.id;
      if (firstAccountId) {
        const histRes = await fetchAntigravityHistory(board, {
          accountId: firstAccountId,
          window: options.historyWindow ?? '5h',
          range: options.historyRange ?? (options.historyWindow === '7d' ? '7d' : '24h'),
          force: options.force,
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
        ...(hrev ? { hrev } : {}),
        error: null,
        errorCode: null,
        fetchedAtMs: snapRes.fetchedAtMs,
      };
    }),
  );

  const primary = entries[0]!;
  const fetchedAtMs = Math.max(...entries.map((e) => e.fetchedAtMs), Date.now());
  const generatedAtMs = Math.max(...entries.map((e) => e.snapshot?.generated_at_ms ?? 0), 0);

  const rev = crypto.createHash('sha256').update(JSON.stringify({
    config: publicConfig,
    boards: entries.map((e) => ({
      boardId: e.boardId,
      boardName: e.boardName,
      boardUrl: e.boardUrl,
      showAis: e.showAis,
      enabled: e.enabled,
      snapshot: e.snapshot ? { ...e.snapshot, generated_at_ms: 0 } : null,
      hrev: e.hrev ?? '',
      error: e.error,
      errorCode: e.errorCode,
    })),
  })).digest('hex').slice(0, 12);

  const clientRev = options.clientRev?.trim() ?? '';
  if (clientRev && clientRev === rev && !entries.some((e) => e.error)) {
    return {
      ok: true,
      unchanged: true,
      rev,
      generatedAtMs,
      fetchedAtMs,
    };
  }

  return {
    ok: true,
    rev,
    ...(primary.hrev ? { hrev: primary.hrev } : {}),
    config: publicConfig,
    snapshot: primary.snapshot,
    history: primary.history ?? null,
    boards: entries,
    error: entries.every((e) => e.error) ? primary.error : null,
    errorCode: entries.every((e) => e.error) ? primary.errorCode : null,
    fetchedAtMs,
  };
};

export const buildPanelState = async (
  cfg: PoolQuotaConfig,
  options: {
    boardId?: string | null;
    force?: boolean;
    fresh?: boolean;
    historyWindow?: '5h' | '7d';
    historyRange?: string;
    clientRev?: string | null;
    clientHrev?: string | null;
  } = {},
): Promise<PanelStateResponse> => {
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
      fetchedAtMs: snapRes.fetchedAtMs,
    };
  }

  let history = null;
  const firstAccountId = snapRes.data.antigravity?.accounts?.[0]?.id;
  if (firstAccountId) {
    const histRes = await fetchAntigravityHistory(activeBoard, {
      accountId: firstAccountId,
      window: options.historyWindow ?? '5h',
      range: options.historyRange ?? (options.historyWindow === '7d' ? '7d' : '24h'),
      force: options.force,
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
    clientHrev: options.clientHrev,
  });
};

export const createServiceHandler = (options: ServiceHandlerOptions) => {
  const { serviceToken } = options;
  const getConfig = options.loadConfigFn ?? (() => loadConfig());
  const persistConfig = options.saveConfigFn ?? saveConfig;
  const persistUpsertBoard = options.upsertBoardFn ?? upsertBoard;
  const persistDeleteBoard = options.deleteBoardFn ?? deleteBoard;
  const persistSetActiveBoard = options.setActiveBoardFn ?? setActiveBoard;

  const handleRequest = async (req: http.IncomingMessage, res: http.ServerResponse): Promise<void> => {
    if (req.headers.authorization !== `Bearer ${serviceToken}`) {
      sendJson(res, 401, { error: 'unauthorized' });
      return;
    }

    const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;
    const method = (req.method ?? 'GET').toUpperCase();

    if (pathname === '/health' && method === 'GET') {
      sendJson(res, 200, { ok: true });
      return;
    }

    // Native OpenChamber Usage / Quota Provider wire endpoint (aggregates ALL enabled boards!)
    if (pathname === QUOTA_PROVIDER_PATH && method === 'POST') {
      const raw = await readBody(req);
      const request = readQuotaProviderRequest(raw);
      if (!request) {
        sendJson(res, 400, { error: 'invalid quota provider request' });
        return;
      }
      const cfg = getConfig();
      const boards = getEnabledBoards(cfg);
      const entries = await Promise.all(
        boards.map(async (board) => ({
          board,
          result: await fetchBoardSnapshot(board),
        })),
      );
      const result: QuotaProviderResult = {
        ok: true,
        data: buildMultiBoardQuotaUsageData(entries, cfg),
      };
      sendJson(res, 200, result);
      return;
    }

    // Native Work Status section source endpoint
    if (pathname === '/status' && method === 'GET') {
      const cfg = getConfig();
      const boards = getEnabledBoards(cfg);
      const filterId = cfg.statusBoardFilter && boards.some((b) => b.id === cfg.statusBoardFilter)
        ? cfg.statusBoardFilter
        : 'all';
      const targetBoard = filterId !== 'all'
        ? (boards.find((b) => b.id === filterId) ?? getActiveBoard(cfg))
        : getActiveBoard(cfg);
      const entries = await Promise.all(
        boards.map(async (board) => ({
          board,
          result: await fetchBoardSnapshot(board),
        })),
      );
      let activeHistory = null;
      const targetEntry = entries.find((e) => e.board.id === targetBoard.id) ?? entries[0];
      if (filterId !== 'all' && targetEntry?.result.ok) {
        const firstAccountId = targetEntry.result.data.antigravity?.accounts?.[0]?.id;
        if (firstAccountId) {
          const histRes = await fetchAntigravityHistory(targetEntry.board, {
            accountId: firstAccountId,
            window: '5h',
            range: '24h',
          });
          if (histRes.ok) activeHistory = histRes.data;
        }
      }
      sendJson(res, 200, buildMultiBoardStatusView(entries, targetEntry?.board ?? targetBoard, activeHistory, cfg));
      return;
    }

    if (pathname === '/status' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const actionId = typeof body.id === 'string' ? body.id : '';
      const value = typeof body.value === 'string' ? body.value : undefined;
      if (actionId === 'select-status-board') {
        const nextFilter = value && value.trim() ? value.trim() : 'all';
        persistConfig({ statusBoardFilter: nextFilter });
        sendJson(res, 200, { ok: true, statusBoardFilter: nextFilter });
        return;
      }
      if (actionId === 'toggle-ais') {
        const current = getConfig();
        const filterBoard = current.statusBoardFilter && current.statusBoardFilter !== 'all'
          ? getActiveBoard(current, current.statusBoardFilter)
          : getActiveBoard(current);
        const nextShowAis = value !== undefined
          ? (value === 'on' || value === 'true')
          : !filterBoard.showAis;
        persistConfig({ boardId: filterBoard.id, showAis: nextShowAis });
        clearBoardCache(filterBoard);
        sendJson(res, 200, { ok: true, showAis: nextShowAis });
        return;
      }
      if (actionId === 'cycle-board') {
        const current = getConfig();
        const boards = getEnabledBoards(current);
        if (boards.length > 1) {
          const curIdx = boards.findIndex((b) => b.id === getActiveBoard(current).id);
          const nextBoard = boards[(curIdx + 1) % boards.length]!;
          persistSetActiveBoard(nextBoard.id);
          sendJson(res, 200, { ok: true, activeBoardId: nextBoard.id });
          return;
        }
        sendJson(res, 200, { ok: true });
        return;
      }
      if (actionId === 'refresh') {
        clearBoardCache();
        const cfg = getConfig();
        const boards = getEnabledBoards(cfg);
        await Promise.all(boards.map((b) => fetchBoardSnapshot(b, { force: true, fresh: true })));
        sendJson(res, 200, { ok: true });
        return;
      }
      sendJson(res, 400, { message: `未知操作：${actionId || '(empty)'}` });
      return;
    }

    // Rail Panel endpoints
    if (pathname === '/panel/state' && method === 'GET') {
      const refresh = parsedUrl.searchParams.get('refresh') === '1' || parsedUrl.searchParams.get('force') === '1';
      const histWinParam = parsedUrl.searchParams.get('window');
      const historyWindow: '5h' | '7d' = histWinParam === '7d' ? '7d' : '5h';
      const historyRange = parsedUrl.searchParams.get('range') || (historyWindow === '7d' ? '7d' : '24h');
      const clientRev = parsedUrl.searchParams.get('rev');
      const clientHrev = parsedUrl.searchParams.get('hrev');
      const boardsParam = parsedUrl.searchParams.get('boards');
      const boardId = parsedUrl.searchParams.get('board');
      const cfg = getConfig();

      if (boardsParam !== null) {
        const boardIds = boardsParam.trim() === '' || boardsParam.trim().toLowerCase() === 'all'
          ? null
          : boardsParam.split(',').map((s) => s.trim()).filter(Boolean);
        const state = await buildMultiBoardPanelState(cfg, {
          boardIds,
          force: refresh,
          fresh: refresh,
          historyWindow,
          historyRange,
          clientRev,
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
        clientHrev,
      });
      sendJson(res, 200, state);
      return;
    }

    if (pathname === '/panel/boards/select' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      if (!id) {
        sendJson(res, 400, { error: 'missing board id' });
        return;
      }
      const nextCfg = persistSetActiveBoard(id);
      const state = await buildPanelState(nextCfg, { boardId: id, force: false, fresh: false });
      sendJson(res, 200, state);
      return;
    }

    if (pathname === '/panel/boards/delete' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      if (!id) {
        sendJson(res, 400, { error: 'missing board id' });
        return;
      }
      try {
        const nextCfg = persistDeleteBoard(id);
        clearBoardCache();
        const state = await buildPanelState(nextCfg, { force: false, fresh: false });
        sendJson(res, 200, state);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : '删除失败' });
      }
      return;
    }

    if (pathname === '/panel/boards' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const current = getConfig();
      const existingId = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : undefined;
      const existing = existingId ? resolveBoards(current).find((b) => b.id === existingId) : undefined;
      const rawUrl = typeof body.url === 'string' && body.url.trim()
        ? body.url.trim()
        : (existing?.url ?? '');
      if (!rawUrl) {
        sendJson(res, 400, { ok: false, message: '请输入看板地址 URL' });
        return;
      }
      let normalizedUrl: string;
      try {
        normalizedUrl = normalizeBoardUrl(rawUrl);
      } catch (err) {
        sendJson(res, 400, { ok: false, message: err instanceof Error ? err.message : '看板地址格式无效' });
        return;
      }
      const clearPasscode = body.clearPasscode === true;
      const candidatePasscode = clearPasscode
        ? ''
        : (typeof body.passcode === 'string' && body.passcode.length > 0
          ? body.passcode
          : (existing?.passcode ?? ''));
      const candidateShowAis = typeof body.showAis === 'boolean' ? body.showAis : (existing?.showAis ?? true);
      const candidateEnabled = typeof body.enabled === 'boolean' ? body.enabled : (existing?.enabled ?? true);
      const testFirst = body.testFirst !== false;

      let testSummary = '已保存看板配置';
      if (testFirst) {
        const snapRes = await fetchBoardSnapshot(
          { url: normalizedUrl, passcode: candidatePasscode },
          { force: true, fresh: false, timeoutMs: 8_000 },
        );
        if (!snapRes.ok) {
          sendJson(res, 200, { ok: false, code: snapRes.code, message: snapRes.message });
          return;
        }
        const agAccounts = snapRes.data.antigravity?.summary?.active_accounts ?? snapRes.data.antigravity?.accounts?.length ?? 0;
        const aisReady = snapRes.data.aistudio?.account_counts?.ready ?? 0;
        const aisEnabled = snapRes.data.aistudio?.account_counts?.enabled ?? 0;
        testSummary = aisEnabled > 0
          ? `连接成功：AG ${agAccounts} 号 · AIS ${aisReady}/${aisEnabled} 号就绪`
          : `连接成功：AG ${agAccounts} 号`;
      }

      const { config: nextCfg, board: savedBoard } = persistUpsertBoard({
        id: existingId,
        name: typeof body.name === 'string' ? body.name : undefined,
        url: normalizedUrl,
        passcode: candidatePasscode,
        clearPasscode,
        showAis: candidateShowAis,
        enabled: candidateEnabled,
        setActive: body.setActive !== false,
      });
      clearBoardCache();
      sendJson(res, 200, {
        ok: true,
        saved: true,
        boardId: savedBoard.id,
        summary: testSummary,
        config: toPublicConfig(nextCfg, savedBoard.id),
      });
      return;
    }

    if (pathname === '/panel/config' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const patch: Parameters<typeof saveConfig>[0] = {};
      if (typeof body.boardId === 'string' && body.boardId.trim()) {
        patch.boardId = body.boardId.trim();
      }
      if (typeof body.activeBoardId === 'string' && body.activeBoardId.trim()) {
        patch.activeBoardId = body.activeBoardId.trim();
      }
      if (typeof body.name === 'string' && body.name.trim()) {
        patch.name = body.name.trim();
      }
      if (typeof body.url === 'string') {
        patch.url = normalizeBoardUrl(body.url);
      }
      if (typeof body.passcode === 'string' && body.passcode.length > 0) {
        patch.passcode = body.passcode;
      }
      if (body.clearPasscode === true) {
        patch.clearPasscode = true;
      }
      if (typeof body.showAis === 'boolean') {
        patch.showAis = body.showAis;
      }
      if (typeof body.enabled === 'boolean') {
        patch.enabled = body.enabled;
      }
      if (typeof body.compactQuota === 'boolean') {
        patch.compactQuota = body.compactQuota;
      }
      const nextCfg = persistConfig(patch);
      clearBoardCache();
      const state = await buildPanelState(nextCfg, { boardId: patch.boardId ?? patch.activeBoardId, force: true, fresh: false });
      sendJson(res, 200, state);
      return;
    }

    if (pathname === '/panel/test' && method === 'POST') {
      const body = parseJsonObject(await readBody(req));
      const current = getConfig();
      const targetBoardId = typeof body.boardId === 'string' && body.boardId.trim() ? body.boardId.trim() : undefined;
      const activeBoard = getActiveBoard(current, targetBoardId);
      const testUrl = typeof body.url === 'string' && body.url.trim()
        ? normalizeBoardUrl(body.url)
        : activeBoard.url;
      const clearPasscode = body.clearPasscode === true;
      const testPasscode = clearPasscode
        ? ''
        : (typeof body.passcode === 'string' && body.passcode.length > 0 ? body.passcode : activeBoard.passcode);
      const testShowAis = typeof body.showAis === 'boolean' ? body.showAis : activeBoard.showAis;
      const testCompactQuota = typeof body.compactQuota === 'boolean' ? body.compactQuota : current.compactQuota;

      const candidate: PoolBoardConfig = {
        id: activeBoard.id,
        name: typeof body.name === 'string' && body.name.trim() ? body.name.trim() : activeBoard.name,
        url: testUrl,
        passcode: testPasscode,
        showAis: testShowAis,
        enabled: typeof body.enabled === 'boolean' ? body.enabled : activeBoard.enabled,
      };

      const snapRes = await fetchBoardSnapshot(candidate, { force: true, fresh: false, timeoutMs: 8_000 });
      if (!snapRes.ok) {
        sendJson(res, 200, {
          ok: false,
          code: snapRes.code,
          message: snapRes.message,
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
          compactQuota: testCompactQuota,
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
        config: toPublicConfig(savedCfg, candidate.id),
      });
      return;
    }

    if (pathname === '/panel/history' && method === 'GET') {
      const cfg = getConfig();
      const activeBoard = getActiveBoard(cfg, parsedUrl.searchParams.get('board'));
      const accountId = parsedUrl.searchParams.get('account') ?? '';
      if (!accountId) {
        sendJson(res, 400, { error: 'missing account parameter' });
        return;
      }
      const windowKind: '5h' | '7d' = parsedUrl.searchParams.get('window') === '7d' ? '7d' : '5h';
      const range = parsedUrl.searchParams.get('range') || (windowKind === '7d' ? '7d' : '24h');
      const clientHrev = parsedUrl.searchParams.get('hrev');
      const histRes = await fetchAntigravityHistory(activeBoard, {
        accountId,
        window: windowKind,
        range,
        force: parsedUrl.searchParams.get('refresh') === '1' || parsedUrl.searchParams.get('force') === '1',
      });
      if (!histRes.ok) {
        sendJson(res, 502, { error: histRes.message });
        return;
      }
      sendJson(res, 200, negotiatePanelHistory({ history: histRes.data, clientHrev }));
      return;
    }

    sendJson(res, 404, { error: 'not-found' });
  };

  return (req: http.IncomingMessage, res: http.ServerResponse): void => {
    handleRequest(req, res).catch((err) => {
      const message = err instanceof Error ? err.message : 'internal error';
      if (!res.headersSent) {
        sendJson(res, 500, { error: message });
      }
    });
  };
};
