# Alat Promo Self-Serve Shopee Indonesia

as_of: 2026-12-11 (batas & kuota dari eksplorasi SC 10-12-2026, §12) · Sumber: Pusat Edukasi Penjual (`seller.shopee.co.id/edu/article/<id>`), Pusat Bantuan (`help.shopee.co.id/portal/4/article/<id>`), form Seller Centre (SC) yang dibuka read-only.
Tanda: **[cek]** = belum terverifikasi resmi / sumber bertentangan · (edu N, tgl) = artikel & tanggal update artikel.
Ambang kedaluwarsa: aturan alat promo dianggap perlu verifikasi ulang setelah 90 hari.

Semua alat di file ini **gratis dipakai**; biayanya adalah diskon, voucher, ongkir, atau koin yang **ditanggung penjual** (label G1 = DISKON-PENJUAL), kecuali Koin Penjual & Hadiah Penilaian (bayar di muka, P) dan Chat Broadcast (gratis, G0).

---

## 1. Ringkasan satu layar

| Alat | Siapa bayar | Batas kunci | Jebakan utama |
|---|---|---|---|
| Promo Toko (Diskon Produk) | Penjual | 1 jam–180 hari; stok promo bisa dibatasi; tidak bisa diperpanjang | **Bertumpuk dengan Paket Diskon**; menurunkan patokan harga terendah 7/14/30 hari |
| Paket Diskon (Bundle Deal) | Penjual | ≤3 tingkat; ≤1.000 produk (SC) / 200 (app); 1 jasa kirim sama; ±184 hari | Tumpuk dengan Promo Toko; tingkat hanya diatur saat dibuat |
| Kombo Hemat / Hadiah Min. Belanja | Penjual | ≤90 hari [cek]; ≤100 produk tambahan; 1 hadiah/pesanan | Hadiah tetap stok berbiaya + menambah berat |
| Harga Grosir | Penjual | Semua variasi harus berharga sama | Tidak bisa diubah saat produk ikut promo |
| Min. Jumlah Pembelian | – | Berlaku lintas variasi; tidak berlaku di Paket/Kombo | Terlalu tinggi menghalangi pembeli; disalahgunakan → produk diblokir |
| Voucher Toko / Produk / Terbatas | Penjual | 1 voucher penjual per checkout; maks 5× per pembeli; kode ≤5 karakter custom | Voucher % tanpa maks. diskon; min. belanja < AOV |
| Voucher Pembeli Baru / Terpilih / Ikuti Toko | Penjual | Pembeli spesifik: 1× per pembeli | Nilai terlalu besar → pemburu voucher sekali beli |
| Voucher Live / Video / Streamer / Kreator | Penjual | Hanya produk di keranjang Live/Video/kreator terpilih | Kuota longgar saat live ramai |
| Voucher Diskon Dinamis | Penjual (modal harian) | Modal harian min Rp10.000; hanya 1 aktif | Nilai diskon per pembeli diatur sistem |
| Paket Voucher | Penjual | [cek mekanisme] | – |
| Flash Sale Toko Saya | Penjual | Syarat toko & produk ketat; ≤50 produk/sesi; harga < terendah 7 hari | Harga FS jadi patokan "terendah" untuk kampanye berikutnya |
| Promo Ongkir Toko | **Penjual 100%** | ≤3 tingkat; min. belanja > potongan; 1 jasa kirim = 1 promo per periode | Tanpa batas modal; barang berat |
| Koin Penjual | Penjual (top up, 1 koin = Rp1) | Batas top up per tipe toko [cek] | Uang tunai di depan |
| Game Toko (Lucky Prize) | Penjual | 1 game/periode; ≤9 hadiah | Biaya dipotong dari pelepasan dana belakangan |
| Hadiah Penilaian | Penjual (Koin Penjual) | Hanya Penjual Terpilih; anggaran min 10.000 koin | Tidak bisa memilih ulasan yang dibayar |
| Chat Broadcast | Gratis (kuota) | Kuota per tier & pengikut | Block rate tinggi → fitur dibatasi 14 hari |
| Promo Livestream Affiliate | Penjual (+komisi) | ≤100 produk | Harga khusus + komisi affiliate = dobel potongan |
| Promosi Produk Sampel | Penjual | 1 pcs per pembeli [cek] | Rp1.250/pesanan pada harga sampel murah |

---

## 2. Aturan stacking (urutan potongan di checkout)

