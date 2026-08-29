"use client";

import * as React from "react";
import dynamic from "next/dynamic";

/**
 * Client-only shell mount.
 *
 * The dashboard spec is 100% client-rendered ("use client" pages, no SSR).
 * Mounting exclusively on the client removes the entire class of
 * hydration-mismatch errors caused by browser extensions / preview wrappers
 * that mutate the DOM (e.g. injected attributes) before React hydrates.
 */

function Splash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background text-foreground">
      <span className="relative flex size-12 animate-pulse items-center justify-center rounded-2xl bg-gradient-to-br from-primary via-primary to-violet-accent font-display text-2xl font-bold text-white shadow-[0_0_0_1px_oklch(1_0_0/0.18)_inset,0_8px_28px_-6px_oklch(0.845_0.155_172/0.55)]">
        α
        <span className="absolute -inset-1 rounded-2xl bg-gradient-to-br from-primary/40 to-violet-accent/40 opacity-60 blur-[8px] -z-10" />
      </span>
      <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-muted-foreground">
        Initializing <span className="text-gradient">terminal</span>
      </p>
    </div>
  );
}

const DashboardApp = dynamic(
  () => import("./shell").then((m) => ({ default: m.DashboardApp })),
  { ssr: false, loading: () => <Splash /> }
);

export function ClientApp() {
  return <DashboardApp />;
}
