# Klasifikasi fitur Seller Centre Shopee Indonesia

as_of: 10-12-2026 (§0 & §12: 11-12-2026) · sumber: eksplorasi Seller Centre read-only + artikel Edu Penjual (`seller.shopee.co.id/edu/article/<id>`, ID ditulis per baris). Path relatif ke `https://seller.shopee.co.id`. Tanda **[cek]** = sumber sekunder, data bertentangan, atau belum terverifikasi di artikel resmi.

Biaya wajib (Biaya Administrasi, Biaya Proses Pesanan Rp1.250, Biaya Pembayaran Mall, PPh 22) bukan fitur, lihat `biaya.md`.

## Label

| Label | Arti | Efek ke margin |
|---|---|---|
| GRATIS | Tanpa biaya langsung | Nol (hanya waktu) |
| DISKON-PENJUAL | Alatnya gratis, tetapi diskon/voucher/ongkir ditanggung penjual | Turun sebesar diskon yang terpakai |
| POTONGAN-BIAYA-LAYANAN | Program opsional yang memotong % dari setiap pesanan selesai (GOX, Promo XTRA, dll.) | Mengecilkan pembagi di rumus harga |
| SUBSIDI-SHOPEE | Shopee atau pemerintah ikut menanggung diskon/biaya | Positif, sering dengan syarat |
| KOMISI | Bayar per hasil, hanya pesanan selesai (affiliate) | % per pesanan dari kanal itu saja |
| BERBAYAR | Bayar di muka (saldo iklan, koin, paket, pinjaman) | Kas keluar dulu, hasil belum pasti |
| INFO | Berita, edukasi, sumber data | Nol |

Gabungan ditulis dengan `+` (mis. DISKON-PENJUAL+SUBSIDI-SHOPEE).

## 0. Label aksi (laporan & `next-actions.js`)
as_of 11-12-2026 · sumber: §6/§7 tiap catatan eksplorasi 10-12-2026 (`research/eksplorasi/*.md` di repo pengembang)

Setiap aksi yang disarankan memakai satu dari empat label ringkas. Pemetaan dari label rinci di atas:

| Label aksi | Label rinci yang masuk | Arti untuk keputusan |
|---|---|---|
| **GRATIS** | GRATIS, DISKON-PENJUAL, INFO | Tanpa biaya ke Shopee. DISKON-PENJUAL tetap menggerus margin → hitung dulu (`promo-cek.js`, `harga.js --ruang`) |
| **SUBSIDI** | SUBSIDI-SHOPEE (+ insentif pemerintah) | Shopee/pemerintah ikut menanggung; sering bersyarat (Promo XTRA, saldo iklan, batas H-1) |
| **KOMISI** | KOMISI, POTONGAN-BIAYA-LAYANAN | % per pesanan selesai saja (AMS, GOX, Promo XTRA, Live/Video XTRA); turunkan pembagi harga |
| **BERBAYAR** | BERBAYAR | Kas keluar di muka (saldo iklan + PPN 11%, koin, sampel, slot/paket berbayar) → wajib ROI/preflight |

Gabungan (mis. DISKON-PENJUAL+SUBSIDI-SHOPEE) diberi label sesuai tingkat tertinggi yang membebani penjual: BERBAYAR > KOMISI > GRATIS, kecuali bagian Shopee jelas (Co-Fund `absorbed_by 2`) → SUBSIDI.

## 1. Operasional (pesanan & pengiriman)
as_of 10-12-2026 · edu 7093 (02-11-2026), 7094 (14-10-2026), 26901 (12-10-2026), 28875

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Pesanan Saya | `/portal/sale/order` | GRATIS | – | Pantau pesanan; filter "Perlu Dicetak" untuk Instant | Tidak dikirim s.d. hari ke-4 (Reguler) / ke-3 (Next/Same/Instant) → batal otomatis, masuk NFR (7094) |
| Pengiriman Massal (cetak label, Input Resi Massal, pickup massal) | `/portal/sale/mass/ship` | GRATIS | – | Kirim cepat saat kampanye | – |
| Serah Terima | `/portal/sale/handover` | GRATIS | – | Pantau pickup/antar counter | Resi diatur tapi paket tak di-pickup 2 hari (Reguler) / 1 hari (Next/Same/Instant) setelah batas → batal (7094) |
| Pengembalian/Pembatalan | `/portal/sale/returnrefundcancel` | GRATIS | Dana kembali/kompensasi bisa memotong penghasilan | Jaga tingkat pesanan tidak terselesaikan | Banding wajib alasan & bukti jelas (edu 24725); simpan video packing barang rapuh |
| Jasa Kirim (Instant, Instant Prioritas, Reguler, Hemat/Kargo, Same Day, Next Day, COD) | `/portal/all-settings/shipping/shipping-channel` | GRATIS | Ongkir dibayar pembeli; subsidi ongkir lewat GOX | Lebih banyak kurir & COD = lebih banyak pilihan checkout & filter pencarian | Kargo min. 3 kg, tanpa COD. Sejak 1-9-2026 Instant dipecah jadi Instant + Instant Prioritas dan diaktifkan per produk |
| Masa pengemasan Instant/IP | idem | GRATIS | – | Konversi pembeli yang butuh cepat | Atur kirim ≤1 jam (Instant) / ≤45 menit (IP); Reguler: pesanan <12.00 dikirim hari kerja yang sama (7093). Sabtu dihitung untuk Star/Star+ sejak 1-3-2026, Mall sejak 1-5-2026 |
| Cari Kurir Otomatis / Waktu Pengemasan | idem | GRATIS | – | Kurangi risiko telat Instant | 0–30 menit; tidak untuk Pre-Order & Dikelola Shopee (26901) |
| Jeda Pesanan Instant | idem | GRATIS | – | Rem saat kapasitas penuh | Kuota jeda 2 jam [cek] |
| Jam Operasional | `/portal/all-settings/shipping/preferred-pickup-time` | GRATIS | – | Jam lebih panjang = jendela pesanan Instant lebih lebar | Min. 5 hari kerja, Sen–Sab wajib, ≥4 jam/hari, antara 09.00–23.00 |
| Ambil di Tempat (SPX / Indopaket) | Jasa Kirim | GRATIS | Pembeli, ongkir lebih murah | Opsi hemat bagi pembeli | – |
| Cetak Thermal / Dokumen Pengiriman | `/portal/all-settings/shipping/shipping-document` | GRATIS | – | Label A6 lebih cepat | – |
| Pesanan Gabungan | Pengiriman Massal | GRATIS | – | Hemat kemasan | Efek ke biaya proses Rp1.250 [cek] |
| Asuransi Pengiriman | Pengaturan > Pengiriman; Produk Keuangan `/uc/financial_products` | BERBAYAR | Penjual, per paket (tarif [cek]) | Lindungi barang rapuh/mahal | Cek kelayakan toko di halaman |
| Mode Libur | `/portal/all-settings/vacation-mode` | GRATIS | – | Cegah batal saat tidak bisa kirim | Saat aktif tidak bisa ikut Promo XTRA, Flash Sale, banyak kampanye |
| Banding Keterlambatan | `/portal/accounthealth/lsr` | GRATIS | – | Hapus keterlambatan akibat kurir | ≤14 hari kalender (7093) |
| Dikelola Shopee | – [cek] | POTONGAN-BIAYA-LAYANAN+SUBSIDI-SHOPEE | Biaya layanan program [cek]; gratis 3 bulan untuk penjual produk lokal (edu 28100) | Label Ngebut, stok di gudang Shopee | Syarat [cek] |
| Program Ngebut | otomatis | GRATIS | Tanpa biaya tambahan | Label garansi tiba 1–2 hari | Hanya Dikelola Shopee / Pengiriman Kilat; tidak berlaku saat promo puncak & Gajian (28875) |
| Hemat Biaya Kirim | Kalkulator Biaya > Biaya Lainnya | BERBAYAR (opsional, per pesanan; eksplorasi 10-12-2026) | Rp170/pesanan [cek, sekunder]; 0 pada 7 sampel rincian penghasilan | – | Disebut di edu 16055 tanpa angka |
| Logistics+ / Fulfillment (SFI, ORS) | `/portal/all-settings/shipping/sfi/detail` | BERBAYAR [cek] | – | – | Tidak tersedia untuk semua toko |

