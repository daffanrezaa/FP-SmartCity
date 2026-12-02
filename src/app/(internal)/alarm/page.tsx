"use client";
// Alarm (KF-05, design.md §3.5): list, filters, acknowledge, Telegram/email preview (not sent).
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BellOff, Check, Mail, Send } from "lucide-react";
import { AlarmTypeBadge, alarmStatusLabel } from "@/components/point/alarm-labels";
import { Button, EmptyState, Input, PageHeader, Panel, Segmented, Select, Tabs, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KAWASAN_LIST, getPoint } from "@/lib/data/points";
import { dateKey, fmtClock, fmtDateTime, fmtDateTimeText, fmtNum } from "@/lib/format";
import { buildNotification } from "@/lib/notifications";
import type { Alarm, AlarmStatus, AlarmType } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useSessionStore } from "@/store/session-store";
import { toast } from "@/store/ui-store";

type Tab = AlarmStatus | "all";

function valueText(a: Alarm): string {
  const p = getPoint(a.pointId);
  if (a.type === "offline") {
    const last = a.lastSeenAt ?? a.startedAt;
    return `Terakhir ${dateKey(last) === dateKey(a.startedAt) ? `${fmtClock(last)} WIB` : fmtDateTime(last)}`;
  }
  const unit = p?.kind === "well" ? "m³" : "cm";
  return `${fmtNum(a.value ?? 0)} / ${fmtNum(a.threshold ?? 0)} ${unit}`;
}

