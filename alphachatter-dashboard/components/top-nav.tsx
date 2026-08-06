"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import {
  RefreshCw,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Menu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useRefresh, useSystemHealth } from "@/lib/hooks";
import { cn } from "@/lib/utils";

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function TopNav({ onMenu }: { onMenu?: () => void }) {
  const now = useClock();
  const { resolvedTheme, setTheme } = useTheme();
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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-background/80 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        {onMenu && (
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={onMenu}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        )}
        <span className="text-sm font-semibold">AlphaChatter</span>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <div className="hidden flex-col items-end leading-tight sm:flex">
          <span className="text-sm font-medium tabular-nums">
            {now.toLocaleTimeString("en-GB", { hour12: false })}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {now.toLocaleDateString("en-GB", {
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </span>
        </div>

        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <div
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
                  apiOk
                    ? "border-positive/30 bg-positive/10 text-positive"
                    : "border-destructive/30 bg-destructive/10 text-destructive",
                )}
              >
                {apiOk ? (
                  <Wifi className="h-3.5 w-3.5" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {apiOk ? "API Online" : "API Offline"}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              {apiOk ? "Backend reachable" : "Cannot reach backend"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Button
          variant="outline"
          size="icon"
          onClick={handleRefresh}
          aria-label="Refresh data"
        >
          <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} />
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>
      </div>
    </header>
  );
}