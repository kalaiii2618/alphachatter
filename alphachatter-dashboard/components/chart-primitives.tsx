"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Cell,
} from "recharts";

const AXIS_TICK = { fill: "#9CA3AF", fontSize: 11 };

export function ScoreChart({
  data,
  accent = "#3B82F6",
  tooltipFormatter,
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
            <stop offset="0%" stopColor={accent} stopOpacity={0.25} />
            <stop offset="100%" stopColor={accent} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#1F2937" }} />
        <YAxis
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          domain={[-1, 1]}
          width={40}
        />
        <Tooltip
          contentStyle={{
            background: "#111827",
            border: "1px solid #1F2937",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(value) => [
            tooltipFormatter ? tooltipFormatter(Number(value)) : String(value),
            "Sentiment",
          ]}
        />
        <Area
          type="monotone"
          dataKey="sentiment"
          stroke={accent}
          strokeWidth={1.5}
          fill="url(#scoreFill)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ClusterBarChart({
  data,
  oneKey,
  twoKey,
  oneColor = "#3B82F6",
  twoColor = "#22C55E",
  oneName,
  twoName,
  formatter,
}: {
  data: Array<Record<string, unknown>>;
  oneKey: string;
  twoKey: string;
  oneColor?: string;
  twoColor?: string;
  oneName: string;
  twoName: string;
  formatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#1F2937" }} />
        <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{
            background: "#111827",
            border: "1px solid #1F2937",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(value, name) => [
            formatter ? formatter(Number(value)) : String(value),
            name,
          ]}
        />
        <Bar dataKey={oneKey} name={oneName} fill={oneColor} radius={[2, 2, 0, 0]} />
        <Bar dataKey={twoKey} name={twoName} fill={twoColor} radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SentimentBarChart({
  data,
  formatter,
}: {
  data: Array<{ xs: string; sentiment: number }>;
  formatter?: (v: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="xs" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#1F2937" }} minTickGap={40} />
        <YAxis
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          domain={[-1, 1]}
          width={40}
        />
        <Tooltip
          cursor={{ fill: "#1F2937", opacity: 0.3 }}
          contentStyle={{
            background: "#111827",
            border: "1px solid #1F2937",
            borderRadius: 8,
            fontSize: 12,
          }}
          formatter={(value) => [
            formatter ? formatter(Number(value)) : String(value),
            "Sentiment",
          ]}
        />
        <Bar dataKey="sentiment" radius={[2, 2, 0, 0]} isAnimationActive={false}>
          {data.map((d, i) => (
            <Cell
              key={i}
              fill={d.sentiment >= 0.1 ? "#22C55E" : d.sentiment <= -0.1 ? "#EF4444" : "#9CA3AF"}
            />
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
  const PALETTE = ["#22C55E", "#EF4444", "#9CA3AF"];
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 5, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: "#1F2937" }} />
        <YAxis
          type="category"
          dataKey="name"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={70}
        />
        <Tooltip
          contentStyle={{
            background: "#111827",
            border: "1px solid #1F2937",
            borderRadius: 8,
            fontSize: 12,
          }}
        />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false}>
          {data.map((entry, i) => (
            <Cell key={entry.name} fill={entry.color ?? PALETTE[i % PALETTE.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}