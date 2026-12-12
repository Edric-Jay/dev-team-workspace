import { roundMoney } from "./money";

export type RolloverInput = {
  limit: number;
  spent: number;
  rolloverOn: boolean;
  incoming?: number;
};

/** Outgoing rollover of one period becomes the next period's incoming rollover. */
export function rolloverIntoNext(previous: RolloverInput, nextStoredLimit: number): {
  incoming: number;
  storedLimit: number;
} {
  const incoming = previous.incoming ?? 0;
  const outgoing = previous.rolloverOn
    ? Math.max(0, roundMoney(previous.limit + incoming - previous.spent))
    : 0;
  return { incoming: outgoing, storedLimit: nextStoredLimit };
}

export function remainingAmount(limit: number, incoming: number, spent: number): number {
  return roundMoney(limit + incoming - spent);
}