## 2. Produk
as_of 10-12-2026 · edu 26561, 16401, 21341, 28185, 28137, 4520, 20729, 13251, 5431 (17-03-2026), 28064 (10-08-2026)

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Produk Saya / Tambah Produk | `/portal/product/list/live/all`, `/portal/product/new` | GRATIS | – | Listing lengkap = ranking & konversi | Harga jauh dari pasar = spam harga, diblokir |
| Upload Massal | `/portal/product/import/upload` | GRATIS | – | Upload cepat; sering jadi Misi Penjual | – |
| Standar Produk Shopee (SSP) | `/portal/standard-product/my-stand-products` | GRATIS | – | Exposure naik, mudah direkomendasikan | Kategori/atribut terkunci; "Info Utama Berubah" wajib ditinjau 7 hari; batal SSP bisa turunkan posisi (26561) |
| Manajemen Merek & Izin Penggunaan Merek | `/portal/brand/registrations` | GRATIS | – | Merek masuk database, syarat Mall/100% Ori | Hasil ≤5 hari kerja; gagal → "Tidak ada merek" (16401) |
| Optimasi AI (foto, nama, rincian, Poin Utama Penjualan), Pembuat Foto AI, Poster AI | `/portal/product-ai-optimiser-v2` | GRATIS | – | Foto & poin jual lebih baik, dipakai juga oleh AI chat | Periksa ulang hasil AI; konten AI di Video wajib label (edu 27618) |
| Optimasi Produk (saran otomatis) | Produk Saya > Pengaturan Produk | GRATIS | – | Rekomendasi panduan ukuran dll. | Diterapkan otomatis setelah 7 hari bila tidak ditolak (21341) |
| Produk Potensial | `/portal/product-opportunity-v2/list` | GRATIS | – | Ide SKU: "Penjualan Terbaik" (permintaan & persaingan tinggi) vs "Kompetitor Sedikit" | Bertahap (28185) |
| Kalkulator Biaya | `/portal/finance/profit-calculator` | GRATIS | – | Cek biaya & margin resmi per produk | Butuh verifikasi password oleh pemilik (28137) |
| Pelanggaran Produk, Banding Massal, Upload Lisensi | `/portal/product/list/violation/banned` | GRATIS | – | Pulihkan produk diturunkan/diblokir | Pelanggaran berat = poin penalti |
| Naikkan Produk | Produk Saya | GRATIS | – | Naik ke urutan "Terbaru" | 5 slot, jeda 4 jam (4520) |
| Perbaiki Produk Baru | Produk Saya > filter | GRATIS | – | Produk ≤30 hari dinaikkan otomatis setelah misi harga/stok/info selesai | Star/Star+/Mall atau batal+retur <5% & rating >4,0 (20729) |
| Harga Grosir | Produk > Informasi Penjualan | DISKON-PENJUAL | Penjual (harga per tingkat) | Sebar Rp1.250/pesanan ke banyak pcs; pembeli stok bulanan | Semua variasi harus berharga sama; tak bisa diubah saat promo/Mode Libur (5431) |
| Min. Jumlah Pembelian | idem | GRATIS | – | Wajib untuk SKU murah (< ±Rp20rb) | Tidak berlaku di Paket/Kombo; tak bisa diubah saat ikut promo (13251) |
| Pre-Order | idem | POTONGAN-BIAYA-LAYANAN | 3% (lihat `biaya.md`) | Jual stok yang belum ada | PO >20% produk → pembatasan jumlah produk |
| Pengingat Stok Menipis / halaman Restock | Produk Saya | GRATIS | – | Cegah batal "stok habis" (masuk NFR) | – |
| Brand IP Portal | – | GRATIS | – | Lapor pelanggaran merek | Untuk pemilik merek (28100) |

