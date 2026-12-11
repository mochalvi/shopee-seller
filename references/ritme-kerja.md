# Ritme Kerja: Pengingat & Analisa Berkala

as_of: 2026-12-11 (perintah `laporan.js`) / 2026-12-10 · Jadwal Star/kesehatan dari edu 7001 & SC; jadwal kampanye dari `kampanye-subsidi.md`. Tanda **[cek]** = belum terverifikasi.
Aturan umum:
- **Data Business Insights / Data Toko siap setelah ±09:00 WIB** untuk hari sebelumnya. Run sebelum itu → tandai "data belum siap", pakai data terakhir, jangan simpulkan tren.
- Setiap laporan diawali header: **Toko: <nama> (#shop_id) · data per <tanggal jam WIB>** (nama dari `profil.json`, "data per" = snapshot terbaru). Identitas toko dicek lewat shop_id dulu.
- **Satu jam acuan per laporan**: semua hitungan dalam satu laporan (umur data, sisa jam tenggat, agenda, hari stok kosong) memakai satu waktu yang sama, yaitu `--sekarang <ISO>` (default: jam saat laporan dibuat). Jangan mencampur jam dari dua run; laporan ulang = jam acuan baru.
- **Saran ikut/tidak ikut sesi kampanye/promo wajib beralasan angka**: kutip hasil `kampanye.js guard` atau `harga.js`/`promo-cek.js` (bersih/pcs vs target, verdict IKUT/TANYA/TOLAK, alasan TOLAK). Tanpa hasil guard → tulis "belum dicek guard", bukan saran.
- **Konsekuensi kebijakan diberi sumber**: klaim seperti "naik harga merusak patokan harga terendah 30 hari", "NFR ≥10% = poin", "Star dicabut" disertai nomor edu / rujukan reference, atau ditandai **[cek]** bila belum terverifikasi.
- Data berumur >24 jam diberi label "basi".
- Pengingat **tidak pernah memicu aksi tulis**; ia hanya menyiapkan draf & angka untuk diputuskan user.
- Setiap laporan ditutup dengan aksi prioritas dari `next-actions.js` (harian 3–5, mingguan ≤10, bulanan ≤15), masing-masing berlabel biaya **GRATIS / SUBSIDI / KOMISI / BERBAYAR** (pemetaan dari label rinci: [klasifikasi-fitur.md](klasifikasi-fitur.md) §0), nilai konkret, menu SC, skrip pendukung, dan "butuh izin user" atau "tanpa izin (baca/cek)".
- Notifikasi mendesak hanya untuk level MERAH.

---

## 0. Menjalankan ritme dengan `laporan.js`

Semua laporan dibuat oleh `node <skill>/scripts/laporan.js <mode> --shop <shop_id> --port <p>` dan ditulis ke `shopee-data/<shop_id>/laporan/`. Kolektor dijalankan berurutan sebagai proses terpisah (tab sendiri, guard shop_id, jeda ≥ 3 dtk); captcha/login/429/toko salah (exit 3/4/5) menghentikan semua langkah browser sisanya. `--offline` = hanya snapshot tersimpan; `--tanpa-tulis` = cetak saja, tidak menulis laporan maupun langkah offline yang menulis (`ledger`) — pakai untuk uji/eval; `--sekarang <ISO>` = jam acuan tunggal; `--hanya a,b` / `--lewati a,b` memilih langkah; `--maks-request 150` = batas total (termasuk 2 request tab+guard per kolektor).

| Mode | Kapan | Kolektor yang dijalankan (id langkah) | Berkas |
|---|---|---|---|
| `harian` | tiap pagi ±09:30 WIB (setelah data BI siap) | `alarm` (insight) · `tenggat-kirim` (operasional) · `kesehatan` + `chat` (kesehatan) · `kampanye` (tenggat ≤14 hari) · `iklan` (hanya bila ada kampanye iklan berjalan/terjadwal atau saldo) · `ledger` (offline) → 3–5 aksi + agenda 3 hari | `harian-YYYY-MM-DD.md` |
| `mingguan` | Senin 10:00 | harian + `snapshots` (analisa-toko, menjaga Aturan 0) · `kpi` 7 hari · `diagnosis` · `promo-audit` · `rating` · `kata-kunci` · `pesaing` (bila `profil.json` punya `kata_kunci`) · `program` · `affiliate` · `retur` · `iklan-mingguan` (offline) → ≤10 aksi + agenda 7 hari + lampiran keluaran tiap skrip | `mingguan-YYYY-Www.md` |
| `bulanan` | tgl 1 | mingguan + `rekon` (penghasilan nyata vs rumus) · `tarif-sync` (Edu Hub) · `kampanye-pola` (riwayat sesi → ROI/pola) · `affiliate-konversi` · `konten` · `ledger-lihat` → ≤15 aksi | `bulanan-YYYY-MM.md` |
| `agenda` | kapan saja (offline) | tidak ada; gabungan ritme §1 + tenggat kampanye per hari + evaluasi/banding Star + reset musim poin + bonus saldo/misi iklan + free trial program. Disaring per toko: banding Star hanya Star/Star+ (bukan Non-Star/Mall); VIP hanya bila `program.promo_xtra`; Garansi 100% Ori hanya bila rating >4,5; tahap calon/nol/awal memakai ritme §1.6 (tanpa jadwal kampanye/Star/VIP). Nilai tidak diketahui → butir tetap tampil | `agenda-YYYY-MM-DD.md` |

Tanpa browser: `next-actions.js --shop <id>` memberi daftar aksi yang sama dari snapshot terakhir. Area tanpa snapshot disebut "data belum dikumpulkan" beserta perintahnya. Snapshot berumur > 1 hari menurunkan keyakinan aksi (×0,7 s.d. 7 hari, ×0,4 setelahnya) dan ditandai "data N hari".

Pemilihan aksi (`next-actions.js`, aturan dari PLAN §5.6): **MERAH dulu** lintas tingkat, lalu KESEHATAN > STOK > MARGIN > GRATIS > SUBSIDI > PER-HASIL > BERBAYAR; di dalam tingkat skor = dampak (MERAH 5 · KUNING 3 · INFO 1) × keyakinan ÷ (biaya + usaha) × bobot tenggat (≤24 jam ×3 · ≤72 jam ×2 · ≤7 hari ×1,5). Aturan kunci: poin ≥3 → bekukan saran kampanye; stok 0 live → arsip/isi stok; sesi kampanye ≤72 jam → `kampanye.js guard` dulu (sesi Pasti Diskon/voucher puncak = default TOLAK); kampanye ≤30 hari → larang naik harga SKU; iklan berjalan + saldo 0 → saran top up hanya lewat `iklan.js preflight`; kategori susu formula → tanpa promo/iklan; temuan sepola (mis. 8 produk stok 0) digabung jadi satu aksi.
Penggabungan & prioritas tambahan:
- Satu aksi per **topik metrik** (mis. semua aksi chat: persentase, backlog, AI/FAQ) dan per **item_id** (variasi harga di bawah target, stok 0/variasi stok 0 satu produk). Aksi chat memuat dua angka: backlog belum dibalas + chat baru berturut yang diperlukan (`kesehatan.js pulih --target …`). Aksi **banding Star** tidak ikut topik chat (aksi sendiri, menu Pusat Banding). Laporan `analisa-toko.js` membaca data `kesehatan.js chat`/`operasional.js retur`/`kampanye.js kolektor` terbaru (≤7 hari) bila ada, untuk dua angka chat, aturan sampel kecil (<20 chat → KUNING), alasan retur dan kolom Eligible.
- **Tahap nol**: dua aksi toko baru disematkan di #1–2; **calon** (`profil.tahap: "calon"`, belum ada snapshot): satu aksi konsultasi `toko-baru.md` §2 disematkan di #1.
- **Stok 0** = tidak bisa dipesan (kehilangan penjualan), bobot di atas MERAH biasa; bila NFR/poin aktif ditambah risiko "±N pembatalan lagi → NFR ≥10% = 1 poin" (bila NFR sudah ≥10%: "NFR sudah ≥10% → poin pada evaluasi Senin"). 2 poin hanya bila ≥30 pesanan **tidak terselesaikan** (tafsiran kesehatan-akun.md §3.3, [cek]). KPI penjualan MERAH + SKU stok 0 dengan ≥20% omzet 30 hari → satu aksi "Penjualan turun X%: Y% omzet dari SKU stok 0", omzet hilang = penjualan 30 hari ÷ 30 × hari kosong (dari snapshot sebelumnya).
- **Naik harga vs kampanye ≤30 hari** → "Tanya dulu: ikut kampanye?" hanya untuk SKU yang **bentrok**: ada di Nominasi Pintar aktif, atau eligible untuk minimal satu sesi (stok ≥ stok min. sesi; tidak diketahui = dianggap eligible). Verdict TAHAN → KUNING; verdict **TOLAK tetap MERAH** (dengan catatan tanya). SKU yang tidak bentrok tidak diubah.
- **Pesanan TERLAMBAT** (dihitung LSR) = MERAH, di atas aksi harga. Tenggat aksi kirim = batas kirim (ship_by_date) paling awal; Instant = waktu pesanan + 1 jam (bila waktu pesanan terbaca).
- Metrik 42 (Tingkat Pembatalan) gagal → aksi stok kosong/telat atur kirim (`operasional.js tenggat-kirim`); metrik 43 (Tingkat Pengembalian) → alasan retur teratas (`operasional.js retur`; alasan kosong dilewati).

Penjadwalan otomatis (opsional, keputusan user): Task Scheduler/cron yang menjalankan `laporan.js harian` pada jam di atas; skill tidak memasangnya sendiri.

## 1. Kadens

### 1.1 Harian
| Waktu (WIB) | Isi |
|---|---|
| **09:30** | `laporan.js harian` — brief harian (§2.1): identitas, kesehatan, pesanan & batas kirim, stok kritis, deadline ≤72 jam, iklan, harga lantai otomatis, 3 aksi. Catat harga semua SKU ke ledger harga |
| 11:30 | Pesanan yang harus dikirim sebelum cut-off kurir siang (umumnya 12.00 untuk Reguler/Hemat; Same Day lebih awal/lain [cek di pengaturan jasa kirim]) |
| 13:00 & 18:00–19:00 | Chat belum dibalas (metrik dihitung per 12 jam, termasuk akhir pekan), batas pickup sore, Instant sebelum tutup |
| Tiap ±4 jam (opsional) | Pengingat rotasi Naikkan Produk |

### 1.2 Mingguan
| Hari | Isi |
|---|---|
| **Senin** 10:00 | `laporan.js mingguan` (§2.2). Hasil evaluasi Kesehatan Toko / Star (dievaluasi Senin). Tier Chat Broadcast dievaluasi Senin 00.00 → cek slot kirim. Scan pesaing & kata kunci. Pantau perubahan tarif/artikel edu |
| Senin 22:00 | Status Star dicabut bila banding ditolak [cek] |
| **Selasa** | 12:00 batas daftar ulang Star (bila dicabut) [cek]. **23:59 nominasi Serbu Rabu tutup** |
| Rabu | Serbu Rabu & 5 sesi Flash Sale berjalan → pantau trafik; notifikasi kesehatan 7 hari |
| **Kamis** | 00:00 nominasi Serbu Rabu berikutnya dibuka. **23:59 batas nominasi Garansi 100% Ori** (efektif ≤ Rabu 2 minggu berikutnya, edu 6840) |
| **Jumat** | Undangan Star. **Banding Star/penalti sebelum 14:00** [cek] |
| Sabtu | Masa kemas Sabtu dihitung untuk Star (sejak 1-3-2026) [cek]; jam pickup Sabtu biasanya lebih pendek |
| Minggu | 23:59 batas hapus/perbaiki produk terlarang untuk Star (bekas tanpa keterangan, klaim "ORI/100% asli" di judul) [cek] |

### 1.3 Bulanan
| Tanggal | Isi |
|---|---|
| Tgl 1 | `laporan.js bulanan` (§2.3); cek perubahan tarif (Daftar Biaya, Pengelolaan Program Saya, edu 3489/15965/27684) termasuk **jadwal beda Mall vs Non-Mall**; bila berubah → tinjau harga semua SKU; perbarui kalender kampanye dari SC (`kampanye-subsidi.md` §7) |
| Tgl 10–13 | Nominasi VIP Day 15 & double date bulan berikutnya |
| Tgl 15 | VIP Day |
| Tgl 17 | Voucher lokal / Hari Belanja Lokal (bila eligible) |
| Tgl 20–23 | Nominasi VIP Payday 25; daftar Co-Fund sesi 25 (H-2) |
| Tgl 25 – 1 | Periode gajian: broadcast (bila slot tersedia), voucher, cek kampanye double date bulan depan sudah mulai |
| Tgl 26 | Batas berhenti layanan berlangganan auto-renew bulanan (mis. SMS Live) |

### 1.4 Per kampanye
Checklist H-30, H-14, H-7, H-3, H-1, H, H+1, H+7 ada di `strategi.md` §4. Laporan kampanye (§2.4) dibuat H+1 dan difinalkan H+7.

### 1.5 Kuartalan & per program
| Pemicu | Isi |
|---|---|
| ≥28 hari sebelum Senin terakhir Mar/Jun/Sep/Des | Poin penalti akan direset, tetapi sanksi baru tetap berjalan 28 hari → hindari poin baru [cek tanggal] |
| Akhir kuartal | Laporan kuartalan (§2.5) |
| Pengumuman perubahan tarif (admin/GOX/Promo XTRA/biaya proses) | Catat tanggal efektif **per segmen** (Non-Mall vs Mall, Star/Star+, kategori, ukuran khusus); perbarui `data/tarif.json`; H-3 sebelum efektif: hitung ulang harga minimum semua SKU (`harga.js --profil`) dan siapkan usulan harga baru untuk disetujui user; H+3 & H+7: scan pesaing, cek trafik per SKU (`strategi.md` §2.1) |
| H-2 akhir batch trial / kontrak | Putuskan lanjut/berhenti (Free Trial Promo XTRA auto-lanjut; langganan auto-renew) |
| 7 hari setelah iklan baru dibuat | Akhir fase belajar → evaluasi pertama; setelah itu maks 1 perubahan/hari ≤20% |
| 7 hari setelah saran "Optimasi Produk" muncul | Diterapkan otomatis bila tidak ditolak → tinjau |

### 1.6 Ritme toko baru (tahap calon/nol/awal, [toko-baru.md](toko-baru.md) §1)
Dipakai untuk tahap **calon/nol/awal** (agenda `laporan.js` memakai daftar yang sama). Tahap **tumbuh** (10–100 pesanan, sudah ada baseline) memakai ritme normal §1.1–1.5 dengan playbook `toko-baru.md` §4, sampai syarat pindah di `toko-baru.md` §7 terpenuhi; baris "Pesanan ke-10" dst. di tabel ini adalah peralihannya. Tanpa baseline: laporan memakai **ambang tahap** (pesanan ke-1/10/100, ulasan asli, kesehatan), bukan tren; "volume Star belum terpenuhi" dan "hari tanpa pesanan" tidak dijadikan alarm **hanya bila `tahapToko(...).tekan_alarm` true** (nol/awal). Toko lama yang sepi (tahap `sepi`) **tidak** memakai ritme ini: tetap ritme normal §1.1–1.5 dengan alarm penuh + diagnosa penurunan `strategi.md` §2.
| Kapan | Isi |
|---|---|
| Calon penjual | Tanpa jadwal & tanpa browser: konsultasi `toko-baru.md` §2 (kategori, `harga.js`, program). Mulai ritme di bawah setelah toko login |
| Harian (begitu ada produk tayang) | `operasional.js tenggat-kirim` (setiap ada pesanan: kirim hari itu juga) · `kesehatan.js chat` (≤12 jam) · 1–3 aksi dari `toko-baru.md` §3: listing, Naikkan Produk 5 SKU/4 jam, bagikan ke kanal sendiri |
| Tiap pesanan selesai | Balas ulasan; ajak menilai tanpa meminta nilai tertentu (`toko-baru.md` §3.3) |
| Mingguan (Senin) | `analisa-toko.js` (Aturan 0) → tentukan ulang tahap (`tahapToko`) · audit listing (`seo-listing.md` §9) · voucher Pembeli Baru/Ikuti Toko masih wajar (`promo-cek.js`) · stok riil |
| Pesanan ke-10 | Mulai baseline: `insight.js kpi --periode past30days`; masuk playbook `toko-baru.md` §4 |
| Setelah syarat §5 toko-baru terpenuhi | `iklan.js bep` → modal uji + tanggal akhir → `iklan.js preflight` → evaluasi setelah fase belajar (7 hari) |
| Syarat pindah terpenuhi | `laporan.js mingguan` untuk baseline, lalu ritme §1.1–1.5 |

---

## 2. Spesifikasi laporan

### 2.1 Brief harian
Metrik: UV, PV, pesanan, GMV, konversi, AOV vs rata-rata 7 hari; chat dibalas; poin; status badge; stok SKU inti (hari jual tersisa = stok ÷ rata-rata jual harian 30 hari); pesanan & batas kirim; retur/komplain menunggu; ulasan ≤3★ baru; deadline ≤72 jam; saldo & biaya iklan; harga lantai otomatis vs harga minimum.

| Metrik | HIJAU | KUNING | MERAH |
|---|---|---|---|
| Chat dibalas | ≥80% | 70–<80% | <70% |
| Poin penalti | 0 | 1 | ≥2 (≥3 = bekukan saran kampanye) |
| Pesanan lewat batas kirim | 0 | – | ≥1 |
| Stok SKU inti | ≥14 hari jual | 7–<14 | <7 atau 0 tapi masih tayang |
| GMV hari ini vs rata-rata 7 hari | ≥75% | 50–<75% | <50% |
| KPI utama (UV/pesanan) vs 7 hari | turun ≤25% | turun 25–50% | turun >50% |
| Deadline subsidi/nominasi | >72 jam | ≤72 jam | ≤24 jam |
| Harga lantai otomatis (Nominasi Pintar/GHT/VIP) | bersih ≥ target | target belum diisi | bersih < target |
| Ulasan ≤3★ belum dibalas | 0 | ≥1 (<24 jam) | ≥1 (>24 jam) |
| Saldo iklan (bila iklan direncanakan) | cukup ≥3 hari | <3 hari | habis saat kampanye berjalan / kampanye lama akan hidup saat top up tanpa preflight |

Output: `harian-YYYY-MM-DD.md` → status pengumpulan + ringkasan + **3–5 aksi** + agenda 3 hari. Baris tabel di atas yang belum dinilai otomatis (GMV vs rata-rata 7 hari, ulasan ≤3★ > 24 jam) dibaca dari ringkasan KPI/penilaian [cek].

### 2.2 Laporan mingguan (Senin)
Metrik: delta WoW per KPI; funnel UV → klik → keranjang → pesanan; kontribusi per SKU; sumber trafik; pengunjung baru vs lama; pengikut baru; produk turun ≥25%; kinerja alat promo (penjualan, pesanan, pemakaian voucher); iklan (ROAS vs BEP, ACOS, take rate vs 4%, Proteksi ROAS); rating & tingkat ulasan; kata kunci & posisi vs pesaing; broadcast (OR, CTR, block rate); alasan batal/retur; rencana Serbu Rabu & subsidi minggu depan.

| Metrik | HIJAU | KUNING | MERAH |
|---|---|---|---|
| Pengunjung WoW | naik / turun ≤10% | turun 10–25% | turun >25% |
| Konversi SKU dengan UV >100 | ≥1% | 0,5–<1% | <0,5% |
| ROAS per kampanye iklan | ≥ ROAS_BEP × 1,2 | BEP – <BEP × 1,2 | < ROAS_BEP |
| Take rate iklan (bila mengejar diskon GOX) | ≥4% & ROAS ≥ BEP | <4% | ≥4% tapi ROAS < BEP |
| Broadcast OR / CTR | ≥30% | 15–<30% | <15% |
| Broadcast block rate | <1% | 1–<2% | ≥2% (default aman; edu menyebut 4%) |
| Rating toko | ≥4,6 | 4,5–<4,6 | <4,5 |
| Keterlambatan kirim | <2% | 2–<10% | ≥10% |
| Pesanan tidak terselesaikan | <2% | 2–<5% | ≥5% |

Output: `mingguan-YYYY-Www.md` + rencana minggu depan + aksi prioritas (≤10).

### 2.3 Laporan bulanan (tgl 1)
Metrik: GMV/pesanan/AOV MoM & tren 4–5 minggu; **margin riil vs rumus** (sampel ±10 pesanan dari laporan penghasilan; halaman Penghasilan butuh verifikasi password → dibuka user); ROI per alat promo & kampanye; biaya per kanal (diskon, voucher, iklan, komisi, XTRA); mix per SKU/kategori; cohort pembeli berulang; matriks tarif program aktif; evaluasi keputusan bulan lalu (berhasil/tidak); kesegaran pengetahuan (fakta lewat ambang kedaluwarsa).

| Metrik | HIJAU | KUNING | MERAH |
|---|---|---|---|
| Selisih margin riil vs rumus | ≤0,5 poin | 0,5–1 poin | >1 poin → **drift tarif**, bekukan saran harga sampai direkonsiliasi |
| Tarif program | tidak berubah | pengumuman perubahan akan datang | sudah berubah, harga belum dihitung ulang |
| Anggaran promosi / GMV | 5–10% | <5% atau 10–15% | >15% atau ROI negatif |
| Pembeli berulang / total pembeli | naik MoM | datar | turun MoM |
| GMV MoM | naik | turun ≤15% | turun >15% (di luar efek musim) |

Output: `bulanan-YYYY-MM.md` + target bulan depan + aksi prioritas (≤15). ROI per promo/kampanye: `kampanye.js pola`, `insight.js promo-audit` (metrik 7 hari per alat), `price-ledger.js dampak`.

### 2.4 Laporan kampanye (H+1, final H+7)
Metrik: GMV/pesanan per jam saat puncak; sesi yang diikuti & statusnya; biaya diskon penjual vs subsidi Shopee; fee tambahan; uplift vs rata-rata 14 hari sebelum; stok habis/sisa; pembatalan & keterlambatan selama kampanye; dampak ke patokan harga 7/14/30 hari.

| Metrik | HIJAU | KUNING | MERAH |
|---|---|---|---|
| ROI kampanye | >0 | ±0 | <0 (2 kampanye berturut → kurangi kedalaman diskon, geser ke Co-Fund/VIP) |
| Pembatalan penjual | 0 | – | ≥1 |
| Keterlambatan selama kampanye | <2% | 2–<10% | ≥10% |
| Stok | habis ≤ akhir kampanye tanpa batal | sisa >50% | habis sebelum puncak / batal karena stok |

Rumus: `ROI = (GMV_tambahan × margin_kontribusi − biaya_diskon_penjual − biaya_layanan_tambahan) / biaya`.

### 2.5 Laporan kuartalan
Ringkasan 3 laporan bulanan; posisi vs target 90 hari (`strategi.md` §3.4); status badge (Star/Star+) & poin menjelang reset; program yang dipertahankan/dihentikan; kategori/SKU yang dipangkas atau ditambah; rencana kampanye kuartal berikutnya (dari pola kalender).

---

## 3. Rumus kunci (dipakai di semua laporan)
```
bersih/pcs     = (harga × qty × pembagi − 1.250) / qty            (voucher penjual dikurangkan dari harga dulu)
pembagi        = 1 − (admin% + GOX% + PromoXTRA% [+ komisi AMS × 1,11] [+ Live/Video XTRA%])
GOX%           = tarif grup (ukuran biasa/khusus), −0,5 s.d. −2 poin bila take rate iklan ≥4%
ROAS_BEP       = harga / (harga × pembagi − 1.250/qty − HPP)
hari_jual_stok = stok ÷ rata-rata jual harian 30 hari
konversi       = pesanan ÷ pengunjung;  AOV = GMV ÷ pesanan
```
