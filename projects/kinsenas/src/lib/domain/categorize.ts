/**
 * Category suggestions from history: when no rule and no earlier transaction with the same payee applies, a
 * payee that shares its distinctive words with an earlier one ("GRAB*FOOD 8812" and "Grab Food Ortigas") gets
 * that payee's usual category and bucket. Pure.
 */
import { payeeKey } from "./payee-rules";

/** Words that say nothing about who was paid. */
const NOISE = new Set([
  "the", "and", "inc", "corp", "corporation", "co", "ltd", "llc", "ph", "phl", "phil", "philippines", "store", "shop",
  "payment", "payments", "pay", "paid", "purchase", "pos", "debit", "credit", "card", "transfer", "fund", "funds",
  "to", "from", "via", "for", "online", "branch", "mall", "city", "www", "com", "app", "ref", "no",
]);

/** The distinctive words of a payee: no numbers, no codes, no generic words. */
export function payeeWords(payee: string): string[] {
  return [...new Set(payeeKey(payee).split(" ").filter((word) => word.length >= 3 && !/\d/.test(word) && !NOISE.has(word)))];
}

export type SimilarPayee<T> = { key: string; value: T; shared: string[] };

/**
 * The earlier payee most like this one: it must share at least one word of 4+ letters, and the shared words
 * must make up at least half of the shorter payee's words. Ties go to the payee with more shared words.
 */
export function similarPayee<T>(history: Map<string, T>, payee: string): SimilarPayee<T> | null {
  const words = payeeWords(payee);
  if (words.length === 0) return null;
  let best: (SimilarPayee<T> & { score: number }) | null = null;
  for (const [key, value] of history) {
    const theirs = payeeWords(key);
    if (theirs.length === 0) continue;
    const shared = words.filter((word) => theirs.includes(word));
    if (!shared.some((word) => word.length >= 4)) continue;
    const score = shared.length / Math.min(words.length, theirs.length);
    if (score < 0.5) continue;
    const rank = score + shared.length / 100;
    if (!best || rank > best.score) best = { key, value, shared, score: rank };
  }
  return best ? { key: best.key, value: best.value, shared: best.shared } : null;
}

/** A rule pattern for a payee: its distinctive words, as the rule matcher reads them. */
export function rulePatternFor(payee: string): string {
  const words = payeeWords(payee);
  return (words.length > 0 ? words.slice(0, 3).join(" ") : payeeKey(payee)).slice(0, 80);
}
