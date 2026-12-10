# Biaya penjual Shopee Indonesia & rumus harga

as_of: 10-12-2026 · sumber utama: Edu Penjual `seller.shopee.co.id/edu/article/<id>` (ID & tanggal artikel ditulis per bagian). Semua persen sudah termasuk PPN. Tanda **[cek]** = sekunder/bertentangan/belum terverifikasi.

Kalkulator skill: `scripts/harga.js` · tabel tarif mesin: `data/tarif.json` (dipelihara terpisah; angka di file ini adalah rujukan manusia, `tarif.json` yang dipakai skrip). Bila keduanya beda, percayai artikel edu terbaru lalu perbarui keduanya.

## 1. Ringkasan komponen
as_of 01-12-2026 · edu 3489

| Komponen | Wajib? | Besaran | Batas maks | Dikenakan pada |
|---|---|---|---|---|
| Biaya Administrasi | Wajib | 2,5–10% per kategori (Non-Mall); 2,5–11,7% (Mall) | Tidak ada | Semua pesanan selesai |
| Biaya Pembayaran Mall | Wajib (Mall) | 1,8% | Rp50.000/kuantitas | Pesanan Mall |
| Biaya Proses Pesanan | Wajib | Rp1.250 per pesanan selesai | – | Semua tipe penjual |
| PPh 22 | Wajib kecuali dikecualikan | 0,5% × DPP | – | Transaksi sejak 2-10-2026 |
| Gratis Ongkir XTRA (GOX) | Opsional | 1,5–11% biasa / 3,5–13% ukuran khusus | Rp60.000 / Rp80.000 per kuantitas | Semua pesanan selesai peserta |
| Promo XTRA | Opsional | 4,5% | Rp60.000/kuantitas | Semua pesanan selesai peserta |
| Promo XTRA+ | Opsional | 6,5% (menggantikan Promo XTRA) | Rp80.000/kuantitas | idem |
| Shopee Live XTRA | Opsional | 3%, atau 2% bila ikut Promo XTRA/XTRA+ | Rp20.000/kuantitas | Hanya pesanan dari Live |
| Shopee Video XTRA | Opsional | 3%, atau 2% bila ikut Promo XTRA/XTRA+ | Rp20.000/kuantitas | Hanya pesanan dari Video |
| SPayLater XTRA 0% | Opsional | 2,5% (tenor 3 bln) / 4,0% (6 bln) | – | Hanya pesanan SPayLater |
| Biaya Layanan Pre-Order | Opsional | 3% | – | Pesanan PO (kecuali kategori tertentu; produk baru 30 hari & PO via Live dibebaskan) |
| Total tanpa program opsional | – | Non-Mall (2,5–10%) + Rp1.250 · Mall (4,3–13,5%) + Rp1.250 | – | – |
| Total semua opsional + PO | – | Non-Mall (11–25,5%) + Rp1.250 · Mall (12,8–29%) + Rp1.250 | – | – |

**Basis biaya %**: (Harga Asli Produk − Diskon Produk dan/atau Voucher yang **ditanggung penjual**). Tidak dikenakan ke ongkir (edu 3489). Voucher/koin yang dibiayai Shopee tidak disebut mengurangi basis (tersirat, [cek]). Verifikasi sekali dengan rincian penghasilan satu pesanan nyata yang memakai voucher penjual [cek].

## 2. Biaya Administrasi per kategori
as_of 16-11-2026 · edu 15965, 7187

- Kolom resmi berjudul "Non Star, Star/Star+" → **Non-Star = Star = Star+** (persen sama). Mall memakai tabel sendiri.
- `*` = admin final 10% sudah 20% lebih rendah dari admin dasar 12,5%.
- Cara baca tabel edu: sel ber-rowspan; persen tercetak di **baris pertama** sebuah grup dan berlaku untuk baris di bawahnya sampai muncul angka baru.

