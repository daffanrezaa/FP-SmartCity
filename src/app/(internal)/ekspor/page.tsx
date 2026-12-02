"use client";
import { ExportView } from "@/components/export/ExportView";
import { PageHeader } from "@/components/ui";

export default function EksporPage() {
  return (
    <>
      <PageHeader title="Ekspor Data" description="Unduh data dalam format CSV atau PDF dengan filter wilayah dan periode" />
      <ExportView />
    </>
  );
}
