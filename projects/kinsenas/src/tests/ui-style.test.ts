import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ForecastStatus } from "../components/finance";
import { formatMoney } from "../lib/domain/money";
import { FALLBACK_STYLE, bucketProgress, forecastBadge, styleFor } from "../lib/ui/category-style";

const MAPPED = [
  "Groceries",
  "Dining",
  "Housing",
  "Transport",
  "Health",
  "Shopping",
  "Clothing",
  "Leisure",
  "Other",
  "Needs",
  "Wants",
  "Savings",
];

describe("category style map", () => {
  it("gives each of the 12 named categories and buckets its own icon and a color variable", () => {
    for (const name of MAPPED) {
      const style = styleFor(name);
      expect(style, name).not.toBe(FALLBACK_STYLE);
      expect(style.color, name).toMatch(/^var\(--/);
    }
    expect(styleFor("groceries")).toBe(styleFor("Groceries"));
  });

  it("falls back for unknown, empty, and missing names", () => {
    expect(styleFor("Crypto")).toBe(FALLBACK_STYLE);
    expect(styleFor("")).toBe(FALLBACK_STYLE);
    expect(styleFor(null)).toBe(FALLBACK_STYLE);
  });
});

describe("bucket progress", () => {
  it("flags overspending and caps the bar at 100%", () => {
    const progress = bucketProgress({ spent: 1500, limit: 1000, incoming: 0, remaining: -500 });
    expect(progress.over).toBe(true);
    expect(progress.nearLimit).toBe(false);
    expect(progress.percent).toBe(100);
    expect(progress.labelAmount).toBe(500);
  });

  it("treats exactly zero remaining as not over and prints no minus", () => {
    const progress = bucketProgress({ spent: 1000, limit: 800, incoming: 200, remaining: 0 });
    expect(progress.over).toBe(false);
    expect(progress.available).toBe(1000);
    expect(progress.percent).toBe(100);
    expect(formatMoney(progress.labelAmount, "PHP")).not.toContain("-");
  });

  it("warns above 85% when not over", () => {
    expect(bucketProgress({ spent: 90, limit: 100, incoming: 0, remaining: 10 }).nearLimit).toBe(true);
    expect(bucketProgress({ spent: 85, limit: 100, incoming: 0, remaining: 15 }).nearLimit).toBe(false);
  });
});

describe("forecast badge", () => {
  const cases = [
    ["Payday salary covers the planned take-home.", "Covered", "positive"],
    ["Payday salary does not cover the planned take-home.", "Short", "negative"],
    ["No plan yet.", "No plan", "neutral"],
    ["The forecast is waiting for a linked payday salary.", "Waiting", "warning"],
  ] as const;

  it.each(cases)("renders exactly one badge and the exact sentence for %s", (line, label, tone) => {
    expect(forecastBadge(line)).toEqual({ label, tone });
    const html = renderToStaticMarkup(createElement(ForecastStatus, { line, titleId: "t" }));
    expect(html.match(/data-badge=/g)).toHaveLength(1);
    expect(html).toContain(`data-badge="${tone}"`);
    expect(html).toContain(`>${label}<`);
    expect(html).toContain(line);
    expect(html).toContain("Payday forecast");
    expect(html).not.toMatch(/triangle/i);
  });
});
