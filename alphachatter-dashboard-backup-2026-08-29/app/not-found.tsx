"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TopNav } from "@/components/top-nav";

export default function NotFound() {
  return (
    <div className="flex h-dvh flex-col bg-background">
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="text-center">
            <p className="text-7xl font-bold tracking-tight text-primary/30">404</p>
            <h1 className="mt-3 text-lg font-semibold">Page not found</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              The page you are looking for does not exist.
            </p>
            <Button nativeButton={false} render={<Link href="/" />} className="mt-5">
              Back to Overview
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}