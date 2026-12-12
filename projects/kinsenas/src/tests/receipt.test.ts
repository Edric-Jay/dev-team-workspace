import { describe, expect, it } from "vitest";
import { datesIn, matchKnownPayee, readReceipt, type ReceiptLine } from "../lib/domain/receipt";

// Every receipt below is made up; only the layout follows common Philippine receipts.
const lines = (text: string, confidence = 90): ReceiptLine[] => text.trim().split("\n").map((line) => ({ text: line.trim(), confidence }));
const TODAY = "2026-12-12";

describe("receipt reading", () => {
  it("reads total, date and store from a grocery receipt with VAT lines", () => {
    const read = readReceipt(
      lines(`
        SAMPLE MART
        Operated by: Sample Retail Corp.
        123 Example St., Sample City
        VAT REG TIN: 000-111-222-00000
        Date: 12/10/2026  Time: 14:05
        Bread loaf            85.00
        Milk 1L              112.50
        Eggs (12)            150.00
        SUBTOTAL             347.50
        VATable Sales        310.27
        VAT 12%               37.23
        TOTAL                347.50
        CASH                 500.00
        CHANGE               152.50
      `),
      TODAY,
    );
    expect(read.total).toEqual({ value: 347.5, sure: true });
    expect(read.date).toEqual({ value: "2026-12-10", sure: true });
    expect(read.store?.value).toBe("Sample Mart");
  });

  it("prefers AMOUNT DUE over a plain total, and finds an amount on the next line", () => {
    const read = readReceipt(
      lines(`
        Kape Sample Cafe
        Dec 11, 2026 08:12 AM
        Latte                 160.00
        Total                 180.00
        Service charge         18.00
        AMOUNT DUE
        198.00
      `),
      TODAY,
    );
    expect(read.total).toMatchObject({ value: 198, sure: true });
    expect(read.date?.value).toBe("2026-12-11");
    expect(read.store?.value).toBe("Kape Sample Cafe");
  });

  it("forgives OCR slips in amounts", () => {
    const read = readReceipt(lines("SHOP\nT0TAL   1,2O5.75\n"), TODAY);
    expect(read.total?.value).toBe(1205.75);
  });

  it("falls back to cash minus change, then to the largest amount, and says so", () => {
    const paid = readReceipt(lines("Store A\nItem 40.00\nCASH 100.00\nCHANGE 35.00"), TODAY);
    expect(paid.total).toMatchObject({ value: 65, sure: false });
    expect(paid.total?.why).toMatch(/cash minus change/);
    const largest = readReceipt(lines("Store B\nItem 40.00\nItem 75.25"), TODAY);
    expect(largest.total).toMatchObject({ value: 75.25, sure: false });
    expect(largest.total?.why).toMatch(/largest amount/);
  });

  it("flags a total that was hard to read", () => {
    const read = readReceipt([{ text: "Store C", confidence: 90 }, { text: "TOTAL 99.00", confidence: 40 }], TODAY);
    expect(read.total).toMatchObject({ value: 99, sure: false });
  });

  it("returns nothing it can't find", () => {
    expect(readReceipt(lines("hello\nworld"), TODAY)).toEqual({ total: null, date: null, store: { value: "Hello", sure: false, why: "Check the store name." } });
  });

  it("reads the date forms receipts use, month first", () => {
    expect(datesIn("12/10/2026")).toEqual(["2026-12-10"]);
    expect(datesIn("25/12/2026")).toEqual(["2026-12-25"]);
    expect(datesIn("12-10-26")).toEqual(["2026-12-10"]);
    expect(datesIn("2026-12-09")).toEqual(["2026-12-09"]);
    expect(datesIn("09 Dec 2026")).toEqual(["2026-12-09"]);
    expect(datesIn("DEC-09-2026")).toEqual(["2026-12-09"]);
    expect(datesIn("Sept 3, 2026")).toEqual(["2026-09-03"]);
  });

  it("flags a date in the future", () => {
    expect(readReceipt(lines("Store\nDate: 01/05/2027\nTOTAL 5.00"), TODAY).date).toMatchObject({ value: "2027-01-05", sure: false });
  });
});

describe("known payee from a store name", () => {
  const payees = ["Sample Mart", "Kape Sample Cafe Makati", "Gas"];
  it("matches the same name or one that starts with the other", () => {
    expect(matchKnownPayee("SAMPLE MART", payees)).toBe("Sample Mart");
    expect(matchKnownPayee("Sample-Mart.", payees)).toBe("Sample Mart");
    expect(matchKnownPayee("Kape Sample Cafe", payees)).toBe("Kape Sample Cafe Makati");
    expect(matchKnownPayee("Gasoline Station", payees)).toBeNull();
    expect(matchKnownPayee("Other Shop", payees)).toBeNull();
  });
});

describe("photo clean-up", () => {
  it("greys pixels and stretches a dim range to black and white", async () => {
    const { stretchContrast } = await import("../lib/ocr/tiles");
    const pixels = new Uint8ClampedArray([100, 100, 100, 255, 150, 150, 150, 255, 125, 125, 125, 255, 120, 130, 140, 255]);
    stretchContrast(pixels);
    expect(pixels[0]).toBe(0);
    expect(pixels[4]).toBe(255);
    expect(pixels[8]).toBeGreaterThan(100);
    expect(pixels[8]).toBeLessThan(160);
    expect(pixels[12]).toBe(pixels[14]);
  });
});
