"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  TrendingUp,
  LineChart,
  FileText,
  Activity,
  BarChart3,
  AlertTriangle,
  ShieldCheck,
  Settings,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { COINS } from "@/lib/navigation";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  active: boolean;
  dot?: boolean;
}

function NavLink({ href, title, icon: Icon, active, dot }: NavLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active
          ? "bg-accent text-accent-foreground"
          : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
      )}
    >
      {Icon ? (
        <Icon className="h-4 w-4 shrink-0" />
      ) : dot ? (
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            active ? "bg-primary" : "bg-muted-foreground/50",
          )}
        />
      ) : null}
      <span className="truncate">{title}</span>
    </Link>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const activeCoin = COINS.find((c) => pathname.startsWith(`/coin/${c}`));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-5 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15">
          <TrendingUp className="h-4 w-4 text-primary" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold tracking-tight">
            AlphaChatter
          </span>
          <span className="text-[11px] text-muted-foreground">V1 Dashboard</span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        <div className="px-3 pb-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          Main
        </div>

        <NavLink
          href="/"
          title="Overview"
          icon={TrendingUp}
          active={pathname === "/"}
        />

        <Accordion defaultValue={["markets"]}>
          <AccordionItem value="markets" className="border-b-0">
            <AccordionTrigger
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium hover:bg-accent/60 hover:no-underline",
                pathname.startsWith("/coin/")
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="flex flex-1 items-center gap-3 text-left">
                <TrendingUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                Markets
              </span>
            </AccordionTrigger>
            <AccordionContent className="pb-2 pl-[2.6rem]">
              <div className="space-y-0.5">
                {COINS.map((coin) => (
                  <Link
                    key={coin}
                    href={`/coin/${coin}`}
                    className={cn(
                      "block rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      activeCoin === coin
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                    )}
                  >
                    {coin}
                  </Link>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <NavLink
          href="/analysis"
          title="Analysis"
          icon={LineChart}
          active={isActive(pathname, "/analysis")}
        />
        <NavLink
          href="/reports"
          title="Reports"
          icon={FileText}
          active={isActive(pathname, "/reports")}
        />

        <div className="px-3 pb-2 pt-5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
          System
        </div>

        <NavLink
          href="/system/health"
          title="System Health"
          icon={Activity}
          active={isActive(pathname, "/system/health")}
        />
        <NavLink
          href="/system/metrics"
          title="Pipeline Metrics"
          icon={BarChart3}
          active={isActive(pathname, "/system/metrics")}
        />
        <NavLink
          href="/system/alerts"
          title="Alerts"
          icon={AlertTriangle}
          active={isActive(pathname, "/system/alerts")}
        />
        <NavLink
          href="/system/data-quality"
          title="Data Quality"
          icon={ShieldCheck}
          active={isActive(pathname, "/system/data-quality")}
        />
      </nav>

      <div className="border-t border-border p-3">
        <NavLink
          href="/settings"
          title="Settings"
          icon={Settings}
          active={isActive(pathname, "/settings")}
        />
      </div>
    </div>
  );
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}