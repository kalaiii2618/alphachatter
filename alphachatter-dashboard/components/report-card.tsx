"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnalysisResult } from "@/lib/types";
import { formatDateTime, formatNumber } from "@/lib/utils";
import { FileJson, FileText, FileSpreadsheet, ArrowDownToLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { HealthBadge } from "@/components/health-badge";
import { downloadFile, analysisToCsv, isAnalysisReady } from "@/lib/utils";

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
      downloadFile(
        `${base}.csv`,
        analysisToCsv([result]),
        "text/csv",
      );
    } else {
      downloadFile(
        `${base}.md`,
        result.summary,
        "text/markdown",
      );
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-sm font-semibold">
            {result.coin}
            <HealthBadge
              status={ready ? "PASS" : "WARNING"}
              className="text-xs"
            />
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDateTime(result.generated_at)} · {result.sample_size} samples
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger>
            <Button variant="outline" size="sm">
              <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
              Download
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
      </CardHeader>
      <CardContent className="space-y-3">
        {ready ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Metric label="Correlation" value={formatNumber(result.correlation, 3)} />
            <Metric label="Best Lag" value={result.best_lag !== null ? `${result.best_lag}h` : "—"} />
            <Metric label="Granger p" value={formatNumber(result.granger_pvalue, 4)} />
            <Metric label="Walk-forward" value={formatNumber(result.walk_forward_score, 3)} />
            <Metric label="Signal" value={result.signal_strength} />
            <Metric label="Confidence" value={result.confidence} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Insufficient data — {result.sample_size} of 50 required samples.
          </p>
        )}
        {preview && (
          <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-border bg-background/50 p-3 text-xs text-muted-foreground">
            {result.summary}
          </pre>
        )}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-background/50 p-2.5">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-sm font-semibold tabular-nums">{value}</div>
    </div>
  );
}