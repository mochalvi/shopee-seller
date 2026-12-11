# Kampanye Shopee & Program Bersubsidi

as_of: 2026-12-11 · Sumber: edu Seller Centre (`seller.shopee.co.id/edu/article/<id>`), daftar kampanye SC (read-only), berita nasional untuk tanggal libur.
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

EDR = effective discount rate (potongan ÷ min. belanja). Pembatalan voucher **beda per sesi** (koreksi eksplorasi 10-12-2026, S&K sesi): voucher toko 12.12 & 1.1 **boleh dibatalkan** lewat SC; voucher Serbu Rabu & Promo Voucher/Games **tidak**; Co-Fund ikuti kalimat S&K sesinya [cek]. `kampanye.js` membaca kalimat S&K per sesi → tanda `TIDAK BISA DIBATALKAN`. Pasti Diskon "50%": batas mesin `discount_limit` 10–99% harga asli, stok ≥10 (nama ≠ aturan mesin) [cek saat nominasi].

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
| Flash Sale Shopee | ≥5% di bawah **terendah 14 hari**; 2% untuk HP/tablet, apakah aksesoris ikut 2%: **[cek]** → baca kriteria sesi (`get_item_criteria` / halaman sesi) (edu 6994). Sama dengan §4.4 |
| Flash Sale Toko | < terendah 7 hari (edu 6997) |
| Co-Fund Voucher | Harga setelah diskon + voucher tetap kompetitif vs rata-rata 1 bulan (edu 28320) |

Aturan turunan:
1. **Anti-markup**: menaikkan harga lalu diskon = produk ditolak/dihapus, bisa 1–2 poin. Basis 30 hari membuat "naik dulu" justru merusak kelayakan.
2. **Beku harga H-30**: jangan menaikkan harga SKU yang akan dinominasikan dalam 30 hari.
3. **Hati-hati penurunan sementara** (FS Toko, Promo Toko dalam) ≤14–30 hari sebelum kampanye: menurunkan patokan terendah → harga kampanye wajib lebih rendah lagi.
4. Catat setiap perubahan harga dengan tanggal (ledger harga) supaya patokan 7/14/30 hari bisa dihitung sendiri: `node scripts/price-ledger.js bangun --shop <id>` setiap selesai `analisa-toko.js` (server hanya memberi teks "Sesi ini memiliki pengecekan harga", rule `pricing_application__`, eksplorasi 10-12-2026). Ledger < jendela patokan → guard memakai **batas atas sementara = harga sekarang − 1** [cek]: bersih di batas itu < target → **TOLAK** (margin tidak akan membaik di harga yang lebih rendah); bersih ≥ target → **TANYA** (patokan belum bisa dipastikan), bukan menebak.
5. Sebelum promo sementara (FS Toko, diskon dalam): `price-ledger.js dampak` → alarm **"promo ini menurunkan patokan kampanye berikutnya"** bila low7/low14/low30/avg30 pada tanggal sesi berikut turun.
6. **Turun harga permanen** (harga jual diturunkan, bukan promo) juga menurunkan low7/low14/low30 dan avg30 → batas harga kampanye berikutnya ikut turun. SKU yang sedang **ternominasi/disetujui** di sesi kampanye atau Nominasi Pintar mungkin terkunci harganya, atau perubahan harga memicu nominasi ulang otomatis [cek] → cek status nominasi SKU sebelum mengubah harga.
7. **Tenggat ≤ 24 jam tetapi ledger kurang** (guard memberi TANYA): jangan menunggu ledger. Minta user menyebut **produk andalan** yang mau diikutkan + **harga kampanye** yang ia rencanakan (lihat patokan/harga terendah di UI sesi), lalu hitung bersih dengan `harga.js --harga <harga kampanye>` (atau `kampanye.js guard --model <item:model> --harga <Rp>`). Bersih < target → jangan ikut; ≥ target → user cek syarat harga di UI dan memutuskan.

---

## 3. Program dengan harga lantai otomatis (RISIKO FLOOR)

