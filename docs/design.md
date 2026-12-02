# Desain UI — Pantau Pesisir (Prototipe Web)

Acuan: `docs/spec.md` (sumber kebenaran). Dokumen ini hanya mengatur tampilan, navigasi, dan teks. Bila berbeda dengan spec, spec yang berlaku.

Stack: Next.js App Router + TypeScript + Tailwind · OpenLayers · Recharts · lucide-react · jsPDF · Zustand persist.

---

## 0. Konvensi umum

| Hal | Aturan |
|---|---|
| Bahasa | Bahasa Indonesia baku, kalimat pendek. Huruf kapital hanya di awal label ("Titik aktif", bukan "Titik Aktif"). |
| Angka | `Intl.NumberFormat('id-ID')` → `1.240,5`. Selalu `tabular-nums`. Satuan dipisah spasi: `12,4 m³/jam`, `86 cm`, `-112 dBm`, `7,5 dB`, `82%`. |
| Waktu | WIB. Tabel: `01/12/2026 14.32`. Teks: `1 Des 2026, 14.32 WIB`. Relatif hanya untuk < 60 menit: `3 menit lalu`. |
| ID | Sumur `SMR-01…SMR-12`, sensor rob `ROB-01…ROB-06`, gateway `GW-01…GW-04`, alarm `ALM-0001`, laporan `LP-261201-007` (yymmdd-urut). ID tampil dengan font tabular, warna `n-700`. |
| Perusahaan | `PT Operator A` … `PT Operator E`. |
| Wilayah | Kecamatan: Genuk, Semarang Utara, Semarang Timur. Kawasan: Tambak Lorok, Bandarharjo, Tanjung Emas, Terboyo/Genuk. |
| Ikon | lucide-react saja, `size={16}` (teks/tabel), `18` (nav), `20` (kartu metrik), stroke 1.75. |

### Status (dipakai di semua halaman, peta, dan grafik)

| Kunci | Label UI | Arti di prototipe | Ikon lucide |
|---|---|---|---|
| `ok` | Normal | Nilai < 80% ambang dan data masuk sesuai jadwal | `CircleCheck` |
| `warn` | Peringatan | Nilai ≥ 80% ambang dan ≤ ambang | `TriangleAlert` |
| `danger` | Melewati ambang | Nilai > ambang | `OctagonAlert` |
| `offline` | Tidak aktif | Tidak ada data > 2 × interval kirim | `WifiOff` |

Status tidak pernah hanya ditandai warna: selalu warna + ikon + label (badge) atau warna + bentuk (marker).
Batas 80% adalah konstanta prototipe (lihat bagian 8, perlu konfirmasi).

---

## 1. Peta informasi & navigasi

### 1.1 Rute

| Rute | Halaman | Admin | Petugas | Operator | Publik |
|---|---|:-:|:-:|:-:|:-:|
| `/` | Redirect ke `/login` | | | | |
| `/login` | Pilih peran | ✓ | ✓ | ✓ | ✓ (tautan ke portal) |
| `/dashboard` | Dashboard ringkasan (KF-07) | ✓ | ✓ | | |
| `/peta` | Peta terpadu (KF-03) | ✓ | ✓ | | |
| `/titik/[id]` | Detail titik sumur/sensor rob (KF-04) | ✓ | ✓ | | |
| `/alarm` | Alarm + pratinjau notifikasi (KF-05) | ✓ | ✓ | | |
| `/simulasi` | Simulasi alur data F1–F9 + feed telemetri + skenario demo (KF-02) | ✓ | | | |
| `/input-manual` | Input manual volume (KF-01) | ✓ | ✓ | | |
| `/verifikasi` | Verifikasi laporan warga (KF-06) | ✓ | ✓ | | |
| `/ekspor` | Ekspor CSV/PDF (KF-08) | ✓ | ✓ | | |
| `/admin/pengguna` | Pengguna | ✓ | | | |
| `/admin/ambang` | Ambang sumur & rob | ✓ | | | |
| `/admin/perangkat` | Interval kirim & downlink F9 | ✓ | | | |
| `/admin/impor` | Impor data resmi | ✓ | | | |
| `/admin/demo` | Reset data demo | ✓ | | | |
| `/operator` | Ringkasan sumur milik operator | | | ✓ | |
| `/operator/sumur/[id]` | Detail sumur milik sendiri | | | ✓ | |
| `/operator/ekspor` | Ekspor data milik sendiri | | | ✓ | |
| `/publik` | Status rob per kawasan | ✓ | ✓ | ✓ | ✓ |
| `/publik/peta` | Peta sederhana | ✓ | ✓ | ✓ | ✓ |
| `/publik/lapor` | Form laporan warga | ✓ | ✓ | ✓ | ✓ |
| `/publik/cek` | Cek status laporan (`?kode=`) | ✓ | ✓ | ✓ | ✓ |

Beranda per peran setelah login: admin & petugas → `/dashboard`, operator → `/operator`, publik → `/publik`.

### 1.2 Guard

- Sesi disimpan di store `session` (persist): `{ role, userName, companyId? }`.
- Rute internal tanpa sesi → `/login?next=<rute>`; setelah masuk kembali ke `next` bila peran berhak.
- Peran tidak berhak → redirect ke beranda perannya + toast info "Halaman ini tidak tersedia untuk peran Anda."
- Operator membuka `/operator/sumur/[id]` milik perusahaan lain → halaman 404 internal ("Sumur tidak ditemukan.").
- `/publik/*` tidak pernah dijaga.
- Guard dijalankan di layout grup (`app/(internal)/layout.tsx`, `app/(operator)/layout.tsx`) di sisi klien setelah store terhidrasi; selama hidrasi tampilkan skeleton shell, bukan konten.

### 1.3 Shell internal (admin, petugas)

```
┌────────────┬──────────────────────────────────────────────────────────────┐
│ SIDEBAR    │ TOPBAR (h-14, border-b)                                      │
│ w-60 navy  │ [Judul halaman]      [● Simulator aktif · waktu dipercepat] │
│            │                      [Bell 3] [Petugas · Ganti peran ▾]      │
│ Pantau     ├──────────────────────────────────────────────────────────────┤
│ Pesisir    │ KONTEN (bg n-50, p-6, max-w none; peta full-bleed)           │
│            │                                                              │
│ PEMANTAUAN │                                                              │
│ ▸ Dashboard│                                                              │
│ ▸ Peta     │                                                              │
│ ▸ Alarm (3)│                                                              │
│ ▸ Simulasi*│                                                              │
│ DATA       │                                                              │
│ ▸ Input    │                                                              │
│   manual   │                                                              │
│ ▸ Verifikasi│                                                             │
│   laporan(2)│                                                             │
│ ▸ Ekspor   │                                                              │
│ ADMIN*     │                                                              │
│ ▸ Pengguna │                                                              │
│ ▸ Ambang   │                                                              │
│ ▸ Perangkat│                                                              │
│ ▸ Impor    │                                                              │
│ ▸ Data demo│                                                              │
│ ────────── │                                                              │
│ Portal     │                                                              │
│ publik ↗   │                                                              │
│ Prototipe  │                                                              │
└────────────┴──────────────────────────────────────────────────────────────┘
* hanya admin
```

Ikon nav: Dashboard `LayoutDashboard`, Peta `Map`, Alarm `BellRing`, Simulasi `Workflow`, Input manual `ClipboardPen`, Verifikasi `ClipboardCheck`, Ekspor `Download`, Pengguna `Users`, Ambang `SlidersHorizontal`, Perangkat `RadioTower`, Impor `FileUp`, Data demo `RotateCcw`, Portal publik `ExternalLink`.

- Sidebar: bg `navy-700`, teks `white/80`, judul grup 11px uppercase `white/50` tracking 0.06em. Item h-9, px-3, radius-md. Hover `white/8`. Aktif: bg `white/12`, teks putih, garis kiri 3px `teal-400`. Badge hitung (alarm aktif, laporan belum diverifikasi) di kanan: pill `danger-600`/`white/20`.
- Wordmark: "Pantau Pesisir" Poppins 600 16px putih + teks 11px `white/60` "Pesisir Kota Semarang". Tanpa logo gambar.
- Kaki sidebar: "Prototipe · data simulasi" 11px `white/50`.
- Topbar: bg putih, border-b `n-200`. Indikator simulator: titik 8px teal berkedip pelan (opacity 1↔0.4, 1,6 s) + "Simulator aktif · waktu dipercepat"; bila dijeda: titik abu-abu "Simulator dijeda". Klik → `/simulasi` (admin) atau tidak bisa diklik (petugas).
- Bell → `/alarm`, badge jumlah alarm aktif.
- Menu peran: nama + peran; isi menu: "Ganti peran" (→ `/login`, state demo tetap).
- Responsif: ≥1280 sidebar penuh; 1024–1279 sidebar ikon saja (w-16, tooltip label); <1024 sidebar jadi drawer (tombol `Menu` di topbar), indikator simulator disingkat jadi titik saja.

### 1.4 Shell operator

Topbar saja (tanpa sidebar): wordmark kiri · tab "Ringkasan" | "Ekspor" · kanan: "PT Operator B" + "Ganti peran". Konten `max-w-6xl mx-auto`.

### 1.5 Shell publik (mobile-first)

