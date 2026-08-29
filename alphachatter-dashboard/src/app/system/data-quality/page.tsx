import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Data Quality · AlphaChatter",
};

export default function SystemDataQualityPage() {
  return <ClientApp />;
}
