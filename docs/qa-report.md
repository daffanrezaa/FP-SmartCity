# Laporan QA — Prototipe Pantau Pesisir

Tanggal uji: 1 Desember 2026 · Lingkungan: `npm run dev -- -p 3130` (Next.js 16.4.6), panel browser desktop 1280×800 dan ponsel 375×812.
Acuan: `docs/spec.md` (§8 keputusan user), `docs/design.md`, `docs/frontend-notes.md`.
Metode: uji black-box manual end-to-end per peran. Unduhan CSV/PDF diuji dengan mencegat `Blob` di halaman (isi dan tipe berkas dibaca, berkas tidak disimpan ke disk).

## 1. Tabel uji black-box

| No | Fitur/KF | Skenario | Langkah | Hasil diharapkan | Hasil | Status |
|---|---|---|---|---|---|---|
| 1 | KF-09 Login | Masuk sebagai admin | /login → pilih Administrator → Masuk | Diarahkan ke /dashboard, menu admin tampil | Sesuai | Lulus |
| 2 | KF-09 Login | Masuk sebagai petugas | /login → pilih Petugas → Masuk | /dashboard tanpa grup menu Admin | Sesuai | Lulus |
| 3 | KF-09 Guard | Petugas membuka rute admin | Petugas buka /admin/ambang | Dialihkan ke /dashboard + toast "Tidak tersedia" | Dialihkan ke /dashboard | Lulus |
| 4 | KF-09 Guard | Petugas membuka rute operator | Petugas buka /operator | Dialihkan ke /dashboard | Sesuai | Lulus |
| 5 | KF-09 Guard | Operator membuka rute internal | Operator D buka /dashboard | Dialihkan ke /operator | Sesuai | Lulus |
| 6 | KF-09 Guard | Operator membuka sumur perusahaan lain | Operator D buka /operator/sumur/SMR-01 | Data tidak tampil | "Sumur tidak ditemukan." | Lulus |
| 7 | KF-09 | Petugas di /simulasi | Petugas buka /simulasi | Badge "Mode lihat", tombol skenario tidak ada | Sesuai | Lulus |
| 8 | KF-07 Dashboard | Ringkasan | Admin buka /dashboard | Titik aktif, alarm hari ini, laporan baru, area prioritas, status sensor, peta ringkas | Semua kartu dan tabel tampil, angka konsisten dengan /alarm dan /verifikasi | Lulus |
| 9 | KF-02 Simulasi | Alur paket F1–F9 | Admin buka /simulasi, tunggu paket | Paket bergerak F1→F5, lalu F7 ke Dashboard/Portal; feed telemetri bertambah; label "waktu dipercepat" | Sesuai; garis F7 kini menyala | Lulus |
| 10 | Demo (a) / KF-05 | Sumur melewati ambang | /simulasi → (a) SMR-07 → Jalankan | Alarm "Melewati ambang" + toast; pratinjau Telegram/email di /alarm | ALM-0004 SMR-07 1.320/1.200 m³, pratinjau Telegram dan email tampil | Lulus |
| 11 | KF-05 Alarm | Tandai diakui | /alarm?id=ALM-0004 → Tandai diakui | Status "Diakui" + pencatat dan waktu | Sesuai, badge lonceng berkurang | Lulus |
| 12 | Demo (b) / KF-05 | Node berhenti kirim | /simulasi → (b) ROB-03 → Jalankan, tunggu ±12 detik | Alarm "Sensor tidak aktif", status "Tidak aktif", portal: "Data tidak tersedia" | Toast "Sensor tidak aktif ROB-03", node tercatat "tidak mengirim", portal Bandarharjo "Data tidak tersedia" | Lulus |
| 13 | Demo (c) / KF-02 | Gagal kirim lalu store-and-forward | /simulasi → (c) SMR-02 → Jalankan | 3 paket "Disimpan di node" (silang merah di F2), lalu 3 paket "Dikirim ulang" + toast | Sesuai, tanpa alarm "Tidak aktif" | Lulus |
| 14 | Demo (d) / KF-06 | Laporan warga | /publik/lapor → pilih kawasan, isi deskripsi → Kirim | Kode laporan LP-yymmdd-nnn | LP-261201-003 | Lulus |
| 15 | KF-06 Validasi | Form laporan kosong | Klik Kirim laporan tanpa isian | Pesan wajib isi lokasi/deskripsi | Sesuai | Lulus |
| 16 | KF-06 Cek status | Cek kode | /publik/cek?kode=LP-261201-003 | Status "Belum diverifikasi" | Sesuai | Lulus |
| 17 | Demo (d) / KF-06 | Verifikasi petugas | Petugas /verifikasi?id=LP-261201-003 → Verifikasi | Toast + tombol "Lihat di peta" | Sesuai | Lulus |
| 18 | Demo (d) / KF-03 | Tampil di peta | Klik "Lihat di peta" → /peta?focus=LP-261201-003 | Lapisan laporan menyala, peta terpusat, panel laporan terbuka | Sesuai | Lulus |
| 19 | KF-06 (dua tab) | Portal dibuka di tab terpisah | Tab A /verifikasi, tab B /publik/lapor kirim laporan | Laporan muncul di tab A dan tidak hilang | LP-261201-004 muncul di tab A dan tetap tersimpan (setelah perbaikan B-07) | Lulus |
| 20 | KF-03 Peta | Lapisan dan panel area | /peta?focus=AS-IMP-01 | Panel area: tren subsidence + pasang surut berlabel "Data ilustrasi" | Sesuai | Lulus |
| 21 | KF-03 Peta mobile | Panel lapisan saat bottom sheet terbuka (375 px) | /peta?focus=ROB-01 di 375 px | Bottom sheet tampil, panel lapisan tidak menumpuk | Panel lapisan disembunyikan saat sheet terbuka; tertutup secara bawaan di ponsel (B-06) | Lulus |
| 22 | KF-04 Detail titik | Grafik dan peta lokasi | /titik/ROB-03, /titik/SMR-07 | Grafik 24 jam/7/30 hari, garis ambang, peta lokasi dengan peta dasar | Sesuai (peta dasar tampil setelah B-01) | Lulus |
| 23 | KF-01 Input manual | Validasi | /input-manual → Simpan tanpa volume | "Wajib diisi." | Sesuai | Lulus |
| 24 | KF-01 Input manual | SMR-11 melewati kuota | SMR-11, volume 520 m³ → Simpan | Riwayat bertambah, status "Melewati ambang", alarm 520/500 m³ | Sesuai; operator D melihat SMR-11 520/500 m³ (104%) | Lulus |
| 25 | KF-08 Ekspor CSV | Pengambilan air 7 hari | /ekspor → 7 hari → CSV → Unduh | Berkas .csv berisi kolom dan 12 sumur × 8 hari | `pantau-pesisir_pengambilan-air_20261124-20261201.csv`, 96 baris data + header | Lulus |
| 26 | KF-08 Ekspor PDF | Data sama format PDF | Pilih PDF → Unduh | Berkas PDF valid | `application/pdf`, header `%PDF-1.3`, 154 KB | Lulus |
| 27 | KF-08 Operator | Ekspor milik sendiri | Operator D /operator/ekspor → CSV | Hanya SMR-08, SMR-10, SMR-11 | Sesuai | Lulus |
| 28 | Operator | Ringkasan pemakaian vs kuota | Operator D /operator | 3 sumur, total pemakaian/kuota, grafik 30 hari | Sesuai | Lulus |
| 29 | Admin Ambang | Ubah ambang rob | /admin/ambang → ROB-01 = 30 → Simpan | Toast tersimpan, status dihitung ulang, alarm ROB-01 | Sesuai | Lulus |
| 30 | Admin Interval (F9) | Downlink interval | /admin/perangkat → SMR-01 15 menit → Kirim downlink | "Diantrekan" → "Terkirim" setelah uplink berikutnya, interval berubah | "Terkirim 20.57", interval 15 menit | Lulus |
| 31 | Admin Impor | GeoJSON area subsidence | /admin/impor → isi instansi, tanggal, berkas GeoJSON → Terapkan | Riwayat "Diterapkan", area tampil di peta | Sesuai | Lulus |
| 32 | Admin Impor | CSV pasang surut | Jenis "Pasang surut (CSV)" → berkas `waktu,level_cm` → Terapkan | Riwayat bertambah, grafik pasang surut di panel area memakai data impor | Sesuai | Lulus |
| 33 | Admin Pengguna | Tambah pengguna | /admin/pengguna → Tambah → isi → Simpan | Pengguna baru di tabel | Sesuai | Lulus |
| 34 | Admin Reset | Reset data demo | /admin/demo → Reset → konfirmasi | Data kembali ke awal | 6 laporan, 3 alarm awal, 8 pengguna, 0 impor, ambang/interval awal | Lulus |
| 35 | Portal publik | Status rob bergerak tanpa dashboard | Buka /publik langsung (tab baru) | Simulator berjalan, waktu "Diperbarui" maju, tanpa toast alarm | Bacaan baru masuk tiap siklus (setelah B-04) | Lulus |
| 36 | Responsif | 375 px tanpa scroll horizontal | Ukur `scrollWidth` di /login, /dashboard, /peta, /alarm, /simulasi, /verifikasi, /titik, /input-manual, /ekspor, /admin/*, /publik/* | `scrollWidth` = 375 | Semua 375 (verifikasi 466 sebelum B-05) | Lulus |
| 37 | Mini peta | Gulir roda mouse di peta ringkas | Gulir di atas peta dashboard/detail/verifikasi | Halaman tergulir, peta tidak zoom | Sesuai (B-02); /peta dan /publik/peta tetap bisa zoom dengan roda mouse | Lulus |
| 38 | UI Tabs | Scrollbar di tab | /alarm, /verifikasi | Tanpa scrollbar kecil | Sesuai (B-03) | Lulus |
| 39 | Konsol | Error di konsol | Telusuri semua halaman | Tanpa error | Tidak ada error | Lulus |
| 40 | Build | Lint + build | `npm run lint`, `npm run build` | Lolos | Lolos, 23 rute | Lulus |

Ringkasan: 40/40 lulus setelah perbaikan.

## 2. Bug yang ditemukan dan perbaikannya

| ID | Bug | Akar masalah | Perbaikan | Berkas |
|---|---|---|---|---|
| B-01 | Peta dasar OSM tidak tampil di mini peta `/verifikasi` (juga di peta lokasi `/titik/[id]` dan pratinjau impor) | Efek `focusId` memanggil `view.fit()` ulang setiap kali `points` berubah (tiap siklus simulator), sehingga ubin tidak pernah diminta. Terbukti: tanpa `fit` berulang, ubin dimuat | `fit` hanya sekali per `focusId` (ref di-reset saat peta dibuat ulang), padding disesuaikan ukuran peta | `src/components/map/MapView.tsx` |
| B-02 | Mini peta ikut zoom saat halaman digulir | Interaksi bawaan OpenLayers menyalakan mouse-wheel zoom | Prop baru `wheelZoom` (bawaan `false`); dinyalakan hanya di `/peta` dan `/publik/peta` | `MapView.tsx`, `app/(internal)/peta/page.tsx`, `app/publik/peta/page.tsx` |
| B-03 | Scrollbar kecil di `components/ui/Tabs` (`/alarm`, `/verifikasi`) | `overflow-x-auto` + tombol `-mb-px` memicu overflow vertikal 1 px | `overflow-y-hidden` + `scrollbar-width:none` (gulir horizontal tetap) | `src/components/ui/Tabs.tsx` |
| B-04 | Angka di portal publik diam bila dibuka sendirian | `SimulatorRunner` hanya dipasang di shell internal/operator | `SimulatorRunner` dipasang di `PublicShell` dengan `toasts={false}` (tidak ada toast alarm internal) | `src/components/sim/SimulatorRunner.tsx`, `src/components/shell/PublicShell.tsx` |
| B-05 | Garis F7 di `/simulasi` tidak pernah menyala | Engine tidak pernah mengirim hop F7 | Tambahan saja: hop `F7` ditambahkan di akhir paket uplink dan paket kirim ulang (data disajikan ke dashboard/portal) | `src/sim/engine.ts` |
| B-06 | Di ponsel, panel Lapisan `/peta` menutup sebagian besar peta | Panel selalu terbuka secara bawaan | Prop `defaultOpen` di `LayerPanel`; `/peta` membukanya hanya pada lebar ≥ 768 px. Saat bottom sheet terbuka, panel tetap disembunyikan (perilaku lama, sudah benar) | `src/components/map/LayerPanel.tsx`, `app/(internal)/peta/page.tsx` |
| B-07 | Laporan dari portal yang dibuka di tab lain hilang (tertimpa tab dashboard) | Tiap tab menyimpan seluruh state ke localStorage tanpa membaca perubahan tab lain | `StoreHydrator` mendengarkan event `storage` dan me-rehydrate `pp-demo`/`pp-session` | `src/store/hydration.tsx` |
| B-08 | `/verifikasi` melebar ke 466 px pada layar 375 px | Item grid tanpa `min-w-0`; teks `truncate` memaksa lebar kolom | `grid-cols-1` + `min-w-0` pada panel daftar | `app/(internal)/verifikasi/page.tsx` |

Teks UI dipindai untuk klaim terlarang spec §1 (subsidence diukur sistem, ambang legal, aktuator, CCTV/AI, status ≥80%): tidak ditemukan.

## 3. Sisa masalah dan risiko demo

1. Bila dua tab berjalan bersamaan (dashboard + portal), keduanya menjalankan simulator sehingga siklus berjalan ±2× lebih cepat. Data tetap konsisten. Untuk demo, sebaiknya pakai satu tab dan pindah lewat tautan "Portal publik".
2. Di ponsel, titik yang difokuskan lewat `/peta?focus=` berada di tengah peta dan bisa tertutup bottom sheet (60vh); tutup sheet untuk melihat titiknya. Demo desktop tidak terdampak.
3. Level rob mengikuti fungsi sintetis berbasis jam nyata, jadi nilainya hanya berubah sedikit per menit. Yang terlihat bergerak di portal adalah waktu pembaruan dan status.
4. "Waktu ukur" di feed memakai jam nyata, sehingga banyak paket tercatat pada menit yang sama (siklus dipercepat). Ini sesuai catatan frontend, tetapi perlu dijelaskan secara lisan saat demo.
5. Kartu "Status sensor" di dashboard ikut menghitung sumur manual (SMR-11, SMR-12) sebagai "aktif". Tidak diubah (kecil, perlu keputusan label).
6. Peta dasar bergantung pada server ubin OpenStreetMap (internet). Bila offline, muncul pesan "Peta dasar gagal dimuat" dan lapisan data tetap tampil.
7. Belum ada test otomatis (unit/Playwright) di repo. Semua uji di atas dilakukan manual lewat browser.

State akhir: data demo sudah di-reset, dev server dimatikan, tab browser ditutup.
