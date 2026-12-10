# Kampanye Shopee & Program Bersubsidi

as_of: 2026-12-10 · Sumber: edu Seller Centre (`seller.shopee.co.id/edu/article/<id>`), daftar kampanye SC (read-only), berita nasional untuk tanggal libur.
Tanda: **[cek]** = belum terverifikasi / bertentangan. Kalender & sesi dianggap basi setelah **7 hari** → selalu cek ulang di SC (Pusat Promosi → Promosi Shopee / `portal/marketing/cmt/campaign`).

Verdict default di file ini:
- **guard per SKU** = boleh ikut hanya untuk SKU yang bersih kasus terburuknya ≥ target (lihat rumus `alat-promo.md` §2).
- **TOLAK** = skill menolak kecuali hitungan membuktikan lolos DAN user menyetujui.
- **–** = bukan keputusan promo (info/pengingat).

---

## 1. Struktur Big Campaign (edu 17516, 11-11-2026; edu 7438, 15-07-2026)

| Komponen | Akses | Biaya |
|---|---|---|
| Promo Produk & Voucher Shopee | Mandiri: Pusat Promosi → nominasi per sesi | Gratis ikut; diskon/voucher **ditanggung penjual** (kecuali sesi bersubsidi) |
| Paket Kampanye | Undangan Tim Shopee | Berbayar: komisi % × penjualan bersih (pesanan selesai selama kampanye) atau harga tetap; di luar admin/GOX/Promo XTRA |
| Paket Promosi / Iklan Banner Max | Menu Promosi → Paket Promosi (edu 27609, 20-05-2026) | Bayar per tayangan; bertahap untuk semua penjual |

Syarat toko ikut Promo Produk & Voucher: status Normal, Mode Libur off, **poin penalti ≤2**, aktif 30 hari, produk tidak di daftar "diblokir dari promosi". Banyak kampanye besar **mewajibkan Promo XTRA** (aktif) dan sebagian sesi mewajibkan GOX atau Dikelola Shopee.

Kriteria lolos per sesi (edu 7438): stok min., harga sebelum & sesudah diskon dalam kisaran sesi, diskon lebih besar = peluang lebih tinggi, terjual/nilai transaksi 30 hari, pesanan harian, favorit, konversi, rating. Satu produk boleh dinominasikan ke banyak sesi berwaktu sama tetapi hanya disetujui di 1; sesi berbeda waktu boleh bila stok cukup. Status "Konfirmasi Tertunda" = Shopee merekomendasikan produk → cek tab Menunggu Konfirmasi.

### 1.1 Tipe sesi yang berulang di tiap Big Campaign

| Sesi | Isi | Stok min (contoh terakhir) | Verdict default |
|---|---|---|---|
| Produk Nominasi / Koleksi Produk Nominasi | Harga diskon penjual, eksposur landing page | ≥5–10 | guard per SKU |
| Produk Favorit Hari Ini | Harga penjual + **voucher Shopee** + landing page; tutup paling awal | ≥25 (hari puncak ≥50) | guard per SKU |
| Nominasi/Koleksi Bundle Deals | Wajib produk ber-Paket Diskon | ≥10 | guard (kasus terburuk bertumpuk) |
| Koleksi Brand Diskon | – | ≥30 | guard |
| **Pasti Diskon 50%** | Diskon ≥50% | ≥10 | **TOLAK** |
| **Ingatkan Diskon** | Diskon dalam, diumumkan lebih dulu | ≥50 (elektronik ≥25) | **TOLAK** |
| Cuci Gudang (koleksi) | Hanya Fashion & Home Living | ≥25–30 | guard (kategori itu saja) |
| Voucher toko bertier **EDR** | Voucher penjual, maks diskon wajib, berlaku 7 hari dari klaim; ≤20 voucher/penjual. Contoh 12.12: EDR ≥18% cap ≥Rp120rb kuota ≥50 … ≥50% cap ≥Rp5rb kuota ≥200 | kuota 50–10.000 seat | **TOLAK** |
| Voucher Toko Puncak / Voucher Nominasi Toko Puncak | ≥50% (cap ≥Rp10rb, kuota ≥500) / EDR ≥99% | – | **TOLAK** |
| Voucher Gajian / Midnight | Voucher penjual di jam/tanggal tertentu | – | TOLAK sampai dihitung |

