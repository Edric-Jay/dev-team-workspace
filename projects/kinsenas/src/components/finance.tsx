import { formatMoney } from "@/lib/domain/money";
import { bucketProgress, forecastBadge, styleFor } from "@/lib/ui/category-style";
import { Badge, IconCircle, ProgressBar } from "@/components/ui";
import { cn } from "@/lib/utils";

export function ForecastStatus({ line, titleId }: { line: string; titleId: string }) {
  const badge = forecastBadge(line);
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-base font-semibold">Payday forecast</h2>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">{line}</p>
    </div>
  );
}

export function BucketMeter({
  name,
  spent,
  limit,
  incoming,
  remaining,
  currency,
  className,
}: {
  name: string;
  spent: number;
  limit: number;
  incoming: number;
  remaining: number;
  currency: string;
  className?: string;
}) {
  const style = styleFor(name);
  const progress = bucketProgress({ spent, limit, incoming, remaining });
  const fill = progress.over ? "var(--negative)" : progress.nearLimit ? "var(--warning-fill)" : style.color;
  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <div className="flex min-w-0 items-center gap-3">
        <IconCircle icon={style.icon} color={style.color} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{name}</span>
        <span className={cn("amount text-sm font-medium", progress.over ? "text-negative" : "text-foreground")}>
          {formatMoney(progress.labelAmount, currency)} {progress.over ? "over" : "left"}
        </span>
      </div>
      <ProgressBar percent={progress.percent} color={fill} />
      <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
        <span className="amount">
          {formatMoney(spent, currency)} spent of {formatMoney(progress.available, currency)}
        </span>
        {incoming !== 0 ? <span className="amount">· Incoming rollover {formatMoney(incoming, currency)}</span> : null}
        {progress.nearLimit ? <span className="text-warning">· Near limit</span> : null}
      </p>
    </div>
  );
}
