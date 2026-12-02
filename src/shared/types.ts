export interface PoolBoardConfig {
  id: string;
  name: string;
  url: string;
  passcode: string;
  showAis: boolean;
  enabled: boolean;
}

export interface PublicPoolBoardConfig {
  id: string;
  name: string;
  url: string;
  hasPasscode: boolean;
  showAis: boolean;
  enabled: boolean;
}

export interface PoolQuotaConfig {
  url: string;
  passcode: string;
  showAis: boolean;
  compactQuota: boolean;
  activeBoardId?: string;
  statusBoardFilter?: string; // 'all' | boardId
  boards?: PoolBoardConfig[];
}

export interface PublicPoolQuotaConfig {
  url: string;
  hasPasscode: boolean;
  showAis: boolean;
  compactQuota: boolean;
  activeBoardId?: string;
  boards?: PublicPoolBoardConfig[];
}

export interface AntigravityWindow {
  key: string;
  label: string;
  group: string;
  duration_seconds: number;
  remaining_percent: number;
  used_percent: number;
  reset_at_ms: number;
  observed_at_ms: number;
  stale: boolean;
  has_current_usage: boolean;
  current_requests: number;
  current_tokens: number;
  current_cost: number;
  has_forecast: boolean;
  forecast_basis?: string;
  forecast_tokens: number;
  forecast_cost: number;
  post_sample_cost_usd?: number;
  post_sample_tokens?: number;
  post_sample_requests?: number;
  estimated_remaining_percent?: number | null;
}

export interface AntigravityTrendSeries {
  key: string;
  label: string;
  points: Array<{ t: number; r: number }>;
}

export interface AntigravityRecentBucket {
  time?: string;
  success: number;
  failed: number;
}

export interface AntigravityRecentBar {
  ok: boolean;
  timestamp_ms?: number;
  status_code?: number;
}

export interface AntigravityAccountHistory {
  available: boolean;
  status_note?: string;
  total_requests: number;
  success_calls: number;
  failure_calls: number;
  total_tokens: number;
  total_cost: number;
  success_rate: number | null;
  input_tokens?: number;
  cached_tokens?: number;
  cache_hit_rate?: number | null;
  cache_saved_cost?: number;
  input_tokens_24h?: number;
  cached_tokens_24h?: number;
  cache_hit_rate_24h?: number | null;
  cache_saved_cost_24h?: number;
  latest_request_at_ms?: number;
  has_recent_buckets: boolean;
  recent_window_minutes: number;
  recent_window_success: number;
  recent_window_failure: number;
  recent_window_rate: number | null;
  recent_buckets?: AntigravityRecentBucket[];
  recent_success_count: number;
  recent_failure_count: number;
  recent_success_rate: number | null;
  recent_bars?: AntigravityRecentBar[];
}

export interface AntigravityAccount {
  id: string;
  code_name: string;
  tier: string;
  status: string;
  status_label: string;
  history?: AntigravityAccountHistory;
  windows: AntigravityWindow[];
  has_history: boolean;
  trend_24h?: AntigravityTrendSeries[];
}

export interface AntigravityWindowAverage {
  key: string;
  label: string;
  avg_remaining_percent: number;
  account_count: number;
}

export interface AntigravityPool {
  online: boolean;
  status: string;
  status_message?: string;
  cpamp_status: string;
  cpamp_message?: string;
  updated_at_ms: number;
  summary: {
    active_accounts: number;
    tier_counts: Record<string, number>;
    total_requests: number;
    total_tokens: number;
    total_cost: number;
    weighted_success_rate: number | null;
    weighted_cache_hit_rate?: number | null;
    weighted_cache_hit_rate_24h?: number | null;
    total_cache_saved_cost?: number;
    window_averages: AntigravityWindowAverage[];
  };
  accounts: AntigravityAccount[];
}

export interface AIStudioChannelSummary {
  requests: number;
  succeeded: number;
  failed: number;
  canceled: number;
  rate_limited: number;
  success_rate: number | null;
  input_tokens: number;
  reply_tokens: number;
  total_tokens: number;
  first_event_avg_ms: number;
  first_event_p50_ms: number;
  first_event_p95_ms: number;
  active_cooldowns: number;
}

export interface AIStudioModelSummary {
  id: string;
  label: string;
  category?: string;
  eligible_tiers: string[];
  eligible_accounts: number;
  available_accounts: number;
  cooling_accounts: number;
  exhausted_accounts: number;
  unavailable_accounts: number;
  limit_requests: number;
  used_requests: number;
  effective_remaining_requests: number;
  limit_tokens: number;
  used_tokens: number;
  effective_remaining_tokens: number;
  effective_percent: number;
  earliest_recovery_ms?: number;
}

export interface AIStudioPool {
  online: boolean;
  status: string;
  status_message?: string;
  updated_at_ms: number;
  service_state: string;
  service_ready: boolean;
  active_requests: number;
  cycle_start_ms: number;
  next_reset_ms: number;
  reset_rule_note: string;
  tier_counts: Record<string, number>;
  account_counts: {
    enabled: number;
    ready: number;
    busy: number;
    cooldown: number;
    auth_required: number;
    unavailable: number;
  };
  playground: AIStudioChannelSummary;
  models: AIStudioModelSummary[];
}

