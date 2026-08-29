"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

/* ------------------------------------------------------------------ */
/* React Query hooks — wraps api client with proper signal passing     */
/* ------------------------------------------------------------------ */

export const STALE_TIME = 15_000;

export const queryKeys = {
  coins: ["coins"] as const,
  overlay: (coin: string, hours: number) => ["overlay", coin, hours] as const,
  analysisLatest: ["analysis", "latest"] as const,
  analysisHistory: (coin?: string) => ["analysis", "history", coin ?? "all"] as const,
  analysisReport: (coin: string) => ["analysis", "report", coin] as const,
  systemHealth: (limit: number) => ["system", "health", limit] as const,
  systemMetrics: (limit: number) => ["system", "metrics", limit] as const,
  systemAlerts: (limit: number) => ["system", "alerts", limit] as const,
  systemDataQuality: ["system", "data-quality"] as const,
};

export function useCoins() {
  return useQuery({
    queryKey: queryKeys.coins,
    queryFn: ({ signal }) => api.coins(signal),
    staleTime: 5 * 60_000,
  });
}

export function useOverlay(coin: string, hours = 168) {
  return useQuery({
    queryKey: queryKeys.overlay(coin, hours),
    queryFn: ({ signal }) => api.overlay(coin, hours, signal),
    retry: 1,
  });
}

export function useAnalysisLatest() {
  return useQuery({
    queryKey: queryKeys.analysisLatest,
    queryFn: ({ signal }) => api.analysisLatest(signal),
  });
}

export function useAnalysisHistory(coin?: string, limit = 40) {
  return useQuery({
    queryKey: [...queryKeys.analysisHistory(coin), limit],
    queryFn: ({ signal }) => api.analysisHistory(coin, limit, signal),
  });
}

export function useAnalysisForCoin(coin: string) {
  return useQuery({
    queryKey: ["analysis", "for-coin", coin] as const,
    queryFn: ({ signal }) => api.analysisHistory(coin, 20, signal),
    retry: 1,
  });
}

export function useAnalysisReport(coin: string) {
  return useQuery({
    queryKey: queryKeys.analysisReport(coin),
    queryFn: ({ signal }) => api.analysisReport(coin, signal),
    retry: 1,
  });
}

export function useSystemHealth(limit = 200) {
  return useQuery({
    queryKey: queryKeys.systemHealth(limit),
    queryFn: ({ signal }) => api.systemHealth(limit, signal),
  });
}

export function useSystemMetrics(limit = 50) {
  return useQuery({
    queryKey: queryKeys.systemMetrics(limit),
    queryFn: ({ signal }) => api.systemMetrics(limit, signal),
  });
}

export function useSystemAlerts(limit = 50) {
  return useQuery({
    queryKey: queryKeys.systemAlerts(limit),
    queryFn: ({ signal }) => api.systemAlerts(limit, signal),
  });
}

export function useSystemDataQuality() {
  return useQuery({
    queryKey: queryKeys.systemDataQuality,
    queryFn: ({ signal }) => api.systemDataQuality(signal),
  });
}

export function useRefresh() {
  const qc = useQueryClient();
  return async () => {
    await qc.invalidateQueries();
  };
}
