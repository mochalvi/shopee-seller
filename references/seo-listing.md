# SEO Listing: Ranking Pencarian, Judul, Foto, Atribut, SSP, AI

Sumber: edu Seller Centre (`https://seller.shopee.co.id/edu/article/<id>`), API `get_product_constraints`, observasi SC. as_of **2026-12-10**. `[cek]` = belum terverifikasi. Bobot faktor ranking **tidak** dipublikasikan Shopee.

---

## 1. Faktor ranking

### 1.1 Resmi (edu 18278, 06-04-2023)
Produk dengan **tingkat konversi tertinggi** cenderung lebih dipilih. Tiga elemen:

| Elemen | Isi |
|---|---|
| Informasi Produk | Nama, kategori, atribut, deskripsi, foto/video, dan kecocokan dengan kata pencarian |
| Data Penjual | Konversi penjualan, ulasan & penilaian, aktivitas (kecepatan chat & proses pesanan), performa (penalti) |
| Personalisasi Pembeli | Hasil berbeda per pengguna, demografi, **alamat/lokasi** |

- Tidak ada prioritas produk tertentu kecuali **iklan**.
- Membantu: nama terstruktur tanpa spam, deskripsi informatif, atribut lengkap (wajib + opsional), kategori benar, layanan baik, gambar jelas, **harga kompetitif**, status produk & toko normal.
- Spam kata kunci → diklik tapi tidak dibeli → konversi turun → ranking turun.
- Mengubah nama/deskripsi/kategori/atribut bisa **menggeser ranking**. Ubah bertahap, satu variabel per kali, catat tanggal.

### 1.2 Fitur pencarian (edu 17532, 06-02-2023)
- Urutan: **Terkait** (relevansi), **Terbaru** (dibuat/dinaikkan), **Terlaris** (terjual per bulan), **Harga**.
- Iklan tampil di baris pertama; ada Iklan Pencarian Toko.
- Filter yang sering dipakai pembeli: **COD**, opsi pengiriman, tipe penjual (Mall > Star+ > Star), penilaian ≥4, program promosi (Gratis Ongkir XTRA, Cashback XTRA), "Dengan Video".
- Pencarian gambar memilih **2.000 foto** paling mirip → foto harus unik dan relevan.
- Reputasi toko: tipe penjual, penilaian, pengikut, performa chat. Tingkat penalti tinggi → posisi turun (lihat `kesehatan-akun.md`).
- Aktifkan lebih banyak jasa kirim + COD. Produk beku: Instant/Same Day.
- Merek terdaftar di atribut membantu posisi.
- Riset kata kunci: autocomplete kolom cari (termasuk salah eja/slang), tool kata kunci Iklan Pencarian Produk, Panduan Penjualan > Kata Kunci Teratas (`/datacenter/selling/top-keywords`).

### 1.3 Pengungkit gratis lain
| Fitur | Aturan | Sumber |
|---|---|---|
| Naikkan Produk | 5 produk, cooldown 4 jam, naik ke atas tab "Terbaru" | edu 4520 |
| Perbaiki Produk Baru | Produk ≤30 hari; misi Harga, Stok, Kualitas Info → selesai semua = produk dinaikkan otomatis 1 hari kemudian. Syarat: Star/Star+/Mall atau (batal/retur <5% dan penilaian >4,0) | edu 20729 |
| Garansi Harga Terbaik | Label di kartu produk; ada auto-enroll; syarat stok | SC `/portal/marketing/realtime-bidding/list` [cek aturan di `kampanye-subsidi.md`] |
| GTIN/EAN | Opsional (8/12/13/14 digit); diklaim menaikkan hasil pencarian & visibilitas Google Shopping | edu 25650 (31-07-2025) |

### 1.4 Sumber sekunder (heuristik, confidence rendah)
Blog pihak ketiga 2026 mengklaim: momentum penjualan 7 hari/pertumbuhan 14 hari lebih berbobot dari total seumur hidup; kata kunci utama di 20 karakter pertama; atribut kosong memangkas trafik hingga 30%. **Tanpa sitasi resmi.** Boleh dipakai sebagai urutan prioritas, jangan dikutip sebagai aturan.

---

## 2. Judul (nama produk)

Format resmi: **Merek + Tipe/Spesifikasi + Model** (edu 16726). Untuk Google: Nama + Merek + Spesifikasi (edu 25650).

