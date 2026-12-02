<p align="center">
  <img src="public/images/logo-pantau-pesisir-a.png" alt="Logo Pantau Pesisir" width="76" />
</p>

<h1 align="center">Pantau Pesisir</h1>

<p align="center">
  <strong>Prototipe Web Pemantauan Air Tanah dan Banjir Rob Pesisir Kota Semarang</strong>
</p>

<p align="center">
  Next.js 16 (App Router) &bull; TypeScript &bull; Tailwind CSS v4 &bull; OpenLayers &bull; Recharts &bull; Three.js (R3F) &bull; Zustand
</p>

---

## Ringkasan Proyek

**Pantau Pesisir** adalah aplikasi web pemantauan terpadu untuk **pengambilan air tanah** dan **banjir rob** di wilayah pesisir utara dan timur Kota Semarang (Kec. Genuk, Semarang Utara, dan Semarang Timur; mencakup kawasan Tambak Lorok, Bandarharjo, Tanjung Emas, dan Terboyo/Genuk).

Aplikasi ini dibangun sebagai **prototipe frontend mandiri (*client-side only*)** dengan simulator telemetri LoRaWAN real-time yang berjalan langsung di peramban. Seluruh alur kerja — mulai dari keterbukaan informasi untuk warga tanpa login, bedah komponen node sensor 3D interaktif, peta GIS multi-lapisan, pengelolaan alarm, hingga ekspor laporan CSV/PDF — dapat dijalankan langsung tanpa memerlukan server backend.

> **Catatan Transparansi Prototipe**
> - **Data simulasi di browser:** Bacaan sensor dibangkitkan oleh simulator bawaan di peramban dan disimpan lokal pada `localStorage` (`pp-demo`), bukan terhubung ke perangkat fisik maupun server eksternal.
> - **Data ilustrasi & impor:** Koordinat titik, radius area rob, area rawan *subsidence*, serta data pasang surut merupakan data ilustrasi/impor instansi resmi — sistem ini tidak mengukur penurunan tanah (*subsidence*) maupun pasang surut secara langsung.
> - **Tanpa kontrol aktuator otomatis:** Sistem berfungsi untuk pemantauan dan peringatan dini, bukan untuk mematikan pompa/menutup sumur secara otomatis, serta tidak menggunakan CCTV/AI.
> - **Status laporan warga:** Laporan genangan dari masyarakat bukan data resmi dan selalu melalui proses verifikasi petugas sebelum ditampilkan ke peta bersama.

---

## Fitur Utama

