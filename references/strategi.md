# Kerangka Strategi & Konsultasi Pertumbuhan Toko Shopee

as_of: 2026-12-10 · Disusun dari edu Seller Centre (dirujuk per poin) + pola hasil eksplorasi toko nyata (sudah digeneralisasi).
File terkait: `alat-promo.md` (aturan alat & stacking), `kampanye-subsidi.md` (program & kalender), `iklan-affiliate-konten.md` (ROAS_BEP, AMS), `ritme-kerja.md` (laporan & ambang), `kategori.md` (per kategori).

---

## 1. Urutan kerja & urutan tuas

**Urutan kerja:** lindungi akun → perbaiki margin & katalog → nyalakan alat gratis → ambil subsidi → bayar per hasil → baru bayar di muka.

| Urutan | Kelas tuas | Contoh | Syarat sebelum naik ke tingkat berikutnya |
|---|---|---|---|
| 0 | **Lindungi akun** | Kirim tepat waktu, nol pembatalan, chat ≥80%, poin penalti 0, hapus produk terlarang | Tidak ada MERAH kesehatan |
| 1 | **Gratis (G0)** | Judul/foto/atribut, video, Chat Broadcast, Voucher Ikuti Toko kecil, Harga Grosir, min. beli, Dekorasi Toko, balas ulasan, Garansi 100% Ori, GHT | Listing inti lengkap; harga minimum tiap SKU diketahui (HPP + target) |
| 2 | **Diskon penjual terukur (G1)** | Paket Diskon bertingkat, Kombo Hemat, voucher dengan min. belanja ≥ AOV | Kasus terburuk bertumpuk ≥ target |
| 3 | **Subsidi (S/PG)** | Co-Fund voucher, VIP, voucher lokal, Free Trial XTRA, insentif UMK 50% admin, Produk Favorit | Porsi penjual muat margin; deadline dicatat |
| 4 | **Komisi per hasil (K)** | AMS Komisi XTRA 2–4% pada SKU/paket bermargin | Komisi ≤ komisi_maks; ingat hapus baru efektif 7 hari |
| 5 | **Berbayar di muka (P/B)** | Iklan Produk/Toko/Live, Live/Video XTRA, Promo XTRA+, Iklan Eksternal | ROAS_BEP per SKU dihitung; preflight kampanye lama sebelum top up |

Prinsip penjaga (berlaku untuk setiap saran):
1. Bersih dihitung dari **kasus terburuk** semua promo yang bisa bertumpuk.
2. Bersih < target → **TOLAK**. HPP/target kosong → "tidak bisa diputuskan, minta HPP & target".
3. Harga lantai otomatis (Nominasi Pintar, GHT must-win, dasar VIP terendah 30 hari) dicek tiap hari.
4. Angka uplift dari Shopee ("+2,5×", "+56%", "+20%") selalu diberi label **(klaim Shopee)**, bukan proyeksi.
5. Aksi tulis (buat promo, nominasi, kirim broadcast, top up) selalu atas persetujuan user per aksi, dengan shop_id disebut.
6. Anggaran promosi wajar **5–10% penjualan kotor** (edu 17716); ukur ROI tiap kampanye.

### 1.1 Qty & paket lebih kuat daripada diskon %
Biaya proses Rp1.250/pesanan tetap → untuk SKU murah, membagi Rp1.250 ke banyak pcs lebih hemat daripada memotong harga.
Contoh generik: mi instan Rp3.500/pcs, pembagi 0,77.

| Skenario | Bersih/pcs |
|---|---|
| Eceran qty 1, harga normal | 3.500 × 0,77 − 1.250 = **1.445** |
| Eceran qty 1, diskon 5% | **1.310** |
| Min. beli 5, harga normal | (17.500 × 0,77 − 1.250) / 5 = **2.445** |
| Paket 10 pcs diskon 3% | (33.950 × 0,77 − 1.250) / 10 = **2.489** |

Aturan: harga satuan < Rp20.000 → wajib min. beli ≥2, Harga Grosir, atau paket (Rp1.250 > 6% harga).

