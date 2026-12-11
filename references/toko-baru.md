# Toko Baru & Calon Penjual: 0 → 10 → 100 Pesanan

as_of: 2026-12-11 · Sumber: edu 21232 (Cara Cepat Dapatkan Pesanan Pertama, 04-09-2026), 17955 (Pesanan Pertama), 9975 (Anti-Brushing), 7070/1762 (Poin Penalti), 3229 (syarat Dikelola Shopee), 28568 (Free Trial Promo XTRA), 6922/27684 (Gratis Ongkir XTRA), file referensi skill yang dirujuk per poin. `[cek]` = belum terverifikasi.
File terkait: `strategi.md` (ritme normal, §3 template), `seo-listing.md`, `alat-promo.md`, `biaya.md`, `iklan.md`, `kesehatan-akun.md`, `operasional.md`, `ritme-kerja.md` §1.6 (ritme toko baru).

Kenapa file ini ada: Aturan 0 (analisa dulu) dan template `strategi.md` §3 mengandalkan **baseline 30 hari** (pesanan, konversi, pengunjung). Toko yang belum punya toko, baru buka, atau 0 pesanan tidak punya baseline. Di sini KPI diganti **ambang tahap** (pesanan ke-1, ke-10, ke-100) dan metrik kesehatan dasar.

---

## 1. Deteksi tahap toko (aturan untuk skill & integrator)

| Tahap | Aturan (dievaluasi berurutan) | Playbook |
|---|---|---|
| **calon** | User belum punya toko / belum login Seller Centre / browser tidak tersedia | §2 (tanpa browser) |
| **nol** | toko **muda** dan `tren.d30.pesanan == 0` | §3 |
| **awal** | toko **muda** dan `tren.d30.pesanan` 1–9, **atau** data pesanan belum ada tapi toko baru | §3 |
| **tumbuh** | toko **muda** dan `tren.d30.pesanan` 10–99 | §4 |
| **sepi** | toko **lama** (tidak muda) dengan `tren.d30.pesanan` 0–9: toko tidur / penjualan anjlok, **bukan** toko baru | `strategi.md` §3 + §2 (diagnosa penurunan); semua alarm tetap aktif |
| **normal** | selebihnya (≥100 pesanan/30 hari, atau toko lama ≥10 pesanan/30 hari) | `strategi.md` §3 |
| tidak diketahui | tidak ada snapshot, atau data pesanan tidak sah (negatif) | jalankan `analisa-toko.js` dulu (onboarding) |

- "Toko baru" = `is_new_shop === true`; bila `is_new_shop` tidak terbaca, umur < 30 hari.
- "Toko muda" = toko baru, **atau** (hanya bila `is_new_shop` tidak terbaca) umur < 90 hari. Bila `is_new_shop` terbaca `false`, proksi umur diabaikan: proksi itu bisa salah (toko lama yang membuat ulang semua listing terbaca muda), dan salah tebak ke arah "lama" hanya berarti alarm tetap penuh.
- Fungsi murni: `require('scripts/operasional').tahapToko({ is_new_shop, pesanan_30, umur_hari })` → `{ tahap, baru, muda, tekan_alarm, baseline_30_hari, rujukan }` (diuji di `tests/operasional.test.js`). `tekan_alarm` = true hanya untuk nol/awal.
- `analisa-toko.js` menyimpan `toko.is_new_shop` dan `produk[].create_time` di snapshot; `lib-analisa.js` `tahap(S)` memanggil fungsi di atas, mencetak baris **"Tahap toko: … → rujukan"** di laporan analisa, dan bila `tekan_alarm` menurunkan "Volume 30 hari belum memenuhi Star" / "N dari 7 hari tanpa pesanan" ke INFO. `next-actions.js` lalu memberi aksi "Toko tahap … : ikuti toko-baru.md §3/§4" untuk toko muda. Rating 0 (belum ada penilaian) tidak dianggap rating buruk.