| Aturan | Sumber |
|---|---|
| Panjang 5–255 karakter (batas API); SSP: **>10 karakter** | `get_product_constraints`, edu 28064 |
| Huruf pertama tiap kata kapital; HURUF BESAR SEMUA hanya untuk merek | edu 1906 |
| Tanpa emoji, simbol, hashtag: `} ~ $ ^ { < ! * # ; % >` | edu 1906 |
| Tanpa kata/ejaan mirip diulang **>3×** (ejaan mirip = beda 1 huruf, panjang ≥4, mis. "sale"/"sales") | edu 28064 |
| Tanpa klaim berlebihan, komparatif, atau clickbait | edu 28064 |
| Wajib memuat merek atau jenis produk; judul bukan deskripsi | edu 28064 |
| Bahasa asing selain Inggris → 1 poin + dihapus | edu 7070 |
| Kontak pribadi / nama marketplace lain → 2 poin | edu 7070 |

### 2.1 Kata terlarang/berisiko di judul (`config/compliance.json`)
| Kata/pola | Status | Sumber |
|---|---|---|
| "Hot Item", "Best Seller", "Diskon", "Gratis Ongkir", harga (Rp…) | Dilarang | edu 1906 |
| "PROMO", "Murah Banget", "Termurah", "Paling…" | Hindari (kata promosi/clickbait, setara "Diskon"); bisa dianggap "judul menjebak" bila harga per unit tidak benar-benar murah | turunan edu 1906 + 28064 [cek] |
| "ORI", "Original", "100% Asli", "Dijamin Asli", "100% Original" | **Dilarang untuk Star** (klaim berlebihan); untuk semua toko: hanya bila bisa dibuktikan | edu 7001 |
| Barang bekas tanpa kata "Bekas"/kondisi | Dilarang (Star); tulis kondisi jelas | edu 7001 |
| Nama merek lain yang tidak dijual (numpang merek) | Spam/penyalahgunaan merek, 3/6 poin | edu 7070 |
| Emoji, simbol, hashtag, pengulangan >3× | Dilarang | edu 1906, 28064 |

### 2.2 Pola judul yang dianjurkan
`[Merek] [Jenis produk] [Varian/rasa/warna] [Ukuran/isi] [Kemasan/jumlah: isi N / 1 Karton isi N] [pembeda faktual: kirim cepat/kota]`
- Contoh generik: `Mi Instan Goreng Rasa Original 85 g Isi 5`, `Minyak Goreng Sawit 2 Liter Pouch 1 Karton Isi 6`.
- Taruh kata kunci volume tinggi di depan. Ambil dari Kata Kunci Teratas + autocomplete.
- Jumlah isi paket harus jelas di judul **dan** variasi, supaya harga per unit tidak terbaca menjebak.

---

## 3. Foto dan video (edu 16726, 02-06-2026; SSP edu 28064)

| Aspek | Aturan |
|---|---|
| Jumlah | Maks. 9 (termasuk cover). SSP: jumlah sesuai kategori; duplikat dihitung 1 |
| File | JPG/PNG/JPEG, ≤2 MB, resolusi maks. 1280×1280 |
| Rasio | Upload menyarankan 3:4 atau 1:1; **SSP mensyaratkan 1:1 penuh tanpa tepi putih** → pakai **1:1** |
| Isi | ≥85% produk terlihat; tajam, tidak blur/pecah |
| Background | Polos/satu warna, atau alami ≤3 warna dominan. Background ≥10% area, produk ≤90%, teks/grafis ≤25% area background |
| Watermark | Tidak boleh menutupi produk |
| Foto Produk Promosi | Khusus penjual terpilih: foto khusus untuk pencarian/rekomendasi, boleh beda dari cover |
| Video | MP4, ≤30 MB, 10–60 detik. Video ≥8 detik & ≥540×540 dari penjual terpilih **otomatis tersinkron ke Shopee Video** (keranjang oranye) |
| Konten AI | Konten AI di Shopee Video wajib diberi label (edu 27618) |

Urutan foto yang disarankan: cover jelas → sisi/kemasan → label isi/komposisi/ED → ukuran (pembanding) → isi paket (jumlah unit terlihat) → cara kemas/proteksi → sertifikat/izin (bila ada).

### 3.1 Gambar promosi harga (pelajaran lapangan 10-12-2026)

Dipakai untuk foto ke-2/ke-3 (bukan cover bila produk ber-SSP) agar harga per pcs, grosir, dan hemat terlihat.

