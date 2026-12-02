# Spesifikasi Prototipe Web — Pantau Pesisir

Sumber kebenaran: proposal `../Proposal FP Smart City Kel 24.docx` (Bab 4–5) dan `../guidance/Konteks_Proposal_SmartCity_K24.docx`.
Jangan menambah fitur atau klaim di luar dokumen ini.

## 1. Konteks singkat
Sistem pemantauan terpadu pengambilan air tanah dan banjir rob di pesisir utara & timur Kota Semarang.
Sensor: flow meter di sumur terdaftar, sensor level ultrasonik di titik genangan. Jaringan LoRaWAN privat (AS923).
Platform (di sistem penuh): ChirpStack → Mosquitto → ThingsBoard CE + TimescaleDB/PostGIS → Layanan API → dashboard/portal.

**Prototipe ini = frontend saja.** Tidak ada backend. Data sensor dibangkitkan simulator di browser.
State yang harus bertahan saat demo (alarm, laporan, pengaturan, input manual) disimpan di localStorage.

### Hal yang TIDAK boleh diklaim di UI
- Sistem tidak mengukur subsidence/pasang surut; itu data impor dari instansi resmi.
- Sistem tidak menetapkan ambang legal; ambang diisi administrator sesuai ketetapan instansi.
- Tidak ada aktuator (tidak menutup sumur/mengendalikan pompa), tidak ada CCTV/AI.
- Laporan warga bukan data resmi; selalu punya status verifikasi.
- Polygon area dan koordinat titik = **data ilustrasi** (beri label kecil "Data ilustrasi" di peta).

## 2. Peran (KF-09)
| Peran | Akses |
|---|---|
| Administrator | Semua + pengaturan: pengguna, ambang, interval kirim (downlink F9), impor data resmi |
| Petugas (Dinas ESDM Prov. Jateng / Pemkot Semarang) | Dashboard, peta, detail titik, alarm, verifikasi laporan, input manual, ekspor |
| Operator (industri/pelabuhan) | Hanya sumur miliknya: pemakaian vs kuota izin, grafik, ekspor miliknya |
| Publik (warga) | Portal publik tanpa login: status rob per kawasan, peta sederhana, form laporan, cek status laporan |

Login = prototipe: pilih peran (+ untuk operator pilih perusahaan). Tanpa password sungguhan.

## 3. Kebutuhan fungsional → halaman
| KF | Fitur | Halaman |
|---|---|---|
| KF-01 | Catat volume pengambilan air tanah per sumur (waktu, lokasi, ID titik, sumber data: sensor/manual); input manual bila sensor belum ada | Input manual |
| KF-02 | Terima data sensor otomatis via gateway | Simulasi alur data (visual F1–F9 bergerak saat paket masuk) + feed telemetri |
| KF-03 | Peta terpadu, layer bisa on/off: titik sumur, sensor rob, area rawan subsidence, area rob, laporan warga terverifikasi | Peta |
| KF-04 | Grafik tren pengambilan air tanah dan subsidence per lokasi dan rentang waktu (24 jam / 7 hari / 30 hari); level rob ditampilkan juga di detail sensor rob. Tren subsidence berasal dari data impor resmi (ilustrasi), bukan sensor | Detail titik + panel area |
| KF-05 | Peringatan bila melewati ambang atau data sensor tidak masuk sesuai jadwal; notifikasi Telegram/email (pratinjau pesan) | Alarm |
| KF-06 | Laporan warga: lokasi (klik peta), waktu, deskripsi, foto opsional, status: belum diverifikasi → terverifikasi / ditolak + catatan | Portal publik + Verifikasi laporan |
| KF-07 | Dashboard ringkasan: titik aktif, alarm hari ini, laporan baru, area prioritas, status sensor | Dashboard |
| KF-08 | Ekspor CSV/PDF dengan filter wilayah & periode | Ekspor |
| KF-09 | Autentikasi & hak akses per peran | Login + guard rute |

## 4. Alur data F1–F9 (untuk halaman simulasi)
F1 sensor→node (RS485/pulse) · F2 node→gateway (LoRa 920–923 MHz, AES-128) · F3 gateway→ChirpStack (MQTT/TLS) ·
F4 ChirpStack→Mosquitto · F5 Mosquitto→ThingsBoard & TimescaleDB/PostGIS · F6 ThingsBoard→notifikasi ·
F7 API↔DB↔dashboard/portal (HTTPS) · F8 warga→portal→API · F9 admin→API→ChirpStack→node (downlink, opsional).
Node: bangun dari deep-sleep tiap 15–30 menit, store-and-forward bila gagal kirim. Di simulator, waktu dipercepat (1 siklus ≈ beberapa detik) — beri keterangan "waktu dipercepat".

## 5. Data tiruan
- Wilayah: Kec. Genuk, Semarang Utara, Semarang Timur. Kawasan: Tambak Lorok, Bandarharjo, Tanjung Emas (pelabuhan), Terboyo/Genuk (industri).
- ±12 sumur terdaftar (milik 4–5 perusahaan fiktif bernama netral, mis. "PT Operator A"), ±6 sensor rob, 3–4 gateway.
- Satuan: debit m³/jam, volume m³/hari, level genangan cm (0–500). Baterai %, RSSI dBm, SNR dB.
- Ambang per sumur (kuota m³/hari) dan ambang level rob (cm) diisi admin; nilai awal = ilustrasi.
- Skenario demo yang harus bisa dipicu: (a) satu sumur melewati ambang → alarm + pratinjau notifikasi; (b) satu node berhenti kirim → alarm "sensor tidak aktif"; (c) node gagal kirim lalu store-and-forward mengirim ulang; (d) laporan warga masuk → diverifikasi petugas → muncul di peta.
- Admin bisa reset data demo.

## 6. Stack
Next.js (App Router) + TypeScript + Tailwind CSS · OpenLayers (peta, wajib — sesuai proposal) · Recharts (grafik) · jsPDF (PDF) · Zustand + persist (state/localStorage).
Bahasa UI: Bahasa Indonesia. Responsif; portal publik mobile-first.

## 7. Arah visual
- Clean, modern, padat informasi seperti alat pemantauan — bukan template SaaS.
- Font: **Poppins** (judul), **Plus Jakarta Sans** (teks & angka; angka pakai `tabular-nums`).
- Warna utama: navy `#1F3A5F`, teal `#2A8C8C`, latar terang. Merah/amber hanya untuk status alarm/peringatan.
- Dilarang: gradien ungu/biru-ungu, glassmorphism, ikon emoji, kartu hero generik, ilustrasi stok, angka/testimoni hiasan, shadow tebal, sudut terlalu bulat di semua elemen, teks "Lorem".
- Ikon: satu set konsisten (lucide-react).

## 8. Keputusan user (mengalahkan design.md bila berbeda)
- Status hanya tiga: **Normal / Melewati ambang / Tidak aktif**. Tidak ada status "Peringatan ≥80%".
- `/simulasi`: petugas boleh melihat (mode lihat), tombol pemicu skenario demo hanya untuk admin.
- Impor data resmi: GeoJSON area (rob, rawan subsidence) **dan** CSV pasang surut. Saat area di peta diklik, panel area menampilkan grafik kecil tren subsidence + pasang surut (berlabel "Data ilustrasi").

## 9. Di luar cakupan fase ini
Landing page dengan visual 3D alat (fase berikutnya, halaman terpisah). Backend nyata. Deploy.