Sumber data (baca-saja, teramati 11-12-2026):
| Sinyal | Endpoint / field | Catatan |
|---|---|---|
| Toko baru | `POST /api/mkt/cmt/commonscene/get_shop_metric` → `data.is_new_shop` (bool) | Definisi & masa berlaku "baru" dari Shopee tidak dipublikasikan [cek] |
| Pesanan 30 hari | snapshot `tren.d30.pesanan` (analisa-toko.js) | Data BI siap ±09:00 WIB |
| Umur toko (proksi) | `create_time` produk tertua di `search_product_list` | `get_shop_info` / `selleraccount/shop_info` tidak memuat tanggal buka toko (teramati); produk tertua = batas bawah umur, bisa lebih muda dari toko [cek] |
| Rekomendasi alat untuk toko serupa | `GET /api/marketing/v4/public/get_mkt_rcmd_tool/` → `rcmd_tools[].is_new_seller` | eksplorasi alat-promo |
| Program penjual baru (iklan) | `qss/get_info/` | null di toko uji (bukan toko baru) [cek isi untuk toko baru] |

`node scripts/operasional.js gudang --port <p> --shop <id>` sudah mencetak `is_new_shop` dan umur produk tertua.

Perilaku skill per tahap:
- **sepi** (toko lama): perlakukan sebagai masalah, bukan awal perjalanan. Alarm "volume Star" dan "N hari tanpa pesanan" **tetap KUNING/MERAH**; jalankan diagnosa penurunan `strategi.md` §2 (kapan mulai turun, stok, harga, tarif, kesehatan akun) sebelum memberi playbook. Bagian §3 di bawah boleh dipinjam per butir (mis. audit listing), tidak menggantikan diagnosa.
- **calon / nol / awal**: Aturan 0 tetap berlaku bila toko sudah ada (analisa tetap dijalankan, cepat karena katalog kecil), tetapi laporan **tidak** memakai tren/baseline; saran diambil dari §3, bukan dari `strategi.md` §2–3. Peringatan "Volume 30 hari belum memenuhi Star" dan "N hari tanpa pesanan" dianggap **wajar** di tahap ini, bukan alarm.
- **tumbuh**: baseline 30 hari mulai bermakna tapi kecil (n < 100) → bandingkan per minggu, jangan simpulkan konversi per SKU dari < 100 pengunjung.

---

## 2. Mode calon penjual (tanpa browser, tanpa login)

Tanpa Seller Centre, skill hanya konsultasi; **tidak ada** analisa toko, tidak ada snapshot. Jangan meminta user membuat akun lewat skill; pembuatan akun, verifikasi, rekening, dan KTP dilakukan user sendiri di aplikasi/Seller Centre.

### 2.1 Urutan konsultasi
1. **Produk & kategori**: minta jalur kategori L1 > L2 > L3 yang akan dipakai (sama dengan pilihan di form tambah produk). Kategori menentukan admin & grup GOX (`kategori.md`, `data/tarif.json`). Bila user belum tahu, cari jalur dari produk sejenis di Shopee (`pesaing.js`/halaman produk publik) lalu konfirmasi.
2. **Hitung harga jual minimum** dengan `harga.js` (offline, tidak butuh login), dari HPP + target bersih per pcs:
   ```
   node scripts/harga.js --kategori "L1 > L2 > L3" --target <bersih/pcs> [--qty <min beli>] [--berat <gram> --dim PxLxT]
   node scripts/harga.js --kategori "L1 > L2 > L3" --gox --target <bersih/pcs>          # bila ikut Gratis Ongkir XTRA
   node scripts/harga.js --admin <persen> --gox-grup <A..H> --gox --target 30000         # bila jalur kategori belum pasti
   ```
   Contoh sintetis: `--admin 8 --gox-grup F --gox --target 30000` → harga rekomendasi Rp37.899 (admin 8% + GOX F 9,5%). Persen admin Non-Star/Star/Mall dan GOX per kategori ada di `biaya.md`; selalu tampilkan komponen dan tanggal tarif.
3. **Bandingkan dengan pasar**: harga per unit produk sejenis (edu 21232: "harga kompetitif"). Bila harga minimum > harga pasar: ubah isi paket (qty/bundle, `strategi.md` §1.1), cari HPP lebih rendah, atau pilih produk lain. Jangan menurunkan target bersih di bawah HPP + biaya.
4. **Ongkir & berat**: berat/dimensi riil menentukan Ukuran Khusus (≥5 kg / sisi ≥60 cm / ≥20.000 cm³ → GOX lebih tinggi, `operasional.md` §4).
5. **Ringkas keputusan**: tabel per produk (harga minimum tanpa GOX, dengan GOX, harga pasar, selisih) + rekomendasi program (§2.2).