- Atas: bar h-14 putih, wordmark + teks kecil "Portal warga". Tautan "Masuk petugas" di kanan (≥768 saja).
- Bawah (<768): tab bar tetap h-16, 4 item ikon+label: Status `Waves`, Peta `Map`, Lapor `MessageSquarePlus`, Cek `Search`. Target sentuh ≥ 48px.
- ≥768: tab bar pindah ke bawah header sebagai tab horizontal; konten `max-w-3xl mx-auto`.

---

## 2. Alur pengguna

### 2.1 Admin
1. `/login` → pilih "Administrator" → Masuk → `/dashboard`.
2. Cek ringkasan → klik kartu "Alarm hari ini" → `/alarm`.
3. `/admin/ambang` → ubah kuota SMR-07 → Simpan → toast "Ambang disimpan."
4. `/admin/perangkat` → ubah interval ROB-02 ke 15 menit → "Kirim downlink (F9)" → status "Antre" → siklus berikutnya "Terkirim".
5. `/admin/impor` → pilih jenis + berkas GeoJSON → pratinjau → Terapkan → layer peta diperbarui.
6. `/admin/demo` → "Reset data demo" → modal konfirmasi → semua state kembali ke awal.

### 2.2 Petugas
1. `/login` → "Petugas" → `/dashboard`.
2. Alarm baru (toast/bell) → `/alarm` → pilih baris → pratinjau Telegram/email → "Tandai diakui".
3. Klik ID titik di alarm → `/titik/SMR-07` → ganti rentang 7 hari → lihat batang melewati garis kuota.
4. `/verifikasi` → tab "Belum diverifikasi" → buka laporan → isi catatan → Verifikasi / Tolak.
5. `/input-manual` → pilih sumur tanpa sensor → isi volume → Simpan → baris muncul di riwayat dengan sumber "Manual".
6. `/ekspor` → filter wilayah + periode → pratinjau → Unduh CSV/PDF.

### 2.3 Operator
1. `/login` → "Operator" → pilih "PT Operator B" → Masuk → `/operator`.
2. Lihat kartu sumur miliknya (pemakaian hari ini vs kuota) → klik kartu → `/operator/sumur/SMR-03` → grafik 7/30 hari.
3. Tab "Ekspor" → pilih sumur (hanya miliknya) + periode → Unduh.

### 2.4 Publik
1. Buka `/publik` (atau dari `/login` → "Buka portal publik") → daftar status rob per kawasan.
2. Tab Peta → lihat sensor rob, area rob, laporan terverifikasi.
3. Tab Lapor → ketuk lokasi di peta → isi waktu, deskripsi, foto (opsional) → Kirim → layar sukses dengan kode laporan.
4. Tab Cek → masukkan kode → lihat status + catatan petugas.

### 2.5 Skenario demo (spec §5)

Simulator berjalan global (di store, `setInterval` di root layout), jadi alarm muncul di halaman mana pun. Tombol pemicu skenario ada di panel "Skenario demo" di `/simulasi` (admin).

**(a) Sumur melewati ambang**
1. Admin → `/simulasi` → panel Skenario → "Sumur melewati ambang" → pilih `SMR-07` → Jalankan.
2. Diagram: paket bergerak F1→F5, node SMR-07 berwarna merah; F6 menyala (ThingsBoard → Notifikasi).
3. Toast bahaya: "SMR-07 melewati kuota harian (1.320 m³ / 1.200 m³)." + tombol "Lihat alarm".
4. `/alarm` dengan baris ALM baru terpilih → panel kanan menampilkan pratinjau Telegram, tab Email.
5. Dashboard: "Alarm hari ini" +1; `/peta`: marker SMR-07 merah.

**(b) Node berhenti kirim**
1. Panel Skenario → "Hentikan node" → pilih `ROB-03` → Jalankan.
2. Diagram: node ROB-03 abu-abu, label "Tidak mengirim"; tidak ada paket dari node itu.
3. Setelah 2 × interval (dipercepat, ±10 detik) → toast "ROB-03 tidak mengirim data sejak 14.10 WIB." → alarm jenis "Sensor tidak aktif".
4. Peta: marker ROB-03 berongga abu-abu. Tombol "Aktifkan kembali" di panel skenario memulihkan node; alarm berubah status "Selesai".

**(c) Gagal kirim lalu store-and-forward**
1. Panel Skenario → "Gagal kirim (store-and-forward)" → pilih `SMR-02` → Jalankan.
2. Diagram: paket di F2 berhenti di tengah dengan ikon `X` merah; node menampilkan chip "Antrean: 1, 2, 3 paket".
3. Setelah 3 siklus, koneksi pulih otomatis → 3 paket dikirim beruntun (animasi cepat) → chip hilang.
4. Feed telemetri: 3 baris berlabel "Dikirim ulang" dengan waktu ukur asli; tidak ada alarm tidak aktif karena jeda < ambang.

**(d) Laporan warga sampai di peta**
1. `/publik/lapor` → ketuk peta di Tambak Lorok → isi → Kirim → kode `LP-261201-007` (salin).
2. `/login` → Petugas → bell/sidebar "Verifikasi laporan (1)" → `/verifikasi` → buka LP-261201-007 → catatan → Verifikasi.
3. Toast "LP-261201-007 terverifikasi dan tampil di peta." + "Lihat di peta" → `/peta?focus=LP-261201-007` (layer laporan aktif, marker dipusatkan).
4. `/publik/cek?kode=LP-261201-007` → status "Terverifikasi"; laporan juga tampil di `/publik/peta`.

---

## 3. Wireframe halaman

Grid internal: 12 kolom, gap 16px (`gap-4`), konten `p-6`. Setiap halaman diawali header halaman: judul (H1) + deskripsi 1 baris `n-500` + aksi di kanan (opsional). Di bawah 1024 px semua grid menjadi 1 kolom.

State standar (berlaku bila tidak disebut lain):
- **Loading**: skeleton blok `n-100` sesuai bentuk konten, pulse opacity, tanpa spinner layar penuh. Prototipe hampir instan; skeleton terutama untuk hidrasi store dan peta.
- **Kosong**: komponen Empty state (bagian 4.13).
- **Error**: banner inline `danger` di atas blok yang gagal + tombol "Coba lagi"; halaman lain tetap berfungsi.

### 3.1 Login — pilih peran (`/login`)

```
bg n-50, konten di tengah, w-full max-w-[440px]
┌──────────────────────────────────────────┐
│ Pantau Pesisir  (Poppins 24/600 navy)     │
│ Pemantauan air tanah & banjir rob         │
│ pesisir Kota Semarang (n-500)             │
├──────────────────────────────────────────┤
│ Masuk sebagai                             │
│ ( ) Administrator                         │
│     Semua fitur dan pengaturan sistem     │
│ ( ) Petugas                               │
│     Dinas ESDM Prov. Jateng / Pemkot      │
│ ( ) Operator                              │
│     Data sumur milik perusahaan           │
│     └ [Perusahaan ▾] (muncul bila dipilih)│
│ [            Masuk            ] primary   │
│ ───────────── atau ─────────────          │
│ Buka portal publik tanpa masuk →          │
├──────────────────────────────────────────┤
│ Prototipe: tidak memakai kata sandi.      │
│ Data dibangkitkan simulator di peramban.  │
└──────────────────────────────────────────┘
```
- Pilihan peran = radio card (border `n-200`, terpilih border `navy-700` 1.5px + bg `navy-50`), seluruh kartu dapat diklik, navigasi panah keyboard.
- Tombol Masuk nonaktif sampai peran dipilih (dan perusahaan untuk operator).
- Tidak ada ilustrasi, foto, atau panel hero.

### 3.2 Dashboard (`/dashboard`)

```
Header: "Dashboard" · "Ringkasan kondisi terkini" · kanan: "Diperbarui 14.32 WIB"
┌─────────┬─────────┬─────────┬─────────┬──────────────┐  grid-cols-5 (md:2, sm:1)
│Titik    │Alarm    │Laporan  │Area     │Status sensor │  Kartu metrik
│aktif    │hari ini │baru     │prioritas│ 15 aktif     │
│16 / 18  │3        │2        │2        │ 2 tidak aktif│
│sumur 11 │2 belum  │belum    │kawasan  │ [bar 15|1|2] │
│rob 5    │diakui   │diverif. │         │              │
└─────────┴─────────┴─────────┴─────────┴──────────────┘
┌──────────────────────────────┬─────────────────────────┐ col 8 | col 4
│ Peta ringkas (h-[360px])      │ Alarm terbaru           │
│ OL view tanpa kontrol layer,  │ • [Melewati ambang]     │
│ marker semua titik + area rob │   SMR-07 · 14.30        │
│ tautan "Buka peta" kanan atas │ • [Tidak aktif] ROB-03  │
│ label "Data ilustrasi"        │ (maks 6) "Lihat semua"  │
├──────────────────────────────┼─────────────────────────┤
│ Area prioritas (tabel)        │ Laporan baru            │
│ Kawasan | Alarm aktif |       │ LP-… · Tambak Lorok ·   │
│ Rob tertinggi | Status        │ 12 menit lalu           │
│ urut: danger > warn > alarm   │ "Buka verifikasi"       │
├──────────────────────────────┴─────────────────────────┤
│ Status sensor (tabel penuh): ID | Jenis | Kawasan |     │
│ Nilai terakhir | Baterai | RSSI | Terakhir kirim | Status│
│ baris klik → /titik/[id]; urut status buruk di atas     │
└─────────────────────────────────────────────────────────┘
```
- Area prioritas = kawasan yang punya alarm aktif atau sensor rob berstatus Peringatan/Melewati ambang.
- Kartu metrik dapat diklik: Alarm → `/alarm`, Laporan → `/verifikasi`, Titik/Status sensor → gulir ke tabel status sensor.
- Kosong: Alarm terbaru "Tidak ada alarm hari ini." · Laporan baru "Tidak ada laporan baru." · Area prioritas "Tidak ada kawasan prioritas saat ini."

