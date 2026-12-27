# Floria · Global Happiness Dashboard

Floria adalah dashboard interaktif berbahasa Indonesia untuk membandingkan skor kebahagiaan antarnegara dan antarwilayah. Pengguna dapat menelusuri perubahan skor selama 12 tahun, melihat cakupan data, dan mengunduh grafik untuk presentasi.

![Floria pada desktop 1440 piksel](screenshots/desktop.png)

## Menjalankan aplikasi

Jalankan perintah berikut dari folder yang berisi `index.html` dengan Python 3.

```sh
python -m http.server 8000
```

Buka [http://localhost:8000](http://localhost:8000). Di Windows, perintah `py -m http.server 8000` juga dapat digunakan. Server lokal diperlukan untuk membaca modul JavaScript dan JSON. Aplikasi tidak memerlukan proses build, kunci API, atau akses ke CDN.

## Data dan metode

Data bersumber dari **World Happiness Report 2026**, Wellbeing Research Centre, University of Oxford, berdasarkan Gallup World Poll. Floria menggunakan tabel pendukung Gambar 2.1.

- [Portal resmi dan data tiap edisi](https://www.worldhappiness.report/data-sharing/)
- [Berkas Excel asli, Gambar 2.1](https://files.worldhappiness.report/WHR26_Data_Figure_2.1.xlsx)
- [Metode pengukuran dan pertanyaan umum](https://www.worldhappiness.report/faq/)
- [Data hasil pengolahan](data/happiness.json) dan [pemetaan negara](tools/negara.csv)

Terdapat **1.804 observasi** selama 2014–2025, mencakup 165 negara dan teritori unik setelah penyeragaman nama. Jumlah negara dapat berubah antarperiode. Tahun menunjukkan akhir periode pengukuran tiga tahun. Sebagai contoh, skor 2025 merupakan rata-rata untuk 2023–2025 dan diterbitkan dalam edisi 2026.

| Variabel | Arti |
| --- | --- |
| `year` | Tahun akhir periode rata-rata tiga tahun |
| `country` | Nama negara atau teritori dalam bahasa Indonesia |
| `region` | Kelompok geografis yang digunakan Floria |
| `code` | Kode untuk mencocokkan nama dan aset bendera, termasuk kode lokal xc dan xs untuk dua teritori tanpa aset |
| `score` | Rata-rata penilaian hidup pada tangga Cantril, dari 0 (kehidupan terburuk) hingga 10 (terbaik) |
| `rank` | Urutan skor menurun dalam cakupan filter, dihitung saat aplikasi berjalan |

### Pengolahan dan validasi

1. Ambil baris 2014–2025 dari lembar pertama berkas resmi. Rentang ini berurutan, sedangkan tabel sumber tidak memuat 2013.
2. Cocokkan nama asli ke nama lokal dan kode. Swaziland dan Eswatini diperlakukan sebagai negara yang sama.
3. Kelompokkan negara ke Afrika, Amerika Selatan, Amerika Utara, Asia, Eropa, dan Oseania. Pemetaan menggunakan metadata [flag-icons](https://github.com/lipis/flag-icons/tree/v7.3.2), dengan Amerika Tengah dan Karibia termasuk Amerika Utara. Siprus Utara dikelompokkan ke Eropa dan Somaliland ke Afrika. Pembagian ini merupakan pilihan analisis Floria.
4. Periksa keunikan pasangan negara dan tahun, kelengkapan skor, serta rentang 0–10. Pertahankan hingga empat tempat desimal dan simpan sebagai JSON. Tidak ada imputasi skor.
5. Urutkan ulang berdasarkan skor karena kolom peringkat sumber memuat dua entri nomor 120 pada 2018 dengan skor berbeda. Skor yang sama mengikuti urutan asli. Pencarian hanya menyaring tabel dan mempertahankan peringkatnya.

Untuk mereproduksi JSON dari berkas Excel asli, gunakan Python 3 dari akar proyek.

```sh
python -m pip install openpyxl
python tools/preprocess.py WHR26_Data_Figure_2.1.xlsx
```

**Cara membaca hasil.** Rata-rata global dan wilayah adalah rata-rata aritmetika skor negara dengan bobot setara. Selisih tahunan menggunakan satuan poin, kecuali jumlah negara. Kartu negara membandingkan skor negara yang sama dengan tahun sebelumnya. Indikator perubahan disembunyikan jika pembanding tidak tersedia. Nilai tampilan dibulatkan, sedangkan perhitungan menggunakan data JSON sebelum pembulatan tampilan.

Tahun berurutan memiliki periode survei yang tumpang tindih. Perbedaan rata-rata juga dapat dipengaruhi perubahan cakupan negara. Hindari menyimpulkan sebab-akibat atau signifikansi statistik hanya dari urutan skor.

## Empat visualisasi

| Grafik | Cara membacanya |
| --- | --- |
| 10 Negara Paling Bahagia | Batang horizontal diurutkan dari skor tertinggi. Warna merah muda menandai peringkat pertama. Jika kurang dari sepuluh negara tersedia, semuanya ditampilkan. |
| Tren Skor Kebahagiaan Dunia | Garis menyajikan rata-rata tahunan dalam wilayah terpilih. Titik berlabel menunjukkan tahun aktif. Sumbu vertikal menyesuaikan rentang skor agar perubahan kecil terlihat. |
| Distribusi Negara Berdasarkan Wilayah | Diagram lingkaran menunjukkan persentase jumlah negara di tiap wilayah dari seluruh negara tahun tersebut. Klik irisan atau legenda untuk memilih wilayah. Klik ulang untuk menghapus pilihan. Persentase dibulatkan secara terpisah. |
| Perbandingan Skor Kebahagiaan Antarwilayah | Tinggi batang menunjukkan rata-rata skor. Sorotan menandai wilayah terpilih. Periksa jumlah negara pada keterangan interaktif sebelum membandingkan wilayah. |

Pada 2025, misalnya, Oseania memiliki rata-rata tertinggi di antara enam wilayah. Angka tersebut hanya mencakup Australia dan Selandia Baru. Diagram lingkaran membantu menjelaskan mengapa cakupan data perlu diperhatikan saat membaca grafik batang.

## Fitur

- Filter tahun dan wilayah, empat kartu ringkasan, serta insight yang dihitung ulang dari data.
- Tabel dengan pencarian nama, pengurutan lima kolom, sepuluh baris per halaman, dan tampilan hasil kosong.
- **Unduh Dataset** menyimpan semua tahun dalam JSON. **Ekspor CSV** menyimpan seluruh hasil filter dan pencarian sesuai urutan tabel, termasuk halaman lain.
- Tombol unduh pada setiap grafik menghasilkan PNG dengan judul, cakupan, dan sumber.
- Menu samping dapat diciutkan. Di layar kecil, menu dapat dibuka dengan tombol navigasi dan tabel dapat digeser ke samping.

## Teknologi dan struktur

HTML5, CSS3, JavaScript murni dengan modul ES, [Chart.js 4.4.9](https://www.chartjs.org/), [Lucide 0.468.0](https://lucide.dev/), serta [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) dari Google Fonts. Pustaka, font, dan bendera disimpan lokal beserta berkas lisensinya. Logo dan ilustrasi karakter dibuat dalam SVG untuk Floria.

```text
floria-dashboard/
├── index.html
├── css/style.css
├── js/
│   ├── app.js            # Interaksi, navigasi, ringkasan, tabel
│   ├── charts.js         # Grafik, label, legenda, ekspor PNG
│   └── data.js           # Filter, agregasi, pengurutan, ekspor CSV
├── data/happiness.json
├── assets/
│   ├── fonts/
│   ├── icons/
│   └── illustrations/
├── vendor/               # Chart.js dan ikon Lucide yang digunakan
├── tools/
│   ├── negara.csv
│   └── preprocess.py
├── tests/dashboard.py
├── screenshots/
│   ├── desktop.png
│   └── mobile.png
├── .gitignore
├── .vercelignore
├── vercel.json
└── README.md
```

## Pengujian

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/dashboard.py
```

Pengujian menjalankan server lokal sementara. Variabel lingkungan `CHROMIUM_PATH` dapat menunjuk ke Chromium yang sudah terpasang. Gunakan `CAPTURE=1` untuk menyimpan ulang tangkapan layar dan `FLORIA_URL` untuk menguji situs yang sudah terbit.

| Pemeriksaan lokal | Hasil |
| --- | --- |
| Lebar 1920, 1440, 1366, 768, 430, 390, dan 360 piksel | Lulus, tanpa luapan horizontal halaman |
| 12 tahun × 7 pilihan wilayah pada 1440 dan 360 piksel | Seluruh 168 skenario cocok dengan perhitungan pembanding dari JSON |
| Navigasi, pencarian, pengurutan, paginasi, legenda, tooltip, JSON, CSV, dan empat PNG pada 1440 dan 390 piksel | Lulus |
| Konsol, kesalahan JavaScript, dan respons HTTP lokal | Tidak ditemukan galat |

## Publikasi melalui GitHub dan Vercel

Proyek siap diimpor dari cabang `main` di GitHub. Gunakan direktori akar sebagai sumber proyek statis, tanpa perintah build. Berkas `.vercelignore` mengecualikan alat pengolahan, pengujian, dan tangkapan layar dari situs.

## Tampilan ponsel

<img alt="Tampilan Floria pada lebar 390 piksel" src="screenshots/mobile.png" width="390">
