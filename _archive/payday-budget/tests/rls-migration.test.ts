import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = path.join(process.cwd(), "supabase/migrations");
const sql = readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(path.join(migrationsDir, name), "utf8"))
  .join("\n");

const tables = [
  "profiles",
  "categories",
  "accounts",
  "payday_dates",
  "buckets",
  "bucket_period_settings",
  "savings_goals",
  "transactions",
  "transaction_splits",
  "saved_expenses",
  "bills",
  "bill_payments",
  "payday_plans",
];

describe("migration row level security", () => {
  it("enables RLS and ties every remaining policy to auth.uid()", () => {
    expect(sql.toLowerCase()).toContain("drop table if exists public.payday_schedules");
    expect(sql.toLowerCase()).toContain("create table public.payday_dates");
    const policies = [
      ...sql.matchAll(
        /create policy (\w+)\s+on public\.(\w+)\s+for (select|insert|update|delete)\s+to authenticated\s+([\s\S]*?);/gi,
      ),
    ].filter((match) => tables.includes(match[2]));
    expect(policies.length).toBe(tables.length * 4);

    for (const table of tables) {
      expect(sql.toLowerCase()).toContain(`alter table public.${table} enable row level security`);
      expect(sql.toLowerCase()).toContain(`revoke all on table public.${table} from anon`);
      for (const action of ["select", "insert", "update", "delete"]) {
        const policy = policies.find((match) => match[2] === table && match[3].toLowerCase() === action);
        expect(policy, `${table} ${action}`).toBeTruthy();
        expect(policy?.[4]).toContain("auth.uid()");
        expect(policy?.[4]).toContain("user_id");
      }
    }
  });

  it("does not put a service-role key in the example env", () => {
    const example = readFileSync(path.join(process.cwd(), ".env.example"), "utf8");
    expect(example).toContain("NEXT_PUBLIC_SUPABASE_URL=");
    expect(example).toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY=");
    expect(example.toLowerCase()).not.toContain("service_role");
    expect(example).not.toMatch(/eyJ[A-Za-z0-9_-]{20,}/);
  });
});
