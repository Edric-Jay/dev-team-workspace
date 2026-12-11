"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { AppShell } from "@/components/app-shell";
import { InventoryCharts } from "@/components/inventory-charts";
import { listItems, type InventoryError, type Item } from "@/lib/inventory";
import { INVENTORY_ERROR_MESSAGE } from "@/lib/messages";
import {
  formatAverage,
  inventoryMetrics,
  type InventoryMetrics,
} from "@/lib/metrics";

const emptyMetrics = inventoryMetrics([]);

export default function DashboardPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<InventoryError | null>(null);
  const [listReady, setListReady] = useState(false);

  useEffect(() => {
    const result = listItems();
    if (result.ok) {
      setItems(result.items);
      setError(null);
      setListReady(true);
      return;
    }
    setItems([]);
    setError(result.error);
    setListReady(false);
  }, []);

  const metrics = listReady ? inventoryMetrics(items) : emptyMetrics;

  return (
    <MotionConfig reducedMotion="user">
      <AppShell>
        <a
          href="#dashboard"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-md focus:bg-[#1a1814] focus:px-3 focus:py-2 focus:text-sm focus:text-[#f3efe6]"
        >
          Skip to dashboard
        </a>
        <header className="border-b border-[#e4dccb] px-5 py-6 md:px-10 md:py-8">
          <p className="text-[11px] font-medium tracking-[0.16em] text-[#5e564c] uppercase">
            Overview
          </p>
          <h1 className="mt-2 text-[1.75rem] leading-none font-medium tracking-[-0.03em]">
            Dashboard
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#4e473e]">
            Counts from the items stored in this browser.
          </p>
        </header>
        <main
          id="dashboard"
          className="flex flex-1 flex-col gap-6 px-5 py-6 md:px-10 md:py-8"
        >
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-[#e7c8c2] bg-[#f8ece8] px-4 py-3 text-sm text-[#7a2e2e]"
            >
              {INVENTORY_ERROR_MESSAGE[error]}
            </p>
          ) : null}
          <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Metric label="Items" value={figure(listReady, metrics.itemCount)} />
            <Metric
              label="Units on hand"
              value={figure(listReady, metrics.unitsOnHand)}
            />
            <Metric
              label="In stock"
              value={figure(listReady, metrics.inStockCount)}
            />
            <Metric
              label="Out of stock"
              value={figure(listReady, metrics.outOfStockCount)}
            />
          </section>
          <InventoryCharts listReady={listReady} items={items} metrics={metrics} />
          <section className="grid gap-3 lg:grid-cols-3">
            <Extreme
              label="Highest on hand"
              item={listReady ? metrics.highest : null}
            />
            <Extreme
              label="Lowest on hand"
              item={listReady ? metrics.lowest : null}
            />
            <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
              <h2 className="text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase">
                Average units
              </h2>
              <p className="mt-2 text-3xl font-medium tracking-[-0.04em] tabular-nums">
                {listReady && metrics.averageUnits !== null
                  ? formatAverage(metrics.averageUnits)
                  : "—"}
              </p>
            </article>
          </section>
          <section
            aria-label="At zero"
            className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]"
          >
            <h2 className="text-base font-medium tracking-tight">At zero</h2>
            <AtZero
              listReady={listReady}
              itemCount={metrics.itemCount}
              outOfStock={metrics.outOfStock}
            />
          </section>
        </main>
      </AppShell>
    </MotionConfig>
  );
}

function figure(listReady: boolean, value: number): string {
  return listReady ? String(value) : "—";
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
      <h2 className="text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase">
        {label}
      </h2>
      <p className="mt-2 text-3xl font-medium tracking-[-0.04em] tabular-nums">
        {value}
      </p>
    </article>
  );
}

function Extreme({ label, item }: { label: string; item: Item | null }) {
  const headingId = label.toLowerCase().replaceAll(" ", "-");
  return (
    <article
      aria-labelledby={headingId}
      className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]"
    >
      <h2
        id={headingId}
        className="text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase"
      >
        {label}
      </h2>
      {item ? (
        <p className="mt-2 text-lg font-medium tracking-tight break-words">
          <span>{item.name}</span>
          <span className="mt-1 block text-3xl tracking-[-0.04em] tabular-nums">
            {item.quantity}
          </span>
        </p>
      ) : (
        <p className="mt-2 text-3xl font-medium tracking-[-0.04em] tabular-nums">
          —
        </p>
      )}
    </article>
  );
}

function AtZero({
  listReady,
  itemCount,
  outOfStock,
}: {
  listReady: boolean;
  itemCount: number;
  outOfStock: Item[];
}) {
  if (!listReady) {
    return (
      <p className="mt-2 text-sm text-[#4e473e]">
        The stored list cannot be counted.
      </p>
    );
  }
  if (itemCount === 0) {
    return (
      <p className="mt-2 text-sm text-[#4e473e]">
        Nothing is stored in this browser yet.
      </p>
    );
  }
  if (outOfStock.length === 0) {
    return (
      <p className="mt-2 text-sm text-[#4e473e]">
        Every stored item has a quantity above zero.
      </p>
    );
  }
  return (
    <ul className="mt-3 flex list-none flex-col gap-2 p-0">
      {outOfStock.map((item) => (
        <motion.li
          key={item.name}
          className="flex items-baseline justify-between gap-4 border-b border-[#efe8da] py-2 last:border-b-0"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
        >
          <span className="font-medium break-words">{item.name}</span>
          <span className="tabular-nums">{item.quantity}</span>
        </motion.li>
      ))}
    </ul>
  );
}
