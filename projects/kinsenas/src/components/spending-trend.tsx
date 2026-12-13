"use client";

import Link from "next/link";
import { useState } from "react";
import { Card, SectionTitle } from "@/components/ui";
import { formatDisplayDate } from "@/lib/domain/dates";
import { currencySymbol, formatMoney } from "@/lib/domain/money";
import { paydayTrend } from "@/lib/domain/trend";
import type { Period, WorkspaceData } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const W = 320;
const H = 140;
const PAD = { top: 16, right: 12, bottom: 22, left: 12 };

function shortRange(period: Period) {
  return formatDisplayDate(period.start).replace(/,?\s*\d{4}$/, "");
}

function compact(amount: number, currency: string) {
  const symbol = currencySymbol(currency);
  return amount >= 1000 ? `${symbol}${(Math.round(amount / 100) / 10).toLocaleString("en-US")}k` : `${symbol}${Math.round(amount).toLocaleString("en-US")}`;
}

/**
 * Spending per payday period, one line (a single series, so no legend). The latest and the hovered or focused
 * point are labelled; every point is a link to its transactions and the table below lists all values.
 */
export function SpendingTrendCard({ data, period }: { data: WorkspaceData; period: Period }) {
  const points = paydayTrend(data, period, 6);
  const [active, setActive] = useState<number | null>(null);
  if (points.length < 2) return null;
  const max = Math.max(1, ...points.map((point) => point.expenses));
  const x = (index: number) => PAD.left + (index * (W - PAD.left - PAD.right)) / (points.length - 1);
  const y = (value: number) => PAD.top + (1 - value / max) * (H - PAD.top - PAD.bottom);
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(point.expenses).toFixed(1)}`).join(" ");
  const last = points[points.length - 1];
  const previous = points[points.length - 2];
  const average = points.slice(0, -1).reduce((sum, point) => sum + point.expenses, 0) / (points.length - 1);
  const shown = active ?? points.length - 1;
  const change = last.expenses - previous.expenses;

  return (
    <Card aria-labelledby="trend-title">
      <SectionTitle id="trend-title">Spending per payday</SectionTitle>
      <p className="mt-0.5 text-xs text-muted-foreground">
        This period {formatMoney(last.expenses, data.currency)}, {change === 0 ? "the same as" : `${formatMoney(Math.abs(change), data.currency)} ${change > 0 ? "more than" : "less than"}`} the one before.
        {points.length > 2 ? ` The ${points.length - 1} before it averaged ${formatMoney(average, data.currency)} (dashed line).` : ""}
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full overflow-visible" role="img" aria-label="Spending per payday period; values are in the table below.">
        {/* Recessive baseline and average guide. */}
        <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke="var(--border)" strokeWidth={1} />
        {points.length > 2 ? <line x1={PAD.left} x2={W - PAD.right} y1={y(average)} y2={y(average)} stroke="var(--border-strong)" strokeWidth={1} strokeDasharray="3 3" /> : null}
        <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((point, index) => (
          <g key={point.period.start}>
            <circle cx={x(index)} cy={y(point.expenses)} r={index === shown ? 5 : 4} fill="var(--accent)" stroke="var(--surface)" strokeWidth={2} />
            <text x={x(index)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">{shortRange(point.period)}</text>
            {/* A hit target much larger than the mark. */}
            <Link
              href={`/transactions?type=expense&from=${point.period.start}&through=${point.period.end}`}
              aria-label={`${formatDisplayDate(point.period.start)} to ${formatDisplayDate(point.period.end)}: ${formatMoney(point.expenses, data.currency)} spent`}
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
            >
              <rect x={x(index) - 22} y={0} width={44} height={H - PAD.bottom} fill="transparent" />
            </Link>
          </g>
        ))}
        <text
          x={Math.min(W - PAD.right, Math.max(PAD.left, x(shown)))}
          y={Math.max(10, y(points[shown].expenses) - 10)}
          textAnchor={shown === 0 ? "start" : shown === points.length - 1 ? "end" : "middle"}
          className="amount fill-foreground text-[11px] font-semibold"
        >
          {compact(points[shown].expenses, data.currency)}
        </text>
      </svg>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-muted-foreground">Show as a table</summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th scope="col" className="py-1 font-medium">Payday period</th>
              <th scope="col" className="py-1 text-right font-medium">Spent</th>
              <th scope="col" className="py-1 text-right font-medium">Income</th>
            </tr>
          </thead>
          <tbody>
            {points.map((point, index) => (
              <tr key={point.period.start} className={cn("border-t border-border", index === points.length - 1 && "font-medium")}>
                <th scope="row" className="py-1 text-left font-normal">{formatDisplayDate(point.period.start)} – {formatDisplayDate(point.period.end)}</th>
                <td className="amount py-1 text-right">{formatMoney(point.expenses, data.currency)}</td>
                <td className="amount py-1 text-right">{formatMoney(point.income, data.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}
