# Iklan Eksternal, Affiliate (AMS), Live & Video (+ ringkasan iklan)

as_of: 2026-12-11 · Sumber: edu Seller Centre (`seller.shopee.co.id/edu/article/<id>`), halaman & API Seller Centre baca-saja ("eksplorasi 10-12-2026", uji live `affiliate.js status` 11-12-2026).
Tanda: **[cek]** = belum terverifikasi / bertentangan. Tarif & syarat dianggap basi setelah 30 hari.

Prinsip: iklan & komisi adalah tuas **terakhir** (urutan tuas di `strategi.md` §1). Semua top up, pengaturan komisi, pembayaran tagihan, dan pendaftaran program dilakukan **user sendiri** di UI; skrip hanya membaca dan menghitung.

---

## 1. Iklan Shopee (PAS) → lihat `iklan.md`
Detail iklan (jenis & modal minimum, satuan API PAS, bid, fase belajar & aturan ubah, Proteksi ROAS, fitur penambah belanja, preflight top up, laporan) ada di **`iklan.md`** beserta skrip `scripts/iklan.js` (snapshot, preflight, bep, ubah, modal, hemat-gox, mingguan). Ringkas:
- 7 hari pertama jangan ubah; setelah itu ≤1 perubahan/hari, ≤20% (`iklan.md` §6).
- Saldo iklan prabayar + PPN 11%, tidak bisa refund; **top up bisa menghidupkan kampanye lama yang masih "Berjalan"** → wajib `iklan.js preflight` dulu (`iklan.md` §10).

### 1.2 Saldo iklan
Urutan potong saldo, Bonus Saldo 1:1, Isi Saldo Otomatis (ambang & dari Penghasilan): `iklan.md` §3.

## 2. Rumus keputusan iklan → `iklan.md` §5 dan §9
`ROAS_BEP = 1 / margin_sebelum_iklan`, `ROAS_BEP_efektif = 1,11 / margin` (`iklan.js bep`). Program Hemat Biaya Layanan GOX (biaya iklan bersih ≥4% penjualan 30 hari, edu 27370): `iklan.md` §9 (`iklan.js hemat-gox`).

---

## 3. Iklan Eksternal Shopee (kategori edu sub_cat 2239)
Akses: Pusat Promosi → Iklan Eksternal Shopee. Saldo terpisah, PPN 11%. **Membuat akun = menyetujui S&K → izin eksplisit user.**

| Iklan | Platform | Modal min/hari | Rekomendasi | Catatan |
|---|---|---|---|---|
| Meta CPAS (edu 12270, 28-07-2026) | Feed FB & IG; Live FB via Ads Manager | Rp144.000, min 3 hari | ≥14 hari | Pilih ≥5 produk bila spesifik; akun dibuat ≥14 hari sebelum iklan pertama |
| Google (edu 20597, 18-08-2026) | Search, Shopping, YouTube | Rp144.000 | Rp350.000, ≥14 hari; ubah dana ≤1×/3 hari | Review Google ≤5 hari kerja |
| TikTok VSA (edu 28597, 21-10-2026) | TikTok Video Shopping Ads | Rp375.000 | Rp630.000, ≥14 hari | Maks 30 iklan aktif; rilis bertahap |
| Iklan Affiliate Meta (edu 27976, 16-10-2026) | FB/IG Reels memakai konten affiliate | Rp615.000 | ≥14 hari | CPM; tanpa target ROAS; konten harus sudah ≥1 pesanan; ROI = penjualan ÷ (komisi + biaya iklan) |

Insentif CPAS/Google hanya undangan (umumnya Mall). Untuk toko kecil/margin tipis: 14 hari × Rp144rb–615rb = Rp2–8,6 jt → **prioritas rendah / Skip**.


---

## 4. Affiliate Marketing Solution / AMS
Akses: `seller.shopee.co.id/portal/web-seller-affiliate/<slug>` (Beranda `homepage`, KomisiXTRA Produk `open_campaign`, KomisiXTRA Khusus `target_campaign`, Promo MCN `mcn_campaign`, Sampel `free_sample`, Metrik `dashboard`, Laporan Konversi `conversion_report`, Validasi Tagihan `validation_bill`). Semua penjual (Non-Star/Star/Star+/Mall); tidak untuk produk digital & obat bebas (edu 11241, 24-09-2026).

