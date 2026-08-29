import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Reports · AlphaChatter",
};

export default function ReportsPage() {
  return <ClientApp />;
}