| Kategori (Non-Mall) | Admin |
|---|---|
| Makanan Ringan (biskuit, keripik, kacang); Aksesoris HP; Kaos kaki; Jam tangan; Kelistrikan; sebagian Perlengkapan Rumah (pertukangan, dekorasi, peralatan makan, dapur) | 10,00%* |
| Permen & cokelat; makanan kaleng; Minuman (kopi, teh, air mineral, minuman bubuk); Hampers; Makanan & Minuman Lainnya; Powerbank/smartwatch; Lampu | 9,50% |
| Makanan Instan (mi & pasta instan, nasi/bubur instan, siap saji); Roti & Kue; Popok; Sepatu; Tas; Fashion Muslim; Speaker; Detergen/pembersih/tisu | 9,00% |
| Susu & Olahan (segar, UHT, kental manis, bubuk, yoghurt, krimer, mentega, keju); Pakaian pria & wanita; Perawatan & Kecantikan (seluruh grup); Ibu & Bayi Lainnya | 8,25% |
| Bahan Pokok (beras, mi kering, biji-bijian); Kebutuhan Memasak (minyak, gula, garam, kecap, bumbu); Bahan Baking; Makanan Segar & Beku; Menu Sarapan; Es Krim; Susu Formula & Makanan Bayi; Laptop/monitor/komponen PC | 6,75% |
| Telur; Vitamin bayi; Mesin cuci, AC, kipas angin | 6,50% |
| Handphone & Tablet; peralatan listrik kecil & dapur elektrik; TV; Desktop PC | 5,25% |
| Logam mulia & perhiasan berharga | 4,25% |
| Aksesoris interior mobil & motor; Mobil/Sepeda Motor; E-Money | 2,50% |

Kategori yang tidak tercantum: buka edu 15965 (cari subkategori persis) atau Kalkulator Biaya. Pemetaan beberapa grup panjang (rumah tangga, fashion) confidence sedang [cek].

### Mall
as_of 01-12-2026 · edu 3489, 15965, 6756 (23-07-2026)

| Kategori Makanan & Minuman (Mall) | Admin Mall |
|---|---|
| Kalengan, Makanan Ringan, Menu Sarapan, Minuman, Roti, Hampers, Susu & Olahan, Lainnya | 10,20% |
| Makanan Segar & Beku olahan | 9,95% |
| Es Krim, Bumbu/Kaldu Instan, Mi & Pasta Instan / Makanan Instan, Tahu | 7,20% |
| Bahan Baking, Bahan Pokok, Kebutuhan Memasak, Makanan Segar, Telur | 6,20% |

Rentang admin Mall seluruh kategori: 11,70 / 10,45 / 10,20 / 9,95 / 7,70 / 7,20 / 6,20 / 4,70 / 4,20 / 3,20 / 2,50%. Kecantikan Mall 9,95%. **Plus Biaya Pembayaran Mall 1,8%** (maks Rp50.000/kuantitas).

## 3. Gratis Ongkir XTRA (GOX)
as_of 03-12-2026 · edu 27684 (01-12-2026), 7216 (03-12-2026)

**Ukuran khusus** = berat ≥5 kg **ATAU** salah satu sisi (P/L/T) ≥60 cm **ATAU** volume ≥20.000 cm³. Selain itu = ukuran biasa. Ukur dimensi paket nyata: volume ≥20.000 cm³ tetap "khusus" walau <5 kg.

| Grup | Biasa s.d. 30-11-2026 | Khusus lama | **Biasa mulai 1-12-2026** | **Khusus mulai 1-12-2026** |
|---|---|---|---|---|
| A | 1,00% | 2,50% | 1,50% | 3,50% |
| B | 2,00% | 3,50% | 5,00% | 7,00% |
| C | 3,50% | 5,00% | 6,50% | 8,50% |
| D | 5,50% | 7,00% | 8,50% | 10,50% |
| E | 6,00% | 7,50% | 9,00% | 11,00% |
| F | 6,50% | 8,00% | 9,50% | 11,50% |
| G | 7,50% | 9,00% | 10,50% | 12,50% |
| H | 8,00% | 9,50% | 11,00% | 13,00% |
| Maks/kuantitas | Rp40.000 | Rp60.000 | **Rp60.000** | **Rp80.000** |

- Tarif baru berlaku **1-12-2026 untuk Non-Mall** (Non-Star, Star, Star+) dan **1-1-2027 untuk Mall**.
- Dikenakan ke **semua** pesanan selesai peserta, pakai voucher GOX atau tidak. Edu 3489 masih menulis cap Rp40rb/Rp60rb (teks lama); 27684 & halaman Pengelolaan Program memakai Rp60rb/Rp80rb → pakai yang baru.