Fakta resmi:
1. Per checkout maksimal **1 Voucher Penjual + 1 Voucher Gratis Ongkir + 1 Voucher Shopee**. Voucher Toko dan Voucher Produk tidak bisa dipakai bersamaan (help 74745, as_of 2026-12).
2. Voucher Pembeli Spesifik (Baru/Terpilih) hanya 1× per pembeli dan "tidak dapat digabung dengan voucher promosi lain" (edu 16176, 01-04-2024). Ini bertentangan dengan poin 1 soal Voucher Shopee → **default aman: anggap tetap bisa digabung dengan Voucher Shopee & Gratis Ongkir** (Voucher Shopee tidak memotong margin penjual, jadi kasus terburuk tidak berubah).
3. **Promo Toko + Paket Diskon BERTUMPUK**: bila keranjang memenuhi syarat paket, harga paket dihitung lalu ditambah diskon Promo Toko (edu 16374, 17-10-2022; edu 17605, 30-04-2024).
4. Paket Diskon + Kombo Hemat: produk utama Kombo tidak boleh ada di Paket Diskon pada periode sama; produk tambahan boleh, tetapi hanya 1 harga promo yang berlaku (edu 16374, 6945).
5. **Flash Sale Shopee mengalahkan** Paket Diskon & Flash Sale Toko: produk yang lolos FS Shopee dikeluarkan sementara dari Paket / FS Toko; harga FS Shopee harus lebih rendah dari promo lain yang berjalan (edu 16374, 17232, 6994). "Flash Sale tidak dapat digabung dengan promosi lain" (edu 17605).
6. Harga kampanye Shopee: **Harga tampil = Harga Net Penjual − Subsidi Shopee**; subsidi dikembalikan ke penjual (edu 7438, 15-07-2026).
7. Apakah harga kampanye non-FS menggantikan atau ditumpuk dengan Promo Toko/Paket: **[cek]**. Default aman: hitung kasus terburuk = harga kampanye × (1 − diskon paket) − voucher penjual.
8. **Basis biaya**: admin, GOX, Promo XTRA, Live/Video XTRA dihitung dari *harga setelah diskon dan voucher yang ditanggung penjual*; biaya proses **Rp1.250/pesanan tetap** (edu 3489, 01-12-2026; edu 25787). Voucher Shopee tidak mengurangi basis.
9. **Koin cashback = voucher cashback koin**: salah satu jenis hadiah Voucher Toko Saya (voucher penjual → **tidak bertumpuk** dengan voucher penjual lain, aturan 1 voucher penjual per checkout). Koin dihitung dari **jumlah bayar akhir** (tanpa ongkir), biaya penjual, dikembalikan bila produk diretur (edu 6972). Berbeda dengan **Koin Penjual** (§7: saldo koin yang di-top up untuk Live/Game/Hadiah Penilaian). Hitung: `promo-cek.js voucher --hadiah koin`.
10. **Voucher toko pada produk Flash Sale**: "Flash Sale tidak dapat digabung dengan promosi lain" (edu 17605) tetapi aturan checkout 1 Voucher Penjual + 1 Gratis Ongkir + 1 Voucher Shopee (help 74745) tidak mengecualikan produk FS → apakah voucher toko tetap terpakai pada harga FS **[cek]**. Skill menghitungnya sebagai **kasus terburuk [cek]** (harga FS − voucher toko aktif) dan menyebut label itu ke user; bukan fakta resmi.

Model harga untuk kalkulasi:
```
harga_dasar
 → harga promo produk: prioritas FS Shopee > harga kampanye > FS Toko > Promo Toko
 → harga Paket/Kombo bila syarat qty terpenuhi (Paket + Promo Toko BERTUMPUK)
 → − 1 voucher penjual (Toko/Produk/Baru/Terpilih/Ikuti/Live/Video)      [penjual]
 → − 1 Voucher Shopee (mis. voucher Promo XTRA)                          [Shopee, dibayar lewat fee program]
 → − 1 Voucher Gratis Ongkir (+ Promo Ongkir Toko)                       [GOX: fee; POT: penjual]
bersih = (harga_setelah_diskon_&_voucher_penjual) × pembagi − 1.250 − ongkir_POT − koin/hadiah
pembagi = 1 − (admin% + GOX% + PromoXTRA% [+ komisi AMS × 1,11] [+ Live/Video XTRA%])
```

---

## 3. Diskon produk

### 3.1 Promo Toko (edu 6874, 01-10-2024; edu 20436, 30-09-2024)
- Periode **1 jam – 180 hari**; tips resmi ±10 hari. Promo berjalan hanya bisa diakhiri/dimajukan, **tidak bisa diperpanjang** (duplikat bila perlu).
- Stok promosi: "Tidak Terbatas" atau "Atur Batas"; setelah disimpan **tidak bisa diubah** (hapus produk lalu tambah lagi). Batas Pembelian per pembeli bisa diatur massal.
- Label kuning "Promo Toko" di hasil pencarian. Beberapa rincian produk terkunci selama promo aktif (edu 15708).
- Batas % diskon maksimum tidak tertulis di edu [cek di form].

### 3.2 Paket Diskon (edu 11936, 16374, 15802 03-04-2024, 17605, 17607)
- Jenis: % diskon (produk murah), nominal (produk mahal), harga paket (produk dipakai bersama).
- **Maks 3 tingkat**, diskon tiap tingkat harus lebih besar; tingkat hanya bisa dibuat saat membuat paket baru, hanya di SC.
- ≤1.000 produk (SC) / 200 (app); semua produk wajib punya 1 jasa kirim yang sama.
- Batas pembelian dihitung per paket, bukan per kombinasi. Bila qty melebihi paket, **produk termahal** yang kena harga paket.
- Durasi maks ±184 hari (settings SC). Mulai ≥1 jam setelah dibuat. Berjalan → hanya bisa dipercepat berakhir; Akan Datang → hanya bisa diundur mulai.
- Jika salah satu produk di paket memakai "Menanggung Ongkos Kirim", penjual menanggung ongkir seluruh paket (catatan form).

### 3.3 Kombo Hemat & Hadiah dengan Min. Belanja (edu 6945, 18028)
- Dua tipe: diskon produk tambahan saat beli produk utama; atau produk tambahan **gratis** saat capai min. belanja (1 hadiah/pesanan).
- Nama ≤25 karakter. Produk utama & tambahan punya ≥1 jasa kirim sama. Tipe tidak bisa diubah; periode hanya bisa dipersingkat.
- Strategi resmi: utama = laris, tambahan = pelengkap/stok lambat; atau utama kurang laku + hadiah.