### 2.2 Syarat, biaya, program di awal
| Hal | Fakta | Sumber |
|---|---|---|
| Biaya wajib | Biaya admin per kategori + biaya proses pesanan per pesanan; PPh sesuai status | `biaya.md` |
| Gratis Ongkir XTRA | **Opsional**, gabung/berhenti kapan saja lewat Pengelolaan Program Saya; proses maks. 2 hari kalender; biaya % per grup kategori A–H (Non-Mall per 1-12-2026) maks Rp60rb/qty (ukuran biasa), Rp80rb (khusus) | edu 6922, 27684 |
| Promo XTRA | Opsional, biaya layanan 4,5% maks Rp60rb/qty; voucher lebih besar untuk pembeli | edu 21232, 18196, `biaya.md` §4 |
| Free Trial Promo XTRA / XTRA+ | 14 hari (Promo XTRA 0%, XTRA+ 4,5%), batch per paruh bulan, **otomatis lanjut tarif penuh** bila tidak berhenti lewat halaman khusus. Syarat teramati: toko aktif & ada pesanan 7 hari, tidak Mode Libur → toko 0 pesanan kemungkinan belum layak | edu 28568; syarat dari halaman program (eksplorasi) [cek per batch] |
| Program Sukses UMKM Baru / masa bebas biaya penjual baru | Versi 2025 (sumber sekunder): gratis admin 50 pesanan pertama, gratis GOX 500 pesanan, voucher toko | `kampanye-subsidi.md`, `biaya.md` §8 #5 **[cek: belum ada artikel edu 2026; jangan dijanjikan]** |
| Dikelola Shopee (gudang Shopee) | **Belum untuk toko baru**: syarat toko terdaftar ≥3 bulan dan rata-rata ≥50 pesanan/hari | edu 3229 |
| Star | ≥20 pesanan (atau ≥Rp20 jt) dan ≥10 pembeli per 30 hari + metrik kesehatan | `kesehatan-akun.md` §1.1 |

Saran default untuk toko baru: **GOX ya bila harga dengan GOX masih ≤ harga pasar** (edu 21232 menyebut GOX & Promo XTRA sebagai cara tercepat pesanan pertama); Promo XTRA / free trial ditimbang setelah ada pesanan (biaya 4,5% dari omzet yang belum ada, dan trial butuh pesanan 7 hari) [cek].

---

## 3. Playbook 0 → 10 pesanan pertama

Sasaran: 10 pesanan selesai tanpa batal/terlambat, ≥3 ulasan asli, chat ≥80%. Waktu wajar 2–4 minggu [cek, bervariasi per kategori]. Maks 3 aksi per hari (`strategi.md` §3).

### 3.1 Hari 0–3: fondasi (GRATIS)
- [ ] **Profil toko**: nama, logo, deskripsi, alamat pickup, rekening (user). Jam operasional pickup diisi (`operasional.md` §2) — wajib sebelum pesanan pertama.
- [ ] **Jasa kirim**: aktifkan Reguler + Hemat (COD bila sanggup), Instant/Same Day hanya bila bisa mengemas ≤1 jam (`operasional.md` §1, §3). Lebih sedikit jasa kirim yang pasti dikerjakan > banyak tapi telat.
- [ ] **Katalog fokus 5–10 SKU** dalam 1–2 kategori yang nyambung (sinyal kategori toko, `strategi.md` §3.3). Lebih baik sedikit listing lengkap daripada banyak listing tipis.
- [ ] **Listing lengkap per SKU** (`seo-listing.md` §2–4, checklist §9): judul kata kunci + ukuran/isi tanpa kata terlarang, 6–9 foto (foto 1 latar bersih), 1 video, **atribut terisi semua**, berat & dimensi riil, variasi yang relevan (edu 21232: variasi menambah peluang dibeli).
- [ ] **Harga masuk**: harga = max(harga minimum `harga.js`, harga yang bersaing). Bila harus lebih murah dari pasar untuk 10 pesanan pertama, **pakai voucher/diskon terbatas waktu**, jangan turunkan harga dasar (harga dasar menjadi patokan kampanye & Garansi Harga Terbaik, `kampanye-subsidi.md`). Catat harga ke ledger (`price-ledger.js`) sejak hari 1.
- [ ] **Stok riil** per SKU; jangan stok fiktif besar (stok habis setelah dipesan = batal = NFR, `operasional.md` §7).

