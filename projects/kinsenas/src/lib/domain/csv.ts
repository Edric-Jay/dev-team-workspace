import { isValidISODate } from "./dates";
import { roundMoney } from "./money";
import { ACCEPTED_FORMATS } from "./statement-formats";
import type { TxType } from "./types";

export const CSV_HEADER = [
  "date",
  "type",
  "amount",
  "account",
  "destination_account",
  "category",
  "budget_bucket",
  "payee",
  "note",
] as const;

export type CsvLookupItem = { name: string; archived?: boolean; kind?: "income" | "expense" };

export type CsvLookup = {
  accounts: CsvLookupItem[];
  categories: CsvLookupItem[];
  buckets: CsvLookupItem[];
};

export type ParsedRow = {
  date: string;
  type: TxType;
  amount: number;
  account: string;
  destinationAccount: string | null;
  category: string | null;
  budgetBucket: string | null;
  payee: string;
  note: string;
};

export type CsvError = { row: number; message: string };

/** Items without a kind count as expense categories, which is what every category was before kinds existed. */
function ofKind(items: CsvLookupItem[], kind: "income" | "expense"): CsvLookupItem[] {
  return items.filter((item) => (item.kind ?? "expense") === kind);
}

export type CsvParseResult = { ok: true; rows: ParsedRow[] } | { ok: false; errors: CsvError[]; rows: [] };

const TYPES = new Set<TxType>(["income", "expense", "transfer"]);

export function parseCsvTable(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (character !== "\r") {
      cell += character;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function resolveName(items: CsvLookupItem[], name: string, label: string): string | null {
  const matches = items.filter((item) => item.name.trim().toLowerCase() === name.trim().toLowerCase());
  if (matches.length === 0) return `${label} "${name}" does not exist`;
  const active = matches.filter((item) => !item.archived);
  if (active.length === 0) return `${label} "${name}" is not available for a new transaction`;
  if (active.length > 1) return `${label} "${name}" matches more than one record`;
  return null;
}

export function parseCsvImport(text: string, lookup: CsvLookup): CsvParseResult {
  const table = parseCsvTable(text).filter((row, index) => {
    if (index === 0) return true;
    return row.some((cell) => cell.trim() !== "");
  });
  const errors: CsvError[] = [];
  if (table.length === 0) {
    return { ok: false, errors: [{ row: 1, message: "The file is missing its header row." }], rows: [] };
  }
  const header = table[0].map((cell) => cell.trim());
  if (header.length !== CSV_HEADER.length || header.some((cell, index) => cell !== CSV_HEADER[index])) {
    errors.push({ row: 1, message: `Header must be ${CSV_HEADER.join(",")}.` });
    errors.push({ row: 1, message: `Kinsenas reads these formats: ${ACCEPTED_FORMATS.join("; ")}.` });
  }
  if (table.length === 1) {
    errors.push({ row: 1, message: "The file has no data rows." });
  }
  const rows: ParsedRow[] = [];

  for (let index = 1; index < table.length; index += 1) {
    const cells = table[index];
    const rowNumber = index + 1;
    if (cells.length !== CSV_HEADER.length) {
      errors.push({ row: rowNumber, message: "The row does not have 9 columns." });
      continue;
    }
    const [date, type, amountText, account, destination, category, bucket, payee, note] = cells.map((cell) => cell.trim());
    const rowErrors: string[] = [];
    if (!isValidISODate(date)) rowErrors.push("date must be a real calendar date in YYYY-MM-DD form");
    if (!TYPES.has(type as TxType)) rowErrors.push("type must be income, expense, or transfer");
    if (!/^\d+(\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
      rowErrors.push("amount must be a positive decimal with at most 2 decimal places");
    }
    if (!account) rowErrors.push("account is required");
    else {
      const accountError = resolveName(lookup.accounts, account, "Account");
      if (accountError) rowErrors.push(accountError);
    }

    const txType = type as TxType;
    if (txType === "expense") {
      if (!category) rowErrors.push("expense requires a category");
      else {
        const categoryError = resolveName(ofKind(lookup.categories, "expense"), category, "Expense category");
        if (categoryError) rowErrors.push(categoryError);
      }
      if (!bucket) rowErrors.push("expense requires a budget bucket");
      else {
        const bucketError = resolveName(lookup.buckets, bucket, "Budget bucket");
        if (bucketError) rowErrors.push(bucketError);
      }
      if (destination) rowErrors.push("expense does not use a destination account");
    } else if (txType === "income") {
      if (!category) rowErrors.push("income requires a category");
      else {
        const categoryError = resolveName(ofKind(lookup.categories, "income"), category, "Income category");
        if (categoryError) rowErrors.push(categoryError);
      }
      if (bucket) rowErrors.push("income does not use a budget bucket");
      if (destination) rowErrors.push("income does not use a destination account");
    } else if (txType === "transfer") {
      if (!destination) rowErrors.push("transfer requires a destination account");
      else if (destination.toLowerCase() === account.toLowerCase()) {
        rowErrors.push("transfer destination must be a different account");
      } else {
        const destinationError = resolveName(lookup.accounts, destination, "Destination account");
        if (destinationError) rowErrors.push(destinationError);
      }
      if (category) rowErrors.push("transfer does not use a category");
      if (bucket) rowErrors.push("transfer does not use a budget bucket");
    }

    if (payee.length > 200) rowErrors.push("payee is too long");
    if (note.length > 2000) rowErrors.push("note is too long");

    if (rowErrors.length > 0) {
      errors.push({ row: rowNumber, message: rowErrors.join("; ") });
      continue;
    }

    rows.push({
      date,
      type: txType,
      amount: roundMoney(Number(amountText)),
      account,
      destinationAccount: txType === "transfer" ? destination : null,
      category: txType === "transfer" ? null : category || null,
      budgetBucket: txType === "expense" ? bucket : null,
      payee,
      note,
    });
  }

  if (errors.length > 0) return { ok: false, errors, rows: [] };
  return { ok: true, rows };
}

export function commitCsvImport<T>(parsed: { ok: boolean; rows: T[] }, write: (rows: T[]) => void): { written: number } {
  if (!parsed.ok) return { written: 0 };
  write(parsed.rows);
  return { written: parsed.rows.length };
}

function csvCell(value: string): string {
  let safe = value;
  if (/^[=+\-@\t\r]/.test(safe)) safe = `'${safe}`;
  if (/[",\n\r]/.test(safe)) return `"${safe.replaceAll('"', '""')}"`;
  return safe;
}

export function toCsv(rows: ParsedRow[]): string {
  const lines = [CSV_HEADER.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.date,
        row.type,
        row.amount.toFixed(2),
        csvCell(row.account),
        csvCell(row.destinationAccount ?? ""),
        csvCell(row.category ?? ""),
        csvCell(row.budgetBucket ?? ""),
        csvCell(row.payee),
        csvCell(row.note),
      ].join(","),
    );
  }
  return lines.join("\r\n");
}

export function sampleCsvTemplate(): string {
  return [
    CSV_HEADER.join(","),
    "2026-01-05,expense,12.50,Checking,,Groceries,Needs,Market,weekly shop",
    "2026-01-05,income,2000.00,Checking,,Salary,,Employer,Paycheck",
    "2026-01-06,transfer,25.00,Checking,Savings,,,,move to savings",
  ].join("\r\n");
}