### 3.4 Harga Grosir & Min. Jumlah Pembelian
- Harga Grosir (edu 5431, 17-03-2026): Produk Saya → Informasi Penjualan → Tambah Harga Grosir (tingkat min/maks qty + harga satuan). **Hanya bila semua variasi berharga sama**; tidak bisa diubah saat produk dalam promo atau Mode Libur.
- Min. Jumlah Pembelian (edu 13251, 19-03-2025): lintas variasi; tidak berlaku di Paket/Kombo/Hadiah; tidak bisa diubah saat produk ikut promo; batas maks pembelian di promo harus > min. pembelian. Min terlalu tinggi → konversi turun; penyalahgunaan → blokir/poin.
- Kegunaan utama: membagi Rp1.250/pesanan ke banyak pcs (min 2 → Rp625/pcs; min 5 → Rp250/pcs).
- Aturan form grosir (dicek 10-12-2026): **disembunyikan** saat produk ikut Paket Diskon / Kombo Hemat; tingkat berikutnya min otomatis = **maks sebelumnya + 1**; maks tingkat terakhir boleh **9999**. Cara isi lewat UI: `edit-produk-ui.md` §6.
- **Grosir bertingkat (mis. 5/10/20)**: karena biaya proses per pesanan dibagi qty, harga/pcs boleh turun di tiap tingkat sementara bersih/pcs tetap ≥ target. Hitung per tingkat dengan qty = **min tingkat** (kasus terburuk):

  `harga_tingkat = ceil_100((target + 1.250 / qty_min_tingkat) / pembagi) − 1`

  Contoh generik (target Rp2.400/pcs, pembagi 0,77): eceran qty 1 → 4.799 · 5–9 → 3.499 · 10–19 → 3.299 · 20–9999 → 3.199. Rencana skrip: `harga.js --grosir 5,10,20`.
- Grosir + voucher/VIP: susun tingkat agar total pesanan melewati ambang voucher (mis. Rp20rb/Rp50rb) — potongan VIP sisi pembeli tidak mengurangi bersih (`kampanye-subsidi.md` §4.1a), voucher toko mengurangi bersih (hitung).

---

## 4. Voucher Toko Saya (edu 6972 & 1851, 02-06-2026)

| Tipe | Berlaku untuk | Catatan |
|---|---|---|
| Voucher Toko | Semua produk | Bisa "Voucher Toko Rekomendasi Shopee" (saran sistem, tipe Diskon, SC) |
| Voucher Produk | Produk terpilih | Satu produk tidak boleh di 2 voucher produk yang berjalan bersamaan |
| Voucher Terbatas | Hanya lewat kode ("Tidak ditampilkan") | = voucher eksklusif chat/broadcast |
| Voucher Pembeli Baru | Belum pernah order di toko | 1× per pembeli (edu 16176) |
| Voucher Pembeli Terpilih | Sudah 1–2 pesanan selesai tanpa retur dalam 30/90/180/365 hari | Untuk pesanan ke-2/ke-3 |
| Voucher Ikuti Toko | Pengikut baru selama periode | 1 aktif; periode 2–90 hari (edu 6967, 15-04-2024) vs ±180 hari di form [cek] → **default ≤90 hari**; dipakai ≤7 hari setelah klaim |
| Voucher Live / Video | Produk keranjang Shopee Live / Video | Live: mode "Voucher 30 detik" (interval 5–30 menit) atau permanen (edu 19879, 13-10-2025) |
| Voucher Khusus Streamer / Kreator | Penonton affiliate terpilih (≤15 kreator per voucher, form) | Setelah AMS berjalan |
| Voucher Diskon Dinamis | Semua/kecuali produk tertentu | Modal harian min Rp10.000, berhenti saat habis, lanjut 00.00; hanya 1 aktif; berlaku 1 jam sejak pop-up diklik (edu 26883 & 26865, Feb 2026). Apakah memakan slot voucher penjual: [cek], anggap ya |
| Paket Voucher | – | [cek mekanisme] |

Aturan umum:
- Jenis hadiah: nominal, persen (+ **Maks. Diskon**), cashback koin (1 koin = Rp1).
- Kode: prefix otomatis + ≤5 huruf/angka. Jumlah maks per pembeli **≤5**. Min. belanja & kuota bebas.
- Tampilan: semua halaman / tidak ditampilkan (kode) / hanya Live. "Tampilkan lebih awal" mengunci beberapa field.
- Voucher dibuat gratis; nilai ditanggung penjual saat dipakai (kecuali skema Co-Fund, lihat `kampanye-subsidi.md`).
- **Sebelum menyarankan voucher baru, cek `promo.voucher_aktif` / `promo.aktif[]` di snapshot analisa**: karena 1 voucher penjual per checkout, voucher baru di samping voucher aktif = **pengganti/pesaing**, bukan tambahan. Sebut eksplisit: "pengganti voucher X" (bandingkan nilai, min. belanja, sisa kuota) vs **quick win** (hanya bila belum ada voucher penjual aktif untuk segmen itu).
- **Voucher Toko (berlaku semua produk) = cek SEMUA SKU profil**, bukan satu SKU contoh: `promo-cek.js voucher --shop <id> --tipe toko …` memberi bersih kasus terburuk per SKU (qty minimum yang memenuhi min. belanja), verdict gabungan dan daftar SKU gagal. Selalu sebut **rasio min. belanja ÷ AOV** dan konsekuensinya: < 100% = memotong pesanan yang tanpa voucher pun terjadi (biaya bocor, cocok hanya untuk akuisisi); 100–150% = mendorong keranjang naik; > 150% = sedikit pesanan memenuhi + kemungkinan peringatan sistem [cek]. SKU gagal → kecualikan lewat Voucher Produk atau naikkan min. belanja.
- Tips resmi: periode singkat + diskon tinggi untuk urgensi; min. belanja agar diskon besar tetap aman; beri nama per kanal (mis. "BC-DES") untuk lacak.
- Penyalahgunaan voucher Live/Video (mis. memasukkan produk tak terkait) melanggar kebijakan (edu 21016) [cek isi penuh].