EDR = effective discount rate (potongan ÷ min. belanja). Voucher yang sudah dinominasikan umumnya **final / tidak bisa dibatalkan, hanya tambah kuota**.

### 1.2 Pola kampanye
- **Double date** (1.1, 2.2, … 12.12) adalah puncak; periode kampanye biasanya **mulai tgl 25 bulan sebelumnya** dan berakhir 1–2 hari setelah puncak (12.12: 25 Nov–13 Des; 1.1: 25 Des–2 Jan).
- **Big Ramadan Sale** menelan 2.2 & 3.3 (2027: 25 Jan–11 Mar, puncak 25 Jan, 2 Feb, 25 Feb, 1 Mar, 3 Mar).
- **Deadline nominasi**: tiap sesi punya batas sendiri, umumnya H-1 s.d. H-10 sebelum tayang. Produk Favorit tutup paling awal (bisa ±10 hari sebelum puncak pertama). Voucher biasanya tutup H-1 / hari H 23:59; Produk Nominasi sering tutup **14:00** di hari terakhir kampanye.
- Nominasi buka jauh hari (12.12 buka 2 Nov; Ramadan 2027 buka 27 Nov 2026).

---

## 2. Aturan harga & beku harga

| Program | Patokan harga (edu) |
|---|---|
| Kampanye besar (12.12, 1.1, Ramadan) | Harga < **rata-rata 30 hari** (beberapa sesi: terendah 30 hari) di luar periode kampanye (edu 17516, data sesi) |
| Program Promosi VIP | Dasar diskon = **harga terendah 30 hari** (edu 28075) |
| Serbu Rabu | ≥5% di bawah rata-rata 30 hari |
| Flash Sale Shopee | ≥5% di bawah **terendah 14 hari** (elektronik/HP 2%) (edu 6994) |
| Flash Sale Toko | < terendah 7 hari (edu 6997) |
| Co-Fund Voucher | Harga setelah diskon + voucher tetap kompetitif vs rata-rata 1 bulan (edu 28320) |

Aturan turunan:
1. **Anti-markup**: menaikkan harga lalu diskon = produk ditolak/dihapus, bisa 1–2 poin. Basis 30 hari membuat "naik dulu" justru merusak kelayakan.
2. **Beku harga H-30**: jangan menaikkan harga SKU yang akan dinominasikan dalam 30 hari.
3. **Hati-hati penurunan sementara** (FS Toko, Promo Toko dalam) ≤14–30 hari sebelum kampanye: menurunkan patokan terendah → harga kampanye wajib lebih rendah lagi.
4. Catat setiap perubahan harga dengan tanggal (ledger harga) supaya patokan 7/14/30 hari bisa dihitung sendiri.

---

## 3. Program dengan harga lantai otomatis (RISIKO FLOOR)

### 3.1 Nominasi Pintar (edu 27436; S&K help 200209)
- Atur sekali "Harga Promo Terbaik" per produk → otomatis dinominasikan ke **semua** sesi Promo Produk & Voucher yang cocok; stok per sesi otomatis "Tak Terbatas"; produk baru dinominasikan H+1. Gratis (harga dari penjual). Klaim "+2,5× kunjungan" (klaim Shopee).
- **Risiko**: bila kolom Harga Promo Terbaik kosong/terlalu rendah, harga bisa turun sampai floor sistem → bersih jauh di bawah target. Membuka halaman memunculkan modal kontrak S&K (jangan disetujui tanpa user).
- Aturan: Harga Promo Terbaik **≥ harga minimum** (rumus target bersih) untuk setiap SKU; keluarkan SKU yang ruang diskonnya 0 atau kategori terlarang promo (susu formula bayi). Cek floor di setiap brief harian.
- Fakta UI (dicek 10-12-2026): kolom terisi otomatis dengan `p0_floor_price`, dan isian **harus ≤ `p0_hard_check_price`** ("Harga promo harus <=RpX"; X biasanya ±72–78% harga sekarang). Jadi Harga Promo Terbaik tidak bisa disamakan dengan harga jual. Hitung bersih pada X dengan `harga.js --harga X`; bila < target, **nonaktifkan** baris itu. Toggle nonaktif + Konfirmasi = produk **dikeluarkan** dari program (daftar jadi 0). Menyimpan wajib mencentang S&K (minta izin user). API baca: POST `get_auto_nomination_list` (`p0_floor_price`, `p0_hard_check_price` ×1e5).