### 1.2 Jangan perang harga satuan melawan Mall / official store
- Mall/official punya harga beli lebih rendah, subsidi brand, dan kanal instan supermarket merebut pembelian **eceran mendesak** (1–2 pcs).
- Menang lewat pembelian **stok bulanan**: karton/dus sebagai listing terpisah, Paket Diskon bertingkat (5/10/20), Kombo pelengkap, Harga Grosir, judul berisi isi & ukuran ("1 dus isi 40", "2 liter"), kecepatan kirim/lokasi, rating & ulasan foto, stok konsisten, repeat order lewat broadcast.
- Bandingkan harga **per unit setelah voucher & ongkir**, bukan harga tampil.
- Mainkan harga satuan hanya di 1–2 SKU penarik trafik (mis. lewat GHT) bila bersihnya tetap ≥ target.

---

## 2. Pohon diagnosa

Mulai dari gejala, periksa berurutan, berhenti di penyebab pertama yang terbukti.

| Gejala | Periksa (urut) | Aksi tipikal |
|---|---|---|
| **Kesehatan akun** (selalu dicek pertama) | Poin penalti, chat dibalas, keterlambatan/tidak terselesaikan, status Star, produk diturunkan/diblokir | Poin ≥2 → mode hati-hati (tanpa saran yang menaikkan volume melebihi kapasitas kirim). Poin ≥3 → bekukan semua saran kampanye. Chat <70% → prioritas utama |
| **Trafik (UV) turun** | 1) iklan mati/saldo habis 2) kampanye/sesi berakhir 3) stok 0 / produk nonaktif 4) poin/penurunan produk 5) rank kata kunci vs pesaing 6) sinyal kategori toko kacau (katalog campur) 7) musim | Restock, perbaiki judul/atribut, video, GHT/Serbu Rabu, broadcast, iklan selektif |
| **Trafik ada, konversi (CR) rendah** | 1) harga per unit setelah voucher vs persentil pesaing 2) foto (≥6, latar terang), video 3) ulasan (jumlah, foto, rating) 4) estimasi tiba / jasa kirim / COD 5) voucher pesaing 6) deskripsi & atribut | Hadiah Penilaian, foto/video, Paket, voucher min. belanja, jasa kirim tambahan |
| **AOV rendah** | Mix SKU, ada/tidaknya paket & kombo, min. belanja voucher vs AOV, listing karton | Paket bertingkat, Kombo/Hadiah Min. Belanja, voucher min. belanja ≥ AOV × 1,1–1,3 |
| **Retensi rendah** (pembeli lama sedikit) | Jumlah pengikut, voucher ikuti/terpilih, broadcast terakhir & OR/CTR, kualitas kemasan & ulasan | Funnel retensi §5 |
| **Margin riil < rumus** | Tarif program berubah, ukuran khusus GOX, voucher/promo bertumpuk, PPh 22, retur | `node scripts/keuangan.js rekon --port <p> --shop <id> --n 10` (rincian penghasilan per pesanan vs rumus; \|selisih\| ≤ Rp3 = OK); bekukan saran harga sampai semua OK, perbarui profil (pph22/program) dari usulan rekon |
| **Iklan boros** | ROAS < BEP, target > 1,25× rekomendasi, fase belajar diubah, fitur penambah belanja aktif | Turunkan modal / naikkan target, matikan SKU margin tipis |

Konversi rata-rata Shopee ±2%, toko top ≥10% (edu 17561/17716, 2023).

### 2.1 Pohon diagnosa "Penjualan / trafik turun" (lengkap, dengan sumber data)

Semua langkah baca-saja (endpoint di `api-endpoints.md`). Data Business Insights siap ±10:00 WIB (sebagian halaman 11:00/13:00; config `data_ready_state`, eksplorasi 10-12-2026), jadi skrip mengecek `data-ready-state` dulu. Kerjakan urut; catat angka sebelum vs sesudah untuk tiap langkah.

Pintasan skrip (eksplorasi 10-12-2026):
- Langkah 1: `node scripts/insight.js kpi --port <p> --shop <id> --periode past7days|past30days`: pengunjung, penjualan (dengan/tanpa subsidi Shopee), AOV, konversi, CTR, bounce, porsi kanal. Alarm: pengunjung/penjualan turun ≥30% vs periode sebelumnya (penjualan = MERAH), konversi <1% (≥50 pengunjung), bounce >40%, >85% penjualan dari pencarian, 0 pengikut baru 7 hari. Ambang = heuristik [cek].
- Langkah 2–3: `node scripts/insight.js diagnosis ...` (aturan CTR/konversi/keranjang/bounce per produk, `seo-listing.md` §8.1).
- Langkah 5: `node scripts/insight.js promo-audit ...` (promo aktif/berakhir per jenis + quick win alat gratis).
- Langkah 7: `node scripts/keuangan.js program ...` (tarif di S&K program vs `data/tarif.json`, free trial H-3, syarat program) dan `keuangan.js tarif-sync ...` (artikel biaya Edu berubah).

