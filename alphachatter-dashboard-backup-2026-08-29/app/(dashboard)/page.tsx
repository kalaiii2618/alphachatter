"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  MessageSquare, Brain, FileBarChart, Activity, Bell, Cpu, ChevronRight, Database, ShieldCheck
} from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { ChartCard } from "@/components/chart-card";
import { EmptyState } from "@/components/empty-state";
import { ChartSkeleton } from "@/components/loading-skeleton";
import { SentimentPriceOverlay } from "@/components/sentiment-price-overlay";
import { SentimentBarChart } from "@/components/chart-primitives";
import { PerCoinRigorBoard } from "@/components/per-coin-rigor-board";

const DistributionChart = dynamic(
  () => import("@/components/chart-primitives").then((m) => m.DistributionChart),
  { ssr: false, loading: () => <ChartSkeleton className="h-full border-0" /> },
);
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  useAnalysisLatest, useCoins, useOverlay, useSystemAlerts, useSystemHealth, useSystemMetrics
} from "@/lib/hooks";
import {
  formatDateTime, formatNumber, isAnalysisReady, formatPercent, formatRelativeTime
} from "@/lib/utils";
import type { HealthStatus, AnalysisResult } from "@/lib/types";

export default function OverviewPage() {
  const coinsQ = useCoins();
  const metricsQ = useSystemMetrics(5);
  const healthQ = useSystemHealth(200);
  const alertsQ = useSystemAlerts(5);
  const analysisQ = useAnalysisLatest();

  const primaryCoin = coinsQ.data?.[0] ?? "BTC";
  const overlayQ = useOverlay(primaryCoin, 168);

  const totalPosts = metricsQ.data?.latest?.raw_posts ?? null;
  const sentimentScores = metricsQ.data?.latest?.sentiment_scores ?? null;
  const analysisReports = analysisQ.data?.results?.length ?? metricsQ.data?.latest?.analysis_results ?? null;

  const healthComponents = useMemo(() => Object.values(healthQ.data?.summary ?? {}), [healthQ.data]);
  const statusCounts = useMemo(() => {
    const counts: Record<HealthStatus, number> = { PASS: 0, WARNING: 0, ERROR: 0 };
    for (const c of healthComponents) counts[c.status] += 1;
    return counts;
  }, [healthComponents]);
  const pipelineHealthy = statusCounts.ERROR === 0;

  const latestAlert = alertsQ.data?.alerts?.find((a) => a.is_open) ?? null;

  const sentimentData = useMemo(() => {
    const s = overlayQ.data?.sentiment ?? [];
    return s.filter((x) => x.mean_sentiment !== null).map((x) => ({
      hour: x.hour, xs: formatDateTime(x.hour), sentiment: x.mean_sentiment,
    }));
  }, [overlayQ.data]);

  const distribution = useMemo(() => {
    const values = (overlayQ.data?.sentiment ?? []).map((x) => x.mean_sentiment).filter((v): v is number => v !== null);
    const positive = values.filter((v) => v > 0.1).length;
    const negative = values.filter((v) => v < -0.1).length;
    const neutral = values.length - positive - negative;
    return [
      { name: "Bullish", value: positive, color: "#10b981" },
      { name: "Bearish", value: negative, color: "#f43f5e" },
      { name: "Neutral", value: neutral, color: "#64748b" },
    ];
  }, [overlayQ.data]);

  const latestAnalysis = analysisQ.data?.results ?? [];

  return (
    <div className="space-y-10 p-6 md:p-10">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight font-heading text-white">
            Scientific Research Overview
          </h1>
          <p className="mt-1 text-xs text-muted-foreground font-mono">
            Benjamini-Hochberg corrected crypto sentiment & price lead/lag causality pipeline.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-white border border-white/10 bg-white/[0.02] px-3 py-1.5 rounded-md">
          <span className="h-2 w-2 rounded-full bg-positive animate-pulse" />
          <span>Pipeline Status: Active</span>
        </div>
      </div>

      {/* Flagship Section: Interactive Hypothesis Verification Hero */}
      <section>
        <PerCoinRigorBoard results={latestAnalysis} loading={analysisQ.isLoading} />
      </section>

      {/* Regrouped Telemetry Cards */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Cluster 1: Ingestion & Sentiment Velocity */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono font-semibold text-white">
              <span className="flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-primary" />
                Data Ingestion & Sentiment Velocity
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">Real-Time Ingestion</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard title="Total Posts" value={formatNumber(totalPosts)} icon={MessageSquare} accent="primary" loading={metricsQ.isLoading} subtitle="scraped social posts" />
              <StatCard title="Sentiment Scores" value={formatNumber(sentimentScores)} icon={Brain} accent="positive" loading={metricsQ.isLoading} subtitle="FinBERT scored" />
              <StatCard title="Analysis Runs" value={formatNumber(analysisReports)} icon={FileBarChart} accent="warning" loading={metricsQ.isLoading} subtitle="stored DB results" />
            </div>
          </div>

          {/* Cluster 2: System Integrity & Telemetry Health */}
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-mono font-semibold text-white">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-positive" />
                System Integrity & Health Telemetry
              </span>
              <span className="text-[11px] text-muted-foreground font-normal">Liveness & Alerts</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard 
                title="Pipeline Health" 
                value={pipelineHealthy ? <span className="text-positive">Healthy</span> : <span className="text-destructive">Degraded</span>} 
                icon={Activity} accent={pipelineHealthy ? "positive" : "negative"} loading={healthQ.isLoading} 
                subtitle={healthQ.data?.latest_run ? `last run ${formatRelativeTime(healthQ.data.latest_run)}` : "no runs yet"} 
              />
              <StatCard title="Telemetry Checks" value={`${statusCounts.PASS}/${healthComponents.length}`} icon={Cpu} accent={pipelineHealthy ? "positive" : "negative"} loading={healthQ.isLoading} subtitle="checks passing" />
              <StatCard 
                title="System Alerts" 
                value={latestAlert ? <span className={latestAlert.severity === "critical" ? "text-destructive" : "text-warning"}>{latestAlert.severity}</span> : "None"} 
                icon={Bell} accent={latestAlert?.severity === "critical" ? "negative" : "warning"} loading={alertsQ.isLoading} 
                subtitle={latestAlert ? formatRelativeTime(latestAlert.created_at) : "no active alerts"} 
              />
            </div>
          </div>
        </div>
      </section>

      {/* Market Analytics & Sentiment Overlay */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <ChartCard title="Hourly Sentiment Series" subtitle={`${primaryCoin} · volume-weighted mean, last 7 days`} className="lg:col-span-2">
            <div className="h-[260px]">
              {overlayQ.isLoading ? (
                <ChartSkeleton className="h-full border-0" />
              ) : overlayQ.data && overlayQ.data.sentiment.length > 0 ? (
                <SentimentBarChart data={sentimentData} formatter={(v) => formatPercent(v)} />
              ) : (
                <EmptyState title="No sentiment data yet" />
              )}
            </div>
          </ChartCard>

          <ChartCard title="Sentiment Bias Distribution" subtitle="Hourly buckets by label">
            <div className="h-[260px]">
              {overlayQ.isLoading ? (
                <ChartSkeleton className="h-full border-0" />
              ) : distribution.some((d) => d.value > 0) ? (
                <DistributionChart data={distribution} />
              ) : (
                <EmptyState title="No distribution yet" />
              )}
            </div>
          </ChartCard>
        </div>

        <ChartCard title="Price & Sentiment Overlay" subtitle={`${primaryCoin} · hourly close price vs FinBERT mean`}>
          <SentimentPriceOverlay data={overlayQ.data} loading={overlayQ.isLoading} />
        </ChartCard>
      </section>

      {/* Analysis Matrix Table */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold font-heading tracking-tight text-white">Latest Analysis Runs</h2>
            <p className="text-xs text-muted-foreground font-mono">Stored result records with BH-corrected p-values.</p>
          </div>
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/analysis" />}>
            View all matrix <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
        <AnalysisTable rows={latestAnalysis} loading={analysisQ.isLoading} />
      </section>
    </div>
  );
}

function AnalysisTable({ rows, loading }: { rows: AnalysisResult[]; loading: boolean; }) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => <ChartSkeleton key={i} />)}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <EmptyState title="No analysis results yet" description="Analysis runs once daily after 50 aligned hourly samples per coin are collected. Keep the scheduler running." />
    );
  }
  return (
    <div className="glass-panel rounded-xl overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent border-b border-white/5">
            <TableHead className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Coin</TableHead>
            <TableHead className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Generated</TableHead>
            <TableHead className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Samples</TableHead>
            <TableHead className="hidden sm:table-cell font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Pearson r</TableHead>
            <TableHead className="hidden md:table-cell font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Granger p</TableHead>
            <TableHead className="font-mono text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const ready = isAnalysisReady(r);
            const isSignalFound = r.signal_strength !== "none" && r.best_lag !== null;
            return (
              <TableRow key={`${r.coin}-${r.generated_at}`} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                <TableCell className="font-mono font-bold text-white">
                  <Link href={`/coin/${r.coin}`} className="hover:text-primary transition-colors">{r.coin}</Link>
                </TableCell>
                <TableCell className="text-muted-foreground font-mono text-[11px]">{formatDateTime(r.generated_at)}</TableCell>
                <TableCell className="tabular-nums font-mono text-[11px] text-white">{r.sample_size}h</TableCell>
                <TableCell className="hidden tabular-nums font-mono text-[11px] sm:table-cell text-white">
                  {ready ? formatNumber(r.correlation, 3) : "—"}
                </TableCell>
                <TableCell className="hidden tabular-nums font-mono text-[11px] md:table-cell text-white">
                  {ready ? formatNumber(r.granger_pvalue, 4) : "—"}
                </TableCell>
                <TableCell>
                  {isSignalFound ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-positive/10 border border-positive/20 px-2 py-0.5 text-[10px] font-medium text-positive">
                      Signal Replicated
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.02] border border-white/5 px-2 py-0.5 text-[10px] font-medium text-muted-foreground font-mono">
                      Null Confirmed
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
