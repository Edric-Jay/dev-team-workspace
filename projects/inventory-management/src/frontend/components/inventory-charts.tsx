"use client";

import type { Item } from "@/lib/inventory";
import type { InventoryMetrics } from "@/lib/metrics";

const ink = "#1c1915";
const brass = "#6b5344";
const track = "#efe8da";

export function InventoryCharts({
  listReady,
  items,
  metrics,
}: {
  listReady: boolean;
  items: readonly Item[];
  metrics: InventoryMetrics;
}) {
  if (!listReady || items.length === 0) {
    return (
      <section
        aria-label="Charts"
        className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]"
      >
        <h2 className="text-base font-medium tracking-tight">Charts</h2>
        <p className="mt-2 text-sm text-[#4e473e]">
          {listReady
            ? "Add items on Stock to chart this browser."
            : "The stored list cannot be charted."}
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Charts" className="grid gap-3 lg:grid-cols-5">
      <UnitsByItem items={items} average={metrics.averageUnits} />
      <StockMix metrics={metrics} />
    </section>
  );
}

function UnitsByItem({
  items,
  average,
}: {
  items: readonly Item[];
  average: number | null;
}) {
  const max = items.reduce((peak, item) => Math.max(peak, item.quantity), 0);

  return (
    <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)] lg:col-span-3">
      <h2 className="text-base font-medium tracking-tight">Units by item</h2>
      <p className="mt-1 text-sm leading-6 text-[#4e473e]">
        Each bar is that item&apos;s quantity, in stored order.
        {max > 0 ? " The mark is the average." : ""}
      </p>
      <ul className="mt-4 flex max-h-80 list-none flex-col gap-3 overflow-y-auto p-0">
          {items.map((item) => {
            const width = max === 0 ? 0 : (item.quantity / max) * 100;
            const averageAt =
              average === null || max === 0 ? null : (average / max) * 100;
            return (
              <li key={item.name} className="grid grid-cols-[minmax(0,8.5rem)_1fr_2.75rem] items-center gap-3">
                <span className="truncate text-sm font-medium" title={item.name}>
                  {item.name}
                </span>
                <div className="relative h-4">
                  <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-[#efe8da]">
                    <div
                      className="h-full rounded-full"
                      style={{ backgroundColor: ink, width: `${width}%` }}
                    />
                  </div>
                  {averageAt !== null ? (
                    <span
                      className="absolute top-1/2 h-4 w-px -translate-y-1/2 bg-[#6b5344]"
                      style={{ left: `${averageAt}%` }}
                    />
                  ) : null}
                </div>
                <span className="text-right text-sm tabular-nums">{item.quantity}</span>
              </li>
            );
          })}
        </ul>
    </article>
  );
}

function StockMix({ metrics }: { metrics: InventoryMetrics }) {
  const total = metrics.itemCount;
  const inShare = total === 0 ? 0 : metrics.inStockCount / total;
  const percent = Math.round(inShare * 100);

  return (
    <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)] lg:col-span-2">
      <h2 className="text-base font-medium tracking-tight">Stock mix</h2>
      <p className="mt-1 text-sm leading-6 text-[#4e473e]">
        Share of stored items with a quantity above zero.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        <Donut inShare={inShare} percent={percent} />
        <ul className="flex list-none flex-col gap-3 p-0">
          <Legend swatch={ink} label="In stock" value={metrics.inStockCount} />
          <Legend swatch={brass} label="Out of stock" value={metrics.outOfStockCount} />
        </ul>
      </div>
    </article>
  );
}

function Donut({ inShare, percent }: { inShare: number; percent: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const inLength = inShare * circumference;
  const outLength = circumference - inLength;

  return (
    <div className="relative size-32 shrink-0">
      <svg viewBox="0 0 120 120" className="size-full" aria-hidden="true">
        <circle cx="60" cy="60" r={radius} fill="none" stroke={track} strokeWidth="12" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={ink}
          strokeWidth="12"
          strokeDasharray={`${inLength} ${circumference - inLength}`}
          transform="rotate(-90 60 60)"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={brass}
          strokeWidth="12"
          strokeDasharray={`${outLength} ${circumference}`}
          strokeDashoffset={-inLength}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <p className="absolute inset-0 grid place-items-center text-lg font-medium tracking-tight tabular-nums">
        {percent}%
      </p>
    </div>
  );
}

function Legend({
  swatch,
  label,
  value,
}: {
  swatch: string;
  label: string;
  value: number;
}) {
  return (
    <li className="flex items-center gap-2 text-sm">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: swatch }} />
      <span className="text-[#4e473e]">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </li>
  );
}

