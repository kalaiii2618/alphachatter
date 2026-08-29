"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn, formatCompact, formatNumber } from "@/lib/utils";
import { coinColor, coinName } from "./primitives";

/* ------------------------------------------------------------------ */
/* Shared chart chrome                                                 */
/* ------------------------------------------------------------------ */

const GRID = "var(--chart-grid)";
const TICK = "var(--chart-tick)";

const tickStyle = { fill: TICK, fontSize: 11, fontFamily: "var(--font-jetbrains)" } as const;

interface TooltipEntry {
  name?: string | number;
  value?: number | string;
  color?: string;
  dataKey?: string | number;
}

function TooltipShell({ label, rows }: { label?: React.ReactNode; rows: TooltipEntry[] }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-white/12 bg-zinc-950 px-3 py-2 shadow-[0_16px_48px_-12px_oklch(0_0_0/70%)]">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[oklch(0.845_0.155_172/0.6)] to-transparent"
      />
      {label ? (
        <p className="numeric mb-1 text-[10px] uppercase tracking-wider text-zinc-400">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span
              className="size-1.5 rounded-full"
              style={{ background: r.color ?? "var(--primary)", boxShadow: `0 0 6px ${r.color ?? "var(--primary)"}` }}
            />
            <span className="text-zinc-400">{r.name}</span>
            <span className="numeric ml-auto font-semibold text-zinc-50">{r.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sentiment per coin — vertical bars, brand-colored                   */
/* ------------------------------------------------------------------ */

export function SentimentBarChart({
  data,
  className,
}: {
  data: { coin: string; sentiment: number; sample: number }[];
  className?: string;
}) {
  return (
    <div className={cn("h-[240px] w-full", className)}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <XAxis
            dataKey="coin"
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            dy={6}
          />
          <YAxis domain={[-1, 1]} tickLine={false} axisLine={false} tick={tickStyle} width={44} />
          <ReferenceLine y={0} stroke={GRID} />
          <Tooltip
            cursor={{ fill: GRID }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as { coin: string; sentiment: number; sample: number };
              return (
                <TooltipShell
                  label={coinName(String(label))}
                  rows={[
                    { name: "Mean sentiment", value: formatNumber(d.sentiment, 3), color: coinColor(d.coin) },
                    { name: "Sample", value: formatCompact(d.sample), color: "#71717a" },
                  ]}
                />
              );
            }}
          />
          <Bar dataKey="sentiment" radius={[6, 6, 2, 2]} maxBarSize={40}>
            {data.map((d) => (
              <Cell
                key={d.coin}
                fill={coinColor(d.coin)}
                fillOpacity={d.sentiment >= 0 ? 0.92 : 0.55}
                stroke={coinColor(d.coin)}
                strokeOpacity={0.35}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sentiment distribution — donut with center total                    */
/* ------------------------------------------------------------------ */

const DIST_COLORS = ["#2dd4a8", "#a3e635", "#8e8ea3", "#f5b83d", "#fb5e7e"];

export function DistributionChart({
  data,
  className,
}: {
  data: { bucket: string; count: number }[];
  className?: string;
}) {
  const total = data.reduce((a, d) => a + d.count, 0);
  return (
    <div className={cn("relative h-[240px] w-full", className)}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as { bucket: string; count: number };
              return (
                <TooltipShell
                  label={d.bucket}
                  rows={[{ name: "Posts", value: formatCompact(d.count), color: "#a1a1aa" }]}
                />
              );
            }}
          />
          <Pie
            data={data}
            dataKey="count"
            nameKey="bucket"
            innerRadius="62%"
            outerRadius="88%"
            paddingAngle={3}
            strokeWidth={0}
          >
            {data.map((d, i) => (
              <Cell key={d.bucket} fill={DIST_COLORS[i % DIST_COLORS.length]} fillOpacity={0.9} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="numeric text-gradient text-[26px] font-bold tracking-tight">{formatCompact(total)}</span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">posts</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Growth chart — cumulative area over time                            */
/* ------------------------------------------------------------------ */

export function GrowthChart({
  rows,
  keyName,
  color = "var(--primary)",
  title,
  className,
}: {
  rows: Record<string, string | number>[];
  keyName: string;
  color?: string;
  title?: string;
  className?: string;
}) {
  const id = React.useId();
  return (
    <div className={cn("h-[200px] w-full", className)}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            minTickGap={48}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={tickStyle}
            width={52}
            tickFormatter={(v: number) => formatCompact(v)}
          />
          <Tooltip
            cursor={{ stroke: GRID, strokeWidth: 1.5 }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <TooltipShell
                  label={String(label)}
                  rows={[
                    {
                      name: title ?? keyName,
                      value: formatCompact(Number(payload[0].value)),
                      color,
                    },
                  ]}
                />
              );
            }}
          />
          <Area
            type="monotone"
            dataKey={keyName}
            stroke={color}
            strokeWidth={2.2}
            fill={`url(#${id})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)", fill: color }}
            style={{ filter: `drop-shadow(0 0 6px ${color}55)` }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