Nominasi voucher ke kampanye Shopee ("Promo Voucher", edu 7170, 17-03-2026): setelah diajukan **hanya bisa menambah kuota**. Shopee Games Voucher (undangan, edu 22149): Rp10.000 min belanja Rp20.000, paket Rp500rb–5 jt, **tidak bisa dibatalkan**. Keduanya default TOLAK sampai dihitung.

---

## 5. Flash Sale Toko Saya (edu 6997 & 17232, 17-03-2026; 3865; 17620)
- **Syarat toko**: terdaftar ≥14 hari; aktif 7 hari & tidak libur; rating ≥3,5; ≥5 penilaian; chat dibalas ≥50%; poin penalti ≤2; telat kirim ≤20%; tidak terselesaikan ≤20%.
- **Syarat produk**: bukan pre-order; masa kemas ≤3 hari; stok **5–300/variasi** (edu) vs 1–350 (form SC) [cek] → **default 5–300**, tidak boleh semua stok; diskon disarankan ≥5% (HP/tablet ≥1%); **harga < harga terendah 7 hari terakhir** (di luar harga FS); dilarang mark-up sebelum promo; F&B/kesehatan/kebersihan/ibu & bayi wajib izin edar & ED ≥1 bulan; foto latar terang tanpa watermark; bukan barang bekas/21+.
- Sesi = jadwal FS Shopee, **baca dari API** (`get_time_slot_id`): hari biasa 00–12, 12–18, **18–24** WIB (koreksi, eksplorasi 10-12-2026); Rabu 5 sesi (00–09, 09–12, 12–18, 18–21, 21–24); tanggal kembar 6 sesi 10 menit 00.00–01.00 lalu 5 sesi. Slot terlihat s.d. 30 hari; **slot tidak bisa diubah** (nonaktifkan lalu buat baru). ≤50 produk/sesi. Edit rincian ≤6 jam sebelum mulai.
- Hanya tampil di tab Flash Sale halaman toko. Bentrok dengan FS Shopee → FS Shopee menang.

## 6. Promo Ongkir Toko (edu 6854, 6853 06-08-2024, 1429)
- Ongkir **100% penjual** (beda dengan Gratis Ongkir XTRA yang dibayar lewat fee).
- Periode tanpa/dengan batas; **Batas Modal** opsional (berhenti saat habis; modal hanya bisa **ditambah**).
- ≤3 tingkat; sejak 17-01-2024 min. pembelian wajib > potongan ongkir; 1 jasa kirim hanya di 1 promo per periode.
- Strategi resmi: min. belanja **jangan di bawah AOV**; potongan tidak boleh menghabiskan laba (contoh resmi: AOV Rp50.000, margin 20% → potongan < Rp10.000); hindari barang berat/pecah belah & produk murah margin tipis.

## 7. Koin, Game, Hadiah Penilaian
- **Koin Penjual** (edu 14432, 17623 18-02-2024) — saldo koin top up, **bukan** voucher cashback koin (§2 butir 9): top up 1.000 koin = Rp1.000; batas top up harian & saldo per tipe toko (Star+ s.d. Rp2 jt/hari, edu 7008; lainnya [cek]). Koin gratis dari Misi Penjual / kredit manual. Dipakai untuk koin Live (penonton klaim ≤6×/live; rekomendasi >50 koin/klaim), Game Toko, Hadiah Penilaian. Min 10.000 koin untuk dibagikan.
- **Game Toko / Lucky Prize** (edu 7000, 09-08-2024): 1 token/pembeli/hari; 1 game per periode; ≤9 hadiah (voucher diskon, cashback koin, koin); voucher hadiah berlaku 7 hari; biaya dipotong dari pelepasan dana setelah periode sesuai pemakaian.
- **Hadiah Penilaian** (edu 14053): hanya Penjual Terpilih; anggaran min 10.000 koin; 1 produk = 1 promo aktif; ulasan berkualitas = ≥50 karakter + foto + video; target resmi **20 ulasan berkualitas/produk**; sisa koin kembali saat diakhiri. Contoh: 10.000 koin ÷ 50 koin = 200 ulasan.

## 8. Chat Broadcast (edu 5301 24-05-2024, 23587, 7040, 17831)
- Gratis berbasis kuota; untuk Non-Star perlu ≥50 pesanan selesai (edu 7187).
- Kuota frekuensi per tier: **Tier 1 = 1 pesan / 2 minggu · Tier 2 = 1 / minggu · Tier 3 (dan Star+) = 2 / minggu** (edu 5301 + data SC; tier 2 [cek]). Penerima per minggu ≈ **2× jumlah pengikut**.
- Tier dievaluasi tiap Senin 00.00 dari Open Rate & CTR 30 hari (ambang 15% / 30%, [cek] tabel gambar); bila beda tingkat, dipakai yang lebih rendah. Toko tidak aktif ≥30 hari turun ke Tier 1.
- Sanksi: 2 broadcast melebihi block rate dalam 4 minggu → dibatasi **14 hari** (dihitung bila >1.000 penerima). Ambang **4% (edu) vs 2% (SC) [cek] → default 2%**.
- Jenis: Promosi (Update Produk, Pengingat Keranjang, **Pengingat Pembelian Berulang**, Promosi untuk Pembeli, Pesan Khusus ≤10 produk + 1 voucher) dan Update Status Pesanan. ≤10 grup pembeli, ≤10 filter. Bisa dijadwalkan.
- Waktu kirim resmi: **15.00–18.00** atau **18.00–23.59 WIB**. Pesan singkat, ada CTA & tanggal berakhir.
- Setiap pengiriman = mengirim pesan atas nama penjual → **butuh izin eksplisit user**.

