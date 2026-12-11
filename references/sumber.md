# Sumber resmi Shopee Indonesia & cara memperbaruinya

as_of: 10-12-2026. "Tanggal" = tanggal update yang tertera di artikel saat dibaca; "–" = tidak tercatat. Topik dengan **[cek]** belum dibaca penuh (hanya cuplikan) atau tabelnya berupa gambar.

## 1. Cara membuka artikel Edu
- URL: `https://seller.shopee.co.id/edu/article/<id>` · beranda `https://seller.shopee.co.id/edu/home` · cari `https://seller.shopee.co.id/edu/search?keyword=<kata>` · kategori `https://seller.shopee.co.id/edu/category?sub_cat_id=<id>`.
- Edu adalah **SPA**: fetch biasa (WebFetch/curl/scraper) hanya mendapat judul "Seller Education Hub". Buka lewat browser yang sudah login Seller Centre (mis. profil Edge/Chrome via CDP), tunggu render ±3–5 detik, lalu baca teks halaman. Hanya baca; jangan klik tombol daftar/setuju.
- Jeda ±3 detik antar artikel; jangan buka puluhan halaman beruntun.
- Tabel ber-rowspan (admin 15965, GOX 7216): persen tercetak di **baris pertama** grup dan berlaku ke baris di bawahnya sampai angka baru muncul.
- Sebagian tabel berupa **gambar** (kuota Broadcast 5301, Koin Penjual 14432, ambang Proteksi ROAS, harga SMS Live) → tidak terbaca teks; tandai [cek] dan konfirmasi di UI Seller Centre.
- Help Centre (`help.shopee.co.id`) dan `iklan.shopee.co.id/learn` umumnya bisa dibaca tanpa login.

## 2. Artikel Edu kunci per topik

### Biaya & pajak
| ID | Topik | Tanggal |
|---|---|---|
| 3489 | Ringkasan semua jenis biaya (Non-Star, Star/Star+, Mall) | 01-12-2026 |
| 15965 | Biaya Administrasi per kategori (Non-Star = Star = Star+; tabel Mall) | 16-11-2026 |
| 7187 | Biaya Administrasi; fitur Non-Star ≥50 pesanan | 16-11-2026 |
| 6756 | Biaya Mall (biaya pembayaran 1,8%) | 23-07-2026 |
| 16055 | Kategorisasi biaya (wajib / program / lainnya) | – |
| 25787 | Biaya Proses Pesanan Rp1.250 | 16-11-2026 |
| 27684 | Tarif GOX per grup + definisi ukuran khusus (berlaku 1-12-2026) | 01-12-2026 |
| 7216 | Rincian kategori → grup GOX | 03-12-2026 |
| 27370 | Promo Khusus Pengguna Iklan (diskon GOX, syarat 4%) | 11-09-2026 |
| 18196 | Promo XTRA | 20-10-2026 |
| 28568 | Free Trial Promo XTRA / XTRA+ | 16-11-2026 |
| 19969 · 26718 | Shopee Live XTRA · Shopee Video XTRA | 10-11-2026 · 16-11-2026 |
| 27810 | PPh 22 (PMK 37/2025), Surat Pernyataan Omzet | 04-12-2026 |
| 28061 | Penghentian sementara PPh 22 (Agustus 2026) | 08-08-2026 |
| 28672 | Insentif 50% Biaya Admin UMK (SAPA UMKM) | 28-10-2026 |
| 28137 · 28922 | Kalkulator Biaya · Daftar Biaya | – |
| 17484 | Strategi penetapan harga | 26-08-2026 |

### Tipe penjual, kesehatan toko, pengiriman
| ID | Topik | Tanggal |
|---|---|---|
| 7001 | Penjual Star (syarat, jadwal undangan & banding) | 02-09-2026 |
| 7008 | Penjual Star+ | 02-09-2026 |
| 27339 | Shopee Mall (syarat & dokumen) | 28-10-2026 |
| 17995 | Tipe-tipe penjual [cek] | – |
| 6962 · 14022 · 17541 · 15674 | Kesehatan Toko | 02-12-2025 · 02-12-2025 · 02-12-2025 · 11-08-2025 |
| 7070 | Sistem poin penalti | 26-10-2026 |
| 15722 · 15676 · 6868 | FAQ Kesehatan Toko & banding · poin penalti | 09-10-2026 · 05-12-2025 · 16-09-2026 |
| 1762 · 18608 | Kapan poin penalti diberikan · syarat banding [cek] | – |
| 11741 | Persentase Chat Dibalas | 17-03-2026 |
| 7093 | Masa pengemasan | 02-11-2026 |
| 7094 | Keterlambatan pengiriman & pesanan tidak terselesaikan | 14-10-2026 |
| 26901 | Cari Kurir Otomatis | 12-10-2026 |
| 24725 | Banding pengembalian [cek] | – |
| 28875 | Program Ngebut | – |

