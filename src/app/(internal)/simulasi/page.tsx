"use client";
// Simulasi alur data (KF-02, design.md §3.6): animated F1–F9, telemetry feed, demo scenarios (admin only).
import { useState, type ReactNode } from "react";
import { ExternalLink, Pause, Play } from "lucide-react";
import { Badge, Banner, Button, DataTable, PageHeader, Panel, Segmented, Select, Toggle, type Column } from "@/components/ui";
import { canRunScenarios } from "@/lib/access";
import { NODE_IDS, WELLS, getPoint } from "@/lib/data/points";
import { fmtClock, fmtNum, fmtRelative } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { failNodeUplinks, reactivateNode, stopNode, triggerWellExceed } from "@/sim/scenarios";
import { useDemoStore } from "@/store/demo-store";
import { useSessionStore } from "@/store/session-store";
import { type PacketEvent, type SimSpeed, useSimStore } from "@/store/sim-store";
import { toast } from "@/store/ui-store";
import { FlowDiagram } from "./_components/FlowDiagram";

const FEED_KINDS = new Set(["uplink", "failed", "resent"]);

function SendStatus({ kind }: { kind: PacketEvent["kind"] }) {
  if (kind === "failed") return <Badge tone="warn">Disimpan di node</Badge>;
  if (kind === "resent") return <Badge>Dikirim ulang</Badge>;
  return <span className="text-n-700">Terkirim</span>;
}

const feedCols: Column<PacketEvent>[] = [
  { key: "t", header: "Waktu ukur", render: (e) => fmtClock(e.measuredAt ?? e.at) },
  { key: "node", header: "Node", render: (e) => <span className="font-semibold text-n-900">{e.nodeId}</span> },
  { key: "gw", header: "Gateway", render: (e) => e.gatewayId ?? "–" },
  {
    key: "v",
    header: "Nilai",
    numeric: true,
    render: (e) => (e.value === undefined ? "–" : `${fmtNum(e.value)} ${getPoint(e.nodeId ?? "")?.kind === "rob" ? "cm" : "m³/jam"}`),
  },
  { key: "b", header: "Baterai (%)", numeric: true, render: (e) => e.battery ?? "–" },
  { key: "r", header: "RSSI (dBm)", numeric: true, render: (e) => e.rssi ?? "–" },
  { key: "s", header: "SNR (dB)", numeric: true, render: (e) => (e.snr === undefined ? "–" : fmtNum(e.snr)) },
  { key: "k", header: "Status kirim", render: (e) => <SendStatus kind={e.kind} /> },
];

