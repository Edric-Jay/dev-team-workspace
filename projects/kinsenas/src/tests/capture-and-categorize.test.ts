import { describe, expect, it } from "vitest";
import { payeeWords, rulePatternFor, similarPayee } from "../lib/domain/categorize";
import { parseNotification } from "../lib/domain/notification-parse";
import { planStatementImport } from "../lib/domain/statement-import";
import { matchPayeeRule } from "../lib/domain/payee-rules";
import { buildFilledSample } from "../lib/domain/sample";
import { readReceipt } from "../lib/domain/receipt";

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

// Made-up transfer receipts in the shapes OCR returns for bank and e-wallet apps.

describe("transfer receipts", () => {
  const lines = (...texts: string[]) => texts.map((text) => ({ text, confidence: 92 }));
  const today = "2026-12-13";

  it("reads a bank transfer receipt: the 'To' name, the total and the reference", () => {
    const read = readReceipt(
      lines(
        "© SampleBank", "Transaction Receipt", "PHP 250.00", "From @ SAMPLE SENDER", "@ SampleBank: ****1111",
        "To (ic) Sample Receiver", "Sample Wallet / GCash", "Transfer Amount PHP 250.00", "Transfer Fee PHP-15.00 FREE",
        "Total Amount PHP 250.00", "Reference Number 123456", "Transaction Date & Time 05 Dec 2026, 19:06",
      ),
      today,
    );
    expect(read).toMatchObject({ transfer: true, total: { value: 250 }, date: { value: "2026-12-05" }, store: { value: "Sample Receiver" }, reference: "123456" });
  });

  it("fills the receiving wallet when the name is hidden, and the total with the fee", () => {
    const read = readReceipt(
      lines("Sent!", "PHP 1,000.00", "Service Fee PHP 10.00", "Total Amount PHP 1,010.00", "Send Money PESONet", "via", "To", "Sample Exchange, Inc. / GCash", "From SAMPLE-SAVINGS", "Created on", "December 1, 2026 05:16 AM", "Reference no.", "AB-20261201-1234"),
      today,
    );
    expect(read).toMatchObject({ transfer: true, total: { value: 1010 }, date: { value: "2026-12-01" }, store: { value: "GCash" }, reference: "AB-20261201-1234" });
  });

  it("leaves the payee empty on an e-wallet receipt whose name can't be read, instead of guessing", () => {
    const read = readReceipt(
      [{ text: "(HR Woz", confidence: 19 }, { text: "+639 000", confidence: 26 }, ...lines("Sent via GCash", "Amount £75.00", "Total Amount Sent £75.00", "Ref No. 0001 234 567890 Nov 28, 2026 10:08 AM")],
      today,
    );
    expect(read).toMatchObject({ transfer: true, total: { value: 75 }, date: { value: "2026-11-28" }, store: null, reference: "0001 234 567890" });
  });
});

describe("amount math", () => {
  it("works out simple sums and keeps plain amounts as they were", async () => {
    const { evaluateAmount, hasOperator } = await import("../lib/domain/calc");
    const { parseMoneyInput } = await import("../lib/domain/money");
    expect(evaluateAmount("120+45.50")).toBe(165.5);
    expect(evaluateAmount("1,200 / 3")).toBe(400);
    expect(evaluateAmount("(80+20)×2 - 10")).toBe(190);
    expect(evaluateAmount("10/3")).toBe(3.33);
    expect(evaluateAmount("5/0")).toBeNull();
    expect(evaluateAmount("2+")).toBeNull();
    expect(evaluateAmount("alert(1)")).toBeNull();
    expect(hasOperator("-50")).toBe(false);
    expect(hasOperator("100-50")).toBe(true);
    expect(parseMoneyInput("250+50")).toBe(300);
    expect(parseMoneyInput("1,500.25")).toBe(1500.25);
    expect(parseMoneyInput("50-80")).toBeNull();
    expect(parseMoneyInput("12.5")).toBe(12.5);
  });
});

