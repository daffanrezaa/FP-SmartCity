# Catatan Frontend — Pantau Pesisir

Prototipe frontend-only (Next.js 16 App Router, React 19, Tailwind v4, OpenLayers, Recharts, Zustand, jsPDF, lucide-react).
Acuan: `docs/spec.md` (bagian 8 mengalahkan `design.md`) dan `docs/design.md`.

```bash
npm install
npm run dev      # http://localhost:3000
npm run lint
npm run build
```

## Struktur folder

```
src/
  app/
    layout.tsx            font (Poppins, Plus Jakarta Sans), StoreHydrator, Toaster
    globals.css           token warna/tipografi/radius/shadow (design.md §4) → kelas Tailwind (bg-navy-700, text-metric, …)
    page.tsx              redirect → /login
    login/                pilih peran
    (internal)/           admin + petugas (InternalShell: guard, sidebar, simulator)
      dashboard/ peta/ titik/[id]/ alarm/ simulasi/ input-manual/ verifikasi/ ekspor/
      admin/{pengguna,ambang,perangkat,impor,demo}/
    operator/             OperatorShell: /operator, /operator/sumur/[id], /operator/ekspor
    publik/               PublicShell (tanpa guard): /publik, /peta, /lapor, /cek
  components/
    ui/                   design system — impor dari "@/components/ui"
    map/                  MapView (OpenLayers, client-only) + LayerPanel, MapLegend, useMapData — impor dari "@/components/map"
    shell/                InternalShell, OperatorShell, PublicShell, RoleGuard, nav.ts
    sim/SimulatorRunner   loop simulator global
  lib/
    types.ts              tipe domain
    format.ts             angka id-ID, waktu WIB (fmtClock, fmtDateTime, fmtDateTimeText, fmtAxis, …)
    status.ts             getStatus() + label — satu-satunya sumber status (ok / danger / offline)
    access.ts             canAccess(role, path), HOME_BY_ROLE, canRunScenarios
    notifications.ts      teks pratinjau Telegram/email (F6)
    hooks/useNow.ts
    data/                 data tiruan: points (sumur, sensor rob, gateway, ambang & interval awal), areas (GeoJSON),
                          users, seed (laporan, input manual, alarm awal), synthetic (sinyal deterministik)
  store/
    demo-store.ts         state persisten "pp-demo" + aksi
    session-store.ts      sesi peran "pp-session"
    sim-store.ts          running, speed, log paket (tidak persisten)
    ui-store.ts           toast
    selectors.ts          fungsi murni: status, nilai terkini, seri grafik
    hydration.tsx         StoreHydrator + useHydrated()
  sim/
    engine.ts             computeTick / runTick
    scenarios.ts          pemicu skenario demo + resetDemo
```

## Cara menambah / mengisi halaman

1. Halaman sudah ada sebagai kerangka (`PageHeader` + `WorkInProgress`). Ganti isinya; jangan pindah rute.
2. Komponen khusus satu halaman taruh di folder rute itu, mis. `src/app/(internal)/alarm/_components/AlarmTable.tsx`.
   Folder berawalan `_` tidak menjadi rute. Komponen yang dipakai ≥ 2 halaman → `src/components/`.
3. Halaman yang membaca store harus `"use client"`. Shell internal/operator baru merender konten setelah store terhidrasi,
   jadi halaman di dalamnya aman membaca store. Halaman publik yang memakai data store: cek `useHydrated()` dulu.
4. Rute baru di sidebar: tambah item di `src/components/shell/nav.ts`; hak akses di `src/lib/access.ts`.
5. Untuk dua engineer paralel: bagi per folder rute. File bersama (`components/ui`, `store/*`, `lib/*`) diubah lewat
   perubahan kecil yang aditif (tambah fungsi/aksi, jangan ubah tanda tangan yang sudah dipakai).

Peta: `/peta` memakai full-bleed `-m-4 lg:-m-6 h-[calc(100vh-56px)]`. `MapView` selalu menampilkan chip "Data ilustrasi".

## API store

```ts
import { useDemoStore } from "@/store/demo-store";
const alarms = useDemoStore((s) => s.alarms);
```