export default function SimulasiPage() {
  const now = useNow(2000);
  const role = useSessionStore((s) => s.session?.role);
  const { running, speed, log, setRunning, setSpeed } = useSimStore();
  const nodes = useDemoStore((s) => s.nodes);
  const intervals = useDemoStore((s) => s.settings.intervals);
  const admin = canRunScenarios(role);

  const sensorWells = WELLS.filter((w) => w.hasSensor).map((w) => w.id);
  const [wellId, setWellId] = useState("SMR-07");
  const [stopId, setStopId] = useState("ROB-03");
  const [failId, setFailId] = useState("SMR-02");
  const [nodeFilter, setNodeFilter] = useState("all");
  const [frozen, setFrozen] = useState<PacketEvent[] | null>(null);

  const source = frozen ?? log;
  const feed = source.filter((e) => FEED_KINDS.has(e.kind) && (nodeFilter === "all" || e.nodeId === nodeFilter)).slice(0, 50);

  const info = (title: string, description: string) => toast({ tone: "info", title, description });

  return (
    <>
      <PageHeader
        title="Simulasi alur data"
        description="Aliran paket F1–F9. Waktu dipercepat: 1 siklus ≈ 5 detik."
        actions={
          admin ? (
            <>
              <Button variant="secondary" icon={running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} onClick={() => setRunning(!running)}>
                {running ? "Jeda" : "Lanjutkan"}
              </Button>
              <Segmented<"1" | "2" | "4">
                label="Kecepatan"
                value={String(speed) as "1" | "2" | "4"}
                onChange={(v) => setSpeed(Number(v) as SimSpeed)}
                items={[
                  { key: "1", label: "1×" },
                  { key: "2", label: "2×" },
                  { key: "4", label: "4×" },
                ]}
              />
            </>
          ) : (
            <Badge>Mode lihat</Badge>
          )
        }
      />

      {!running && (
        <div className="mb-4">
          <Banner>Simulator dijeda. Data tidak bertambah.</Banner>
        </div>
      )}

      <Panel
        title="Diagram Alur Data"
        actions={<span className="text-caption text-n-500">Waktu dipercepat (kecepatan {speed}×)</span>}
      >
        <FlowDiagram />
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-caption text-n-500">
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden /> Paket uplink
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full border-2 border-primary bg-white" aria-hidden /> Downlink (F9)
          </li>
          <li className="flex items-center gap-1.5">
            <span className="font-semibold text-danger-700" aria-hidden>
              ×
            </span>{" "}
            Gagal kirim, disimpan di node (store-and-forward)
          </li>
          <li>Node bangun tiap 15–30 menit; di simulator 1 siklus ≈ 5 detik.</li>
        </ul>
      </Panel>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel
          title="Feed telemetri"
          flush
          className="min-w-0 lg:col-span-7"
          actions={
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="w-32">
                <Select aria-label="Filter node" value={nodeFilter} onChange={(e) => setNodeFilter(e.target.value)}>
                  <option value="all">Semua node</option>
                  {NODE_IDS.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </Select>
              </div>
              <Toggle label="Jeda feed" checked={frozen !== null} onChange={(v) => setFrozen(v ? log : null)} />
            </div>
          }
        >
          {feed.length === 0 ? (
            <p className="p-4 text-small text-n-500">{running ? "Menunggu paket pertama…" : "Simulator dijeda. Data tidak bertambah."}</p>
          ) : (
            <div className="max-h-[460px] overflow-y-auto">
              <DataTable columns={feedCols} rows={feed} rowKey={(e) => String(e.seq)} caption="Feed telemetri, terbaru di atas" />
            </div>
          )}
        </Panel>

        <div className="space-y-4 lg:col-span-5">
          <Panel title="Skenario demo">
            {!admin ? (
              <p className="text-small text-n-500">Mode lihat. Pemicu skenario hanya untuk administrator.</p>
            ) : (
              <div className="space-y-4">
                <ScenarioRow
                  label="(a) Sumur melewati ambang"
                  value={wellId}
                  options={sensorWells}
                  onChange={setWellId}
                  onRun={() => {
                    triggerWellExceed(wellId);
                    info("Skenario (a) dijalankan", `${wellId} mengirim pada siklus berikutnya dengan volume di atas kuota.`);
                  }}
                />
                <ScenarioRow
                  label="(b) Hentikan node"
                  value={stopId}
                  options={NODE_IDS}
                  onChange={setStopId}
                  onRun={() => {
                    stopNode(stopId);
                    info("Skenario (b) dijalankan", `${stopId} berhenti mengirim. Alarm muncul setelah 2 × interval kirim.`);
                  }}
                >
                  <Button
                    variant="secondary"
                    onClick={() => {
                      reactivateNode(stopId);
                      info("Node diaktifkan kembali", `${stopId} mengirim pada siklus berikutnya.`);
                    }}
                  >
                    Aktifkan kembali
                  </Button>
                </ScenarioRow>
                <ScenarioRow
                  label="(c) Gagal kirim (store-and-forward)"
                  value={failId}
                  options={NODE_IDS}
                  onChange={setFailId}
                  onRun={() => {
                    failNodeUplinks(failId);
                    info("Skenario (c) dijalankan", `${failId} gagal kirim 3 kali, lalu mengirim ulang antrean.`);
                  }}
                />
                <div>
                  <p className="mb-1.5 text-small font-medium text-n-700">(d) Laporan warga</p>
                  <a href="/publik/lapor" target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-small font-semibold text-primary hover:underline">
                    Buka formulir laporan publik <ExternalLink size={14} aria-hidden />
                  </a>
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Status Node" flush>
            <div className="max-h-[320px] overflow-auto">
              <table className="w-full text-small">
                <caption className="sr-only">Status node sensor</caption>
                <thead>
                  <tr className="border-b border-n-100 bg-n-50/90 text-caption font-semibold text-n-500">
                    <th scope="col" className="h-10 px-4 text-left">
                      Node
                    </th>
                    <th scope="col" className="h-10 px-4 text-right">
                      Antrean
                    </th>
                    <th scope="col" className="h-10 px-4 text-left">
                      Terakhir kirim
                    </th>
                    <th scope="col" className="h-10 px-4 text-left">
                      Keterangan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {NODE_IDS.map((id) => {
                    const n = nodes[id];
                    return (
                      <tr key={id} className="h-10 border-b border-n-100/80 text-n-700 last:border-b-0">
                        <td className="px-4 font-semibold text-n-900">{id}</td>
                        <td className="px-4 text-right tabular-nums">{n?.queue.length ?? 0}</td>
                        <td className="px-4 whitespace-nowrap">{n ? fmtRelative(n.lastSeenAt, now) : "–"}</td>
                        <td className="px-4 whitespace-nowrap">
                          {n?.stopped ? (
                            <span className="text-off-600">Tidak mengirim</span>
                          ) : n?.failRemaining ? (
                            "Gagal kirim"
                          ) : (
                            `Interval ${intervals[id] ?? "–"} menit`
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

function ScenarioRow({
  label,
  value,
  options,
  onChange,
  onRun,
  children,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
  onRun: () => void;
  children?: ReactNode;
}) {
  return (
    <div>
      <p className="mb-1.5 text-small font-medium text-n-700">{label}</p>
      <div className="flex flex-wrap gap-2">
        <div className="w-32">
          <Select aria-label={`Titik untuk ${label}`} value={value} onChange={(e) => onChange(e.target.value)}>
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </Select>
        </div>
        <Button onClick={onRun}>Jalankan</Button>
        {children}
      </div>
    </div>
  );
}
