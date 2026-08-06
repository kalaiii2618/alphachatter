"use client";

import { notFound, useParams } from "next/navigation";
import {
  ArrowDownToLine,
  FileJson,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoinSelector } from "@/components/coin-selector";
import { MetricCard } from "@/components/metric-card";
import { ReportCard } from "@/components/report-card";
import { ChartCard } from "@/components/chart-card";
import { HealthBadge } from "@/components/health-badge";
import { EmptyState, ErrorCard } from "@/components/empty-state";
import { ChartSkeleton } from "@/components/loading-skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SentimentPriceOverlay } from "@/components/sentiment-price-overlay";
import { COINS, COIN_NAMES } from "@/lib/navigation";
import { ApiError } from "@/lib/api";
import {
  useAnalysisForCoin,
  useAnalysisReport,
  useOverlay,
} from "@/lib/hooks";
import {
  analysisToCsv,
  downloadFile,
  formatNumber,
  formatPrice,
  isAnalysisReady,
} from "@/lib/utils";

export default function CoinPage() {
  const params = useParams<{ symbol: string }>();
  const coin = (params.symbol ?? "").toUpperCase();

  if (!COINS.includes(coin)) notFound();

  const overlayQ = useOverlay(coin, 168);
  const reportQ = useAnalysisReport(coin);
  const analysisQ = useAnalysisForCoin(coin);

  const result = reportQ.data?.result ?? null;
  const ready = isAnalysisReady(result);

  const latestPrice =
    overlayQ.data?.price && overlayQ.data.price.length > 0
      ? overlayQ.data.price[overlayQ.data.price.length - 1].close
      : null;

  const firstPrice =
    overlayQ.data?.price && overlayQ.data.price.length > 0
      ? overlayQ.data.price[0].close
      : null;

  const priceChange =
    latestPrice !== null && firstPrice !== null && firstPrice > 0
      ? (latestPrice - firstPrice) / firstPrice
      : null;

  const handleDownload = (format: "json" | "csv" | "md") => {
    if (!result) return;
    const stamp = (result.generated_at ?? "").slice(0, 10);
    const base = `${coin}_${stamp}`;
    if (format === "json") {
      downloadFile(`${base}.json`, JSON.stringify(result, null, 2), "application/json");
    } else if (format === "csv") {
      downloadFile(`${base}.csv`, analysisToCsv([result]), "text/csv");
    } else {
      downloadFile(`${base}.md`, result.summary, "text/markdown");
    }
  };

  const researchSummary = ready
    ? result!.summary
    : null;

  const reportError = reportQ.error;
  const isExpected404 =
    reportError instanceof ApiError && reportError.status === 404;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/15 text-sm font-bold text-primary">
            {coin}
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {COIN_NAMES[coin] ?? coin}
            </h1>
            <p className="text-xs text-muted-foreground">
              {coin} / USDT · Sentiment vs Price
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <CoinSelector value={coin} onValueChange={(c) => {
            window.location.href = `/coin/${c}`;
          }} />
          <DropdownMenu>
            <DropdownMenuTrigger>
              <Button variant="outline" size="sm" disabled={!result}>
                <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleDownload("json")}>
                <FileJson className="mr-2 h-4 w-4" /> JSON
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDownload("csv")}>
                <FileSpreadsheet className="mr-2 h-4 w-4" /> CSV
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleDownload("md")}>
                <FileText className="mr-2 h-4 w-4" /> Markdown
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <MetricCard
          label="Latest Price"
          value={latestPrice !== null ? `$${formatPrice(latestPrice)}` : "—"}
          hint={priceChange !== null ? `${priceChange >= 0 ? "▲" : "▼"} ${Math.abs(priceChange * 100).toFixed(2)}% (7d)` : "7d window"}
          tone={priceChange !== null && priceChange >= 0 ? "positive" : priceChange !== null ? "negative" : "neutral"}
        />
        <MetricCard
          label="Correlation"
          value={ready ? formatNumber(result!.correlation, 3) : "—"}
          hint={ready ? `p=${formatNumber(result!.correlation_pvalue, 4)}` : "pending data"}
          tone={
            ready && result!.correlation !== null && result!.correlation !== undefined
              ? Math.abs(result!.correlation) >= 0.7
                ? "positive"
                : "warning"
              : "neutral"
          }
        />
        <MetricCard
          label="Best Lag"
          value={ready && result!.best_lag !== null ? `${result!.best_lag}h` : "—"}
          hint={ready && result!.best_lag !== null && result!.best_lag > 0 ? "sentiment leads" : "sentiment lags"}
        />
        <MetricCard
          label="Granger Causality"
          value={ready ? formatNumber(result!.granger_pvalue, 4) : "—"}
          hint={ready ? "p-value (lower = signal)" : "pending data"}
          tone={
            ready && result!.granger_pvalue !== null
              ? result!.granger_pvalue < 0.05
                ? "positive"
                : "warning"
              : "neutral"
          }
        />
        <MetricCard
          label="Walk-Forward Score"
          value={ready ? formatNumber(result!.walk_forward_score, 3) : "—"}
          hint={ready ? "out-of-sample r" : "pending data"}
          tone={
            ready && result!.walk_forward_score !== null && result!.walk_forward_score !== undefined
              ? Math.abs(result!.walk_forward_score) >= 0.4
                ? "positive"
                : "warning"
              : "neutral"
          }
        />
      </div>

      {/* Insufficient data empty state */}
      {reportQ.isLoading ? (
        <ChartSkeleton className="h-[200px]" />
      ) : !ready ? (
        reportQ.isError && !isExpected404 ? (
          <ErrorCard
            title="Failed to load report"
            message={String(reportError)}
            onRetry={() => reportQ.refetch()}
          />
        ) : (
          <EmptyState
            title={`${coin} research model active — waiting for data`}
            description="The pipeline requires 50 aligned hourly sentiment + price samples before correlation and Granger causality analysis can run. Data is being collected by the scheduler on your backend; re-check shortly."
          >
            <div className="mt-4 w-full max-w-xs space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{
                    width: `${Math.min(100, ((result?.sample_size ?? 0) / 50) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-xs tabular-nums text-muted-foreground">
                {result?.sample_size ?? 0} of 50 required samples ·{" "}
                {Math.round(((result?.sample_size ?? 0) / 50) * 100)}%
              </p>
            </div>
          </EmptyState>
        )
      ) : null}

      <ChartCard
        title="Price & Sentiment Overlay"
        subtitle={`${coin} · price (blue) and volume-weighted mean sentiment (green), last 7 days`}
      >
        {overlayQ.isError ? (
          <ErrorCard
            title="Failed to load overlay"
            message={String(overlayQ.error)}
            onRetry={() => overlayQ.refetch()}
          />
        ) : (
          <SentimentPriceOverlay data={overlayQ.data} loading={overlayQ.isLoading} />
        )}
      </ChartCard>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Research Summary" subtitle="Programmatically generated by the pipeline">
          {ready ? (
            <pre className="max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-background/50 p-4 text-sm leading-relaxed text-foreground">
              {researchSummary}
            </pre>
          ) : (
            <EmptyState
              title="No research summary yet"
              description="A summary is generated once the analysis completes after 50 aligned samples."
            />
          )}
        </ChartCard>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Latest Report</h3>
              <p className="text-xs text-muted-foreground">
                Latest stored analysis result for {coin}
              </p>
            </div>
            <HealthBadge status={ready ? "PASS" : "WARNING"} />
          </div>
          {analysisQ.isLoading ? (
            <ChartSkeleton className="h-[220px]" />
          ) : analysisQ.isError && !isExpected404 ? (
            <ErrorCard
              title="Failed to load report history"
              message={String(analysisQ.error)}
              onRetry={() => analysisQ.refetch()}
            />
          ) : analysisQ.data && analysisQ.data.results.length > 0 ? (
            <ReportCard result={analysisQ.data.results[0]} preview={false} />
          ) : (
            <EmptyState
              title="Report not yet generated"
              description="Export options become available once the first analysis run completes."
            />
          )}
        </div>
      </div>
    </div>
  );
}