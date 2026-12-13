/**
 * Reads a payment notification ("You have paid P120.00 to SAMPLE STORE", "You received P500.00 from …") into a
 * draft transaction for the user to confirm. Pure, so tests use made-up text.
 */
import { todayISO } from "./dates";
import { roundMoney } from "./money";

export type CapturedNotification = { id: string; pkg: string; app: string; title: string; text: string; postedAt: number };

export type NotificationDraft = {
  type: "income" | "expense";
  amount: number;
  payee: string;
  date: string;
  /** Set when money in or out was not clear and money out was assumed. */
  unsure: boolean;
};

const AMOUNT = /(?:₱|\bPHP|\bPhp|\bP)\s?(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g;
const INCOME = /\b(?:received|receive|credited|deposited|sent you|cash[- ]?in|refund(?:ed)?|incoming|added to your)\b/i;
const EXPENSE = /\b(?:paid|payment|sent|send|debited|purchase[d]?|spent|withdr[ae]w[nal]*|transferred|bought|charged|cash[- ]?out)\b/i;
const BALANCE = /\b(?:balance|bal\.?|available|limit)\b[^.]{0,20}$/i;

function firstAmount(text: string): number | null {
  for (const match of text.matchAll(AMOUNT)) {
    // "Your new balance is P1,000.00" is not the payment.
    if (BALANCE.test(text.slice(Math.max(0, match.index - 30), match.index))) continue;
    const value = Number(match[1].replace(/,/g, ""));
    if (Number.isFinite(value) && value > 0) return roundMoney(value);
  }
  return null;
}

function payeeOf(text: string, type: "income" | "expense"): string {
  const word = type === "income" ? "from" : "(?:to|at)";
  const match = new RegExp(`\\b${word}\\s+(.{2,60}?)(?=\\s+(?:on|with|via|using|ref|reference|for|at|amounting|worth|is|has|was)\\b|[.,;!(]|\\s+(?:₱|PHP|P\\s?\\d)|$)`, "i").exec(text);
  const payee = match?.[1]?.replace(/\s+/g, " ").replace(/\b(?:account|acct)\s*(?:no\.?|number)?\s*[*x\d-]+/gi, "").trim() ?? "";
  if (!payee || /^(?:your|you|the|a)\b/i.test(payee) || /^\d/.test(payee)) return "";
  return payee.slice(0, 60);
}

export function parseNotification(item: Pick<CapturedNotification, "title" | "text" | "postedAt">): NotificationDraft | null {
  const text = `${item.title}. ${item.text}`.replace(/\s+/g, " ");
  const amount = firstAmount(text);
  if (amount === null) return null;
  const income = INCOME.test(text);
  const expense = EXPENSE.test(text);
  // "sent you" is money in even though it says "sent".
  const type: "income" | "expense" = income && (!expense || /\bsent you\b|\breceived\b/i.test(text)) ? "income" : "expense";
  return {
    type,
    amount,
    payee: payeeOf(text, type),
    date: todayISO(new Date(item.postedAt)),
    unsure: !income && !expense,
  };
}
