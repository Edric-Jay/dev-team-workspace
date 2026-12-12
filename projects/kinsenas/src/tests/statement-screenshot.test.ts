import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { looksLikeMariApp, parseMariAppWords, type ScreenWord } from "../lib/domain/statement-screenshot";
import { payeesMatch, planStatementImport } from "../lib/domain/statement-import";
import { isGreenText, keepTileWords, tilesFor } from "../lib/ocr/tiles";
import { OCR_VERSION } from "../lib/ocr/read-screenshot";
import type { Transaction, WorkspaceData } from "../lib/domain/types";

// Every word below is made up; only the layout follows the MariBank app's transaction list.
const CHAR = 13;
const HEIGHT = 28;

/** Words of `text` laid left to right from x (or ending at `right`), all on one line. */
function words(text: string, y: number, options: { x?: number; right?: number; page?: number; green?: boolean | null; confidence?: number } = {}): ScreenWord[] {
  const parts = text.split(" ");
  const total = parts.reduce((sum, part) => sum + part.length * CHAR, 0) + (parts.length - 1) * 10;
  let x = options.right !== undefined ? options.right - total : (options.x ?? 150);
  return parts.map((part) => {
    const word: ScreenWord = { text: part, x0: x, y0: y, x1: x + part.length * CHAR, y1: y + HEIGHT, confidence: options.confidence ?? 92, page: options.page ?? 0 };
    if (/\d[.,]\d{2}$/.test(part)) word.green = options.green ?? null;
    x += part.length * CHAR + 10;
    return word;
  });
}

type Item = { payee: string; amount: string; kind: string; date: string; right?: string; green?: boolean | null; confidence?: number; page?: number };

/** One list item at y: an icon, payee and amount, kind (and an optional right note), then the date line. */
function item(y: number, entry: Item): ScreenWord[] {
  const page = entry.page ?? 0;
  return [
    ...words("@", y + 20, { x: 30, page }),
    ...words(entry.payee, y, { page }),
    ...words(entry.amount, y, { right: 1040, page, green: entry.green, confidence: entry.confidence }),
    ...words(entry.kind, y + 36, { page }),
    ...(entry.right ? words(entry.right, y + 36, { right: 1040, page }) : []),
    ...words(entry.date, y + 72, { page }),
  ];
}

const chrome = [...words("Transaction History", 40, { x: 120 }), ...words("Show interests", 160, { x: 60 }), ...words("December 2026", 220, { x: 40 })];