## 3. Alat promo toko (Pusat Promosi `/portal/marketing`)
as_of 10-12-2026 · edu 6874, 11936, 16374, 6945, 6972 (02-06-2026), 16176, 6967, 26883, 6997, 17232 (17-03-2026), 6854, 14432, 7000, 14053, 5301; help 74745

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Promo Toko (harga coret) | `/portal/marketing/list/discount` | DISKON-PENJUAL | Penjual, % diskon | Label promo di pencarian | 1 jam–180 hari; tak bisa diperpanjang; stok promosi tak bisa diubah setelah simpan. **Bertumpuk dengan Paket Diskon** (16374) |
| Paket Diskon | `/portal/marketing/bundle/list` | DISKON-PENJUAL | Penjual | Naikkan qty/pesanan → biaya proses per pcs turun | Maks 3 tingkat (hanya saat dibuat); 1 jasa kirim sama; produk termahal yang kena harga paket |
| Kombo Hemat | `/portal/marketing/add-on-deal/list` | DISKON-PENJUAL | Penjual (diskon produk tambahan) | Cross-sell, cuci stok lambat | ≤90 hari (edu) vs ±184 hari (form) [cek]; produk utama tak boleh di Paket Diskon periode sama |
| Hadiah dengan Min. Belanja | idem (tipe Kombo) | DISKON-PENJUAL | Penjual (barang hadiah) | Naikkan AOV | 1 hadiah/pesanan; hadiah menambah berat & ongkir |
| Voucher Toko / Voucher Produk | `/portal/marketing/vouchers/list` | DISKON-PENJUAL | Penjual, saat dipakai | Konversi & AOV (pakai min. belanja) | 1 voucher penjual per checkout; maks 5×/pembeli; voucher % wajib maks. diskon; kode ≤5 karakter (6972) |
| Voucher Pembeli Baru / Pembeli Terpilih (repeat) | idem | DISKON-PENJUAL | Penjual | Akuisisi & repeat order ke-2/ke-3 | Sekali pakai per pembeli, tak bisa digabung (16176) |
| Voucher Ikuti Toko | `/portal/marketing/follow-prize/list` | DISKON-PENJUAL | Penjual | Tambah pengikut → kuota Broadcast naik (2× pengikut) | 1 aktif; 2–90 hari (edu) vs ±180 hari (form) [cek]; dipakai ≤7 hari (6967) |
| Voucher eksklusif chat / Voucher Terbatas | Voucher, tampilan "Tidak ditampilkan" | DISKON-PENJUAL | Penjual | Untuk broadcast/chat ke pembeli lama | Hanya lewat kode |
| Voucher Live / Video / Khusus Streamer / Kreator | Voucher | DISKON-PENJUAL | Penjual | Konversi kanal konten | Hanya produk di keranjang Live/Video/streamer (19879) |
| Voucher Cashback Koin | Voucher, jenis hadiah | DISKON-PENJUAL | Penjual (100 koin = Rp100) | Repeat tanpa menurunkan harga coret | Ongkir tidak dihitung; koin kembali bila retur (6972) |
| Voucher Diskon Dinamis | `/portal/marketing/vouchers/smart/list` | DISKON-PENJUAL | Penjual, modal harian ≥Rp10.000 | Akuisisi otomatis | 1 aktif; nilai diatur sistem; kecualikan SKU margin tipis (26883) |
| Voucher Toko Rekomendasi Shopee | Voucher > Terapkan Saran | DISKON-PENJUAL | Penjual | Nilai dari data toko serupa | Hanya Voucher Toko tipe diskon |
| Paket Voucher | Voucher | DISKON-PENJUAL | Penjual [cek mekanisme] | Repeat order | [cek] |
| Flash Sale Toko | `/portal/marketing/shop-flash-sale/list` | DISKON-PENJUAL | Penjual | Urgensi di tab Flash Sale toko | Toko ≥14 hari, rating ≥3,5, ≥5 ulasan, chat ≥50%, poin ≤2; stok 5–300/variasi; ≤50 produk/sesi; harga < terendah 7 hari; slot tak bisa diubah (6997). Harga FS jadi patokan "terendah" kampanye berikutnya |
| Promo Ongkir Toko | `/portal/marketing/shipping` | DISKON-PENJUAL | Penjual 100% ongkir | Konversi pesanan besar | Min. belanja > potongan; ≤3 tingkat; Batas Modal hanya bisa ditambah; hindari barang berat/murah (6854) |
| Koin Penjual | `/portal/marketing/coins` | BERBAYAR | Top up, 1 koin = Rp1 | Bahan bakar Bonus Koin Live, Game, Hadiah Penilaian | Batas top up per tipe penjual (lihat Star/Star+); koin gratis dari Misi Penjual (14432) |
| Game Toko (Lucky Prize) | `/portal/marketing/shop-game/list` | DISKON-PENJUAL+BERBAYAR | Voucher (penjual) atau koin | Interaksi saat kampanye | 1 game/periode, ≤9 hadiah; biaya dipotong dari pelepasan dana (7000) |
| Hadiah Penilaian | `/portal/marketing/review-prize/list` | BERBAYAR | Koin Penjual, min. 10.000 koin | Target 20 ulasan berkualitas/produk | Hanya penjual terpilih; ulasan yang dibayar tak bisa dipilih (14053) |
| Promo Livestream Affiliate | `/portal/marketing/livestreaming-promotion/list` | DISKON-PENJUAL+KOMISI | Penjual (harga khusus) + komisi | Harga khusus saat affiliate live | ≤100 produk |
| Promosi Produk Sampel | `/portal/marketing/sample-discount/list` | DISKON-PENJUAL | Penjual | Akuisisi pembeli baru | 1 pcs/pembeli [cek] |
| Harga Spesial Live Penjual | `/creator-center` | DISKON-PENJUAL | Penjual | Konversi saat live | Voucher Live tidak berlaku kategori tertentu (lihat §6) |
| Chat Broadcast + Grup Pembeli + Pengingat Pembelian Ulang | `/portal/crm/broadcast`, `/portal/crm/group` | GRATIS | Kuota | Repeat order termurah | Mulai 1 pesan/2 minggu, maks 2/minggu; penerima = 2× pengikut/minggu; block rate >4% dua kali/4 minggu → dibatasi 14 hari (5301); API toko memakai ambang 2% [cek]; kirim 15.00–23.59 |
| Kode Pelacakan | `/portal/marketing/tracking-code/management` | GRATIS | – | Atribusi trafik dari luar Shopee | – |
| Shop Hot Deal | `/portal/marketing/shop-hot-deal/list` | DISKON-PENJUAL [cek] | – | – | Tidak tersedia untuk semua toko |

