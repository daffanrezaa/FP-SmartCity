"use client";
// Admin thresholds: well quota (m³/hari) and rob level (cm), filled per the competent agency.
import { useState } from "react";
import { Banner, Button, DataTable, Input, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { ROB_SENSORS, WELLS, companyName } from "@/lib/data/points";
import { fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import type { RobSensor, Well } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { currentValue, pointStatus } from "@/store/selectors";
import { toast } from "@/store/ui-store";

function parse(v: string): number | null {
  const t = v.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

export default function AmbangPage() {
  const now = useNow();
  const thresholds = useDemoStore((s) => s.settings.thresholds);
  const setThresholds = useDemoStore((s) => s.setThresholds);
  useDemoStore((s) => s.telemetry.latest);
  useDemoStore((s) => s.alarms);
  const s = useDemoStore.getState();
  const [draft, setDraft] = useState<Record<string, string>>({});

  const value = (id: string) => draft[id] ?? String(thresholds[id] ?? "");
  const errorOf = (id: string, kind: "well" | "rob"): string | undefined => {
    if (draft[id] === undefined) return;
    const n = parse(draft[id]);
    if (draft[id].trim() === "") return "Wajib diisi.";
    if (kind === "rob" && (n === null || n > 500)) return "Masukkan nilai 0–500 cm.";
    if (n === null) return "Masukkan angka 0 atau lebih.";
  };
  const changed = Object.keys(draft).filter((id) => parse(draft[id]) !== thresholds[id]);
  const hasError = Object.keys(draft).some((id) => errorOf(id, id.startsWith("ROB") ? "rob" : "well"));

  function save() {
    if (hasError || !changed.length) return;
    setThresholds(Object.fromEntries(changed.map((id) => [id, parse(draft[id])!])));
    setDraft({});
    toast({ tone: "success", title: "Ambang disimpan", description: "Status titik dihitung ulang." });
  }

  const cell = (id: string, kind: "well" | "rob", unit: string) => {
    const err = errorOf(id, kind);
    return (
      <div className="ml-auto w-32">
        <Input
          aria-label={`Ambang ${id} (${unit})`}
          inputMode="decimal"
          suffix={unit}
          value={value(id)}
          invalid={Boolean(err)}
          title={err}
          onChange={(e) => setDraft({ ...draft, [id]: e.target.value })}
          className="h-8"
        />
        {err && <p className="mt-0.5 text-right text-caption whitespace-normal text-danger-700">{err}</p>}
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Ambang"
        description="Kuota sumur dan ambang level rob diisi sesuai ketetapan instansi berwenang"
        actions={
          <Button onClick={save} disabled={!changed.length || hasError}>
            Simpan perubahan{changed.length ? ` (${changed.length})` : ""}
          </Button>
        }
      />
      <Banner>Ambang diisi sesuai ketetapan instansi berwenang. Nilai awal adalah ilustrasi.</Banner>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Kuota sumur (m³/hari)" flush className="min-w-0">
          <DataTable<Well>
            caption="Kuota sumur"
            rows={WELLS}
            rowKey={(w) => w.id}
            columns={[
              { key: "id", header: "ID", render: (w) => <span className="font-medium tabular-nums">{w.id}</span> },
              { key: "co", header: "Perusahaan", render: (w) => companyName(w.companyId) },
              { key: "kw", header: "Kawasan", render: (w) => w.kawasan },
              { key: "q", header: "Kuota", numeric: true, render: (w) => cell(w.id, "well", "m³") },
              { key: "use", header: "Pemakaian hari ini (m³)", numeric: true, render: (w) => fmtNum(currentValue(s, w.id, now) ?? 0) },
              { key: "st", header: "Status", render: (w) => <StatusBadge variant="dot" status={pointStatus(s, w.id, now)} /> },
            ]}
          />
        </Panel>
        <Panel title="Ambang level rob (cm)" flush className="min-w-0 self-start">
          <DataTable<RobSensor>
            caption="Ambang level rob"
            rows={ROB_SENSORS}
            rowKey={(r) => r.id}
            columns={[
              { key: "id", header: "ID", render: (r) => <span className="font-medium tabular-nums">{r.id}</span> },
              { key: "kw", header: "Kawasan", render: (r) => r.kawasan },
              { key: "t", header: "Ambang", numeric: true, render: (r) => cell(r.id, "rob", "cm") },
              {
                key: "lvl",
                header: "Level terkini (cm)",
                numeric: true,
                render: (r) => {
                  const v = currentValue(s, r.id, now);
                  return v !== undefined ? fmtNum(v) : "-";
                },
              },
              { key: "st", header: "Status", render: (r) => <StatusBadge variant="dot" status={pointStatus(s, r.id, now)} /> },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