### 3.1 Nominasi Pintar (edu 27436; S&K help 200209)
- Atur sekali "Harga Promo Terbaik" per produk → otomatis dinominasikan ke **semua** sesi Promo Produk & Voucher yang cocok; stok per sesi otomatis "Tak Terbatas"; produk baru dinominasikan H+1. Gratis (harga dari penjual). Klaim "+2,5× kunjungan" (klaim Shopee).
- **Risiko**: bila kolom Harga Promo Terbaik kosong/terlalu rendah, harga bisa turun sampai floor sistem → bersih jauh di bawah target. Membuka halaman memunculkan modal kontrak S&K (jangan disetujui tanpa user).
- Aturan: Harga Promo Terbaik **≥ harga minimum** (rumus target bersih) untuk setiap SKU; keluarkan SKU yang ruang diskonnya 0 atau kategori terlarang promo (susu formula bayi). Cek floor di setiap brief harian.
- **Urutan wajib: atur Nominasi Pintar DULU, baru ubah harga jual.** Menurunkan harga di Produk Saya/Diskon bisa menurunkan floor (`p0_floor_price` mengikuti harga) dan memicu nominasi otomatis ke sesi yang cocok. Jadi: (1) baca floor/hard-check (`kampanye.js nominasi-pintar`), (2) isi Harga Promo Terbaik ≥ harga minimum atau nonaktifkan baris rugi, (3) baru turunkan harga, (4) baca ulang daftar.
- [cek] belum terverifikasi: beda **toggle program** (seluruh Nominasi Pintar) vs **toggle baris** (per produk); apakah baris yang diaktifkan ulang kembali ke floor otomatis; apakah menonaktifkan baris menarik produk dari **sesi yang sudah disetujui** (anggap TIDAK: sesi disetujui tetap berjalan; keluar lewat sesinya). Snapshot `nominasi-pintar` menyimpan `toggle`, `sign_contract_type`, dan baris `p0_floor_price`/`p0_hard_check_price` (Rp) untuk dibandingkan antar hari.
- S&K Nominasi Pintar **selalu dicentang user sendiri** di UI (sama dengan §9: S&K = aksi user); skill tidak pernah menyetujui kontrak.
- Fakta UI (dicek 10-12-2026): kolom terisi otomatis dengan `p0_floor_price`, dan isian **harus ≤ `p0_hard_check_price`** ("Harga promo harus <=RpX"; X biasanya ±72–78% harga sekarang). Jadi Harga Promo Terbaik tidak bisa disamakan dengan harga jual. Hitung bersih pada X dengan `harga.js --harga X`; bila < target, **nonaktifkan** baris itu. Toggle nonaktif + Konfirmasi = produk **dikeluarkan** dari program (daftar jadi 0). Menyimpan wajib mencentang S&K (minta izin user). API baca: POST `get_auto_nomination_list` (`p0_floor_price`, `p0_hard_check_price` ×1e5).
- Biaya: potongan **ditanggung penjual**; admin/GOX/Promo XTRA dihitung dari harga yang **lebih rendah** (harga promo yang terjual), jadi bersih = `harga.js --harga <harga promo>`, bukan harga normal dikurangi selisih.
- Pesan sukses "berhasil menambahkan N variasi" **bisa menyesatkan** (menghitung variasi yang diproses, bukan yang aktif) → selalu verifikasi ulang lewat daftar program (`get_auto_nomination_list` / tab daftar produk) setelah menyimpan atau menonaktifkan.
- Urutan aman: baca floor & hard-check semua SKU → hitung bersih di hard-check → tunjukkan tabel ke user (SKU · harga normal · batas Shopee · bersih · verdict) → ubah hanya baris yang disetujui → verifikasi daftar.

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

### 4.1a Voucher ShopeeVIP sisi pembeli [cek] (sumber: laporan penjual 10-12-2026, belum ada edu resmi)
Potongan ke pembeli anggota ShopeeVIP; **tidak mengurangi terima bersih toko**. Hanya bisa dipakai di toko yang ikut **Promo XTRA**: alasan kuat untuk tetap ikut Promo XTRA.

