"use client";

import * as React from "react";
import { FileWarning, ShieldCheck, Timer } from "lucide-react";
import { useSystemDataQuality } from "@/lib/hooks";
import { formatRelativeTime } from "@/lib/utils";
import { EmptyState, ErrorCard, HealthBadge, PageHeader, StatCard, CoinBadge } from "../primitives";

export function QualityView() {
  const dq = useSystemDataQuality();
  const report = dq.data?.report;
  const coins = report?.coins ?? [];

  const issueCount = React.useMemo(() => {
    let count = 0;
    for (const c of coins) {
      count += c.issues.length;
    }
    return count;
  }, [coins]);

  const passCount = React.useMemo(() => {
    let count = 0;
    for (const c of coins) {
      if (c.status === "PASS") count++;
    }
    return count;
  }, [coins]);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Data integrity"
        title="Data Quality"
        description="Coin-specific data quality checks and integrity status."
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          title="Status"
          value={report?.status ?? undefined}
          icon={ShieldCheck}
          accent={report?.status === "PASS" ? "positive" : "warning"}
          loading={dq.isLoading}
        />
        <StatCard
          title="Coins checked"
          value={coins.length ? `${passCount} / ${coins.length}` : undefined}
          icon={ShieldCheck}
          accent="primary"
          loading={dq.isLoading}
        />
        <StatCard
          title="Issues found"
          value={issueCount ? String(issueCount) : undefined}
          icon={FileWarning}
          accent={issueCount > 0 ? "warning" : "positive"}
          loading={dq.isLoading}
        />
        <StatCard
          title="Last sweep"
          value={report?.generated_at ? formatRelativeTime(report.generated_at) : undefined}
          icon={Timer}
          accent="muted"
          loading={dq.isLoading}
        />
      </div>

      {dq.isError ? (
        <ErrorCard message="Failed to load data quality report." onRetry={() => dq.refetch()} />
      ) : dq.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="glass-panel h-[300px] animate-pulse" />
          ))}
        </div>
      ) : coins.length ? (
        <div className="space-y-3">
          {coins.map((c) => {
            const status =
              c.status === "PASS"
                ? "ok"
                : c.status === "WARNING"
                  ? "warning"
                  : "error";
            return (
              <div key={c.coin} className="glass-panel p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <CoinBadge symbol={c.coin} />
                  <HealthBadge status={status} />
                  {c.issues.length > 0 && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {c.issues.length} issue{c.issues.length !== 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                {c.issues.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {c.issues.map((i, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-border bg-muted/40 px-3 py-2"
                      >
                        <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
                          {i.check}
                        </p>
                        <p className="mt-0.5 text-sm font-semibold">{i.status}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No quality report" description="The data quality sweep has not run yet." />
      )}
    </div>
  );
}