### 3.2 Garansi Harga Terbaik / GHT (edu 20110, 27-07-2026)
- Gratis. Produk dengan harga terbaik se-Shopee per produk standar (CSPU) dapat label, halaman GHT, dan kadang **Dukungan Tambahan** (voucher/subsidi Shopee selama kuota).
- Syarat: poin <3, rating toko & produk ≥4, rata-rata jual 30 hari ≥1, **wajib GOX**, stok ≥ rekomendasi. Status keluar ≤48 jam; nominasi 90 hari tanpa menang batal otomatis; pembatalan setelah tayang ≥24 jam.
- **Risiko**: sistem menampilkan "must-win floor price"; menurunkan harga di Diskon/Produk Saya bisa otomatis menominasikan (Nominasi Pintar). Verdict: **guard per SKU** dengan harga must-win; cocok untuk SKU penarik trafik bila bersih ≥ target.

---

## 4. Program bersubsidi Shopee

### 4.1 Program Promosi VIP (edu 28075, 06-11-2026) — berlaku s.d. 1-5-2027
| Jenis hari | Kategori | Diskon maks | Penjual min | Shopee maks |
|---|---|---|---|---|
| Reguler | Non-elektronik | 5% | 4% | 1% |
| Reguler | Elektronik | 1% | 0,6% | 0,4% |
| Puncak (tgl 15 VIP Day, tgl 25 Payday, double date) | Non-elektronik | 10% | 6% | 4% |
| Puncak | Elektronik | 4% | 2% | 2% |
| Sesi khusus (contoh 16–24 Des 2026) | Non-elektronik | 5% | 2% | 3% |

- Dasar = harga terendah 30 hari. Batas beli maks 2/pembeli. Syarat: tanpa penalti tier ≥1, aktif 30 hari, tidak libur, stok ≥5/produk.
- Alokasi stok: reguler = rata-rata jual harian 30 hari × jumlah hari; puncak = pesanan tanggal yang sama bulan lalu; Shopee ambil yang lebih kecil.
- Verifikasi 3–5 hari kerja; status "Ditolak oleh Shopee" bisa muncul walau diterima → baca kolom Alasan. **Berhenti hanya lewat CS (≤3 hari kerja).**
- Nominasi sesi puncak tutup ±2–3 hari sebelum tanggalnya. Verdict: **guard per SKU** (porsi penjual 2–6% harus muat margin).

### 4.2 Patungan Biaya Voucher / Co-Fund (edu 28320, 20-10-2026; S&K `shopee.co.id/m/new-cofund26`) — s.d. 31-3-2027
- Shopee menanggung **50%** biaya voucher (penjual Promo XTRA) atau **30%** (tanpa Promo XTRA). Porsi Shopee dikembalikan per pesanan Selesai.
- Skema (pilih ≥1 per sesi): **S1** 3% maks Rp500rb min Rp50rb · **S2** 5% maks Rp20rb min Rp50rb · **S3** 8% maks Rp200rb min Rp70rb.
- Diproses maks **H-1** sebelum sesi tayang → daftar **H-2**. Voucher final setelah nominasi (tidak bisa diubah); kuota terbatas. Berhenti lewat SC/CS sebelum 15:00 WIB hari kerja (efektif ≤1 hari). Keluar Promo XTRA → co-fund otomatis berhenti.
- Biaya efektif penjual S2 = 2,5% (dengan Promo XTRA) untuk keranjang ≥Rp50rb. Gabungkan dengan Paket supaya keranjang ≥ min. belanja. Verdict: **guard per SKU** (cara termurah memberi voucher).

### 4.3 Serbu Rabu (tiap Rabu, s.d. 28-7-2027) — khusus Promo XTRA / XTRA+
- Benefit: voucher spesial Promo XTRA s.d. 15% (dibiayai fee program), eksposur koleksi, "Harga Terbaik Hari Ini".
- Produk: ≥5% di bawah rata-rata 30 hari, stok promo ≥5, rating toko ≥4, **bukan produk kemasan tambahan** (varian "bubble wrap/kardus" bisa ditolak [cek]). Nominasi **Kamis 00:00 – Selasa 23:59**.
- Voucher nominasi Serbu Rabu: potongan ≥50% & ≥Rp10.000, min. belanja ≥Rp20.000, kuota ≥100, 1 hari, **tidak bisa dibatalkan** → **TOLAK**. Produk: **guard per SKU**.