| Kategori (grup baru) | Grup |
|---|---|
| Seluruh Makanan & Minuman (bahan pokok, kebutuhan memasak, mi instan, susu, makanan ringan, beku, minuman) — lama E | F |
| Ibu & Bayi (termasuk susu formula, popok); Pakaian wanita; Fashion Muslim; Perawatan & Kecantikan; Kesehatan [cek] | E |
| Pakaian pria; Furniture, kamar tidur, lampu | F |
| Sepatu; Kaos kaki/stocking | G |
| Tas, jam tangan, koper; Mainan bayi; Perawatan rumah (ember, detergen, pelembut, kain pel) | H |
| Aksesoris HP; Audio; peralatan listrik besar & kecil; TV | D |
| Logam mulia & perhiasan | C |
| Kamera; Komponen PC | B |
| Handphone, Tablet; Laptop, Desktop, Monitor | A |

### Diskon GOX untuk pengguna iklan (Promo Khusus Pengguna Iklan / Hemat Biaya Layanan GOX)
as_of 11-09-2026 · edu 27370

- Syarat mulai 1-12-2026 (Non-Mall) / 1-1-2027 (Mall): **Biaya Iklan Bersih ≥4% dari penjualan 30 hari terakhir** (sebelumnya ≥3%). Ambang 0,5% bila ≥50% penjualan dari HP, tablet, laptop, desktop, monitor, logam mulia, perhiasan.
- Biaya Iklan Bersih = biaya iklan (CPC + CPM) − bonus saldo iklan − bonus saldo dari Proteksi ROAS. Progres terlihat di `/portal/marketing/pas/fee-waiver-program`.

| Grup | Biasa: normal → pengguna iklan | Khusus: normal → pengguna iklan |
|---|---|---|
| A | 1,5 → 1,0 | 3,5 → 3,0 |
| B | 5,0 → 4,5 | 7,0 → 6,5 |
| C | 6,5 → 5,0 | 8,5 → 7,0 |
| D | 8,5 → 7,0 | 10,5 → 9,0 |
| E | 9,0 → 7,5 | 11,0 → 9,5 |
| F | 9,5 → 8,0 | 11,5 → 10,0 |
| G | 10,5 → 8,5 | 12,5 → 10,5 |
| H | 11,0 → 9,0 | 13,0 → 11,0 |

Aturan pakai: iklan 4% demi hemat ±1,5 poin GOX = rugi bersih ±2,5% omzet **kecuali** iklan itu sendiri sudah mencapai ROAS ≥ BEP. Ikut hanya bila iklan sudah untung.

## 4. Promo XTRA, Promo XTRA+, Free Trial
as_of 16-11-2026 · edu 18196 (20-10-2026), 28568 (16-11-2026), 3489

| Program | Biaya | Cap/kuantitas | Catatan |
|---|---|---|---|
| Promo XTRA | 4,5% | Rp60.000 | Terbuka untuk Non-Star, Star/Star+, Mall. Syarat: toko aktif & ada pesanan 7 hari terakhir, tidak Mode Libur, tanpa pesanan tidak wajar. Gabung/berhenti diproses ≤2 hari kalender (sebelum 17.00 → efektif besok 00.00) |
| Promo XTRA+ | 6,5% | Rp80.000 | Voucher s.d. 3% lebih besar dari Promo XTRA, s.d. 6% lebih besar untuk ShopeeVIP; Serbu Rabu XTRA+ |
| Free Trial Promo XTRA | 0% selama 14 hari | – | Daftar/berhenti **hanya** lewat halaman khusus; tidak berhenti = otomatis lanjut tarif normal. Batch Des 2026: 1–14 Des |
| Free Trial Promo XTRA+ | 4,5% selama 14 hari | – | idem |

Skema voucher Promo XTRA (sejak 29-8-2025): diskon 5–12%, min. belanja Rp30rb–100rb, maks diskon Rp100rb–1 jt; fashion 12–20%, kecantikan 15%.

## 5. Shopee Live XTRA & Video XTRA
as_of 16-11-2026 · edu 19969 (10-11-2026), 26718 (16-11-2026), 3489

- 3% (2% bila ikut Promo XTRA/XTRA+), cap Rp20.000/kuantitas.
- Hanya pesanan dari sesi Live / Shopee Video — termasuk produk Anda yang terjual di live/video penjual lain atau affiliate. Dikenakan walau voucher tidak dipakai. Kategori yang dikecualikan dari voucher tidak dikenai.
- Daftar sebelum 17.00 WIB, efektif 00.00 (≤2 hari kalender).
- Layak bila (tambahan pesanan dari voucher) × laba/pesanan > 2–3% × omzet kanal itu.

## 6. Biaya Proses Pesanan
as_of 16-11-2026 · edu 25787

