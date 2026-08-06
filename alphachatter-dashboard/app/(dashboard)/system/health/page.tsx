"use client";

import { useMemo } from "react";
import { Activity, Clock, HardDrive } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HealthBadge } from "@/components/health-badge";
import { StatCard } from "@/components/stat-card";
import { EmptyState, ErrorCard } from "@/components/empty-state";
import { CardSkeleton } from "@/components/loading-skeleton";
import { useSystemHealth } from "@/lib/hooks";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { HealthStatus } from "@/lib/types";

const componentIcons: Record<string, string> = {
  Database: "🐘",
  Binance: "📈",
  StockTwits: "💬",
  Reddit: "👽",
  Scheduler: "🗓️",
  Ingestion: "⬇️",
  Sentiment: "🧠",
  Aggregation: "📊",
  Analysis: "🔬",
  Disk: "💾",
  LogDir: "📁",
  ReportDir: "📄",
};

export default function SystemHealthPage() {
  const { data, isLoading, isError, error, refetch } = useSystemHealth(200);

  const checks = useMemo(
    () => Object.values(data?.summary ?? {}),
    [data],
  );

  const counts = useMemo(() => {
    const c: Record<HealthStatus, number> = { PASS: 0, WARNING: 0, ERROR: 0 };
    for (const check of checks) c[check.status] += 1;
    return c;
  }, [checks]);

  const recentErrors = useMemo(
    () =>
      (data?.history ?? [])
        .filter((h) => h.status === "ERROR" || h.status === "WARNING")
        .slice(0, 5),
    [data],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">System Health</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Latest stored results from the hourly health check.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard
          title="Passing"
          value={counts.PASS}
          icon={Activity}
          accent="positive"
          loading={isLoading}
        />
        <StatCard
          title="Warnings"
          value={counts.WARNING}
          icon={Activity}
          accent="warning"
          loading={isLoading}
        />
        <StatCard
          title="Errors"
          value={counts.ERROR}
          icon={Activity}
          accent="negative"
          loading={isLoading}
        />
        <StatCard
          title="Last Run"
          value={data?.latest_run ? formatRelativeTime(data.latest_run) : "—"}
          icon={Clock}
          accent="primary"
          loading={isLoading}
        />
        <StatCard
          title="Checks"
          value={checks.length}
          icon={Activity}
          accent="muted"
          loading={isLoading}
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <ErrorCard message={String(error)} onRetry={() => refetch()} />
      ) : checks.length === 0 ? (
        <EmptyState
          title="No health checks stored yet"
          description="The HealthCheck scheduled task writes results here every hour."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {checks.map((c) => (
            <Card key={c.component}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <span className="text-base leading-none">
                    {componentIcons[c.component] ?? "•"}
                  </span>
                  {c.component}
                </CardTitle>
                <HealthBadge status={c.status} />
              </CardHeader>
              <CardContent>
                <p className="line-clamp-3 text-xs text-muted-foreground">
                  {c.message}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground/70">
                  <span>{formatRelativeTime(c.checked_at)}</span>
                  <span>{(c.duration_ms ?? 0).toFixed(1)} ms</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {recentErrors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <HardDrive className="h-4 w-4" />
              Recent non-passing checks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentErrors.map((h, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-background/50 p-2.5 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium">{h.component}</span>
                  <span className="ml-2 truncate text-xs text-muted-foreground">
                    {h.message}
                  </span>
                </div>
                <HealthBadge status={h.status} className="shrink-0" />
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Health check history</CardTitle>
        </CardHeader>
        <CardContent className="max-h-64 space-y-1 overflow-y-auto">
          {(data?.history ?? []).slice(0, 40).map((h, i) => (
            <div
              key={i}
              className="flex items-center justify-between border-b border-border/50 py-1 text-xs text-muted-foreground last:border-0"
            >
              <span>{h.component}</span>
              <span>{formatDateTime(h.checked_at)}</span>
            </div>
          ))}
          {!data?.history?.length && (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No history yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}