### 3.3 Peta (`/peta`)

```
Konten tanpa padding (full-bleed di bawah topbar), tinggi calc(100vh-56px)
┌──────────────────────────────────────────────┬──────────────────┐
│ [Panel Layer]  (kiri atas, w-64, mengambang)  │ PANEL SAMPING    │
│  Lapisan                                      │ w-[360px]        │
│  [x] ● Titik sumur (12)                       │ (muncul bila     │
│  [x] ◆ Sensor rob (6)                         │  fitur diklik)   │
│  [ ] ▨ Area rawan subsidence                  │                  │
│  [x] ▭ Area rob                               │ SMR-07  [badge]  │
│  [ ] ▲ Laporan warga terverifikasi (4)        │ Sumur bor ·      │
│  ── Filter status: [Semua▾]                   │ PT Operator C    │
│                                               │ Terboyo/Genuk    │
│              PETA OPENLAYERS                  │ ──────────────── │
│                                               │ Debit 52,4 m³/jam│
│                                               │ Hari ini 1.320 / │
│                                               │ 1.200 m³ [bar]   │
│                                               │ Baterai 78% ·    │
│                                               │ RSSI -104 dBm    │
│                                               │ Terakhir 14.30   │
│                                               │ sparkline 24 jam │
│ [Legenda] kiri bawah     [+][-][⤢] kanan bawah│ [Buka detail →]  │
│ Data ilustrasi · © OpenStreetMap              │                  │
└──────────────────────────────────────────────┴──────────────────┘
```
- Panel layer: kartu putih, border, shadow-sm. Setiap baris = checkbox + simbol legenda mini + nama + jumlah. Bisa diciutkan (`ChevronDown`).
- Klik marker → panel samping kanan (desktop) / bottom sheet 60% tinggi (<768). Klik polygon → panel berisi nama area, kategori, "Sumber: impor data resmi" + chip "Data ilustrasi". Klik laporan → ID, waktu, deskripsi singkat, foto mini, "Diverifikasi oleh petugas · 14.40".
- Hover marker → tooltip kecil: ID + nilai terakhir.
- `?focus=<id>` → pusatkan dan buka panel fitur itu.
- Loading: kanvas `n-100` + teks "Memuat peta…". Ubin gagal: banner atas "Peta dasar gagal dimuat. Lapisan data tetap ditampilkan." Semua layer mati: teks tengah kecil "Semua lapisan disembunyikan."

### 3.4 Detail titik (`/titik/[id]`, juga `/operator/sumur/[id]`)

```
Breadcrumb: Peta / SMR-07
Header: "SMR-07" (H1) [badge status] · "Sumur bor · PT Operator C · Terboyo/Genuk, Kec. Genuk"
        kanan: [Ekspor data titik] secondary
┌───────────────────────────────────────────────┬────────────────┐ col 9 | col 3
│ Kartu nilai (grid 4):                          │ Info perangkat │
│ Debit terkini | Volume hari ini | Kuota/hari | │ Sumber: Sensor │
│ Pemakaian (110%)                               │ Gateway GW-02  │
│                                                │ Interval 30 mnt│
│                                                │ Baterai 78%    │
│                                                │ RSSI -104 dBm  │
│                                                │ SNR 6,5 dB     │
│                                                │ Terakhir 14.30 │
├───────────────────────────────────────────────┤ Mini peta 180px│
│ Grafik  [24 jam | 7 hari | 30 hari] (tab)      │ Koordinat      │
│ 24 jam: garis debit m³/jam                     │ (ilustrasi)    │
│ 7/30 hari: batang volume m³/hari + garis kuota ├────────────────┤
│ h-[320px]                                      │ Alarm terkait  │
├───────────────────────────────────────────────┤ (5 terakhir)   │
│ Riwayat data (tabel, 20/hal): Waktu | Nilai |  │                │
│ Sumber (Sensor/Manual/Dikirim ulang)           │                │
└───────────────────────────────────────────────┴────────────────┘
```
- Sensor rob: kartu nilai = Level terkini (cm) | Ambang (cm) | Maks 24 jam | Status; grafik garis level cm semua rentang (30 hari: nilai maksimum per jam).
- Sumur tanpa sensor: info perangkat diganti "Data dari input manual" + tombol "Input manual" (petugas/admin).
- Operator: tanpa breadcrumb peta, tanpa mini peta lain, tombol ekspor → `/operator/ekspor?sumur=`.
- ID tidak dikenal: empty state "Titik tidak ditemukan." + "Kembali ke peta".
- Data kosong pada rentang: area grafik menampilkan "Belum ada data pada rentang ini."

### 3.5 Alarm (`/alarm`)

```
Header: "Alarm" · "Peringatan ambang dan sensor tidak aktif"
Tab: [Aktif (3)] [Diakui] [Selesai] [Semua]   Filter: [Jenis▾] [Kawasan▾] [Cari ID]
┌──────────────────────────────────────────┬─────────────────────────┐ col 7 | col 5
│ Tabel alarm                               │ Detail ALM-0012         │
│ Waktu | ID alarm | Titik | Jenis |        │ [Melewati ambang]       │
│ Nilai/ambang | Status                     │ SMR-07 · Terboyo/Genuk  │
│ ▌baris terpilih (bg navy-50, garis kiri)  │ 1.320 m³ / kuota 1.200  │
│                                           │ Mulai 14.30 WIB         │
│                                           │ [Tandai diakui] [Buka   │
│                                           │  titik]                 │
│                                           │ ─────────────────────── │
│                                           │ Pratinjau notifikasi    │
│                                           │ [Telegram | Email]      │
│                                           │ ┌─────────────────────┐ │
│                                           │ │ (lihat 3.5.1)       │ │
│                                           │ └─────────────────────┘ │
│                                           │ Pesan tidak benar-benar │
│                                           │ dikirim dalam prototipe.│
└──────────────────────────────────────────┴─────────────────────────┘
```
- Jenis alarm: "Melewati ambang" (badge danger) dan "Sensor tidak aktif" (badge offline). Status alarm: Aktif → Diakui (oleh petugas) → Selesai (otomatis saat nilai kembali normal atau node aktif lagi).
- Alarm baru masuk: baris muncul di atas dengan latar `danger-50` yang memudar dalam 2 detik (tanpa animasi lain).
- Kosong (tab Aktif): "Tidak ada alarm aktif." + teks kecil "Alarm muncul bila nilai melewati ambang atau sensor tidak mengirim data sesuai jadwal."

#### 3.5.1 Pratinjau notifikasi
Tidak memakai logo atau warna merek Telegram. Wadah netral, kop kecil `Send` + "Telegram · Bot Pantau Pesisir".

Telegram (blok monospace-free, Plus Jakarta Sans 14px, bg `n-50`, radius-md, p-3):
```
PERINGATAN — Melewati ambang
Titik: SMR-07 (Sumur bor, PT Operator C)
Lokasi: Terboyo/Genuk, Kec. Genuk
Volume hari ini: 1.320 m³ (kuota 1.200 m³)
Waktu: 1 Des 2026, 14.30 WIB
Detail: /titik/SMR-07
```
Email (kop `Mail` + "Email"): baris Kepada `petugas@…` (data tiruan), Subjek `[Pantau Pesisir] SMR-07 melewati kuota harian`, lalu isi seperti di atas dalam paragraf.

Sensor tidak aktif:
```
PERINGATAN — Sensor tidak aktif
Titik: ROB-03 (Sensor level rob)
Lokasi: Bandarharjo, Kec. Semarang Utara
Data terakhir: 1 Des 2026, 14.10 WIB (interval 15 menit)
```

### 3.6 Simulasi alur data (`/simulasi`)

