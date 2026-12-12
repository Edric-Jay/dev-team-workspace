import { roundMoney } from "./money";
import { nextPeriod, periodContaining, previousPeriod } from "./periods";
import { remainingAmount } from "./rollover";
import { inPeriod, spentForBucket } from "./ledger";
import type { BucketPeriodSetting, Period, WorkspaceData } from "./types";

export type BucketFigures = {
  bucketId: string;
  spent: number;
  limit: number;
  incoming: number;
  remaining: number;
  rolloverOn: boolean;
};

const MAX_ROLLOVER_STEPS = 520;

function settingFor(data: WorkspaceData, bucketId: string, periodStart: string): BucketPeriodSetting | undefined {
  return data.bucketSettings.find((setting) => setting.bucketId === bucketId && setting.periodStart === periodStart);
}

export function figuresForBucket(data: WorkspaceData, paydays: string[], bucketId: string, period: Period): BucketFigures {
  const chain: Period[] = [];
  let cursor = period;
  for (let step = 0; step < MAX_ROLLOVER_STEPS; step += 1) {
    chain.push(cursor);
    const previous = previousPeriod(paydays, cursor);
    if (!previous) break;
    const previousSetting = settingFor(data, bucketId, previous.start);
    if (!previousSetting?.rolloverEnabled) break;
    cursor = previous;
  }
  chain.reverse();

  let incoming = 0;
  let figures: BucketFigures = {
    bucketId,
    spent: 0,
    limit: 0,
    incoming: 0,
    remaining: 0,
    rolloverOn: false,
  };

  for (const item of chain) {
    const setting = settingFor(data, bucketId, item.start);
    const limit = setting?.limitAmount ?? 0;
    const rolloverOn = setting?.rolloverEnabled ?? false;
    const spent = spentForBucket(data, bucketId, item);
    const remaining = remainingAmount(limit, incoming, spent);
    const outgoing = rolloverOn ? Math.max(0, remaining) : 0;
    if (item.start === period.start) {
      figures = { bucketId, spent, limit, incoming, remaining, rolloverOn };
    }
    incoming = roundMoney(outgoing);
  }

  return figures;
}

export function transactionsInPeriod(data: WorkspaceData, period: Period) {
  return data.transactions.filter((transaction) => inPeriod(transaction.date, period));
}

export function periodForDate(paydays: string[], date: string): Period | null {
  return periodContaining(paydays, date);
}

export function shiftPeriod(paydays: string[], period: Period, direction: -1 | 1): Period | null {
  return direction < 0 ? previousPeriod(paydays, period) : nextPeriod(paydays, period);
}
