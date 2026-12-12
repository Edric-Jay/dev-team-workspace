import {
  ArrowDownLeft,
  ArrowLeftRight,
  Bus,
  CircleEllipsis,
  Gamepad2,
  Heart,
  HeartPulse,
  House,
  PiggyBank,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Tag,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { roundMoney } from "../domain/money";

export type CategoryStyle = { icon: LucideIcon; color: string };

const STYLES: Record<string, CategoryStyle> = {
  groceries: { icon: ShoppingBasket, color: "var(--cat-green)" },
  dining: { icon: UtensilsCrossed, color: "var(--cat-orange)" },
  housing: { icon: House, color: "var(--cat-blue)" },
  transport: { icon: Bus, color: "var(--cat-cyan)" },
  health: { icon: HeartPulse, color: "var(--cat-rose)" },
  shopping: { icon: ShoppingBag, color: "var(--cat-pink)" },
  clothing: { icon: Shirt, color: "var(--cat-indigo)" },
  leisure: { icon: Gamepad2, color: "var(--cat-amber)" },
  other: { icon: CircleEllipsis, color: "var(--cat-slate)" },
  needs: { icon: ShieldCheck, color: "var(--cat-blue)" },
  wants: { icon: Heart, color: "var(--cat-orange)" },
  savings: { icon: PiggyBank, color: "var(--cat-green)" },
};

export const FALLBACK_STYLE: CategoryStyle = { icon: Tag, color: "var(--cat-slate)" };
export const INCOME_STYLE: CategoryStyle = { icon: ArrowDownLeft, color: "var(--positive)" };
export const TRANSFER_STYLE: CategoryStyle = { icon: ArrowLeftRight, color: "var(--cat-slate)" };

export function styleFor(name: string | null | undefined): CategoryStyle {
  if (!name) return FALLBACK_STYLE;
  return STYLES[name.trim().toLowerCase()] ?? FALLBACK_STYLE;
}

export type BucketProgress = {
  available: number;
  remaining: number;
  percent: number;
  over: boolean;
  nearLimit: boolean;
  /** Absolute amount for the "left" or "over" label; never negative. */
  labelAmount: number;
};

export function bucketProgress(figures: { spent: number; limit: number; incoming: number; remaining: number }): BucketProgress {
  const available = roundMoney(figures.limit + figures.incoming);
  const remaining = roundMoney(figures.remaining);
  const over = remaining < 0;
  const ratio = available > 0 ? figures.spent / available : figures.spent > 0 ? 1 : 0;
  const percent = over ? 100 : Math.min(100, Math.max(0, ratio * 100));
  return {
    available,
    remaining,
    percent,
    over,
    nearLimit: !over && percent > 85,
    labelAmount: Math.abs(remaining) === 0 ? 0 : Math.abs(remaining),
  };
}

export type ForecastBadge = { label: "Covered" | "Short" | "No plan" | "Waiting"; tone: "positive" | "negative" | "neutral" | "warning" };

export function forecastBadge(line: string): ForecastBadge {
  if (line === "Payday salary covers the planned take-home.") return { label: "Covered", tone: "positive" };
  if (line === "Payday salary does not cover the planned take-home.") return { label: "Short", tone: "negative" };
  if (line === "No plan yet.") return { label: "No plan", tone: "neutral" };
  return { label: "Waiting", tone: "warning" };
}
