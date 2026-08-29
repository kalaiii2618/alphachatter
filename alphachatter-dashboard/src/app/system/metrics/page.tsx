import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Pipeline Metrics · AlphaChatter",
};

export default function SystemMetricsPage() {
  return <ClientApp />;
}