```
Header: "Simulasi alur data" · "Aliran paket F1–F9. Waktu dipercepat: 1 siklus ≈ 5 detik."
        kanan: [Jeda/Lanjutkan] [Kecepatan: 1× 2× 4×]
┌───────────────────────────────────────────────────────────────┐
│ DIAGRAM (kartu, h-[380px], SVG)                                │
│                                                                │
│ [Sensor]─F1─[Node]─F2─[Gateway]─F3─[ChirpStack]─F4─[Mosquitto] │
│  RS485/    LoRa 920–923   MQTT/TLS                      │F5    │
│  pulse     MHz, AES-128                                 ▼      │
│                          [Dashboard/Portal]─F7─[API]─[ThingsBoard│
│   [Warga]─F8─[Portal]──────────────▲            │ TimescaleDB/ │
│                                     │            │ PostGIS]     │
│   [Admin]─F9 (garis putus, arah balik ke Node)   └F6─[Notifikasi]│
│                                                                │
│ Keterangan: ● paket uplink  ○ downlink  ✕ gagal kirim          │
└───────────────────────────────────────────────────────────────┘
┌──────────────────────────────┬────────────────────────────────┐ col 7 | col 5
│ Feed telemetri (tabel live,   │ Skenario demo                  │
│ maks 50 baris, terbaru atas)  │ (a) Sumur melewati ambang      │
│ Waktu ukur | Node | Gateway | │     [SMR-07▾] [Jalankan]       │
│ Nilai | Baterai | RSSI | SNR |│ (b) Hentikan node              │
│ Status kirim                  │     [ROB-03▾] [Jalankan]       │
│ Status: Terkirim / Disimpan   │     [Aktifkan kembali]         │
│ di node / Dikirim ulang       │ (c) Gagal kirim (store-and-    │
│ [Jeda feed] filter node       │     forward) [SMR-02▾][Jalankan]│
│                               │ (d) Laporan warga → buka       │
│                               │     /publik/lapor ↗            │
│                               │ ────────────────────────────── │
│                               │ Status node (daftar ringkas):  │
│                               │ ID · Antrean · Terakhir kirim  │
└──────────────────────────────┴────────────────────────────────┘
```
- Kotak diagram: kartu kecil 120×48, border `n-300`, ikon lucide (Sensor `Gauge`, Node `Cpu`, Gateway `RadioTower`, ChirpStack/Mosquitto/ThingsBoard `Server`, DB `Database`, API `Braces`, Dashboard `Monitor`, Notifikasi `Bell`, Warga `User`, Admin `UserCog`). Nama perangkat lunak ditulis apa adanya; tanpa logo.
- Garis: 1.5px `n-300`, label "F1"… di chip kecil `n-100` + protokol 11px `n-500` di bawahnya. Saat paket lewat: garis menjadi `teal-500` selama paket berjalan.
- Paket: lingkaran 8px `teal-500` bergerak di sepanjang garis (CSS offset-path atau interpolasi SVG), 600 ms per segmen pada 1×. Downlink F9: lingkaran berongga `navy-700`, garis putus `4 4`. Gagal: paket berhenti di tengah F2, berubah `✕` `danger-600`, lalu hilang.
- Node yang dihentikan: kotak abu-abu (`offline`), label "Tidak mengirim". Node dengan antrean: chip `warn` "Antrean: 3".
- Node yang sedang mengirim alarm: F6 dan kotak Notifikasi berkedip satu kali border `danger-600`.
- `prefers-reduced-motion`: paket tidak bergerak; segmen aktif hanya berganti warna.
- Kosong feed: "Menunggu paket pertama…" ; dijeda: banner `n-100` "Simulator dijeda. Data tidak bertambah."

### 3.7 Input manual (`/input-manual`)

```
Header: "Input manual" · "Catat volume pengambilan untuk sumur tanpa sensor atau saat sensor bermasalah"
┌───────────────────────────────┬───────────────────────────────────┐ col 5 | col 7
│ Form (kartu)                   │ Riwayat input manual (tabel)       │
│ Sumur*        [SMR-11 · PT B ▾]│ Waktu input | Sumur | Tanggal data │
│   info: "Sumur tanpa sensor" / │ | Volume | Petugas | Catatan       │
│   "Sensor aktif — data manual  │                                   │
│   akan ditandai Manual"        │                                   │
│ Tanggal data* [01/12/2026]     │                                   │
│ Jam baca*     [14.00]          │                                   │
│ Volume*       [   850 ] m³     │                                   │
│ Catatan       [textarea]       │                                   │
│ Sumber data: Manual (terkunci) │                                   │
│ [Batal]           [Simpan]     │                                   │
└───────────────────────────────┴───────────────────────────────────┘
```
- Validasi saat blur dan kirim, pesan di bawah field (bagian 6.3). Volume angka ≥ 0, maks 2 desimal.
- Sukses: toast "Data manual SMR-11 disimpan." + baris baru di riwayat ber-highlight singkat; form dikosongkan kecuali Sumur.
- Kosong riwayat: "Belum ada input manual."

### 3.8 Verifikasi laporan (`/verifikasi`)

```
Header: "Verifikasi laporan warga" · "Laporan warga bukan data resmi sampai diverifikasi"
Tab: [Belum diverifikasi (2)] [Terverifikasi] [Ditolak]
┌─────────────────────────────┬──────────────────────────────────────┐ col 5 | col 7
│ Daftar (list, bukan tabel)   │ LP-261201-007  [Belum diverifikasi]   │
│ ▌LP-261201-007               │ Dikirim 1 Des 2026, 14.05 WIB         │
│  Tambak Lorok · 14.05        │ Waktu kejadian 13.40 WIB              │
│  "Air masuk ke jalan…" (1 br)│ ┌ mini peta 220px, pin ┐ Lokasi:     │
│ LP-261201-006 ...            │ │                       │ -6.95, 110.43│
│                              │ └───────────────────────┘ Kawasan     │
│                              │ Deskripsi (teks penuh)                │
│                              │ Foto (thumbnail 160px, klik = modal)  │
│                              │ Sensor rob terdekat: ROB-02 · 74 cm   │
│                              │ Catatan petugas [textarea]            │
│                              │ (wajib bila menolak)                  │
│                              │ [Tolak] danger-outline  [Verifikasi]  │
└─────────────────────────────┴──────────────────────────────────────┘
```
- "Sensor rob terdekat" = bantuan konteks dari data yang sudah ada (jarak ke titik terdekat), bukan penilaian otomatis.
- Setelah aksi: item pindah tab, panel kanan menampilkan laporan berikutnya; toast sukses (6.4).
- Laporan terverifikasi/ditolak: tombol diganti ringkasan "Diverifikasi oleh Petugas · 14.40 WIB" + catatan; tidak bisa diubah di prototipe.
- Kosong: "Tidak ada laporan yang menunggu verifikasi."

### 3.9 Ekspor (`/ekspor`, juga `/operator/ekspor`)

```
Header: "Ekspor data"
┌───────────────────────────────┬───────────────────────────────────┐ col 4 | col 8
│ Filter (kartu)                 │ Pratinjau (10 baris pertama)       │
│ Jenis data* [Pengambilan air ▾]│ "312 baris akan diekspor"          │
│  - Pengambilan air tanah       │ tabel kolom sesuai jenis           │
│  - Level rob                   │                                   │
│  - Alarm                       │                                   │
│  - Laporan warga               │                                   │
│ Wilayah [Semua kecamatan ▾]    │                                   │
│ Kawasan [Semua kawasan ▾]      │                                   │
│ Periode [24 jam|7 hari|30 hari │                                   │
│          |Rentang khusus]      │                                   │
│  (rentang: Dari [ ] Sampai [ ])│                                   │
│ Format  (•) CSV ( ) PDF        │                                   │
│ [Unduh CSV]                    │                                   │
└───────────────────────────────┴───────────────────────────────────┘
```
- Operator: Jenis data terkunci "Pengambilan air tanah", filter Wilayah/Kawasan diganti "Sumur [Semua sumur milik PT Operator B ▾]".
- Nama berkas: `pantau-pesisir_<jenis>_<yyyymmdd>-<yyyymmdd>.csv`.
- PDF (jsPDF): judul Poppins tidak tersedia di jsPDF → Helvetica; kop: "Pantau Pesisir — <jenis data>", baris filter, "Dibuat 1 Des 2026, 14.32 WIB", catatan kaki tiap halaman "Data simulasi prototipe. Koordinat dan area adalah data ilustrasi." Tabel hitam-putih, garis tipis.
- 0 baris: tombol unduh nonaktif + "Tidak ada data untuk filter ini."
- Rentang tidak valid: "Tanggal akhir harus setelah tanggal awal."

### 3.10 Pengaturan admin (`/admin/*`)

Navigasi antarsubhalaman lewat sidebar (bukan tab terpisah). Pola umum: header + kartu berisi tabel; perubahan disimpan per baris atau per kartu dengan tombol "Simpan perubahan" yang aktif hanya bila ada perubahan.

**Pengguna** — tabel: Nama | Peran (badge netral) | Instansi/Perusahaan | Status (toggle Aktif) | Aksi (`Pencil`). Tombol "Tambah pengguna" → modal (Nama, Peran, Instansi/Perusahaan, Email). Catatan kecil: "Prototipe: masuk tetap lewat pilih peran."

**Ambang**
```
Banner info (n-100, ikon Info): "Ambang diisi sesuai ketetapan instansi berwenang.
Nilai awal adalah ilustrasi."
Kartu "Kuota sumur (m³/hari)": ID | Perusahaan | Kawasan | Kuota [input angka] | Pemakaian hari ini
Kartu "Ambang level rob (cm)": ID | Kawasan | Ambang [input angka 0–500] | Level terkini
[Simpan perubahan]  → toast "Ambang disimpan. Status titik dihitung ulang."
```

**Perangkat & downlink (F9)** — tabel: Node/titik | Gateway | Interval saat ini | Interval baru [15 / 20 / 30 menit ▾] | Status downlink | Aksi "Kirim downlink". Status downlink: — / Antre (badge `warn`) / Terkirim 14.35 (badge `ok`) / Gagal (badge `danger`, bila node tidak aktif). Catatan: "Downlink dikirim saat node bangun pada siklus berikutnya."

