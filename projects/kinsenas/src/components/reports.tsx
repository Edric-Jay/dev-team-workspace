"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatMoney } from "@/lib/domain/money";
import { categoryTotals, periodIncomeSummary, type CategoryTotal } from "@/lib/domain/reports";
import type { CategoryKind, Period, WorkspaceData } from "@/lib/domain/types";
import { Badge, Button, Card, ProgressBar, SectionTitle } from "@/components/ui";
import { cn } from "@/lib/utils";

function percent(share: number) {
  return `${Math.round(share * 100)}%`;
}

/** The change from the previous period, with an arrow and words so the direction never relies on color. */
function Change({ row, kind, currency }: { row: CategoryTotal; kind: CategoryKind; currency: string }) {
  if (row.change === null) return <span className="text-xs text-muted-foreground">No previous period</span>;
  if (row.change === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <Minus aria-hidden="true" className="h-3 w-3" /> Same as last period
      </span>
    );
  }
  const up = row.change > 0;
  // More spending is the bad direction; more income is the good one.
  const good = kind === "income" ? up : !up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("amount inline-flex items-center gap-1 text-xs", good ? "text-positive" : "text-negative")}>
      <Icon aria-hidden="true" className="h-3 w-3" />
      {up ? "Up" : "Down"} {formatMoney(Math.abs(row.change), currency)} from last period
    </span>
  );
}

/** A ranked bar list: one series, one color, values written next to every bar. */
export function CategoryBars({
  rows,
  kind,
  period,
  currency,
  showChange = true,
}: {
  rows: CategoryTotal[];
  kind: CategoryKind;
  period: Period;
  currency: string;
  showChange?: boolean;
}) {
  const largest = Math.max(0, ...rows.map((row) => row.total));
  const color = kind === "income" ? "var(--positive)" : "var(--primary)";
  return (
    <ol className="grid gap-3">
      {rows.map((row) => (
        <li key={row.categoryId}>
          <Link
            href={`/transactions?category=${row.categoryId}&from=${period.start}&through=${period.end}`}
            className="grid gap-1.5 rounded-lg p-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex min-w-0 items-baseline gap-2 text-sm">
              <span className="min-w-0 flex-1 truncate font-medium">
                {row.name}
                {row.archived ? <span className="text-muted-foreground"> (archived)</span> : null}
              </span>
              <span className="amount font-medium">{formatMoney(row.total, currency)}</span>
              <span className="w-10 text-right text-xs text-muted-foreground">{percent(row.share)}</span>
            </span>
            <ProgressBar percent={largest > 0 ? (row.total / largest) * 100 : 0} color={color} />
            {showChange ? <Change row={row} kind={kind} currency={currency} /> : null}
          </Link>
        </li>
      ))}
    </ol>
  );
}

export function CategoryBreakdownCard({ data, period }: { data: WorkspaceData; period: Period }) {
  const [kind, setKind] = useState<CategoryKind>("expense");
  const totals = categoryTotals(data, period, kind);
  const label = kind === "expense" ? "Expenses" : "Income";
  return (
    <Card aria-labelledby="by-category-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SectionTitle id="by-category-title">By category</SectionTitle>
        <div role="group" aria-label="Show" className="inline-flex rounded-xl bg-surface-muted p-1">
          {(["expense", "income"] as const).map((value) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={kind === value ? "default" : "ghost"}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
            >
              {value === "expense" ? "Expenses" : "Income"}
            </Button>
          ))}
        </div>
      </div>
      <p className="amount mt-1 text-xs text-muted-foreground">
        {label} this period: {formatMoney(totals.total, data.currency)}
      </p>
      <div className="mt-4">
        {totals.rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No {label.toLowerCase()} in this period or the one before.</p>
        ) : (
          <CategoryBars rows={totals.rows} kind={kind} period={period} currency={data.currency} />
        )}
      </div>
    </Card>
  );
}

export function TakeHomeCard({ data, period, titleId }: { data: WorkspaceData; period: Period; titleId: string }) {
  const summary = periodIncomeSummary(data, period);
  const difference = summary.difference;
  return (
    <Card aria-labelledby={titleId}>
      <div className="flex items-center justify-between gap-2">
        <SectionTitle id={titleId}>Take-home</SectionTitle>
        {difference === null ? (
          <Badge>No plan</Badge>
        ) : difference >= 0 ? (
          <Badge tone="positive">At or above plan</Badge>
        ) : (
          <Badge tone="negative">Below plan</Badge>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Planned</dt>
          <dd className="amount font-medium">{summary.planned === null ? "—" : formatMoney(summary.planned, data.currency)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Received</dt>
          <dd className="amount font-medium">{formatMoney(summary.actual, data.currency)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Difference</dt>
          <dd className={cn("amount font-medium", difference !== null && difference < 0 && "text-negative", difference !== null && difference > 0 && "text-positive")}>
            {difference === null ? "—" : formatMoney(difference, data.currency, difference === 0 ? "auto" : "always")}
          </dd>
        </div>
      </dl>
      {summary.planned === null ? (
        <Button asChild variant="soft" className="mt-3">
          <Link href="/budgets#plan">Set plan</Link>
        </Button>
      ) : null}
      {summary.byCategory.length > 0 ? (
        <div className="mt-4">
          <h3 className="mb-2 text-xs font-medium text-muted-foreground">Income by category</h3>
          <CategoryBars rows={summary.byCategory} kind="income" period={period} currency={data.currency} showChange={false} />
        </div>
      ) : null}
    </Card>
  );
}
