"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-panel rounded-xl flex flex-col p-6", className)}>
      <div className="space-y-2 mb-6">
        <Skeleton className="h-3 w-32 bg-white/5" />
        <Skeleton className="h-2 w-48 bg-white/5" />
      </div>
      <div className="flex-1">
        <Skeleton className="h-full min-h-[220px] w-full bg-white/5" />
      </div>
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("glass-panel rounded-xl p-6", className)}>
      <div className="space-y-3">
        <Skeleton className="h-2 w-20 bg-white/5" />
        <Skeleton className="h-6 w-28 bg-white/5" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-10 w-full bg-white/5" />
      ))}
    </div>
  );
}