"use client";

import * as React from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { OverlayResponse } from "@/lib/types";
import { formatNumber, formatPrice } from "@/lib/utils";
import { coinColor } from "./primitives";

const GRID = "var(--chart-grid)";
const TICK = "var(--chart-tick)";
const tickStyle = { fill: TICK, fontSize: 11, fontFamily: "var(--font-jetbrains)" } as const;

function shortTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", hour12: false });
}

/**
 * Price (left axis, coin-colored gradient area) vs sentiment
 * (right axis, violet line) — the flagship correlation visual.
 */
export function SentimentPriceOverlay({
  data,
  loading,
  className,
}: {
  data?: OverlayResponse;
  loading?: boolean;
  className?: string;
}) {
  const color = coinColor(data?.coin ?? "BTC");

  const rows = React.useMemo(() => {
    if (!data) return [];
    const priceByTs = new Map(data.price.map((p) => [p.hour, p.close]));
    return data.sentiment.map((s) => ({
      timestamp: s.hour,
      price: priceByTs.get(s.hour) ?? null,
      sentiment: s.mean_sentiment,
    }));
  }, [data]);

  if (loading) {
    return (
      <div className={`flex h-[320px] items-center justify-center text-sm text-muted-foreground ${className ?? ""}`}>
        Loading overlay…
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className={`flex h-[320px] items-center justify-center text-sm text-muted-foreground ${className ?? ""}`}>
        No overlay data available
      </div>
    );
  }

  return (
    <div className={`h-[320px] w-full ${className ?? ""}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
          <defs>
            <linearGradient id="overlay-price" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.34} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} strokeDasharray="3 6" vertical={false} />
          <XAxis
            dataKey="timestamp"
            tickFormatter={shortTime}
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            minTickGap={64}
            dy={6}
          />
          <YAxis
            yAxisId="price"
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            width={64}
            domain={["auto", "auto"]}
            tickFormatter={(v: number) => formatPrice(v)}
          />
          <YAxis
            yAxisId="sentiment"
            orientation="right"
            domain={[-1, 1]}
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            width={40}
            tickFormatter={(v: number) => v.toFixed(1)}
          />
          <Tooltip
            cursor={{ stroke: "var(--border)", strokeWidth: 1.5 }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const row = payload[0].payload as { price: number | null; sentiment: number };
              return (
                <div className="relative overflow-hidden rounded-xl border border-white/12 bg-zinc-950 px-3 py-2 shadow-[0_16px_48px_-12px_oklch(0_0_0/70%)]">
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.845_0.155_172/0.6)] to-transparent"
                  />
                  <p className="numeric mb-1 text-[10px] uppercase tracking-wider text-zinc-400">
                    {shortTime(String(label))}
                  </p>
                  <div className="space-y-0.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
                      <span className="text-zinc-400">Price</span>
                      <span className="numeric ml-auto font-semibold text-zinc-50">
                        {formatPrice(row.price ?? undefined)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-[#b79bfa]" style={{ boxShadow: "0 0 6px #b79bfa" }} />
                      <span className="text-zinc-400">Sentiment</span>
                      <span className="numeric ml-auto font-semibold text-zinc-50">
                        {formatNumber(row.sentiment, 3)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          <ReferenceLine
            yAxisId="sentiment"
            y={0}
            stroke={GRID}
            strokeDasharray="4 6"
          />
          <Area
            yAxisId="price"
            type="monotone"
            dataKey="price"
            stroke={color}
            strokeWidth={2.2}
            fill="url(#overlay-price)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: color }}
            name="Price"
            style={{ filter: `drop-shadow(0 0 7px ${color}66)` }}
          />
          <Line
            yAxisId="sentiment"
            type="monotone"
            dataKey="sentiment"
            stroke="#b79bfa"
            strokeWidth={1.8}
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 2, stroke: "var(--card)", fill: "#b79bfa" }}
            name="Sentiment"
            style={{ filter: "drop-shadow(0 0 5px oklch(0.72 0.165 295 / 0.5))" }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
