"use client";

import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Cell,
} from "recharts";

const AXIS_TICK = { fill: "#64748b", fontSize: 11 };

export function ScoreChart({
  data, accent = "#10b981", tooltipFormatter,
}: {
  data: Array<{ hour: string; value: number; label?: string; color?: string }>;
  accent?: string;
  height?: number;
  tooltipFormatter?: (value: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity={0.2} />
            <stop offset="100%" stopColor={accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "rgba(255, 255, 255, 0.05)" }} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} domain={[-1, 1]} width={40} />
        <Tooltip
          contentStyle={{
            background: "#08090C",
            border: "1px solid rgba(255, 255, 255, 0.1)",
            borderRadius: "8px",
            color: "#ffffff",
            fontSize: 12,
          }}
          formatter={(value) => [
            tooltipFormatter ? tooltipFormatter(Number(value)) : String(value),
            "Sentiment",
          ]}
        />
        <Area type="monotone" dataKey="sentiment" stroke={accent} strokeWidth={1.5} fill="url(#scoreFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ClusterBarChart({
  data, oneKey, twoKey, oneColor = "#10b981", twoColor = "#f59e0b", oneName, twoName, formatter,
}: {
  data: Array<Record<string, unknown>>;
  oneKey: string; twoKey: string; oneColor?: string; twoColor?: string; oneName: string; twoName: string; formatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "rgba(255, 255, 255, 0.05)" }} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{
            background: "#08090C", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "8px", color: "#ffffff", fontSize: 12,
          }}
          formatter={(value, name) => [formatter ? formatter(Number(value)) : String(value), name]}
        />
        <Bar dataKey={oneKey} name={oneName} fill={oneColor} radius={[4, 4, 0, 0]} />
        <Bar dataKey={twoKey} name={twoName} fill={twoColor} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SentimentBarChart({
  data, formatter,
}: {
  data: Array<{ xs: string; sentiment: number }>;
  formatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "rgba(255, 255, 255, 0.05)" }} minTickGap={40} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} domain={[-1, 1]} width={40} />
        <Tooltip
          cursor={{ fill: "rgba(255, 255, 255, 0.03)" }}
          contentStyle={{
            background: "#08090C", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "8px", color: "#ffffff", fontSize: 12,
          }}
          formatter={(value) => [formatter ? formatter(Number(value)) : String(value), "Sentiment"]}
        />
        <Bar dataKey="sentiment" radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.sentiment >= 0.1 ? "#10b981" : d.sentiment <= -0.1 ? "#f43f5e" : "#64748b"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DistributionChart({
  data,
}: {
  data: Array<{ name: string; value: number; color: string }>;
}) {
  const PALETTE = ["#10b981", "#f43f5e", "#64748b"];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 5, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="rgba(255, 255, 255, 0.05)" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "rgba(255, 255, 255, 0.05)" }} />
        <YAxis type="category" dataKey="name" tick={AXIS_TICK} tickLine={false} axisLine={false} width={70} />
        <Tooltip
          cursor={{ fill: "rgba(255, 255, 255, 0.03)" }}
          contentStyle={{
            background: "#08090C", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: "8px", color: "#ffffff", fontSize: 12,
          }}
        />
        <Bar dataKey="value" radius={[0, 4, 4, 0]} isAnimationActive={false}>
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={entry.color ?? PALETTE[i % PALETTE.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}