### Produk & pencarian
| ID | Topik | Tanggal |
|---|---|---|
| 18278 | Cara kerja sistem pencarian | 06-04-2023 |
| 17532 · 6915 · 28064 | Optimasi pencarian · daftar produk | 06-02-2023 · – · 10-08-2026 |
| 16726 · 1906 · 25650 | Upload produk · nama terstruktur · GTIN/EAN | 02-06-2026 · 24-06-2025 · 31-07-2025 |
| 26561 | Standar Produk Shopee (SSP) | 29-01-2026 |
| 21341 | Optimasi Produk (auto-apply 7 hari) | 10-06-2025 |
| 28185 | Produk Potensial | 31-08-2026 |
| 27618 | Label konten AI di Shopee Video | – |
| 16401 · 25245 · 15615 | Merek ke database · kebijakan merek · produk diturunkan/diblokir | – |
| 4520 · 20729 · 17545 · 12071 | Naikkan Produk · Perbaiki Produk Baru · siklus hidup produk · kategori diblokir dari promosi | – |
| 13251 | Min. Jumlah Pembelian | 19-03-2025 |
| 5431 | Harga Grosir | 17-03-2026 |
| 6840 | Shopee Garansi 100% Ori | 23-12-2024 |
| 24620 | Shopee Pilih Lokal | 03-12-2026 |

### Alat promo toko
| ID | Topik | Tanggal |
|---|---|---|
| 6874 · 20436 · 17602 | Promo Toko · halaman Diskon · tips [cek] | 01-10-2024 · 30-09-2024 · – |
| 11936 · 16374 · 15802 · 17605 · 17607 | Paket Diskon (FAQ: bertumpuk dengan Promo Toko) | – · 17-10-2022 · 03-04-2024 · 30-04-2024 · 03-04-2024 |
| 6945 · 18028 | Kombo Hemat · Hadiah dengan Min. Belanja | – |
| 6972 · 1851 | Voucher Toko Saya | 02-06-2026 |
| 16176 | Voucher Pembeli Spesifik (baru/terpilih) | 01-04-2024 |
| 6967 · 3316 · 651 | Voucher Ikuti Toko | 15-04-2024 |
| 19879 | Voucher di Shopee Live | 13-10-2025 |
| 26883 · 26865 | Voucher Diskon Dinamis | 10-02-2026 · 08-02-2026 |
| 7170 | Promo Voucher (nominasi voucher ke kampanye) | 17-03-2026 |
| 22149 | Shopee Games Voucher | 17-03-2026 |
| 21016 | Kebijakan penyalahgunaan voucher [cek] | – |
| 6997 · 17232 · 6998 · 3865 · 17620 | Flash Sale Toko (syarat, FAQ, jadwal, tips) | 17-03-2026 · 17-03-2026 · – · 01-01-2023 · 11-10-2023 |
| 6994 | Flash Sale Shopee | – |
| 1429 · 6854 · 6853 | Promo Ongkir Toko · strategi | – · – · 06-08-2024 |
| 14432 · 14427 · 14428 · 17623 | Koin Penjual [tabel gambar] | 18-02-2024 (17623) |
| 7000 · 1165 · 17633 | Game Toko | 09-08-2024 (7000) |
| 14053 · 14052 | Hadiah Penilaian | – |
| 5301 · 23587 · 7040 · 17831 | Chat Broadcast (kuota, tips) | 24-05-2024 · – · – · 21-02-2023 |

