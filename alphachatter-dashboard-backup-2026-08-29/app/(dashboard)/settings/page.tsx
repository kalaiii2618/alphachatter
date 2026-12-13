"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "next-themes";
import { API_BASE_URL } from "@/lib/api";
import { useCoins, useRefresh } from "@/lib/hooks";
import { Loader2 } from "lucide-react";

export default function SettingsPage() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const refresh = useRefresh();
  const coinsQ = useCoins();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Dashboard preferences. Backend configuration lives in the AlphaChatter
          project, not here.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Appearance</CardTitle>
          <CardDescription>
            The dashboard is dark-first with a light mode option.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Theme</div>
              <div className="text-xs text-muted-foreground">
                Currently{" "}
                {mounted ? (resolvedTheme === "dark" ? "Dark" : "Light") : "…"}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={mounted && resolvedTheme === "dark" ? "default" : "outline"}
                size="sm"
                onClick={() => setTheme("dark")}
              >
                Dark
              </Button>
              <Button
                variant={mounted && resolvedTheme === "light" ? "default" : "outline"}
                size="sm"
                onClick={() => setTheme("light")}
              >
                Light
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Data & API</CardTitle>
          <CardDescription>
            All data is served read-only from the backend API.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">API base URL</div>
              <div className="font-mono text-xs text-muted-foreground">
                {API_BASE_URL}
              </div>
            </div>
            <Badge variant="outline">read-only</Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-medium">Tracked coins</div>
              <div className="text-xs text-muted-foreground">
                Configured on the backend
              </div>
            </div>
            <div className="flex gap-1.5">
              {(coinsQ.data ?? []).map((c) => (
                <Badge key={c} variant="outline">
                  {c}
                </Badge>
              ))}
            </div>
          </div>
          <Separator />
          <Button variant="outline" onClick={handleRefresh} disabled={refreshing}>
            {refreshing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Refresh all data
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">About</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>AlphaChatter V1 Dashboard</p>
          <p>Frontend: Next.js 15 · TypeScript · Tailwind CSS · shadcn/ui · TanStack Query · Recharts</p>
          <p className="text-xs">
            The dashboard only displays backend results — no statistics are
            recomputed client-side.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}