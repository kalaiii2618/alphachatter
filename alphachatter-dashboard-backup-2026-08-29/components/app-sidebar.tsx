"use client";

import * as React from "react";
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
  ChevronRight,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { COINS } from "@/lib/navigation";

export function AppSidebar() {
  const pathname = usePathname();
  const activeCoin = COINS.find((c) => pathname.startsWith(`/coin/${c}`));
  
  const [open, setOpen] = React.useState(Boolean(activeCoin));

  React.useEffect(() => {
    if (activeCoin) {
      setOpen(true);
    }
  }, [activeCoin]);

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar">
      {/* Sidebar Header */}
      <SidebarHeader className="border-b border-sidebar-border h-16 flex flex-row items-center px-4 gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center bg-black text-white font-mono font-bold text-sm select-none shrink-0">
          α
        </div>
        <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
          <span className="text-sm font-bold tracking-tight font-heading text-foreground">
            AlphaChatter
          </span>
          <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">
            Research v2.0
          </span>
        </div>
      </SidebarHeader>

      {/* Sidebar Content */}
      <SidebarContent className="py-4">
        {/* Main Section */}
        <SidebarGroup>
          <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Main
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Overview */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/" />} isActive={pathname === "/"} tooltip="Overview">
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Overview</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Markets Accordion */}
              <Collapsible open={open} onOpenChange={setOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <SidebarMenuButton tooltip="Markets" render={<CollapsibleTrigger />}>
                    <TrendingUp className="h-4 w-4 shrink-0" />
                    <span className="font-mono text-xs tracking-wide">Markets</span>
                    <ChevronRight className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-90" />
                  </SidebarMenuButton>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {COINS.map((coin) => (
                        <SidebarMenuSubItem key={coin}>
                          <SidebarMenuSubButton render={<Link href={`/coin/${coin}`} />} isActive={activeCoin === coin}>
                            {coin}
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Analysis */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/analysis" />} isActive={isActive(pathname, "/analysis")} tooltip="Analysis">
                  <LineChart className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Analysis</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Reports */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/reports" />} isActive={isActive(pathname, "/reports")} tooltip="Reports">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Reports</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* System Section */}
        <SidebarGroup className="mt-4">
          <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            System
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* System Health */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/system/health" />} isActive={isActive(pathname, "/system/health")} tooltip="System Health">
                  <Activity className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">System Health</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Pipeline Metrics */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/system/metrics" />} isActive={isActive(pathname, "/system/metrics")} tooltip="Pipeline Metrics">
                  <BarChart3 className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Pipeline Metrics</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Alerts */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/system/alerts" />} isActive={isActive(pathname, "/system/alerts")} tooltip="Alerts">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Alerts</span>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Data Quality */}
              <SidebarMenuItem>
                <SidebarMenuButton render={<Link href="/system/data-quality" />} isActive={isActive(pathname, "/system/data-quality")} tooltip="Data Quality">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span className="font-mono text-xs tracking-wide">Data Quality</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      {/* Sidebar Footer */}
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link href="/settings" />} isActive={isActive(pathname, "/settings")} tooltip="Settings">
              <Settings className="h-4 w-4 shrink-0" />
              <span className="font-mono text-xs tracking-wide">Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      {/* Sidebar Rail */}
      <SidebarRail />
    </Sidebar>
  );
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}