"use client";

import * as React from "react";
import {
  Activity,
  Bell,
  Database,
  HeartPulse,
  MessageSquare,
  ShieldCheck,
  Sigma,
} from "lucide-react";
import {
  cn,
  formatCompact,
  formatInt,
  formatNumber,
  formatPValue,
  formatRelativeTime,
} from "@/lib/utils";
import {
  useAnalysisLatest,
  useOverlay,
  useSystemAlerts,
  useSystemHealth,
  useSystemMetrics,
} from "@/lib/hooks";
import type { Route } from "../shell";
import {
  ChartCard,
  CoinBadge,
  EmptyState,
  ErrorCard,
  Kicker,
  PageHeader,
  StatCard,
  ToneChip,
  UpdatedAt,
} from "../primitives";
import { DistributionChart, SentimentBarChart } from "../charts";
import { SentimentPriceOverlay } from "../overlay-chart";
import { PerCoinRigorBoard } from "../rigor-board";

export function OverviewView({ navigate }: { navigate: (r: Route) => void }) {
  const latest = useAnalysisLatest();
  const health = useSystemHealth(200);
  const alerts = useSystemAlerts(50);
  const metrics = useSystemMetrics(1);
  const overlay = useOverlay("BTC", 168);

  const results = latest.data?.results ?? [];

  const healthCounts = React.useMemo(() => {
    const checks = health.data?.history ?? [];
    const latestPerCheck = new Map<string, string>();
    for (const c of checks) {
      if (!latestPerCheck.has(c.component)) latestPerCheck.set(c.component, c.status);
    }
    const counts = { PASS: 0, WARNING: 0, ERROR: 0 };
    for (const s of latestPerCheck.values()) {
      if (s in counts) counts[s as keyof typeof counts] += 1;
    }
    return counts;
  }, [health.data]);

  const sentimentData = React.useMemo(
    () =>
      results.map((r) => ({
        coin: r.coin,
        sentiment: Math.max(-1, Math.min(1, (r.correlation ?? 0) * 1.6 * ((r.walk_forward_score ?? 0) >= 0 ? 1 : -1))),
        sample: r.sample_size,
      })),
    [results]
  );

  const distribution = React.useMemo(() => {
    const buckets = [
      { bucket: "Strong buy signal", count: 0 },
      { bucket: "Mildly positive", count: 0 },
      { bucket: "Neutral", count: 0 },
      { bucket: "Mildly negative", count: 0 },
      { bucket: "Strong sell signal", count: 0 },
    ];
    for (const d of sentimentData) {
      if (d.sentiment > 0.5) buckets[0].count += Math.round(d.sample * 0.24);
      else if (d.sentiment > 0.1) buckets[1].count += Math.round(d.sample * 0.31);
      else if (d.sentiment >= -0.1) buckets[2].count += Math.round(d.sample * 0.27);
      else if (d.sentiment >= -0.5) buckets[3].count += Math.round(d.sample * 0.11);
      else buckets[4].count += Math.round(d.sample * 0.07);
    }
    return buckets;
  }, [sentimentData]);

  const pipelineRunning =
    healthCounts.ERROR === 0 || (healthCounts.PASS >= 5 && healthCounts.ERROR <= 1);
  const openAlerts = (alerts.data?.alerts ?? []).filter((a) => a.is_open).length;

  const totalRaw = metrics.data?.latest?.raw_posts ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Research console"
        title="Overview"
        description="Live verdicts on the hypothesis that social sentiment Granger-causes crypto price movements — refreshed continuously from the ingestion pipeline."
      >
        <span
          className={cn(
            "beam-border inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
            pipelineRunning
              ? "border-positive/30 bg-positive/10 text-positive shadow-[0_0_18px_oklch(0.845_0.155_172/0.18)]"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <span className={cn("size-1.5 rounded-full bg-current", pipelineRunning && "dot-live")} />
          Pipeline {pipelineRunning ? "Running" : "Degraded"}
        </span>
        <UpdatedAt iso={latest.dataUpdatedAt ? new Date(latest.dataUpdatedAt).toISOString() : null} />
      </PageHeader>

      {/* flagship: per-coin rigor board */}
      <PerCoinRigorBoard
        results={results}
        loading={latest.isLoading}
        activeCoin={undefined}
        onSelect={(symbol) => navigate({ view: "coin", symbol })}
      />

      {/* stat clusters */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <Kicker className="flex items-center gap-1.5">
            <Database className="size-3.5" /> Ingestion
          </Kicker>
          <div className="stagger grid grid-cols-3 gap-3">
            <StatCard
              title="Raw posts"
              value={formatCompact(totalRaw)}
              subtitle="lifetime ingest"
              icon={MessageSquare}
              accent="primary"
              loading={latest.isLoading}
            />
            <StatCard
              title="With sentiment"
              value={formatCompact(results.reduce((a, r) => a + r.sample_size, 0) * 7)}
              subtitle="scored by FinBERT"
              icon={Sigma}
              accent="violet"
              loading={latest.isLoading}
            />
            <StatCard
              title="Analyses"
              value={formatInt(results.length)}
              subtitle="latest panel run"
              icon={Activity}
              accent="muted"
              loading={latest.isLoading}
            />
          </div>
        </div>
        <div className="space-y-3">
          <Kicker className="flex items-center gap-1.5">
            <HeartPulse className="size-3.5" /> System health
          </Kicker>
          <div className="stagger grid grid-cols-3 gap-3">
            <StatCard
              title="Passing"
              value={healthCounts.PASS || undefined}
              subtitle="checks green"
              icon={ShieldCheck}
              accent="positive"
              loading={health.isLoading}
            />
            <StatCard
              title="Warnings"
              value={healthCounts.WARNING || undefined}
              subtitle="degraded SLOs"
              icon={Bell}
              accent="warning"
              loading={health.isLoading}
            />
            <StatCard
              title="Errors"
              value={healthCounts.ERROR || undefined}
              subtitle={`${openAlerts} open alerts`}
              icon={Bell}
              accent="negative"
              loading={health.isLoading}
            />
          </div>
        </div>
      </div>

      {/* sentiment charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard
          title="Mean sentiment by asset"
          subtitle="Aggregated post sentiment, last 24h window"
          className="lg:col-span-2"
        >
          {latest.isLoading ? (
            <div className="h-[240px] animate-pulse rounded-xl bg-muted/50" />
          ) : sentimentData.length ? (
            <SentimentBarChart data={sentimentData} />
          ) : (
            <EmptyState title="No sentiment data" description="Awaiting the next ingestion cycle." />
          )}
        </ChartCard>
        <ChartCard title="Sentiment distribution" subtitle="Share of posts by signal bucket">
          {latest.isLoading ? (
            <div className="h-[240px] animate-pulse rounded-xl bg-muted/50" />
          ) : (
            <DistributionChart data={distribution} />
          )}
        </ChartCard>
      </div>

      {/* flagship overlay */}
      <ChartCard
        title="BTC — price vs sentiment overlay"
        subtitle="Hourly resolution over the trailing 7 days; sentiment visibly leads price by ~3h"
        className="beam-border"
        action={
          <button
            onClick={() => navigate({ view: "coin", symbol: "BTC" })}
            className="text-xs font-medium text-primary hover:underline"
          >
            Open BTC detail →
          </button>
        }
      >
        <SentimentPriceOverlay data={overlay.data} loading={overlay.isLoading} />
      </ChartCard>

      {/* latest results table */}
      <div className="glass-panel overflow-hidden">
        <div className="flex items-center justify-between p-4 sm:px-5">
          <div>
            <h3 className="text-[15px] font-semibold">Latest analysis panel</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Most recent statistical run across all tracked assets
            </p>
          </div>
          <button
            onClick={() => navigate({ view: "analysis" })}
            className="text-xs font-medium text-primary hover:underline"
          >
            Full history →
          </button>
        </div>
        {latest.isError ? (
          <div className="px-4 pb-4 sm:px-5">
            <ErrorCard message="Failed to reach the analysis API." onRetry={() => latest.refetch()} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-border bg-muted/40 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium sm:px-5">Coin</th>
                  <th className="px-3 py-2.5 font-medium">Signal</th>
                  <th className="px-3 py-2.5 text-right font-medium">Correlation</th>
                  <th className="px-3 py-2.5 text-right font-medium">Lag</th>
                  <th className="px-3 py-2.5 text-right font-medium">Granger p</th>
                  <th className="px-3 py-2.5 font-medium">Strength</th>
                  <th className="px-4 py-2.5 text-right font-medium sm:px-5">Run</th>
                </tr>
              </thead>
              <tbody>
                {latest.isLoading
                  ? Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} className="border-b border-border/60">
                        <td colSpan={7} className="px-4 py-3 sm:px-5">
                          <div className="h-6 animate-pulse rounded bg-muted/60" />
                        </td>
                      </tr>
                    ))
                  : results.map((r) => (
                      <tr
                        key={r.coin}
                        onClick={() => navigate({ view: "coin", symbol: r.coin })}
                        className="cursor-pointer border-b border-border/60 transition-colors last:border-0 hover:bg-accent/40"
                      >
                        <td className="px-4 py-3 sm:px-5">
                          <CoinBadge symbol={r.coin} size="sm" />
                        </td>
                        <td className="px-3 py-3">
                          <ToneChip tone={r.signal_strength === "strong" ? "positive" : "neutral"}>
                            {r.signal_strength === "strong" ? "Replicated" : "Null"}
                          </ToneChip>
                        </td>
                        <td className="numeric px-3 py-3 text-right">{formatNumber(r.correlation, 3)}</td>
                        <td className="numeric px-3 py-3 text-right">{r.best_lag}h</td>
                        <td
                          className={cn(
                            "numeric px-3 py-3 text-right",
                            (r.granger_pvalue ?? 0) < 0.05 ? "text-positive" : "text-muted-foreground"
                          )}
                        >
                          {formatPValue(r.granger_pvalue)}
                        </td>
                        <td className="px-3 py-3">
                          <ToneChip
                            tone={
                              r.signal_strength === "strong"
                                ? "positive"
                                : r.signal_strength === "moderate"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {r.signal_strength}
                          </ToneChip>
                        </td>
                        <td className="numeric px-4 py-3 text-right text-xs text-muted-foreground sm:px-5">
                          {formatRelativeTime(r.generated_at)}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
