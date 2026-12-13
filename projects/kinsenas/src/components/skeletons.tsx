"use client";

import { Card, Skeleton } from "@/components/ui";

export type SkeletonKind = "overview" | "list" | "cards";

/** A ledger-like row: icon, two lines, amount. */
function RowSkeleton({ wide }: { wide?: boolean }) {
  return (
    <div className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0">
      <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
      <div className="grid flex-1 gap-1.5">
        <Skeleton className={wide ? "h-3.5 w-2/3" : "h-3.5 w-1/2"} />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-3.5 w-16" />
    </div>
  );
}

function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <Card className="grid gap-3">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3 w-2/3" />
      <div className="mt-1 grid gap-2.5">
        {Array.from({ length: rows }, (_, index) => <Skeleton key={index} className="h-10" />)}
      </div>
    </Card>
  );
}

/** The shape of the page that is loading, so the content lands where the placeholders were. */
export function PageSkeleton({ kind }: { kind: SkeletonKind }) {
  if (kind === "overview") {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-44 rounded-[24px]" />
        <Card className="grid gap-1">
          <Skeleton className="mb-2 h-4 w-44" />
          {[true, false, true].map((wide, index) => <RowSkeleton key={index} wide={wide} />)}
        </Card>
        <div className="grid gap-4 lg:grid-cols-2">
          <CardSkeleton rows={3} />
          <CardSkeleton rows={4} />
        </div>
      </div>
    );
  }
  if (kind === "list") {
    return (
      <div className="grid gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 w-11" />
        </div>
        <Skeleton className="h-10" />
        <Card className="grid gap-1 px-3 md:px-4">
          <Skeleton className="mt-1 mb-1 h-3 w-24" />
          {[true, false, true, false, true, false].map((wide, index) => <RowSkeleton key={index} wide={wide} />)}
        </Card>
      </div>
    );
  }
  return (
    <div className="grid gap-4">
      <CardSkeleton rows={2} />
      <CardSkeleton rows={4} />
      <CardSkeleton rows={3} />
    </div>
  );
}
