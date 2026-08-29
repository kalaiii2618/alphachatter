import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Analysis History · AlphaChatter",
};

export default function AnalysisPage() {
  return <ClientApp />;
}
