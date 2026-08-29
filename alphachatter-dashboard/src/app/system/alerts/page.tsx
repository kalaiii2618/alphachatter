import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Alerts · AlphaChatter",
};

export default function SystemAlertsPage() {
  return <ClientApp />;
}
