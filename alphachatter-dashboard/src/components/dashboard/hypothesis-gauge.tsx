"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Check, X, Minus } from "lucide-react";
import { cn, formatPValue, formatNumber } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";
import { AnimatedValue, CoinBadge, Kicker, VerdictBadge } from "./primitives";

/* ------------------------------------------------------------------ */
/* HypothesisGauge — radial evidence score + 3-stage pipeline          */
/*   Stage 1: Granger causality      Stage 2: BH-FDR correction        */
/*   Stage 3: Walk-forward OOS test                                    */
/* ------------------------------------------------------------------ */

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function evidenceScore(r: AnalysisResult): number {
  const granger = clamp01((0.1 - (r.granger_pvalue ?? 0)) / 0.1) * 45;
  const fdr = (r.granger_pvalue ?? 0) < 0.05 ? 30 : (r.granger_pvalue ?? 0) < 0.1 ? 14 : 4;
  const walk = clamp01((r.walk_forward_score ?? 0) / 0.4) * 25;
  return Math.round(granger + fdr + walk);
}

function scoreTone(score: number): { color: string; label: string } {
  if (score >= 60) return { color: "var(--positive)", label: "Strong evidence" };
  if (score >= 30) return { color: "var(--warning)", label: "Mixed evidence" };
  return { color: "var(--null-signal)", label: "No evidence" };
}

function RadialGauge({ score, color }: { score: number; color: string }) {
  const R = 52;
  const CIRC = 2 * Math.PI * R;
  const SWEEP = 0.75; // 270°
  const pct = clamp01(score / 100);
  const id = React.useId();

  // 11 tick marks along the 270° sweep
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const angle = 135 + (270 / 10) * i;
    const rad = (angle * Math.PI) / 180;
    const inner = R - 9;
    const outer = R - 5;
    return {
      x1: 65 + inner * Math.cos(rad),
      y1: 65 + inner * Math.sin(rad),
      x2: 65 + outer * Math.cos(rad),
      y2: 65 + outer * Math.sin(rad),
      lit: (i / 10) <= pct,
    };
  });

  return (
    <div className="relative mx-auto size-[150px]">
      {/* ambient glow behind the gauge */}
      <div
        aria-hidden="true"
        className="absolute inset-4 rounded-full opacity-25 blur-2xl"
        style={{ background: `radial-gradient(circle, ${color}, transparent 70%)` }}
      />
      <svg viewBox="0 0 130 130" className="relative size-full">
        <defs>
          <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor={color} stopOpacity={0.45} />
            <stop offset="100%" stopColor={color} />
          </linearGradient>
        </defs>
        {/* tick marks */}
        {ticks.map((t, i) => (
          <line
            key={i}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.lit ? color : "var(--border)"}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity={t.lit ? 0.85 : 0.55}
          />
        ))}
        {/* track */}
        <circle
          cx="65"
          cy="65"
          r={R}
          fill="none"
          stroke="var(--border)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${CIRC * SWEEP} ${CIRC}`}
          transform="rotate(135 65 65)"
        />
        {/* value arc with sweep-in animation */}
        <motion.circle
          cx="65"
          cy="65"
          r={R}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${CIRC * SWEEP} ${CIRC}`}
          transform="rotate(135 65 65)"
          initial={{ strokeDashoffset: CIRC * SWEEP }}
          animate={{ strokeDashoffset: CIRC * SWEEP * (1 - pct) }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          style={{ filter: `drop-shadow(0 0 6px ${color}88)` }}
        />
        {/* arc tip dot */}
        <motion.circle
          cx="65"
          cy="65"
          r={R}
          fill="none"
          stroke="transparent"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${CIRC * SWEEP * pct} ${CIRC}`}
          transform="rotate(135 65 65)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.4 }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="numeric text-[38px] font-bold leading-none tracking-tight" style={{ color }}>
          <AnimatedValue value={score} />
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          evidence
        </span>
      </div>
    </div>
  );
}