### 4.0 Skrip `scripts/affiliate.js`
| Subperintah | Browser? | Isi | Exit 2 bila |
|---|---|---|---|
| `komisi --harga --tarif [--tl] [--hpp\|--target] [--mcn] [--rek-min] [--laba-min <%\|Rp>]` + opsi biaya `harga.js` | tidak | komisi/pcs (+PPN), bersih sebelum/sesudah, **tarif maks impas** (laba 0 terhadap HPP/target) dan **tarif maks aman** (sisa laba ≥ `--laba-min`), **harga agar bersih tetap** (…99), kelayakan Promo MCN | tarif > tarif maks / > 80%, atau peringatan (di bawah rekomendasi kategori, >30%) |
| `status --port --shop [--tarif-maks]` | ya (baca-saja) | → `shopee-data/<shop>/affiliate/<tgl>.json`: batas tarif, izin, rekomendasi tarif kategori toko, produk berkomisi per status/tarif, **Terminating + tanggal berakhir**, KomisiXTRA Khusus, sampel, AMS Max, tagihan, kinerja 30 hari (D-1), Promo MCN di kategori toko | ada peringatan (tarif < rekomendasi, tagihan menunggak, status komisi tidak normal) |
| `konversi --port --shop [--hari 30] [--sampai]` | ya | → `affiliate-konversi/`: pesanan, penjualan, komisi, PPN, total dipotong, % langsung vs tidak langsung, sumber eksternal, pembeli baru/lama, ROI, **tarif efektif riil** = dipotong ÷ penjualan. **Tanpa** nama/username/ID affiliate & order_sn (whitelist field) | – |
| `konten --port --shop [--dim 30d]` | ya | → `konten/`: izin live, Live & Video (penonton, efektif, completion, GMV toko vs via kreator lain, funnel), Promo Livestream Affiliate aktif/maks; saran | – |
Semua subperintah kolektor bisa `--file <snapshot.json>` (ringkas ulang tanpa browser) dan `--json`.

### 4.1 Aturan & batas
| Aspek | Aturan | Sumber |
|---|---|---|
| KomisiXTRA Produk (open) | Untuk semua affiliate, semua/beberapa produk; toggle "Otomatis Tambahkan Produk Baru" dengan tarif default | edu 11241; UI `open_campaign` |
| KomisiXTRA Khusus (targeted) | Affiliate tertentu; ≤1.000 produk & ≤200 affiliate per pengaturan; **wajib > komisi produk**; bisa + Promo Livestream Affiliate & sampel | edu 11241; `config/ams` |
| Batas tarif | Maks **80%**, peringatan di atas **30%**; Promo MCN maks 80% | `config/ams`, eksplorasi 10-12-2026 |
| Komisi level toko | Minimum **0,5%** | `GetShopCampaignMinCommissionRate` (`500`), eksplorasi 10-12-2026 |
| Rekomendasi tarif | Per kategori dari API (`GetRcmdCommissionRateByCategory` min–maks; contoh Makanan & Minuman ±4,3–9,3%). Patokan umum edu: FMCG/kebutuhan harian 8–10% · fashion 8–10% · lifestyle 6–8% · elektronik 2–4% (aksesoris 4–6%) | eksplorasi 10-12-2026; edu 11241 |
| Pesanan langsung / tidak langsung | 100% / **50%** tarif (beli produk lain di toko setelah klik), tanpa batas pesanan (`orderCap 0`). Atribusi **7 hari** sejak klik; klik link non-affiliate memutus | `QueryAmsOrderBillingRateForSellerWithCache` `billingRate 50000`, eksplorasi 10-12-2026 & uji live 11-12-2026; edu 11241 |
| Dasar komisi | Total bayar pembeli **setelah voucher** (penjual/Shopee), tanpa ongkir; + **PPN 11% atas komisi**, dibulatkan ke rupiah | edu 11241; laporan konversi 10/10 pesanan cocok (eksplorasi 10-12-2026) |
| Beberapa komisi aktif | Dipakai yang **tertinggi** | edu 11241 |
| Cara potong | Per pesanan dari **pelepasan dana** ±7–10 menit setelah pesanan selesai; sisanya tagihan bulanan (Validasi Tagihan) dari **Saldo AMS**/Saldo Penjual (dicoba s.d. H+7) → link bayar tgl 18 bulan berikutnya; **tidak bayar → Saldo Penjual dibekukan**. `have_than_seven_day_svs` = tagihan > 7 hari belum dibayar | laporan konversi (`ams_deduction_method 2`), `validation/payment_info`, edu 11241 |
| Validasi | Hanya pesanan sah (`fraud_status 1`); ±36 jam setelah selesai; refund komisi retur ≤60 hari kerja; bulan validasi ±1–2 bulan setelah pesanan | edu 11241; laporan konversi |
| **Menghapus/menghentikan komisi** | Tetap berlaku **7 hari penuh**: status `Terminating`, berhenti 00:00 WIB hari ke-8 (`pendingTerminatedTime`) | eksplorasi 10-12-2026, uji live 11-12-2026 |
| Menurunkan komisi | Efektif 00.00 besok; affiliate dapat **Proteksi Komisi 7 hari** (tarif lama, `commissionProtectionList`) | edu 11241; GQL `GetOpenCampaignProducts` |
| Upload massal | ≤10 MB, ≤10.000 produk/file, ≤10 tugas berjalan | `GetOpenCampaignMassUploadConfig` |
| Sampel Gratis | Affiliate wajib posting ≤**7 hari** setelah terima; biaya = HPP + ongkir; persetujuan hanya di web | `GetFreeSampleConfig` |
| Sampel Dana Kembali | Jendela **60 hari**, target pesanan 1–30 (default 6); dana kembali bila target tercapai | `GetFreeSampleConfig` |
| Promo MCN | Daftarkan produk + komisi ≥ tarif minimum promo (umumnya **10–20%**), MCN menyetujui | `GetMCNCampaignList` `totalCommissionRate` (×1.000), eksplorasi 10-12-2026 |
| AMS Max | Komisi dikelola otomatis Shopee; perlu izin (`hasAmsMaxPermission`) | `permission/initial` [cek arti `status`] |
| Data dashboard | D-1 (`latest_report_date`); leaderboard mingguan | eksplorasi 10-12-2026 |
| Subsidi Shopee | Pada kampanye tertentu Shopee ikut menanggung komisi (`shopee_subsidy`) | [cek mekanisme] |

