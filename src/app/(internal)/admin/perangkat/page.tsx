"use client";
// Admin: change node send interval via LoRaWAN downlink (F9). The simulator delivers it after the
// node's next uplink and logs a "downlink" packet event (visible in /simulasi).
import { useState } from "react";
import { Send } from "lucide-react";
import { Badge, Button, DataTable, PageHeader, Panel, Select } from "@/components/ui";
import { NODE_IDS, getPoint } from "@/lib/data/points";
import { fmtClock, fmtDateTime } from "@/lib/format";
import type { Downlink, IntervalMinutes } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useSimStore } from "@/store/sim-store";
import { toast } from "@/store/ui-store";

const OPTIONS: IntervalMinutes[] = [15, 20, 30];

function DownlinkBadge({ dl }: { dl?: Downlink }) {
  if (!dl) return <span className="text-n-500">—</span>;
  if (dl.status === "queued") return <Badge tone="warn">Antre ({dl.interval} menit)</Badge>;
  if (dl.status === "sent") return <Badge tone="ok">Terkirim {dl.doneAt ? fmtClock(dl.doneAt) : ""}</Badge>;
  return <Badge tone="danger">Gagal (node tidak aktif)</Badge>;
}

export default function PerangkatPage() {
  const intervals = useDemoStore((s) => s.settings.intervals);
  const downlinks = useDemoStore((s) => s.settings.downlinks);
  const queueDownlink = useDemoStore((s) => s.queueDownlink);
  const log = useSimStore((s) => s.log);
  const [pick, setPick] = useState<Record<string, IntervalMinutes>>({});

  const f9 = log.filter((e) => e.kind === "downlink").slice(0, 10);

  function send(id: string) {
    const interval = pick[id] ?? intervals[id];
    queueDownlink(id, interval);
    toast({ tone: "info", title: "Downlink diantrekan", description: `Dikirim saat ${id} bangun pada siklus berikutnya.` });
  }

  return (
    <>
      <PageHeader title="Perangkat dan downlink" description="Ubah interval kirim node melalui downlink (F9)" />
      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title="Node sensor" flush className="min-w-0 xl:col-span-8">
          <DataTable<string>
            caption="Node sensor dan status downlink"
            rows={NODE_IDS}
            rowKey={(id) => id}
            columns={[
              { key: "id", header: "Node/titik", render: (id) => <span className="font-medium tabular-nums">{id}</span> },
              { key: "kind", header: "Jenis", render: (id) => (getPoint(id)?.kind === "well" ? "Flow meter sumur" : "Sensor level rob") },
              { key: "gw", header: "Gateway", render: (id) => getPoint(id)?.gatewayId ?? "-" },
              { key: "cur", header: "Interval saat ini", render: (id) => `${intervals[id]} menit` },
              {
                key: "new",
                header: "Interval baru",
                render: (id) => (
                  <div className="w-32">
                    <Select
                      aria-label={`Interval baru ${id}`}
                      className="h-8"
                      value={pick[id] ?? intervals[id]}
                      onChange={(e) => setPick({ ...pick, [id]: Number(e.target.value) as IntervalMinutes })}
                    >
                      {OPTIONS.map((o) => (
                        <option key={o} value={o}>
                          {o} menit
                        </option>
                      ))}
                    </Select>
                  </div>
                ),
              },
              { key: "dl", header: "Status downlink", render: (id) => <DownlinkBadge dl={downlinks[id]} /> },
              {
                key: "act",
                header: "Aksi",
                render: (id) => (
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Send size={16} />}
                    disabled={(pick[id] ?? intervals[id]) === intervals[id] || downlinks[id]?.status === "queued"}
                    onClick={() => send(id)}
                  >
                    Kirim downlink
                  </Button>
                ),
              },
            ]}
          />
          <p className="border-t border-n-100 px-5 py-2.5 text-caption text-n-500">Downlink dikirim saat node bangun pada siklus berikutnya.</p>
        </Panel>

        <Panel title="Log F9 di Simulator" className="self-start xl:col-span-4">
          {f9.length === 0 ? (
            <p className="text-small text-n-500">Belum ada downlink terkirim pada sesi simulator ini.</p>
          ) : (
            <ul className="space-y-2.5 text-small">
              {f9.map((e) => (
                <li key={e.seq} className="flex items-center justify-between gap-2 border-b border-n-100 pb-2.5 last:border-0 last:pb-0">
                  <span className="tabular-nums text-n-900">
                    <strong className="font-semibold">{e.nodeId}</strong> ({e.label})
                  </span>
                  <span className="text-caption text-n-500 tabular-nums">{fmtDateTime(e.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