**Jalur offline** (browser tidak tersedia/ditolak; pakai snapshot terbaru dan sebut tanggalnya di jawaban):
1. `node scripts/analisa-toko.js --dari-snapshot shopee-data/<id>/snapshots/<tgl>.json` (tren 7/30 hari, temuan MERAH/KUNING; `--tulis` untuk menyimpan laporan).
2. `node scripts/insight.js kpi --file shopee-data/<id>/kpi/<tgl>.json` (langkah 1: pengunjung/penjualan/konversi vs periode sebelumnya).
3. `node scripts/insight.js promo-audit --file shopee-data/<id>/promo-audit/<tgl>.json` (langkah 5: promo berakhir).
4. `node scripts/kesehatan.js rating --file shopee-data/<id>/rating/<tgl>.json` (ulasan buruk/rating turun).
5. Cek stok 0 × penjualan 30 hari: produk di snapshot analisa dengan `stok` 0 tetapi `p30.unit` > 0 = penjualan hilang karena kosong → restock dulu.
Area tanpa snapshot → sebut "belum ada data" dan jangan menebak penyebabnya.

| # | Pertanyaan | Sumber data | Tanda penyebab |
|---|---|---|---|
| 1 | Kapan mulai turun, seberapa dalam? | `key-metrics` harian `period=past30days` (pengunjung toko, PV, pesanan dibuat/dibayar per hari) | Titik patah tanggal X; turun bertahap = pesaing/umur listing, turun tajam = harga/tarif/stok/promo berakhir |
| 2 | Produk mana yang turun? | `product/performance` `past7days` vs `past30days` (pengunjung, impresi, klik dari pencarian, CTR, pesanan) — bandingkan rata-rata harian | 1–2 SKU menyumbang sebagian besar penurunan → fokus di situ |
| 3 | Masalah tampil atau masalah klik? | Impresi turun = ranking/visibilitas; impresi tetap tapi CTR turun = harga/foto/badge kalah; klik tetap tapi pesanan turun = konversi (harga akhir, ulasan, estimasi tiba) | Arahkan ke langkah 4–8 |
| 4 | Harga satuan berubah? | Detail pesanan historis: `order_price` vs `price_before_discount` per item; awalan `order_sn` = **YYMMDD** (tanggal pesanan) → susun ledger harga harian | Kenaikan harga bertepatan titik patah |
| 5 | Promo berakhir/berubah? | `POST /api/marketing/v3/public/discount/list/` body `{discount_type, time_status, offset, limit}` (berjalan/akan datang/berakhir), paket & kombo, voucher, nominasi sesi | Diskon/paket/sesi kampanye berakhir di tanggal patah |
| 6 | Listing menua? | `create_time` produk (`search_product_list` / `get_product_info`) | > ±90 hari: dorongan "produk baru" hilang [cek] → trafik organik turun bertahap |
| 7 | Tarif/program berubah? | `data/tarif.json`, Pengelolaan Program Saya, edu biaya | Kenaikan tarif → harga dinaikkan → posisi harga kalah; atau program (Promo XTRA/GOX) berhenti → badge/voucher hilang |
| 8 | Pesaing bergerak? | `pesaing.js` (harga per unit, persentil, jenis toko, peringkat) dibanding run sebelumnya | Pesaing turun harga, pesaing Mall baru, kita turun peringkat |
| 9 | Akun/stok/iklan? | Kesehatan akun, stok 0, produk diturunkan, saldo iklan, traffic-sources | Lihat tabel §2 baris "Trafik (UV) turun" |

**Elastisitas komoditas:** produk komoditas (mi instan, minyak, gula, popok, pulsa, dsb.) sangat sensitif harga. Kenaikan kecil Rp100–400/pcs pernah memotong trafik > 60% karena pembeli membandingkan harga per unit dan algoritme menurunkan CTR/konversi. Untuk komoditas, cek langkah 4 dan 8 lebih dulu.

