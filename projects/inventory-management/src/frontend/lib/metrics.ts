import type { Item } from "@/lib/inventory";

export type InventoryMetrics = {
  itemCount: number;
  unitsOnHand: number;
  inStockCount: number;
  outOfStockCount: number;
  averageUnits: number | null;
  highest: Item | null;
  lowest: Item | null;
  outOfStock: Item[];
};

export function inventoryMetrics(items: readonly Item[]): InventoryMetrics {
  if (items.length === 0) {
    return {
      itemCount: 0,
      unitsOnHand: 0,
      inStockCount: 0,
      outOfStockCount: 0,
      averageUnits: null,
      highest: null,
      lowest: null,
      outOfStock: [],
    };
  }

  let unitsOnHand = 0;
  let inStockCount = 0;
  let highest = items[0];
  let lowest = items[0];
  const outOfStock: Item[] = [];

  for (const item of items) {
    unitsOnHand += item.quantity;
    if (item.quantity === 0) {
      outOfStock.push(item);
    } else {
      inStockCount += 1;
    }
    if (item.quantity > highest.quantity) {
      highest = item;
    }
    if (item.quantity < lowest.quantity) {
      lowest = item;
    }
  }

  return {
    itemCount: items.length,
    unitsOnHand,
    inStockCount,
    outOfStockCount: outOfStock.length,
    averageUnits: unitsOnHand / items.length,
    highest,
    lowest,
    outOfStock,
  };
}

export function formatAverage(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}
