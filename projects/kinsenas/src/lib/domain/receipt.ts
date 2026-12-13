/**
 * Picks the total, date and store name out of the OCR text of a receipt photo. Pure: no Tesseract here, so
 * tests feed made-up lines. Receipts vary, so every field says how sure it is; the form asks the user to check
 * anything that is not.
 */
import { isValidISODate } from "./dates";
import { normalizeText } from "./search";

export type ReceiptLine = { text: string; confidence: number };

export type ReceiptField<T> = { value: T; sure: boolean; why?: string };

export type ReceiptRead = {
  total: ReceiptField<number> | null;
  date: ReceiptField<string> | null;
  store: ReceiptField<string> | null;
  /** A bank or e-wallet transfer receipt (MariBank, GCash, BDO and the like): the store is who it was sent to. */
  transfer?: boolean;
  /** The receipt's reference number, if it shows one. */
  reference?: string;
};

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

/** Labels of the amount paid, strongest first. */
const TOTAL_LABELS: [RegExp, number][] = [
  [/\b(?:GRAND\s*TOTAL|TOTAL\s*AMOUNT\s*DUE|AMOUNT\s*DUE|TOTAL\s*DUE|AMOUNT\s*PAYABLE|TOTAL\s*AMOUNT|NET\s*AMOUNT|TOTAL\s*SALES?)\b/, 3],
  [/\bT\s*O\s*T\s*A\s*L\b|\bTOTAL\b|\bT0TAL\b|\bAMOUNT\b/, 2],
];