| Total belanja di toko | Potongan |
|---|---|
| ≥ Rp50.000 | 20%, maks Rp30.000 |
| ≥ Rp20.000 (s.d. < Rp50.000) | Rp4.000 |
| < Rp20.000 | – |

Pakai di harga jual & materi foto: susun min. beli/harga grosir agar total pesanan melewati ambang Rp20rb / Rp50rb, lalu tampilkan "harga setelah VIP". Angka bisa berubah: konfirmasi ke penjual sebelum dipakai di gambar.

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
- Toko ≥20 penilaian & rata-rata ≥3; produk rating ≥4, ≥10 ulasan, ≥1 pesanan 30 hari; harga **≥5% di bawah terendah 14 hari** (2% untuk HP/tablet; cakupan aksesoris **[cek]** → baca kriteria sesi / `get_item_criteria`; sama dengan §2). Agen **wajib menulis [cek]** setiap menyebut ambang 5%/2% ini ke user; stok 5–350/variasi; batas beli ≤12; masa kemas ≤2 hari; foto 800×800 ≤300 KB; dilarang ubah harga/foto/variasi sampai selesai. Mengalahkan Paket & FS Toko. Verdict: **guard per SKU**: `promo-cek.js flash-sale --jenis shopee --item <item:model> --shop <id> --harga-fs <Rp>` (bersih, ruang diskon, impas HPP, syarat low14 dari ledger, kasus terburuk voucher toko aktif [cek]; offline). Sesi FS Shopee **undangan**: field API belum diketahui (belum ada rekaman) [cek] → baca S&K & harga di halaman undangan.

### 4.5 Program lain (ringkas)
| Program | Mekanisme | Verdict |
|---|---|---|
| Promo XTRA (edu 18196, 20-10-2026) | Fee 4,5% (maks Rp60rb/qty) semua pesanan; voucher Shopee 5–12% (fashion 12–20%, kecantikan 15%) ke pembeli. Kunci 12.12/1.1/Ramadan/Serbu Rabu, Co-Fund 50%. Gabung/berhenti ≤2 hari (sebelum 17.00 → besok 00.00) | Hitung dampak ke pembagi semua SKU |
| Promo XTRA+ | Fee 6,5% (maks Rp80rb); voucher ≤3% lebih besar, ≤6% lebih besar untuk ShopeeVIP; klaim +20% (klaim Shopee) | Hanya bila mayoritas SKU bermargin tinggi |
| **Free Trial Promo XTRA / XTRA+** (edu 28568, 16-11-2026) | 14 hari: XTRA fee 0%, XTRA+ fee 4,5%. Batch per paruh bulan: aturan umum **tgl 1–14 dan tgl 15–akhir bulan** [cek: hanya contoh 1–14 Des 2026 yang terlihat]. Daftar/berhenti **hanya lewat halaman khusus**. **OTOMATIS lanjut ke tarif penuh** bila tidak dihentikan. Tanpa browser/CDP: minta penjual **membuka halaman Free Trial** di Seller Centre dan menyebut batch, tanggal akhir & status; jangan menebak | Pengingat **H-2** akhir batch; hitung `promo-cek.js free-trial` (tanpa data omzet: `--bep-saja`) |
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

## 7. Kalender aktual (bertanggal)
Kalender bertanggal **tidak disimpan di skill** karena cepat basi. Ambil setiap kali dibutuhkan dari Seller Centre:
1. Pusat Promosi → Promosi Shopee (`portal/marketing/cmt/campaign`): daftar kampanye, sesi, **batas nominasi per sesi** (jam WIB), syarat stok/harga.
2. Halaman program (VIP, Co-Fund, Serbu Rabu, Free Trial XTRA): periode program & batch berjalan.
3. Libur nasional/cuti bersama dari SKB resmi tahun berjalan; 1 Ramadan & Idul Fitri dari sidang isbat.
Simpan hasilnya per toko di `shopee-data/<shop_id>/kalender.json` (tanggal, sesi, batas, verdict default) dan anggap basi setelah 7 hari. Pola berulang di §6 dan §1.2 tetap berlaku sebagai kerangka.

