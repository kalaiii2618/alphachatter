import { api } from "@/lib/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

export const queryKeys = {
  coins: ["coins"] as const,
  overlay: (coin: string, hours: number) =>
    ["overlay", coin, hours] as const,
  analysisLatest: ["analysis", "latest"] as const,
  analysisHistory: (coin?: string) =>
    ["analysis", "history", coin ?? "all"] as const,
  analysisForCoin: (coin: string) => ["analysis", "coin", coin] as const,
  analysisReport: (coin: string) => ["analysis", "report", coin] as const,
  systemHealth: (limit: number) => ["system", "health", limit] as const,
  systemMetrics: (limit: number) => ["system", "metrics", limit] as const,
  systemAlerts: (limit: number) => ["system", "alerts", limit] as const,
  systemDataQuality: ["system", "data-quality"] as const,
};

export const STALE_TIME = 15_000;

export function useCoins() {
  return useQuery({
    queryKey: queryKeys.coins,
    queryFn: () => api.coins(),
    staleTime: 5 * 60_000,
  });
}

export function useOverlay(coin: string, hours = 168) {
  return useQuery({
    queryKey: queryKeys.overlay(coin, hours),
    queryFn: () => api.overlay(coin, hours),
    staleTime: STALE_TIME,
    retry: 1,
  });
}

export function useAnalysisLatest() {
  return useQuery({
    queryKey: queryKeys.analysisLatest,
    queryFn: () => api.analysisLatest(),
    staleTime: STALE_TIME,
  });
}

export function useAnalysisHistory(coin?: string) {
  return useQuery({
    queryKey: queryKeys.analysisHistory(coin),
    queryFn: () => api.analysisHistory(coin),
    staleTime: STALE_TIME,
  });
}

export function useAnalysisForCoin(coin: string) {
  return useQuery({
    queryKey: queryKeys.analysisForCoin(coin),
    queryFn: () => api.analysisForCoin(coin),
    staleTime: STALE_TIME,
    retry: 1,
  });
}

export function useAnalysisReport(coin: string) {
  return useQuery({
    queryKey: queryKeys.analysisReport(coin),
    queryFn: () => api.analysisReport(coin),
    staleTime: STALE_TIME,
    retry: 1,
  });
}

export function useSystemHealth(limit = 200) {
  return useQuery({
    queryKey: queryKeys.systemHealth(limit),
    queryFn: () => api.systemHealth(limit),
    staleTime: STALE_TIME,
  });
}

export function useSystemMetrics(limit = 50) {
  return useQuery({
    queryKey: queryKeys.systemMetrics(limit),
    queryFn: () => api.systemMetrics(limit),
    staleTime: STALE_TIME,
  });
}

export function useSystemAlerts(limit = 50) {
  return useQuery({
    queryKey: queryKeys.systemAlerts(limit),
    queryFn: () => api.systemAlerts(limit),
    staleTime: STALE_TIME,
  });
}

export function useSystemDataQuality() {
  return useQuery({
    queryKey: queryKeys.systemDataQuality,
    queryFn: () => api.systemDataQuality(),
    staleTime: STALE_TIME,
  });
}

export function useRefresh() {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.invalidateQueries(),
    [queryClient],
  );
}