## 4. Program & kampanye Shopee
as_of 10-12-2026 · edu 17516 (11-11-2026), 7438 (15-07-2026), 27436, 20110 (27-07-2026), 28075 (06-11-2026), 28320 (20-10-2026), 6994, 7170, 15244, 22149, 27609 (20-05-2026), 27527, 28100 (01-09-2026), 6840, 24620 (03-12-2026), 27684, 18196, 28568, 19969, 26718, 27370, 7001, 7008, 28672

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Daftar Promosi (Tersedia/Diundang/Menunggu Konfirmasi/Nominasi) | `/portal/marketing/cmt/campaign` | GRATIS | – | Pintu semua nominasi; filter tier "Subsidi Shopee" | Cek tab Diundang & Menunggu Konfirmasi tiap minggu |
| Promo Produk & Voucher Shopee (Big Campaign: Produk Nominasi, Pasti Diskon 50%, Ingatkan Diskon, Brand Diskon, Bundle Deals) | `/portal/marketing/cmt-product/campaign/<id>` | DISKON-PENJUAL | Penjual (harga/voucher) | Exposure landing page kampanye | Status Normal, ≤2 poin penalti, aktif 30 hari; harga < rata-rata/terendah 30 hari; banyak sesi wajib Promo XTRA & GOX; stok min. per sesi (17516, 7438) |
| Produk Favorit Hari Ini | sesi Big Campaign | DISKON-PENJUAL+SUBSIDI-SHOPEE | Penjual (harga) + voucher Shopee | Landing page & voucher Shopee | Stok ≥25–50; tutup paling awal |
| Sesi voucher toko kampanye (tier EDR, Voucher Toko Puncak/Gajian/Midnight) | sesi Big Campaign | DISKON-PENJUAL | Penjual 100% | Exposure voucher | Tier potongan 18–50%+, kuota besar; voucher final tak bisa dibatalkan. Hitung margin dulu |
| Promo Voucher (nominasi voucher toko ke kampanye) | `/portal/marketing/cmt/campaign?source=4` | DISKON-PENJUAL | Penjual | Voucher tampil di banner Shopee | Setelah diajukan hanya bisa menambah kuota (7170) |
| Flash Sale Shopee | `/portal/marketing/cmt-flash-sale/campaign` | DISKON-PENJUAL | Penjual | Trafik halaman utama | Toko ≥20 penilaian; produk rating ≥4, ≥10 ulasan; harga ≥5% di bawah terendah 14 hari; stok 5–350; batas beli ≤12; kemas ≤2 hari. Mengalahkan Paket Diskon & FS Toko (6994) |
| Nominasi Pintar | `/portal/marketing/cmt/easy-nomination` | DISKON-PENJUAL | Penjual | Otomatis ikut semua sesi yang cocok | Set "Harga Promo Terbaik" ≥ harga minimum rumus; jika kosong harga bisa turun ke floor sistem [cek]; membuka halaman memunculkan kontrak S&K (27436) |
| Garansi Harga Terbaik + Dukungan Tambahan | `/portal/marketing/realtime-bidding/list` | DISKON-PENJUAL+SUBSIDI-SHOPEE | Program gratis; harga dari penjual; kadang voucher/subsidi Shopee | Label & halaman GHT | Poin <3, rating toko & produk ≥4, jual ≥1/30 hari, wajib GOX, stok sesuai saran; batal otomatis 90 hari tanpa menang (20110) |
| Program Promosi VIP | sesi di Daftar Promosi | DISKON-PENJUAL+SUBSIDI-SHOPEE | Reguler: maks 5% (penjual 4 / Shopee 1); puncak tgl 15, 25, double date: 10% (6/4); elektronik 1% (0,6/0,4), puncak 4% (2/2) | Pembeli ShopeeVIP | Dasar = harga terendah 30 hari; stok ≥5; maks 2 pcs/pembeli; verifikasi 3–5 hari kerja; berhenti via CS (28075) |
| Co-Fund Voucher (Patungan Biaya Voucher) | sesi di Daftar Promosi; S&K `shopee.co.id/m/new-cofund26` | DISKON-PENJUAL+SUBSIDI-SHOPEE | Shopee 50% (peserta Promo XTRA) / 30% (bukan) | Voucher besar dengan biaya separuh | Skema 3% maks Rp500rb min Rp50rb · 5% maks Rp20rb min Rp50rb · 8% maks Rp200rb min Rp70rb; diproses H-1; voucher final tak bisa diubah; berhenti sebelum 15.00 hari kerja (28320) |
| Serbu Rabu | sesi mingguan | DISKON-PENJUAL+SUBSIDI-SHOPEE | Voucher Promo XTRA s.d. 15% dibiayai fee program; harga/voucher nominasi oleh penjual | Exposure tiap Rabu | Khusus Promo XTRA/XTRA+; nominasi Kamis 00.00–Selasa 23.59; harga ≥5% di bawah rata-rata 30 hari; bukan produk kemasan tambahan. Voucher nominasi (≥50%, ≥Rp10rb) tak bisa dibatalkan |
| Cuci Gudang · Super Fashion Day · Shopee Fitcheck | sesi kampanye | DISKON-PENJUAL | Penjual | Kategori fashion/home | Cuci Gudang hanya Fashion & Home Living, produk tanpa penjualan 30 hari |
| Shopee Garansi 100% Ori | formulir nominasi | GRATIS | – | Tag & filter "100% Ori" | Non-Mall rating >4,5, produk bermerek; bukan repack/bekas; nominasi s.d. Kamis 23.59 (6840) |
| Shopee Pilih Lokal / Hari Belanja Lokal (tgl 17) | – | GRATIS | – | Tag & halaman Pilih Lokal | Penjual WNI, produksi di Indonesia (24620) |
| Voucher Akselerasi Usaha Lokal | otomatis | SUBSIDI-SHOPEE | Shopee 100%, Rp500rb/bulan, tiap tgl 17 | Voucher gratis untuk pembeli | 100% produk lokal terverifikasi, ≥5 produk aktif, rekening terverifikasi (27527) |
| Voucher Reward Koin Shopee | undangan | DISKON-PENJUAL | Penjual (voucher); Shopee beri exposure | Exposure | Min Rp10rb, ≥5% min. belanja, kuota ≥150 (15244) |
| Shopee Games Voucher | undangan | BERBAYAR | Penjual, paket Rp500rb / Rp1 jt / Rp5 jt | Exposure game | Tidak bisa dibatalkan setelah isi formulir (22149) |
| Paket Kampanye | undangan; rute `campaign-package` | KOMISI atau BERBAYAR [cek] | % komisi × penjualan bersih (KOMISI) atau harga tetap (BERBAYAR); field `paid_slot_setting`/`charge_type` (eksplorasi 10-12-2026) | Exposure kampanye | Belum termasuk admin/GOX/XTRA (17516) |
| Paket Promosi (Iklan Banner Max) | Promosi > Paket Promosi | BERBAYAR | Per tayangan, bayar di akhir | Banner premium | Bertahap (27609) |
| Pengelolaan Program Saya | `/portal/seller-programmes/program-management` | INFO | – | Lihat tarif & status program aktif | Sumber tarif aktual toko |
| Gratis Ongkir XTRA (GOX) | idem | POTONGAN-BIAYA-LAYANAN | 1,5–11% biasa / 3,5–13% khusus per grup (lihat `biaya.md`) | Voucher gratis ongkir semua produk; syarat GHT & banyak sesi | Gabung/berhenti kapan saja (27684) |
| Hemat Biaya Layanan GOX (Promo Khusus Pengguna Iklan) | `/portal/marketing/pas/fee-waiver-program` | SUBSIDI-SHOPEE (syarat BERBAYAR) | GOX turun ±1,5 poin | Bonus bila iklan sudah untung | Biaya iklan bersih ≥4% penjualan 30 hari (27370) |
| Promo XTRA / Promo XTRA+ | Program Saya | POTONGAN-BIAYA-LAYANAN | 4,5% maks Rp60rb/qty · 6,5% maks Rp80rb/qty | Voucher Shopee, label, Serbu Rabu, syarat kampanye besar | Non-Star, Star, Mall bisa ikut (18196) |
| Free Trial Promo XTRA / XTRA+ | halaman khusus | SUBSIDI-SHOPEE | 0% / 4,5% selama 14 hari | Uji coba tanpa risiko penuh | **Otomatis lanjut tarif normal** bila tidak berhenti lewat halaman khusus (28568) |
| Shopee Live XTRA / Video XTRA | `/portal/marketing/cmt/campaign/lxt/detail/913`, `/vxt/detail/1104` | POTONGAN-BIAYA-LAYANAN+SUBSIDI-SHOPEE | 3% (2% bila Promo XTRA) maks Rp20rb/qty, hanya pesanan dari Live/Video | Voucher Live/Video bersubsidi lebih besar | Daftar sebelum 17.00 (19969, 26718) |
| SPayLater XTRA 0% | Program Saya | POTONGAN-BIAYA-LAYANAN | 2,5% (3 bln) / 4% (6 bln), hanya pesanan SPayLater | Cicilan 0% untuk barang mahal | – |
| Misi Penjual | `/portal/seller-mission` | SUBSIDI-SHOPEE | Shopee: koin / saldo iklan kecil | Koin & saldo iklan gratis | – |
| Program Ekspor (SIP) / Ekspor FLEXI | `/portal/shopee-international-platform` | POTONGAN-BIAYA-LAYANAN [cek] | Biaya program [cek]; FLEXI gratis biaya layanan 3 bulan (28100) | Pasar luar negeri | Kurang cocok untuk cairan/berat |
| Penjual Star | undangan Jumat | GRATIS | Admin sama dengan Non-Star | Tag & filter Star, 10.000 produk, Sub-Akun, Broadcast | KTP; ≥10 pembeli & ≥20 transaksi (atau ≥Rp20 jt) per 30 hari; chat ≥60%; rating ≥4,4; poin ≤1 (7001) |
| Penjual Star+ | otomatis setelah 24 minggu Star | GRATIS | idem | Tag Star+, 12.000 produk, Broadcast 2×/minggu, top up koin lebih besar | Poin <2; gagal 1 kriteria = Star+ & Star dicabut (7008) |
| Shopee Mall | pendaftaran | BERBAYAR (admin Mall lebih tinggi + biaya pembayaran 1,8%) | Lihat `biaya.md` | Label Mall, Reserved Keywords, kampanye Mall | Merek/distributor resmi, NIB, HAKI kelas 35, Instant wajib (27339) |
| Insentif 50% Biaya Admin UMK (SAPA UMKM) | aplikasi SAPA UMKM + formulir Shopee | SUBSIDI-SHOPEE (pemerintah) | Admin ×0,5 | Biaya turun beberapa poin | 100% produk dalam negeri, NIB; bukan pangan olahan siap saji & elektronik; nama pemilik = nama rekening (28672) |
| Program Sukses UMKM Baru | – | SUBSIDI-SHOPEE [cek] | Versi 2025: gratis admin 50 pesanan, gratis GOX 500 pesanan, voucher Rp2 jt [cek] | Toko baru | Sumber berita 2025, mungkin berubah |
| ChatGPT Business tanpa biaya 6 bulan | pengumuman Pusat Promosi | GRATIS [cek] | – | Alat AI | `shopee.co.id/m/chatgpt-business-tanpa-biaya` |

