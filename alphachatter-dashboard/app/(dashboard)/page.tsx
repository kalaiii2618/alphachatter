"use client";

import { useMemo } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  MessageSquare,
  Brain,
  FileBarChart,
  Activity,
  Bell,
  Cpu,
  ChevronRight,
} from "lucide-react";
import { StatCard } from "@/components/stat-card";
import { ChartCard } from "@/components/chart-card";
import { EmptyState } from "@/components/empty-state";
import { ChartSkeleton, CardSkeleton } from "@/components/loading-skeleton";
import { SentimentPriceOverlay } from "@/components/sentiment-price-overlay";
import { SentimentBarChart } from "@/components/chart-primitives";

const DistributionChart = dynamic(
  () =>
    import("@/components/chart-primitives").then((m) => m.DistributionChart),
  { ssr: false, loading: () => <ChartSkeleton className="h-full border-0" /> },
);
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  useAnalysisLatest,
  useCoins,
  useOverlay,
  useSystemAlerts,
  useSystemHealth,
  useSystemMetrics,
} from "@/lib/hooks";
import {
  formatDateTime,
  formatNumber,
  isAnalysisReady,
  formatPercent,
  formatRelativeTime,
} from "@/lib/utils";
import type { HealthStatus } from "@/lib/types";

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
  const analysisReports = metricsQ.data?.latest?.analysis_results ?? null;

  const healthComponents = useMemo(
    () => Object.values(healthQ.data?.summary ?? {}),
    [healthQ.data],
  );
  const statusCounts = useMemo(() => {
    const counts: Record<HealthStatus, number> = {
      PASS: 0,
      WARNING: 0,
      ERROR: 0,
    };
    for (const c of healthComponents) counts[c.status] += 1;
    return counts;
  }, [healthComponents]);
  const pipelineHealthy = statusCounts.ERROR === 0;

  const latestAlert = alertsQ.data?.alerts[0] ?? null;

  const sentimentData = useMemo(() => {
    const s = overlayQ.data?.sentiment ?? [];
    return s
      .filter((x) => x.mean_sentiment !== null)
      .map((x) => ({
        hour: x.hour,
        xs: formatDateTime(x.hour),
        sentiment: x.mean_sentiment,
      }));
  }, [overlayQ.data]);

  const distribution = useMemo(() => {
    const values = (overlayQ.data?.sentiment ?? [])
      .map((x) => x.mean_sentiment)
      .filter((v): v is number => v !== null);
    const positive = values.filter((v) => v > 0.1).length;
    const negative = values.filter((v) => v < -0.1).length;
    const neutral = values.length - positive - negative;
    return [
      { name: "Bullish", value: positive, color: "#22C55E" },
      { name: "Bearish", value: negative, color: "#EF4444" },
      { name: "Neutral", value: neutral, color: "#9CA3AF" },
    ];
  }, [overlayQ.data]);

  const latestAnalysis = analysisQ.data?.results ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Crypto sentiment, price correlation and research pipeline at a glance.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard
          title="Total Posts"
          value={formatNumber(totalPosts)}
          icon={MessageSquare}
          accent="primary"
          loading={metricsQ.isLoading}
          subtitle="raw social posts"
        />
        <StatCard
          title="Sentiment Scores"
          value={formatNumber(sentimentScores)}
          icon={Brain}
          accent="positive"
          loading={metricsQ.isLoading}
          subtitle="FinBERT scored"
        />
        <StatCard
          title="Analysis Reports"
          value={formatNumber(analysisReports)}
          icon={FileBarChart}
          accent="warning"
          loading={metricsQ.isLoading}
          subtitle="stored results"
        />
        <StatCard
          title="System Health"
          value={
            pipelineHealthy ? (
              <span className="text-positive">Healthy</span>
            ) : (
              <span className="text-destructive">Degraded</span>
            )
          }
          icon={Activity}
          accent={pipelineHealthy ? "positive" : "negative"}
          loading={healthQ.isLoading}
          subtitle={
            healthQ.data?.latest_run
              ? `last run ${formatRelativeTime(healthQ.data.latest_run)}`
              : "no runs yet"
          }
        />
        <StatCard
          title="Pipeline Status"
          value={`${statusCounts.PASS}/${healthComponents.length}`}
          icon={Cpu}
          accent={pipelineHealthy ? "positive" : "negative"}
          loading={healthQ.isLoading}
          subtitle="checks passing"
        />
        <StatCard
          title="Latest Alert"
          value={
            latestAlert ? (
              <span
                className={
                  latestAlert.severity === "critical"
                    ? "text-destructive"
                    : "text-warning"
                }
              >
                {latestAlert.severity}
              </span>
            ) : (
              "None"
            )
          }
          icon={Bell}
          accent={latestAlert?.severity === "critical" ? "negative" : "warning"}
          loading={alertsQ.isLoading}
          subtitle={
            latestAlert
              ? formatRelativeTime(latestAlert.created_at)
              : "no alerts stored"
          }
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <ChartCard
          title="Hourly Sentiment"
          subtitle={`${primaryCoin} · volume-weighted mean, last 7 days`}
          className="lg:col-span-2"
        >
          <div className="h-[260px]">
            {overlayQ.isLoading ? (
              <ChartSkeleton className="h-full border-0" />
            ) : overlayQ.data && overlayQ.data.sentiment.length > 0 ? (
              <SentimentBarChart
                data={sentimentData}
                formatter={(v) => formatPercent(v)}
              />
            ) : (
              <EmptyState title="No sentiment data yet" />
            )}
          </div>
        </ChartCard>

        <ChartCard title="Sentiment Distribution" subtitle="Hourly buckets by bias">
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

      <ChartCard title="Price Trend" subtitle={`${primaryCoin} · close, last 7 days`}>
        <SentimentPriceOverlay data={overlayQ.data} loading={overlayQ.isLoading} />
      </ChartCard>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">Latest Analysis</h2>
          <Button variant="ghost" size="sm" render={<Link href="/analysis" />}>
            View all <ChevronRight className="ml-1 h-3.5 w-3.5" />
          </Button>
        </div>
        <AnalysisTable rows={latestAnalysis} loading={analysisQ.isLoading} />
      </div>
    </div>
  );
}

