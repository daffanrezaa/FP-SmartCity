import type { ReactNode } from "react";
import { InternalShell } from "@/components/shell/InternalShell";

/** Admin & petugas routes. Guard + simulator live in the shell. */
export default function InternalLayout({ children }: { children: ReactNode }) {
  return <InternalShell>{children}</InternalShell>;
}