| Kode | Fitur | Rute | Ringkasan |
|---|---|---|---|
| **Publik** | Beranda & Layanan Warga | `/`, `/publik/*` | Status rob live per kawasan, peta publik, formulir lapor genangan (pin peta + foto), cek kode laporan (`LP-yymmdd-nnn`), pratinjau komponen asli, dan bedah 3D node sensor. |
| **KF-01** | Input Manual Sumur | `/input-manual` | Pencatatan volume harian untuk sumur tanpa sensor (`SMR-11`, `SMR-12`) atau saat sensor mengalami kendala. |
| **KF-02** | Simulasi Alur Data (F1–F9) | `/simulasi` | Visualisasi aliran paket LoRaWAN secara langsung, tabel feed telemetri, kontrol jeda/kecepatan (`1×`, `2×`, `4×`), serta pemicu 4 skenario demo (khusus Admin). |
| **KF-03** | Peta Terpadu GIS | `/peta` | Peta OpenLayers dengan pilihan basemap **Satelit** (Esri World Imagery) & **Standar** (OSM), 5 lapisan aktif/nonaktif (sumur, sensor rob, radius area rob, radius rawan subsidence, laporan terverifikasi), filter status, dan panel detail samping. |
| **KF-04** | Detail Titik & Tren Grafik | `/titik/[id]`, `/operator/sumur/[id]` | Grafik tren debit/volume sumur dan hidrograf level rob (24 jam, 7 hari, 30 hari), garis kuota/ambang, penanda jeda data (*outage*), riwayat bacaan, dan info perangkat. |
| **KF-05** | Manajemen Alarm & Notifikasi | `/alarm` | Daftar alarm *Melewati ambang* dan *Sensor tidak aktif* (status: Aktif, Diakui, Selesai), aksi pengakuan petugas, serta pratinjau pesan Telegram dan Email. |
| **KF-06** | Verifikasi Laporan Warga | `/verifikasi` | Antrean pemeriksaan laporan masuk dengan peta lokasi, bacaan & jarak sensor rob terdekat, pratinjau foto, serta aksi Verifikasi atau Tolak beserta catatan. |
| **KF-07** | Dashboard Ringkasan | `/dashboard` | Ringkasan 4 metrik utama, peta ringkas, antrean tindakan (alarm & laporan), grafik batang volume air tanah per kawasan, kawasan prioritas, dan tabel status seluruh titik. |
| **KF-08** | Ekspor CSV & PDF | `/ekspor`, `/operator/ekspor` | Pratinjau 10 baris pertama dan unduh data pengambilan air tanah, level rob, alarm, atau laporan warga dalam format **CSV** maupun **PDF berkop resmi** (logo, metadata filter, nama pengekspor, penomoran halaman). |
| **KF-09** | Akses Berbasis Peran & Admin | `/login`, `/admin/*` | Pilihan peran prototipe tanpa kata sandi + guard rute; halaman pengaturan Pengguna, Ambang & Kuota, Perangkat & Downlink F9, Impor GeoJSON/CSV resmi, dan Reset Data Demo. |

---

## Peran & Hak Akses

Login di `/login` menggunakan pemilihan peran cepat (tanpa kata sandi) untuk memudahkan evaluasi seluruh alur:

| Peran | Halaman Awal | Cakupan Akses |
|---|---|---|
| **Administrator** | `/dashboard` | Seluruh fitur operasional, pemicu skenario simulasi, pengaturan pengguna, ambang/kuota, interval downlink F9, impor data resmi, dan reset data demo. |
| **Petugas** *(Dinas ESDM / Pemkot)* | `/dashboard` | Dashboard, peta terpadu, detail titik, alarm, simulasi (mode lihat), input manual, verifikasi laporan warga, dan ekspor data. |
| **Stakeholder** *(Operator Industri/Pelabuhan)* | `/operator` | Khusus sumur milik perusahaan yang dipilih (`PT Operator A` s.d. `PT Operator E`): ringkasan pemakaian vs kuota izin, grafik 30 hari, detail sumur, dan ekspor data sendiri. |
| **Publik (Warga)** | `/` *(tanpa login)* | Status rob per kawasan, peta rob & laporan terverifikasi, formulir lapor genangan, cek status kode laporan, dan bedah prototipe 3D. |

Status titik pemantauan diseragamkan menjadi tepat **3 kategori**: `Normal`, `Melewati ambang`, dan `Tidak aktif`.

---

## Arsitektur Sistem & Alur Data (F1–F9)

```mermaid
flowchart LR
  S["Sensor<br/>(Flow Meter / Ultrasonik)"] -->|F1: RS485 / Pulse| N["Node Lapangan<br/>(Store-and-Forward)"]
  N -->|F2: LoRa 920-923 MHz| G["Gateway LoRaWAN"]
  G -->|F3: MQTT / TLS| CS["ChirpStack"]
  CS -->|F4: MQTT| MQ["Mosquitto"]
  MQ -->|F5| TB["ThingsBoard &<br/>TimescaleDB / PostGIS"]
  TB -->|F6| NT["Notifikasi<br/>(Telegram / Email)"]
  TB <-->|F7: HTTPS| UI["Dashboard & Portal Web"]
  W["Warga"] -->|F8: HTTPS| UI
  AD["Administrator"] -.->|F9: Downlink Interval| N
```

