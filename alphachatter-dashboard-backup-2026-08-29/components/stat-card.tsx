"use client";

import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

interface StatCardProps {
  title: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: "positive" | "negative" | "warning" | "primary" | "muted";
  loading?: boolean;
}

const accentClasses: Record<NonNullable<StatCardProps["accent"]>, string> = {
  positive: "text-positive",
  negative: "text-destructive",
  warning: "text-warning",
  primary: "text-primary",
  muted: "text-muted-foreground",
};

const iconBgClasses: Record<NonNullable<StatCardProps["accent"]>, string> = {
  positive: "bg-positive/10 text-positive border-positive/20",
  negative: "bg-destructive/10 text-destructive border-destructive/20",
  warning: "bg-warning/10 text-warning border-warning/20",
  primary: "bg-primary/10 text-primary border-primary/20",
  muted: "bg-muted text-muted-foreground border-white/5",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "primary",
  loading,
}: StatCardProps) {
  return (
    <div className="glass-panel rounded-xl p-4 transition-all hover:bg-white/[0.02]">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
          {title}
        </span>
        {Icon && (
          <div className={cn("flex h-7 w-7 items-center justify-center rounded-md border text-xs", iconBgClasses[accent])}>
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <div className={cn("text-xl font-bold tabular-nums font-mono tracking-tight", accentClasses[accent])}>
          {value}
        </div>
      )}
      {subtitle && (
        <p className="mt-1 text-[10px] text-muted-foreground font-mono">{subtitle}</p>
      )}
    </div>
  );
}