- **Rp1.250 per pesanan selesai** (pesanan dibuat sejak 20-7-2025), semua tipe penjual, sudah termasuk PPN.
- Dialokasikan per produk **proporsional** terhadap harga penjualan (setelah diskon/voucher penjual). Retur sebagian → hanya untuk produk yang tidak diretur.
- Terlihat di Laporan Penghasilan, kolom "Seller Order Processing Fee".
- Pesanan 1 SKU: porsi per pcs = 1.250 / qty. Keranjang campur: porsi SKU = 1.250 × (nilai SKU / nilai pesanan).
- Efek: SKU murah sangat terpukul (Rp1.250 dari Rp5.000 = 25%) → pakai Min. Jumlah Pembelian, Harga Grosir, Paket Diskon.

## 7. PPh Pasal 22 (PMK 37/2025)
as_of 04-12-2026 · edu 27810 (04-12-2026), 28061 (08-08-2026); siaran pers DJP SP-23/2026

| Hal | Isi |
|---|---|
| Tarif | 0,5% × DPP (harga di tagihan − penyesuaian penjual). Penjual PKP: DPP = nilai/1,11 |
| Mulai | Pemungutan resmi 1-10-2026; Shopee memungut atas transaksi **dibuat sejak 2-10-2026 00.00 WIB**. (Sempat dihentikan 6-8-2026; transaksi 1–5 Agu dikembalikan) |
| Bebas pungut | Orang pribadi dengan omzet ≤Rp500 jt/tahun **selama** Surat Pernyataan Omzet (format Shopee) sudah diupload. Omzet acuan = tahun pajak sebelumnya |
| Badan usaha (PT/CV) | Tetap dipungut kecuali punya SKB PPh 22 |
| Upload | SC: Toko > Profil Toko > tab Data Diri · App: Beranda > Keuangan > Data Penghasilan |
| Reset | Ganti NIK/NPWP → dokumen pengecualian ter-reset, upload ulang |
| Cara cek | Rincian penghasilan satu pesanan setelah 2-10-2026; jangan asumsikan 0% tanpa bukti |

## 8. Insentif 50% Biaya Administrasi UMK
as_of 28-10-2026 · edu 28672; Permen UMKM No. 3/2026

- Mulai **13-11-2026**: admin ×0,5 untuk Penjual UMK yang tokonya terverifikasi **100% menjual produk dalam negeri**. Hanya komponen admin (bukan GOX, Promo XTRA, Rp1.250).
- Alur: daftar di aplikasi SAPA UMKM (NIB, NIK, KBLI, username toko, daftar SKU) → isi Formulir Verifikasi Produksi Dalam Negeri dari Shopee ≤3 hari → verifikasi ≤10 hari kalender → insentif berlaku ≤15 hari setelah disetujui. Ditolak → ajukan lagi pekan berikutnya.
- Tidak berlaku: **pangan olahan siap saji** dan elektronik produksi dalam negeri. Nama pemilik toko = nama rekening bank.
- Skala UMK (PP 7/2021): Mikro modal ≤Rp1 M atau penjualan ≤Rp2 M/tahun; Kecil modal Rp1–5 M atau penjualan Rp2–15 M [cek, sekunder].

## 9. Biaya lain yang memengaruhi bersih

| Biaya | Besaran | Sumber |
|---|---|---|
| Komisi affiliate (AMS) | % komisi × total bayar pembeli setelah voucher × 1,11 (PPN); hanya pesanan affiliate; pesanan tidak langsung 50% | edu 11241 (24-09-2026) |
| Saldo iklan | Nominal + PPN 11%, tidak bisa refund | edu 17268 (21-08-2026) |
| Isi Saldo Otomatis dari Penghasilan | ≥1% penghasilan per pesanan, tidak kembali walau retur ("Ads Escrow Top Up Fee") | iklan.shopee.co.id/learn 570/2191 |
| Promo Ongkir Toko, voucher & diskon penjual | 100% penjual | edu 6854, 6972 |
| Hemat Biaya Kirim | Rp170/pesanan [cek, sekunder]; edu 16055 hanya menyebut sebagai biaya lainnya | edu 16055 |
| Asuransi Pengiriman | per paket [cek tarif] | Kalkulator Biaya |

## 10. Rumus harga

