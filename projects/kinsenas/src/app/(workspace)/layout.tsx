import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { PageSkeleton } from "@/components/skeletons";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell>
      <Suspense fallback={<PageSkeleton kind="cards" />}>{children}</Suspense>
    </Shell>
  );
}