function AnalysisTable({
  rows,
  loading,
}: {
  rows: Array<{
    coin: string;
    generated_at: string;
    sample_size: number;
    correlation: number | null;
    granger_pvalue: number | null;
    signal_strength: string;
    confidence: string;
  }>;
  loading: boolean;
}) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No analysis results yet"
        description="Analysis runs once daily after 50 aligned hourly samples per coin are collected. Keep the scheduler running."
      />
    );
  }
  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Coin</TableHead>
            <TableHead>Generated</TableHead>
            <TableHead>Samples</TableHead>
            <TableHead className="hidden sm:table-cell">Correlation</TableHead>
            <TableHead className="hidden md:table-cell">Granger p</TableHead>
            <TableHead>Signal</TableHead>
            <TableHead>Confidence</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const ready = isAnalysisReady(r);
            return (
              <TableRow key={`${r.coin}-${r.generated_at}`}>
                <TableCell className="font-medium">
                  <Link href={`/coin/${r.coin}`} className="hover:text-primary">
                    {r.coin}
                  </Link>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDateTime(r.generated_at)}
                </TableCell>
                <TableCell className="tabular-nums">{r.sample_size}</TableCell>
                <TableCell className="hidden tabular-nums sm:table-cell">
                  {ready ? formatNumber(r.correlation, 3) : "—"}
                </TableCell>
                <TableCell className="hidden tabular-nums md:table-cell">
                  {ready ? formatNumber(r.granger_pvalue, 4) : "—"}
                </TableCell>
                <TableCell>
                  <span className="capitalize">{r.signal_strength}</span>
                </TableCell>
                <TableCell className="capitalize">{r.confidence}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
