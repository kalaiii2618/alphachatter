"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COINS, COIN_NAMES } from "@/lib/navigation";
import { useRouter } from "next/navigation";

export function CoinSelector({
  value,
  onValueChange,
}: {
  value?: string;
  onValueChange?: (coin: string) => void;
}) {
  const router = useRouter();

  const handleChange = (coin: string | null) => {
    if (!coin) return;
    if (onValueChange) {
      onValueChange(coin);
    } else {
      router.push(`/coin/${coin}`);
    }
  };

  return (
    <Select value={value} onValueChange={handleChange}>
      <SelectTrigger className="w-[140px]" aria-label="Select coin">
        <SelectValue placeholder="Select coin">
          {(val: string | null) => (val ? val : "Select coin")}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {COINS.map((coin) => (
          <SelectItem key={coin} value={coin}>
            <span className="flex items-center gap-2">
              <span className="font-medium">{coin}</span>
              <span className="text-xs text-muted-foreground">
                {COIN_NAMES[coin]}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}