describe("MariBank app screenshot", () => {
  const screen = [
    ...chrome,
    ...item(280, { payee: "SAMPLE STREAMING SER...", amount: "-PHP 1,234.56", kind: "MariCard Debit", right: "USD 21.00", date: "12 Dec 2026, 13:29", green: false }),
    ...item(420, { payee: "Savings Interest", amount: "+PHP 0.42", kind: "Interest", date: "12 Dec 2026, 02:32", green: true }),
    ...item(560, { payee: "SAMPLE RIDES", amount: "-PHP 300.00", kind: "MariCard Debit", right: "Cancelled", date: "11 Dec 2026, 22:44", green: false }),
    ...item(700, { payee: "AL****N C.", amount: "+PHP 2,500.00", kind: "Transfer", date: "10 Dec 2026, 09:05", green: true }),
  ];

  it("is recognised", () => {
    expect(looksLikeMariApp(screen)).toBe(true);
    expect(looksLikeMariApp(words("Some other app 12 apples", 100))).toBe(false);
  });

  it("reads payee, amount, direction, kind and date, and skips cancelled items", () => {
    const parse = parseMariAppWords(screen);
    expect(parse.errors).toEqual([]);
    expect(parse.cancelled).toBe(1);
    expect(parse.rows.map(({ date, type, amount, payee, note }) => ({ date, type, amount, payee, note }))).toEqual([
      { date: "2026-12-12", type: "expense", amount: 1234.56, payee: "SAMPLE STREAMING SER", note: "MariCard Debit · 13:29" },
      { date: "2026-12-12", type: "income", amount: 0.42, payee: "Savings Interest", note: "Interest · 02:32" },
      { date: "2026-12-10", type: "income", amount: 2500, payee: "AL****N C.", note: "Transfer · 09:05" },
    ]);
  });

  it("uses the colour when the sign is not read, and the sign when the colour is not", () => {
    const parse = parseMariAppWords([
      ...item(100, { payee: "Client A", amount: "PHP 50.00", kind: "Transfer", date: "05 Dec 2026, 10:00", green: true }),
      ...item(240, { payee: "Shop B", amount: "-PHP 20.00", kind: "MariCard Debit", date: "05 Dec 2026, 11:00", green: null }),
    ]);
    expect(parse.rows.map((row) => row.type)).toEqual(["income", "expense"]);
  });

  it("leaves out an item whose direction can't be told, and flags rows to check", () => {
    const parse = parseMariAppWords([
      ...item(100, { payee: "Mystery", amount: "PHP 50.00", kind: "Transfer", date: "05 Dec 2026, 10:00", green: null }),
      ...item(240, { payee: "Blurry", amount: "-PHP 75.00", kind: "Payment", date: "05 Dec 2026, 11:00", green: false, confidence: 40 }),
      ...item(380, { payee: "Mixed", amount: "+PHP 9.00", kind: "Payment", date: "05 Dec 2026, 12:00", green: false }),
    ]);
    expect(parse.errors).toHaveLength(1);
    expect(parse.errors[0].message).toMatch(/money in or out/);
    expect(parse.rows[0].check).toMatch(/hard to read/);
    expect(parse.rows[1]).toMatchObject({ type: "expense" });
    expect(parse.rows[1].check).toMatch(/sign and the colour disagree/);
  });

  it("forgives common OCR slips in dates and amounts", () => {
    const parse = parseMariAppWords([
      ...item(100, { payee: "Shop C", amount: "-PHP 1.469,06", kind: "MariCard Debit", date: "09 0ec 2026 16:31", green: false }),
      ...item(240, { payee: "Shop D", amount: "—PHF 12.50", kind: "MariCard Debit", date: "08 Dec 2026, 20.39", green: null }),
    ]);
    expect(parse.errors).toEqual([]);
    expect(parse.rows.map(({ date, amount, type }) => ({ date, amount, type }))).toEqual([
      { date: "2026-12-09", amount: 1469.06, type: "expense" },
      { date: "2026-12-08", amount: 12.5, type: "expense" },
    ]);
  });

  it("counts an item once when two overlapping screenshots both show it", () => {
    const shared = { payee: "Shop E", amount: "-PHP 99.00", kind: "MariCard Debit", date: "07 Dec 2026, 08:00", green: false };
    const parse = parseMariAppWords([
      ...item(100, { ...shared, page: 0 }),
      ...item(100, { ...shared, page: 1 }),
      ...item(240, { payee: "Shop F", amount: "-PHP 5.00", kind: "MariCard Debit", date: "06 Dec 2026, 08:00", green: false, page: 1 }),
      ...item(380, { payee: "Shop G", amount: "-PHP 7.00", kind: "MariCard Debit", right: "Cancelled", date: "05 Dec 2026, 08:00", green: false, page: 1 }),
      ...item(240, { payee: "Shop G", amount: "-PHP 7.00", kind: "MariCard Debit", right: "Cancelled", date: "05 Dec 2026, 08:00", green: false, page: 2 }),
    ]);
    expect(parse.overlap).toBe(1);
    expect(parse.cancelled).toBe(1);
    expect(parse.rows.map((row) => row.payee)).toEqual(["Shop E", "Shop F"]);
  });
});