/** Lines whose amount is never the total paid. */
const NOT_TOTAL =
  /SUB\s*-?\s*TOTAL|\bCASH\b|CHANGE|TENDER|DISCOUNT|\bDISC\b|VATABLE|VAT\s*-?\s*(?:AMOUNT|EXEMPT|SALES|ABLE)|^\s*VAT\b|\b12\s*%|ZERO\s*-?\s*RATED|EXEMPT|\bLESS\b|POINTS|SAVINGS|YOU\s*SAVED|\bQTY\b|ITEMS?\s*(?:SOLD|PURCHASED|COUNT)?\s*[:#]?\s*\d+\s*$|SERVICE\s*CHARGE|\bGCASH\b|\bCARD\b|\bPAID\b/;

/** Lines at the top of a receipt that are not the store's name. */
const NOT_STORE =
  /OFFICIAL\s*RECEIPT|SALES\s*INVOICE|INVOICE|RECEIPT|\bTIN\b|VAT\s*REG|NON\s*-?\s*VAT|\bMIN\b|\bSN\b|SERIAL|PERMIT|ACCRED|OPERATED\s*BY|OWNED\s*BY|PROP(?:RIETOR)?\b|WELCOME|THANK|\bTEL\b|PHONE|\bMOBILE\b|@|WWW\.|\.COM|STREET|\bST\.|\bAVE\b|\bBLDG\b|\bBRGY\b|BARANGAY|\bCITY\b|\bFLOOR\b|\bUNIT\b|\bDATE\b|\bTIME\b|\bCASHIER\b|\bPOS\b|\bTERMINAL\b|\bTRANS/;

/** Amounts written with two decimals: 1,234.56 or 1.234,56 or 1 234.56, as OCR reads them. */
const AMOUNT = /(?:^|[^\d])(\d{1,3}(?:[,.\s]\d{3})+|\d+)\s?[.,]\s?(\d{2})(?![\d])/g;

function amountsIn(text: string): number[] {
  const values: number[] = [];
  // OCR often reads O for 0 and l or I for 1 inside numbers.
  const fixed = text.replace(/(?<=\d)[Oo](?=[\d.,])|(?<=[\d.,])[Oo](?=\d|\b)/g, "0").replace(/(?<=\d)[lI](?=\d)/g, "1");
  for (const match of fixed.matchAll(AMOUNT)) {
    const whole = match[1].replace(/[,.\s]/g, "");
    const value = Number(`${whole}.${match[2]}`);
    if (Number.isFinite(value) && value > 0 && value < 10_000_000) values.push(value);
  }
  return values;
}

function lastAmount(text: string): number | null {
  const values = amountsIn(text);
  return values.length > 0 ? values[values.length - 1] : null;
}

function cents(value: number): number {
  return Math.round(value * 100);
}

export function findReceiptTotal(lines: ReceiptLine[]): ReceiptField<number> | null {
  const upper = lines.map((line) => line.text.toUpperCase());
  type Candidate = { value: number; score: number; confidence: number; index: number };
  const candidates: Candidate[] = [];
  upper.forEach((text, index) => {
    if (NOT_TOTAL.test(text)) return;
    const label = TOTAL_LABELS.find(([pattern]) => pattern.test(text));
    if (!label) return;
    let value = lastAmount(text);
    let confidence = lines[index].confidence;
    // The amount may sit on the next line, alone.
    if (value === null && index + 1 < upper.length && /^[^A-Z]*$/.test(upper[index + 1])) {
      value = lastAmount(upper[index + 1]);
      confidence = Math.min(confidence, lines[index + 1].confidence);
    }
    if (value !== null) candidates.push({ value, score: label[1], confidence, index });
  });

  // Cash minus change is what was paid; it confirms a total, or stands in for a missing one.
  const cashLine = upper.findIndex((text) => /\bCASH\b/.test(text) && !/CHANGE/.test(text));
  const changeLine = upper.findIndex((text) => /\bCHANGE\b/.test(text));
  const cash = cashLine >= 0 ? lastAmount(upper[cashLine]) : null;
  const change = changeLine >= 0 ? lastAmount(upper[changeLine]) : null;
  const paid = cash !== null && change !== null && cash >= change ? (cents(cash) - cents(change)) / 100 : null;

  if (candidates.length > 0) {
    const best = Math.max(...candidates.map((candidate) => candidate.score));
    const top = candidates.filter((candidate) => candidate.score === best);
    // Several totals of the same strength: the grand total is the largest.
    const chosen = top.reduce((a, b) => (b.value > a.value ? b : a));
    if (paid !== null && cents(paid) === cents(chosen.value)) return { value: chosen.value, sure: true };
    if (paid !== null && candidates.some((candidate) => cents(candidate.value) === cents(paid))) {
      return { value: paid, sure: true };
    }
    if (chosen.confidence < 70) return { value: chosen.value, sure: false, why: "The total was hard to read." };
    if (best < 3 && top.length > 1 && new Set(top.map((candidate) => cents(candidate.value))).size > 1) {
      return { value: chosen.value, sure: false, why: "The receipt shows more than one total." };
    }
    return { value: chosen.value, sure: true };
  }
  if (paid !== null && paid > 0) return { value: paid, sure: false, why: "No total was found; this is cash minus change." };
  const others = upper.flatMap((text) => (NOT_TOTAL.test(text) ? [] : amountsIn(text)));
  if (others.length === 0) return null;
  return { value: Math.max(...others), sure: false, why: "No total was found; this is the largest amount on the receipt." };
}

function iso(year: number, month: number, day: number): string | null {
  const full = year < 100 ? 2000 + year : year;
  const value = `${full}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return isValidISODate(value) ? value : null;
}

/** Every date written on a line, in the forms receipts use. Numeric dates are read month first, as in the Philippines. */
export function datesIn(text: string): string[] {
  const found: string[] = [];
  const source = text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, "0");
  for (const match of source.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
    const value = iso(Number(match[1]), Number(match[2]), Number(match[3]));
    if (value) found.push(value);
  }
  for (const match of source.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/g)) {
    const [a, b, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    // Month first unless the first number can't be a month.
    const value = a > 12 ? iso(year, b, a) : iso(year, a, b);
    if (value) found.push(value);
  }
  for (const match of source.matchAll(/\b([A-Za-z]{3,9})\.?[\s-]*(\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:,\s*|[\s-]+)(\d{4}|\d{2})\b/g)) {
    const month = MONTHS[match[1].slice(0, match[1].toLowerCase().startsWith("sept") ? 4 : 3).toLowerCase()];
    const value = month ? iso(Number(match[3]), month, Number(match[2])) : null;
    if (value) found.push(value);
  }
  for (const match of source.matchAll(/\b(\d{1,2})[\s-]*([A-Za-z]{3,9})\.?(?:,\s*|[\s-]+)(\d{4}|\d{2})\b/g)) {
    const month = MONTHS[match[2].slice(0, 3).toLowerCase()];
    const value = month ? iso(Number(match[3]), month, Number(match[1])) : null;
    if (value) found.push(value);
  }
  return found;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000);
}

export function findReceiptDate(lines: ReceiptLine[], today: string): ReceiptField<string> | null {
  const labelled: string[] = [];
  const any: string[] = [];
  for (const line of lines) {
    const dates = datesIn(line.text);
    if (/\bDATE\b/i.test(line.text)) labelled.push(...dates);
    any.push(...dates);
  }
  // A receipt is from the past: not after today, and rarely over a year old.
  const plausible = (value: string) => daysBetween(value, today) <= 1 && daysBetween(today, value) <= 366;
  const pick = labelled.find(plausible) ?? any.find(plausible);
  if (pick) return { value: pick, sure: true };
  const first = labelled[0] ?? any[0];
  return first ? { value: first, sure: false, why: "The date looks unlikely; check it." } : null;
}

function titleCase(text: string): string {
  if (/[a-z]/.test(text) && /[A-Z]/.test(text)) return text;
  return text.toLowerCase().replace(/(^|[\s&(/-])([a-z])/g, (_, space: string, letter: string) => space + letter.toUpperCase());
}

export function findReceiptStore(lines: ReceiptLine[]): ReceiptField<string> | null {
  for (const line of lines.slice(0, 6)) {
    // A name OCR could barely read is worse than none.
    if (line.confidence < 50) continue;
    const text = line.text.replace(/[|_~=*•·]+/g, " ").replace(/\s+/g, " ").trim();
    const letters = text.replace(/[^A-Za-z]/g, "").length;
    if (letters < 3 || letters < text.replace(/\s/g, "").length * 0.6) continue;
    if (NOT_STORE.test(text.toUpperCase())) continue;
    if (amountsIn(text).length > 0 || datesIn(text).length > 0) continue;
    return { value: titleCase(text), sure: false, why: "Check the store name." };
  }
  return null;
}

/**
 * The previous payee a store name read from a receipt refers to, so its usual category and bucket apply:
 * the same name, or one that starts with the other (4 letters or more), ignoring case, spaces and punctuation.
 */
export function matchKnownPayee(store: string, payees: string[]): string | null {
  const key = (text: string) => normalizeText(text).replace(/[^a-z0-9]/g, "");
  const read = key(store);
  if (read.length < 3) return null;
  const exact = payees.find((payee) => key(payee) === read);
  if (exact) return exact;
  const close = payees
    .filter((payee) => {
      const known = key(payee);
      const [short, long] = known.length <= read.length ? [known, read] : [read, known];
      return short.length >= 4 && long.startsWith(short);
    })
    .sort((a, b) => key(b).length - key(a).length);
  return close[0] ?? null;
}

/** Headings and labels that mark an app's transfer receipt rather than a store receipt. */
const TRANSFER_MARK =
  /\b(?:TRANSFER\s*(?:RESULT|AMOUNT|METHOD)|TRANSACTION\s*RECEIPT|SENT\s*VIA|SEND\s*MONEY|TOTAL\s*AMOUNT\s*SENT|SENT!|INSTAPAY|PESONET)\b/i;

export function looksLikeTransfer(lines: ReceiptLine[]): boolean {
  return lines.filter((line) => TRANSFER_MARK.test(line.text)).length >= 1 && lines.some((line) => /\bTO\b|SENT\s*VIA/i.test(line.text));
}

/** The wallet or bank named on a line like "G-Xchange, Inc. / GCash" or "BPI/ BPI Family Bank". */
function walletName(text: string): string | null {
  if (/gcash/i.test(text)) return "GCash";
  if (/\bmaya\b/i.test(text)) return "Maya";
  const after = text.split("/").pop()?.trim() ?? "";
  return /[A-Za-z]{3,}/.test(after) ? after : null;
}

/** Drops the icon OCR reads in front of a name: "(ic) ", "& ", "@ ", "© ", "6 ". */
function stripIcon(text: string): string {
  return text.replace(/^(?:(?:\([^)]{0,4}\)|[^A-Za-z\s]{1,3}|\d)\s+)+/, "").trim();
}

/**
 * Who a transfer was sent to: the name after "To", or, when the app hides it, the wallet or bank under it, or
 * (GCash) the name above the phone number. Never sure: names are hard to read beside their icons.
 */
export function findTransferPayee(lines: ReceiptLine[]): ReceiptField<string> | null {
  const toIndex = lines.findIndex((line) => /^\W{0,2}to\b(?!tal)/i.test(line.text));
  if (toIndex >= 0) {
    const name = stripIcon(lines[toIndex].text.replace(/^\W{0,2}to\b\s*/i, ""));
    if (name.replace(/[^A-Za-z]/g, "").length >= 2 && lines[toIndex].confidence >= 50) return { value: name, sure: false, why: "Check who this was sent to." };
    const next = lines[toIndex + 1];
    const wallet = next ? walletName(next.text) : null;
    if (wallet) return { value: wallet, sure: false, why: "The name was hidden, so the receiving bank or wallet is filled in." };
  }
  // GCash: the name sits above the phone number.
  const phone = lines.findIndex((line) => /^\+?\s?6\s?3\b|^0?9\d{2}[\s-]?\d{3}/.test(line.text.replace(/[^\d+\s-]/g, "").trim()) && /\d{3}/.test(line.text));
  const above = phone > 0 ? lines[phone - 1] : null;
  if (above && above.confidence >= 60 && /^[A-Za-z][A-Za-z .•*-]{1,40}$/.test(above.text)) return { value: above.text, sure: false, why: "Check who this was sent to." };
  return null;
}

export function findReference(lines: ReceiptLine[]): string | null {
  for (let index = 0; index < lines.length; index++) {
    const match = /\bref(?:erence)?\.?\s*(?:no\.?|number|#)?\s*:?\s*(.*)$/i.exec(lines[index].text);
    if (!match) continue;
    const pick = (text: string) => /^([A-Z0-9][A-Z0-9-]*(?:\s\d+)*)/i.exec(text.trim())?.[1] ?? "";
    const value = pick(match[1]) || pick(lines[index + 1]?.text ?? "");
    if (/\d{4}/.test(value.replace(/\D/g, ""))) return value.trim();
  }
  return null;
}

/** The user's active account a transfer receipt's receiver names, e.g. an account called "GCash" or "My GCash". */
export function ownAccountFor<A extends { id: string; name: string; archived?: boolean }>(data: { accounts: A[] }, receiver: string) {
  const key = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const read = key(receiver);
  if (read.length < 3) return null;
  return data.accounts.find((account) => !account.archived && (key(account.name) === read || (read.length >= 4 && key(account.name).includes(read)))) ?? null;
}

export function readReceipt(lines: ReceiptLine[], today: string): ReceiptRead {
  const kept = lines.map((line) => ({ ...line, text: line.text.trim() })).filter((line) => line.text !== "");
  const total = findReceiptTotal(kept);
  const date = findReceiptDate(kept, today);
  const reference = findReference(kept) ?? undefined;
  if (looksLikeTransfer(kept)) return { total, date, store: findTransferPayee(kept), transfer: true, ...(reference ? { reference } : {}) };
  return { total, date, store: findReceiptStore(kept), ...(reference ? { reference } : {}) };
}
