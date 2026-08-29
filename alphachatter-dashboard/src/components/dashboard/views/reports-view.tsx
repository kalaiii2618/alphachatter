"use client";

import * as React from "react";
import { Eye } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAnalysisLatest } from "@/lib/hooks";
import { downloadFile, formatPValue, formatNumber, formatRelativeTime } from "@/lib/utils";
import { CoinBadge, EmptyState, ErrorCard, PageHeader, VerdictBadge } from "../primitives";

function PreviewDialog({ json, coin }: { json: string; coin: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Eye className="size-3.5" /> Preview
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">{coin} — full analysis payload</DialogTitle>
          <DialogDescription>Raw JSON as served by the analysis API.</DialogDescription>
        </DialogHeader>
        <pre className="max-h-[55vh] overflow-auto rounded-xl bg-zinc-950 p-4 font-mono text-[11.5px] leading-relaxed text-zinc-200 scrollbar-thin">
          {json}
        </pre>
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => downloadFile(`alphachatter-${coin.toLowerCase()}.json`, json, "application/json")}
          >
            Download JSON
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ReportsView() {
  const latest = useAnalysisLatest();
  const results = latest.data?.results ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Export center"
        title="Reports"
        description="Publication-ready statistical reports per asset — preview the raw payload or export as JSON, CSV or Markdown."
      />

      {latest.isError ? (
        <ErrorCard message="Failed to load reports." onRetry={() => latest.refetch()} />
      ) : latest.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="glass-panel h-56 animate-pulse" />
          ))}
        </div>
      ) : results.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {results.map((r) => (
            <div key={r.coin} className="glass-panel glass-panel-hover flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <CoinBadge symbol={r.coin} />
                  <div className="leading-tight">
                    <p className="text-sm font-semibold">{r.coin}</p>
                    <p className="numeric text-[10px] text-muted-foreground">
                      {formatRelativeTime(r.generated_at)}
                    </p>
                  </div>
                </div>
                <VerdictBadge replicated={r.signal_strength === "strong"} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-muted/50 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Pearson r</p>
                  <p className="numeric mt-0.5 text-sm font-semibold">{formatNumber(r.correlation, 3)}</p>
                </div>
                <div className="rounded-lg bg-muted/50 px-3 py-2">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Granger p</p>
                  <p
                    className={`numeric mt-0.5 text-sm font-semibold ${
                      (r.granger_pvalue ?? 0) < 0.05 ? "text-positive" : ""
                    }`}
                  >
                    {formatPValue(r.granger_pvalue)}
                  </p>
                </div>
              </div>

              <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">{r.summary}</p>

              <div className="mt-auto flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    downloadFile(
                      `alphachatter-${r.coin.toLowerCase()}.csv`,
                      [
                        "coin,generated_at,sample_size,correlation,best_lag,granger_pvalue,walk_forward_score,signal_strength,confidence",
                        `${r.coin},${r.generated_at},${r.sample_size},${r.correlation},${r.best_lag},${r.granger_pvalue},${r.walk_forward_score},${r.signal_strength},${r.confidence}`,
                      ].join("\n"),
                      "text/csv"
                    )
                  }
                >
                  CSV
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() =>
                    downloadFile(
                      `alphachatter-${r.coin.toLowerCase()}.md`,
                      `# ${r.coin}\n\n${r.summary}\n`,
                      "text/markdown"
                    )
                  }
                >
                  MD
                </Button>
                <div className="ml-auto">
                  <PreviewDialog json={JSON.stringify(r, null, 2)} coin={r.coin} />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No reports yet"
          description="Reports appear as soon as the first full analysis panel completes."
        />
      )}
    </div>
  );
}
