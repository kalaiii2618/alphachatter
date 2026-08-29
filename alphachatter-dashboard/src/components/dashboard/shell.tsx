"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  FileText,
  Gauge,
  HeartPulse,
  LayoutDashboard,
  LineChart,
  Menu,
  Moon,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  Wifi,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useRefresh, useSystemHealth } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { COIN_META } from "./primitives";
import {
  OverviewView,
  CoinView,
  AnalysisView,
  ReportsView,
  SettingsView,
  HealthView,
  MetricsView,
  AlertsView,
  QualityView,
} from "./views";

/* ------------------------------------------------------------------ */
/* Routing model — real URL routes (Next.js App Router)                */
/* ------------------------------------------------------------------ */

export type Route =
  | { view: "overview" }
  | { view: "coin"; symbol: string }
  | { view: "analysis" }
  | { view: "reports" }
  | { view: "settings" }
  | { view: "health" }
  | { view: "metrics" }
  | { view: "alerts" }
  | { view: "quality" };

export function routeToPath(r: Route): string {
  switch (r.view) {
    case "overview": return "/";
    case "coin": return `/coin/${r.symbol}`;
    case "analysis": return "/analysis";
    case "reports": return "/reports";
    case "settings": return "/settings";
    case "health": return "/system/health";
    case "metrics": return "/system/metrics";
    case "alerts": return "/system/alerts";
    case "quality": return "/system/data-quality";
  }
}

export function pathToRoute(path: string | null | undefined): Route {
  const parts = (path ?? "/").split("/").filter(Boolean);
  if (parts[0] === "coin" && parts[1]) {
    const sym = decodeURIComponent(parts[1]).toUpperCase();
    return { view: "coin", symbol: COIN_META[sym] ? sym : "BTC" };
  }
  switch (parts[0]) {
    case "analysis": return { view: "analysis" };
    case "reports": return { view: "reports" };
    case "settings": return { view: "settings" };
    case "system":
      if (parts[1] === "health") return { view: "health" };
      if (parts[1] === "metrics") return { view: "metrics" };
      if (parts[1] === "alerts") return { view: "alerts" };
      if (parts[1] === "data-quality") return { view: "quality" };
      return { view: "overview" };
    default:
      return { view: "overview" };
  }
}

export const ROUTE_TITLES: Record<Route["view"], string> = {
  overview: "Overview",
  coin: "Coin Detail",
  analysis: "Analysis History",
  reports: "Reports",
  settings: "Settings",
  health: "System Health",
  metrics: "Pipeline Metrics",
  alerts: "Alerts",
  quality: "Data Quality",
};

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

const MAIN_NAV = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "analysis", label: "Analysis", icon: LineChart },
  { key: "reports", label: "Reports", icon: FileText },
] as const;

const SYSTEM_NAV = [
  { key: "health", label: "System Health", icon: HeartPulse },
  { key: "metrics", label: "Pipeline Metrics", icon: Gauge },
  { key: "alerts", label: "Alerts", icon: Bell },
  { key: "quality", label: "Data Quality", icon: ShieldCheck },
] as const;

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-primary to-violet-accent font-display text-lg font-bold text-white shadow-[0_0_0_1px_oklch(1_0_0/0.18)_inset,0_6px_20px_-4px_oklch(0.845_0.155_172/0.5)]">
        α
        <span className="absolute -inset-px rounded-xl bg-gradient-to-br from-primary/40 to-violet-accent/40 opacity-60 blur-[6px] -z-10" />
      </span>
      <div className="leading-tight">
        <p className="font-display text-[16px] font-bold tracking-tight">
          Alpha<span className="text-shimmer">Chatter</span>
        </p>
        <p className="numeric text-[9px] font-medium uppercase tracking-[0.24em] text-muted-foreground/80">
          Research Terminal v3
        </p>
      </div>
    </div>
  );
}

