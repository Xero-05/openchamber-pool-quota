import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'bun:test';
import { QUOTA_PROVIDER_PATH } from '@openchamber/sdk';
import {
  deleteBoard,
  getActiveBoard,
  getEnabledBoards,
  loadConfig,
  resolveBoards,
  setActiveBoard,
  upsertBoard,
} from '../src/shared/config.ts';
import type { BoardSnapshot, PoolQuotaConfig } from '../src/shared/types.ts';
import { clearBoardCache, fetchBoardSnapshot } from '../src/service/client.ts';
import { createServiceHandler } from '../src/service/handler.ts';
import { buildMultiBoardQuotaUsageData } from '../src/service/quota-view.ts';
import { buildMultiBoardStatusView } from '../src/service/status-view.ts';

const makeSnapshot = (opts: { g5: number; gw: number; aisOnline?: boolean }): BoardSnapshot => ({
  generated_at_ms: Date.now(),
  refresh_interval_seconds: 15,
  antigravity: {
    online: true,
    status: 'online',
    cpamp_status: 'ok',
    updated_at_ms: Date.now(),
    summary: {
      active_accounts: 1,
      tier_counts: { Pro: 1 },
      total_requests: 50,
      total_tokens: 1_000_000,
      total_cost: 3.5,
      weighted_success_rate: 99,
      window_averages: [],
    },
    accounts: [
      {
        id: 'ag-1',
        code_name: 'AG-Pro #1',
        tier: 'Pro',
        status: 'available',
        status_label: '可用',
        has_history: false,
        windows: [
          {
            key: 'gemini_5h',
            label: 'Gemini 5h',
            group: 'gemini',
            duration_seconds: 18_000,
            remaining_percent: opts.g5,
            used_percent: 100 - opts.g5,
            reset_at_ms: Date.now() + 7_200_000,
            observed_at_ms: Date.now(),
            stale: false,
            has_current_usage: true,
            current_requests: 20,
            current_tokens: 500_000,
            current_cost: 2.1,
            has_forecast: false,
            forecast_tokens: 0,
            forecast_cost: 0,
          },
          {
            key: 'gemini_weekly',
            label: 'Gemini 周额度',
            group: 'gemini',
            duration_seconds: 604_800,
            remaining_percent: opts.gw,
            used_percent: 100 - opts.gw,
            reset_at_ms: Date.now() + 400_000_000,
            observed_at_ms: Date.now(),
            stale: false,
            has_current_usage: true,
            current_requests: 50,
            current_tokens: 1_000_000,
            current_cost: 3.5,
            has_forecast: false,
            forecast_tokens: 0,
            forecast_cost: 0,
          },
        ],
      },
    ],
  },
  aistudio: {
    online: opts.aisOnline ?? false,
    status: opts.aisOnline ? 'online' : 'offline',
    updated_at_ms: Date.now(),
    service_state: opts.aisOnline ? 'ready' : 'disabled',
    service_ready: Boolean(opts.aisOnline),
    active_requests: 0,
    cycle_start_ms: 0,
    next_reset_ms: Date.now() + 20_000_000,
    reset_rule_note: '',
    tier_counts: {},
    account_counts: {
      enabled: opts.aisOnline ? 2 : 0,
      ready: opts.aisOnline ? 2 : 0,
      busy: 0,
      cooldown: 0,
      auth_required: 0,
      unavailable: 0,
    },
    playground: {
      requests: 10,
      succeeded: 10,
      failed: 0,
      canceled: 0,
      rate_limited: 0,
      success_rate: 100,
      input_tokens: 1000,
      reply_tokens: 500,
      total_tokens: 1500,
      first_event_avg_ms: 400,
      first_event_p50_ms: 400,
      first_event_p95_ms: 500,
      active_cooldowns: 0,
    },
    models: opts.aisOnline
      ? [
          {
            id: 'gemini-4-neon',
            label: 'Gemini 4 Neon',
            eligible_tiers: ['Pro'],
            eligible_accounts: 2,
            available_accounts: 2,
            cooling_accounts: 0,
            exhausted_accounts: 0,
            unavailable_accounts: 0,
            limit_requests: 100,
            used_requests: 10,
            effective_remaining_requests: 90,
            limit_tokens: 100_000_000,
            used_tokens: 10_000_000,
            effective_remaining_tokens: 90_000_000,
            effective_percent: 90,
          },
        ]
      : [],
  },
});

