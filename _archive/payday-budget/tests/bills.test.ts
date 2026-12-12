import { describe, expect, it } from "vitest";
import { occurrenceDates } from "../lib/domain/bills";

describe("bill dates", () => {
  it("clamps a monthly day 31 due date in February and restores it in March", () => {
    const dates = occurrenceDates(
      { firstDueDate: "2026-01-31", repeat: "monthly" },
      "2026-01-01",
      "2026-03-31",
    );
    expect(dates).toEqual(["2026-01-31", "2026-02-28", "2026-03-31"]);
  });
});
