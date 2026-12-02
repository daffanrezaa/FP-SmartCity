"use client";
import { ExportView } from "@/components/export/ExportView";
import { PageHeader } from "@/components/ui";
import { useSessionStore } from "@/store/session-store";

export default function OperatorEksporPage() {
  const companyId = useSessionStore((s) => s.session?.companyId) ?? "";
  return (
    <>
      <PageHeader title="Ekspor Data" description="Unduh data pengambilan air tanah sumur milik perusahaan Anda" />
      <ExportView operatorCompanyId={companyId} />
    </>
  );
}
