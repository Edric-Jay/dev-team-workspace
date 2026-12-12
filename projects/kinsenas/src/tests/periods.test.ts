import { describe, expect, it } from "vitest";
import { saveMonthPaydays } from "../lib/domain/mutate";
import { paydayWorkspaceState, periodContaining, resolveSelectedPeriod } from "../lib/domain/periods";
import { emptyWorkspace } from "../lib/domain/types";

describe("per-month paydays", () => {
  it("derives March through the day before April, and April starts the next period", () => {
    const paydays = ["2026-03-06", "2026-04-03"];
    expect(periodContaining(paydays, "2026-03-06")).toEqual({ start: "2026-03-06", end: "2026-04-02" });
    expect(paydays.find((date) => date > "2026-04-02")).toBe("2026-04-03");
    expect(periodContaining(paydays, "2026-04-03")).toBeNull();
  });

  it("lets May use a different day without changing March", () => {
    const march = saveMonthPaydays(emptyWorkspace(), 2026, 3, ["2026-03-06"]);
    expect(march.ok).toBe(true);
    if (!march.ok) return;
    const may = saveMonthPaydays(march.data, 2026, 5, ["2026-05-18"]);
    expect(may.ok).toBe(true);
    if (!may.ok) return;
    expect(may.data.paydays).toContain("2026-03-06");
    expect(may.data.paydays).toContain("2026-05-18");
  });

  it("rejects February 31 and does not clamp it", () => {
    const result = saveMonthPaydays(emptyWorkspace(), 2026, 2, ["2026-02-31"]);
    expect(result.ok).toBe(false);
    expect(result.data.paydays).toEqual([]);
    expect(result.data.paydays).not.toContain("2026-02-28");
  });

  it("rejects two identical dates in one month", () => {
    const result = saveMonthPaydays(emptyWorkspace(), 2026, 3, ["2026-03-06", "2026-03-06"]);
    expect(result.ok).toBe(false);
    expect(result.data.paydays).toEqual([]);
  });

  it("selects this month's upcoming payday when today is before it", () => {
    const paydays = ["2026-12-14", "2026-12-18", "2027-01-14"];
    expect(resolveSelectedPeriod(paydays, "2026-12-10", null)).toEqual({ start: "2026-12-14", end: "2026-12-17" });
    expect(paydayWorkspaceState(paydays, "2026-12-10").kind).toBe("ready");
  });

  it("does not skip ahead when this month has no payday", () => {
    const paydays = ["2027-01-14", "2027-01-28"];
    expect(resolveSelectedPeriod(paydays, "2026-12-10", null)).toBeNull();
    expect(paydayWorkspaceState(paydays, "2026-12-10")).toEqual({ kind: "set-month", year: 2026, month: 12 });
  });

  it("asks for the next month when this month's payday has no follower", () => {
    expect(resolveSelectedPeriod(["2026-12-14"], "2026-12-10", null)).toBeNull();
    expect(paydayWorkspaceState(["2026-12-14"], "2026-12-10")).toEqual({ kind: "set-next", year: 2027, month: 1 });
  });

  it("does not invent an end when no later payday is saved", () => {
    const result = saveMonthPaydays(emptyWorkspace(), 2026, 3, ["2026-03-06"]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.paydays).toEqual(["2026-03-06"]);
    expect(periodContaining(result.data.paydays, "2026-03-06")).toBeNull();
  });
});