**Langkah pemulihan (urut tuas, berhenti setelah penyebab tertangani):**
1. **Harga vs pesaing**: hitung harga per unit setelah voucher; bila di atas median komoditas → turunkan ke ≥ harga minimum (`harga.js`), atau pertahankan harga satuan dan menangkan lewat qty (langkah 3). Jangan di bawah target bersih.
2. **Listing**: judul (kata kunci 20 karakter awal), foto 9 slot 1:1, video, atribut lengkap, SSP (`seo-listing.md`). Listing tua: segarkan foto/video & judul; jangan hapus-buat ulang tanpa menimbang hilangnya ulasan.
3. **Grosir/paket/min. beli**: grosir bertingkat 5/10/20 (`alat-promo.md` §3.4), Paket Diskon, Kombo; harga per unit turun tanpa korban bersih.
4. **Kampanye bersubsidi**: Serbu Rabu, VIP, Co-Fund, GHT, Nominasi Pintar dengan batas harga aman (`kampanye-subsidi.md`).
5. **Iklan** hanya bila ada anggaran: SKU dengan ROAS_BEP terhitung, modal kecil, evaluasi setelah fase belajar 7 hari (`iklan-affiliate-konten.md`). Tanpa anggaran → lewati, fokus 1–4 & 6.
6. **Voucher**: Ikuti Toko kecil, voucher min. belanja ≥ AOV, Co-Fund (biaya efektif terendah); broadcast ke pembeli lama bila slot ada.
7. Ukur ulang 7 hari: langkah 1–2 lagi; satu perubahan besar per SKU per pekan agar efeknya terbaca.

---

## 3. Template rencana

**Percabangan dulu (toko baru / tanpa data):** template §3.1–3.5 mengandalkan penjualan & baseline 30 hari. Tentukan tahap dengan `tahapToko({ is_new_shop, pesanan_30: tren.d30.pesanan, umur_hari })` dari `scripts/operasional.js` (aturan lengkap: [toko-baru.md](toko-baru.md) §1):
| Tahap | Kondisi ringkas | Pakai |
|---|---|---|
| calon | belum punya toko / belum login | `toko-baru.md` §2 (konsultasi tanpa browser, `harga.js`) |
| nol / awal | toko **muda** (`is_new_shop`, atau < 90 hari bila `is_new_shop` tak terbaca) dengan 0–9 pesanan per 30 hari, atau toko baru tanpa data | `toko-baru.md` §3 (0 → 10 pesanan); alarm "volume Star" & "hari tanpa pesanan" bukan prioritas |
| tumbuh | toko muda dengan 10–99 pesanan per 30 hari | `toko-baru.md` §4 (10 → 100), baseline mulai dicatat |
| sepi | toko **lama** dengan 0–9 pesanan per 30 hari (tidur / anjlok) | §2 (diagnosa penurunan) lalu §3; **semua alarm tetap aktif**, jangan dialihkan ke playbook toko baru |
| normal | selebihnya | §3.1–3.5 di bawah |

Isi tiap baris: **Aksi · Label biaya (G0/G1/S/K/P) · Pemilik (User / Claude-baca / Skrip) · Tanggal-jam WIB · Syarat lolos**. Maks 3 aksi prioritas per hari.

### 3.1 72 jam
1. Cek kesehatan: pesanan yang harus dikirim & batasnya, chat belum dibalas, poin, produk terlarang.
2. Cek deadline ≤72 jam (nominasi, Co-Fund H-2, Serbu Rabu Selasa 23:59, trial auto-lanjut).
3. Perbaiki **harga lantai otomatis** (Nominasi Pintar, GHT) ke ≥ harga minimum; keluarkan SKU berisiko.
4. Stok: cocokkan stok fisik vs sistem; arsipkan SKU stok 0 yang masih tayang (cegah pembatalan).
5. Nyalakan 1–2 alat gratis tercepat: Harga Grosir/min. beli, Paket Diskon bertingkat, Voucher Ikuti Toko kecil.
6. Draf broadcast pertama (kirim hanya dengan izin, jam 15.00–23.59).
7. Bila ada iklan lama: **preflight** sebelum top up apa pun.

### 3.2 7 hari
- Listing 3–5 SKU inti: 6–9 foto, 1 video, atribut lengkap, judul tanpa kata terlarang (PROMO, ORI, harga, emoji), kata kunci + ukuran/isi.
- Funnel retensi dipasang (§5). Balas semua ulasan.
- Putuskan subsidi pekan ini (VIP, Co-Fund, Serbu Rabu) per SKU dengan guard.
- Mulai ledger harga harian (patokan 7/14/30 hari).
- Tinjau saran "Optimasi Produk" yang otomatis diterapkan setelah 7 hari.

