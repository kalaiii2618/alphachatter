"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { RefreshCw, Sun, Moon, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from "@/components/ui/tooltip";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useRefresh, useSystemHealth } from "@/lib/hooks";
import { cn } from "@/lib/utils";

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function TopNav() {
  const now = useClock();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const refresh = useRefresh();
  const [refreshing, setRefreshing] = useState(false);
  const { data: health, error } = useSystemHealth(10);

  const apiOk = Boolean(health) && !error;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setTimeout(() => setRefreshing(false), 500);
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <SidebarTrigger />
        <span className="font-heading text-sm font-semibold tracking-wide text-foreground">AlphaChatter</span>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <div className="hidden flex-col items-end leading-tight sm:flex">
          <span className="text-xs font-medium tabular-nums text-foreground">
            {now ? now.toLocaleTimeString("en-US", { hour12: false }) : "--:--:--"}
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            {now ? now.toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }).toUpperCase() : "--"}
          </span>
        </div>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  className={cn(
                    "flex items-center gap-1.5 rounded-none border px-2.5 py-1 text-[10px] font-mono font-medium cursor-pointer select-none",
                    apiOk
                      ? "border-border bg-muted text-foreground"
                      : "border-destructive/30 bg-destructive/10 text-destructive",
                  )}
                />
              }
            >
              {apiOk ? (
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              ) : (
                <WifiOff className="h-3 w-3" />
              )}
              <span className="hidden sm:inline">{apiOk ? "API ONLINE" : "API OFFLINE"}</span>
            </TooltipTrigger>
            <TooltipContent>
              {apiOk ? "Backend reachable" : "Cannot reach backend"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Button variant="ghost" size="icon" onClick={handleRefresh} aria-label="Refresh data" className="text-muted-foreground hover:text-foreground hover:bg-muted">
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>

        <Button variant="ghost" size="icon" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")} aria-label="Toggle theme" className="text-muted-foreground hover:text-foreground hover:bg-muted">
          {mounted && resolvedTheme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </div>
    </header>
  );
}