### 4.4 Flash Sale Shopee (edu 6994)
- Toko ≥20 penilaian & rata-rata ≥3; produk rating ≥4, ≥10 ulasan, ≥1 pesanan 30 hari; harga **≥5% < terendah 14 hari**; stok 5–350/variasi; batas beli ≤12; masa kemas ≤2 hari; foto 800×800 ≤300 KB; dilarang ubah harga/foto/variasi sampai selesai. Mengalahkan Paket & FS Toko. Verdict: **guard per SKU**.

### 4.5 Program lain (ringkas)
| Program | Mekanisme | Verdict |
|---|---|---|
| Promo XTRA (edu 18196, 20-10-2026) | Fee 4,5% (maks Rp60rb/qty) semua pesanan; voucher Shopee 5–12% (fashion 12–20%, kecantikan 15%) ke pembeli. Kunci 12.12/1.1/Ramadan/Serbu Rabu, Co-Fund 50%. Gabung/berhenti ≤2 hari (sebelum 17.00 → besok 00.00) | Hitung dampak ke pembagi semua SKU |
| Promo XTRA+ | Fee 6,5% (maks Rp80rb); voucher ≤3% lebih besar, ≤6% lebih besar untuk ShopeeVIP; klaim +20% (klaim Shopee) | Hanya bila mayoritas SKU bermargin tinggi |
| **Free Trial Promo XTRA / XTRA+** (edu 28568, 16-11-2026) | 14 hari: XTRA fee 0%, XTRA+ fee 4,5%. Batch per paruh bulan (contoh 1–14 Des 2026). Daftar/berhenti **hanya lewat halaman khusus**. **OTOMATIS lanjut ke tarif penuh** bila tidak dihentikan | Pengingat **H-2** akhir batch untuk putuskan lanjut/berhenti |
| Live XTRA / Video XTRA | Fee 3% (2% bila Promo XTRA), maks Rp20rb/qty, hanya pesanan dari Live/Video (termasuk via kreator lain); voucher lebih besar disubsidi. Detail: `iklan-affiliate-konten.md` §5 | Hitung per kanal |
| Hemat Biaya Layanan GOX | GOX turun s.d. 1,5–2 poin bila biaya iklan bersih ≥4% penjualan 30 hari (edu 27370). Detail: `iklan-affiliate-konten.md` §2 | Hanya bila iklan sendiri ≥ BEP |
| Voucher Reward Koin (edu 15244, undangan) | Voucher penjual (min Rp10rb, ≥5% min. belanja, kuota ≥150, lebih besar dari voucher lain); Shopee beri eksposur; tidak boleh 2 periode berturut | TOLAK sampai dihitung |
| Promo Voucher / Shopee Games Voucher | Nominasi voucher ke banner/game Shopee; tidak bisa dibatalkan (lihat `alat-promo.md` §4) | TOLAK sampai dihitung |
| Cuci Gudang (mingguan, s.d. Jun 2027) | Fashion & Home Living, produk tanpa penjualan 30 hari, ≥15–50% di bawah rata-rata 30 hari | guard (kategori itu saja) |
| Super Fashion Day (tgl 30) / Fitcheck | Kampanye fashion | guard (fashion) |
| Misi Penjual | Reward kecil (koin / saldo iklan) untuk aksi (upload video, live 30 menit, upload massal) | Ambil bila aksi memang berguna |
| Program Ngebut (edu 28875) | Label tiba 1–2 hari bagi peserta Dikelola Shopee / Pengiriman Kilat; tidak berlaku saat puncak & Gajian | Info |
| Paket Kampanye / Paket Promosi | Berbayar (komisi/tayangan) | TOLAK kecuali ROI dihitung |

---

## 5. Program pemerintah & produk lokal