Pola musiman yang berulang tiap tahun:
- Big Ramadan Sale biasanya mulai tgl 25 ±6 minggu sebelum Idul Fitri dan menelan 1–2 double date; nominasi dibuka ±2 bulan sebelumnya.
- Puncak permintaan sembako & hampers 2–3 minggu sebelum Lebaran → stok siap ±1 bulan sebelum.
- Pekan Lebaran & cuti bersama: logistik melambat → kurangi promo agresif; **jangan Mode Libur** bila ada sesi ternominasi.
- Akhir program bersubsidi (VIP, Co-Fund) ditulis di bagian programnya; cek perpanjangan ±2 minggu sebelum berakhir.

Catatan musim: penjualan F&B saat sahur Ramadan 2026 >13× hari biasa (klaim Shopee via media); hampers Q1 2026 +133% QoQ (Compas, sekunder).

---

## 8. Klasifikasi biaya cepat
- **Gratis ikut, diskon penjual (G1)**: Promo Produk & Voucher Shopee, Nominasi Pintar, GHT, FS Shopee, Serbu Rabu (butuh Promo XTRA), Cuci Gudang, Voucher Reward Koin.
- **Subsidi Shopee (S)**: Co-Fund 30–50%, VIP 1–4%, voucher lokal 100%, GHT Dukungan Tambahan, Produk Favorit (voucher Shopee), Free Trial XTRA.
- **Pemerintah (PG)**: insentif 50% admin UMK.
- **Berbayar (B/P)**: GOX, Promo XTRA/XTRA+, Live/Video XTRA, Paket Kampanye, Paket Promosi, iklan, komisi AMS.
- Evaluasi ROI tiap kampanye (edu 17716): anggaran promosi wajar **5–10% dari penjualan kotor**; rata-rata konversi ±2%, toko top ≥10%. ROI negatif 2 kampanye berturut → kurangi kedalaman diskon, geser ke Co-Fund/VIP.

---

## 9. Data kampanye dari API & skrip `kampanye.js` (eksplorasi 10-12-2026, uji baca-saja 11-12-2026)

Semua baca-saja. Nominasi, konfirmasi rekomendasi, toggle Nominasi Pintar, S&K = **aksi user di UI**. Path ber-kata `nominat`/`toggle` ditolak guard `api()` → dibaca lewat rekaman halaman (`openPage` capture), tidak diakali.
Satuan `/api/mkt/*` & `/api/marketing/*`: uang Rp ×100.000, persen co-fund ×100.000, `*_x100` ×100, waktu detik UTC (+7 = WIB), `4102416000` = tanpa batas.

### 9.1 Kode status & aksi
| Objek · field | Nilai |
|---|---|
| Tab daftar `view_flag` | 1 Promo Tersedia · 2 Nominasi · 3 Menunggu Konfirmasi · 4 Diundang (5 = error). **Kartu Nominasi Pintar ikut dihitung di tiap tab** → `undangan_nyata` = kartu tanpa `is_easy_nomination_campaign` |
| Kartu `status` / `campaign_action` | 11 berjalan · 10 akan datang · 0 permanen / 2 bisa daftar · 3 lihat/kelola |
| Kartu `campaign_tier.id` | 100 Big Campaign · 200 Slot Terbatas · 300 Trafik Tinggi · 400 Subsidi Shopee · 500 Campaign |
| Sesi `session_type` | 2 produk · 1 voucher |
| Sesi `status` | 1 belum tayang · 2 sedang tayang |
| Sesi `actions` | **2 nominasi masih bisa · 1 hanya lihat** (lebih andal dari jam lokal) |
| Sesi `absorbed_by` | 1 ditanggung penjual · 2 co-fund · 0/kosong = penjual (VIP: `project_code BMCWSELLERPAIDREBATE`) |
| `seller_opt_out` | 0 = keluar hanya lewat CS (VIP) |
| `charge_type`/`paid_slot_setting` ≠ 0 | slot berbayar (Paket Kampanye) → TOLAK sampai ROI dihitung |
| GHT `bid_status` | 0 belum ikut · 20 ditarik · 30 menang; `unchecked_nominated_expire_hour` 168 |
| Nominasi Pintar `sign_contract_type` | 2 = kontrak disetujui; `toggle` 1 aktif |

