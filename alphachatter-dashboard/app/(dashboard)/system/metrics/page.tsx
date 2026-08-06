"use client";

import dynamic from "next/dynamic";
import { useMemo } from "react";
import { TrendingUp, Layers, Gauge } from "lucide-react";
import { ChartCard } from "@/components/chart-card";
import { StatCard } from "@/components/stat-card";
import { EmptyState, ErrorCard } from "@/components/empty-state";
import { ChartSkeleton } from "@/components/loading-skeleton";
import { useSystemMetrics } from "@/lib/hooks";
import { formatNumber } from "@/lib/utils";

const GrowthChart = dynamic(
  () => import("@/components/growth-chart").then((m) => m.GrowthChart),
  { ssr: false, loading: () => <EmptyState title="Loading chart…" /> },
);

const series = [
  { key: "raw_posts", label: "Raw Posts Growth", color: "#3B82F6" },
  { key: "sentiment_scores", label: "Sentiment Growth", color: "#22C55E" },
  { key: "hourly_sentiment", label: "Hourly Sentiment", color: "#F59E0B" },
  { key: "analysis_results", label: "Analysis Results", color: "#A78BFA" },
];

export default function PipelineMetricsPage() {
  const { data, isLoading, isError, error, refetch } = useSystemMetrics(50);

  const rows = useMemo(() => {
    const reversed = [...(data?.metrics ?? [])].reverse();
    return reversed.map((m) => ({
      ...m,
      xs: new Date(m.recorded_at).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    }));
  }, [data]);

  const latest = data?.latest;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pipeline Metrics</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Table-growth snapshots recorded by the health check on every run.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="Rows Added"
          value={latest ? formatNumber(latest.rows_added) : "—"}
          icon={TrendingUp}
          accent="positive"
          loading={isLoading}
          subtitle="since last snapshot"
        />
        <StatCard
          title="Raw Posts"
          value={latest ? formatNumber(latest.raw_posts) : "—"}
          icon={Layers}
          accent="primary"
          loading={isLoading}
          subtitle={
            data?.delta_vs_previous
              ? `Δ ${data.delta_vs_previous.raw_posts ?? 0}`
              : "no previous snapshot"
          }
        />
        <StatCard
          title="Sentiment Scores"
          value={latest ? formatNumber(latest.sentiment_scores) : "—"}
          icon={Layers}
          accent="positive"
          loading={isLoading}
          subtitle={
            data?.delta_vs_previous
              ? `Δ ${data.delta_vs_previous.sentiment_scores ?? 0}`
              : "no previous snapshot"
          }
        />
        <StatCard
          title="Health Run Time"
          value={latest ? `${(latest.runtime_ms / 1000).toFixed(1)}s` : "—"}
          icon={Gauge}
          accent="warning"
          loading={isLoading}
          subtitle="last health check"
        />
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <ChartSkeleton />
          <ChartSkeleton />
        </div>
      ) : isError ? (
        <ErrorCard message={String(error)} onRetry={() => refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No metric snapshots yet"
          description="Snapshots are written once per health check run."
        />
      ) : (
        <>
          {series.map((s) => (
            <ChartCard key={s.key} title={s.label} subtitle="recorded at each health check">
              <div className="h-[220px]">
                <GrowthChart
                  rows={rows}
                  keyName={s.key}
                  color={s.color}
                />
              </div>
            </ChartCard>
          ))}
        </>
      )}
    </div>
  );
}