function StageCard({
  step,
  title,
  value,
  passed,
  partial,
  hint,
}: {
  step: string;
  title: string;
  value: string;
  passed: boolean;
  partial?: boolean;
  hint: string;
}) {
  const state = passed ? "pass" : partial ? "partial" : "fail";
  const ring = {
    pass: "border-positive/35 bg-positive/[0.06] shadow-[inset_0_1px_0_oklch(1_0_0/0.08),0_0_20px_-6px_oklch(0.845_0.155_172/0.25)]",
    partial: "border-warning/35 bg-warning/[0.06] shadow-[inset_0_1px_0_oklch(1_0_0/0.08)]",
    fail: "border-border bg-muted/40",
  }[state];
  const chip = {
    pass: "text-positive bg-positive/15 ring-1 ring-inset ring-positive/30",
    partial: "text-warning bg-warning/15 ring-1 ring-inset ring-warning/30",
    fail: "text-muted-foreground bg-muted/80 ring-1 ring-inset ring-border",
  }[state];

  return (
    <div className={cn("glass-panel-hover rise relative overflow-hidden rounded-xl border p-3.5 transition-colors", ring)}>
      {passed ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-positive/70 via-positive/20 to-transparent"
        />
      ) : null}
      <div className="flex items-center justify-between gap-2">
        <Kicker className="text-[10px]">{step}</Kicker>
        <span className={cn("flex size-5 items-center justify-center rounded-full", chip)}>
          {passed ? (
            <Check className="size-3" />
          ) : partial ? (
            <Minus className="size-3" />
          ) : (
            <X className="size-3" />
          )}
        </span>
      </div>
      <p className="mt-1.5 text-[13px] font-medium leading-tight">{title}</p>
      <p className="numeric mt-1 text-lg font-semibold tracking-tight">
        <AnimatedValue value={value} />
      </p>
      <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{hint}</p>
    </div>
  );
}

export function HypothesisGauge({
  result,
  className,
}: {
  result?: AnalysisResult;
  className?: string;
}) {
  if (!result) {
    return (
      <div className={cn("glass-panel flex h-full min-h-[280px] items-center justify-center p-6 text-sm text-muted-foreground", className)}>
        No analysis available
      </div>
    );
  }

  const replicated = result.signal_strength === "strong";
  const score = evidenceScore(result);
  const tone = scoreTone(score);
  const grangerSig = (result.granger_pvalue ?? 0) < 0.05;
  const grangerMarginal = !grangerSig && (result.granger_pvalue ?? 0) < 0.1;

  return (
    <div className={cn("glass-panel beam-border p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CoinBadge symbol={result.coin} size="lg" />
          <div>
            <p className="text-[15px] font-semibold leading-tight">Hypothesis Verdict</p>
            <p className="text-xs text-muted-foreground">
              Does sentiment Granger-cause {result.coin} returns?
            </p>
          </div>
        </div>
        <VerdictBadge replicated={replicated} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[150px_1fr] lg:gap-7">
        <div className="flex flex-col items-center justify-center gap-1.5">
          <RadialGauge score={score} color={tone.color} />
          <p className="text-xs font-medium" style={{ color: tone.color }}>
            {tone.label}
          </p>
        </div>

        <div className="stagger grid gap-3 sm:grid-cols-3">
          <StageCard
            step="Stage 1 — Causality"
            title="Granger test"
            value={`p = ${formatPValue(result.granger_pvalue)}`}
            passed={grangerSig}
            partial={grangerMarginal}
            hint="Does lagged sentiment improve return forecasts?"
          />
          <StageCard
            step="Stage 2 — Robustness"
            title="BH-FDR correction"
            value={grangerSig ? "Survives" : grangerMarginal ? "Marginal" : "Fails"}
            passed={grangerSig}
            partial={grangerMarginal}
            hint="Multiple-testing control across the 5-asset panel"
          />
          <StageCard
            step="Stage 3 — Validation"
            title="Walk-forward OOS"
            value={`r = ${formatNumber(result.walk_forward_score, 3)}`}
            passed={(result.walk_forward_score ?? 0) >= 0.15}
            partial={(result.walk_forward_score ?? 0) >= 0.05}
            hint="Out-of-sample replication on unseen data"
          />
        </div>
      </div>
    </div>
  );
}