---

## 9. Konflik sumber (dipakai nilai yang lebih aman)

| # | Fakta | Sumber A | Sumber B | Default |
|---|---|---|---|---|
| 1 | Stok FS Toko | 5–300 (edu 6997) | 1–350 (form) | 5–300 |
| 2 | Periode Voucher Ikuti Toko | 2–90 hari (edu 6967) | ±180 hari (form) | ≤90 hari |
| 3 | Durasi Kombo Hemat | ≤90 hari (edu 6945) | ±184 hari (settings) | ≤90 hari |
| 4 | Produk utama Kombo | ≤1.000 (edu) | ≤100 per kombo (form) | ≤100 |
| 5 | Block rate broadcast | 4% (edu 5301) | 2% (SC) | 2% |
| 6 | Pembeli Spesifik + Voucher Shopee | "tidak dapat digabung" (edu 16176) | 1+1+1 (help 74745) | Anggap tergabung (kasus terburuk) |
| 7 | Harga kampanye vs Promo Toko/Paket | – | – | Hitung bertumpuk (kasus terburuk) |

---

## 10. Jebakan margin (cek sebelum menyarankan)

1. **Promo Toko + Paket Diskon bertumpuk** pada SKU sama → diskon ganda. Harga akhir = harga × (1−d_toko) × (1−d_paket) − voucher.
2. **Voucher % tanpa Maks. Diskon** atau min. belanja < AOV → pesanan besar memakan margin. Wajib maks. diskon, min. belanja ≥ AOV × 1,0–1,3, batas per pembeli.
3. Pesanan kecil + voucher nominal paling berisiko: biaya % turun bersama harga, tetapi **Rp1.250 tetap**.
4. **Promo Ongkir Toko tanpa Batas Modal** atau min. belanja < AOV; paling parah di barang ≥5 kg.
5. **Spiral harga terendah**: FS Toko butuh < terendah 7 hari, FS Shopee ≥5% < terendah 14 hari [cek] (HP/tablet 2% [cek], aksesoris [cek] → kriteria sesi), kampanye < rata-rata/terendah 30 hari. Diskon dalam hari ini menurunkan batas harga kampanye berikutnya.
6. **Mark-up sebelum promo** (naikkan lalu diskon) dilarang → produk ditolak/dihapus, bisa poin.
7. **Hadiah gratis** (Kombo/Hadiah Min. Belanja) = HPP + berat tambahan (ongkir, bisa naik ke GOX ukuran khusus).
8. Voucher Ikuti Toko / Pembeli Baru terlalu besar → pemburu voucher. Untuk repeat, pakai Pembeli Terpilih.
9. Nominasi voucher (Promo Voucher, Shopee Games Voucher, voucher EDR kampanye) **tidak bisa dibatalkan / hanya bisa tambah kuota** → hitung kuota × nilai sebagai biaya pasti.
10. Stok promo "Tidak Terbatas" pada SKU margin tipis → semua stok terjual harga diskon. Pakai "Atur Batas" + Batas Pembelian.
11. Voucher Diskon Dinamis: penjual tidak mengontrol nilai per pembeli → kecualikan SKU margin <10%.
12. Promo Livestream Affiliate / voucher streamer + komisi AMS = dua potongan pada pesanan yang sama.
13. Promo Toko 180 hari pada harga target lalu "harga normal" dinaikkan → tetap dianggap mark-up bila harga normal tidak pernah dipakai [cek kebijakan].

### Contoh hitung (generik, angka bulat)
Susu UHT 1 pcs Rp15.000, min. beli 2, pembagi 0,78 (potongan 22%), biaya proses Rp1.250.

| Skenario | Harga/pcs | Bersih/pesanan (2 pcs) | Selisih |
|---|---|---|---|
| Tanpa promo | 15.000 | 22.150 | – |
| Promo Toko 5% | 14.250 | 20.980 | −1.170 |
| + Paket Diskon 5% (bertumpuk) | 13.538 | 19.869 | −2.281 |
| + Voucher Toko Rp2.000 | 13.538 | 18.309 | −3.841 |

Rumus: bersih = (harga × qty − voucher_penjual) × pembagi − 1.250. Pelajaran: bila harga sudah dipatok dari target bersih, **setiap** lapis diskon harus dibiayai dari margin di atas target, atau target dinaikkan sejak awal.

---

