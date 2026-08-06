"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/empty-state";

const AXIS_TICK = { fill: "#9CA3AF", fontSize: 11 };

export function GrowthChart({
  rows,
  keyName,
  color,
}: {
  rows: Array<Record<string, number | string>>;
  keyName: string;
  color: string;
}) {
  const data = rows.filter((r) => typeof r[keyName] === "number");
  if (data.length === 0) return <EmptyState title="No data points yet" />;

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 5, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id={`fill-${keyName}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.25} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#1F2937" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="xs"
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: "#1F2937" }}
          minTickGap={40}
        />
        <YAxis
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={44}
        />
        <Tooltip
          contentStyle={{
            background: "#111827",
            border: "1px solid #1F2937",
            borderRadius: 8,
            fontSize: 12,
          }}
        />
        <Area
          type="monotone"
          dataKey={keyName}
          stroke={color}
          strokeWidth={1.5}
          fill={`url(#fill-${keyName})`}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}