"use client";

import * as React from "react";
import { Activity, CheckCircle2, HeartPulse, TriangleAlert, XCircle } from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useSystemHealth } from "@/lib/hooks";
import { EmptyState, ErrorCard, HealthBadge, PageHeader, StatCard } from "../primitives";

export function HealthView() {
  const health = useSystemHealth(200);
  const checks = health.data?.history ?? [];

  const latestPerCheck = React.useMemo(() => {
    const map = new Map<string, (typeof checks)[number]>();
    for (const c of checks) {
      if (!map.has(c.component)) map.set(c.component, c);
    }
    return [...map.values()];
  }, [checks]);

  const counts = React.useMemo(() => {
    const c = { PASS: 0, WARNING: 0, ERROR: 0 };
    for (const ch of latestPerCheck) if (ch.status in c) c[ch.status as keyof typeof c] += 1;
    return c;
  }, [latestPerCheck]);

  const recentErrors = React.useMemo(
    () => checks.filter((c) => c.status === "ERROR").slice(0, 10),
    [checks]
  );

  const lastRun = checks[0]?.checked_at;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Pipeline operations"
        title="System Health"
        description="Liveness of every subsystem: ingestion, storage, model workers, price feeds and the scheduler."
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard title="Passing" value={counts.PASS || undefined} icon={CheckCircle2} accent="positive" loading={health.isLoading} />
        <StatCard title="Warnings" value={counts.WARNING || undefined} icon={TriangleAlert} accent="warning" loading={health.isLoading} />
        <StatCard title="Errors" value={counts.ERROR || undefined} icon={XCircle} accent="negative" loading={health.isLoading} />
        <StatCard title="Last run" value={lastRun ? formatRelativeTime(lastRun) : "—"} icon={Activity} accent="muted" loading={health.isLoading} />
        <StatCard title="Total checks" value={health.data?.count} icon={HeartPulse} accent="primary" loading={health.isLoading} />
      </div>

      {health.isError ? (
        <ErrorCard message="Failed to load health checks." onRetry={() => health.refetch()} />
      ) : latestPerCheck.length === 0 && !health.isLoading ? (
        <EmptyState title="No health checks recorded" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {latestPerCheck.map((c) => (
            <div key={c.component} className="glass-panel glass-panel-hover p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-semibold leading-tight">{c.component}</p>
                <HealthBadge status={c.status} />
              </div>
              <p className="mt-2 line-clamp-2 min-h-8 text-xs leading-4 text-muted-foreground">
                {c.message}
              </p>
              <p className="numeric mt-2 text-[10px] text-muted-foreground/70">
                {formatRelativeTime(c.checked_at)}
              </p>
            </div>
          ))}
        </div>
      )}

      {recentErrors.length ? (
        <div className="glass-panel p-4 sm:p-5">
          <h3 className="text-[15px] font-semibold">Recent errors</h3>
          <ul className="mt-3 space-y-2">
            {recentErrors.map((e, i) => (
              <li
                key={`${e.checked_at}-${i}`}
                className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5"
              >
                <XCircle className="mt-0.5 size-3.5 shrink-0 text-destructive" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{e.component}</p>
                  <p className="truncate text-xs text-muted-foreground">{e.message}</p>
                </div>
                <span className="numeric ml-auto shrink-0 text-[10px] text-muted-foreground">
                  {formatRelativeTime(e.checked_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* history log */}
      <div className="glass-panel p-4 sm:p-5">
        <h3 className="text-[15px] font-semibold">Check history</h3>
        <div className="mt-3 max-h-[380px] space-y-1.5 overflow-y-auto pr-1 scrollbar-thin">
          {checks.slice(0, 80).map((c, i) => (
            <div
              key={`${c.checked_at}-${c.component}-${i}`}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-xs",
                i % 2 === 0 ? "bg-muted/30" : ""
              )}
            >
              <span
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  c.status === "PASS" && "bg-positive",
                  c.status === "WARNING" && "bg-warning",
                  c.status === "ERROR" && "bg-destructive"
                )}
              />
              <span className="w-44 shrink-0 truncate font-medium">{c.component}</span>
              <span className="truncate text-muted-foreground">{c.message}</span>
              <span className="numeric ml-auto shrink-0 text-[10px] text-muted-foreground">
                {formatRelativeTime(c.checked_at)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