Data (`DemoData`): `telemetry.latest[pointId]`, `telemetry.recent` (300 terbaru), `alarms`, `notifications`, `reports`,
`manualEntries`, `settings.{thresholds, intervals, downlinks}`, `imports.{robAreas, subsidenceAreas, tide, history}`,
`users`, `nodes` (runtime simulator), `outages` (celah data grafik), `volumeBoost` (skenario a).

Aksi: `acknowledgeAlarm(id, by)`, `submitReport(r) → id`, `reviewReport(id, "verified"|"rejected", note, by)`,
`addManualEntry(e)`, `setThresholds({id: nilai})`, `queueDownlink(nodeId, 15|20|30)`,
`applyAreaImport("area-rob"|"area-subsidence", fc, meta)`, `applyTideImport(points, meta)`, `upsertUser(u)`, `resetDemo()`.

Selector (`@/store/selectors`, argumen = state dari `useDemoStore.getState()` atau hasil `useDemoStore()`):
`pointStatus(s, id, now)`, `currentValue(s, id, now)` (sumur = volume hari ini m³, rob = level cm), `todayVolume`,
`isOffline`, `openAlarmsFor`, `wellDebitSeries` (24 jam), `wellDailySeries` (7/30 hari), `robLevelSeries(…, "24h"|"7d"|"30d")`,
`tideSeries`, `subsidenceSeries(district, now)`, `activeAlarmCount`, `pendingReportCount`. Nilai `null` di seri = tidak ada data.

Sesi: `useSessionStore((s) => s.session)` → `{ role, userName, companyId? }`; `signIn`, `signOut` ("Ganti peran").
Toast: `toast({ tone: "success"|"info"|"danger"|"offline", title, description?, action?: { label, href } })` dari `@/store/ui-store`.

## Simulator

- Berjalan di `InternalShell` dan `OperatorShell` (`SimulatorRunner`). Toast alarm hanya untuk admin/petugas.
- 1 tick dasar = 5 menit simulasi ≈ 1,67 detik (1×). Node 15 menit mengirim tiap 3 tick (≈ 5 detik), 30 menit tiap 6 tick.
  Waktu pada data = jam nyata (WIB); yang dipercepat adalah siklusnya.
- Per pengiriman: ukur (F1) → gateway (F2) → ChirpStack (F3) → Mosquitto (F4) → ThingsBoard/DB (F5) → cek ambang →
  alarm + entri notifikasi (F6). Downlink antre dikirim setelah uplink (F9).
- "Tidak aktif": tidak ada uplink berhasil > 2 × interval → alarm `offline` + celah grafik; pulih otomatis saat node kirim lagi.
- Store-and-forward: saat gagal, node menyimpan bacaan dan mencoba ulang tiap tick; setelah pulih, antrean dikirim
  dengan sumber "Dikirim ulang" dan waktu ukur asli (3 kegagalan tidak memicu "Tidak aktif").
- Riwayat 30 hari tidak disimpan: dihitung dari fungsi deterministik `lib/data/synthetic.ts`, jadi grafik selalu sama.
- Kontrol: `useSimStore` → `running`, `speed` (1|2|4), `setRunning`, `setSpeed`, `log` (maks 200 `PacketEvent`, terbaru di depan).
  `PacketEvent` = `{ seq, at, kind: "uplink"|"failed"|"resent"|"downlink"|"report"|"alarm", hops: ["F1",…], nodeId, gatewayId,
  measuredAt, value, battery, rssi, snr, alarmId?, label? }`. Diagram /simulasi menganimasikan `hops` per event baru;
  `/publik/lapor` sebaiknya memanggil `useSimStore.getState().logEvents([{ at, kind: "report", hops: ["F8"], label: id }])`.
- Skenario (`@/sim/scenarios`): `triggerWellExceed(wellId)`, `stopNode(id)`, `reactivateNode(id)`, `failNodeUplinks(id, 3)`,
  `resetDemo()`. Tombol skenario hanya untuk admin (`canRunScenarios`).

## Keputusan teknis

- `cacheComponents`/`partialPrefetching` bawaan scaffold Next 16 dimatikan: aplikasi sepenuhnya klien, tidak ada data server.
- Store persist memakai `skipHydration` + `StoreHydrator`; guard menampilkan skeleton sampai hidrasi selesai.
- Status hanya tiga (spec §8). Tidak ada konstanta 80%.
- Kawasan "Semarang Timur" hanya muncul sebagai area rawan subsidence (spec tidak menyebut kawasan sensor di sana).
