"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorCard } from "@/components/empty-state";
import { CardSkeleton } from "@/components/loading-skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSystemAlerts } from "@/lib/hooks";
import { cn, formatDateTime, formatRelativeTime } from "@/lib/utils";

const severityStyles: Record<string, string> = {
  critical: "border-destructive/40 bg-destructive/10 text-destructive",
  warning: "border-warning/40 bg-warning/10 text-warning",
};

export default function AlertsPage() {
  const { data, isLoading, isError, error, refetch } = useSystemAlerts(50);
  const [severity, setSeverity] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  const filtered = useMemo(() => {
    let rows = data?.alerts ?? [];
    if (severity !== "all") rows = rows.filter((a) => a.severity === severity);
    if (status === "open") rows = rows.filter((a) => a.is_open);
    if (status === "resolved") rows = rows.filter((a) => !a.is_open);
    return rows;
  }, [data, severity, status]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Alerts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pipeline alert history from the backend alert engine.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{data?.open_count ?? 0} open</span>
        </div>
        <Select value={severity} onValueChange={(v) => setSeverity(v ?? "all")}>
          <SelectTrigger className="w-[140px]" aria-label="Severity filter">
            <SelectValue placeholder="Severity">
              {(v: string | null) => (v === "all" || !v ? "Any severity" : v.charAt(0).toUpperCase() + v.slice(1))}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any severity</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
          </SelectContent>
        </Select>
        <Select value={status} onValueChange={(v) => setStatus(v ?? "all")}>
          <SelectTrigger className="w-[140px]" aria-label="Status filter">
            <SelectValue placeholder="Status">
              {(v: string | null) => (v === "all" || !v ? "Any status" : v === "open" ? "Open" : "Resolved")}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any status</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
          </SelectContent>
        </Select>
        {isError && (
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : isError ? (
        <ErrorCard message={String(error)} onRetry={() => refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No alerts match the filters"
          description="Alerts are stored by the backend's alert engine when pipeline liveness conditions are violated."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <div
              key={`${a.alert_type}-${a.created_at}`}
              className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-4"
            >
              <div
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-md",
                  a.severity === "critical"
                    ? "bg-destructive/10"
                    : "bg-warning/10",
                )}
              >
                {a.severity === "critical" ? (
                  <AlertTriangle
                    className={cn("h-5 w-5", a.severity === "critical" ? "text-destructive" : "text-warning")}
                  />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-warning" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-medium">
                    {a.alert_type}
                  </span>
                  <Badge className={severityStyles[a.severity]}>{a.severity}</Badge>
                  {a.is_open ? (
                    <Badge className="border-warning/40 bg-warning/10 text-warning">Open</Badge>
                  ) : (
                    <Badge className="border-positive/40 bg-positive/10 text-positive">
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Resolved
                    </Badge>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{a.message}</p>
              </div>

              <div className="shrink-0 text-right text-xs text-muted-foreground">
                <div>{formatDateTime(a.created_at)}</div>
                <div>{formatRelativeTime(a.created_at)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}