"use client";

import * as React from "react";
import {
  ArrowLeft,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import {
  analysisToCsv,
  cn,
  downloadFile,
  formatDateTime,
  formatNumber,
  formatPValue,
  formatPrice,
} from "@/lib/utils";
import {
  useAnalysisForCoin,
  useAnalysisLatest,
  useCoins,
  useOverlay,
} from "@/lib/hooks";
import type { Route } from "../shell";
import {
  ChartCard,
  CoinBadge,
  ErrorCard,
  Kicker,
  MetricCard,
  PageHeader,
  VerdictBadge,
} from "../primitives";
import { CoinSelector } from "../coin-selector";
import { HypothesisGauge } from "../hypothesis-gauge";
import { SentimentPriceOverlay } from "../overlay-chart";
import { ReportCard } from "../report-card";

export function CoinView({
  symbol,
  navigate,
}: {
  symbol: string;
  navigate: (r: Route) => void;
}) {
  const coins = useCoins();
  const latest = useAnalysisLatest();
  const history = useAnalysisForCoin(symbol);
  const overlay = useOverlay(symbol, 168);

  const result =
    history.data?.results?.[0] ?? latest.data?.results?.find((r) => r.coin === symbol.toUpperCase());
  const price = overlay.data?.price.at(-1)?.close;
  const prevPrice = overlay.data?.price.at(-25)?.close;
  const change24h = price && prevPrice ? (price - prevPrice) / prevPrice : undefined;
  const loading = history.isLoading || latest.isLoading;

  const exportReport = (fmt: "json" | "csv" | "md") => {
    if (!result) return;
    const base = `alphachatter-${symbol.toLowerCase()}-report`;
    if (fmt === "json")
      downloadFile(`${base}.json`, JSON.stringify(result, null, 2), "application/json");
    else if (fmt === "csv") downloadFile(`${base}.csv`, analysisToCsv([result]), "text/csv");
    else
      downloadFile(
        `${base}.md`,
        `# ${symbol} — AlphaChatter Report\n\n${result.summary}\n`,
        "text/markdown"
      );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Market detail"
        title={
          <span className="flex items-center gap-3">
            <CoinBadge symbol={symbol} size="lg" />
            <span>{symbol.toUpperCase()}</span>
          </span>
        }
        description="Full statistical workup: cross-correlation, Granger causality, FDR robustness and walk-forward replication for this asset."
      >
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => navigate({ view: "overview" })}
        >
          <ArrowLeft className="size-3.5" /> Overview
        </Button>
        <CoinSelector
          coins={coins.data}
          value={symbol.toUpperCase()}
          onChange={(s) => navigate({ view: "coin", symbol: s })}
          className="w-[150px]"
        />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="gap-1.5" disabled={!result}>
              <Download className="size-3.5" /> Export
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => exportReport("json")} className="gap-2 text-xs">
              <FileJson className="size-3.5" /> JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportReport("csv")} className="gap-2 text-xs">
              <FileSpreadsheet className="size-3.5" /> CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportReport("md")} className="gap-2 text-xs">
              <FileText className="size-3.5" /> Markdown
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageHeader>

      {/* hypothesis verdict */}
      {history.isError ? (
        <ErrorCard message="Failed to load analysis for this coin." onRetry={() => history.refetch()} />
      ) : (
        <HypothesisGauge result={result} />
      )}

      {/* key metrics */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <MetricCard
          label="Current price"
          value={formatPrice(price)}
          hint={
            change24h !== undefined ? (
              <span className={cn("numeric", change24h >= 0 ? "text-positive" : "text-destructive")}>
                {change24h >= 0 ? "▲" : "▼"} {formatNumber(Math.abs(change24h) * 100, 2)}% / 24h
              </span>
            ) : undefined
          }
          loading={loading}
        />
        <MetricCard
          label="Pearson r"
          tone={result && (result.correlation ?? 0) >= 0.25 ? "positive" : "neutral"}
          value={result ? formatNumber(result.correlation, 3) : undefined}
          hint="sentiment ↔ return correlation"
          loading={loading}
        />
        <MetricCard
          label="Optimal lag"
          tone="violet"
          value={result ? `${result.best_lag}h` : undefined}
          hint="sentiment leads price by"
          loading={loading}
        />
        <MetricCard
          label="Granger p"
          tone={result && (result.granger_pvalue ?? 0) < 0.05 ? "positive" : result && (result.granger_pvalue ?? 0) < 0.1 ? "warning" : "negative"}
          value={result ? formatPValue(result.granger_pvalue) : undefined}
          hint={result && (result.granger_pvalue ?? 0) < 0.05 ? "significant at α=0.05" : "not significant"}
          loading={loading}
        />
        <MetricCard
          label="Walk-forward r"
          tone={result && (result.walk_forward_score ?? 0) >= 0.15 ? "positive" : "neutral"}
          value={result ? formatNumber(result.walk_forward_score, 3) : undefined}
          hint="out-of-sample replication"
          loading={loading}
        />
      </div>

      {/* overlay chart */}
      <ChartCard
        title={`${symbol.toUpperCase()} — price vs sentiment`}
        subtitle="Hourly overlay over the trailing 7 days"
      >
        <SentimentPriceOverlay data={overlay.data} loading={overlay.isLoading} />
      </ChartCard>

      {/* research summary */}
      {result ? (
        <div className="space-y-3">
          <Kicker className="flex items-center gap-1.5">
            <FileText className="size-3.5" /> Research summary
          </Kicker>
          <ReportCard result={result} defaultOpen />
        </div>
      ) : null}
    </div>
  );
}