describe("tiles", () => {
  it("splits a tall image into overlapping tiles that cover it", () => {
    expect(tilesFor(1000)).toEqual([{ index: 0, top: 0, bottom: 1000 }]);
    const tiles = tilesFor(3000, 1400, 160);
    expect(tiles.map((tile) => [tile.top, tile.bottom])).toEqual([[0, 1400], [1240, 2640], [2480, 3000]]);
  });

  it("keeps a word read by two tiles once", () => {
    const tiles = tilesFor(3000, 1400, 160);
    // A word at y 1300-1330 in the image: tile 0 sees it at 1300, tile 1 at 60 (1300 - 1240).
    const fromFirst = keepTileWords([{ x0: 0, y0: 1300, x1: 10, y1: 1330 }], tiles[0], tiles, 160);
    const fromSecond = keepTileWords([{ x0: 0, y0: 60, x1: 10, y1: 90 }], tiles[1], tiles, 160);
    expect(fromFirst.length + fromSecond.length).toBe(1);
    expect([...fromFirst, ...fromSecond][0]).toMatchObject({ y0: 1300 });
  });
});

describe("amount colour", () => {
  function block(ink: [number, number, number], inkShare: number): Uint8ClampedArray {
    const width = 20;
    const height = 10;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const inside = x > 2 && x < 17 && y > 1 && y < 8 && (x + y) % Math.round(1 / inkShare) === 0;
        const [r, g, b] = inside ? ink : [255, 255, 255];
        pixels.set([r, g, b, 255], (y * width + x) * 4);
      }
    }
    return pixels;
  }

  it("tells green text from dark text, and says nothing for a blank block", () => {
    expect(isGreenText(block([30, 160, 80], 0.5), 20, 10)).toBe(true);
    expect(isGreenText(block([20, 20, 25], 0.5), 20, 10)).toBe(false);
    expect(isGreenText(block([255, 255, 255], 0.5), 20, 10)).toBeNull();
  });
});

describe("cut-off and masked payees", () => {
  it("match the full name", () => {
    expect(payeesMatch("SAMPLE STREAMING SER...", "Sample Streaming Service Monthly")).toBe(true);
    expect(payeesMatch("SAMPLE STREAMING SER…", "Sample Streaming Service")).toBe(true);
    expect(payeesMatch("AL****N C.", "ALLAN C.")).toBe(true);
    expect(payeesMatch("ALLAN C.", "AL****N C.")).toBe(true);
    expect(payeesMatch("Shop", "Shopping Mall")).toBe(true);
    expect(payeesMatch("Sho", "Shopping Mall")).toBe(false);
    expect(payeesMatch("Sample Grocer", "Other Grocer")).toBe(false);
  });

  it("make a screenshot row a duplicate of the same statement row already saved", () => {
    const saved: Transaction = {
      id: "t1", type: "expense", amount: 1234.56, date: "2026-12-12", accountId: "acc-1", destinationAccountId: null,
      categoryId: null, bucketId: null, payee: "Sample Streaming Service Monthly", note: "", savingsGoalId: null, paydaySalary: false, createdAt: "2026-12-12T00:00:00Z",
    };
    const data: Pick<WorkspaceData, "accounts" | "categories" | "buckets" | "transactions"> = {
      accounts: [{ id: "acc-1", name: "Bank", type: "checking" as WorkspaceData["accounts"][number]["type"], openingBalance: 0, archived: false }],
      categories: [{ id: "c", name: "Misc", kind: "expense", archived: false }],
      buckets: [{ id: "b", name: "Wants", archived: false }],
      transactions: [saved],
    };
    const plan = planStatementImport(
      data,
      [{ line: 1, date: "2026-12-12", type: "expense", amount: 1234.56, payee: "SAMPLE STREAMING SER", note: "" }],
      { accountId: "acc-1", incomeCategoryId: null, expenseCategoryId: "c", expenseBucketId: "b" },
    );
    expect(plan).toMatchObject({ duplicates: 1, rows: [] });
  });
});

describe("OCR files", () => {
  it("are served for the installed Tesseract.js version", () => {
    const installed = JSON.parse(readFileSync("node_modules/tesseract.js/package.json", "utf8")).version;
    expect(OCR_VERSION).toBe(installed);
  });
});