### 3.3 30 hari
- HPP & target bersih semua SKU terisi; repricing akibat perubahan tarif, lalu **beku harga** untuk SKU yang akan dinominasikan.
- Kalender subsidi bulan ini diikuti (VIP 15/25, Co-Fund, Serbu Rabu mingguan, double date).
- Ulasan: Hadiah Penilaian pada SKU dengan trafik tinggi tapi ulasan berkualitas <20.
- Fokus katalog: pisahkan kategori yang tidak nyambung (sinyal kategori toko).
- Iklan uji coba kecil hanya pada SKU dengan ROAS_BEP wajar; AMS 2–4% pada paket bermargin.
- Ekspansi SKU dari Produk Potensial / kata kunci, dihitung dengan rumus harga dulu.

### 3.4 90 hari
- Satu kampanye besar sebagai sasaran (mis. Ramadan / double date): rencana stok = 2–3× rata-rata harian × 14 hari pertama + syarat stok sesi; modal kas = stok × HPP.
- SKU musiman (paket hampers, paket sahur, paket bulanan).
- Jalur badge (Star/Star+): pantau syarat volume, chat, rating, poin.
- Evaluasi program berbayar (Promo XTRA/XTRA+, Live/Video XTRA): ROI negatif 2 kampanye → kurangi kedalaman diskon, geser ke Co-Fund/VIP.
- Program pemerintah/lokal (UMK 50% admin, voucher lokal) bila syarat terpenuhi.

### 3.5 KPI kerja (isi baseline dari data 30 hari)
Baseline: `node scripts/insight.js kpi --port <p> --shop <id> --periode past30days` (simpan snapshot `shopee-data/<shop>/kpi/`); pantau harian dengan `--periode yesterday` setelah ±10:00 WIB. Ringkasan operasional pagi: `insight.js alarm` (perlu dikirim, Instant belum dicetak, retur, produk diblokir, GHT, pemberitahuan penting; maks 1× per 180 detik).

Urutan quick win alat gratis dari `insight.js promo-audit` (eksplorasi 10-12-2026, alat-promo.md): Paket Diskon/Promo Toko → Voucher Ikuti Toko → Flash Sale Toko (bila toko lolos syarat) → Chat Broadcast (hanya bila ada promo aktif; `insight.js broadcast` memberi kuota, tier, jadwal 07:00–21:00 WIB) → Voucher Pembeli Terpilih. Hadiah Penilaian (`insight.js review-prize`) hanya bila ada saldo/anggaran koin.

| KPI | Arah target |
|---|---|
| GMV, pesanan, pengunjung/minggu | Naik bertahap; target realistis 1,5–2× dalam 90 hari, dikalibrasi setelah HPP diketahui |
| Konversi | ≥1,5% → ≥2% |
| AOV | Naik lewat paket/karton |
| Chat dibalas | ≥80% → ≥90% |
| Poin penalti | 0 |
| Rating / ulasan per 30 hari | ≥4,8 / naik |
| Pengikut | Naik (kuota broadcast = 2× pengikut) |
| Keterlambatan / pembatalan penjual | 0 / 0 |
| Take rate iklan | ≥4% hanya bila ROAS ≥ BEP |

---

## 4. Checklist per kampanye

| Waktu | Checklist |
|---|---|
| **H-30** | Daftar SKU kandidat. **Beku kenaikan harga** SKU tersebut (basis 30 hari). Cek syarat toko (poin ≤2, Promo XTRA bila wajib). Rencana stok kasar |
| **H-14** | Tidak ada FS Toko / diskon dalam di SKU kandidat (menjaga patokan 7/14 hari). Hitung harga kampanye per sesi dengan guard (kasus terburuk bertumpuk). Pesan stok |
| **H-10 s.d. H-7** | Stok ≥ syarat sesi (Produk Favorit ≥25–50; VIP puncak = pesanan tanggal sama bulan lalu). **Nominasi** sesi yang lolos guard (Produk Favorit tutup paling awal). Tandai sesi TOLAK (Pasti Diskon 50%, voucher EDR) |
| **H-3** | Cek pesaing & harga per unit. Saldo iklan & kampanye (preflight bila Campaign Surge mau dipakai). Draf broadcast. Jadwal pickup khusus & tenaga packing. Daftar Co-Fund (H-2) |
| **H-1** | Nominasi disetujui? (cek alasan bila "Ditolak"). Co-Fund tayang. Kirim broadcast (dengan izin). Dekorasi toko. Admin chat siaga. **Jangan Mode Libur** |
| **H** | Pantau per jam (pesanan, stok, chat). Kirim sesuai cut-off. Jeda pesanan Instant bila kewalahan. Tidak ada perubahan harga produk ternominasi |
| **H+1** | ROI awal: GMV tambahan × margin kontribusi − biaya diskon penjual − fee tambahan. Catat keputusan & hasil |
| **H+7** | ROI final setelah retur. Dampak ke patokan harga 7/14/30 hari untuk kampanye berikutnya. Pelajaran → aturan guard |