describe("spending calendar, trend and own-account transfers", () => {
  it("adds up each day's expenses only", async () => {
    const { monthSpending, spendingLevel } = await import("../lib/domain/spending-calendar");
    const rows = [
      { type: "expense" as const, amount: 100, date: "2026-12-01" },
      { type: "expense" as const, amount: 50.5, date: "2026-12-01" },
      { type: "income" as const, amount: 999, date: "2026-12-02" },
      { type: "transfer" as const, amount: 400, date: "2026-12-03" },
      { type: "expense" as const, amount: 20, date: "2026-11-30" },
    ];
    const month = monthSpending(rows, 2026, 12);
    expect(month.days).toHaveLength(31);
    expect(month.days[0]).toEqual({ date: "2026-12-01", spent: 150.5, count: 2 });
    expect(month.total).toBe(150.5);
    expect(spendingLevel(150.5, month.busiest)).toBe(4);
    expect(spendingLevel(0, month.busiest)).toBe(0);
  });

  it("lists spending per payday period, oldest first", async () => {
    const { paydayTrend } = await import("../lib/domain/trend");
    const data = buildFilledSample();
    const latest = data.paydays[data.paydays.length - 2];
    const { periodContaining } = await import("../lib/domain/periods");
    const period = periodContaining(data.paydays, latest)!;
    const trend = paydayTrend(data, period, 6);
    expect(trend.length).toBeGreaterThanOrEqual(1);
    expect(trend[trend.length - 1].period).toEqual(period);
    for (let i = 1; i < trend.length; i++) expect(trend[i - 1].period.end < trend[i].period.start).toBe(true);
  });

  it("matches a transfer receipt's wallet to the user's own account", async () => {
    const { ownAccountFor } = await import("../lib/domain/receipt");
    const accounts = [{ id: "a", name: "Checking" }, { id: "g", name: "My GCash" }, { id: "old", name: "Maya", archived: true }];
    expect(ownAccountFor({ accounts }, "GCash")?.id).toBe("g");
    expect(ownAccountFor({ accounts }, "Maya")).toBeNull();
    expect(ownAccountFor({ accounts }, "Sample Receiver")).toBeNull();
  });

  it("copies a transaction with its split lines", async () => {
    const { inputFromTransaction } = await import("../lib/domain/mutate");
    const data = buildFilledSample();
    const expense = data.transactions.find((item) => item.type === "expense")!;
    const copy = inputFromTransaction(data, expense, { date: "2026-12-13" });
    expect(copy).toMatchObject({ type: "expense", amount: expense.amount, date: "2026-12-13", accountId: expense.accountId, payee: expense.payee });
  });
});

describe("savings transfers without a goal", () => {
  it("counts to the Savings bucket when no goal is chosen, and to the goal when one is", async () => {
    const { saveTransaction } = await import("../lib/domain/mutate");
    const { savingsBucketOf, spentForBucket } = await import("../lib/domain/ledger");
    const { canSaveTransaction } = await import("../lib/domain/validation");
    const data = buildFilledSample();
    const savings = savingsBucketOf(data.buckets)!;
    expect(savings.name).toBe("Savings");
    const [from, to] = data.accounts.filter((account) => !account.archived);
    const date = data.paydays[data.paydays.length - 2];
    const period = { start: date, end: date };
    const before = spentForBucket(data, savings.id, period);

    const plain = { type: "transfer" as const, amount: 500, date, accountId: from.id, destinationAccountId: to.id, savingsContribution: true, savingsGoalId: null };
    const saved = saveTransaction(data, { ...plain, bucketId: savings.id });
    expect(saved.ok).toBe(true);
    const added = saved.data.transactions.find((item) => item.type === "transfer" && item.amount === 500 && item.date === date)!;
    expect(added).toMatchObject({ bucketId: savings.id, savingsGoalId: null });
    expect(spentForBucket(saved.data, savings.id, period)).toBe(before + 500);

    const goal = data.goals[0];
    const toGoal = saveTransaction(data, { ...plain, amount: 600, savingsGoalId: goal.id, bucketId: savings.id });
    expect(toGoal.data.transactions.find((item) => item.amount === 600 && item.date === date)).toMatchObject({ bucketId: null, savingsGoalId: goal.id });

    const draft = { ...plain, categoryId: null, bucketId: null, splits: [] };
    expect(canSaveTransaction(draft).reasons).toContain("Choose a savings goal, or add a budget bucket named Savings.");
    expect(canSaveTransaction({ ...draft, savingsContribution: false }).ok).toBe(true);
  });
});
