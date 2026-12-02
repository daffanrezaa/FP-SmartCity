import type { ReactNode } from "react";
import { OperatorShell } from "@/components/shell/OperatorShell";

export default function OperatorLayout({ children }: { children: ReactNode }) {
  return <OperatorShell>{children}</OperatorShell>;
}
