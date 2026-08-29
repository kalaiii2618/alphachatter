"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { cn, formatPValue, formatNumber } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";
import { CoinBadge, VerdictBadge, coinColor } from "./primitives";
import { evidenceScore } from "./hypothesis-gauge";

/* ------------------------------------------------------------------ */
/* PerCoinRigorBoard — commander's view of the 5-asset hypothesis panel */
/* ------------------------------------------------------------------ */

export function PerCoinRigorBoard({
  results,
  loading,
  onSelect,
  activeCoin,
  className,
}: {
  results?: AnalysisResult[];
  loading?: boolean;
  onSelect: (symbol: string) => void;
  activeCoin?: string;
  className?: string;
}) {
  if (loading) {
    return (
      <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-5", className)}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="glass-panel h-[168px] animate-pulse" />
        ))}
      </div>
    );
  }
  if (!results?.length) {
    return (
      <div className={cn("glass-panel flex h-[168px] items-center justify-center text-sm text-muted-foreground", className)}>
        No analysis results yet
      </div>
    );
  }

  const replicatedCount = results.filter((r) => r.signal_strength === "strong").length;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">
          <span className="numeric font-semibold text-foreground">{replicatedCount}</span> of{" "}
          <span className="numeric font-semibold text-foreground">{results.length}</span> signals
          replicated across the tracked panel
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {results.map((r, i) => {
          const replicated = r.signal_strength === "strong";
          const score = evidenceScore(r);
          const active = activeCoin === r.coin;
          return (
            <motion.button
              key={r.coin}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.35, ease: "easeOut" }}
              onClick={() => onSelect(r.coin)}
              className={cn(
                "glass-panel glass-panel-hover group relative overflow-hidden p-4 text-left",
                active && "ring-1 ring-primary/50"
              )}
            >
              {/* top accent line */}
              <span
                className="absolute inset-x-0 top-0 h-[3px]"
                style={{ background: `linear-gradient(90deg, ${coinColor(r.coin)}, ${coinColor(r.coin)}22 60%, transparent)` }}
              />
              {/* hover sheen */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: `radial-gradient(340px 140px at 50% -20%, ${coinColor(r.coin)}14, transparent 70%)` }}
              />
              <div className="relative flex items-center justify-between">
                <CoinBadge symbol={r.coin} />
                <ChevronRight className="size-4 text-muted-foreground transition-all duration-200 group-hover:translate-x-1 group-hover:text-foreground" />
              </div>
              <div className="relative mt-3">
                <VerdictBadge replicated={replicated} />
              </div>
              <div className="relative mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <p className="text-muted-foreground">r</p>
                  <p className="numeric font-semibold">{formatNumber(r.correlation, 2)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">lag</p>
                  <p className="numeric font-semibold">{r.best_lag}h</p>
                </div>
                <div>
                  <p className="text-muted-foreground">p-val</p>
                  <p
                    className={cn(
                      "numeric font-semibold",
                      (r.granger_pvalue ?? 0) < 0.05 ? "text-positive" : "text-muted-foreground"
                    )}
                  >
                    {formatPValue(r.granger_pvalue)}
                  </p>
                </div>
              </div>
              {/* evidence mini-bar */}
              <div className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.span
                  className="block h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${coinColor(r.coin)}88, ${coinColor(r.coin)})`,
                    boxShadow: `0 0 8px ${coinColor(r.coin)}66`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${score}%` }}
                  transition={{ delay: 0.15 + i * 0.05, duration: 0.7, ease: "easeOut" }}
                />
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