## 11. Aturan keputusan
- SKU ada di Paket Diskon → Promo Toko pada SKU itu hanya bila kasus terburuk bertumpuk ≥ harga minimum.
- Voucher %: wajib maks. diskon; min. belanja ≥ AOV; batas per pembeli ≤ 1–2 untuk voucher akuisisi.
- Promo Ongkir Toko hanya bila potongan ongkir ≤ margin kontribusi pada min. belanja; selalu pakai Batas Modal.
- FS Toko: harga FS ≥ harga minimum; jangan FS SKU yang akan dinominasikan kampanye/FS Shopee ≤14 hari lagi, kecuali harga kampanye ≤ harga FS × 0,95 memang lolos margin.
- Toko gagal syarat FS Toko → perbaiki metrik (rating, chat, keterlambatan) dulu.
- Bersih < target → TOLAK. Target/HPP kosong → "tidak bisa diputuskan, minta HPP" (`flash-sale` tanpa HPP = TAHAN "HPP kosong: titik impas modal tidak dihitung").
- Voucher Toko: verdict gabungan semua SKU profil (§4); ada voucher penjual aktif → sebut sebagai pengganti, bukan quick win.
- Flash Sale (Shopee/Toko): `promo-cek.js flash-sale` dulu; skenario voucher toko aktif = kasus terburuk [cek].
- Sebelum menyarankan voucher, paket, promo ongkir, berhenti/lanjut free trial, atau target chat: jalankan `scripts/promo-cek.js` (§13) dan tampilkan tabelnya.

---

## 12. Batas, kuota & siapa menanggung (eksplorasi SC 10-12-2026, baca-saja)

Angka dari respons API/form Seller Centre (endpoint disebut). Berlaku untuk semua tipe penjual kecuali disebut; nilai per toko (AOV, kuota broadcast, kriteria FS) **selalu baca ulang**, jangan hardcode.

### 12.1 Batas lintas alat
| Batas | Nilai | Sumber |
|---|---|---|
| Promo aktif per tipe (Promo Toko, Paket, Kombo, voucher, Ikuti Toko, promo livestream) | 1.000 | `discount/active` `max_active_count`, `follow_prize/active`, `streaming_promotion/get_active_counts` |
| Produk / model per promo diskon | 1.000 / 50.000 | `discount/get_shop_whitelist_info` |
| Periode Promo Toko | < 180 hari | `get_seller_discount_period_limit` `max_duration_days`; `ongoing_leeway_days=30` arti [cek] |
| Paket Diskon & Kombo | mulai ≥ 1 jam, durasi 1 jam–184 hari; Paket bertingkat aktif (`multi_tier_toggle`) | `bundle_deal/settings`, `add_on_deal/settings` |
| Kombo Hemat | ≤ 100 produk utama per kombo; durasi hanya bisa dipersingkat | form `/add-on-deal/create` |
| % diskon produk promo umum | `product_rate_limit` 60 (lintas negara 66); Promo Toko 0 | `promotion/threshold` — arti pasti [cek], jangan jadikan aturan keras |

### 12.2 Voucher
| Hal | Nilai | Sumber |
|---|---|---|
| Tipe (`usecase` di `/vouchers/new?usecase=N`) | 1 Toko · 2 Produk · 3 Pembeli Baru · 4 Pembeli Terpilih · 5 Terbatas (hanya "tidak ditampilkan") · 6 Live/Streamer (tanpa kode) · 7 Video/Kreator (tanpa kode); Ikuti Toko `/follow-prize/new`; Diskon Dinamis `/vouchers/smart/new` | form SC |
| Maks. pemakaian per pembeli | ≤ 5 (Toko/Produk/Terbatas/Live/Video); Pembeli Baru/Terpilih/Ikuti Toko = 1× (field tidak ada) | `voucher/config` `max_usage_limit_per_user` |
| AOV toko (`abs`) | Rp **apa adanya** (bukan ×100.000) di `/api/marketing/v3/voucher/config/`; versi v4 `get_voucher_config` memberi angka lain (jendela beda) [cek] → pakai v3 | uji live 11-12-2026 |
| Peringatan sistem | ambang 50% / 150%: `discount_to_min_spend_basket__*`, `discount_difference__*` (vs rekomendasi), `usage_quantity__*` (kuota vs rekomendasi). Tafsiran skill: min. belanja di luar 50–150% AOV → kemungkinan peringatan [cek] | `voucher/config` `direct_voucher_config.threshold` |
| Streamer/kreator per voucher | ≤ 15 | `voucher/config_center` |
| Voucher Ikuti Toko | klaim default ±180 hari, berlaku **7 hari** setelah klaim, nama ≤ 20 | form SC (edu 6967 menyebut 2–90 hari → default ≤ 90, §9) |
| Voucher kampanye | wajib Maks. Diskon; ≤ 20 voucher (12.12); berlaku 7 hari; **12.12 & 1.1 bisa dibatalkan, Serbu Rabu tidak** | `kampanye-subsidi.md`, `get_toggles` `disable_no_limit_in_voucher_submission` |
| Co-Fund | min Rp250.000/sesi, 3 slot, porsi Shopee 50% (Promo XTRA) / 30% | `kampanye-subsidi.md` |

### 12.3 Alat lain
| Alat | Batas & kuota | Sumber |
|---|---|---|
| Flash Sale Toko | toko: rating ≥ 3,5, ≥ 5 penilaian, chat ≥ 50%, telat kirim & batal penjual ≤ 20%, maks 50 produk; produk: stok 1–350 (form) / 5–300 (edu, default §9), diskon 5–99% + harga < terendah 7 hari untuk sebagian kategori (criteria 16), 1–99% lainnya (criteria 21) | `shop_flash_sale/check_shops`, `get_item_criteria` (baca `pair_ids` per toko) |
| Promo Ongkir Toko | nama ≤ 20; ≤ 3 tingkat; potongan naik per tingkat; min. belanja > potongan (sejak 17-01-2024); Batas Modal opsional (hanya bisa ditambah) | form `/shipping/new` |
| Chat Broadcast | kirim 07.00–21.00; ≤ 10 produk + 1 voucher + teks ≤ 250 karakter; tier 1 = 1×/2 minggu, tier 2 = 1×/minggu, tier 3 = 2×/minggu; naik tier: open rate & CTR 15%/30%; penalti block rate 2%; ≤ 10 grup buatan + 4 bawaan | `crm/v2/query_promotion_rights` |
| Hadiah Penilaian | ulasan berkualitas = ≥ 50 karakter + 1 foto + 1 video | `review_prize/get_incentive_setting` |
| Game Toko (Lucky Prize) | 1 token/pembeli/hari; anggaran minimum dari `get_recommend_budget_and_time` (`lowest_budget`, satuan [cek]) | `game/get_game_template_list` |
| Promo Livestream Affiliate | ≤ 100 produk, deskripsi ≤ 200 | form |

