/* Server-safe shared coin metadata (no "use client" — importable
   from both server components and client components). */

export const COIN_META: Record<string, { name: string; color: string }> = {
  BTC: { name: "Bitcoin", color: "#f7931a" },
  ETH: { name: "Ethereum", color: "#8b5cf6" },
  SOL: { name: "Solana", color: "#14b8a6" },
  XRP: { name: "XRP", color: "#f43f5e" },
  DOGE: { name: "Dogecoin", color: "#eab308" },
};

export const COIN_SYMBOLS = Object.keys(COIN_META);

export function isTrackedCoin(symbol: string): boolean {
  return symbol.toUpperCase() in COIN_META;
}