### 3.2 Hari 3–14: dorongan pertama
| Aksi | Label | Aturan |
|---|---|---|
| Gratis Ongkir XTRA | BERBAYAR % (per pesanan) | Ikut bila lolos §2.2; hitung ulang harga dengan `--gox` |
| **Voucher Pembeli Baru** | G1 | 1× per pembeli (edu 16176); nilai kecil (mis. 5–10% maks Rp5–10rb) agar tidak menarik pemburu voucher (`alat-promo.md` §1, #8). Hitung kasus terburuk: `harga.js ... --voucher <Rp>` harus ≥ target |
| **Voucher Ikuti Toko** | G1 | Menambah pengikut = kuota Chat Broadcast nanti (2× pengikut); periode ≤90 hari |
| Naikkan Produk | G0 | 5 produk tiap 4 jam (edu 21232); rotasi SKU inti pada jam ramai |
| Bagikan ke media sosial / WhatsApp | G0 | Kanal milik sendiri, **tanpa spam** (edu 21232). Kenalan boleh membeli sebagai pembeli sungguhan (bayar, terima barang, ulas jujur bila mau) |
| Harga Grosir / min. beli | G0 | Untuk produk murah: menaikkan nilai per pesanan, menutup biaya proses per pesanan |
| Kampanye yang terbuka untuk toko baru | G1 | Hanya sesi tanpa syarat riwayat penjualan; cek kelayakan di halaman kampanye & `kampanye.js guard` (banyak sesi mensyaratkan rating/penjualan/Promo XTRA) [cek per sesi] |

### 3.3 Ulasan awal yang sah
- Ulasan hanya dari **pembeli nyata** atas pesanan nyata. **Dilarang** (Kebijakan Anti-Brushing, edu 9975): pemalsuan pesanan, penilaian, pengikut, dan *likes* untuk menaikkan penjualan → poin penalti (edu 7070/1762). Termasuk: memesan sendiri/lewat akun kenalan tanpa transaksi riil, jasa "naikkan rating/pengikut", membayar ulasan di luar fitur resmi, meminta bintang 5 sebagai syarat imbalan.
- Cara sah: kemasan rapi + kartu terima kasih, pesan chat setelah pesanan selesai yang **mengajak menilai** tanpa meminta nilai tertentu [cek batas kebijakan chat], balas semua ulasan (termasuk yang buruk, sopan dan faktual), **Hadiah Penilaian** (fitur resmi, koin untuk ulasan berkualitas ≥50 karakter + foto/video; hanya Penjual Terpilih, anggaran min. 10.000 koin, `alat-promo.md` §7) bila sudah tersedia untuk toko.
- Skill **menolak** menyusun rencana yang melanggar poin di atas, walau diminta.

### 3.4 Operasional pesanan pertama
- Pesanan pertama: kemas & atur kirim **hari itu juga**, ikuti batas Masa Pengemasan (edu 17955 → 7093, `operasional.md` §1). Jalankan `operasional.js tenggat-kirim` begitu ada pesanan.
- Chat dibalas ≤12 jam termasuk akhir pekan (`kesehatan-akun.md` §4.1); aktifkan balasan otomatis/template.
- Video packing untuk setiap paket (bukti retur, `operasional.md` §6).
- Jangan pernah membatalkan karena stok habis atau meminta pembeli membatalkan (NFR / 2 poin).

---

## 4. Playbook 10 → 100 pesanan

Sasaran: ≥100 pesanan/30 hari atau syarat Star terpenuhi, rating ≥4,8, 0 poin penalti. Mulai di tahap ini **baseline 30 hari** dicatat (`insight.js kpi --periode past30days`).

| Minggu | Fokus | Aksi |
|---|---|---|
| 1–2 | Konversi listing | `insight.js diagnosis` per SKU (`seo-listing.md` §8.1): pengunjung tinggi tanpa beli → harga/foto 1/ulasan; impresi rendah → judul/kata kunci/atribut. Tambah SKU dari Produk Potensial setelah dihitung `harga.js` |
| 2–4 | Nilai pesanan | Paket Diskon bertingkat / Kombo / Harga Grosir (`strategi.md` §1.1); voucher toko dengan min. belanja ≥ rata-rata pesanan |
| 3–6 | Retensi | Funnel `strategi.md` §5: Voucher Ikuti Toko → Chat Broadcast (kuota 2× pengikut, hanya bila ada promo aktif) → Voucher Pembeli Terpilih untuk pembeli ulang |
| 4–8 | Subsidi | Free Trial Promo XTRA bila syarat terpenuhi (pengingat H-2 akhir batch, otomatis lanjut berbayar); Serbu Rabu/VIP/Co-Fund sesuai syarat (`kampanye-subsidi.md`), selalu lewat `kampanye.js guard` |
| 4+ | Iklan pertama | §5 |
| 6+ | Star | Pantau syarat volume & kesehatan (`kesehatan.js star`); Star memberi kepercayaan pembeli tetapi admin Star berbeda → hitung ulang harga saat status berubah (`biaya.md`) |

---

## 5. Kapan iklan pertama

Iklan **bukan** langkah pertama (urutan tuas `strategi.md` §1). Syarat sebelum iklan pertama, semua wajib:
1. SKU yang diiklankan: listing lengkap (§3.1), ≥3 ulasan asli **atau** ≥1% konversi organik dari ≥100 pengunjung [cek ambang; heuristik skill].
2. HPP diketahui → `node scripts/iklan.js bep --harga <Rp> --hpp <Rp> [--qty] + opsi biaya harga.js` → **LAYAK** dan ROAS BEP efektif (+PPN 11%) diketahui. Contoh sintetis: `iklan.js bep --harga 41999 --hpp 25000 --admin 8 --gox-grup F --gox` (admin 8% + GOX F) → ROAS BEP 5, BEP efektif 5,55. `--gox-grup` **tanpa** `--gox` tidak memotong GOX (hasilnya 3,39 / 3,76, terlalu rendah ±48% bila toko ikut GOX): selalu sertakan program yang benar-benar diikuti toko.
3. Modal uji kecil yang siap hilang: modal harian minimum × hari fase belajar (7 hari GMV Max, `iklan.md` §6/§10), dengan **tanggal akhir** dan **modal terbatas**.
4. `iklan.js preflight` lulus (tanpa BLOKIR) sebelum top up; top up dilakukan **user**.
5. Evaluasi setelah fase belajar: ROAS < BEP efektif 2 periode → hentikan, kembali ke §3/§4.

---

## 6. Metrik kesehatan sejak hari pertama

Toko baru paling rentan: satu pembatalan dari 5 pesanan = NFR 20%.
| Metrik | Batas | Alat |
|---|---|---|
| Pesanan Tidak Terselesaikan (NFR) | <10% per 7 hari (≥10% → 1 poin/minggu, edu 7070) | `operasional.js tenggat-kirim`, `retur` |
| Keterlambatan (LSR) | <10% | `tenggat-kirim` harian |
| Chat dibalas | ≥80% (target Star) | `kesehatan.js chat` |
| Masa Pengemasan | sesuai target di Kesehatan Toko | `kesehatan-akun.md` §4 |
| Poin penalti | 0 | `kesehatan.js` |
| Produk melanggar/diblokir | 0 | `insight.js alarm` |
| Rating | ≥4,5 (Star butuh target di kesehatan) | ulasan dibalas |

---

## 7. Pindah ke ritme normal

Pindah dari ritme toko baru (`ritme-kerja.md` §1.6) ke ritme normal (§1.1–1.5) dan template `strategi.md` §3 bila **salah satu**:
- `tahapToko(...).tahap === 'normal'` (≥100 pesanan/30 hari, atau toko lama ≥10 pesanan/30 hari), **atau**
- ≥30 hari sejak pesanan pertama **dan** ≥10 pesanan/30 hari (baseline 30 hari bermakna), **atau**
- Status Star tercapai.

Saat pindah: jalankan `laporan.js mingguan` untuk baseline, isi KPI `strategi.md` §3.5, aktifkan pengingat kampanye penuh.

---

## 8. Belum pasti [cek]
| # | Hal | Status |
|---|---|---|
| 1 | Definisi & masa berlaku `is_new_shop` | tidak dipublikasikan; teramati false di toko uji lama |
| 2 | Program insentif penjual baru 2026 (bebas admin/GOX N pesanan) | hanya sumber sekunder 2025 |
| 3 | Syarat Free Trial Promo XTRA untuk toko 0 pesanan | halaman program menyebut ada pesanan 7 hari; cek per batch |
| 4 | Ambang konversi/ulasan sebelum iklan pertama (§5.1) | heuristik skill, bukan aturan Shopee |
| 5 | Batas isi chat yang mengajak menilai | belum ada artikel edu yang dibaca |
| 6 | Tanggal buka toko langsung (bukan proksi produk tertua) | belum ditemukan field-nya |
