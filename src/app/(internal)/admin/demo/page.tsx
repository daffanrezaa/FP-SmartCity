"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button, Modal, PageHeader } from "@/components/ui";
import { resetDemo } from "@/sim/scenarios";
import { toast } from "@/store/ui-store";

export default function DemoPage() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title="Data Demo" description="Kembalikan data prototipe ke kondisi awal" />
      <section className="max-w-xl rounded-2xl bg-white p-6 shadow-card">
        <h2 className="font-heading text-h3 text-n-900">Reset Data Demo</h2>
        <p className="mt-1.5 text-body text-n-700">Menghapus alarm, laporan, input manual, dan pengaturan, lalu memuat ulang data awal.</p>
        <Button variant="danger-outline" icon={<RotateCcw size={16} aria-hidden />} className="mt-5" onClick={() => setOpen(true)}>
          Reset data demo
        </Button>
      </section>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Reset data demo?"
        description="Semua perubahan selama demo akan hilang dan tidak dapat dibatalkan."
        actions={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo();
                setOpen(false);
                toast({ tone: "success", title: "Data demo direset", description: "Semua data kembali ke kondisi awal." });
              }}
            >
              Reset
            </Button>
          </>
        }
      />
    </>
  );
}
