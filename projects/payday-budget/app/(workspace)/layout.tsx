import { Suspense } from "react";
import { Shell } from "@/components/shell";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <Shell>
      <Suspense fallback={<p role="status">Loading…</p>}>{children}</Suspense>
    </Shell>
  );
}
