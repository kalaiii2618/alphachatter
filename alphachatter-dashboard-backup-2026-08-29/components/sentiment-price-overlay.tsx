"use client";

import {
  ComposedChart, ResponsiveContainer, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { EmptyState } from "@/components/empty-state";
import { ChartSkeleton } from "@/components/loading-skeleton";
import type { OverlayResponse } from "@/lib/types";
import { formatPrice, formatPercent } from "@/lib/utils";

const AXIS_TICK = { fill: "#64748b", fontSize: 11 };

function formatHour(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

function utcHourKey(iso: string): number {
  const d = new Date(iso);
  return Math.floor(d.getTime() / 3_600_000);
}

export function SentimentPriceOverlay({
  data, loading,
}: {
  data: OverlayResponse | undefined;
  loading: boolean;
}) {
  if (loading) return <ChartSkeleton className="h-full border-0 bg-transparent shadow-none" />;

  if (!data || (data.sentiment.length === 0 && data.price.length === 0)) {
    return (
      <EmptyState
        title="No data yet"
        description="Sentiment and price series will appear once the pipeline has collected hourly data."
      />
    );
  }

  const sentimentMap = new Map(
    data.sentiment.map((s) => [utcHourKey(s.hour), s.mean_sentiment]),
  );

  const points = data.price.map((p) => {
    return {
      hour: p.hour,
      xs: formatHour(p.hour),
      price: p.close,
      volume: p.volume,
      sentiment: sentimentMap.get(utcHourKey(p.hour)),
    };
  });

  return (
    <div className="h-[320px] w-full font-mono">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "rgba(255, 255, 255, 0.05)" }} minTickGap={40} />
          <YAxis yAxisId="price" tick={AXIS_TICK} tickLine={false} axisLine={false} width={70} domain={["auto", "auto"]} tickFormatter={(v: number) => formatPrice(v)} />
          <YAxis yAxisId="sentiment" orientation="right" tick={AXIS_TICK} tickLine={false} axisLine={false} width={40} domain={[-1, 1]} tickFormatter={(v: number) => v.toFixed(1)} />
          <Tooltip
            contentStyle={{
              background: "#08090C",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              borderRadius: "8px",
              color: "#ffffff",
              fontSize: 12,
            }}
            formatter={(value, name) => {
              if (name === "Price") return [formatPrice(Number(value)), "Price"];
              return [formatPercent(Number(value)), "Sentiment"];
            }}
            labelFormatter={(label) => String(label)}
          />
          <Area yAxisId="price" type="monotone" dataKey="price" name="Price" stroke="#10b981" strokeWidth={1.5} fill="url(#priceFill)" />
          <Line yAxisId="sentiment" type="monotone" dataKey="sentiment" name="Sentiment" stroke="#38bdf8" strokeWidth={1.5} dot={false} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}