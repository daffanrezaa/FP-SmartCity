import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { EmptyState, buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <EmptyState
        icon={FileQuestion}
        title="Halaman tidak ditemukan."
        action={
          <Link href="/dashboard" className={buttonClass("secondary")}>
            Kembali ke dashboard
          </Link>
        }
      />
    </div>
  );
}