function NavButton({
  active,
  icon: Icon,
  label,
  onClick,
  trailing,
}: {
  active?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  trailing?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-200",
        active
          ? "bg-gradient-to-r from-primary/[0.14] via-primary/[0.07] to-transparent text-primary shadow-[inset_0_0_0_1px_oklch(0.845_0.155_172/0.2)]"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground hover:translate-x-0.5"
      )}
    >
      {active ? (
        <span className="absolute left-0 top-1/2 h-4 w-[2.5px] -translate-y-1/2 rounded-full bg-primary shadow-[0_0_8px_oklch(0.845_0.155_172/0.8)]" />
      ) : null}
      {Icon ? (
        <Icon className={cn("size-4 shrink-0 transition-colors", active ? "text-primary" : "opacity-70 group-hover:opacity-100")} />
      ) : null}
      <span className="truncate">{label}</span>
      {trailing ? <span className="ml-auto">{trailing}</span> : null}
    </button>
  );
}

function SidebarContent({ route, navigate }: { route: Route; navigate: (r: Route) => void }) {
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="px-1 pt-1">
        <Logo />
      </div>

      <nav className="space-y-1" aria-label="Main navigation">
        <p className="flex items-center gap-2 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          <span className="hairline w-3" /> Research
        </p>
        {MAIN_NAV.map((item) => (
          <NavButton
            key={item.key}
            active={route.view === item.key}
            icon={item.icon}
            label={item.label}
            onClick={() => navigate({ view: item.key } as Route)}
          />
        ))}
      </nav>

      <nav className="space-y-1" aria-label="Markets navigation">
        <p className="flex items-center gap-2 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          <span className="hairline w-3" /> Markets
        </p>
        {Object.entries(COIN_META).map(([sym, meta]) => (
          <NavButton
            key={sym}
            active={route.view === "coin" && route.symbol === sym}
            label={sym}
            onClick={() => navigate({ view: "coin", symbol: sym })}
            icon={() => (
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}66` }}
              />
            )}
            trailing={
              <span className="text-[10px] text-muted-foreground/70">{meta.name}</span>
            }
          />
        ))}
      </nav>

      <nav className="space-y-1" aria-label="System navigation">
        <p className="flex items-center gap-2 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          <span className="hairline w-3" /> System
        </p>
        {SYSTEM_NAV.map((item) => (
          <NavButton
            key={item.key}
            active={route.view === item.key}
            icon={item.icon}
            label={item.label}
            onClick={() => navigate({ view: item.key } as Route)}
          />
        ))}
      </nav>

      <div className="mt-auto space-y-1 border-t border-border pt-4">
        <NavButton
          active={route.view === "settings"}
          icon={Settings}
          label="Settings"
          onClick={() => navigate({ view: "settings" })}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Topbar                                                              */
/* ------------------------------------------------------------------ */

function useClock() {
  const [now, setNow] = React.useState<Date | null>(null);
  React.useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/* Perf: the ticking clock lives in its own leaf so the 1s interval only
   re-renders this span — not the whole TopBar (nav, badges, buttons). */
function LiveClock() {
  const now = useClock();
  return (
    <span className="numeric hidden items-center gap-1.5 rounded-lg border border-border bg-card/60 px-2.5 py-1 text-xs text-muted-foreground md:flex">
      {now
        ? now.toLocaleTimeString("en-GB", { hour12: false })
        : "--:--:--"}
    </span>
  );
}

function TopBar({
  route,
  navigate,
}: {
  route: Route;
  navigate: (r: Route) => void;
}) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);
  const refresh = useRefresh();
  const health = useSystemHealth(1);
  const online = health.isSuccess;

  React.useEffect(() => setMounted(true), []);

  const doRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  const title =
    route.view === "coin"
      ? `${route.symbol} · ${ROUTE_TITLES.coin}`
      : ROUTE_TITLES[route.view];

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90">
      {/* Perf: no backdrop-blur — it re-blurs on every scroll frame. A 90%
          fill reads the same over the aurora at zero compositing cost. */}
      <div
        aria-hidden="true"
        className="beam-line pointer-events-none absolute inset-x-0 -bottom-px h-px"
      />
      <div className="flex h-14 items-center gap-3 px-4 sm:px-6">
        {/* mobile nav — client-only: Radix useId ids are unstable across SSR */}
        <div className="lg:hidden">
          {mounted ? (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="size-9" aria-label="Open navigation">
                  <Menu className="size-4.5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] p-0 [&>button]:hidden">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SidebarContent route={route} navigate={(r) => navigate(r)} />
              </SheetContent>
            </Sheet>
          ) : (
            <span className="inline-flex size-9" aria-hidden="true" />
          )}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/"
            onClick={(e) => {
              if (route.view !== "overview") {
                e.preventDefault();
                navigate({ view: "overview" });
              }
            }}
            className="hidden text-sm font-semibold sm:block"
          >
            AlphaChatter
          </Link>
          <span className="hidden text-border sm:block">/</span>
          <span className="truncate text-sm font-medium text-muted-foreground">{title}</span>
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <LiveClock />

          <span
            className={cn(
              "flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
              online
                ? "border-positive/25 bg-positive/10 text-positive shadow-[0_0_12px_oklch(0.845_0.155_172/0.12)]"
                : "border-destructive/25 bg-destructive/10 text-destructive"
            )}
            title="Upstream API status"
          >
            {online ? (
              <span className="dot-live inline-flex">
                <Wifi className="size-3" />
              </span>
            ) : (
              <WifiOff className="size-3" />
            )}
            {online ? "API" : "OFFLINE"}
          </span>

          <Button
            variant="ghost"
            size="icon"
            className="size-9"
            onClick={doRefresh}
            aria-label="Refresh all data"
            title="Refresh all data"
          >
            <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="size-9"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
            title="Toggle theme"
          >
            {mounted && resolvedTheme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </Button>
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Shell                                                               */
/* ------------------------------------------------------------------ */

export function DashboardApp() {
  const router = useRouter();
  const pathname = usePathname();
  const route = React.useMemo(() => pathToRoute(pathname), [pathname]);

  const navigate = React.useCallback(
    (r: Route) => {
      router.push(routeToPath(r));
      requestAnimationFrame(() =>
        document.getElementById("main-scroll")?.scrollTo({ top: 0 })
      );
    },
    [router]
  );

  const viewKey =
    route.view === "coin" ? `coin-${route.symbol}` : route.view;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex h-dvh overflow-hidden">
        {/* desktop sidebar */}
        <aside className="relative hidden w-[264px] shrink-0 border-r border-border bg-sidebar/75 lg:block">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-primary/25 to-transparent"
          />
          <SidebarContent route={route} navigate={navigate} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar route={route} navigate={navigate} />
          <main
            id="main-scroll"
            className="flex-1 overflow-y-auto"
            role="main"
          >
            <div className="mx-auto flex min-h-full w-full max-w-[1400px] flex-col px-4 pb-8 pt-6 sm:px-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={viewKey}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: "easeOut" }}
                  className="flex-1"
                >
                  {route.view === "overview" && <OverviewView navigate={navigate} />}
                  {route.view === "coin" && (
                    <CoinView symbol={route.symbol} navigate={navigate} />
                  )}
                  {route.view === "analysis" && <AnalysisView />}
                  {route.view === "reports" && <ReportsView />}
                  {route.view === "settings" && <SettingsView />}
                  {route.view === "health" && <HealthView />}
                  {route.view === "metrics" && <MetricsView />}
                  {route.view === "alerts" && <AlertsView />}
                  {route.view === "quality" && <QualityView />}
                </motion.div>
              </AnimatePresence>

              <footer className="mt-auto flex flex-col items-center justify-between gap-2 border-t border-border pt-4 text-[11px] text-muted-foreground sm:flex-row">
                <p>
                  AlphaChatter Research Terminal v3 — sentiment → price causality research
                </p>
                <p className="numeric">Connected · FastAPI backend @ localhost:8000</p>
              </footer>
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
