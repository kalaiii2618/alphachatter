"use client";

import type { AnalysisResult } from "@/lib/types";
import { formatDateTime, formatNumber } from "@/lib/utils";
import { FileJson, FileText, FileSpreadsheet, ArrowDownToLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HealthBadge } from "@/components/health-badge";
import { downloadFile, analysisToCsv, isAnalysisReady } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface ReportCardProps {
  result: AnalysisResult;
  onDownload?: (format: "json" | "csv" | "md") => void;
  preview?: boolean;
}

export function ReportCard({ result, onDownload, preview = true }: ReportCardProps) {
  const ready = isAnalysisReady(result);

  const handleDownload = (format: "json" | "csv" | "md") => {
    if (onDownload) {
      onDownload(format);
      return;
    }
    const stamp = result.generated_at.slice(0, 10);
    const base = `${result.coin}_${stamp}`;
    if (format === "json") {
      downloadFile(`${base}.json`, JSON.stringify(result, null, 2), "application/json");
    } else if (format === "csv") {
      downloadFile(`${base}.csv`, analysisToCsv([result]), "text/csv");
    } else {
      downloadFile(`${base}.md`, result.summary, "text/markdown");
    }
  };

  return (
    <div className="glass-panel rounded-xl p-6 flex flex-col h-full">
      <div className="flex flex-row items-start justify-between space-y-0 pb-4 border-b border-white/5">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-bold text-white tracking-tight">{result.coin}</span>
            <HealthBadge status={ready ? "PASS" : "WARNING"} className="text-xs" />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground font-mono">
            {formatDateTime(result.generated_at)} \u00b7 {result.sample_size} samples
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="sm" className="bg-transparent border-white/10 hover:bg-white/5 hover:text-white text-muted-foreground font-mono text-[10px]">
                <ArrowDownToLine className="mr-1.5 h-3 w-3" />
                Export
              </Button>
            }
          />
          <DropdownMenuContent align="end" className="font-mono text-xs bg-[#08090C] border-white/10">
            <DropdownMenuItem onClick={() => handleDownload("json")} className="hover:bg-white/5 focus:bg-white/5 text-muted-foreground hover:text-white">
              <FileJson className="mr-2 h-4 w-4" /> JSON
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleDownload("csv")} className="hover:bg-white/5 focus:bg-white/5 text-muted-foreground hover:text-white">
              <FileSpreadsheet className="mr-2 h-4 w-4" /> CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => handleDownload("md")} className="hover:bg-white/5 focus:bg-white/5 text-muted-foreground hover:text-white">
              <FileText className="mr-2 h-4 w-4" /> Markdown
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      
      <div className="mt-4 space-y-4 flex-1">
        {ready ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Metric label="Correlation" value={formatNumber(result.correlation, 3)} />
            <Metric label="Best Lag" value={result.best_lag !== null ? `${result.best_lag}h` : "\u2014"} />
            <Metric label="Granger p" value={formatNumber(result.granger_pvalue, 4)} />
            <Metric label="Walk-fwd" value={formatNumber(result.walk_forward_score, 3)} />
            <Metric label="Signal" value={result.signal_strength} />
            <Metric label="Confidence" value={result.confidence} />
          </div>
        ) : (
          <div className="flex items-center justify-center h-full py-6">
            <p className="text-sm text-muted-foreground font-mono text-center">
              Insufficient data \u2014 {result.sample_size} of 50 required samples.
            </p>
          </div>
        )}
        {preview && (
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-white/5 bg-black/20 p-3 text-[11px] text-muted-foreground font-mono custom-scroll">
            {result.summary}
          </pre>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.02] p-2.5">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold tabular-nums text-white font-mono">{value}</div>
    </div>
  );
}