### Program & kampanye Shopee
| ID | Topik | Tanggal |
|---|---|---|
| 17516 | Mengenal Big Campaign (syarat, Paket Kampanye) | 11-11-2026 |
| 7438 | Promo Shopee (harga net penjual & subsidi) | 15-07-2026 |
| 27436 | Nominasi Pintar | – |
| 20110 | Garansi Harga Terbaik | 27-07-2026 |
| 28075 | Program Promosi VIP (porsi Shopee/penjual) | 06-11-2026 |
| 28320 | Co-Fund Voucher (Patungan Biaya Voucher) | 20-10-2026 |
| 15244 | Voucher Reward Koin Shopee | 17-03-2026 |
| 27609 | Paket Promosi (berbayar) | 20-05-2026 |
| 27527 | Voucher Akselerasi Usaha Lokal | 15-05-2026 |
| 28100 | Program Akselerasi Produk Lokal (Dikelola Shopee & Ekspor FLEXI gratis 3 bln) | 01-09-2026 |
| 17374 | Keluar dari Cuci Gudang | – |
| 17716 · 17561 | Evaluasi kampanye, SMART goals | 2023 |
| 18158 · 18244 | Tips Ramadan | 23-02-2026 · – |

### Iklan, affiliate, Live & Video
| ID | Topik | Tanggal |
|---|---|---|
| 17268 · 16276 · 26571 | Tentang Iklan Shopee · FAQ · umum | 21-08-2026 · 05-08-2026 · – |
| 17525 | Evaluasi iklan (ROAS, ACOS, batas target) | 14-07-2026 |
| 12270 | Iklan Meta CPAS | 28-07-2026 |
| 20597 | Iklan Google | 18-08-2026 |
| 28597 | Iklan Eksternal lain (TikTok VSA) | 21-10-2026 |
| 27976 | Iklan Affiliate Meta | 16-10-2026 |
| 11241 | Affiliate Marketing Solution (AMS) | 24-09-2026 |
| 21185 · 11239 · 26849 · 27759 | Turun komisi · pesanan tidak langsung · onboarding AMS · Sampel Dana Kembali | – |
| 19113 | Voucher Live (reguler & Live XTRA, kategori dikecualikan) | 07-12-2026 |
| 27395 | SMS Live (host berbayar) | 10-04-2026 |
| 25875 · 25882 · 25886 · 19496 · 16436 | Strategi & fitur Live, Shop Partners, FAQ [cek, belum dibaca] | – |
| 26724 | Voucher Shopee Video | 09-06-2026 |
| 14453 | Tips Shopee Video | 16-11-2026 |
| 21278 | Penalti video [cek] | – |

### Edukasi
| ID | Topik | Tanggal |
|---|---|---|
| 18111 | Kampus UMKM Shopee | 24-02-2025 |
| 26499 | Seller Mentor Shopee | 19-12-2025 |
| 16452 | Kampus Shopee (IG/FB/YouTube) | – |

## 3. Kategori Edu untuk dipindai artikel baru

| sub_cat_id | Isi |
|---|---|
| 271 | Biaya Penjual |
| 280 | Promo Shopee (cara mendaftar promosi) |
| 395 | Program Shopee |
| 1924 | Kampanye Shopee |
| 278 | Shopee Live |
| 1746 | Shopee Video |
| 1970 | Affiliate (AMS) |
| 2239 | Iklan Eksternal |
| 1191 | Tips Jualan Ramadan |
| 2038 | Program Edukasi Penjual |

Kursus: `edu/courseDetail/38?lessonId=95` (poin penalti), `lessonId=2312` (banding).

### 3.1 Pantauan otomatis: `scripts/keuangan.js tarif-sync` (eksplorasi 10-12-2026)
`node scripts/keuangan.js tarif-sync --port <p> --shop <shop_id> [--artikel 18196,27684] [--kategori 271] [--maks 8]` membuka halaman Edu (baca-saja, jeda ≥3 detik, maks 8 halaman per run) dan menangkap respons `/help/api/v3/login/article/detail` dan `/help/api/v3/article/list`. API Help hanya menjawab dari halaman edu (dipanggil langsung → code 1008). Per artikel disimpan judul, `rtime`, hash teks (sha256 16 karakter), daftar persen dan rupiah; HTML disalin ke `shopee-data/<shop>/tarif-sync/edu/`.

