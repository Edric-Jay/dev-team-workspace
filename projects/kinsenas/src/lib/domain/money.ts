/** Currency amounts are decimal dollars rounded to the nearest cent. */
import { evaluateAmount, hasOperator } from "./calc";

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function moneyEquals(a: number, b: number): boolean {
  return Math.round(a * 100) === Math.round(b * 100);
}

/** An amount typed in a form: "120.50", "1,200", or simple math such as "120+45.50" (see calc.ts). */
export function parseMoneyInput(value: string, allowNegative = false): number | null {
  const plain = value.trim().replace(/,(?=\d{3}\b)/g, "");
  if (hasOperator(plain)) {
    const result = evaluateAmount(plain);
    if (result === null || (!allowNegative && result <= 0) || (allowNegative && result === 0)) return null;
    return roundMoney(result);
  }
  const trimmed = plain;
  const pattern = allowNegative ? /^-?\d+(\.\d{1,2})?$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(trimmed)) return null;
  const amount = roundMoney(Number(trimmed));
  if (!allowNegative && amount <= 0) return null;
  if (allowNegative && amount === 0 && trimmed.startsWith("-")) return null;
  return amount;
}

export function currencySymbol(currency: string): string {
  const code = /^[A-Z]{3}$/.test(currency) ? currency : "PHP";
  try {
    const part = new Intl.NumberFormat(code === "PHP" ? "en-PH" : "en-US", { style: "currency", currency: code })
      .formatToParts(0)
      .find((item) => item.type === "currency");
    return part?.value ?? code;
  } catch {
    return code;
  }
}

export function formatMoney(amount: number, currency: string, sign: "auto" | "always" = "auto"): string {
  const code = /^[A-Z]{3}$/.test(currency) ? currency : "PHP";
  try {
    return new Intl.NumberFormat(code === "PHP" ? "en-PH" : "en-US", {
      style: "currency",
      currency: code,
      signDisplay: sign,
    }).format(roundMoney(amount));
  } catch {
    const prefix = sign === "always" && amount > 0 ? "+" : "";
    return `${prefix}${roundMoney(amount).toFixed(2)} ${code}`;
  }
}
