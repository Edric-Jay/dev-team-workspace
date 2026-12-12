import { describe, expect, it } from "vitest";
import { commitCsvImport, parseCsvImport, type CsvLookup } from "../lib/domain/csv";

const lookup: CsvLookup = {
  accounts: [{ name: "Checking" }, { name: "Savings" }],
  categories: [{ name: "Groceries" }, { name: "Other" }],
  buckets: [{ name: "Groceries" }],
};

const header = "date,type,amount,account,destination_account,category,budget_bucket,payee,note";

describe("csv import", () => {
  it("writes nothing when any data row is malformed or names a missing account", () => {
    const malformed = parseCsvImport(
      `${header}\n2026-01-05,expense,12.50,Checking,,Groceries,Groceries,Market,shop\nbad-date,expense,12.50,Checking,,Groceries,Groceries,Market,shop`,
      lookup,
    );
    const missingAccount = parseCsvImport(
      `${header}\n2026-01-05,expense,12.50,Missing,,Groceries,Groceries,Market,shop`,
      lookup,
    );

    for (const parsed of [malformed, missingAccount]) {
      const written: unknown[] = [];
      const result = commitCsvImport(parsed, (rows) => written.push(...rows));
      expect(parsed.ok).toBe(false);
      expect(result.written).toBe(0);
      expect(written).toEqual([]);
    }
  });

  it("keeps payee text as data", () => {
    const parsed = parseCsvImport(
      `${header}\n2026-01-05,expense,12.50,Checking,,Groceries,Groceries,=1+1,note`,
      lookup,
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.rows[0]?.payee).toBe("=1+1");
  });
});
