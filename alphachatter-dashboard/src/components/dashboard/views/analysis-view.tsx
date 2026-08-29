"use client";

import * as React from "react";
import { Filter } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAnalysisHistory, useCoins } from "@/lib/hooks";
import { CoinBadge, EmptyState, ErrorCard, Kicker, PageHeader } from "../primitives";
import { ReportCard } from "../report-card";

export function AnalysisView() {
  const coins = useCoins();
  const [coin, setCoin] = React.useState("all");
  const [confidence, setConfidence] = React.useState("all");
  const [strength, setStrength] = React.useState("all");

  const history = useAnalysisHistory(coin === "all" ? undefined : coin, 60);

  const filtered = React.useMemo(() => {
    return (history.data?.results ?? []).filter((r) => {
      if (confidence !== "all" && r.confidence.toLowerCase() !== confidence) return false;
      if (strength !== "all" && r.signal_strength.toLowerCase() !== strength) return false;
      return true;
    });
  }, [history.data, confidence, strength]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Longitudinal evidence"
        title="Analysis History"
        description="Every statistical run the engine has produced, filterable by asset, confidence tier and signal strength."
      />

      {/* filter bar */}
      <div className="glass-panel flex flex-wrap items-center gap-3 p-3.5">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Filter className="size-3.5" /> Filters
        </span>
        <Select value={coin} onValueChange={setCoin}>
          <SelectTrigger className="w-[150px]" aria-label="Filter by coin">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All coins</SelectItem>
            {(coins.data ?? ["BTC", "ETH", "SOL", "XRP", "DOGE"]).map((c) => (
              <SelectItem key={c} value={c}>
                <span className="numeric font-semibold">{c}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={confidence} onValueChange={setConfidence}>
          <SelectTrigger className="w-[150px]" aria-label="Filter by confidence">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any confidence</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="low">Low</SelectItem>
          </SelectContent>
        </Select>
        <Select value={strength} onValueChange={setStrength}>
          <SelectTrigger className="w-[150px]" aria-label="Filter by strength">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any strength</SelectItem>
            <SelectItem value="strong">Strong</SelectItem>
            <SelectItem value="moderate">Moderate</SelectItem>
            <SelectItem value="weak">Weak</SelectItem>
          </SelectContent>
        </Select>
        <span className="numeric ml-auto rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
          {filtered.length} result{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      {history.isError ? (
        <ErrorCard message="Failed to load analysis history." onRetry={() => history.refetch()} />
      ) : history.isLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="glass-panel h-40 animate-pulse" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="space-y-4">
          {filtered.map((r, i) => (
            <ReportCard key={`${r.coin}-${r.generated_at}`} result={r} defaultOpen={i === 0} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No matching runs"
          description="Loosen the filters to see more of the historical record."
        />
      )}

      <Kicker className="block text-center">
        Showing the most recent 60 runs across the tracked panel
      </Kicker>
    </div>
  );
}
