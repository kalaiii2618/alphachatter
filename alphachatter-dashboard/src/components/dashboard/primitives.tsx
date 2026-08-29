"use client";

import * as React from "react";
import { cn, formatDateTime } from "@/lib/utils";
import { COIN_META } from "@/lib/coins";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertTriangle,
  CircleAlert,
  Loader2,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import type { HealthStatus } from "@/lib/types";

/* ------------------------------ coin meta ------------------------------ */

export { COIN_META };

export function coinColor(symbol: string): string {
  return COIN_META[symbol.toUpperCase()]?.color ?? "var(--primary)";
}

export function coinName(symbol: string): string {
  return COIN_META[symbol.toUpperCase()]?.name ?? symbol;
}

/* ------------------------------ kickers & headings ------------------------------ */

export function Kicker({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-px w-4 shrink-0 bg-gradient-to-r from-primary to-violet-accent/40"
      />
      {children}
    </p>
  );
}

export function PageHeader({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: React.ReactNode;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <Kicker>{kicker}</Kicker>
        <h1 className="font-display text-[26px] font-semibold tracking-tight sm:text-[32px]">{title}</h1>
        {description ? (
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  );
}

/* ------------------------------ badges ------------------------------ */

const STATUS_STYLES: Record<HealthStatus, string> = {
  PASS: "text-positive bg-positive/10 border-positive/25",
  WARNING: "text-warning bg-warning/10 border-warning/25",
  ERROR: "text-destructive bg-destructive/10 border-destructive/25",
};

export function HealthBadge({
  status,
  className,
}: {
  status: HealthStatus | string;
  className?: string;
}) {
  const s = (["PASS", "WARNING", "ERROR"].includes(status) ? status : "PASS") as HealthStatus;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        STATUS_STYLES[s],
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full bg-current", s !== "PASS" && "dot-live")} />
      {s}
    </span>
  );
}

export function VerdictBadge({
  replicated,
  className,
}: {
  replicated: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        replicated
          ? "border-positive/30 bg-positive/10 text-positive shadow-[0_0_16px_oklch(0.845_0.155_172/0.22)]"
          : "border-border bg-muted/60 text-muted-foreground",
        className
      )}
    >
      <span className={cn("size-1.5 rounded-full", replicated ? "bg-positive dot-live" : "bg-null-signal/60")} />
      {replicated ? "Signal replicated" : "Null preserved"}
    </span>
  );
}

export function CoinBadge({
  symbol,
  size = "md",
  className,
}: {
  symbol: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const color = coinColor(symbol);
  const dims =
    size === "lg"
      ? "h-9 min-w-9 text-sm px-2"
      : size === "sm"
        ? "h-5 min-w-5 text-[10px] px-1"
        : "h-7 min-w-7 text-xs px-1.5";
  return (
    <span
      className={cn(
        "numeric inline-flex items-center justify-center rounded-lg border font-bold shadow-[inset_0_1px_0_oklch(1_0_0/0.12)]",
        dims,
        className
      )}
      style={{
        color,
        borderColor: `${color}55`,
        backgroundColor: `${color}1a`,
        boxShadow: `inset 0 1px 0 oklch(1 0 0 / 0.12), 0 0 14px ${color}22`,
      }}
    >
      {symbol.toUpperCase()}
    </span>
  );
}

export function ToneChip({ children, tone, className }: { children: React.ReactNode; tone: "positive" | "warning" | "negative" | "neutral"; className?: string }) {
  const tones = {
    positive: "text-positive bg-positive/10 border-positive/25",
    warning: "text-warning bg-warning/10 border-warning/25",
    negative: "text-destructive bg-destructive/10 border-destructive/25",
    neutral: "text-muted-foreground bg-muted/60 border-border",
  };
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize", tones[tone], className)}>
      {children}
    </span>
  );
}

/* ------------------------------ count-up numbers ------------------------------ */

/**
 * Animates plain numeric values ("18.4M", "$58,031", "p = 0.0031", "3h", 97)
 * from zero on mount, preserving prefix / suffix / decimals / thousand commas.
 * Non-numeric values pass straight through untouched.
 */