## 5. Iklan
as_of 10-12-2026 · edu 17268 (21-08-2026), 16276, 17525 (14-07-2026), 12270 (28-07-2026), 20597 (18-08-2026), 28597 (21-10-2026), 27976 (16-10-2026); `iklan.shopee.co.id/learn`

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Iklan Produk GMV Max ROAS / GMV Max Auto | `/portal/marketing/pas/index` | BERBAYAR | Saldo iklan + PPN 11%, CPM | Trafik pencarian & rekomendasi | Fase belajar 7 hari; lalu ubah ≤1×/hari, ≤20%; target ROAS ≤1,25× rekomendasi |
| Iklan Produk Otomatis (Shop GMV Max) | idem | BERBAYAR | idem | Satu kampanye semua produk | Sering terhubung Isi Saldo Otomatis |
| Grup Iklan | idem | BERBAYAR | idem | 2–30 produk sekaligus | Khusus GMV Max ROAS |
| Iklan Produk Baru | idem | BERBAYAR | idem | Pesanan pertama produk ≤30 hari | 2 tahap |
| Iklan Toko+ | idem | BERBAYAR | CPC, bid awal Rp300–5.000 | Baris teratas pencarian | ≥4 produk aktif, >40 pesanan dinilai |
| Iklan Live | idem | BERBAYAR | CPM, modal harian min Rp25–60rb | Penonton live | Hanya tayang saat live |
| Iklan Banner / Brand Max | idem | BERBAYAR | CPM, min Rp195rb/hari | Banner | Hanya Mall terpilih |
| Saldo iklan & top up | `/portal/marketing/pas/wallet` | BERBAYAR | Min Rp25rb, PPN 11%, tidak bisa refund | – | Bonus Saldo 1:1 hanya terpakai bila saldo berbayar cukup |
| Isi Saldo Otomatis (threshold / dari Penghasilan) | idem | BERBAYAR (threshold) · KOMISI-seperti (dari Penghasilan: % per pesanan selesai, masuk Biaya Promosi 4103) | ≥1% penghasilan per pesanan | Iklan tidak putus | Tidak kembali walau retur; bisa dimatikan kapan saja |
| Mode Modal Dinamis · Akselerasi Performa · Optimasi Periode Promo | pengaturan iklan | BERBAYAR | Menambah belanja otomatis | Lebih banyak tayangan saat ramai | Pasang batas atas; Proteksi ROAS turun ke ×0,7 saat Akselerasi/Optimasi aktif |
| Proteksi ROAS | idem | SUBSIDI-SHOPEE | Kompensasi Saldo 1:1 = biaya − penjualan/(target × 0,8) | ROAS efektif "dijaga" ±80% target | Mingguan; kedaluwarsa 180 hari; ambang konversi [cek] |
| Bonus Saldo / Program Iklan (misi) | `/portal/marketing/pas/rewards` | SUBSIDI-SHOPEE | Shopee | Saldo gratis | Berkedaluwarsa |
| Peningkatan Performa Toko (Smart Booster): Voucher Spesial Toko | Iklan Shopee | SUBSIDI-SHOPEE | Shopee 100% | Voucher gratis bagi pembeli | Hanya saat iklan aktif & saldo ada |
| Campaign Surge · Auto Budget Increase | idem | BERBAYAR | Modal +20% s.d. 5×/hari · +Rp20rb s.d. 3×/hari | Belanja lebih saat hari kampanye | Aktifkan hanya bila ROAS ≥ BEP |
| Ads Campaign Accelerator / Campaign Sales Boost | Daftar Promosi | SUBSIDI-SHOPEE (syarat BERBAYAR) [cek porsi] | – | Trafik iklan saat kampanye | Iklan aktif |
| Alat Diagnosis Iklan, Asisten Iklan, filter "Perlu Diiklankan" | Iklan / Produk Saya | GRATIS | – | Pilih produk yang layak diiklankan | – |
| Iklan Eksternal: Meta CPAS · Google · TikTok VSA · Iklan Affiliate Meta | `/portal/web-shopping-ads/dashboard`; Affiliate | BERBAYAR | Min Rp144rb · Rp144rb · Rp375rb · Rp615rb per hari, saldo terpisah + PPN | Trafik dari luar Shopee | Min 3 hari (CPAS), disarankan ≥14 hari; buat akun = setuju S&K |
| Budget minimum iklan baru Rp100rb/hari | – | – | – | – | Klaim sekunder per 1-12-2026 [cek] |

