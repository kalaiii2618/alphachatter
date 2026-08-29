"use client";

import * as React from "react";
import { BellRing, CircleAlert, Info, TriangleAlert } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useSystemAlerts } from "@/lib/hooks";
import { EmptyState, ErrorCard, PageHeader } from "../primitives";

const SEVERITY_META: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; chip: string; label: string }
> = {
  critical: {
    icon: CircleAlert,
    chip: "border-destructive/30 bg-destructive/10 text-destructive",
    label: "Critical",
  },
  warning: {
    icon: TriangleAlert,
    chip: "border-warning/30 bg-warning/10 text-warning",
    label: "Warning",
  },
  info: {
    icon: Info,
    chip: "border-border bg-muted/60 text-muted-foreground",
    label: "Info",
  },
};

export function AlertsView() {
  const alerts = useSystemAlerts(50);
  const [severity, setSeverity] = React.useState("all");
  const [status, setStatus] = React.useState("all");

  const filtered = React.useMemo(
    () =>
      (alerts.data?.alerts ?? []).filter((a) => {
        if (severity !== "all" && a.severity !== severity) return false;
        if (status === "open" && !a.is_open) return false;
        if (status === "closed" && a.is_open) return false;
        return true;
      }),
    [alerts.data, severity, status]
  );

  const openCount = (alerts.data?.alerts ?? []).filter((a) => a.is_open).length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Operations feed"
        title="Alerts"
        description="Threshold breaches and operational events emitted by the pipeline, with severity triage."
      >
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold",
            openCount
              ? "border-warning/30 bg-warning/10 text-warning"
              : "border-positive/30 bg-positive/10 text-positive"
          )}
        >
          <BellRing className="size-3.5" />
          {openCount} open
        </span>
      </PageHeader>

      <div className="glass-panel flex flex-wrap items-center gap-3 p-3.5">
        <Select value={severity} onValueChange={setSeverity}>
          <SelectTrigger className="w-[150px]" aria-label="Filter by severity">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any severity</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
            <SelectItem value="info">Info</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-[130px]" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
          </SelectContent>
        </Select>
        <span className="numeric ml-auto rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
          {filtered.length} alert{filtered.length === 1 ? "" : "s"}
        </span>
      </div>

      {alerts.isError ? (
        <ErrorCard message="Failed to load alerts." onRetry={() => alerts.refetch()} />
      ) : alerts.isLoading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-panel h-16 animate-pulse" />
          ))}
        </div>
      ) : filtered.length ? (
        <div className="space-y-2.5">
          {filtered.map((a) => {
            const meta = SEVERITY_META[a.severity] ?? SEVERITY_META.info;
            return (
              <div
                key={`${a.alert_type}-${a.created_at}`}
                className="glass-panel glass-panel-hover flex items-center gap-3.5 p-4"
              >
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-xl border",
                    meta.chip
                  )}
                >
                  <meta.icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-snug">{a.message}</p>
                  <p className="numeric mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                    {a.alert_type} · {formatRelativeTime(a.created_at)}
                  </p>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                    meta.chip
                  )}
                >
                  {meta.label}
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                    a.is_open
                      ? "bg-warning/15 text-warning"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {a.is_open ? "open" : "closed"}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState
          title="No alerts match"
          description="Adjust the severity or status filters."
        />
      )}
    </div>
  );
}
