"use client";

import { cn } from "@/lib/utils";

interface ChartCardProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  contentClassName?: string;
}

export function ChartCard({
  title,
  subtitle,
  children,
  action,
  className,
  contentClassName,
}: ChartCardProps) {
  return (
    <div className={cn("glass-panel rounded-xl flex flex-col", className)}>
      <div className="flex flex-row items-start justify-between p-6 pb-4">
        <div>
          <h3 className="font-heading text-sm font-semibold text-white tracking-tight">{title}</h3>
          {subtitle && (
            <p className="mt-1 text-[11px] text-muted-foreground font-mono">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      <div className={cn("flex-1 px-6 pb-6", contentClassName)}>
        {children}
      </div>
    </div>
  );
}