### 4.2 Rumus (terbukti dari laporan konversi, eksplorasi 10-12-2026)
```
faktor          = 1 − 0,5 × porsi_tidak_langsung        (porsi 0..1; semua tidak langsung → 0,5)
komisi_rp/pcs   = harga_bayar × tarif × faktor × 1,11   (harga_bayar = setelah diskon & voucher, tanpa ongkir)
tarif_maks      = (bersih_tanpa_komisi − HPP) ÷ (harga_bayar × 1,11 × faktor)     ← IMPAS: laba 0
tarif_maks_aman = (bersih_tanpa_komisi − HPP − laba_min) ÷ (harga_bayar × 1,11 × faktor)   ← AMAN: laba_min tersisa
harga_tetap     = harga …99 terendah dengan bersih(harga, komisi) ≥ bersih tanpa komisi
Promo MCN layak hanya bila tarif_min_promo ≤ tarif_maks
```
Contoh: Rp35.985 × 4% × 50% = Rp719,7 → ×1,11 = **Rp799** (laporan konversi); edu: Rp50.000 − voucher Rp5.000, 10% → Rp4.500 + PPN Rp495 = **Rp4.995**. Keduanya diuji di `tests/affiliate.test.js`.
`harga.js --ams <%> --ams-tl <%>` (tumpukan promo) dan `harga.js --ams-maks` memakai rumus yang sama.