### 12.4 Siapa menanggung
| Alat | Klasifikasi | Penanggung |
|---|---|---|
| Promo Toko, Paket, Kombo/Hadiah, FS Toko, Produk Sampel | GRATIS (alat) | Penjual (diskon/HPP hadiah; Paket + ongkir **seluruh** paket bila ada produk "Menanggung Ongkos Kirim") |
| Voucher Toko/Produk/Terbatas/Baru/Terpilih/Ikuti/Live/Video/Dinamis | GRATIS | Penjual (`is_seller_absorbed=true`, `fund_type 2`); Dinamis dibatasi Modal Harian |
| Voucher Co-Fund | SUBSIDI | Patungan penjual + Shopee (`absorbed_by 2`, `co_fund_rule`) |
| "Voucher Toko" di sisi pembeli yang didanai Shopee | SUBSIDI | Shopee (escrow tidak berubah) → cek escrow per pesanan, jangan anggap semua voucher memotong bersih |
| Promo Ongkir Toko | GRATIS (alat) | **Ongkir 100% penjual** |
| Koin Penjual, Hadiah Penilaian | BERBAYAR (1 koin = Rp1) | Penjual |
| Chat Broadcast | GRATIS (kuota) | – |
| Promo Livestream Affiliate, voucher streamer/kreator | GRATIS + KOMISI | Harga khusus/voucher penjual + komisi AMS |
| Free Trial Promo XTRA / XTRA+ | SUBSIDI sementara → otomatis BERBAYAR | 14 hari: Promo XTRA 0%, XTRA+ 4,5% (normal 4,5% maks Rp60rb / 6,5% maks Rp80rb); batch 1–14 Des 2026; berhenti hanya lewat halaman khusus, tanpa opt-out lanjut tarif normal (edu 28568, 16-11-2026); gabung/berhenti Promo XTRA sebelum 17.00 efektif 00.00 besok — berlaku juga untuk trial [cek] |

### 12.5 Ambang Chat Dibalas (untuk `promo-cek chat-recovery`)
- Kesehatan Toko ≥ 70%; Star+ ≥ 60%; pertahanan Star ≥ 55%; syarat FS Toko ≥ 50% (`kesehatan-akun.md`; baca `target_value` dari API bila ada).
- Jendela 30 hari bergulir. Manajemen Chat/Business Insights = s.d. hari ini; Kesehatan Toko = s.d. kemarin; Star = versi mingguan (angka bisa beda). Balasan Asisten AI/FAQ dihitung dibalas → rasio rendah hampir selalu dari chat yang dialihkan ke agen (eksplorasi 10-12-2026).
- Sumber data: `/api/mydata/v2/chat/dashboard/funnel/` & `/trends/` `period=past30days` (`chats_enquired`, `responded_chats`, deret harian `{timestamp, value}` 00.00 WIB; `-1000000` = tidak ada data).

---

## 13. Cara pakai `scripts/promo-cek.js`

Satu CLI, enam subperintah. Opsi biaya sama dengan `harga.js` (`--admin`/`--kategori`, `--gox [--gox-grup]`, `--promo-xtra`/`--promo-xtra-plus`, `--mall`, `--tanggal`, `--kanal`, `--pph22`, `--umk`). Keluaran tabel markdown (`--json` untuk JSON). Verdict per baris + gabungan: **LANJUT** aman · **TAHAN** perlu keputusan/data user · **TOLAK** jangan pasang. Exit 2 bila ada TOLAK (`flash-sale`: bila verdict bukan LANJUT), 1 = input salah. Data toko lokal (offline): `--shop <id>` tanpa `--port` atau `--profil <profil.json>` → target/qty/harga/biaya per SKU dari profil, ledger, dan voucher aktif dari snapshot (`SHOPEE_DATA_DIR`).

