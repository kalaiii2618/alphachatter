"use client";

import { useMemo, useState } from "react";
import { Calendar } from "lucide-react";
import { ReportCard } from "@/components/report-card";
import { EmptyState } from "@/components/empty-state";
import { CardSkeleton } from "@/components/loading-skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAnalysisHistory } from "@/lib/hooks";
import type { AnalysisResult } from "@/lib/types";

export default function AnalysisHistoryPage() {
  const [coin, setCoin] = useState<string>("all");
  const [confidence, setConfidence] = useState<string>("all");
  const [strength, setStrength] = useState<string>("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, isError, refetch } = useAnalysisHistory(
    coin === "all" ? undefined : coin,
  );

  const filtered = useMemo(() => {
    let rows = data?.results ?? [];
    if (confidence !== "all") rows = rows.filter((r) => r.confidence === confidence);
    if (strength !== "all") rows = rows.filter((r) => r.signal_strength === strength);
    return rows;
  }, [data, confidence, strength]);

  const toggleId = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Analysis History</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every stored correlation / Granger run. Read-only; never recomputed.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
        <Select value={coin} onValueChange={(v) => setCoin(v ?? "all")}>
          <SelectTrigger className="w-[120px]" aria-label="All coins">
            <SelectValue placeholder="All coins">
              {(v: string | null) => (v === "all" || !v ? "All coins" : v)}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All coins</SelectItem>
            <SelectItem value="BTC">BTC</SelectItem>
            <SelectItem value="ETH">ETH</SelectItem>
            <SelectItem value="SOL">SOL</SelectItem>
            <SelectItem value="XRP">XRP</SelectItem>
            <SelectItem value="DOGE">DOGE</SelectItem>
          </SelectContent>
        </Select>

        <Select value={confidence} onValueChange={(v) => setConfidence(v ?? "all")}>
          <SelectTrigger className="w-[140px]" aria-label="Confidence">
            <SelectValue placeholder="Confidence">
              {(v: string | null) => (v === "all" || !v ? "Any confidence" : v.charAt(0).toUpperCase() + v.slice(1))}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any confidence</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>

        <Select value={strength} onValueChange={(v) => setStrength(v ?? "all")}>
          <SelectTrigger className="w-[150px]" aria-label="Signal strength">
            <SelectValue placeholder="Signal strength">
              {(v: string | null) => (v === "all" || !v ? "Any signal" : v.charAt(0).toUpperCase() + v.slice(1))}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any signal</SelectItem>
            <SelectItem value="strong">Strong</SelectItem>
            <SelectItem value="moderate">Moderate</SelectItem>
            <SelectItem value="weak">Weak</SelectItem>
            <SelectItem value="negligible">Negligible</SelectItem>
            <SelectItem value="none">None</SelectItem>
          </SelectContent>
        </Select>

        <div className="ml-auto flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5">
            <Calendar className="h-3 w-3" />
            {filtered.length} runs
          </Badge>
          {isError && (
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No analysis runs match the filters"
          description="Analysis runs once daily per coin after the pipeline collects 50 aligned hourly samples. No results are ever computed on this page."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div key={`${r.coin}-${r.generated_at}`} className="space-y-0">
              <ReportCard result={r} preview={expanded.has(key(r))} />
              <Button
                variant="ghost"
                size="sm"
                className="mt-1 text-muted-foreground"
                onClick={() => toggleId(key(r))}
              >
                {expanded.has(key(r)) ? "Hide summary" : "Show summary"}
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function key(r: AnalysisResult) {
  return `${r.coin}-${r.generated_at}`;
}