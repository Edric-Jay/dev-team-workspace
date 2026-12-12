"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";
import { PwaSetup } from "@/components/pwa";
import { WorkspaceProvider } from "@/components/workspace";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.2 }}>
      <PwaSetup />
      <WorkspaceProvider>{children}</WorkspaceProvider>
    </MotionConfig>
  );
}
