import type { Metadata } from "next";
import { ClientApp } from "@/components/dashboard/client-app";

export const metadata: Metadata = {
  title: "Settings · AlphaChatter",
};

export default function SettingsPage() {
  return <ClientApp />;
}