**Impor data resmi**
```
Kartu form: Jenis data [Area rawan subsidence ▾ | Area rob]
            Instansi sumber [teks]  Tanggal data [tanggal]
            Berkas [GeoJSON .geojson/.json]  (dropzone sederhana, border dashed n-300)
            → Pratinjau: jumlah fitur, daftar nama area, mini peta polygon
            [Batal] [Terapkan]
Kartu "Riwayat impor": Waktu | Jenis | Instansi | Jumlah area | Status
```
Error berkas: "Berkas tidak dapat dibaca. Gunakan GeoJSON berisi Polygon atau MultiPolygon."

**Data demo**
```
Kartu "Reset data demo" (border danger-200):
"Menghapus alarm, laporan, input manual, dan pengaturan, lalu memuat ulang data awal."
[Reset data demo] (danger) → Modal: "Reset data demo?" / "Semua perubahan selama demo
akan hilang dan tidak dapat dibatalkan." [Batal] [Reset]
```
Setelah reset: toast "Data demo dikembalikan ke kondisi awal." dan sesi tetap admin.

### 3.11 Portal operator (`/operator`)

```
Judul: "Sumur PT Operator B" · "3 sumur terdaftar"
Kartu ringkas (grid 3): Total pemakaian hari ini | Total kuota | Sumur di atas ambang
┌──────────────────────┬──────────────────────┬──────────────────────┐ grid-cols-3
│ SMR-03  [Normal]      │ SMR-04 [Peringatan]  │ SMR-09 [Tidak aktif] │
│ Bandarharjo           │                      │                      │
│ 640 / 1.000 m³ (64%)  │ 910 / 1.000 m³ (91%) │ Data terakhir 11.00  │
│ [bar pemakaian]       │                      │                      │
│ sparkline 7 hari      │                      │                      │
│ Detail →              │                      │                      │
└──────────────────────┴──────────────────────┴──────────────────────┘
Grafik gabungan: "Volume harian 30 hari" batang per sumur (warna seri 4.x)
```
- Bar pemakaian: track `n-100` h-2; isi warna status (ok/warn/danger); garis tegak 1px di 100%.
- Operator tidak melihat peta, sumur lain, sensor rob, alarm global, atau laporan warga.

### 3.12 Portal publik (mobile-first, lebar acuan 375 px)

**Status (`/publik`)**
```
┌ Status rob per kawasan ───────────────┐
│ Diperbarui 14.32 WIB                   │
│ Banner info: Level diukur sensor rob.  │
│ Laporan warga bukan data resmi.        │
│ ┌────────────────────────────────────┐ │
│ │ Tambak Lorok        [Melewati ambang]│
│ │ 132 cm  (ambang 120 cm)             │ │
│ │ ROB-01, ROB-02 · 14.30 WIB          │ │
│ └────────────────────────────────────┘ │
│ (kartu per kawasan, urut status terburuk)│
│ [Lapor genangan] tombol primary penuh  │
└───────────────────────────────────────┘
```
Label status publik sama dengan internal, kecuali "Melewati ambang" tampil sebagai "Di atas ambang" dan `offline` sebagai "Data tidak tersedia". Nilai = level tertinggi di kawasan itu.

**Peta (`/publik/peta`)** — peta penuh di antara header dan tab bar. Layer tetap (tanpa toggle rumit): sensor rob, area rob, laporan terverifikasi; chip "Data ilustrasi" kiri atas; tombol `Layers` membuka sheet legenda + toggle 3 layer. Tidak menampilkan sumur, area subsidence, atau data perusahaan. Ketuk fitur → bottom sheet ringkas.

**Lapor (`/publik/lapor`)** — satu halaman bergulir, bukan wizard:
```
Lapor genangan rob
1. Lokasi*      [peta 280px, ketuk untuk menaruh pin]
                "Ketuk peta untuk memilih lokasi." / "-6.951, 110.428 · Tambak Lorok"
                [Ubah] (geser pin juga bisa)
2. Waktu kejadian* [tanggal] [jam]  (bawaan: sekarang)
3. Deskripsi*   [textarea 4 baris] penghitung "0/500"
                petunjuk: "Contoh: genangan setinggi mata kaki di jalan depan pasar."
4. Foto (opsional) [Pilih foto] → thumbnail + "Hapus"  (maks 1 foto, ≤ 1 MB)
Catatan: Laporan akan diperiksa petugas sebelum tampil di peta.
[Kirim laporan] (primary, penuh, sticky di atas tab bar saat keyboard tertutup)
```
Sukses (ganti isi halaman): ikon `CircleCheck` teal, "Laporan terkirim", kode besar `LP-261201-007` tabular + tombol `Copy` "Salin kode", teks "Simpan kode ini untuk mengecek status.", tombol "Cek status" dan "Kirim laporan lain".

**Cek (`/publik/cek`)**
```
Cek status laporan
[Kode laporan: LP-______] [Cek]
Hasil (kartu):
LP-261201-007  [Terverifikasi]
Dikirim 1 Des 2026, 14.05 WIB · Tambak Lorok
Catatan petugas: "Sesuai data sensor ROB-02."
Riwayat: Diterima 14.05 → Terverifikasi 14.40
```
Status laporan memakai badge: Belum diverifikasi (netral `n-100`/`n-700`, ikon `Clock`), Terverifikasi (`ok`), Ditolak (`danger` ikon `CircleX`). Tidak ditemukan: "Kode tidak ditemukan. Periksa kembali penulisan kode." Format salah: "Format kode: LP-yymmdd-nnn."

---

## 4. Design system

### 4.1 Warna (token)

