import {
  Activity,
  AlertTriangle,
  BarChart3,
  FileText,
  LayoutDashboard,
  LineChart,
  Settings,
  ShieldCheck,
  Coins,
} from "lucide-react";

export const COIN_NAMES: Record<string, string> = {
  BTC: "Bitcoin",
  ETH: "Ethereum",
  SOL: "Solana",
  XRP: "XRP",
  DOGE: "Dogecoin",
};

export const COINS = ["BTC", "ETH", "SOL", "XRP", "DOGE"];

export interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const marketNav: NavItem[] = [
  { title: "Markets", href: "/coin/BTC", icon: Coins },
];

export const mainNav: NavItem[] = [
  { title: "Overview", href: "/", icon: LayoutDashboard },
  { title: "Markets", href: "/coin/BTC", icon: Coins },
  { title: "Analysis", href: "/analysis", icon: LineChart },
  { title: "Reports", href: "/reports", icon: FileText },
  { title: "System Health", href: "/system/health", icon: Activity },
  { title: "Pipeline Metrics", href: "/system/metrics", icon: BarChart3 },
  { title: "Alerts", href: "/system/alerts", icon: AlertTriangle },
  { title: "Data Quality", href: "/system/data-quality", icon: ShieldCheck },
];

export const footerNav: NavItem[] = [
  { title: "Settings", href: "/settings", icon: Settings },
];