export function AnimatedValue({ value }: { value: React.ReactNode }) {
  const str =
    typeof value === "number"
      ? String(value)
      : typeof value === "string"
        ? value
        : null;

  const parsed = React.useMemo(() => {
    if (str === null) return null;
    const m = str.match(/^([^0-9]*)([\d][\d,]*(?:\.\d+)?)(.*)$/);
    if (!m) return null;
    const num = parseFloat(m[2].replace(/,/g, ""));
    if (!Number.isFinite(num)) return null;
    return {
      prefix: m[1],
      num,
      suffix: m[3],
      decimals: m[2].split(".")[1]?.length ?? 0,
      commas: m[2].includes(",") || Math.abs(num) >= 1000,
    };
  }, [str]);

  // Perf: write directly to the DOM node instead of calling setState —
  // a dashboard mounts ~15 of these at once, and 60 setState/sec each was
  // hammering the main thread with React re-renders.
  const numRef = React.useRef<HTMLSpanElement>(null);
  const format = React.useCallback(
    (n: number) => {
      if (!parsed) return "";
      const txt = n.toLocaleString("en-US", {
        minimumFractionDigits: parsed.decimals,
        maximumFractionDigits: parsed.decimals,
      });
      return parsed.commas ? txt : txt.replace(/,/g, "");
    },
    [parsed]
  );

  React.useEffect(() => {
    if (!parsed) return;
    const el = numRef.current;
    if (!el) return;
    let raf = 0;
    const t0 = performance.now();
    const dur = 850;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = format(parsed.num * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [parsed, format]);

  if (!parsed) return <>{value}</>;
  return (
    <>
      {parsed.prefix}
      <span ref={numRef}>{format(0)}</span>
      {parsed.suffix}
    </>
  );
}

/* ------------------------------ cards ------------------------------ */

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "primary",
  loading,
  className,
}: {
  title: string;
  value?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  accent?: "positive" | "negative" | "warning" | "primary" | "muted" | "violet";
  loading?: boolean;
  className?: string;
}) {
  const accents: Record<string, string> = {
    positive: "text-positive bg-positive/10",
    negative: "text-destructive bg-destructive/10",
    warning: "text-warning bg-warning/10",
    primary: "text-primary bg-primary/10",
    violet: "text-violet-accent bg-violet-accent/10",
    muted: "text-muted-foreground bg-muted/70",
  };
  return (
    <div className={cn("glass-panel glass-panel-hover rise overflow-hidden p-4 sm:p-5", className)}>
      {/* top accent hairline */}
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-primary/50 via-violet-accent/25 to-transparent opacity-70"
      />
      <div className="flex items-start justify-between gap-3">
        <Kicker className="leading-5">{title}</Kicker>
        {Icon ? (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset ring-white/10",
              accents[accent]
            )}
          >
            <Icon className="size-4" />
          </span>
        ) : null}
      </div>
      <div className="mt-2.5">
        {loading ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <div className="numeric truncate text-[24px] font-semibold tracking-tight text-foreground sm:text-[27px]">
            <AnimatedValue value={value ?? "—"} />
          </div>
        )}
      </div>
      {subtitle ? <div className="mt-1 truncate text-xs text-muted-foreground">{subtitle}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  tone = "neutral",
  loading,
  className,
}: {
  label: string;
  value?: React.ReactNode;
  hint?: React.ReactNode;
  tone?: "positive" | "negative" | "warning" | "neutral" | "violet";
  loading?: boolean;
  className?: string;
}) {
  const tones = {
    positive: "text-positive",
    negative: "text-destructive",
    warning: "text-warning",
    neutral: "text-foreground",
    violet: "text-violet-accent",
  };
  return (
    <div className={cn("glass-panel glass-panel-hover rise overflow-hidden p-4", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-x-0 top-0 h-[2px]",
          tone === "positive"
            ? "bg-gradient-to-r from-positive/60 to-transparent"
            : tone === "negative"
              ? "bg-gradient-to-r from-destructive/60 to-transparent"
              : tone === "warning"
                ? "bg-gradient-to-r from-warning/60 to-transparent"
                : tone === "violet"
                  ? "bg-gradient-to-r from-violet-accent/60 to-transparent"
                  : "bg-gradient-to-r from-primary/50 to-transparent"
        )}
      />
      <Kicker className="text-[10px]">{label}</Kicker>
      <div className={cn("numeric mt-2 text-xl font-semibold tracking-tight sm:text-2xl", tones[tone])}>
        {loading ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <AnimatedValue value={value ?? "—"} />
        )}
      </div>
      {hint ? <div className="mt-1 text-[11px] leading-4 text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
  className,
  contentClassName,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <div className={cn("glass-panel p-4 sm:p-5", className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold leading-tight tracking-tight">{title}</h3>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className={contentClassName}>{children}</div>
    </div>
  );
}

/* ------------------------------ states ------------------------------ */

export function EmptyState({
  title,
  description,
  icon: Icon = CircleAlert,
  children,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-6 py-12 text-center",
        className
      )}
    >
      <span className="flex size-11 items-center justify-center rounded-xl bg-muted/70 text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <p className="mt-1 font-medium">{title}</p>
      {description ? <p className="max-w-sm text-sm text-muted-foreground">{description}</p> : null}
      {children ? <div className="mt-2">{children}</div> : null}
    </div>
  );
}

export function ErrorCard({
  title = "Something went wrong",
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 rounded-2xl border border-destructive/35 bg-destructive/5 p-5",
        className
      )}
    >
      <div className="flex items-center gap-2 text-destructive">
        <AlertTriangle className="size-4" />
        <p className="font-semibold">{title}</p>
      </div>
      {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
      {onRetry ? (
        <Button size="sm" variant="outline" className="mt-1 gap-1.5" onClick={onRetry}>
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      ) : null}
    </div>
  );
}

/* ------------------------------ skeletons ------------------------------ */

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-panel space-y-3 p-5", className)}>
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-7 w-32" />
      <Skeleton className="h-3 w-20" />
    </div>
  );
}

export function ChartSkeleton({ height = 260, className }: { height?: number; className?: string }) {
  return (
    <div className={cn("glass-panel space-y-4 p-5", className)}>
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3 w-28" />
      </div>
      <Skeleton style={{ height }} className="w-full" />
    </div>
  );
}

export function TableSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("glass-panel space-y-3 p-5", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}

export function UpdatedAt({ iso }: { iso?: string | null }) {
  if (!iso) return null;
  return <span className="numeric text-[11px] text-muted-foreground">Updated {formatDateTime(iso)}</span>;
}

export { Badge };
