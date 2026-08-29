import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "System Health · AlphaChatter",
};

export default function SystemHealthPage() {
  return <ClientApp />;
}