1. **Angka dari kalkulator**, bukan perkiraan: `harga.js` untuk harga jual, tingkat grosir (rencana `--grosir 5,10,20`), dan bersih ≥ target. Simpan tabel angka bersama draf.
2. **Generate dengan referensi gambar lama** milik toko: pertahankan logo, warna, tata letak; **hanya area harga yang diubah**. Jangan membuat logo/merek baru atau meniru toko lain.
3. Isi yang disarankan:
   - Harga per pcs + harga per pesanan (min. beli).
   - **Tabel grosir**: `qty | harga/pcs | total` per tingkat (mis. 1 · 5–9 · 10–19 · 20+).
   - **Harga setelah VIP** (hanya toko yang ikut Promo XTRA; aturan [cek] di `kampanye-subsidi.md` §4.1a): tunjukkan total yang melewati ambang Rp20rb / Rp50rb, mis. "Beli 6 = Rp21.000 → bayar Rp17.000 dengan voucher VIP". Tulis "s.d." / "dengan voucher VIP" agar tidak dianggap harga pasti.
   - **Harga coret harus harga nyata** yang pernah berlaku (anti-markup, edu 7070); jangan mengarang harga coret.
4. File: **JPG 1:1, 1024×1024 px, < 2 MB**; teks besar terbaca di layar HP; teks/grafis ≤25% area background (aturan di tabel atas).
5. **Tunjukkan draf ke user** sebelum dipasang; pasang lewat `edit-produk-ui.md` §4 setelah izin.
6. Saat harga/tarif/voucher berubah, gambar ikut diperbarui (gambar dengan harga lama = keluhan & retur). Catat tanggal pembuatan di nama file.

---

## 4. Atribut, kategori, deskripsi, variasi

- Isi **semua atribut wajib (*)**; SSP mensyaratkan **≥3 atribut** + atribut utama lengkap + **merek**.
- Kategori harus benar (salah kategori = pelanggaran + biaya admin salah).
- **Berat & dimensi akurat.** Menentukan ongkir, kargo (≥3 kg), dan "Ukuran Khusus" (≥5 kg, sisi ≥60 cm, atau ≥20.000 cm³ → tarif Gratis Ongkir XTRA lebih tinggi, edu 27684). Koreksi hanya berdasarkan ukuran riil.
- Atribut tidak sesuai → produk diblokir (tab Perlu Tindakan).
- **Isian otomatis AI di form produk** bisa mengisi atribut sembarangan beberapa detik setelah halaman dimuat. Selalu buka "Tampilkan lebih banyak" dan periksa semua atribut sebelum simpan (observasi 2026-12-10).
- Deskripsi: 20–3000 karakter (API); SSP: **≥60 karakter atau 1 foto**. Isi: spesifikasi, isi paket, ED/garansi, cara simpan, kondisi (bila bekas), kebijakan retur. Tanpa kontak luar.
- Variasi: pilih nama variasi dari dropdown Shopee (lebih banyak muncul di pencarian). Maks. 2 tipe variasi.
- Harga jauh dari harga pasar → **spam harga**, diblokir.
- Min./Maks. Jumlah Pembelian dan Harga Grosir: hanya penjual terpilih. Harga Grosir hanya bila semua variasi berharga sama; tidak bisa diubah saat promo/Mode Libur (edu 5431).
- **Anti-markup:** jangan menaikkan harga sebelum promo (1/2 poin + dihapus, edu 7070).

---

## 5. Standar Produk Shopee (SSP)

### 5.1 Fitur katalog (edu 26561, 29-01-2026)
- Mengisi info produk otomatis dari katalog standar → Shopee lebih mudah merekomendasikan, **exposure naik** (klaim Shopee).
- Lokasi: Produk > Tambah Produk (panel kanan) dan `/portal/standard-product/my-stand-products`. Label "Tersedia Standar Produk"; filter "Berpotensi Memiliki Standar Produk Shopee" di Produk Saya.
- Setelah diterapkan: **Kategori, atribut wajib, Jenis Variasi terkunci**. Nama/deskripsi/variasi masih bisa diubah; minimal 1 opsi variasi standar dipakai.
- Status "Info Utama Berubah" → tinjau **≤7 hari**, kalau tidak sistem menyesuaikan otomatis.
- **Membatalkan SSP bisa menurunkan posisi pencarian.**
- Saran SSP bisa salah (kategori/merek tidak cocok). Cocokkan kategori & merek sebelum menerapkan (observasi 2026-12-10).
- Gratis, opsional; akurasi tetap tanggung jawab penjual.

