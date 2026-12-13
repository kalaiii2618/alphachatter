"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldCheck, ArrowUpRight, Layers } from "lucide-react";
import { formatNumber, isAnalysisReady } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";
import { HypothesisGauge } from "@/components/hypothesis-gauge";
import { cn } from "@/lib/utils";

interface PerCoinRigorBoardProps {
  results: AnalysisResult[];
  loading: boolean;
}

const COIN_NAMES: Record<string, string> = {
  BTC: "Bitcoin", ETH: "Ethereum", SOL: "Solana", XRP: "XRP", DOGE: "Dogecoin",
};

export function PerCoinRigorBoard({ results, loading }: PerCoinRigorBoardProps) {
  const [selectedCoin, setSelectedCoin] = useState<string>("BTC");
  const resultMap = new Map(results.map((r) => [r.coin, r]));
  const coins = ["BTC", "ETH", "SOL", "XRP", "DOGE"];

  const activeResult = resultMap.get(selectedCoin);
  const readyResults = results.filter((r) => isAnalysisReady(r));
  const signalResults = readyResults.filter((r) => r.signal_strength !== "none" && r.best_lag !== null);
  const nullResultsCount = readyResults.filter((r) => r.signal_strength === "none" || r.best_lag === null).length;
  const totalCount = coins.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-primary/10 text-primary text-xs font-mono font-bold">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <h2 className="font-heading text-base font-bold tracking-tight text-white">
              Scientific Hypothesis Verification Station
            </h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground font-mono pl-8">
            3-Stage statistical gate: Raw Granger \u2192 BH FDR correction \u2192 Walk-Forward OOS replication.
          </p>
        </div>

        {/* Clean Interactive Coin Switcher Pills */}
        <div className="flex items-center gap-1 rounded-lg border border-white/5 bg-white/[0.02] p-1 font-mono text-xs">
          {coins.map((coin) => (
            <button
              key={coin}
              type="button"
              onClick={() => setSelectedCoin(coin)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                selectedCoin === coin
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-white hover:bg-white/5"
              )}
            >
              {coin}
            </button>
          ))}
        </div>
      </div>

      {/* Asymmetric Flagship Hero Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Flagship Hero (7 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 flex flex-col">
          {activeResult ? (
            <HypothesisGauge
              coin={activeResult.coin}
              sampleSize={activeResult.sample_size}
              bestLag={activeResult.best_lag}
              correlationPValue={activeResult.correlation_pvalue}
              grangerPValue={activeResult.granger_pvalue}
              walkForwardScore={activeResult.walk_forward_score}
              signalStrength={activeResult.signal_strength}
              confidence={activeResult.confidence}
              className="h-full"
            />
          ) : (
            <div className="glass-panel rounded-xl flex h-full min-h-[260px] flex-col items-center justify-center p-6 text-center">
              <p className="text-sm text-muted-foreground font-mono">
                {loading ? "Loading hypothesis verification metrics..." : `Data collection active for ${selectedCoin}`}
              </p>
            </div>
          )}
        </div>

        {/* Right Secondary Strip (5 cols) */}
        <div className="lg:col-span-5 xl:col-span-4 flex flex-col space-y-4">
          <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-white px-1 uppercase tracking-widest">
            <span>Tracked Assets Matrix</span>
            <span className="text-muted-foreground font-normal normal-case">Click row to focus</span>
          </div>

          {/* Dynamic Aggregate Status Banner */}
          <div className="glass-panel rounded-xl p-4 font-mono text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white uppercase tracking-wider">Cohort Hypothesis Status</span>
              {signalResults.length > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-positive">
                  <ShieldCheck className="h-3.5 w-3.5" /> {signalResults.length} Signal Found
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5" /> All Null Confirmed
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground normal-case">
              {nullResultsCount} of {totalCount} assets: Null hypothesis preserved (no Granger lead detected).
            </p>
          </div>

          {/* Asset List */}
          <div className="glass-panel rounded-xl overflow-hidden divide-y divide-white/5 flex-1">
            {coins.map((coin) => {
              const r = resultMap.get(coin);
              const ready = r ? isAnalysisReady(r) : false;
              const isSignalFound = r ? r.signal_strength !== "none" && r.best_lag !== null : false;
              const isSelected = selectedCoin === coin;

              return (
                <div
                  key={coin}
                  onClick={() => setSelectedCoin(coin)}
                  className={cn(
                    "group cursor-pointer p-3 transition-all flex items-center justify-between",
                    isSelected ? "bg-white/[0.03] border-l-2 border-l-primary" : "hover:bg-white/[0.02] border-l-2 border-l-transparent"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-md font-mono text-[10px] font-bold transition-colors",
                      isSelected ? "bg-primary text-primary-foreground" : "bg-white/5 text-muted-foreground group-hover:text-white"
                    )}>
                      {coin}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-white">
                        <span>{coin}</span>
                        <span className="text-[10px] font-normal text-muted-foreground hidden sm:inline">{COIN_NAMES[coin]}</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                        {loading ? "Loading..." : ready && r ? <span>Depth: <strong className="text-white">{r.sample_size}h</strong></span> : <span>Collecting ({r?.sample_size ?? 0}h)</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-xs text-right">
                    <div className="text-right">
                      {isSignalFound ? (
                        <span className="inline-flex items-center text-[10px] font-bold text-positive bg-positive/10 border border-positive/20 rounded-sm px-1.5 py-0.5">
                          SIGNAL
                        </span>
                      ) : (
                        <div className="text-[10px] text-muted-foreground space-x-2">
                          <span>r: <strong className="text-white">{ready && r?.correlation !== null ? formatNumber(r?.correlation, 2) : "\u2014"}</strong></span>
                          <span>p: <strong className="text-white">{ready && r?.granger_pvalue !== null ? formatNumber(r?.granger_pvalue, 3) : "\u2014"}</strong></span>
                        </div>
                      )}
                    </div>

                    <Link
                      href={`/coin/${coin}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-muted-foreground opacity-30 hover:opacity-100 hover:text-primary transition-opacity"
                      title={`View full details for ${coin}`}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