## 6. Affiliate & konten
as_of 10-12-2026 · edu 11241 (24-09-2026), 21185, 11239, 27759, 19113 (07-12-2026), 26724 (09-06-2026), 14453 (16-11-2026), 27395 (10-04-2026), 27618

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| KomisiXTRA Produk (semua affiliate) | `/portal/web-seller-affiliate/open_campaign` | KOMISI | % × total bayar pembeli + PPN 11%; rekomendasi FMCG 8–10%, elektronik 2–6%, lifestyle 6–8% | Kreator mempromosikan tanpa biaya di muka | Hapus komisi tetap aktif 7 hari; turun % efektif besok + proteksi 7 hari untuk affiliate (11241) |
| KomisiXTRA Khusus (affiliate tertentu) | `/target_campaign` | KOMISI | Harus > KomisiXTRA Produk | Kerja sama terarah | ≤1.000 produk & 200 affiliate/pengaturan |
| Pesanan tidak langsung | – | KOMISI | 50% komisi | – | Atribusi 7 hari sejak klik (11239) |
| Affiliate Marketplace · Leaderboard · Kelola Affiliate · Chat Affiliate | `/kol_marketplace`, `/affiliate_leaderboard`, `/favorite_affiliate` | GRATIS | – | Cari & ajak kreator | – |
| Partner MCN / Promo MCN | `/mcn`, `/mcn_campaign` | KOMISI | Per kesepakatan | Jaringan kreator | – |
| Sampel Gratis / Sampel Dana Kembali | `/free_sample` | BERBAYAR | Produk + ongkir penjual (dana kembali bila kriteria terpenuhi) | Memicu konten | Persetujuan hanya di SC web (27759) |
| Subsidi komisi Shopee | – | SUBSIDI-SHOPEE [cek] | Shopee ikut menanggung komisi di kampanye tertentu | – | – |
| Laporan Konversi · Validasi Tagihan | `/conversion_report`, `/validation_bill` | INFO | – | Rekonsiliasi komisi | Tagihan tak dibayar → Saldo Penjual dibekukan |
| Shopee Live (siaran) | `/creator-center` | GRATIS | – | Konversi & pengikut | Kategori tertentu tak dapat voucher Live |
| Shopee Video (upload) | `/creator-center/insight/video` | GRATIS | – | Trafik organik; 2–3 video/hari, 10–60 detik (14453) | Konten AI wajib label (27618) |
| Voucher Live/Video reguler | otomatis | SUBSIDI-SHOPEE | Shopee | Live 5% s.d. Rp40rb min Rp100rb; Video 15% s.d. Rp25rb min Rp100rb | Star/Star+/Mall; dikecualikan antara lain "Minyak & Bahan Pokok Lainnya", susu formula (19113, 26724) |
| Bonus Koin Live | saat live | BERBAYAR | Koin Penjual | Interaksi penonton | Klaim s.d. 6×/live |
| SMS Live (host berbayar) | undangan | BERBAYAR | Paket bulanan [cek harga] | Live tanpa SDM sendiri | Kontrak 30 hari, ≥60 jam/bulan, auto-renew, stop sebelum tgl 26 (27395) |

## 7. Layanan pembeli
as_of 10-12-2026 · edu 11741 (17-03-2026), 7001

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Manajemen Chat | `/portal/chat-management` | GRATIS | – | Chat dibalas = syarat Star (≥60%) & Kesehatan Toko (≥70%) | – |
| Asisten AI Chat (FAQ, jam kerja, smart reply) | `/shop-ai-assistant/home-page` | GRATIS (`is_premium: false`, eksplorasi 10-12-2026) | – | Dihitung sebagai chat dibalas | Pesan Otomatis biasa tidak dihitung |
| Balasan Otomatis · Template Pesan · Pesan Cepat | Pengaturan > Chat | GRATIS | – | Balas lebih cepat | – |
| Penilaian Toko (balas ulasan) | `/portal/settings/shop/rating` | GRATIS | – | Jaga rating & konversi | – |
| Sub-Akun | Pengaturan Akun | GRATIS | – | Admin tambahan membalas chat tanpa akses keuangan | Benefit Star / toko ≥50 pesanan (edu 7187) |
| Notifikasi Email | `/portal/all-settings/notification` | GRATIS | – | Tidak telat membalas | – |