export interface BoardSnapshot {
  generated_at_ms: number;
  refresh_interval_seconds: number;
  antigravity: AntigravityPool;
  aistudio: AIStudioPool;
}

export interface AntigravityHistorySeries {
  key: string;
  group: string;
  label: string;
  duration_seconds: number;
  remaining: number;
  reset_sec: number;
  raw_reset_sec: number;
  observed_sec: number;
  points: Array<[number, number]>;
  resets: Array<[number, number]>;
  cycle_resets?: number[];
  estimated_point?: [number, number] | null;
}

export interface AntigravityHistoryResponse {
  account_id: string;
  window: string;
  range: string;
  from_sec: number;
  to_sec: number;
  bucket_seconds: number;
  sample_step_sec: number;
  series: AntigravityHistorySeries[];
}

export interface PanelAntigravityWindow {
  key: string;
  label: string;
  group: string;
  remaining_percent: number;
  reset_at_ms: number;
  observed_at_ms: number;
  stale: boolean;
  has_current_usage: boolean;
  current_requests: number;
  current_tokens: number;
  current_cost: number;
  has_forecast: boolean;
  forecast_basis?: string;
  forecast_cost: number;
  post_sample_cost_usd?: number;
  post_sample_tokens?: number;
  post_sample_requests?: number;
  estimated_remaining_percent?: number | null;
}

export interface PanelAntigravityAccountHistory {
  available?: boolean;
  success_rate?: number | null;
  cache_hit_rate?: number | null;
  cache_hit_rate_24h?: number | null;
  cache_saved_cost?: number;
  has_recent_buckets?: boolean;
  recent_window_minutes?: number;
  recent_window_success?: number;
  recent_window_failure?: number;
  recent_window_rate?: number | null;
  recent_buckets?: AntigravityRecentBucket[];
  recent_success_rate?: number | null;
  recent_bars?: Array<{ ok: boolean }>;
}

export interface PanelAntigravityAccount {
  id: string;
  code_name: string;
  tier: string;
  status: string;
  status_label: string;
  history?: PanelAntigravityAccountHistory;
  windows: PanelAntigravityWindow[];
  has_history: boolean;
}

export interface PanelAntigravityPool {
  online: boolean;
  status: string;
  status_message?: string;
  summary: {
    active_accounts: number;
    tier_counts?: Record<string, number>;
    weighted_cache_hit_rate?: number | null;
    weighted_cache_hit_rate_24h?: number | null;
    total_cache_saved_cost?: number;
  };
  accounts: PanelAntigravityAccount[];
}

export interface PanelAIStudioModelSummary {
  id: string;
  label: string;
  eligible_accounts: number;
  available_accounts: number;
  cooling_accounts: number;
  limit_requests: number;
  used_requests: number;
  effective_remaining_requests: number;
  limit_tokens: number;
  used_tokens: number;
  effective_remaining_tokens: number;
  effective_percent: number;
}

export interface PanelAIStudioPool {
  online: boolean;
  status: string;
  status_message?: string;
  next_reset_ms?: number;
  account_counts: {
    enabled: number;
    ready: number;
  };
  playground?: {
    requests: number;
  };
  models?: PanelAIStudioModelSummary[];
}

export interface PanelBoardSnapshot {
  generated_at_ms: number;
  antigravity: PanelAntigravityPool;
  aistudio: PanelAIStudioPool;
}

export interface PanelHistorySeries {
  key: string;
  group: string;
  label: string;
  remaining: number;
  points: Array<[number, number]>;
  resets?: Array<[number, number]>;
  cycle_resets?: number[];
  estimated_point?: [number, number] | null;
}

export interface PanelAntigravityHistoryResponse {
  account_id: string;
  window: string;
  range: string;
  to_sec?: number;
  series: PanelHistorySeries[];
}

export interface PanelStateUnchangedResponse {
  ok: true;
  unchanged: true;
  rev: string;
  hrev?: string;
  generatedAtMs: number;
  fetchedAtMs: number;
}

export interface PanelBoardStateEntry {
  boardId: string;
  boardName: string;
  boardUrl: string;
  showAis: boolean;
  enabled: boolean;
  snapshot: PanelBoardSnapshot | null;
  history?: PanelAntigravityHistoryResponse | null;
  hrev?: string;
  error: string | null;
  errorCode: 'unauthorized' | 'unreachable' | 'http' | 'invalid' | null;
  fetchedAtMs: number;
}

export interface PanelStateDataResponse {
  ok?: true;
  unchanged?: false;
  rev?: string;
  hrev?: string;
  historyUnchanged?: boolean;
  config: PublicPoolQuotaConfig;
  snapshot: PanelBoardSnapshot | null;
  history?: PanelAntigravityHistoryResponse | null;
  boards?: PanelBoardStateEntry[];
  error: string | null;
  errorCode: 'unauthorized' | 'unreachable' | 'http' | 'invalid' | null;
  fetchedAtMs: number;
}

export type PanelStateResponse = PanelStateUnchangedResponse | PanelStateDataResponse;

export interface PanelHistoryUnchangedResponse {
  ok: true;
  unchanged: true;
  hrev: string;
  toSec?: number;
}

export interface PanelHistoryDataResponse extends PanelAntigravityHistoryResponse {
  ok?: true;
  unchanged?: false;
  hrev?: string;
}

export type PanelHistoryResponse = PanelHistoryUnchangedResponse | PanelHistoryDataResponse;