const serversToClose: http.Server[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  clearBoardCache();
  while (serversToClose.length > 0) {
    const s = serversToClose.pop()!;
    await new Promise<void>((resolve) => s.close(() => resolve()));
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('multi-board config & views', () => {
  it('resolves legacy single-board config cleanly into boards[]', () => {
    const legacy: PoolQuotaConfig = {
      url: 'https://psb.indor.asia:8443',
      passcode: '1551',
      showAis: true,
      compactQuota: true,
    };
    const boards = resolveBoards(legacy);
    expect(boards).toHaveLength(1);
    expect(boards[0]!.url).toBe('https://psb.indor.asia:8443');
    expect(boards[0]!.name).toBe('Indor');
    expect(getActiveBoard(legacy).passcode).toBe('1551');
  });

  it('supports adding, switching, and deleting boards in a temp data dir', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pq-multi-'));
    tempDirs.push(tmp);
    const env = { ...process.env, OPENCHAMBER_SERVICE_DATA_DIR: tmp };
    fs.writeFileSync(
      path.join(tmp, 'config.json'),
      JSON.stringify({ url: 'https://psb.indor.asia:8443', passcode: '1551', showAis: true, compactQuota: true }),
      'utf8',
    );
    // Point HOME/USERPROFILE to tmp so sharedConfigPath writes inside tmp
    const isoEnv = { ...env, HOME: tmp, USERPROFILE: tmp };

    const cfg1 = loadConfig(isoEnv);
    expect(cfg1.boards?.length).toBeGreaterThanOrEqual(1);

    const added = upsertBoard({
      name: 'Xero05',
      url: 'https://gemini.xero05.com',
      passcode: 'xero-pass',
      showAis: false,
      enabled: true,
    }, isoEnv);
    expect(added.board.id).toBe('xero05');
    expect(added.config.activeBoardId).toBe('xero05');
    expect(added.config.url).toBe('https://gemini.xero05.com');
    expect(added.config.boards?.length).toBeGreaterThanOrEqual(2);

    // Updating name without passcode preserves saved passcode
    const updated = upsertBoard({
      id: 'xero05',
      name: 'Xero05 Pro',
      url: 'https://gemini.xero05.com',
    }, isoEnv);
    expect(updated.board.passcode).toBe('xero-pass');
    expect(updated.board.name).toBe('Xero05 Pro');

    const firstId = updated.config.boards![0]!.id;
    const switched = setActiveBoard(firstId, isoEnv);
    expect(switched.activeBoardId).toBe(firstId);

    const afterDel = deleteBoard('xero05', isoEnv);
    expect(afterDel.boards?.some((b) => b.id === 'xero05')).toBe(false);
    expect(getEnabledBoards(afterDel).length).toBeGreaterThanOrEqual(1);
  });

  it('aggregates multiple boards cleanly in Usage quota card and Work Status view', () => {
    const cfg: PoolQuotaConfig = {
      url: 'https://psb.indor.asia:8443',
      passcode: '1551',
      showAis: true,
      compactQuota: true,
      activeBoardId: 'indor',
      boards: [
        { id: 'indor', name: 'Indor', url: 'https://psb.indor.asia:8443', passcode: '1551', showAis: true, enabled: true },
        { id: 'xero05', name: 'Xero05', url: 'https://gemini.xero05.com', passcode: 'secret', showAis: false, enabled: true },
      ],
    };

    const entries = [
      { board: cfg.boards![0]!, result: { ok: true as const, data: makeSnapshot({ g5: 85, gw: 70, aisOnline: true }), fetchedAtMs: Date.now() } },
      { board: cfg.boards![1]!, result: { ok: true as const, data: makeSnapshot({ g5: 78, gw: 94, aisOnline: false }), fetchedAtMs: Date.now() } },
    ];

    const quota = buildMultiBoardQuotaUsageData(entries, cfg);
    expect(quota.ok).toBe(true);
    expect(quota.planLabel).toContain('2/2看板');
    expect(Object.keys(quota.usage?.windows ?? {})).toContain('Indor · Gemini 5h');
    expect(Object.keys(quota.usage?.windows ?? {})).toContain('Xero05 · Gemini 5h');
    expect(Object.keys(quota.usage?.windows ?? {})).toContain('Indor · AIS');
    expect(Object.keys(quota.usage?.windows ?? {})).not.toContain('Xero05 · AIS');
    // Only 1 board has AIS online -> keeps canonical model.id key
    expect(Object.keys(quota.usage?.models ?? {})).toContain('gemini-4-neon');

    const status = buildMultiBoardStatusView(entries, cfg.boards![0]!, null, cfg);
    expect(status.controls?.some((c) => c.id === 'select-status-board' && c.kind === 'select')).toBe(true);
    expect(status.rows.some((r) => r.kind === 'line' && r.label.includes('Xero05'))).toBe(true);
  });

  it('serves multi-board quota & panel switching via createServiceHandler against two live HTTP boards', async () => {
    const startMockBoard = (snap: BoardSnapshot, expectedPass: string): Promise<string> => new Promise((resolve) => {
      const srv = http.createServer((req, res) => {
        if (expectedPass && req.headers['x-view-passcode'] !== expectedPass) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'passcode_required' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(snap));
      });
      serversToClose.push(srv);
      srv.listen(0, '127.0.0.1', () => {
        const addr = srv.address() as { port: number };
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

    const urlA = await startMockBoard(makeSnapshot({ g5: 88, gw: 65, aisOnline: true }), 'pass-a');
    const urlB = await startMockBoard(makeSnapshot({ g5: 74, gw: 95, aisOnline: false }), 'pass-b');

    let memCfg: PoolQuotaConfig = {
      url: urlA,
      passcode: 'pass-a',
      showAis: true,
      compactQuota: true,
      activeBoardId: 'indor',
      boards: [
        { id: 'indor', name: 'Indor', url: urlA, passcode: 'pass-a', showAis: true, enabled: true },
        { id: 'xero05', name: 'Xero05', url: urlB, passcode: 'pass-b', showAis: false, enabled: true },
      ],
    };

    const handler = createServiceHandler({
      serviceToken: 'tok-test',
      loadConfigFn: () => memCfg,
      setActiveBoardFn: (id) => {
        const found = memCfg.boards!.find((b) => b.id === id)!;
        memCfg = { ...memCfg, activeBoardId: found.id, url: found.url, passcode: found.passcode, showAis: found.showAis };
        return memCfg;
      },
    });

    const svc = http.createServer(handler);
    serversToClose.push(svc);
    const svcUrl = await new Promise<string>((resolve) => {
      svc.listen(0, '127.0.0.1', () => {
        const addr = svc.address() as { port: number };
        resolve(`http://127.0.0.1:${addr.port}`);
      });
    });

    // 1. Quota endpoint aggregates BOTH boards
    const qRes = await fetch(`${svcUrl}${QUOTA_PROVIDER_PATH}`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ v: 1, requestId: 'req-1', method: 'usage.read', provider: 'ext-pool-quota', input: { credentials: {} } }),
    });
    expect(qRes.status).toBe(200);
    const qJson = (await qRes.json()) as { ok: boolean; data: { usage: { windows: Record<string, { usedPercent: number }> } } };
    expect(qJson.data.usage.windows['Indor · Gemini 5h']?.usedPercent).toBe(12);
    expect(qJson.data.usage.windows['Xero05 · Gemini 5h']?.usedPercent).toBe(26);

    // 2. Switch active board in panel to xero05
    const selRes = await fetch(`${svcUrl}/panel/boards/select`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-test', 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'xero05' }),
    });
    expect(selRes.status).toBe(200);
    const selJson = (await selRes.json()) as { config: { activeBoardId: string }; snapshot: { antigravity: { accounts: Array<{ windows: Array<{ remaining_percent: number }> }> } } };
    expect(selJson.config.activeBoardId).toBe('xero05');
    expect(selJson.snapshot.antigravity.accounts[0]!.windows[0]!.remaining_percent).toBe(74);

    // 3. Multi-board simultaneous fetch (/panel/state?boards=all) + delta ?rev= check
    const allRes = await fetch(`${svcUrl}/panel/state?boards=all`, {
      headers: { Authorization: 'Bearer tok-test' },
    });
    expect(allRes.status).toBe(200);
    const allJson = (await allRes.json()) as {
      rev: string;
      boards: Array<{ boardId: string; boardName: string; snapshot: { antigravity: { accounts: Array<{ windows: Array<{ remaining_percent: number }> }> } } }>;
    };
    expect(allJson.boards).toHaveLength(2);
    expect(allJson.boards.map((b) => b.boardId)).toEqual(['indor', 'xero05']);
    expect(allJson.boards[0]!.snapshot.antigravity.accounts[0]!.windows[0]!.remaining_percent).toBe(88);
    expect(allJson.boards[1]!.snapshot.antigravity.accounts[0]!.windows[0]!.remaining_percent).toBe(74);

    const deltaRes = await fetch(`${svcUrl}/panel/state?boards=all&rev=${encodeURIComponent(allJson.rev)}`, {
      headers: { Authorization: 'Bearer tok-test' },
    });
    expect(deltaRes.status).toBe(200);
    const deltaJson = (await deltaRes.json()) as { unchanged?: boolean };
    expect(deltaJson.unchanged).toBe(true);

    // 4. Independent per-board cache check
    const sA = await fetchBoardSnapshot(memCfg.boards![0]!);
    const sB = await fetchBoardSnapshot(memCfg.boards![1]!);
    expect(sA.ok && sB.ok).toBe(true);
  });
});