### Penyimpanan Data di Prototipe (Aman & Terbatas)
Karena seluruh simulasi berjalan di sisi klien (*browser*), tidak ada penyimpanan atau beban server saat di-deploy:
- **Memori RAM tab (`useSimStore`):** menyimpan log aliran paket untuk animasi `/simulasi`, dibatasi otomatis maksimal **200 paket** (`PACKET_LOG_CAP = 200`).
- **`localStorage` (`pp-demo` via `useDemoStore`):** menyimpan bacaan terbaru (`latest` untuk 16 node), riwayat bacaan (`recent`, dibatasi maksimal **300 item** via `RECENT_READINGS_CAP = 300`), alarm, laporan warga, input manual, dan pengaturan. Deret historis 7–30 hari dibangkitkan secara deterministik di memori.

---

## Tech Stack

| Kategori | Teknologi |
|---|---|
| **Framework** | Next.js `16.4.6` (App Router, Turbopack, Static Export) |
| **Bahasa & UI** | React `19.3`, TypeScript `5`, Tailwind CSS `4`, Lucide React |
| **Tipografi** | IBM Plex Sans (heading) & Plus Jakarta Sans (body, `tabular-nums`) |
| **Peta GIS** | OpenLayers `10.11` (Esri World Imagery + OpenStreetMap) |
| **Grafik & Visualisasi** | Recharts `3.11` |
| **3D Hardware Viewer** | Three.js `0.182`, React Three Fiber `9`, Drei `10` |
| **State Management** | Zustand `5` + `persist` (`localStorage`) |
| **Ekspor Dokumen** | jsPDF `4` (PDF lanskap A4 berkop logo) & generator CSV RFC 4180 |

---

## Struktur Direktori

```text
pantau-pesisir-web/
├── public/images/                 # Logo transparan, foto pesisir login, fallback 3D
├── docs/                          # Spesifikasi, catatan desain, dan dokumentasi QA
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing page terpadu + portal publik tanpa login
│   │   ├── _landing/              # Hero 3D, FloatingNav, PublicMonitorSection, InteractiveFeatures
│   │   ├── login/                 # Halaman pemilihan peran & perusahaan Stakeholder
│   │   ├── (internal)/            # Portal Administrator & Petugas
│   │   │   ├── dashboard/         # Ringkasan KPI, peta, antrean, grafik volume, tabel titik
│   │   │   ├── peta/              # Peta terpadu full-bleed + panel detail titik/area/laporan
│   │   │   ├── titik/[id]/        # Detail titik sumur/rob (SSG 18 titik)
│   │   │   ├── alarm/             # Manajemen alarm + pratinjau Telegram/Email
│   │   │   ├── simulasi/          # Diagram F1-F9 bergerak, feed telemetri, skenario demo
│   │   │   ├── input-manual/      # Pencatatan manual volume sumur
│   │   │   ├── verifikasi/        # Pemeriksaan & verifikasi laporan warga
│   │   │   ├── ekspor/            # Ekspor CSV & PDF (semua wilayah)
│   │   │   └── admin/             # Pengguna, ambang, perangkat/downlink, impor, reset demo
│   │   ├── operator/              # Portal Stakeholder (ringkasan, ekspor, sumur/[id] SSG 12 sumur)
│   │   └── publik/                # Rute standalone portal warga (status, peta, lapor, cek)
│   ├── components/
│   │   ├── map/                   # MapView (OpenLayers), LayerPanel, MapLegend, marker SVG stiker
│   │   ├── node-viewer/           # NodeViewer & NodeScene 3D (bedah komponen & cara kerja)
│   │   ├── point/                 # PointDetail, PointChart (Recharts), label alarm
│   │   ├── export/                # ExportView bersama (internal & stakeholder)
│   │   ├── shell/                 # InternalShell, OperatorShell, PublicShell, RoleGuard
│   │   ├── sim/                   # SimulatorRunner (tick background)
│   │   └── ui/                    # Primitive UI shadow-first (Panel, Table, Field/Select, SmoothScroll, dll.)
│   ├── lib/                       # Data awal, fungsi sintetis, format WIB, geo, impor, ekspor PDF/CSV
│   ├── sim/                       # Engine simulator & pemicu skenario demo
│   └── store/                     # Store Zustand (demo-store, sim-store, session-store, ui-store)
├── next.config.ts                 # Konfigurasi static export (output: "export")
└── package.json
```

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js **20+** dan npm **10+**