### 9.2 Field penting (dinormalisasi di snapshot `shopee-data/<shop>/kampanye/<tgl>.json`)
`nom_buka/nom_tutup` (= `nomination_start/end_time`), `rev_tutup` (`reverse_nomination_end_time`, jendela Menunggu Konfirmasi), `cutoff` (`voucher_session_exclusive_info.seller_confirm_cutoff_time`), `tayang_mulai/akhir`, `statistik` (`pending_seller_count`, `recommended_count`), `co_fund` (`shopee_pct`, `seller_pct`, `min_budget`, `skema[]` pct/maks/min. belanja — satuan `discount_percentage` [cek]), `aturan` dari `rule_set_kv_display_info` (`item_promo_stock`, `discount_limit` original_price×X%, `shop_rating`, `shop_penalty`, `l30d_average_daily_order`, `pricing_application__`, `shop_on_vacation`; voucher: `usage_quantity`, `min_spend_amount`, `usage_start/end_time`), `teks` dari S&K (wajib Promo XTRA, patokan, selisih %, stok min, bisa batal, tanggal nominasi teks), `konflik`.
**Teks S&K sering bertentangan dengan field API** (contoh 12.12 2026: teks "nominasi 2–12 Nov", API buka s.d. 12-12) → ikuti API, tampilkan konflik.