## 8. Data
as_of 10-12-2026 · FAQ `/datacenter/learn`; edu 6962, 15674, 14022, 17541 (Kesehatan Toko), 7070 (26-10-2026), 15722 (09-10-2026)

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Performa Toko (Tinjauan, Produk, Penjualan, Layanan, Kunjungan, Promosi) | `/datacenter/overview` | INFO | – | Funnel kunjungan → konversi | Data harian siap ±09.00 WIB; real-time tiap 30 detik |
| Data Real-time · Download Data | `/datacenter/liveboard` | INFO | – | Pantau hari kampanye | – |
| Analisis Produk (Diagnosis) | `/datacenter/product/diagnosis` | INFO | – | Penurunan penjualan, ulasan, retur, konversi | – |
| Panduan Penjualan (Produk Terlaris, Populer, Serupa, Kata Kunci Teratas) | `/datacenter/selling/*` | INFO | – | Analisa pesaing & kata kunci judul | Produk Terlaris tidak memuat produk sendiri |
| Laporan Pengunjung Platform Eksternal | `/datacenter/marketing/offplatform` | INFO | – | Atribusi trafik luar | – |
| Kesehatan Toko & Poin Penalti | `/portal/accounthealth/home` | INFO | – | Penentu Star, akses promo | Tier penalti mulai 3 poin; musim per kuartal (7070) |
| Pengelolaan Banding | `/portal/appeal-center` | GRATIS | – | Banding Star (hanya chat dibalas), pelanggaran produk/pesanan | Banding Star sebelum Jumat 14.00 (7001) |
| Performa AMS · Creator Center | Affiliate / `/creator-center` | INFO | – | Evaluasi kanal konten | – |

## 9. Keuangan
as_of 10-12-2026 · edu 27810 (04-12-2026), 28922, 28137

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Penghasilan Saya | `/portal/finance/income` | INFO | – | Rincian biaya aktual per pesanan (verifikasi rumus) | Butuh verifikasi password oleh pemilik |
| Saldo Saya | `/portal/finance/wallet/shopeepay` | INFO | – | – | idem |
| Daftar Biaya | lokasi menu [cek] | INFO | – | Ringkasan biaya toko + penyesuaian | (28922) |
| PPh 22 – Surat Pernyataan Omzet | Toko > Profil Toko > Data Diri | GRATIS | Tanpa surat: 0,5% × DPP | Bebas potongan 0,5% | Orang pribadi omzet ≤Rp500 jt/tahun; ganti NIK/NPWP = upload ulang (27810) |
| SPinjam untuk Penjual | `/uc/sellerloan/landing` | BERBAYAR | Bunga ±1%/bulan + biaya pencairan 3% | Modal stok | Bukan nasihat keuangan; keputusan pemilik |
| QRIS & Payment Link (ShopeePay Merchant) | Produk Keuangan | GRATIS [cek] | "Gratis biaya transaksi" menurut halaman | Terima bayar di luar marketplace | Syarat [cek] |
| Faktur Pajak Penjual / Faktur Pajak Iklan | Keuangan / Iklan | INFO | – | Administrasi pajak | Faktur iklan otomatis sejak Agu 2026 bagi yang terdaftar [cek] |

## 10. Toko & pengembangan diri
as_of 10-12-2026 · edu 18111, 26499, 28100

| Fitur | Menu/path SC | Label | Siapa bayar & berapa | Guna untuk pertumbuhan | Syarat/batas penting |
|---|---|---|---|---|---|
| Profil Toko | `/portal/settings/shop/profile` | GRATIS | – | Identitas & data pajak | Butuh verifikasi password |
| Dekorasi Toko | `/portal/decoration/` | GRATIS | – | Klaim Shopee +20% pengunjung; ada template kampanye | – |
| Pengaturan Toko (Akun, Pengiriman, Pembayaran, Produk, Chat, Aplikasi Pihak Ketiga) | `/portal/all-settings/` | GRATIS | – | – | Perubahan setting butuh persetujuan pemilik |
| Edu Hub + Asisten Penjual (chat AI) | `/edu/home` | INFO | – | Aturan & tarif resmi | Lihat `sumber.md` |
| Kampus UMKM · Kampus Shopee · Seller Mentor | edu 18111, 26499 | INFO | Gratis | Pelatihan | – |

## 11. Sumber berita & info (semua INFO, gratis)
as_of 10-12-2026

| Sumber | Isi | Label berita yang dipakai |
|---|---|---|
| Pengumuman SC (`/api/v3/settings/get_announcement_and_alert_list`, Pusat Promosi "Marketing news") | Program baru, perubahan aturan | [BIAYA-BERUBAH], [PROGRAM-BARU], [KAMPANYE], [ATURAN/PENALTI], [INFO] |
| Edu Hub (kategori Biaya 271, Promo 280, Program 395, Kampanye 1924) | Tarif & aturan resmi | idem |
| Pengelolaan Program Saya | Tarif program yang sedang berlaku untuk toko | [BIAYA-BERUBAH] |
| Daftar Promosi & banner Co-Fund/VIP | Sesi & batas nominasi | [KAMPANYE] |
| Notifikasi Kesehatan Toko & Star (evaluasi Senin, undangan Jumat) | Status Star, poin penalti | [ATURAN/PENALTI] |
| Berita nasional & siaran pers DJP/Kementerian UMKM | Pajak, insentif pemerintah | [ATURAN/PENALTI], [PROGRAM-BARU] — verifikasi ke edu sebelum dipakai |

## 12. Pembaruan label dari eksplorasi Seller Centre
as_of 11-12-2026 · sumber: catatan eksplorasi baca-saja 10-12-2026 per area (§6/§7: alat promo, kampanye, iklan, affiliate & konten, kesehatan & chat, data & program, pesanan & keuangan, tarif publik). Kolom "Label aksi" = §0.

