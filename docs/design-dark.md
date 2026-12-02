# Revisi Visual — Tema Gelap (mengalahkan design.md §4–5 bila berbeda)

Referensi gaya: Dribbble "Web Performance & Uptime Monitoring Dashboard" (CloudGuard). Referensinya bertema terang;
yang diambil adalah **bahasa visualnya**, diterjemahkan ke tema gelap. Jangan menyalin nama, logo, atau isi referensi.
Isi, fitur, rute, dan alur TIDAK berubah. Font tetap Poppins (judul) + Plus Jakarta Sans (teks/angka, tabular-nums).

## 1. Ciri yang diambil dari referensi
- **Sidebar** sewarna permukaan (bukan blok navy), grup menu berlabel kecil huruf kapital ("MENU UTAMA", "OPERASIONAL", "PENGATURAN"), item aktif = latar sedikit lebih terang + teks terang, badge angka kecil di kanan item (jumlah alarm aktif, laporan baru).
- **Topbar**: kolom cari dengan hint `⌘K`/`Ctrl K` (boleh hanya visual), kanan: ikon + chip peran pengguna.
- **Header halaman**: judul + satu baris deskripsi abu-abu, aksi di kanan (tombol sekunder bergaris + satu tombol primer).
- **Kartu metrik**: ikon dalam kotak kecil berwarna (20–24 px, radius 6) di kiri judul, menu titik tiga di kanan, angka besar, baris bawah: delta berwarna dengan ikon panah kecil (mis. "▲ +3 dari kemarin") di kiri dan keterangan abu-abu di kanan.
- **Grafik batang bertumpuk** dengan segmen berujung bulat dan sela kecil antar segmen (seperti referensi), legenda berupa kotak kecil warna di header kartu, pemilih periode di kanan.
- **Tabel padat**: header abu-abu kecil, baris 44–48 px, kolom "tren" berupa **mini bar tick** (≈20–30 garis vertikal tipis; warna mengikuti status tiap sampel) + nilai di kanannya, kolom status = **pil dengan titik**.
- Kartu hanya berbatas 1 px + radius 12; tanpa shadow tebal.

## 2. Token warna gelap
| Token | Nilai | Pakai |
|---|---|---|
| `--bg` | `#0A0E13` | latar aplikasi |
| `--surface` | `#10151C` | sidebar, kartu |
| `--surface-2` | `#161C25` | hover, item aktif, input, header tabel |
| `--border` | `#212935` | garis kartu/tabel |
| `--border-strong` | `#2E3846` | input fokus non-aksen, pemisah |
| `--text` | `#E7ECF2` | teks utama |
| `--text-muted` | `#93A0B0` | deskripsi, label (≥4,5:1 di surface) |
| `--text-faint` | `#6B7787` | hanya teks non-esensial ≥14 px |
| `--primary` | `#2FB3A6` (teal) | tombol primer (teks `#06201D`), fokus, seri utama |
| `--primary-hover` | `#3CC7B9` | |
| `--info` | `#5B9CF0` | seri kedua, tautan sekunder |
| `--ok` | `#34C38F` | status Normal |
| `--danger` | `#F0616D` | status Melewati ambang |
| `--offline` | `#7D8794` | status Tidak aktif |
| `--warn` | `#E9A23B` | hanya aksen non-status (mis. data manual, kirim ulang); jangan untuk status |
Latar lembut status (pil/badge): warna status dengan alpha 12–16% di atas surface; teks pil = warna status yang dicerahkan agar ≥4,5:1.
Navy `#1F3A5F` tidak dipakai sebagai latar besar; boleh untuk aksen kecil (ikon logo).

## 3. Peta & grafik
- Peta dasar gelap: gunakan CARTO Dark Matter (`https://{a-d}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`) dengan atribusi "© OpenStreetMap contributors © CARTO". Bila gagal dimuat, fallback ke OSM dengan filter CSS gelap.
- Marker: bentuk tetap sesuai design.md (sumur bulat, sensor rob belah ketupat, laporan segitiga, tidak aktif berongga), warna = token status, garis tepi gelap `#0A0E13` 2 px agar kontras.
- Polygon: area rob `--info` isi 18%, garis solid; area rawan subsidence `--warn` garis putus + arsiran tipis 14%. Chip "Data ilustrasi" tetap.
- Recharts: grid `--border` putus-putus tipis, sumbu `--text-faint` 11 px, tooltip = surface-2 + border, garis ambang `--danger` putus-putus, batang berujung bulat (radius 4–6).

## 4. Larangan (tetap + tambahan untuk tema gelap)
Tanpa glow neon, tanpa gradien warna-warni, tanpa glassmorphism/blur, tanpa hitam pekat `#000` dan putih murni `#FFF` untuk teks panjang, tanpa shadow hitam besar. Kontras teks minimal 4,5:1.
