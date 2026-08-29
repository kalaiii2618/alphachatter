"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { Check, Loader2, Moon, RefreshCw, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useCoins, useRefresh } from "@/lib/hooks";
import { COIN_META, CoinBadge, Kicker, PageHeader } from "../primitives";
import { cn } from "@/lib/utils";

export function SettingsView() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = useRefresh();
  const coins = useCoins();

  React.useEffect(() => setMounted(true), []);

  const doRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Configuration"
        title="Settings"
        description="Appearance, upstream connection and panel scope for this research terminal."
      />

      <div className="grid gap-4 lg:grid-cols-2">
        {/* appearance */}
        <section className="glass-panel p-5">
          <Kicker>Appearance</Kicker>
          <h3 className="mt-1.5 text-[15px] font-semibold">Theme</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Obsidian dark is tuned for long research sessions; Paper light for daylight.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {(
              [
                { key: "dark", label: "Obsidian", icon: Moon, swatch: "bg-zinc-950 border-zinc-800" },
                { key: "light", label: "Paper", icon: Sun, swatch: "bg-zinc-100 border-zinc-300" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                onClick={() => setTheme(opt.key)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 text-left transition-all",
                  mounted && theme === opt.key
                    ? "border-primary/60 bg-primary/5 shadow-[0_0_0_1px_oklch(0.75_0.16_163/0.3)]"
                    : "border-border hover:border-primary/30"
                )}
              >
                <span className={cn("flex size-10 items-center justify-center rounded-lg border", opt.swatch)}>
                  <opt.icon className="size-4 text-foreground/70" />
                </span>
                <span className="text-sm font-medium">{opt.label}</span>
                {mounted && theme === opt.key ? (
                  <Check className="ml-auto size-4 text-primary" />
                ) : null}
              </button>
            ))}
          </div>
        </section>

        {/* connection */}
        <section className="glass-panel p-5">
          <Kicker>Upstream</Kicker>
          <h3 className="mt-1.5 text-[15px] font-semibold">API connection</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            All data is read-only, fetched over React Query with a 15s stale window.
          </p>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3.5 py-3">
              <span className="text-xs text-muted-foreground">Base URL</span>
              <code className="numeric text-xs font-semibold">{process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}</code>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3.5 py-3">
              <span className="text-xs text-muted-foreground">Auth</span>
              <code className="numeric text-xs font-semibold">none · read-only</code>
            </div>
          </div>
        </section>

        {/* tracked coins */}
        <section className="glass-panel p-5">
          <Kicker>Panel scope</Kicker>
          <h3 className="mt-1.5 text-[15px] font-semibold">Tracked assets</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            The hypothesis panel is fixed to five high-liquidity assets.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(coins.data ?? Object.keys(COIN_META)).map((c) => (
              <span
                key={c}
                className="flex items-center gap-2 rounded-full border border-border bg-muted/40 py-1 pl-1 pr-3"
              >
                <CoinBadge symbol={c} size="sm" />
                <span className="text-xs font-medium">{COIN_META[c]?.name ?? c}</span>
              </span>
            ))}
          </div>
        </section>

        {/* actions + about */}
        <section className="glass-panel flex flex-col p-5">
          <Kicker>Maintenance</Kicker>
          <h3 className="mt-1.5 text-[15px] font-semibold">Actions</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Invalidate all query caches and refetch from the pipeline.
          </p>
          <Button onClick={doRefresh} disabled={refreshing} className="mt-4 w-fit gap-2">
            {refreshing ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
            {refreshing ? "Refreshing…" : "Refresh data"}
          </Button>

          <Separator className="my-5" />
          <div className="mt-auto">
            <p className="text-sm font-semibold">AlphaChatter Research Terminal</p>
            <p className="numeric mt-1 text-xs text-muted-foreground">
              v3.0.0 · Granger / BH-FDR / walk-forward pipeline · FinBERT-v2 sentiment
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