| Fitur | Label rinci | Label aksi | Bukti / catatan |
|---|---|---|---|
| Voucher toko/produk/terbatas/pembeli baru/terpilih/ikuti toko, Voucher Diskon Dinamis | DISKON-PENJUAL | GRATIS | `is_seller_absorbed=true`, `fund_type 2`; Diskon Dinamis dibatasi Modal Harian |
| Promo Ongkir Toko | DISKON-PENJUAL | GRATIS | ongkir 100% penjual, bisa dibatasi modal |
| Game Toko (Lucky Prize) | DISKON-PENJUAL+BERBAYAR | BERBAYAR bila hadiah koin, GRATIS bila voucher | hadiah ditanggung penjual; satuan `lowest_budget` [cek] |
| Hadiah Penilaian, Koin Penjual, Bonus Koin Live | BERBAYAR | BERBAYAR | 1 koin = Rp1; koin gratis hanya dari Misi Penjual |
| Chat Broadcast | GRATIS (berkuota) | GRATIS | tier 1/2/3 = 1×/2 minggu, 1×/minggu, 2×/minggu; penalti bila block rate tinggi |
| Promo Produk Big Campaign (Produk Nominasi, Koleksi, Bundle, Brand Diskon, Cuci Gudang, Pasti Diskon, Ingatkan Diskon) | DISKON-PENJUAL | GRATIS | `project_code BMCWSELLERPAIDREBATE`; Pasti Diskon & voucher puncak = default TOLAK sampai dihitung |
| Produk Favorit Hari Ini | DISKON-PENJUAL+SUBSIDI-SHOPEE | SUBSIDI | teks sesi "Mendapatkan Voucher Shopee" |
| Co-Fund Voucher | DISKON-PENJUAL+SUBSIDI-SHOPEE | SUBSIDI | `absorbed_by 2`, Shopee 50% (Promo XTRA) / 30%; `min_seller_budget` Rp250rb; diproses H-1 |
| Program Promosi VIP | DISKON-PENJUAL+SUBSIDI-SHOPEE | SUBSIDI | label "Dukungan hingga X%" (Shopee 1–4%) |
| Nominasi Pintar | DISKON-PENJUAL | GRATIS | "Harga sepenuhnya dari Penjual"; isi Harga Promo Terbaik ≥ harga minimum rumus |
| Garansi Harga Terbaik | DISKON-PENJUAL(+SUBSIDI-SHOPEE) | GRATIS / SUBSIDI bila `rebate_status`/`voucher_list` ada | `must_win_floor_price`, `platform_rebate_ratio` |
| Serbu Rabu (produk) | DISKON-PENJUAL | GRATIS | syarat Promo XTRA (KOMISI 4,5%) |
| Paket Kampanye / slot berbayar / Ads Campaign Accelerator | BERBAYAR / KOMISI | BERBAYAR | `paid_slot_setting`, `charge_type` [cek] |
| Iklan Produk GMV Max ROAS/Auto, Otomatis, Toko+, Live, Video, Search Brand, Brand Max | BERBAYAR | BERBAYAR | saldo prabayar + PPN 11%, tidak bisa refund; Iklan Live = CPM |
| Mode Modal Dinamis, Auto Budget Increase, Campaign Surge, Akselerasi Performa | BERBAYAR | BERBAYAR | menambah belanja otomatis; Campaign Surge modal +20% s.d. 5×/hari |
| Proteksi ROAS | SUBSIDI-SHOPEE | SUBSIDI | Saldo 1:1, kedaluwarsa 180 hari; Iklan Otomatis butuh auto-escrow |
| Voucher Spesial Toko (Smart Booster) | SUBSIDI-SHOPEE | SUBSIDI | 100% Shopee, hanya saat iklan aktif & saldo ada |
| Bonus Saldo / Program Iklan (misi) | SUBSIDI-SHOPEE | SUBSIDI | cepat kedaluwarsa; 1:1 butuh saldo berbayar |
| Hemat Biaya Layanan GOX (pengguna iklan) | SUBSIDI-SHOPEE (syarat BERBAYAR) | SUBSIDI | GOX −0,5 s.d. −2 poin bila biaya iklan bersih ≥4% penjualan |
| Diagnosis/rekomendasi/laporan iklan, Riwayat Pengaturan | GRATIS | GRATIS | – |
| KomisiXTRA Produk/Khusus, Promo MCN, AMS Max | KOMISI | KOMISI | % × bayar pembeli × 1,11 (PPN); tidak langsung 50%; Promo MCN tarif min 10–20% umum; AMS Max belum ada izin di toko uji [cek] |
| Sampel Gratis / Sampel Dana Kembali | BERBAYAR | BERBAYAR | produk + ongkir; Dana Kembali bila target pesanan affiliate tercapai ≤60 hari |
| Iklan Affiliate Meta | BERBAYAR | BERBAYAR | saldo terpisah + PPN 11% |
| Subsidi komisi Shopee (`shopee_subsidy`), misi kreator (`taskList`) | SUBSIDI-SHOPEE | SUBSIDI | kampanye tertentu [cek] |
| Shopee Live / Video (siaran, upload, insight, tag produk) | GRATIS | GRATIS | Live hanya bila akun `liveAuth` |
| Harga Spesial Live Penjual, Promo Livestream Affiliate | DISKON-PENJUAL(+KOMISI) | GRATIS (+KOMISI bila lewat affiliate) | – |
| Live XTRA / Video XTRA | POTONGAN-BIAYA-LAYANAN | KOMISI | 3% (2% bila Promo XTRA), maks Rp20rb/qty, hanya pesanan kanal itu; voucher Live/Video dasar dibiayai Shopee (SUBSIDI) |
| Gratis Ongkir XTRA, Promo XTRA (4,5%), Promo XTRA+ (6,5%), SPayLater XTRA 0% (2,5%/4%), Pre-Order (3%) | POTONGAN-BIAYA-LAYANAN | KOMISI | GOX 1,5–13% (cap Rp60/80rb); ongkir & voucher program dibiayai Shopee |
| Free Trial Promo XTRA / XTRA+ | SUBSIDI-SHOPEE | SUBSIDI → KOMISI | 14 hari (0% / 4,5%), **otomatis lanjut** tarif normal bila tidak berhenti; `keuangan.js program` memberi alarm H-3 |
| Insentif UMK (50% admin) | PEMERINTAH | SUBSIDI | lewat SAPA UMKM; status tidak terbaca di SC [cek] |
| Kesehatan Toko, Penalti Saya, Banding, Manajemen Chat, Template, Penilaian & balas ulasan | GRATIS | GRATIS | – |
| Keuntungan Star+ (cashback ≤3% isi saldo iklan, kuota koin lebih besar, voucher cashback pembeli) | SUBSIDI-SHOPEE | SUBSIDI | edu 7008 |
| Biaya Proses Pesanan | WAJIB | – (bukan aksi) | Rp1.250/pesanan selesai (rincian penghasilan) |
| Business Insights, Seller Coach, Pengumuman, Edu Hub, Kalkulator Biaya | GRATIS/INFO | GRATIS | Kalkulator Biaya & Penghasilan Saya butuh verifikasi password oleh pemilik |
| ChatGPT Business (banner SC) | GRATIS sementara | GRATIS | uji coba 6 bulan pihak ketiga; cek biaya setelah trial [cek] |
