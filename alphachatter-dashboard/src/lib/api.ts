/* ------------------------------------------------------------------ */
/* API client — points at the real FastAPI backend.                    */
/* Passes responses through directly (no transform layer).             */
/* ------------------------------------------------------------------ */

import type {
  AnalysisListResponse,
  AnalysisReportResponse,
  CoinsResponse,
  DataQualityResponse,
  OverlayResponse,
  SystemAlertsResponse,
  SystemHealthResponse,
  SystemMetricsResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = (await res.json()) as { detail?: string };
      if (body.detail) detail = body.detail;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, detail);
  }
  return (await res.json()) as T;
}

export const api = {
  coins: (signal?: AbortSignal) =>
    request<CoinsResponse>("/coins", signal).then((r) => r.coins),

  overlay: (coin: string, hours = 168, signal?: AbortSignal) =>
    request<OverlayResponse>(
      `/coins/${encodeURIComponent(coin)}/overlay?hours=${hours}`,
      signal,
    ),

  analysisLatest: (signal?: AbortSignal) =>
    request<AnalysisListResponse>("/analysis/latest", signal),

  analysisHistory: (coin?: string, limit = 100, signal?: AbortSignal) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (coin) params.set("coin", coin);
    return request<AnalysisListResponse>(
      `/analysis/history?${params.toString()}`,
      signal,
    );
  },

  analysisForCoin: (coin: string, limit = 100, signal?: AbortSignal) =>
    request<AnalysisListResponse>(
      `/analysis/${encodeURIComponent(coin)}?limit=${limit}`,
      signal,
    ),

  analysisReport: (coin: string, signal?: AbortSignal) =>
    request<AnalysisReportResponse>(
      `/analysis/report/${encodeURIComponent(coin)}`,
      signal,
    ),

  systemHealth: (limit = 200, signal?: AbortSignal) =>
    request<SystemHealthResponse>(`/system/health?limit=${limit}`, signal),

  systemMetrics: (limit = 50, signal?: AbortSignal) =>
    request<SystemMetricsResponse>(`/system/metrics?limit=${limit}`, signal),

  systemAlerts: (limit = 50, signal?: AbortSignal) =>
    request<SystemAlertsResponse>(`/system/alerts?limit=${limit}`, signal),

  systemDataQuality: (signal?: AbortSignal) =>
    request<DataQualityResponse>("/system/data-quality", signal),
};