### 5.1 Insentif 50% Biaya Administrasi UMK (edu 28672, 28-10-2026; PermenUMKM 3/2026)
- Mulai **13-11-2026**: admin dipotong **50%** untuk Penjual UMK yang tokonya terverifikasi **100% produk dalam negeri**.
- Daftar di aplikasi **SAPA UMKM** (`sapa.umkm.go.id`): NIB, NIK & nama pemilik (**= nama rekening bank toko**), KBLI, username toko, daftar SKU. Lalu isi Formulir Verifikasi Produksi Dalam Negeri dari Shopee **≤3 hari** sejak notifikasi. Verifikasi ≤10 hari kalender; insentif berlaku ≤15 hari setelah disetujui. Ditolak → boleh ajukan lagi pekan berikutnya.
- **Tidak berlaku** untuk pangan olahan siap saji dan elektronik produksi dalam negeri. Apakah mi instan / produk merek nasional yang dijual ulang memenuhi syarat: **[cek]**.
- Skala UMK (PP 7/2021): mikro modal ≤Rp1 M atau omzet ≤Rp2 M/th; kecil modal Rp1–5 M atau omzet Rp2–15 M/th.
- Hanya komponen admin (bukan GOX/Promo XTRA/Rp1.250). Mengisi data pribadi = aksi user sendiri.

### 5.2 Program produk lokal Shopee
| Program | Benefit | Syarat |
|---|---|---|
| Voucher Akselerasi Usaha Lokal (edu 27527, 15-05-2026) | Voucher Rp500.000/bulan dibiayai 100% Shopee, otomatis tiap **tgl 17**, berlaku s.d. akhir bulan | 100% produk lokal terverifikasi Shopee, ≥5 produk aktif, rekening terverifikasi |
| Shopee Pilih Lokal (edu 24620, 03-12-2026) | Tag, halaman Pilih Lokal, akses **Hari Belanja Lokal tgl 17** (Promo Kilat Serba 17RB, Live Pilih Lokal) | Penjual WNI, produksi di Indonesia, produk sepenuhnya lokal; status reseller merek nasional [cek] |
| Program Akselerasi Produk Lokal 3A (edu 28100, 01-09-2026) | Dikelola Shopee gratis biaya layanan 3 bulan, Ekspor FLEXI, Brand IP Portal, Kampus UMKM | Penjual dalam negeri |
| Program Sukses UMKM Baru | Versi 2025: gratis admin 50 pesanan pertama, gratis GOX 500 pesanan, voucher toko [cek masih berlaku] | Toko baru |
| Harbolnas (tiap Des, 2026: 10–16 Des) | Hari khusus produk lokal | Cek sesi/label di SC |

---

## 6. Kalender POLA berulang

| Pola | Kejadian | Aksi skill |
|---|---|---|
| Tiap **Kamis 00:00** | Nominasi Serbu Rabu minggu depan dibuka | Guard SKU kandidat |
| Tiap **Selasa 23:59** | Nominasi Serbu Rabu tutup | Pengingat H-1 |
| Tiap **Rabu** | Serbu Rabu; FS Shopee/Toko 5 sesi | Pantau trafik |
| Tgl **10–13** | Nominasi VIP Day 15 (& double date bulan depan) | Guard |
| Tgl **15** | VIP Day (Shopee 4% non-elektronik) | – |
| Tgl **17** | Voucher lokal Rp500rb masuk; Hari Belanja Lokal | Cek eligibility |
| Tgl **20–23** | Nominasi VIP Payday 25; daftar Co-Fund sesi 25 (H-2) | Guard |
| Tgl **25** | Gajian/Payday; mulai kampanye double date bulan depan | – |
| Tgl **25 – 1** | Periode gajian: slot broadcast, voucher | Broadcast bila slot tersedia |
| Tgl **30** | Super Fashion Day | Fashion saja |
| Double date | Puncak kampanye; nominasi sesi tutup H-1…H-10 | Checklist kampanye (`strategi.md` §4) |
| Per paruh bulan | Batch Free Trial XTRA berakhir & auto-lanjut | Pengingat H-2 |
| Senin terakhir Mar/Jun/Sep/Des | Reset poin penalti kuartalan [cek tanggal persis] | Hindari poin baru ≥28 hari sebelumnya |

## 7. Kalender bertanggal Des 2026 – Mei 2027
**Per 10-12-2026, verifikasi di SC sebelum dipakai.** Tanggal 2027 setelah Ramadan = proyeksi pola, belum resmi.

