"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { WorkspaceProvider } from "@/components/workspace";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2 }}>
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </MotionConfig>
  );
}