### Instalasi & Pengembangan

```bash
# 1. Masuk ke direktori aplikasi
cd pantau-pesisir-web

# 2. Pasang dependensi
npm install

# 3. Jalankan server pengembangan (http://localhost:3000)
npm run dev
```

### Skrip yang Tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan Next.js (Turbopack) |
| `npm run build` | Membangun static export ke folder `out/` (53 halaman statis) |
| `npm run lint` | Menjalankan pemeriksaan ESLint pada seluruh proyek |
| `npx tsc --noEmit` | Memeriksa tipe TypeScript secara ketat tanpa menghasilkan output |

---

## Panduan Skenario Demo

Untuk mencoba seluruh alur sistem secara cepat:

1. **Bedah 3D & Portal Warga (`/`):** gulir halaman utama untuk memantau status rob live, uji formulir *Lapor Genangan*, dan jelajahi *Bedah Prototipe* (mode *Bedah komponen* maupun *Cara kerja*).
2. **Skenario (a) Sumur Melewati Kuota:** masuk sebagai **Administrator** → buka `/simulasi` → jalankan skenario `(a)` pada `SMR-07` → pantau alarm baru dan pratinjau notifikasi Telegram/Email di `/alarm`.
3. **Skenario (b) Sensor Tidak Aktif:** di `/simulasi` jalankan skenario `(b)` untuk menghentikan node (mis. `ROB-03`) → tunggu 2 siklus hingga muncul alarm *Sensor tidak aktif*, lalu klik *Aktifkan kembali*.
4. **Skenario (c) Store-and-Forward:** jalankan skenario `(c)` pada `SMR-02` → perhatikan paket gagal di hop `F2` tersimpan di antrean node, lalu terkirim ulang otomatis pada siklus berikutnya.
5. **Skenario (d) Laporan Warga → Verifikasi → Peta:** kirim laporan dari tab *Lapor Genangan* di `/` (atau `/publik/lapor`) → catat kode `LP-...` → verifikasi di `/verifikasi` → lihat pin kuning laporan muncul di `/peta` dan status berubah di *Cek Laporan*.
6. **Reset:** buka `/admin/demo` untuk mengembalikan seluruh data ke kondisi awal.

---

## Deploy ke Cloudflare Pages (Gratis & Statis)

Aplikasi sudah dikonfigurasi dengan `output: "export"` di [`next.config.ts`](next.config.ts), sehingga menghasilkan situs statis penuh di folder `out/` yang cocok untuk hosting gratis permanen di **Cloudflare Pages**:

1. Push repository ke GitHub.
2. Buka **Cloudflare Dashboard → Workers & Pages → Create → Pages (Connect to Git)**.
3. Gunakan pengaturan berikut:
   - **Root directory:** `pantau-pesisir-web` *(kosongkan jika isi folder ini adalah root repo)*
   - **Build command:** `npm run build`
   - **Build output directory:** `out`
   - **Environment variable:** `NODE_VERSION = 20`
4. Klik **Save and Deploy**.

Alternatif tanpa Git: jalankan `npm run build` di lokal lalu unggah folder `out/` melalui **Cloudflare Pages → Direct Upload**.

---

## Lisensi & Catatan

Dibuat sebagai prototipe proyek Smart City **Pantau Pesisir — Kota Semarang**. Seluruh data telemetri, nama perusahaan fiktif (`PT Operator A–E`), dan peta kawasan di dalam aplikasi ini bersifat ilustratif untuk keperluan demonstrasi dan portofolio.
