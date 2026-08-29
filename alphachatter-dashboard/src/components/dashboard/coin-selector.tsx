"use client";

import * as React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { coinName } from "./primitives";

export function CoinSelector({
  coins,
  value,
  onChange,
  className,
}: {
  coins?: string[];
  value: string;
  onChange: (symbol: string) => void;
  className?: string;
}) {
  const list = coins?.length ? coins : ["BTC", "ETH", "SOL", "XRP", "DOGE"];
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className={className} aria-label="Select coin">
        <SelectValue placeholder="Select coin" />
      </SelectTrigger>
      <SelectContent>
        {list.map((c) => (
          <SelectItem key={c} value={c}>
            <span className="numeric font-semibold">{c}</span>
            <span className="ml-2 text-muted-foreground">{coinName(c)}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
