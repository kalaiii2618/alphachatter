"use client";

import * as React from "react";
import { BarChart3, Inbox, MessagesSquare, Timer } from "lucide-react";
import { formatCompact, formatInt } from "@/lib/utils";
import { useSystemMetrics } from "@/lib/hooks";
import { ChartCard, EmptyState, ErrorCard, PageHeader, StatCard } from "../primitives";
import { GrowthChart } from "../charts";

const SERIES = [
  { key: "raw_posts", title: "Raw posts over time", color: "#10b981", icon: Inbox },
  { key: "sentiment_scores", title: "Sentiment-scored posts over time", color: "#8b5cf6", icon: MessagesSquare },
  { key: "hourly_sentiment", title: "Hourly sentiment series over time", color: "#f59e0b", icon: Timer },
  { key: "analysis_results", title: "Analysis results over time", color: "#f43f5e", icon: BarChart3 },
] as const;

export function MetricsView() {
  const metrics = useSystemMetrics(45);
  const rows = metrics.data?.metrics ?? [];

  const totals = React.useMemo(() => {
    const sum = (k: keyof (typeof rows)[number]) =>
      rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
    return {
      raw: sum("raw_posts"),
      sentiment: sum("sentiment_scores"),
      analyses: sum("analysis_results"),
    };
  }, [rows]);

  const chartRows = React.useMemo(
    () => rows.map((r) => ({ ...r, date: String(r.recorded_at ?? "").slice(0, 10) })),
    [rows]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Throughput"
        title="Pipeline Metrics"
        description="Daily volume flowing through each stage: ingestion, sentiment scoring, hourly aggregation and statistical analysis."
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard title="Raw posts · 45d" value={formatCompact(totals.raw)} icon={Inbox} accent="primary" loading={metrics.isLoading} />
        <StatCard title="Scored posts · 45d" value={formatCompact(totals.sentiment)} icon={MessagesSquare} accent="violet" loading={metrics.isLoading} />
        <StatCard title="Analysis runs · 45d" value={formatInt(totals.analyses)} icon={BarChart3} accent="muted" loading={metrics.isLoading} />
        <StatCard
          title="Latest day"
          value={rows.at(-1) ? formatCompact(Number(rows.at(-1)!.raw_posts)) : undefined}
          subtitle={rows.at(-1)?.recorded_at}
          icon={Timer}
          accent="warning"
          loading={metrics.isLoading}
        />
      </div>

      {metrics.isError ? (
        <ErrorCard message="Failed to load pipeline metrics." onRetry={() => metrics.refetch()} />
      ) : metrics.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {SERIES.map((s) => (
            <div key={s.key} className="glass-panel h-[300px] animate-pulse" />
          ))}
        </div>
      ) : rows.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {SERIES.map((s) => (
            <ChartCard key={s.key} title={s.title} subtitle="Daily totals, trailing 45 days">
              <GrowthChart rows={chartRows} keyName={s.key} color={s.color} title={s.title.replace(" over time", "")} />
            </ChartCard>
          ))}
        </div>
      ) : (
        <EmptyState title="No metrics yet" description="The pipeline has not reported any daily totals." />
      )}
    </div>
  );
}