Hasil:
- Angka dari `data/tarif.json` yang tidak ditemukan lagi di artikelnya → **USULAN** (exit 2). `data/tarif.json` dan `biaya.md` **tidak pernah diubah otomatis**: baca artikelnya, minta persetujuan user, baru perbarui keduanya + `as_of`.
- Hash berubah → KUNING (teks), MERAH bila persennya berubah.
- Artikel baru atau `rtime` lebih baru di kategori → KUNING (kategori harian) / INFO.
- Urutan per run: kategori harian 271/395/1820 dulu, lalu artikel yang paling lama tidak diperiksa (`keadaan.diperiksa`). Dengan `--maks 8` ada 3 kategori + 5 artikel per run, jadi satu putaran penuh 18 artikel butuh 4 run (eksplorasi 10-12-2026).

Artikel biaya yang dipantau dan kunci `tarif.json` yang dicocokkan:

| Artikel | Isi | Dicocokkan dengan |
|---|---|---|
| 15965 | Biaya Administrasi per kategori | `admin_kategori[].admin` |
| 27684 | Gratis Ongkir XTRA (tarif baru per grup A–H + batas) | `gox.biasa/khusus`, `gox.cap` |
| 7216 | Gratis Ongkir XTRA (tabel) | `gox.biasa/khusus` |
| 27370 | GOX untuk pengguna iklan | `gox.*_pengguna_iklan` |
| 18196 | Promo XTRA | `program.promo_xtra` (pct, cap) |
| 28568 | Free trial Promo XTRA / XTRA+ | `program.free_trial` |
| 19969 / 26718 | Live XTRA / Video XTRA | `program.live_xtra`, `video_xtra` |
| 25787 | Biaya proses pesanan | `biaya_proses_per_pesanan` |
| 27810 | PPh 22 | `program.pph22` |
| 6756 | Biaya transaksi Mall | `program.mall_pembayaran` [cek] |
| 26517 | Pre-order | `program.preorder` |
| 28672 | Insentif UMK | `program.umk` (50% admin) |
| 3489, 7187, 16055, 26720, 19113 | Artikel biaya lain (lihat §2) | hash & rtime saja |

Kategori yang dipindai (`sub_cat_id`, daftar artikel per `l2_cat_id`): 271 Biaya Penjual, 395 Program Shopee, 1820 Update Kebijakan (ketiganya harian), 2203 Update Logistik, 1881 FAQ Penjual, 275 Analisa Performa Toko, 330 Iklan Shopee, 2232 Penjual Star (`--kategori`).

### 3.2 Program & potongan nyata
- `node scripts/keuangan.js program --port <p> --shop <id>`: `sellergrowth/.../cpp_list/` (program diikuti) + `cpp_recommend_list/` (ditawarkan) + `program/detail/?program_id&category_type` (FSS 1, CCB 2, LXT 4, VXT 6; ID program bisa berganti, jangan di-hardcode). Persen/maks di S&K dibandingkan dengan `tarif.json` (ALERT TARIF), free trial / mulai ditagih ≤3 hari = MERAH, syarat program yang diikuti belum terpenuhi = KUNING, program baru ditawarkan = INFO.
- `node scripts/keuangan.js rekon --port <p> --shop <id> --n 10`: rincian penghasilan per pesanan (`get_order_income_components`) vs `fees.js` per komponen; |selisih| ≤ Rp3 = OK. Ini sumber paling cepat untuk mendeteksi perubahan tarif yang belum diumumkan.

## 4. Help Centre & halaman resmi lain

