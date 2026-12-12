import { describe, expect, it } from "vitest";
import { rolloverIntoNext } from "../lib/domain/rollover";

describe("bucket rollover", () => {
  it("carries unused limit forward and drops overspending", () => {
    expect(rolloverIntoNext({ limit: 100, spent: 40, rolloverOn: true }, 100)).toEqual({
      incoming: 60,
      storedLimit: 100,
    });
    const storedLimit = 100;
    const overspent = rolloverIntoNext({ limit: storedLimit, spent: 130, rolloverOn: true }, storedLimit);
    expect(overspent.incoming).toBe(0);
    expect(overspent.storedLimit).toBe(100);
    expect(storedLimit).toBe(100);
  });
});