### 9.3 Aturan skrip
| Subperintah | Aturan (sumber) |
|---|---|
| `kolektor` | count + daftar `view_flag` 1–4 + `get_session_list` per Big Campaign + detail ≤12 sesi terbuka yang tutup ≤14 hari (±26 request, jeda ≥3 dtk) |
| `tenggat` (L3) | `--sekarang` menerima `YYYY-MM-DD`, `YYYY-MM-DDTHH:mm` (WIB) atau ISO (juga dipakai untuk peringatan snapshot basi). batas efektif = min(`nom_tutup`, `rev_tutup` bila ada rekomendasi, `cutoff`); **Co-Fund −1 hari** (proses H-1); hanya `actions==2 && is_eligible`; **MERAH ≤24 jam, KUNING ≤72 jam**, INFO ≤horizon, LEWAT = batas aman terlewati walau nominasi masih buka (aksi "terlambat: jangan daftar"); tandai sesi baru, sudah tayang, rekomendasi Shopee, tidak bisa dibatalkan, konflik. Exit 2 bila ada MERAH |
| `guard` (L4) | Urutan: syarat toko/stok → **margin dulu dan terpisah** (bersih di harga usulan / batas atas < target = TOLAK walau ledger belum lengkap; ledger < jendela → batas atas sementara = harga sekarang − 1, catatan 'ledger <30 hari' [cek]) → syarat harga sesi → TANYA hanya bila margin lolos tetapi patokan belum pasti. Keluaran: ringkasan per item (nama + jumlah IKUT/TANYA/TOLAK) + detail. **Exit 2 bila ada TOLAK/TAHAN/TANYA**; `--sekarang` untuk replay. TOLAK: nominasi tutup, Co-Fund lewat batas aman H-1, toko tidak layak, wajib Promo XTRA tapi toko tidak ikut, slot berbayar, stok < max(stok mesin, stok teks), harga usulan > harga maks, bersih < target. Harga maks = min(patokan ledger × (1 − selisih%) − 1, harga × (1 − diskon_min%)); selisih % dibaca dari dua urutan kalimat ("5% di bawah rata-rata" dan "lebih rendah minimum 50% dari rata-rata", S&K Cuci Gudang/Serbu Rabu, eksplorasi 11-12-2026); bila kalimat patokan memuat % tapi tak terbaca → TANYA; patokan dari teks, bila hanya "ada cek harga" → terendah 30 hari (konservatif) [cek]. Subsidi hanya bila `absorbed_by==2` (porsi penjual = `seller_pct`). Voucher: kasus terburuk = min dari (a) keranjang SKU ini saja ≥ min. belanja dan (b) SKU qty minimum + produk lain memenuhi min. belanja (voucher berlaku, batas maks pro-rata subtotal/min. belanja), biaya = diskon × porsi penjual, cek `min_budget`. **Pasti Diskon / Ingatkan Diskon / voucher non-co-fund (EDR, Puncak, Gajian) default TOLAK** (sesi produk diklasifikasi dari `session_name`; `mechanic_label` hanya dipercaya untuk "Pasti Diskon" karena label "Ingatkan Diskon" terpasang di semua sesi produk 1.1, eksplorasi 10-12-2026) walau lolos hitungan; `--berisiko` hanya bila user setuju. Voucher tak bisa dibatalkan yang lolos → TANYA. TANYA: ledger < jendela patokan **dan** bersih di batas atas sementara ≥ target, target kosong. Tanda: tidak bisa batal, keluar lewat CS, stok promo tak boleh dikurangi setelah disetujui, alarm patokan sesi berikut ≤30 hari |
| `pola` (C11) | `get_ended_session_list` (≤40 sesi/kampanye) → kelompok nama sesi; ≥3 sesi & ≥80% hari sama = mingguan; tanggal yang muncul di ≥2 bulan = bulanan; prediksi + perkiraan tutup nominasi (median jeda tutup→tayang). **Prediksi, bukan jadwal resmi** |
| `ght` (C12) | exit 2 bila PERINGATAN/TOLAK. `get_item_match_list` (Rekomendasi) + `get_item_ongoing_list` (Dinominasikan): bersih di harga kini & `must_win_floor_price`; PERINGATAN bila menang tapi bersih < target atau must-win turun >10% sejak snapshot lalu (must-win berubah harian, bisa −48%/hari); TOLAK bila bersih di must-win < target atau stok ≤ `suggested_stock` |
| `nominasi-pintar` (C13) | `--port` = rekam halaman; offline: `--file <snapshot nominasi-pintar \| rekaman [{url,json}]>` atau snapshot terbaru. Snapshot menyimpan `toggle`, `sign_contract_type`, baris `p0_floor_price`/`p0_hard_check_price` (Rp); `kolektor` menyalin ringkasan terakhir ke snapshot kampanye (`nominasi_pintar`). Exit 2 bila RUGI. rekam halaman `cmt/easy-nomination`: `p0_floor_price`, `p0_hard_check_price`; **RUGI** bila bersih di hard-check < target (user menonaktifkan baris), **PERIKSA** bila bersih di floor < target (isi Harga Promo Terbaik ≥ harga minimum). Halaman memuat 10 baris pertama; sisanya dicek di UI |
| `fs-slots` (C8) | `get_time_slot_id` (≤7 hari; sesi berubah per hari & kampanye), `check_shops` (syarat toko, maks item/sesi), `get_item_criteria` + `pair_ids` (kriteria per kategori, **jangan hardcode**): harga maks = min(harga × (1 − diskon min%), low7 − 1 bila `need_lowest_price`); IKUT bila bersih ≥ target; alarm patokan untuk sesi kampanye berikut. `--saran` memanggil `get_isfs_price_suggestion` (butuh model_id asli; satuan [cek]) |

Fakta sesi (eksplorasi 10-12-2026): jam tutup khas 23:59, **14:00 hari puncak**, 21:00 pembukaan; setelah disetujui (Big Campaign) harga promo boleh naik/turun tetapi **stok promo tidak boleh dikurangi**; voucher kampanye wajib maks. diskon, ≤20 voucher/penjual (12.12); Co-Fund min. anggaran Rp250rb/sesi, 3 slot, voucher wajib berlaku penuh sesi & tampil di semua halaman; FS Toko: sesi hari biasa 00–12/12–18/18–24, Rabu 5 sesi, tanggal kembar 6 sesi 10 menit pertama, kriteria kategori tertentu diskon 5–99% & harga < terendah 7 hari, lainnya 1–99%, stok 1–350, maks 50 produk/sesi.