```
Σ%       = admin% + GOX% + PromoXTRA% [+ Live/VideoXTRA%] [+ komisiAMS% × 1,11] [+ PreOrder%]
pembagi  = 1 − Σ%
harga/pcs = ceil_100( (target_bersih_per_pcs + 1.250 / qty_per_pesanan) / pembagi ) − 1
bersih/pcs = harga × (1 − Σ%) − 1.250 / qty_per_pesanan
```

- `ceil_100` = bulatkan ke atas ke kelipatan 100, lalu −1 (akhiran …99). Bila hasil bagi tepat kelipatan 100, −1 membuat bersih kurang <Rp1 dari target; abaikan atau naikkan 100.
- `qty_per_pesanan` = Min. Jumlah Pembelian (atau qty paket). Masukkan hanya program yang benar-benar diikuti toko (cek Pengelolaan Program Saya).
- **Cap per kuantitas**: biaya program = min(persen × harga_setelah_diskon_penjual_per_unit, cap) × qty. Jika cap terkena, rumus pembagi terlalu konservatif; hitung biaya program sebagai nominal tetap. Admin **tidak** punya cap.
- **Dengan diskon/voucher penjual**: bersih_pesanan = (Σ harga×qty × (1−d_toko) × (1−d_paket) − voucher_penjual) × (1 − Σ%) − 1.250 − ongkir_Promo_Ongkir_Toko − koin. Promo Toko + Paket Diskon **bertumpuk** (edu 16374).
- Harga minimum aman untuk Nominasi Pintar/kampanye = harga yang bersihnya masih ≥ target setelah semua potongan di atas.
- ROAS impas (BEP) = harga ÷ (harga × pembagi − 1.250/qty − HPP).
- PPh 22 0,5% ditambahkan ke Σ% bila toko tidak dikecualikan.

### Contoh 1 — susu UHT 189 ml, min. beli 2 pcs, toko ikut GOX + Promo XTRA
- Admin Susu & Olahan 8,25% + GOX F biasa 9,5% + Promo XTRA 4,5% = Σ 22,25% → pembagi 0,7775. Target bersih Rp9.000/pcs.
- (9.000 + 1.250/2) / 0,7775 = 9.625 / 0,7775 = 12.379,4 → ceil_100 = 12.400 → **Rp12.399/pcs** (Rp24.798/pesanan).
- Cek: 12.399 × 0,7775 − 625 = **Rp9.015/pcs** ≥ target. Cap tidak terkena (GOX 9,5% × 12.399 ≈ Rp1.178 < Rp60.000).
- Bila ditambah Promo Toko 5%: harga 11.779 → bersih 11.779 × 0,7775 − 625 ≈ Rp8.533/pcs (di bawah target). Diskon penjual harus sudah dihitung dalam target.

### Contoh 2 — minyak goreng 2 L isi 6 (1 karton, >5 kg = ukuran khusus), qty 1, toko hanya ikut GOX
- Admin Kebutuhan Memasak 6,75% + GOX F khusus 11,5% = Σ 18,25% → pembagi 0,8175. Target bersih Rp200.000/karton.
- (200.000 + 1.250) / 0,8175 = 246.177,1 → ceil_100 = 246.200 → **Rp246.199**.
- Cek: 246.199 × 0,8175 − 1.250 = **Rp200.018** ≥ target. Cap: GOX 11,5% × 246.199 ≈ Rp28.313 < Rp80.000, tidak terkena.

### Catatan cap (barang mahal)
HP Rp3.000.000 ikut Promo XTRA: 4,5% × 3.000.000 = Rp135.000 → kena cap **Rp60.000** (efektif 2%). Untuk barang di atas ±Rp1,33 jt, Promo XTRA efektif lebih murah dari 4,5%.

## 11. Konflik & hal yang perlu dicek

| # | Hal | Status |
|---|---|---|
| 1 | Cap GOX: edu 3489 (Rp40rb/60rb) vs 27684 & Program Saya (Rp60rb/80rb) | Pakai Rp60rb/80rb |
| 2 | Basis biaya saat voucher penjual dipakai | Resmi: setelah voucher penjual (3489); verifikasi 1 pesanan nyata [cek] |
| 3 | Grup GOX kategori Kesehatan/obat (E) | [cek] di edu 7216 |
| 4 | Hemat Biaya Kirim Rp170/pesanan | [cek] sumber sekunder |
| 5 | Masa bebas biaya penjual baru (50 pesanan/180 hari) | [cek] sumber sekunder |
| 6 | Persentase admin final selalu cek ulang di Kalkulator Biaya (`/portal/finance/profit-calculator`, butuh verifikasi password pemilik) | – |