| Subperintah | Contoh | Yang dicek |
|---|---|---|
| `voucher` (K4) | `promo-cek.js voucher --kategori "…" --gox --harga 25999 --qty 1 --target 18000 --nominal 5000 --min-belanja 60000 --kuota 100 --anggaran 500000 [--abs 50000 \| --port <p> --shop <id>]` | bersih pada pesanan **terkecil** yang lolos min. belanja; persen tanpa `--maks` = TOLAK; potongan ≥ min. belanja (> 0) = TOLAK; tanpa min. belanja = TAHAN (diizinkan Shopee, muncul pop-up peringatan; eksplorasi 10-12-2026), margin tetap diputuskan cek bersih; per pembeli > 5 = TOLAK (tipe baru/terpilih/ikuti dipaksa 1); kuota × potongan vs `--anggaran`; min. belanja < AOV = TAHAN; `--tak-bisa-batal` (Serbu Rabu dll) = TAHAN + wajib izin; `--cofund-porsi`, `--diskon-pct` (Promo Toko), `--tipe`; `--hadiah koin` = voucher cashback koin (biaya koin dari jumlah bayar akhir, tidak mengurangi basis biaya %). **Mode profil** `--shop <id>|--profil <f> --tipe toko\|ikuti\|terpilih` (Voucher Produk: `--item a:b,..`): kasus terburuk **per SKU**, `sku_gagal`, `rasio_min_aov_pct` (`--abs`, atau AOV snapshot = tren.d30 penjualan ÷ pesanan, `aov_sumber`; tanpa keduanya = TAHAN "isi --abs"), TAHAN bila sudah ada voucher penjual aktif (voucher yang `selesai` < `--pada`/hari ini dibuang; tanpa tanggal selesai diberi label). `--admin/--kategori` menimpa biaya SEMUA SKU (dicatat); `--harga` bersama `--shop` = mode satu SKU (`mode: satu-sku`, hanya AOV snapshot yang dipakai) |
| `flash-sale` | `promo-cek.js flash-sale --jenis shopee\|toko --item <item:model> --shop <id> (--harga-fs 21999 \| --diskon-pct 15) [--pada <tgl sesi>] [--terendah <Rp dari UI>] [--selisih-pct 2]` (tanpa profil: `--harga --target [--hpp]` + opsi biaya) | offline. Bersih di harga FS; ruang diskon & harga FS minimum untuk target; titik impas HPP (bersih = HPP, rugi = TOLAK); syarat harga dari ledger: FS Shopee ≤ terendah 14 hari × (1 − 5%) (HP/tablet 2%, aksesoris [cek]), FS Toko < terendah 7 hari; jendela ledger belum lengkap = TAHAN [cek]; kasus terburuk voucher toko aktif dari snapshot / `--voucher-nominal\|--voucher-persen --voucher-maks --voucher-min` = label [cek] (TAHAN bila < target; voucher cashback koin dihitung sebagai potongan = konservatif, diberi label); tanpa HPP = TAHAN (titik impas tidak dihitung) |
| `paket` (K5) | `promo-cek.js paket … --harga 25999 --target 18000 --tingkat 2:3,3:5 [--jenis persen\|nominal\|harga] [--diskon-pct 5] [--ongkir-paket 9000]` | ≤ 3 tingkat; diskon wajib naik; bersih per tingkat termasuk tumpukan Promo Toko; kolom `diskon_maks_pct` = diskon paket terbesar yang masih ≥ target |
| `ongkir` (K6) | `promo-cek.js ongkir … --harga 25999 --hpp 15000 [--target 18000] --tingkat 60000:10000,120000:20000 --modal 300000 [--berat 6000] [--abs 50000] [--pesanan-hari 5 --hari 7]` | min. belanja > potongan; potongan < margin kontribusi (bersih − HPP×qty, atau − target×qty bila HPP kosong); tingkat naik; ≤ 3; tanpa `--modal` = TAHAN; ≥ 5 kg = TAHAN; `saran_modal` = potongan maks × pesanan/hari × hari |
| `free-trial` (K3) | `promo-cek.js free-trial --omzet-harian 1.000.000 --uplift 15 --margin 12 [--program xtra\|xtra-plus] [--dasar none\|xtra] [--hari-data 9] [--mulai 2026-12-01]` (atau `--harga --hpp` + opsi biaya tanpa program untuk menghitung margin) | laba tambahan `(omzet_trial − omzet_sebelum) × margin` vs **tambahan** biaya setelah trial `omzet_trial × p − omzet_sebelum × p_dasar` (cap diabaikan = terburuk); `uplift_bep_pct = (p − p_dasar)/(m − p)`. **m** = margin kontribusi (bersih − HPP) ÷ harga **setelah biaya dasar yang dikirim** (admin + GOX/program aktif lain lewat opsi biaya), **sebelum** program yang diuji; Promo XTRA/XTRA+ tidak masuk m (`--promo-xtra*` diabaikan saat menghitung margin; biaya dasar xtra dihitung lewat `--dasar`). `--bep-saja` (tanpa data omzet): hanya `margin_pct` & `uplift_bep_pct`, verdict TAHAN (atau TOLAK bila m ≤ p) — ukur uplift ≥ 7 hari lalu jalankan lengkap. `--dasar` = program yang sudah diikuti sebelum trial: default `none` untuk Promo XTRA, `xtra` (4,5%) untuk XTRA+ karena XTRA+ menggantikan Promo XTRA (edu 3489) [cek: tanyakan user bila ragu]; data < 7 hari = TAHAN; tanggal hari terakhir, pengingat H-3, batas berhenti |
| `chat-recovery` (K12) | `promo-cek.js chat-recovery --dibalas 7 --total 12 [--target 70,60,55]` atau `--port <p> --shop <id> [--baru-per-hari 2]` | `x = ceil((t·N − R)/(1 − t))` chat baru berturut yang harus dibalas; mode browser menambah kolom `jendela` = berapa hari sampai chat lama keluar dari jendela 30 hari (dengan N chat baru/hari semua dibalas) |

Mode browser (`--port --shop`; `--shop` saja = offline) hanya membaca (`voucher/config`, chat `funnel`/`trends`), guard shop_id, jeda ≥ 3 dtk, maks 5 request, snapshot ke `shopee-data/<shop_id>/promo-cek-voucher|promo-cek-chat/<tanggal>.json` (hanya angka, tanpa data pembeli). Tidak ada yang dipasang/diubah: semua promo dibuat user lewat UI setelah setuju.