### 4.3 Cara memakai (keputusan)
**Aman ≠ impas.** `tarif_maks` = tarif yang membuat laba per pesanan affiliate tepat **nol** (di atasnya rugi; di angka itu pun kerja tanpa untung). `tarif_maks_aman` = tarif yang masih menyisakan **laba minimum** (`--laba-min 15%` atau `7,5` = persen harga jual; `--laba-min Rp5000` atau `5.000` = Rp/pcs; bulat < 100 tanpa tanda = persen, bulat 100–999 tanpa tanda ditolak karena ambigu). Pilih tarif ≤ **tarif maks aman**; tarif di antara aman dan impas = PERINGATAN (laba tergerus), di atas impas = TIDAK LAYAK. Bila laba minimum tidak tercapai bahkan di tarif 0%, `tarif_maks_aman` = **tidak ada** (null, bukan 0%); bila bersih tanpa komisi pun < HPP, `tarif_maks` = tidak ada dan keputusan TIDAK LAYAK.
Dengan `--kategori`: `--rek-min` default = batas bawah patokan edu 11241 (FMCG/kebutuhan harian 8%, fashion 8%, lifestyle/kecantikan/rumah 6%, elektronik 2%, aksesoris elektronik 4%). Bila `--hpp` juga ada dan `--laba-min` tidak diberi, skrip mencetak tarif maks aman terhadap batas bawah "Margin tipikal" kategori (`kategori.md` §1: fashion 18%, kecantikan 15%, rumah tangga dapur & makan 12%, perawatan rumah/elektronik/kebutuhan harian "Tipis" 5%; aksesoris HP "Tinggi" dan kategori tanpa angka = tanpa patokan) **sebagai catatan informasi saja**: keputusan tidak berubah. Alasannya: margin tipikal adalah laba **sebelum** komisi, jadi bukan laba yang wajib tersisa sesudah komisi. Tabel patokan ini berkeyakinan rendah [cek] dan perlu ditinjau user; tanyakan laba minimum yang diinginkan user lalu pakai `--laba-min` (angka user selalu menang dan memengaruhi keputusan). Tanpa `--hpp`, tarif maks aman = tarif maks terhadap `--target` (target dianggap sudah HPP + laba; dicatat di `catatan`, bukan peringatan).
1. **Hitung dulu**: `affiliate.js komisi` per SKU dengan HPP (+ `--laba-min` atau `--kategori`). Tarif rekomendasi kategori > tarif maks aman → AMS tidak kompetitif di harga ini tanpa mengorbankan laba: pakai paket/bundel bernilai lebih tinggi, atau harga kanal yang menampung komisi (`harga_tetap`), atau lewati.
2. **Mulai kecil & per hasil**: AMS dibayar hanya per pesanan selesai (tanpa modal di depan). Mulai dari SKU bermargin, tarif di rentang rekomendasi tetapi ≤ **tarif maks aman**. Produk baru: tarif ≥ rekomendasi min + sampel (biaya sampel dihitung sebagai biaya pemasaran).
3. **Baca `affiliate.js status`** mingguan:
   - produk di bawah rekomendasi minimum → affiliate jarang memilih; naikkan hanya bila ≤ tarif maks;
   - `Terminating` → komisi masih dipotong sampai tanggal berakhir; jangan hitung hemat sebelum tanggal itu;
   - semua pesanan tidak langsung → affiliate mempromosikan produk lain/toko, bukan SKU berkomisi; tarif efektif riil ≈ setengah tarif diset;
   - banyak hari klik tanpa pesanan → cek harga/ulasan/stok halaman produk sebelum menaikkan tarif;
   - tagihan menunggak > 7 hari → **minta user membayar** di Validasi Tagihan (risiko Saldo Penjual dibekukan).
4. **`affiliate.js konversi`** bulanan: ROI = penjualan ÷ total dipotong; bandingkan tarif efektif riil dengan ROAS_BEP iklan (`iklan.md` §5) untuk memilih kanal berbayar yang lebih murah.
5. Menaikkan/menurunkan/menghapus komisi, mendaftar Promo MCN, menyetujui sampel = **aksi user di UI** dengan persetujuan eksplisit. Ingat: hapus/turun baru efektif 7 hari kemudian.

### 4.4 Catatan teknis API (eksplorasi 10-12-2026, uji live 11-12-2026)
- REST GET `/api/v3/affiliateplatform/{config/ams, permission/initial, validation/payment_info, dashboard/latest_report_date, dashboard/seller_daily, conversion/report/list}`, `/api/v1/affiliateplatform/commissions/frozen-status`. Uang ×100.000, tarif ×1.000 (`4000` = 4%, `50000` = 50%), waktu epoch detik WIB; `32503651199` (tahun 3000) = tanpa batas. `seller_daily`: per hari `ymd, actual_amount, order_count, seller_gross_commission, clicks`; total `total_actual_amount, total_seller_commission, total_roi, clicks, seller_attribution_breakdown`. `total_seller_commission` = komisi **sebelum PPN** (snapshot uji: tepat tarif × penjualan; uji live 11-12-2026) → `status` mencetak ROI = penjualan ÷ (komisi × 1,11), sama dengan `konversi`, plus `roi_dashboard` (tanpa PPN).
- GraphQL `POST /api/v3/affiliateplatform/gql` **hanya `query`** (guard `api()` menolak mutation). Dari tab JSON `tabBaru()` gql membalas **403**; dari halaman SPA Seller Centre berhasil (header keamanan disisipkan skrip halaman). `affiliate.js` memindah tab kolektornya ke beranda SC (navigasi saja, tanpa klik) sebelum membaca.
- Status Otomatis Tambah Produk / QuickCreate hanya ada sebagai **mutation** (halaman `open_campaign` memanggilnya sendiri): **jangan pernah** dipanggil dari skrip.
- Jangan baca `QueryAccountTc` / `GetSellerContact` (email/telepon pemilik). Data kreator (`creator/list`, leaderboard) = data pihak ketiga: bila perlu, simpan agregat saja; nama/username affiliate tidak disimpan.

