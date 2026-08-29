"use client";

import * as React from "react";
import {
  ChevronDown,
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
import {
  analysisToCsv,
  cn,
  downloadFile,
  formatNumber,
  formatPValue,
  formatDateTime,
} from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";
import { CoinBadge, ToneChip, VerdictBadge } from "./primitives";

/* ------------------------------------------------------------------ */
/* ReportCard — one analysis result with metric tiles + export         */
/* ------------------------------------------------------------------ */

function strengthTone(s: string): "positive" | "warning" | "negative" | "neutral" {
  const v = s.toLowerCase();
  if (v === "strong") return "positive";
  if (v === "moderate") return "warning";
  if (v === "weak") return "negative";
  return "neutral";
}

function confidenceTone(c: string): "positive" | "warning" | "negative" | "neutral" {
  const v = c.toLowerCase();
  if (v === "high") return "positive";
  if (v === "medium") return "warning";
  if (v === "low") return "negative";
  return "neutral";
}

export function ReportCard({
  result,
  defaultOpen = false,
  className,
}: {
  result: AnalysisResult;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const replicated = result.signal_strength === "strong";

  const tiles = [
    { label: "Correlation", value: formatNumber(result.correlation, 3) },
    { label: "Optimal lag", value: `${result.best_lag}h` },
    { label: "Granger p", value: formatPValue(result.granger_pvalue), highlight: (result.granger_pvalue ?? 0) < 0.05 },
    { label: "Walk-forward", value: formatNumber(result.walk_forward_score, 3) },
  ];

  const doExport = (fmt: "json" | "csv" | "md") => {
    const base = `alphachatter-${result.coin.toLowerCase()}-analysis`;
    if (fmt === "json") {
      downloadFile(`${base}.json`, JSON.stringify(result, null, 2), "application/json");
    } else if (fmt === "csv") {
      downloadFile(`${base}.csv`, analysisToCsv([result]), "text/csv");
    } else {
      const md = [
        `# AlphaChatter Analysis — ${result.coin}`,
        ``,
        `- Generated: ${result.generated_at}`,
        `- Hypothesis: ${replicated ? "SIGNAL_REPLICATED" : "NULL_PRESERVED"}`,
        `- Pearson r: ${result.correlation}`,
        `- Optimal lag: ${result.best_lag}h`,
        `- Granger p: ${result.granger_pvalue}`,
        `- Walk-forward r: ${result.walk_forward_score}`,
        `- Signal strength: ${result.signal_strength}`,
        `- Confidence: ${result.confidence}`,
        ``,
        `## Summary`,
        ``,
        result.summary,
      ].join("\n");
      downloadFile(`${base}.md`, md, "text/markdown");
    }
  };

  return (
    <div className={cn("glass-panel glass-panel-hover overflow-hidden", className)}>
      <div className="flex flex-wrap items-center gap-2.5 p-4 sm:px-5">
        <CoinBadge symbol={result.coin} />
        <VerdictBadge replicated={replicated} />
        <ToneChip tone={strengthTone(result.signal_strength)}>{result.signal_strength}</ToneChip>
        <ToneChip tone={confidenceTone(result.confidence)}>{result.confidence} conf</ToneChip>
        <span className="numeric ml-auto hidden text-[11px] text-muted-foreground sm:block">
          {formatDateTime(result.generated_at)} · n={result.sample_size.toLocaleString("en-US")}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-transparent px-2.5 text-xs font-medium transition-colors hover:bg-accent"
              aria-label={`Export ${result.coin} report`}
            >
              <Download className="size-3.5" />
              Export
              <ChevronDown className="size-3 opacity-60" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuItem onClick={() => doExport("json")} className="gap-2 text-xs">
              <FileJson className="size-3.5" /> JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => doExport("csv")} className="gap-2 text-xs">
              <FileSpreadsheet className="size-3.5" /> CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => doExport("md")} className="gap-2 text-xs">
              <FileText className="size-3.5" /> Markdown
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="grid grid-cols-2 gap-px border-y border-border bg-border sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="relative bg-card px-4 py-3">
            {t.highlight ? (
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-positive/70 to-transparent"
              />
            ) : null}
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{t.label}</p>
            <p
              className={cn(
                "numeric mt-0.5 text-lg font-semibold tracking-tight",
                t.highlight && "text-positive [text-shadow:0_0_16px_oklch(0.845_0.155_172/0.35)]"
              )}
            >
              {t.value}
            </p>
          </div>
        ))}
      </div>

      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent/50 sm:px-5"
      >
        <span>Research summary</span>
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div className="px-4 pb-4 sm:px-5">
          <pre className="scrollbar-thin max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border/70 bg-muted/40 p-3.5 font-mono text-[12px] leading-relaxed text-foreground/90">
            {result.summary}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
