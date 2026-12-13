"use client";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { HealthStatus } from "@/lib/types";

const statusStyles: Record<HealthStatus, string> = {
  PASS: "border-positive/40 bg-positive/10 text-positive",
  WARNING: "border-warning/40 bg-warning/10 text-warning",
  ERROR: "border-destructive/40 bg-destructive/10 text-destructive",
};

const dotStyles: Record<HealthStatus, string> = {
  PASS: "bg-positive",
  WARNING: "bg-warning",
  ERROR: "bg-destructive",
};

export function HealthBadge({
  status,
  showDot = true,
  className,
}: {
  status: HealthStatus | string;
  showDot?: boolean;
  className?: string;
}) {
  const normalized =
    status === "PASS" || status === "WARNING" || status === "ERROR"
      ? status
      : "ERROR";

  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", statusStyles[normalized], className)}
    >
      {showDot && (
        <span
          className={cn("h-1.5 w-1.5 rounded-full", dotStyles[normalized])}
        />
      )}
      {normalized}
    </Badge>
  );
}