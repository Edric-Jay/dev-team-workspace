"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { formatDisplayDate } from "@/lib/domain/dates";
import { formatMoney } from "@/lib/domain/money";
import { periodReport, type CategoryTotals } from "@/lib/domain/reports";
import type { WorkspaceData } from "@/lib/domain/types";
import { PageGate } from "@/components/screens";
import { Button, Card, SectionTitle } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";

const STATE_LABELS = { unpaid: "Unpaid", partly: "Partly paid", paid: "Paid", skipped: "Skipped" } as const;

function Money({ value, currency, sign = "auto" }: { value: number; currency: string; sign?: "auto" | "always" }) {
  return <span className="amount">{formatMoney(value, currency, sign)}</span>;
}

function CategoryTable({ id, title, totals, currency, period }: { id: string; title: string; totals: CategoryTotals; currency: string; period?: { start: string; end: string } }) {
  const rows = totals.rows.filter((row) => row.total > 0);
  return (
    <Card aria-labelledby={id} className="break-inside-avoid">
      <SectionTitle id={id}>{title}</SectionTitle>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">None in this period.</p>
      ) : (
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="py-1 font-medium">Category</th>
              <th scope="col" className="py-1 text-right font-medium">Amount</th>
              <th scope="col" className="py-1 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.categoryId} className="border-t border-border">
                <th scope="row" className="py-1.5 text-left font-normal">
                  {period ? (
                    <Link className="underline-offset-2 hover:underline print:no-underline" href={`/transactions?category=${row.categoryId}&from=${period.start}&through=${period.end}`}>{row.name}</Link>
                  ) : row.name}
                  {row.archived ? " (archived)" : ""}
                </th>
                <td className="py-1.5 text-right"><Money value={row.total} currency={currency} /></td>
                <td className="py-1.5 text-right text-muted-foreground">{Math.round(row.share * 100)}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border font-medium">
              <th scope="row" className="py-1.5 text-left">Total</th>
              <td className="py-1.5 text-right"><Money value={totals.total} currency={currency} /></td>
              <td />
            </tr>
          </tfoot>
        </table>
      )}
    </Card>
  );
}

function Report({ data }: { data: WorkspaceData }) {
  const workspace = useWorkspace();
  const period = workspace.period;
  if (!period) {
    return (
      <Card>
        <p className="text-sm">Set the paydays for a period to see its report.</p>
      </Card>
    );
  }
  const report = periodReport(data, period);
  const currency = data.currency;
  return (
    <div className="grid gap-4 print:gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button asChild variant="ghost">
          <Link href="/settings"><ArrowLeft aria-hidden="true" /> Settings</Link>
        </Button>
        <Button type="button" onClick={() => window.print()}><Printer aria-hidden="true" /> Print / Save as PDF</Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Payday period {formatDisplayDate(period.start)} – {formatDisplayDate(period.end)} · {currency}
      </p>
      <Card aria-labelledby="report-summary" className="break-inside-avoid">
        <SectionTitle id="report-summary">Summary</SectionTitle>
        <dl className="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">Income</dt><dd><Money value={report.cashFlow.income} currency={currency} /></dd></div>
          <div><dt className="text-xs text-muted-foreground">Expenses</dt><dd><Money value={report.cashFlow.expenses} currency={currency} /></dd></div>
          <div><dt className="text-xs text-muted-foreground">Net</dt><dd className="font-medium"><Money value={report.cashFlow.net} currency={currency} sign={report.cashFlow.net === 0 ? "auto" : "always"} /></dd></div>
          <div>
            <dt className="text-xs text-muted-foreground">Planned take-home</dt>
            <dd>{report.takeHome.planned === null ? "No plan" : <Money value={report.takeHome.planned} currency={currency} />}</dd>
          </div>
        </dl>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
        <CategoryTable id="report-income" title="Income by category" totals={report.income} currency={currency} period={period} />
        <CategoryTable id="report-expenses" title="Expenses by category" totals={report.expenses} currency={currency} period={period} />
      </div>
      <Card aria-labelledby="report-buckets" className="break-inside-avoid">
        <SectionTitle id="report-buckets">Budget buckets</SectionTitle>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="py-1 font-medium">Bucket</th>
              <th scope="col" className="py-1 text-right font-medium">Limit</th>
              <th scope="col" className="py-1 text-right font-medium">Rollover in</th>
              <th scope="col" className="py-1 text-right font-medium">Spent</th>
              <th scope="col" className="py-1 text-right font-medium">Left</th>
            </tr>
          </thead>
          <tbody>
            {report.buckets.map((row) => (
              <tr key={row.bucketId} className="border-t border-border">
                <th scope="row" className="py-1.5 text-left font-normal">{row.name}</th>
                <td className="py-1.5 text-right"><Money value={row.limit} currency={currency} /></td>
                <td className="py-1.5 text-right"><Money value={row.incoming} currency={currency} /></td>
                <td className="py-1.5 text-right"><Money value={row.spent} currency={currency} /></td>
                <td className={row.remaining < 0 ? "py-1.5 text-right text-negative" : "py-1.5 text-right"}>
                  <Money value={row.remaining} currency={currency} />{row.remaining < 0 ? " over" : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card aria-labelledby="report-bills" className="break-inside-avoid">
        <SectionTitle id="report-bills">Bills due this period</SectionTitle>
        {report.bills.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No bills were due.</p>
        ) : (
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="py-1 font-medium">Due</th>
                <th scope="col" className="py-1 font-medium">Bill</th>
                <th scope="col" className="py-1 font-medium">Status</th>
                <th scope="col" className="py-1 text-right font-medium">Paid</th>
                <th scope="col" className="py-1 text-right font-medium">Expected</th>
              </tr>
            </thead>
            <tbody>
              {report.bills.map((row) => (
                <tr key={`${row.billId}-${row.date}`} className="border-t border-border">
                  <td className="py-1.5">{formatDisplayDate(row.date)}</td>
                  <th scope="row" className="py-1.5 text-left font-normal">{row.name}</th>
                  <td className="py-1.5">{STATE_LABELS[row.state]}</td>
                  <td className="py-1.5 text-right"><Money value={row.paid} currency={currency} /></td>
                  <td className="py-1.5 text-right"><Money value={row.expected} currency={currency} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {report.debts.length > 0 ? (
        <Card aria-labelledby="report-debts" className="break-inside-avoid">
          <SectionTitle id="report-debts">Debts and installments</SectionTitle>
          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="py-1 font-medium">Debt</th>
                <th scope="col" className="py-1 text-right font-medium">Owed</th>
                <th scope="col" className="py-1 text-right font-medium">Repaid</th>
                <th scope="col" className="py-1 text-right font-medium">Remaining</th>
              </tr>
            </thead>
            <tbody>
              {report.debts.map((row) => (
                <tr key={row.billId} className="border-t border-border">
                  <th scope="row" className="py-1.5 text-left font-normal">{row.name}{row.paidOff ? " (paid off)" : ""}</th>
                  <td className="py-1.5 text-right"><Money value={row.principal} currency={currency} /></td>
                  <td className="py-1.5 text-right"><Money value={row.paid} currency={currency} /></td>
                  <td className="py-1.5 text-right"><Money value={row.remaining} currency={currency} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">Balances are as of today, not the end of this period.</p>
        </Card>
      ) : null}
    </div>
  );
}

export function ReportScreen() {
  return (
    <PageGate title="Period report" showPeriod>
      {(data) => <Report data={data} />}
    </PageGate>
  );
}