Rasio kontras diukur terhadap putih (#FFF) kecuali disebut lain.

| Token | Hex | Pakai | Kontras |
|---|---|---|---|
| `navy-50` | #EEF2F7 | latar terpilih, hover baris | — |
| `navy-100` | #D6DFEA | border aktif lembut | — |
| `navy-700` | #1F3A5F | warna utama: sidebar, tombol primary, judul, seri level rob | 11,5:1 |
| `navy-800` | #172C49 | hover tombol primary | — |
| `teal-50` | #E8F5F5 | latar info aksen | — |
| `teal-400` | #3FA9A9 | indikator nav aktif di atas navy | (non-teks) |
| `teal-500` | #2A8C8C | aksen: seri debit/volume, paket simulasi, fokus, ikon | 4,0:1 → hanya non-teks / teks ≥ 18 px tebal |
| `teal-700` | #217070 | teks tautan, label aksen kecil | 5,8:1 |
| `n-0` | #FFFFFF | permukaan kartu | — |
| `n-50` | #F6F8FA | latar aplikasi | — |
| `n-100` | #EEF1F5 | kepala tabel, skeleton, latar subtle | — |
| `n-200` | #E3E8EE | border standar, grid grafik | — |
| `n-300` | #CBD3DD | border input, garis diagram | — |
| `n-400` | #9AA4B2 | ikon nonaktif, placeholder (non-esensial) | — |
| `n-500` | #5B6675 | teks sekunder | 5,5:1 di n-50 |
| `n-700` | #334155 | teks isi tabel/ID | 10:1 |
| `n-900` | #0F172A | teks utama | 16,8:1 di n-50 |
| `ok-50/200/600/700` | #ECFDF3 / #B7E4C7 / #16A34A / #157F3D | Normal: latar / border / marker / teks | teks 700: 5,1:1; 4,8:1 di ok-50 |
| `warn-50/200/600/700` | #FEF6E7 / #F5D59B / #D97706 / #B45309 | Peringatan | teks 700: 5,0:1; 4,7:1 di warn-50 |
| `danger-50/200/600/700` | #FDECEC / #F5B5B5 / #DC2626 / #B91C1C | Melewati ambang, error, aksi hapus | teks 700: 6,5:1; 5,7:1 di danger-50 |
| `off-50/200/500/600` | #EEF1F5 / #CBD3DD / #8A94A3 / #596579 | Tidak aktif | teks 600: 5,2:1 di off-50 |
| `rob-area` | #2F6FB0 | polygon area rob | — |
| `subs-area` | #8A6A4F | polygon area rawan subsidence | — |

Aturan: warna `-600` untuk isian grafis (marker, bar), `-700` untuk teks. Merah dan amber hanya untuk status, error validasi, dan aksi destruktif — tidak untuk dekorasi, grafik biasa, atau ikon menu.

### 4.2 Tipografi

```ts
// app/fonts.ts
import { Poppins, Plus_Jakarta_Sans } from 'next/font/google';
export const heading = Poppins({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-heading' });
export const sans = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans' });
```

| Token | Ukuran/tinggi baris | Font, berat | Pakai |
|---|---|---|---|
| `display` | 28/36 | Poppins 600, tracking -0.01em | H1 halaman (maks satu per halaman) |
| `h2` | 20/28 | Poppins 600 | judul bagian besar |
| `h3` | 16/24 | Poppins 600 | judul kartu |
| `metric` | 28/32 | Jakarta 600, tabular-nums | angka kartu metrik |
| `metric-sm` | 20/28 | Jakarta 600, tabular-nums | angka panel samping |
| `body` | 14/20 | Jakarta 400 | teks umum, input |
| `body-strong` | 14/20 | Jakarta 600 | label penting |
| `small` | 13/18 | Jakarta 400/500 | isi tabel, deskripsi |
| `caption` | 12/16 | Jakarta 500 | label sumbu, meta, badge |
| `overline` | 11/16 | Jakarta 600, uppercase, tracking 0.06em | judul grup sidebar, label kartu metrik |

- Semua angka (tabel, metrik, sumbu, waktu, ID) → `tabular-nums` (`font-variant-numeric: tabular-nums`). Pasang di `body` secara global agar tidak terlupa.
- Portal publik: `body` 16/24 (cegah zoom input iOS; input ≥ 16 px).

### 4.3 Spasi, radius, border, shadow

- Spasi basis 4 px; pakai skala Tailwind bawaan. Kebiasaan: padding kartu `p-4` (tabel di dalam kartu `p-0` dengan header `px-4 py-3`), gap grid `gap-4`, jarak antarbagian `space-y-6`, padding konten `p-6` (mobile `p-4`).
- Radius: `sm` 4 px (badge, chip, checkbox), `md` 6 px (tombol, input, item nav), `lg` 8 px (kartu, panel, popover), `xl` 12 px (modal, bottom sheet atas saja). `full` hanya untuk titik status dan avatar inisial.
- Border: 1 px `n-200` untuk kartu/tabel; 1 px `n-300` untuk input. Kartu memakai border, bukan shadow.
- Shadow (hanya elemen mengambang):
  - `shadow-pop`: `0 1px 2px rgb(15 23 42 / .06), 0 4px 12px rgb(15 23 42 / .06)` — dropdown, popover, panel layer peta, toast.
  - `shadow-modal`: `0 12px 32px rgb(15 23 42 / .16)` — modal, bottom sheet.
- Fokus: `outline 2px teal-500, offset 2px` pada semua elemen interaktif (`focus-visible`).
- Transisi: 120–150 ms `ease-out` untuk warna/latar saja. Tanpa efek skala, bounce, atau parallax.

### 4.4 CSS variables + Tailwind

```css
/* app/globals.css */
:root {
  --navy-50:#EEF2F7; --navy-100:#D6DFEA; --navy-700:#1F3A5F; --navy-800:#172C49;
  --teal-50:#E8F5F5; --teal-400:#3FA9A9; --teal-500:#2A8C8C; --teal-700:#217070;
  --n-0:#FFFFFF; --n-50:#F6F8FA; --n-100:#EEF1F5; --n-200:#E3E8EE; --n-300:#CBD3DD;
  --n-400:#9AA4B2; --n-500:#5B6675; --n-700:#334155; --n-900:#0F172A;
  --ok-50:#ECFDF3; --ok-200:#B7E4C7; --ok-600:#16A34A; --ok-700:#157F3D;
  --warn-50:#FEF6E7; --warn-200:#F5D59B; --warn-600:#D97706; --warn-700:#B45309;
  --danger-50:#FDECEC; --danger-200:#F5B5B5; --danger-600:#DC2626; --danger-700:#B91C1C;
  --off-50:#EEF1F5; --off-200:#CBD3DD; --off-500:#8A94A3; --off-600:#596579;
  --rob-area:#2F6FB0; --subs-area:#8A6A4F;
  --shadow-pop:0 1px 2px rgb(15 23 42 / .06), 0 4px 12px rgb(15 23 42 / .06);
  --shadow-modal:0 12px 32px rgb(15 23 42 / .16);
}
html { color-scheme: light; }
body { background: var(--n-50); color: var(--n-900); font-family: var(--font-sans), system-ui, sans-serif;
       font-variant-numeric: tabular-nums; font-size: 14px; line-height: 20px; }
```

Tailwind v3 (`tailwind.config.ts`):
```ts
const v = (n: string) => `var(--${n})`;
const scale = (name: string, steps: string[]) =>
  Object.fromEntries(steps.map((s) => [s, v(`${name}-${s}`)]));

export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: scale('navy', ['50', '100', '700', '800']),
        teal: scale('teal', ['50', '400', '500', '700']),
        n: scale('n', ['0', '50', '100', '200', '300', '400', '500', '700', '900']),
        ok: scale('ok', ['50', '200', '600', '700']),
        warn: scale('warn', ['50', '200', '600', '700']),
        danger: scale('danger', ['50', '200', '600', '700']),
        off: scale('off', ['50', '200', '500', '600']),
        'rob-area': v('rob-area'),
        'subs-area': v('subs-area'),
      },
      fontFamily: {
        heading: ['var(--font-heading)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        display: ['28px', { lineHeight: '36px', fontWeight: '600' }],
        h2: ['20px', { lineHeight: '28px', fontWeight: '600' }],
        h3: ['16px', { lineHeight: '24px', fontWeight: '600' }],
        metric: ['28px', { lineHeight: '32px', fontWeight: '600' }],
        'metric-sm': ['20px', { lineHeight: '28px', fontWeight: '600' }],
        body: ['14px', '20px'],
        small: ['13px', '18px'],
        caption: ['12px', '16px'],
        overline: ['11px', { lineHeight: '16px', letterSpacing: '0.06em', fontWeight: '600' }],
      },
      borderRadius: { sm: '4px', md: '6px', lg: '8px', xl: '12px' },
      boxShadow: { pop: 'var(--shadow-pop)', modal: 'var(--shadow-modal)' },
    },
  },
};
```

Bila proyek memakai Tailwind v4 (bawaan `create-next-app` terbaru), letakkan padanan di `globals.css`:
```css
@import "tailwindcss";
@theme inline {
  --color-navy-700: var(--navy-700);  /* ulangi untuk setiap token warna di atas */
  --color-n-200: var(--n-200);
  --font-heading: var(--font-heading);
  --font-sans: var(--font-sans);
  --radius-sm: 4px; --radius-md: 6px; --radius-lg: 8px; --radius-xl: 12px;
  --shadow-pop: var(--shadow-pop); --shadow-modal: var(--shadow-modal);
  --text-display: 28px; --text-display--line-height: 36px;
  --text-metric: 28px;  --text-metric--line-height: 32px;
  --text-small: 13px;   --text-small--line-height: 18px;
  --text-caption: 12px; --text-caption--line-height: 16px;
  --text-overline: 11px; --text-overline--line-height: 16px;
}
```

### 4.5 Tombol

| Varian | Gaya | Pakai |
|---|---|---|
| `primary` | bg navy-700, teks putih, hover navy-800 | satu aksi utama per area |
| `secondary` | bg putih, border n-300, teks n-900, hover n-50 | aksi pendamping |
| `ghost` | tanpa border, teks n-700, hover n-100 | aksi tabel, ikon toolbar |
| `danger` | bg danger-700, teks putih, hover #991B1B | reset, hapus (dalam modal) |
| `danger-outline` | putih, border danger-200, teks danger-700, hover danger-50 | Tolak laporan, tombol pemicu reset |

- Ukuran: `sm` h-8 px-3 text-small; `md` h-9 px-4 text-body (bawaan); `lg` h-11 px-5 (portal publik, login). Ikon 16 px, jarak `gap-2`, ikon di kiri.
- Tombol ikon saja: kotak h-9 w-9, wajib `aria-label` + tooltip.
- Nonaktif: opacity 50%, `cursor-not-allowed`. Memproses: label berganti ("Menyimpan…") + `Loader2` berputar; lebar tetap.
- Font tombol Jakarta 600; tanpa huruf kapital semua.

### 4.6 Input & select

- h-9 (publik h-11, teks 16 px), px-3, radius-md, border n-300, bg putih, placeholder n-400. Hover border n-400. Fokus border teal-500 + ring 2px teal-500/25.
- Label di atas (text-small 500 n-700, mb-1.5). Wajib: tanda `*` danger-700 setelah label + `aria-required`. Bantuan di bawah: caption n-500.
- Error: border danger-600, teks error caption danger-700 dengan ikon `CircleAlert` 14 px, `aria-describedby`.
- Input satuan: sufiks di dalam kanan (`m³`, `cm`) n-500; angka rata kanan.
- Select: `<select>` native bergaya sama + ikon `ChevronDown`; untuk pilihan sumur boleh combobox dengan pencarian bila > 10 opsi.
- Checkbox/radio 16 px, warna terpilih navy-700. Toggle (switch): 32×18, aktif teal-500, nonaktif n-300, thumb putih; label di kiri.
- Segmented control (rentang 24 jam/7 hari/30 hari, CSV/PDF): wadah n-100 p-0.5 radius-md; item terpilih bg putih, border n-200, teks n-900 600; lainnya teks n-500. Pakai `role="radiogroup"`.

### 4.7 Badge status

```
[ ikon 12px  Label ]  h-6, px-2, radius-sm, text-caption 600, border 1px
ok      : bg ok-50     border ok-200     teks ok-700
warn    : bg warn-50   border warn-200   teks warn-700
danger  : bg danger-50 border danger-200 teks danger-700
offline : bg off-50    border off-200    teks off-600
netral  : bg n-100     border n-200      teks n-700   (peran, sumber data, "Belum diverifikasi")
```
Varian `dot` untuk tabel padat: titik 8 px warna `-600` + label teks n-700 (tetap ada label).

### 4.8 Kartu metrik

```
┌───────────────────────────┐  bg putih, border n-200, radius-lg, p-4
│ ALARM HARI INI     [Bell] │  overline n-500; ikon 20 n-400 kanan
│ 3                         │  metric n-900 (danger-700 bila > 0 dan ada alarm aktif)
│ 2 belum diakui            │  small n-500
└───────────────────────────┘
```
- Tanpa ikon berlatar bulat berwarna, tanpa tren panah palsu, tanpa persentase hiasan. Sub-teks hanya fakta dari data.
- Varian dengan bar: bar tumpuk h-1.5 radius-full (ok/warn/danger/off) + legenda caption.
- Klik (bila tautan): hover border n-300, kursor pointer, seluruh kartu `<a>`.
- Loading: skeleton 3 baris.

### 4.9 Tabel

- Dalam kartu. Header: bg n-100, text-caption 600 n-500 (tanpa uppercase), h-9, sticky bila tabel bergulir.
- Baris: h-10 (padat), text-small n-700, border-b n-200; hover bg n-50; baris terpilih bg navy-50 + garis kiri 2px navy-700.
- Kolom angka rata kanan, tabular; satuan di header ("Volume (m³)") agar sel hanya angka.
- ID di kolom pertama, tautan teal-700 bila menuju detail.
- Pagination di kaki: "1–20 dari 312" + tombol `ChevronLeft/Right` ghost.
- Tabel melebar di mobile: wadah `overflow-x-auto`, kolom pertama sticky.
- Kosong: baris tunggal setinggi 160 px berisi Empty state ringkas.

### 4.10 Tab

- Tab halaman: garis bawah. Item h-10 px-1 mr-6, text-body 500 n-500; aktif n-900 600 + garis bawah 2px navy-700; hitung di dalam pill n-100 caption.
- `role="tablist"`, panah kiri/kanan berpindah tab.

### 4.11 Toggle layer peta

Baris h-9: checkbox 16 px · simbol 16 px (sama dengan legenda) · label text-small n-900 · jumlah caption n-500 di kanan. Layer mati: simbol dan label opacity 50%. Seluruh baris dapat diklik (`<label>`).

### 4.12 Panel samping & bottom sheet

- Desktop: w-[360px], bg putih, border-l n-200, tanpa shadow (menempel di kanan konten), header h-12 dengan judul + tombol `X` ghost; isi bergulir `p-4 space-y-4`. Escape menutup. Fokus pindah ke judul panel saat dibuka.
- <768: bottom sheet, radius-xl atas, shadow-modal, pegangan 32×4 n-300, tinggi 60% dapat diseret ke 90%.

### 4.13 Toast

- Kanan bawah (desktop) / atas tengah (mobile), w-[360px], bg putih, border n-200 + garis kiri 3px warna status, shadow-pop, radius-lg, p-3.
- Isi: ikon status 16 · judul text-body 600 · deskripsi text-small n-500 · aksi tautan opsional ("Lihat alarm") · tombol `X`.
- Durasi: sukses/info 4 s; bahaya (alarm) tetap sampai ditutup atau diklik. Maks 3 bertumpuk; `role="status"` (info) / `role="alert"` (bahaya).

### 4.14 Modal

- Overlay `rgb(15 23 42 / .45)` tanpa blur. Panel w-[480px] maks, radius-xl, shadow-modal, p-6.
- Struktur: judul h3 · deskripsi text-body n-700 · isi · aksi kanan bawah (`secondary` Batal, lalu aksi utama). Aksi destruktif pakai `danger`.
- Fokus terkunci di modal, Escape = Batal, fokus kembali ke pemicu.

### 4.15 Empty state

```
        [ikon 24 n-400 dalam kotak 40×40 n-100 radius-lg]
        Judul singkat (text-body 600 n-900)
        Satu kalimat penjelas (text-small n-500, maks 60 karakter/baris)
        [aksi secondary opsional]
```
Rata tengah, padding 32 px. Tanpa ilustrasi.

### 4.16 Aksesibilitas (wajib)

- Kontras teks ≥ 4,5:1 (tabel 4.1 sudah dicek); teks di atas teal-500 dilarang kecuali ≥ 18 px tebal.
- Target sentuh: ≥ 40 px desktop, ≥ 48 px portal publik.
- Seluruh fungsi dapat dijalankan keyboard, termasuk memilih fitur peta: daftar fitur alternatif (tombol "Daftar titik" di panel layer membuka list yang dapat difokus). Pilih lokasi laporan tanpa mouse: tombol "Gunakan pusat peta" menaruh pin di tengah kanvas.
- Kanvas peta: `role="application"` + `aria-label="Peta pemantauan"`; grafik Recharts diberi ringkasan teks di bawahnya untuk pembaca layar (`sr-only`): "Debit 24 jam terakhir, maksimum 58,1 m³/jam pukul 09.00."
- `prefers-reduced-motion`: matikan animasi paket, kedip indikator, dan sorot baris.

---

## 5. Gaya peta & grafik

### 5.1 Peta dasar
- OpenLayers + sumber OSM. Ubin dasar diredam: `layer.on('prerender')` atau CSS `.ol-layer:first-child canvas { filter: grayscale(1) contrast(.9) brightness(1.05); }` agar lapisan data menonjol.
- Pusat awal: pesisir utara-timur Semarang (sekitar -6.955, 110.44), zoom 13. Batas tampilan dibatasi wilayah Kota Semarang.
- Atribusi OSM wajib tampil (kanan bawah, caption). Chip "Data ilustrasi" (badge netral + ikon `Info`) selalu tampil di pojok kiri atas peta (setiap peta, termasuk mini peta ≥ 180 px).
- Kontrol zoom: tombol ikon 32×32 putih border n-200 radius-md, kanan bawah; tambah tombol "Kembali ke tampilan awal" (`Maximize2`).

### 5.2 Marker (OL `Style`, radius dalam px)

| Fitur | Bentuk | Normal | Peringatan | Melewati ambang | Tidak aktif |
|---|---|---|---|---|---|
| Sumur | Lingkaran r=7, stroke putih 2 | ok-600 | warn-600 | danger-600, r=8 | isi putih, stroke off-500 2px |
| Sensor rob | Persegi diputar 45° (`RegularShape` points 4, radius 9), stroke putih 2 | ok-600 | warn-600 | danger-600, radius 10 | isi putih, stroke off-500 2px |
| Laporan warga terverifikasi | Segitiga (`RegularShape` points 3, radius 8), isi teal-700, stroke putih 2 | — | — | — | — |
| Pin pilih lokasi (form) | Ikon `MapPin` 28 px navy-700 (overlay HTML), titik bayangan 6px n-900/20 | | | | |

- Terpilih: tambah lingkaran halo r+5, isi transparan, stroke navy-700 2px.
- Hover: kursor pointer + tooltip HTML (bg n-900, teks putih caption, radius-sm): "SMR-07 · 52,4 m³/jam".
- Label ID tampil mulai zoom ≥ 15 (caption 600 n-900, halo putih 3px).
- Alarm aktif tidak berkedip di peta; cukup warna danger.
- Urutan z: polygon subsidence < polygon rob < laporan < sumur < sensor rob < terpilih.

### 5.3 Polygon

| Layer | Isi | Garis | Label |
|---|---|---|---|
| Area rob | `rob-area` opacity 0.16 | `rob-area` 1.5 px solid | nama area, caption 600 `#24578A`, halo putih |
| Area rawan subsidence | `subs-area` opacity 0.14 + arsiran diagonal (CanvasPattern 8 px, garis 1 px opacity 0.35) | `subs-area` 1.5 px dash `[6,4]` | nama area + kelas laju bila ada di data impor, caption 600 `#6B5038` |

Panel info polygon selalu menyertakan baris "Sumber: <instansi> (impor)" dan badge "Data ilustrasi". Tidak ada angka laju subsidence yang dibuat UI sendiri.

### 5.4 Legenda

Kartu kiri bawah, w-56, bg putih/95, border n-200, radius-lg, p-3, dapat diciutkan. Isi dua grup:
```
Status titik    ● Normal  ● Peringatan  ● Melewati ambang  ○ Tidak aktif
Bentuk          ● Sumur   ◆ Sensor rob  ▲ Laporan warga terverifikasi
Area            ▭ Area rob   ▨ Area rawan subsidence
                Data ilustrasi
```
Hanya tampilkan grup untuk layer yang aktif.

### 5.5 Grafik (Recharts)

| Elemen | Gaya |
|---|---|
| Debit (m³/jam), volume harian | teal-500; garis 2 px `type="monotone"`, `dot={false}`; batang radius atas 2 px, `maxBarSize={18}` |
| Level rob (cm) | navy-700 garis 2 px; area di bawah garis navy-700 opacity 0.08 |
| Batang melewati kuota | isi danger-600 (Cell per batang) |
| Garis ambang/kuota | `ReferenceLine` danger-700, 1.5 px, `strokeDasharray="6 4"`, label kanan "Ambang 120 cm" / "Kuota 1.200 m³" caption 600 danger-700 |
| Batas peringatan (80%) | `ReferenceLine` warn-600, 1 px, `strokeDasharray="2 4"`, tanpa label (dijelaskan di legenda) |
| Celah data (tidak aktif) | `connectNulls={false}` + `ReferenceArea` off-50 dengan label "Tidak ada data" caption n-500 |
| Titik manual | `dot` lingkaran berongga r=3 navy-700 hanya pada titik bersumber manual; legenda "Input manual" |
| Grid | `CartesianGrid vertical={false} stroke="var(--n-200)"` |
| Sumbu | tick 12 px n-500 tabular, tanpa garis sumbu Y, garis sumbu X n-300; satuan di label sumbu Y atas ("m³/jam") |
| Tooltip | kartu putih, border n-200, radius-md, shadow-pop, p-2; baris waktu caption n-500, nilai text-small 600 n-900 + satuan; tambah status bila ≥ peringatan |
| Animasi | `isAnimationActive={false}` (data live; hindari loncatan) |
| Seri multi-sumur (operator) | urutan: teal-500, navy-700, #8A6A4F, #5B6675, #3FA9A9 — maks 5; lebih dari itu pakai filter |
| Sparkline | 120×32, garis 1.5 px warna seri, tanpa sumbu/tooltip |

Format sumbu waktu: 24 jam → `HH.mm`; 7 hari → `ddd dd` ("Sen 30"); 30 hari → `dd/MM`.

---

## 6. Anti-slop & salinan teks

### 6.1 Aturan anti-slop proyek ini

1. Tidak ada gradien apa pun pada latar, tombol, kartu, atau teks. Warna rata.
2. Tidak ada glassmorphism/`backdrop-blur` di mana pun, termasuk overlay modal.
3. Tidak ada emoji di UI, notifikasi, maupun data tiruan. Ikon hanya lucide-react.
4. Tidak ada hero, banner sambutan ("Selamat datang kembali!"), ilustrasi, foto stok, atau maskot. Halaman langsung dibuka dengan data.
5. Tidak ada angka hiasan: semua angka di layar berasal dari store simulator/data tiruan dan berubah bila data berubah. Dilarang "99,9% uptime", "+12% dari minggu lalu", testimoni, logo mitra.
6. Tidak ada klaim di luar spec: jangan menulis "memprediksi", "AI", "real-time dari satelit", "mengendalikan pompa", "menutup sumur", "mengukur penurunan tanah", "ambang resmi pemerintah". Gunakan "data impor dari instansi resmi" dan "ambang yang diisi administrator".
7. Setiap peta dan setiap polygon/koordinat menampilkan "Data ilustrasi". Halaman simulasi selalu menampilkan "waktu dipercepat". Laporan warga selalu menampilkan status verifikasi.
8. Shadow hanya untuk elemen mengambang (bagian 4.3). Kartu = border 1 px.
9. Radius dibatasi skala 4/6/8/12; jangan `rounded-2xl`/`rounded-full` pada kartu, tombol, atau input.
10. Merah/amber hanya untuk status, error, dan aksi destruktif. Ikon menu, header, grafik biasa tidak memakai merah/amber.
11. Kepadatan: tabel h-10 per baris, kartu p-4; tidak ada kartu raksasa berisi satu kalimat. Satu H1 per halaman, tidak ada judul dekoratif.
12. Tidak ada teks Lorem, "Lorem ipsum", "John Doe", "Acme". Data tiruan memakai nama wilayah nyata dari spec dan perusahaan `PT Operator A–E`.
13. Teks tombol = kata kerja + objek bila perlu ("Simpan", "Kirim laporan", "Tandai diakui"), bukan "Klik di sini", "Submit", "Let's go".
14. Tidak ada animasi masuk halaman, efek skala hover, parallax, atau penghitung angka yang berjalan. Gerak hanya untuk paket simulasi dan indikator simulator.
15. Bahasa konsisten: Indonesia baku seluruhnya (tidak campur "Dashboard Overview"). Istilah teknis yang memang nama/protokol (LoRa, MQTT, ChirpStack, downlink, RSSI, SNR, store-and-forward) tetap.

### 6.2 Label & istilah baku

| Pakai | Jangan |
|---|---|
| Titik aktif | Active nodes, Node online |
| Alarm hari ini | Alerts today, Notifikasi |
| Melewati ambang | Over limit, Kritis |
| Tidak aktif | Offline, Mati |
| Laporan warga | Aduan, Komplain |
| Belum diverifikasi / Terverifikasi / Ditolak | Pending / Approved / Rejected |
| Kuota harian | Limit, Jatah |
| Input manual | Entry data |
| Ekspor | Export, Download data |
| Ganti peran | Logout, Keluar |
| Data ilustrasi | Data dummy, Sample |
| Waktu dipercepat | Fast mode |

### 6.3 Pesan validasi & error

| Kasus | Teks |
|---|---|
| Field wajib kosong | "Wajib diisi." |
| Sumur belum dipilih | "Pilih sumur." |
| Volume bukan angka / negatif | "Masukkan angka 0 atau lebih." |
| Tanggal di masa depan | "Tanggal data tidak boleh melewati hari ini." |
| Ambang rob di luar rentang | "Masukkan nilai 0–500 cm." |
| Lokasi laporan belum dipilih | "Ketuk peta untuk memilih lokasi." |
| Deskripsi terlalu pendek | "Tulis minimal 10 karakter." |
| Foto terlalu besar / format salah | "Foto maksimal 1 MB dalam format JPG atau PNG." |
| Catatan wajib saat menolak | "Tulis alasan penolakan." |
| Penyimpanan peramban penuh/terblokir | "Data tidak dapat disimpan di peramban ini. Perubahan hanya bertahan sampai halaman ditutup." |
| Berkas impor tidak valid | "Berkas tidak dapat dibaca. Gunakan GeoJSON berisi Polygon atau MultiPolygon." |
| Peta dasar gagal | "Peta dasar gagal dimuat. Lapisan data tetap ditampilkan." |
| Halaman tidak ditemukan | "Halaman tidak ditemukan." + "Kembali ke dashboard" |

### 6.4 Toast & notifikasi

| Peristiwa | Judul | Deskripsi / aksi |
|---|---|---|
| Alarm ambang | "Melewati ambang" | "SMR-07 melewati kuota harian (1.320 / 1.200 m³)." · Lihat alarm |
| Alarm rob | "Melewati ambang" | "ROB-02 mencapai 132 cm (ambang 120 cm)." · Lihat alarm |
| Sensor tidak aktif | "Sensor tidak aktif" | "ROB-03 tidak mengirim data sejak 14.10 WIB." · Lihat alarm |
| Kirim ulang | "Data terkirim ulang" | "SMR-02 mengirim 3 paket tersimpan." |
| Alarm diakui | "Alarm diakui" | — |
| Laporan masuk (petugas) | "Laporan warga baru" | "LP-261201-007 · Tambak Lorok." · Buka verifikasi |
| Laporan diverifikasi | "Laporan terverifikasi" | "LP-261201-007 tampil di peta." · Lihat di peta |
| Laporan ditolak | "Laporan ditolak" | "Catatan disimpan dan dapat dilihat pelapor." |
| Input manual | "Data disimpan" | "Data manual SMR-11 disimpan." |
| Ambang | "Ambang disimpan" | "Status titik dihitung ulang." |
| Downlink | "Downlink diantrekan" | "Dikirim saat ROB-02 bangun pada siklus berikutnya." |
| Ekspor | "Berkas diunduh" | "pantau-pesisir_level-rob_20261124-20261201.csv" |
| Reset demo | "Data demo direset" | "Semua data kembali ke kondisi awal." |
| Akses ditolak | "Tidak tersedia" | "Halaman ini tidak tersedia untuk peran Anda." |

### 6.5 Pesan kosong

| Tempat | Judul | Penjelas |
|---|---|---|
| Alarm aktif | Tidak ada alarm aktif | Alarm muncul bila nilai melewati ambang atau sensor tidak mengirim data. |
| Verifikasi | Tidak ada laporan menunggu | Laporan baru dari portal publik akan muncul di sini. |
| Riwayat input manual | Belum ada input manual | Data yang disimpan dari form akan tampil di sini. |
| Grafik | Belum ada data pada rentang ini | Pilih rentang lain atau tunggu data berikutnya. |
| Ekspor | Tidak ada data untuk filter ini | Ubah wilayah atau periode. |
| Riwayat impor | Belum ada data impor | Impor GeoJSON dari instansi untuk menampilkan area di peta. |
| Portal operator (tanpa sumur) | Belum ada sumur terdaftar | Hubungi administrator untuk mendaftarkan sumur. |
| Cek laporan (awal) | Masukkan kode laporan | Kode diberikan setelah laporan terkirim. |

---

## 7. Catatan untuk frontend

- Komponen bersama yang disarankan: `AppShell`, `PageHeader`, `MetricCard`, `StatusBadge`, `DataTable`, `Tabs`, `Segmented`, `SidePanel`, `Toast`, `Modal`, `EmptyState`, `MapView` (satu pembungkus OL dipakai di peta, mini peta, form laporan), `TimeSeriesChart`.
- Status dihitung di satu fungsi (`getStatus(value, threshold, lastSeen, interval)`) agar badge, marker, grafik, dan dashboard selalu sama.
- OpenLayers hanya di klien: `dynamic(() => import('./MapView'), { ssr: false })`.

## 8. Perlu konfirmasi

1. Batas "Peringatan" = 80% ambang adalah keputusan desain (spec hanya menyebut satu ambang). Setuju, atau cukup dua status (Normal/Melewati ambang)?
2. `/simulasi` dibuat khusus admin karena tabel peran spec tidak mencantumkannya untuk petugas. Perlu dibuka juga untuk petugas (hanya lihat)?
3. Impor data resmi dibatasi GeoJSON area rob dan area rawan subsidence (dua layer peta). Data pasang surut tidak ditampilkan di mana pun karena spec tidak menyebut halamannya.