---

## 5. Shopee Live & Video

### 5.0 Data & aturan keputusan (`affiliate.js konten`, eksplorasi 10-12-2026)
| Sinyal | Keputusan |
|---|---|
| `account/info.liveAuth` **false** | **Jangan usulkan** Live, Live XTRA, Iklan Live, Harga Spesial Live; fokus Video & affiliate |
| `liveAuth` true, belum ada data Live (`overview/v3` semua `null`) | Uji 1 sesi pendek (gratis) dulu sebelum Live XTRA |
| Video `videosWithProducts` = 0 | Tambah tag produk pada video (gratis) |
| Tayangan efektif (>3 dtk) < 30% tayangan | Perbaiki hook 3 detik pertama |
| `othersTransaction` > 0 (penjualan via video/live kreator lain) | Kanal ini ikut kena fee Live/Video XTRA bila aktif; hitung bersama komisi AMS |
| Promo Livestream Affiliate | Maks **1.000** promo aktif per tipe (`streaming_promotion/get_active_counts`); diskon ditanggung penjual |
Endpoint: GET `/api/supply/lm/sellercenter/account/info`, `/api/supply/lm/sellercenter/overview/v3?endDate&timeDim=1d|7d|30d`, `/api/supply/sellercenter/video/v3/overview?endDate&timeDim=1d|30d` (Rupiah biasa, durasi milidetik); POST `/api/v4/streaming_promotion/{get_active_counts,business_metrics}`. Daftar sesi live, video per item, demografi = tab SPA (butuh klik) → tidak dibaca. Bentuk respons (uji live 11-12-2026): `get_active_counts` → `active_promotion_counts[]{streaming_promotion_type, active_count, max_active_count}` (tipe 2 = Promo Livestream Affiliate); `business_metrics` → `data.date_range` + `data.data.{units, orders, buyers, sales, *_pct_diff}` (7 hari); satuan `sales` [cek] (nilai uji 0). Video tidak punya `timeDim=7d`: `--dim 7d` → Live 7d, Video 30d (dicetak terpisah).

### 5.1 Alat & biaya
| Item | Biaya |
|---|---|
| Siaran Live, upload Video, Harga Spesial Live Penjual | Gratis (diskon = biaya penjual) |
| Live XTRA (edu 19969, 10-11-2026) / Video XTRA (edu 26718, 16-11-2026) | **3%** (2% bila Promo XTRA/XTRA+), maks Rp20rb/qty, atas pesanan dari Live/Video (termasuk produk Anda di live/video kreator lain), **dikenakan walau voucher tidak dipakai**; dasar = harga setelah diskon/voucher penjual. Daftar sebelum **17.00 WIB** → efektif 00.00 (≤2 hari) |
| Koin Live | Dari saldo Koin Penjual (berbayar) |
| Iklan Live | CPM (lihat §1) |
| SMS Live (edu 27395, 10-04-2026) | Host/agency berbayar; kontrak 30 hari, ≥60 jam/bulan; **auto-renew, berhenti sebelum tgl 26**; tagihan H+7 |