### 5.2 Sepuluh kriteria SSP (edu 28064, 10-08-2026)
Berlaku untuk produk tampil ≤90 hari (lebih lama = "Produk Lama").
1. Jumlah foto sesuai kategori.
2. Foto penuh 1:1, tanpa tepi putih, ≥85% produk terlihat.
3. Foto jelas.
4. Background sesuai aturan (bagian 3).
5. Watermark tidak menutupi produk.
6. Nama >10 karakter.
7. Tanpa kata/ejaan mirip >3×.
8. Tanpa klaim berlebihan/komparatif/clickbait.
9. Memuat merek atau jenis produk; bukan deskripsi.
10. Deskripsi ≥60 karakter atau 1 foto.

Kriteria tambahan (juga produk lama): merek ada, atribut utama lengkap, atribut ≥3, Panduan Ukuran (fashion), nama variasi standar (fashion), kategori sesuai, berat akurat.

---

## 6. Optimasi AI dan optimasi otomatis

| Fitur | Lokasi | Perilaku | Sumber |
|---|---|---|---|
| Optimasi AI | `/portal/product-ai-optimiser-v2` | Tab: Optimasi Foto, Pembuat Foto AI, Optimasi Rincian Produk, Optimasi Nama Produk, Pengaturan. Kartu "Poin Utama Penjualan" (dipakai di foto, video, deskripsi, balasan AI chat). "Selalu periksa kembali hasil dari AI" | observasi SC, Ketentuan Layanan AI Shopee |
| Optimasi Produk | Produk Saya > Pengaturan Produk > Optimasi Produk | Saat ini rekomendasi Panduan Ukuran. **Tidak ada tindakan 7 hari → dioptimasi otomatis** | edu 21341 (10-06-2025) |
| SSP "Info Utama Berubah" | SSP | Tidak ditinjau 7 hari → disesuaikan otomatis | edu 26561 |
| "Shopee ubah untukmu" | komponen `shopee_modify_for_you` di Produk Saya | Indikasi Shopee bisa mengubah info produk; aturan belum dibaca | [cek] |
| Tugas Perbaikan Otomatis AI | Form Tambah Produk | Saran AI di form | observasi SC |

Aturan skill:
- Hasil AI = **draf**. Bandingkan dengan aturan judul/foto di file ini sebelum disetujui user.
- Pantau notifikasi "akan dioptimasi otomatis" (`GET /api/v3/opt/optimizer/get_need_to_deal_with_product_overview` → `optimized`, `will_be_optimized`). Bila ada, laporkan ke user sebelum hari ke-7.
- Endpoint AI optimiser bersifat POST (lihat `api-endpoints.md`), jadi detail per produk dibaca dari teks halaman.

---

## 7. Produk Potensial (edu 28185, 31-08-2026)
- Lokasi: `/portal/product-opportunity-v2/list`. Rekomendasi produk sesuai kategori toko, dirilis bertahap.
- Dua jenis peluang:
  - **Penjualan Terbaik**: permintaan & persaingan tinggi → menang lewat harga, promo, stok, kirim cepat, layanan.
  - **Kompetitor Sedikit**: ada permintaan, sedikit penjual → stok tersedia, info lengkap, kirim cepat.
- Metrik: Produk Dilihat 30 hari, Penjualan 30 hari, jumlah kompetitor, harga acuan ("< Rp…").
- Upload bisa langsung terhubung ke SSP ("Terapkan Produk saat Ini"). Filter Favorit Saya.
- Harga acuan kadang tidak sesuai satuan (ecer vs karton). Normalisasi per unit sebelum dipakai (`analisa-pesaing.md`).

---

## 8. Diagnosa dari data
Label "Analisis Produk" di Produk Saya dan `/datacenter/product/diagnosis`:

| Label/metrik | Arti | Cek pertama |
|---|---|---|
| Kunjungan Tinggi Tapi Penjualan Menurun / Konversi Kurang Baik (metric 10006) | Trafik ada, tidak membeli | Harga per unit vs pesaing, foto, ulasan, isi paket di judul |
| Penjualan Meningkat Tapi Kunjungan Menurun | Konversi bagus, trafik turun | Kata kunci judul, Naikkan Produk, iklan, kampanye |
| Penurunan Penjualan ≥25% 7 hari (10000) | – | Stok, harga pesaing, kampanye berakhir |
| Penurunan Kunjungan ≥50% (10007) | – | Rank pencarian, penalti, perubahan judul terakhir |
| "Kunjungan" UI vs `view_count` API berbeda jauh | Metrik berbeda (kemungkinan impresi) | Jangan dicampur [cek] |