| URL | Isi |
|---|---|
| `https://help.shopee.co.id/portal/4/article/74745` | Voucher apa saja yang bisa dipakai bersamaan (1 voucher toko + 1 gratis ongkir + 1 Shopee) |
| `https://help.shopee.co.id/portal/4/article/72816` | Pengembalian voucher saat batal/refund |
| `https://help.shopee.co.id/portal/4/article/200209` | S&K Nominasi Pintar |
| `https://help.shopee.co.id/portal/4/article/167055` | Ketentuan Layanan AI Shopee [cek] |
| `https://help.shopee.co.id/portal/4/article/73983` | S&K Affiliate Marketing Solution |
| `https://iklan.shopee.co.id/learn/faq/573/1746` · `/573/1851` | GMV Max ROAS · GMV Max Auto |
| `https://iklan.shopee.co.id/learn/faq/549/2132` · `/580/2311` | Iklan Produk Otomatis · Iklan Toko+ |
| `https://iklan.shopee.co.id/learn/faq/549/2063` | Proteksi ROAS (catatan lain menulis `/559/2063`) [cek] |
| `https://iklan.shopee.co.id/learn/faq/573/7` · `/570/2191` · `/571/2051` | Saldo & bonus saldo · Isi Saldo Otomatis dari Penghasilan · Akselerasi Performa |
| `https://iklan.shopee.co.id/learn/faq/552/1543` · `/552/1966` | Iklan Live |
| `https://shopee.co.id/m/komisi-affiliate-marketing-solution` | Rekomendasi komisi affiliate per produk |
| `https://shopee.co.id/m/new-cofund26` | S&K Co-Fund Voucher |
| `https://seller.shopee.co.id/datacenter/learn` | FAQ Performa Toko (jam pembaruan data) |
| `https://sapa.umkm.go.id/` | Pendaftaran insentif UMK (Kementerian UMKM) |
| `https://www.pajak.go.id/id/siaran-pers/pemungutan-pph-pasal-22-melalui-marketplace-mulai-dilaksanakan-1-oktober-2026` | Siaran pers DJP PPh 22 marketplace |

Sumber di dalam Seller Centre (butuh login): Pengelolaan Program Saya `/portal/seller-programmes/program-management` (tarif program aktif toko), Daftar Promosi `/portal/marketing/cmt/campaign` (sesi & batas nominasi), pengumuman Pusat Promosi `/portal/marketing`, Kesehatan Toko `/portal/accounthealth/home`, Kalkulator Biaya `/portal/finance/profit-calculator` (verifikasi password oleh pemilik).

Sumber sekunder (BigSeller, Katadata, Kontan, blog tarif) hanya pembanding; fakta dari sana selalu diberi [cek] sampai ada artikel edu.

## 5. Cara memperbarui (checklist)

0. Jalankan `keuangan.js tarif-sync` (mingguan, atau harian sebelum kampanye besar) dan `keuangan.js rekon --n 10`. Ada USULAN/selisih → lanjut ke langkah di bawah untuk angka itu saja.

**Bulanan** (dan setiap ada pengumuman [BIAYA-BERUBAH]):
- [ ] Buka ulang artikel biaya: 3489, 15965, 27684, 7216, 27370, 18196, 28568, 25787, 27810, 28672, 28922, 6756. Catat tanggal update artikel.
- [ ] Bandingkan tarif program di Pengelolaan Program Saya toko dengan `data/tarif.json`.
- [ ] Jika ada angka berubah: perbarui `data/tarif.json` (naikkan `as_of`), `references/biaya.md`, dan tabel terkait di `klasifikasi-fitur.md`; tulis tanggal efektif lama → baru.
- [ ] Jalankan test kalkulator `scripts/harga.js`, lalu hitung ulang harga semua SKU aktif.
- [ ] Cocokkan satu pesanan nyata: rincian Penghasilan Saya vs hasil `scripts/harga.js` (selisih > Rp100 = ada biaya baru/salah grup).
- [ ] Tarif dengan `as_of` lebih dari 30 hari → tandai STALE di keluaran sampai dicek.

**Mingguan**:
- [ ] Pindai kategori edu 271, 280, 395, 1924 untuk artikel baru (urutkan terbaru).
- [ ] Baca Daftar Promosi (tab Tersedia, Diundang, Menunggu Konfirmasi) dan pengumuman Pusat Promosi; catat kampanye & batas nominasi.
- [ ] Cek Kesehatan Toko (evaluasi Senin) dan status Star.

**Saat menemukan konflik** (dua sumber beda angka):
- [ ] Pakai artikel edu dengan tanggal terbaru; bila sama-sama resmi, pakai nilai yang **lebih ketat** (biaya lebih besar, syarat lebih berat).
- [ ] Tulis konflik di bagian "Konflik & hal yang perlu dicek" pada `biaya.md` dengan sumber kedua belah pihak, tandai [cek].
- [ ] Hapus tanda [cek] hanya setelah ada artikel resmi atau bukti dari rincian pesanan nyata.
