"use client";

import { CheckCircle2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

interface HypothesisGaugeProps {
  coin: string;
  sampleSize?: number;
  bestLag?: number | null;
  correlationPValue?: number | null;
  grangerPValue?: number | null;
  walkForwardScore?: number | null;
  signalStrength?: string;
  confidence?: string;
  className?: string;
  compact?: boolean;
}

export function HypothesisGauge({
  coin,
  sampleSize = 0,
  bestLag = null,
  correlationPValue = null,
  grangerPValue = null,
  walkForwardScore = null,
  signalStrength = "none",
  confidence = "low",
  className,
  compact = false,
}: HypothesisGaugeProps) {
  const isSignalFound = signalStrength !== "none" && bestLag !== null;
  const stage1Pass = grangerPValue !== null ? grangerPValue < 0.05 : isSignalFound;
  const stage2Pass = correlationPValue !== null ? correlationPValue < 0.05 : isSignalFound;
  const stage3Pass = isSignalFound;
  const targetWindowHours = 168;
  const progressPercent = Math.min(100, Math.round((sampleSize / targetWindowHours) * 100));

  if (compact) {
    return (
      <div className={cn("inline-flex items-center gap-2 rounded-md border border-white/5 bg-white/[0.02] px-2.5 py-1 text-xs font-mono", className)}>
        <span className="font-semibold text-white">{coin}</span>
        <span className="text-white/10">|</span>
        {isSignalFound ? (
          <span className="inline-flex items-center gap-1 font-semibold text-positive">
            <ShieldCheck className="h-3.5 w-3.5" /> Replicated
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-semibold text-muted-foreground">
            <CheckCircle2 className="h-3.5 w-3.5" /> Null
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={cn("glass-panel rounded-xl p-6 flex flex-col justify-between h-full", className)}>
      {/* Header */}
      <div className="space-y-6 border-b border-white/5 pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 font-mono text-sm font-bold text-primary">
              {coin}
            </div>
            <div>
              <h3 className="font-heading text-lg font-semibold text-white tracking-tight">
                {coin} Research Focus
              </h3>
              <p className="text-[11px] text-muted-foreground mt-0.5 font-mono">
                Benjamini-Hochberg Granger Causality
              </p>
            </div>
          </div>
          <div className="text-right">
            {isSignalFound ? (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-positive/30 bg-positive/10 px-3 py-1.5 text-xs font-semibold text-positive">
                <ShieldCheck className="h-4 w-4" />
                Signal Replicated
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-white/5 bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-muted-foreground font-mono">
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                Null Preserved
              </span>
            )}
          </div>
        </div>

        {/* Hero Metric */}
        <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] font-semibold text-muted-foreground uppercase tracking-widest">
                Primary Test (Granger P-Value)
              </span>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-mono text-4xl font-light text-white tracking-tighter">
                  {grangerPValue !== null ? grangerPValue.toFixed(4) : "N/A"}
                </span>
                <span className="font-mono text-[11px] font-medium text-muted-foreground">
                  {grangerPValue !== null && grangerPValue < 0.05 ? "Significant" : "No Lead Signal"}
                </span>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-muted-foreground">
              <div>Depth: <strong className="text-white">{sampleSize}h</strong></div>
              <div>Target (168h): <span className="text-positive font-semibold">{progressPercent}%</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Pipeline Flow */}
      <div className="mt-6 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {/* Stage 1 */}
          <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-widest">1. Granger</span>
              {stage1Pass ? (
                <span className="rounded bg-positive/10 border border-positive/30 px-1.5 py-0.5 text-[9px] font-bold text-positive">PASS</span>
              ) : (
                <span className="rounded bg-white/5 border border-white/5 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">NULL</span>
              )}
            </div>
            <p className="font-mono text-sm font-bold text-white">
              {grangerPValue !== null ? `p = ${grangerPValue.toFixed(4)}` : "No Lead"}
            </p>
          </div>
          {/* Stage 2 */}
          <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-widest">2. BH FDR</span>
              {stage2Pass ? (
                <span className="rounded bg-positive/10 border border-positive/30 px-1.5 py-0.5 text-[9px] font-bold text-positive">PASS</span>
              ) : (
                <span className="rounded bg-white/5 border border-white/5 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">CLEARED</span>
              )}
            </div>
            <p className="font-mono text-sm font-bold text-white">
              {correlationPValue !== null ? `q = ${correlationPValue.toFixed(4)}` : "q ≥ 0.05"}
            </p>
          </div>
          {/* Stage 3 */}
          <div className="rounded-lg border border-white/5 bg-white/[0.02] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-widest">3. OOS Test</span>
              {stage3Pass ? (
                <span className="rounded bg-positive/10 border border-positive/30 px-1.5 py-0.5 text-[9px] font-bold text-positive">REPLICATED</span>
              ) : (
                <span className="rounded bg-white/5 border border-white/5 px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground">VALIDATED</span>
              )}
            </div>
            <p className="font-mono text-sm font-bold text-white">
              {walkForwardScore !== null ? `r = ${walkForwardScore.toFixed(4)}` : "Held-Out"}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="pt-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground mb-2">
            <span>Sample Accumulation</span>
            <span className="text-white">{sampleSize}h / {targetWindowHours}h</span>
          </div>
          <div className="h-1 w-full rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-500 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