### 8.1 Diagnosis otomatis per produk: `scripts/insight.js diagnosis`
`node scripts/insight.js diagnosis --port <p> --shop <shop_id>` (baca-saja, ±2–5 request) membaca `product/diagnosis/items_count` (jumlah produk per label Shopee) dan `v4/product/performance?period=past30days` (per produk), lalu menandai empat masalah. Sumber aturan: eksplorasi 10-12-2026 (research data-program §5). Angka minimum hanya agar tidak berisik, bukan aturan Shopee [cek].

| Kode | Aturan (30 hari) | Artinya | Perbaikan pertama |
|---|---|---|---|
| `ctr` | impresi ≥1.000 dan CTR <2% | Tampil tapi tidak diklik | Foto utama (§3), 20 karakter awal judul (§2), harga per unit di kartu |
| `konversi` | klik ≥100 dan konversi klik→pesanan <1% | Diklik tapi tidak dibeli | Harga per unit vs pesaing (`pesaing.js`), ulasan, variasi, estimasi tiba |
| `keranjang` | masuk keranjang ≥10 dan pesanan/keranjang <20% | Ragu di checkout | Voucher min. belanja ≥ AOV, promo ongkir, paket (`promo-cek.js`) |
| `bounce` | pengunjung ≥30 dan bounce >50% | Halaman tidak meyakinkan | Deskripsi, foto detail/ukuran/isi, video |

- Nilai `-1000000` dari API = "tidak ada data", dibaca sebagai kosong (bukan 0); produk tanpa data tidak ditandai.
- Label diagnosis Shopee (`metric_id`): 10000 penjualan turun (7 hari, ≥25%), 10003/10004 (7 hari, ≥5 pesanan), 10006 konversi buruk, 10007 kunjungan turun, 10008 (30 hari, ≥2 pesanan); arti 10002/10005/10008 belum pasti [cek].
- Urutan kerja: perbaiki produk dengan impresi terbesar dulu; satu perubahan besar per SKU per minggu, lalu jalankan ulang setelah 7 hari.
- Kata kunci untuk judul: `node scripts/insight.js kata-kunci --port <p> --shop <id>` (top 30 kata kunci per L1 untuk 3 kategori utama toko, kata kunci baru vs snapshot minggu lalu, peluang trending naik ≥5× dengan <1.000 produk bersaing). Jalankan mingguan.

---

## 9. Checklist audit listing (per SKU)

Judul
- [ ] Merek + jenis + varian + ukuran + jumlah isi; kata kunci utama di depan.
- [ ] >10 karakter, ≤255; Title Case; tanpa emoji/simbol/hashtag.
- [ ] Tanpa "PROMO/Diskon/Gratis Ongkir/Best Seller/Hot Item/harga".
- [ ] Tanpa "ORI/Original/100% Asli" (wajib untuk Star).
- [ ] Tanpa pengulangan >3×; tanpa merek lain; tanpa bahasa asing selain Inggris.
- [ ] Barang bekas: kata "Bekas" + kondisi.

Media
- [ ] ≥5 foto (target 9), 1:1, ≥85% produk, background sesuai, tanpa watermark menutupi.
- [ ] Ada foto isi paket (jumlah unit terlihat) dan label/ED.
- [ ] ≥1 video 10–60 detik (≥8 detik, ≥540×540).

Data
- [ ] Kategori benar (cocokkan dengan tabel admin kategori).
- [ ] Semua atribut wajib + ≥3 atribut + merek; tidak ada atribut sampah hasil isian otomatis.
- [ ] Berat & dimensi riil; status Ukuran Khusus sesuai fisik.
- [ ] Deskripsi ≥60 karakter, informatif, tanpa kontak luar.
- [ ] Variasi pakai nama standar dropdown; maks. 2 tipe.
- [ ] GTIN diisi bila ada barcode.
- [ ] SSP: terhubung bila eligible dan saran katalog cocok; tidak ada status "Info Utama Berubah" >7 hari.

Komersial
- [ ] Stok >0 dan sesuai stok fisik; SKU stok 0 diarsipkan, bukan dibiarkan Live.
- [ ] Harga per unit dalam rentang pasar (bukan spam harga), dan tidak dinaikkan sebelum promo.
- [ ] Min. beli & isi paket konsisten antara judul, variasi, dan foto.
- [ ] Tidak ada duplikat listing untuk produk yang sama (spam).
- [ ] Tidak ada notifikasi optimasi otomatis yang belum ditinjau.
