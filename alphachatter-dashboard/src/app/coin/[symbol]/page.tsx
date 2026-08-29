import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientApp } from "@/components/dashboard/client-app";
import { isTrackedCoin } from "@/lib/coins";

export const metadata: Metadata = {
  title: "Coin Detail · AlphaChatter",
};

export default async function CoinPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol } = await params;
  if (!isTrackedCoin(symbol)) notFound();
  return <ClientApp />;
}