function AlarmView() {
  const alarms = useDemoStore((s) => s.alarms);
  const intervals = useDemoStore((s) => s.settings.intervals);
  const acknowledge = useDemoStore((s) => s.acknowledgeAlarm);
  const userName = useSessionStore((s) => s.session?.userName ?? "Petugas");
  const idParam = useSearchParams().get("id");

  const initial = alarms.find((a) => a.id === idParam);
  const [tab, setTab] = useState<Tab>(initial ? initial.status : "active");
  const [selectedId, setSelectedId] = useState<string | null>(initial?.id ?? null);
  const [type, setType] = useState<"all" | AlarmType>("all");
  const [kawasan, setKawasan] = useState("all");
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState<"telegram" | "email">("telegram");
  const [lastParam, setLastParam] = useState(idParam);
  const detailRef = useRef<HTMLDivElement>(null);

  // Toast "Lihat alarm" while already on /alarm changes ?id=.
  if (idParam !== lastParam) {
    setLastParam(idParam);
    const a = alarms.find((x) => x.id === idParam);
    if (a) {
      setSelectedId(a.id);
      setTab(a.status);
    }
  }

  // Rows that appear after the page opened get a danger-50 background that fades in 2 s (design.md §3.5).
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Record<string, "new" | "fade">>({});
  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(alarms.map((a) => a.id));
      return;
    }
    const known = seen.current;
    const added = alarms.filter((a) => !known.has(a.id)).map((a) => a.id);
    if (!added.length) return;
    added.forEach((id) => known.add(id));
    const set = (stage?: "new" | "fade") =>
      setFresh((f) => {
        const next = { ...f };
        for (const id of added) {
          if (stage) next[id] = stage;
          else delete next[id];
        }
        return next;
      });
    set("new");
    // Not cleared on re-run: the store emits a new alarms array every tick.
    setTimeout(() => set("fade"), 50);
    setTimeout(() => set(), 2100);
  }, [alarms]);

  const q = query.trim().toUpperCase();
  const filtered = alarms
    .filter((a) => (tab === "all" ? true : a.status === tab))
    .filter((a) => type === "all" || a.type === type)
    .filter((a) => kawasan === "all" || getPoint(a.pointId)?.kawasan === kawasan)
    .filter((a) => !q || a.id.includes(q) || a.pointId.includes(q))
    .sort((a, b) => b.startedAt - a.startedAt);

  const selected = alarms.find((a) => a.id === selectedId) ?? null;
  const count = (s: AlarmStatus) => alarms.filter((a) => a.status === s).length;

  const select = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <>
      <PageHeader title="Alarm" description="Peringatan ambang dan sensor tidak aktif" />

      <Tabs<Tab>
        label="Status alarm"
        value={tab}
        onChange={setTab}
        items={[
          { key: "active", label: "Aktif", count: count("active") },
          { key: "acknowledged", label: "Diakui", count: count("acknowledged") },
          { key: "resolved", label: "Selesai", count: count("resolved") },
          { key: "all", label: "Semua", count: alarms.length },
        ]}
      />

      <div className="mt-4 flex flex-wrap gap-2">
        <div className="w-full sm:w-48">
          <Select aria-label="Jenis alarm" value={type} onChange={(e) => setType(e.target.value as "all" | AlarmType)}>
            <option value="all">Semua jenis</option>
            <option value="threshold">Melewati ambang</option>
            <option value="offline">Sensor tidak aktif</option>
          </Select>
        </div>
        <div className="w-full sm:w-48">
          <Select aria-label="Kawasan" value={kawasan} onChange={(e) => setKawasan(e.target.value)}>
            <option value="all">Semua kawasan</option>
            {KAWASAN_LIST.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-48">
          <Input aria-label="Cari ID alarm atau titik" placeholder="Cari ID" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Panel flush className="min-w-0 lg:col-span-7">
          {filtered.length === 0 ? (
            <EmptyState
              icon={BellOff}
              title={tab === "active" ? "Tidak ada alarm aktif" : "Tidak ada alarm"}
              description={
                tab === "active"
                  ? "Alarm muncul bila nilai melewati ambang atau sensor tidak mengirim data sesuai jadwal."
                  : "Ubah tab atau filter untuk melihat alarm lain."
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-small">
                <caption className="sr-only">Daftar alarm</caption>
                <thead>
                  <tr className="border-b border-n-100 bg-n-50/90 text-caption font-semibold text-n-500">
                    {["Waktu", "ID alarm", "Titik", "Jenis", "Nilai / ambang", ...(tab === "all" ? ["Status"] : [])].map((h) => (
                      <th key={h} scope="col" className="h-10 px-4 text-left whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => {
                    const active = a.id === selectedId;
                    return (
                      <tr
                        key={a.id}
                        onClick={() => select(a.id)}
                        aria-selected={active}
                        className={cn(
                          "h-12 cursor-pointer border-b border-n-100/80 text-n-700 transition-colors last:border-b-0",
                          fresh[a.id] && "duration-[2000ms] ease-out",
                          active ? "bg-teal-50/75 shadow-[inset_3px_0_0_var(--primary)]" : fresh[a.id] === "new" ? "bg-danger-50" : "bg-white hover:bg-n-50/90",
                        )}
                      >
                        <td className="px-4 whitespace-nowrap tabular-nums">{fmtDateTime(a.startedAt)}</td>
                        <td className="px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              select(a.id);
                            }}
                            className="font-semibold text-n-900 hover:underline"
                          >
                            {a.id}
                          </button>
                        </td>
                        <td className="px-4 whitespace-nowrap">
                          <Link href={`/titik/${a.pointId}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-primary hover:underline">
                            {a.pointId}
                          </Link>
                        </td>
                        <td className="px-4 whitespace-nowrap">
                          <AlarmTypeBadge type={a.type} />
                        </td>
                        <td className="px-4 whitespace-nowrap tabular-nums">{valueText(a)}</td>
                        {tab === "all" && <td className="px-4 whitespace-nowrap">{alarmStatusLabel(a.status)}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div ref={detailRef} className="scroll-mt-20 lg:col-span-5">
          {selected ? (
            <AlarmDetail
              alarm={selected}
              interval={intervals[selected.pointId]}
              channel={channel}
              onChannel={setChannel}
              onAcknowledge={() => {
                acknowledge(selected.id, userName);
                toast({ tone: "success", title: "Alarm diakui" });
              }}
            />
          ) : (
            <Panel>
              <p className="text-small text-n-500">Pilih alarm untuk melihat detail dan pratinjau notifikasi.</p>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function AlarmDetail({
  alarm,
  interval,
  channel,
  onChannel,
  onAcknowledge,
}: {
  alarm: Alarm;
  interval?: number;
  channel: "telegram" | "email";
  onChannel: (c: "telegram" | "email") => void;
  onAcknowledge: () => void;
}) {
  const p = getPoint(alarm.pointId);
  const preview = buildNotification(alarm, interval);
  return (
    <Panel title={`Detail ${alarm.id}`}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <AlarmTypeBadge type={alarm.type} />
          <span className="text-small text-n-500">Status: {alarmStatusLabel(alarm.status)}</span>
        </div>
        <p className="text-small text-n-700">
          <span className="font-semibold text-n-900">{alarm.pointId}</span>, {p?.kawasan}, Kec. {p?.district}
        </p>
        <p className="text-small text-n-700">{alarm.type === "threshold"
            ? `${fmtNum(alarm.value ?? 0)} ${p?.kind === "well" ? "m³ / kuota" : "cm / ambang"} ${fmtNum(alarm.threshold ?? 0)} ${p?.kind === "well" ? "m³" : "cm"}`
            : `Data terakhir ${fmtDateTimeText(alarm.lastSeenAt ?? alarm.startedAt)}`}</p>
        <p className="text-small text-n-500">Mulai {fmtDateTimeText(alarm.startedAt)}</p>
        {alarm.acknowledgedAt && (
          <p className="text-small text-n-500">
            Diakui oleh {alarm.acknowledgedBy} pada {fmtDateTime(alarm.acknowledgedAt)}
          </p>
        )}
        {alarm.resolvedAt && <p className="text-small text-n-500">Selesai {fmtDateTime(alarm.resolvedAt)}</p>}
        <div className="flex flex-wrap gap-2">
          {alarm.status === "active" && (
            <Button icon={<Check size={16} aria-hidden />} onClick={onAcknowledge}>
              Tandai diakui
            </Button>
          )}
          <Link href={`/titik/${alarm.pointId}`} className={buttonClass("secondary")}>
            Buka titik
          </Link>
        </div>
        {alarm.status !== "resolved" && (
          <p className="text-caption text-n-500">Alarm selesai otomatis saat nilai kembali normal atau sensor mengirim data lagi.</p>
        )}
      </div>

      {preview && (
        <div className="mt-5 border-t border-n-100 pt-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-[15px] font-semibold text-n-900">Pratinjau Notifikasi</h3>
            <Segmented<"telegram" | "email">
              label="Kanal notifikasi"
              value={channel}
              onChange={onChannel}
              items={[
                { key: "telegram", label: "Telegram" },
                { key: "email", label: "Email" },
              ]}
            />
          </div>
          {channel === "telegram" ? (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-caption font-semibold text-n-500">
                <Send size={14} className="text-primary" aria-hidden /> Telegram (Bot Pantau Pesisir)
              </p>
              <div className="space-y-0.5 rounded-xl bg-n-50 p-3.5 text-body text-n-900">
                {preview.telegramLines.map((l, i) => (
                  <p key={i} className={i === 0 ? "font-semibold" : undefined}>
                    {l}
                  </p>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-caption font-semibold text-n-500">
                <Mail size={14} className="text-primary" aria-hidden /> Email
              </p>
              <div className="overflow-hidden rounded-xl bg-n-50 text-body">
                <div className="space-y-0.5 border-b border-n-100 px-3.5 py-2.5 text-small">
                  <p>
                    <span className="text-n-500">Kepada: </span>
                    {preview.email.to}
                  </p>
                  <p>
                    <span className="text-n-500">Subjek: </span>
                    <span className="font-semibold text-n-900">{preview.email.subject}</span>
                  </p>
                </div>
                <div className="space-y-0.5 p-3.5 text-n-900">
                  {preview.email.body.map((l, i) => (
                    <p key={i}>{l}</p>
                  ))}
                </div>
              </div>
            </div>
          )}
          <p className="mt-2.5 text-caption text-n-500">Pesan tidak benar-benar dikirim dalam prototipe.</p>
        </div>
      )}
    </Panel>
  );
}

export default function AlarmPage() {
  return (
    <Suspense fallback={null}>
      <AlarmView />
    </Suspense>
  );
}