### 5.2 Voucher disubsidi Shopee
| Voucher | Nilai | Untuk |
|---|---|---|
| Diskon Live reguler (edu 19113, 07-12-2026) | 5% s.d. Rp40rb, min Rp100rb, 1×/pembeli/minggu | Star/Star+/Mall |
| Live XTRA | 50% s.d. Rp10rb min Rp20rb (12–14 & 20–23.59, kuota terbatas); 50% s.d. Rp30rb min Rp60rb (20.00–20.05); 25% s.d. Rp100rb min Rp250rb (1×/hari); 5% s.d. Rp50rb min Rp100rb (1×/minggu); fashion & kecantikan 20% s.d. Rp50rb min Rp80rb | Peserta Live XTRA |
| Video reguler (edu 26724, 09-06-2026) | 15% s.d. Rp25rb, min Rp100rb, 1×/pembeli/hari | Star/Star+/Mall |
| Video XTRA | 50% s.d. Rp10rb min Rp20rb (12–14 & 20–23.59); 20% s.d. Rp50rb min Rp85rb (umum); 30% s.d. Rp50rb min Rp85rb (fashion & kecantikan) | Peserta Video XTRA |

**Kategori dikecualikan** dari voucher (dan dari fee XTRA): Shopee Supermarket, **Makanan & Minuman > Bahan Pokok > "Minyak & Bahan Pokok Lainnya"**, **susu formula**, alkohol, tisu, kompor/regulator gas, dll. (edu 19113, 26724). Kategori dikecualikan bukan alasan ikut Live/Video XTRA.

### 5.3 Praktik konten
- Video (edu 14453, 16-11-2026): **2–3 video/hari** (kebiasaan 100 penjual teratas), hook 3 detik, durasi 10–60 detik, ≥576 px, tag produk, tanpa watermark platform lain / "link di bio" / "keranjang kuning". Jenis: rekomendasi, tutorial, unboxing/packing, behind the scenes, edukasi.
- **Konten AI wajib berlabel** (edu 27618); ada penalti video (edu 21278) [cek isi].
- Live: penonton belum follow melihat pop-up Voucher Ikuti Toko setelah 10 detik; koin live ≤6 klaim/penonton/live.
- Misi Penjual sering memberi koin/saldo iklan kecil untuk live 30 menit atau menambah video ke produk.

### 5.4 Kapan XTRA layak
```
ikut Live/Video XTRA bila: Δpesanan_dari_voucher × laba_per_pesanan > fee% × omzet_kanal_Live/Video
```
Fee hanya untuk pesanan dari kanal itu; risiko rendah bila kanal kecil, tetapi berlaku juga untuk penjualan lewat kreator affiliate.

---

## 6. Klasifikasi biaya (ringkas)
| Kelas | Fitur |
|---|---|
| Gratis (G0) | Live, Video, daftar AMS, Affiliate Marketplace/Leaderboard/Kelola Affiliate/Cari MCN, chat affiliate, laporan, data & diagnosis iklan |
| Berbayar di muka (P) | Iklan Produk/Toko/Live/Banner, Iklan Eksternal, Iklan Affiliate Meta, sampel, Koin |
| Potongan per pesanan (B/K) | Live/Video XTRA, Isi Saldo Otomatis dari Penghasilan, komisi AMS KomisiXTRA Produk/Khusus/Promo MCN/AMS Max (+PPN 11%, tidak langsung 50%) |
| Berbayar sementara | Sampel Dana Kembali (kembali bila target pesanan tercapai ≤60 hari) |
| Subsidi Shopee (S) | Voucher Live/Video, Voucher Spesial Toko (butuh iklan aktif), Proteksi ROAS, bonus saldo, subsidi komisi AMS tertentu |
| Insentif biaya layanan | Hemat GOX bila iklan bersih ≥4% |

## 7. Konflik / celah
| # | Fakta | Status / default |
|---|---|---|
| 1 | Model biaya GMV Max | CPM (edu 17268) vs CPC (panduan SC). Evaluasi selalu pakai ROAS/ACOS aktual |
| 2 | Budget min Rp100rb/hari | Sekunder [cek] |
| 3 | Ambang Proteksi ROAS | Sekunder [cek] |
| 4 | ROAS di dashboard termasuk PPN? | [cek]; default ROAS_BEP × 1,11 |
| 5 | Iklan manual kata kunci di ID | [cek di UI] |
| 6 | Arti `op_frozen_status`, `amsMaxConsentMode`, `ams_bill_pay_type`, status AMS Max | [cek]; `op_frozen_status 1` dianggap normal |
| 7 | GraphQL AMS 403 di luar halaman SPA | Terbukti uji live 11-12-2026; kolektor membaca dari beranda SC |
| 8 | Bentuk respons `streaming_promotion/*` | Terbukti uji live 11-12-2026 (lihat §5.0); satuan `sales` & supply Live saat sudah pernah live tetap [cek] (toko uji belum pernah live) |