Rumus: `ROI = (GMV_tambahan × margin_kontribusi − biaya_diskon_penjual − biaya_layanan_tambahan) / biaya`. Uplift dibanding rata-rata 14 hari sebelum kampanye.

---

## 5. Funnel retensi

| Tahap | Alat | Nilai awal yang aman (sesuaikan margin) |
|---|---|---|
| Kenal → ikuti | **Voucher Ikuti Toko** (1 aktif, ≤90 hari, dipakai ≤7 hari) | Kecil, nominal Rp1.000–2.000, min. belanja ± setengah AOV |
| Ikuti → beli pertama | **Voucher Pembeli Baru** (1× per pembeli) | Nominal kecil, min. belanja ≥ AOV |
| Beli pertama → ke-2/ke-3 | **Voucher Pembeli Terpilih** (1–2 pesanan selesai dalam 30/90 hari) | % kecil + maks diskon, min. belanja ≥ AOV × 1,1 |
| Pembeli lama → rutin | **Broadcast Pengingat Pembelian Berulang** + **Voucher Terbatas** (kode, tidak tampil) | Sesuai siklus pakai produk (mis. 2–4 minggu untuk kebutuhan rutin) |
| Semua tahap | Kemasan rapi, ulasan dibalas, Hadiah Penilaian | – |

Pengikut menaikkan kuota broadcast (2× pengikut per minggu) → efek berantai. Semua voucher wajib batas per pembeli. Toko yang 90%+ pengunjungnya baru → prioritaskan tahap 1–2.

---

## 6. Dua toko, satu pemilik (anti-kanibalisasi)

1. **Identitas dulu**: cocokkan **shop_id** (bukan nama toko, yang bisa mirip/berganti) sebelum setiap baca & setiap aksi tulis; pesan persetujuan menyebut shop_id.
2. **Positioning berbeda**: mis. toko A = spesialis satu kategori/produk lokal (cocok syarat UMK/lokal), toko B = katalog umum + program XTRA lengkap + kirim cepat. Bedakan juga ladder harga (karton vs eceran).
3. **Jangan duplikasi listing identik** antar toko (risiko spam/duplikat; kebijakan lintas toko pemilik sama [cek]).
4. **Jangan saling banting harga** di GHT/kampanye pada produk standar yang sama: GHT memilih harga terbaik per produk → dua toko sendiri hanya menurunkan lantai harga sendiri.
5. **Jangan menawar kata kunci iklan yang sama** dari dua toko.
6. Jadwalkan kampanye/FS bergantian bila produknya overlap; audiens broadcast & voucher dipisah.
7. **Stok bersama**: alokasikan per toko; stok fiktif di dua toko = pembatalan = poin.
8. Laporan, target, HPP, dan keputusan disimpan **per shop_id**; jangan gabungkan metrik.
9. Status program bisa beda (Star vs non-Star, Promo XTRA ya/tidak) → rumus pembagi & kelayakan kampanye dihitung per toko.

---

## 7. Gerbang kesehatan (stop rules)
| Kondisi | Akibat pada saran |
|---|---|
| Poin penalti ≥2 | Mode hati-hati: saran "ikut sesi" wajib cek kapasitas kirim; tolak rencana berisiko pembatalan |
| Poin ≥3 | Bekukan semua saran kampanye Shopee (toko dilarang ikut promosi, produk diturunkan); ingatkan sanksi 28 hari & tanggal reset |
| Chat <70% | MERAH; prioritas balas chat sebelum promosi |
| Stok SKU inti < 7 hari jual | Jangan nominasi/iklan SKU itu sampai restock |
| Menjelang kampanye | Larang Mode Libur; cek jadwal pickup khusus |
| Kategori terlarang promosi (susu formula bayi) | Tanpa diskon, voucher, hadiah, bundling, iklan (PP 28/2024) |