| Tanggal (WIB) | Kejadian | Verdict default |
|---|---|---|
| 25 Nov – 13 Des | 12.12 Birthday Sale (puncak 12 Des) | – |
| 10–16 Des | Harbolnas (hari produk lokal 10–11 & 13–16 Des) | – |
| 11 Des 23:59 | 12.12 Pasti Diskon 50% / Ingatkan Diskon tutup | **TOLAK** |
| 12 Des 23:59 | Voucher Toko Puncak / Nominasi Toko Puncak 12.12 tutup | **TOLAK** |
| 13 Des 14:00 / 23:59 | 12.12 Produk Nominasi, Bundle, Brand Diskon tutup / voucher EDR 12.12 tutup | guard / **TOLAK** |
| 13 Des | Nominasi VIP Day 15 Des tutup | guard |
| 14 Des | Free Trial XTRA batch Des selesai → **auto-lanjut tarif penuh** | – |
| Selasa 15/22/29 Des | Serbu Rabu 16/23/30 Des tutup (voucher nominasi: TOLAK) | guard |
| 12 / 18 / 23 / 24 Des | Batas aman daftar Co-Fund sesi 14–19 / 20–24 / 25 / 26–31 Des | guard |
| 22 Des | VIP Gajian 25 Des tutup | guard |
| 23 Des | VIP sesi 16–24 Des (penjual 2%, Shopee 3%) tutup | guard |
| 25 Des – 2 Jan | 1.1 New Year Sale | – |
| 28 Des | VIP 26–31 Des tutup; reset poin kuartal [cek] | guard |
| 29 Des 23:59 | 1.1 Produk Favorit tutup | guard |
| 30 Des | VIP 1 Jan tutup | guard |
| 2 Jan 14:00 / 23:59 | 1.1 Produk Nominasi / voucher EDR 1.1 tutup | guard / **TOLAK** |
| ±26 Des | Mulai beku harga untuk Gajian 25 Jan (basis 30 hari) | – |
| **15 Jan** | Ramadan: Produk Favorit (25 Jan, 2 Feb, 25 Feb, 1 Mar) & Gajian 25 Jan tutup | guard |
| **22 Jan** | Ramadan: Pasti Diskon 50% / Ingatkan Diskon puncak tutup | **TOLAK** |
| 25 Jan – 11 Mar | Big Ramadan Sale 2027 (puncak 25 Jan, 2 Feb, 25 Feb, 1 Mar, 3 Mar) | – |
| ±5 Jan / ±6 Feb | Isra Mikraj / Imlek [cek] | – |
| ±8 Feb | 1 Ramadan 1448 H [cek isbat] | – |
| ±15 Feb – 5 Mar | Puncak permintaan sembako & hampers (2–3 minggu sebelum Lebaran) | Stok siap akhir Jan |
| 2 Mar | Produk Favorit 3 Mar tutup | guard |
| 6–15 Mar | Nyepi 8 Mar, Idul Fitri 10–11 Mar, cuti bersama 9/12/15 Mar [cek SKB]; logistik melambat | Kurangi promo agresif; **jangan Mode Libur** bila ada sesi ternominasi |
| 11 Mar 14:00 | Ramadan Produk Nominasi tutup | guard |
| 29 Mar | Reset poin kuartal [cek] | – |
| 31 Mar | Co-Fund (program saat ini) berakhir | – |
| ±25 Mar – 4 Apr | 4.4 (proyeksi, belum resmi) | – |
| ±25 Apr – 5 Mei | 5.5 (proyeksi, belum resmi) | – |
| 1 Mei | Program Promosi VIP (periode saat ini) berakhir | – |

Catatan musim: penjualan F&B saat sahur Ramadan 2026 >13× hari biasa (klaim Shopee via media); hampers Q1 2026 +133% QoQ (Compas, sekunder).

---

## 8. Klasifikasi biaya cepat
- **Gratis ikut, diskon penjual (G1)**: Promo Produk & Voucher Shopee, Nominasi Pintar, GHT, FS Shopee, Serbu Rabu (butuh Promo XTRA), Cuci Gudang, Voucher Reward Koin.
- **Subsidi Shopee (S)**: Co-Fund 30–50%, VIP 1–4%, voucher lokal 100%, GHT Dukungan Tambahan, Produk Favorit (voucher Shopee), Free Trial XTRA.
- **Pemerintah (PG)**: insentif 50% admin UMK.
- **Berbayar (B/P)**: GOX, Promo XTRA/XTRA+, Live/Video XTRA, Paket Kampanye, Paket Promosi, iklan, komisi AMS.
- Evaluasi ROI tiap kampanye (edu 17716): anggaran promosi wajar **5–10% dari penjualan kotor**; rata-rata konversi ±2%, toko top ≥10%. ROI negatif 2 kampanye berturut → kurangi kedalaman diskon, geser ke Co-Fund/VIP.
