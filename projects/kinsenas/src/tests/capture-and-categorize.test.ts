import { describe, expect, it } from "vitest";
import { payeeWords, rulePatternFor, similarPayee } from "../lib/domain/categorize";
import { parseNotification } from "../lib/domain/notification-parse";
import { planStatementImport } from "../lib/domain/statement-import";
import { matchPayeeRule } from "../lib/domain/payee-rules";
import { buildFilledSample } from "../lib/domain/sample";

// Made-up payees, apps and amounts only.
describe("category suggestions from history", () => {
  it("keeps a payee's distinctive words", () => {
    expect(payeeWords("GRAB*FOOD 8812 PH")).toEqual(["grab", "food"]);
    expect(payeeWords("POS Purchase - Sample Bakery Inc.")).toEqual(["sample", "bakery"]);
  });

  it("matches a payee that shares distinctive words, not one that shares only short or generic ones", () => {
    const history = new Map([
      ["grab food ortigas", "dining"],
      ["sample bakery", "groceries"],
      ["abc", "other"],
    ]);
    expect(similarPayee(history, "GRAB*FOOD 8812")).toMatchObject({ key: "grab food ortigas", value: "dining" });
    expect(similarPayee(history, "Sample Bakery Branch 2")?.value).toBe("groceries");
    expect(similarPayee(history, "ABC Store")).toBeNull();
    expect(similarPayee(history, "Payment 12345")).toBeNull();
  });

  it("makes a rule pattern the rule matcher accepts", () => {
    const pattern = rulePatternFor("GRAB*FOOD 8812 PH");
    expect(pattern).toBe("grab food");
    expect(matchPayeeRule([{ id: "r", pattern, kind: "expense", categoryId: "c", bucketId: null }], "expense", "Grab Food - Ortigas")?.id).toBe("r");
  });

  it("fills an imported row from a similar earlier payee and says so", () => {
    const data = buildFilledSample();
    const earlier = data.transactions.find((item) => item.type === "expense" && item.payee === "Corner Market")!;
    const plan = planStatementImport(
      { ...data, payeeRules: [] },
      [{ line: 1, date: "2026-12-12", type: "expense", amount: 12.5, payee: "CORNER MARKET 0042", note: "" }],
      { accountId: "acct-checking", incomeCategoryId: null, expenseCategoryId: null, expenseBucketId: null, rows: {} },
    );
    expect(plan.preview[0]).toMatchObject({ status: "ready", categoryId: earlier.categoryId, suggested: true, similarTo: "corner market" });
  });
});

describe("payment notifications", () => {
  const at = new Date(2026, 11, 12, 15, 30).getTime();

  it("reads money out with the payee", () => {
    expect(parseNotification({ title: "Payment successful", text: "You have paid P120.00 to SAMPLE STORE via Sample Wallet. Ref No. 1234 5678", postedAt: at })).toEqual({
      type: "expense",
      amount: 120,
      payee: "SAMPLE STORE",
      date: "2026-12-12",
      unsure: false,
    });
  });

  it("reads money in, including 'sent you', and skips the balance", () => {
    expect(parseNotification({ title: "Money received", text: "You received PHP 1,500.00 from SAMPLE FRIEND. Your new balance is PHP 9,999.00.", postedAt: at })).toMatchObject({
      type: "income",
      amount: 1500,
      payee: "SAMPLE FRIEND",
    });
    expect(parseNotification({ title: "Sample Wallet", text: "Sample Friend sent you ₱250.50.", postedAt: at })).toMatchObject({ type: "income", amount: 250.5 });
    expect(parseNotification({ title: "Sample Bank", text: "Your available balance is P5,000.00 and P300.00 was debited at SAMPLE MART.", postedAt: at })).toMatchObject({
      type: "expense",
      amount: 300,
      payee: "SAMPLE MART",
    });
  });

  it("flags an unclear direction and ignores text with no amount", () => {
    expect(parseNotification({ title: "Sample Bank", text: "Transaction of P75.00 on your account.", postedAt: at })).toMatchObject({ type: "expense", unsure: true });
    expect(parseNotification({ title: "Sample Bank", text: "Your statement is ready.", postedAt: at })).toBeNull();
  });
});
