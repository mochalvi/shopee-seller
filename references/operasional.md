# Operasional: Pengemasan, Pengiriman, Pickup, Retur, Stok

Sumber: edu 7093 (Masa Pengemasan, 02-11-2026), 7094 (Keterlambatan & NFR, 14-10-2026), 26901 (Cari Kurir Otomatis, 12-10-2026), 6868 (16-09-2026), 27339 (Mall), 27684 (Ukuran Khusus), 14858/14866/16693/28023 (Multi-Gudang & Cabang), 6935/3229/3232/27907 (Dikelola Shopee), konfigurasi SC yang teramati, eksplorasi API baca-saja 10-12-2026 ("eksplorasi"). as_of **2026-12-11**. Skrip: `scripts/operasional.js` (§10–13). `[cek]` = belum terverifikasi. Semua jam = **WIB**.

---

## 1. Masa pengemasan dan batas kirim (non pre-order)

| Layanan | Pesanan masuk | Batas atur/serah kirim |
|---|---|---|
| Reguler & Next Day | sebelum **12.00** | hari kerja yang sama 23.59 |
| Reguler & Next Day | setelah 12.00 | hari kerja berikutnya 23.59 |
| Hemat (mis. SPX Hemat, Anteraja Economy, SiCepat Ekonomis) | sama dengan Reguler | |
| Kargo (mis. J&T Cargo, Anteraja Cargo, JNE Trucking, Sentral, SiCepat Kargo) & Jasa Kirim Toko | kapan pun | hari kerja berikutnya 23.59 |
| Same Day | sebelum **14.00** | hari yang sama 16.59 |
| Same Day | setelah 14.00 | hari kerja berikutnya 16.59 |
| Instant | dalam jam pickup Instant | ≤**1 jam** setelah pesanan masuk |
| Instant | di luar jam pickup | ≤1 jam setelah jam pickup Instant dimulai |
| Instant Prioritas | seperti Instant | ≤**45 menit** |
| Pre-Order | – | 3–30 hari kerja; tidak dihitung di Masa Pengemasan toko |

- **Sabtu dihitung hari kerja untuk Star/Star+ sejak 1-3-2026**, untuk Mall sejak 1-5-2026. Non-Star: Sabtu tidak dihitung [cek].
- Tidak dihitung: Minggu, libur nasional, hari non-operasional kurir.
- Masa Pengemasan = rata-rata 30 hari; tampil di Kesehatan Toko dan memengaruhi estimasi tiba yang dilihat pembeli (faktor konversi).
- Contoh Star: pesanan Reguler Jumat 13.00 → wajib kirim **Sabtu** 23.59, bukan Senin. Pesanan Sabtu 11.00 → Sabtu. Pesanan Sabtu 13.00 → Senin.
- Pastikan jam pickup Sabtu cukup panjang untuk pesanan Sabtu pagi (banyak toko hanya buka pickup Sabtu sampai siang).

### 1.1 Terlambat dan batal otomatis (edu 7094, 6868)
| Kejadian | Reguler/Hemat/Kargo | Next Day/Same Day/Instant/IP |
|---|---|---|
| Dihitung **terlambat** (LSR) bila dikirim | hari ke-3 | hari ke-2 |
| **Batal otomatis** (masuk NFR) bila belum dikirim | hari ke-4 | hari ke-3 |
| Resi sudah diatur tapi paket tidak di-pickup/diantar | 2 hari setelah batas → batal | 1 hari setelah batas → batal |

Batal otomatis lain: penjual tidak login **7 hari** sejak pembeli bayar; pembayaran tidak terverifikasi (1×24 jam umum; ShopeePay/SPayLater 1 jam; kartu kredit/paylater pihak ketiga 3 jam).
- LSR ≥10% → poin penalti. Banding keterlambatan karena kurir **≤14 hari kalender**.
- Mode Libur **tidak** memperpanjang batas pesanan yang sudah masuk.

---

## 2. Jam operasional dan pickup

Lokasi: Pengaturan Toko > Pengiriman > Jam Operasional (`/portal/all-settings/shipping/preferred-pickup-time`).

| Aturan (dari `get_shop_operating_hour_config`, teramati) | Nilai |
|---|---|
| Minimal hari kerja | 5 hari |
| Senin–Sabtu | **wajib** aktif |
| Minggu, libur nasional, Special Day | opsional |
| Durasi minimal per hari | 4 jam |
| Paling awal / paling akhir | 09.00 / 23.00 |
| Batas terima pesanan Instant Prioritas | 1 jam sebelum jam tutup Instant |
| Batas terima pesanan Instant | 3 jam sebelum jam tutup Instant |

- Ada dua jadwal: **Jam Pickup Kurir (non-Instant)** dan **Jam Pickup Kurir Instant**. Ada juga jadwal "Ambil di Tempat".
- Contoh di UI: toko buka 09.00 → Instant Prioritas diatur paling lambat 09.45, Instant paling lambat 11.00 [cek: tidak sama dengan aturan "≤1 jam" di edu].
- Jadwal pickup khusus/libur: `get_shop_special_pickup_time`. Atur sebelum libur panjang dan kampanye besar.
- Mengubah jam = mengubah setting (MUTASI) → wajib persetujuan user per aksi.

---

## 3. Instant / Instant Prioritas / Same Day

| Aspek | Aturan | Sumber |
|---|---|---|
| Struktur | Sejak **1-9-2026** Instant lama dipecah jadi **Instant** + **Instant Prioritas (IP)** dan **diaktifkan per produk** | edu 7093/26901 |
| Instant | Tiba maks. ±4 jam; atur kirim ≤1 jam | SC Jasa Kirim |
| Instant Prioritas | Tiba dalam menit s/d maks. ±2 jam; atur kirim ≤45 menit | SC Jasa Kirim |
| Same Day | Tiba 6–8 jam setelah diterima kurir; umumnya tanpa COD | SC Jasa Kirim |
| Mall | Wajib aktifkan Instant + IP untuk **semua** produk | edu 27339 |
| Cari Kurir Otomatis | Waktu kemas 0–30 menit, lalu kurir dicari otomatis. Pencarian berjalan tidak bisa dibatalkan. Kurir belum dapat 45 menit (IP) / 1 jam (Instant) sebelum batas → countdown risiko batal. Pesanan pindah ke "Telah Diproses" walau resi belum dicetak → pakai filter **"Perlu Dicetak"**. Tidak untuk Pre-Order dan Dikelola Shopee | edu 26901 |
| **Jeda Pesanan** (Instant) | Tombol di Jasa Kirim untuk menghentikan sementara pesanan Instant. Kuota teramati **7.200 detik (2 jam)** (`get_pause_status.remaining_pause_quota`). Periode kuota (per hari/minggu) [cek] | SC |
| Batas berat | Same Day/Ambil di Tempat punya batas berat (mis. Ambil di Tempat maks. ±3 kg); matikan untuk produk karton bila form gagal simpan | observasi form [cek per kurir] |

Kapan memakai Jeda Pesanan: stok habis mendadak, kurir sulit didapat, staf tidak ada. Lebih aman daripada membatalkan pesanan (pembatalan = NFR).

---

## 4. Jasa kirim, COD, kargo, ukuran khusus

- Daftar channel + status: `GET /api/v3/logistics/get_channel_list` (`enabled`, `cod_enabled`, `limits`, `volumetric_factor` 6000).
- Halaman Jasa Kirim menampilkan **persentase rute COD per kurir**. Mengaktifkan kurir dengan jangkauan COD luas menambah opsi checkout (COD adalah filter pembeli yang sering dipakai, edu 17532).
- **Kargo**: minimal ±3 kg (beberapa kurir 5 kg), tanpa COD.
- **Ukuran Khusus** (edu 27684): berat ≥5 kg **atau** sisi ≥60 cm **atau** volume ≥20.000 cm³ → tarif Gratis Ongkir XTRA kategori lebih tinggi (+2 poin persen). Berat volumetrik = P×L×T/6000.
- Isi berat & dimensi **riil**. Dimensi asal-asalan bisa membuat produk masuk Ukuran Khusus tanpa perlu, atau ongkir salah.
- Kurir non-integrasi (tidak dilacak Shopee): risiko ditanggung penjual.
- Cetak label: mode thermal (A6) tersedia di Dokumen Pengiriman.
- Channel wajib yang mati: `GET /api/v3/logistics/check_compulsory_channel_status`.

---

## 5. Pengiriman massal dan serah terima

| Menu | Rute | Fungsi |
|---|---|---|
| Pesanan Saya | `/portal/sale/order` | Tab Perlu Dikirim: sub-filter Reguler/Instant, Perlu diproses/Telah diproses. **Urutkan Batas Pengiriman (ship-by) terlama dulu** |
| Pengiriman Massal | `/portal/sale/mass/ship` | Buat Dokumen (label massal), Input No. Resi Massal, Atur Pickup Massal, filter Batas Pengiriman (Terlambat / <24 jam / >24 jam), unduh daftar pesanan per produk |
| Serah Terima | `/portal/sale/handover` | Tab **Pickup** (Perlu Di-pickup, Pickup Terjadwal, Menunggu Pickup) dan **Antar ke Counter** |
| Pesanan Gabungan | banner di Pesanan Saya | Beberapa pesanan pembeli & alamat sama dikirim satu paket |

Titik paling rawan: pesanan **sudah diatur kirim tapi tidak di-pickup/diantar** → batal otomatis 1–2 hari setelah batas (masuk NFR). Cek tab Serah Terima setiap sore.

Semua aksi di menu ini (atur pickup, input resi, cetak) = MUTASI → dilakukan user, atau skill dengan persetujuan per aksi.

---

## 6. Retur, pembatalan, pengiriman gagal

Lokasi: `/portal/sale/returnrefundcancel` (tab Pengembalian Barang/Dana, Pembatalan, Pengiriman Gagal; tombol "Lihat Tingkat Pesanan Tidak Terselesaikan").

| Topik | Aturan/praktik |
|---|---|
| Prioritas | Kartu "Berakhir dalam 1 hari / 2 hari" → tanggapi sebelum habis; tidak menanggapi = biasanya diputus otomatis untuk pembeli [cek]. Countdown tampil mulai **12 jam** sebelum batas (`get_return_page_setting.due_date_countdown` 43200 dtk, eksplorasi) |
| Jenis kasus | `entity_type` **1 Pembatalan, 2 Pengembalian, 3 Pengiriman Gagal** (eksplorasi) |
| Aksi | Perlu Diskusi, Kirim Bukti, Perlu Dicek Penjual, Tinjau Pengembalian Dana Disetujui Shopee |
| Banding | Wajib alasan jelas & valid + bukti (edu 24725). Bukti pembeli yang lebih kuat menang |
| Bukti | Rekam **video packing** (terutama barang rapuh/cair/bekas), foto berat paket, resi |
| NFR | Retur karena kesalahan penjual (salah, kurang, rusak, tidak original, beda deskripsi, tidak sampai) **masuk NFR**; berubah pikiran / alamat salah tidak (edu 6868) |
| Biaya | Kolom Pengembalian Dana, Kompensasi, Penyesuaian bisa memotong penghasilan |
| Asuransi Pengiriman | Opsional, berbayar per paket; cek kelayakan `GET /api/sc/insurance/v1/program/shop/checking_qualification/` |
| Pembatalan oleh pembeli | Jangan pernah **meminta pembeli membatalkan** (2 poin). Bila stok habis: tawarkan pengganti lewat chat, keputusan di pembeli |
| Pola "aktivitas tidak wajar" | Shopee membatalkan otomatis pesanan terindikasi fraud/penyalahgunaan voucher. Banyak kasus pada produk murah bervoucher → batasi kuota voucher per pembeli |

Kemasan: bubble wrap ≥3 lapis untuk barang mudah rusak; kardus tambahan untuk cairan/kaca (tips edu 7093). Kebocoran/pecah = retur + rating turun + NFR.

---

## 7. Stok

**Risiko stok 0 tapi Live / stok sistem ≠ stok fisik:**
- Pesanan masuk untuk barang yang tidak ada → batal oleh penjual ("Stok habis") → **NFR** → bisa poin penalti dan hilang Star.
- SKU stok 0 yang tetap Live menurunkan kualitas toko dan ikut terbaca di filter Restock.

Aturan skill:
- [ ] Harian: daftar SKU Live dengan stok 0 → sarankan **arsipkan** (MUTASI, persetujuan user).
- [ ] Harian: SKU dengan sisa stok < 7 hari penjualan → sarankan restock.
- [ ] Sebelum kampanye: stok ≥ alokasi sesi + penjualan normal; stok cukup untuk syarat Garansi Harga Terbaik / sesi.
- [ ] Barang tunggal (bekas/satu-satunya): stok = 1, arsipkan begitu terjual di kanal lain.
- [ ] Aktifkan Pengingat Stok Menipis (gratis).

Data: `GET /api/v3/opt/mpsku/list/v2/search_product_list?list_type=live_all|restock` (stok, terjual), `list_type=restock` = daftar yang perlu restock.
Toko Multi-Gudang / Dikelola Shopee: stok dibaca per lokasi dan per gudang Shopee → §13 (`operasional.js gudang`).

---

## 8. Mode Libur

Lokasi: Pengaturan Toko > Mode Libur (rute `/portal/all-settings/vacation-mode` [cek]).

| Aturan | Sumber |
|---|---|
| Tidak memperpanjang batas kirim pesanan yang sudah masuk | edu 6868 |
| Chat yang masuk selama Mode Libur tidak dihitung di Chat Dibalas; yang masuk sebelumnya tetap dihitung | edu 11741 |
| Toko Mode Libur **tidak bisa ikut** Promo Produk/Voucher Shopee, Promo XTRA, Video/Live XTRA, affiliate livestream | syarat program di edu kampanye & biaya program [cek per program] |
| Harga Grosir tidak bisa diubah saat Mode Libur | edu 5431 |
| Kemungkinan tidak bisa diaktifkan bila masih ada pesanan/retur belum diproses (`GET /api/seller_shop/v1/holiday_mode/get_unprocessed_order_return_number/` → `order_number`, `return_number`) | SC [cek] |

Kebijakan skill:
- Sebelum menyarankan Mode Libur: pastikan 0 pesanan belum diproses dan 0 retur menunggu; tidak ada sesi kampanye yang sudah dinominasikan; jelaskan bahwa trafik & keikutsertaan promo hilang selama libur.
- Alternatif lebih ringan: Jeda Pesanan Instant, jadwal pickup khusus, menambah masa kemas hanya untuk produk tertentu (pre-order) [cek dampak].
- Menjelang kampanye: **jangan** aktifkan Mode Libur.

---

## 9. Ritme operasional harian (saran)

| Jam (WIB) | Cek |
|---|---|
| 08.00 | Pesanan masuk semalam; Instant "Perlu Dicetak"; chat belum dibalas |
| 09.30 | Data harian siap (setelah 09.00): KPI, kesehatan, stok kritis |
| 11.30 | Kemas semua pesanan Reguler sebelum cut-off 12.00; Same Day sebelum 14.00 |
| 15.00–17.00 | Serah Terima: semua pesanan "diatur kirim" sudah di-pickup/diantar |
| 20.00 | Chat (≤12 jam, termasuk akhir pekan); retur "berakhir dalam 1 hari" |
| Jumat | Rencana Sabtu (Star: Sabtu = hari kerja); deadline banding Star 14.00 |

Endpoint pendukung (GET): `get_instant_order_banner` (count, to_print_count), `holiday_mode/get_unprocessed_order_return_number`, `get_mass_shipment_config`, `get_shop_operating_hour_config`, `get_shop_instant_pickup_time`, `get_pause_status`. Daftar pesanan (`search_order_list_index`, `get_order_list_card_list`) adalah POST ber-nama baca → lolos guard `cdp.js`; dipakai `operasional.js tenggat-kirim`. Lihat `api-endpoints.md`.

---

## 10. Tenggat kirim (`node operasional.js tenggat-kirim --port <p> --shop <id> [--maks 40] [--poin <n>] [--sekarang <waktu WIB>]`)

Sumber data (eksplorasi 10-12-2026, uji live 11-12-2026):
- `POST /api/v3/order/search_order_list_index` tab **300** (Perlu Dikirim), `filter.order_to_ship_status` **1 = perlu diproses**, **2 = telah diproses** (teramati 11-12-2026 mengembalikan pesanan yang sudah diatur kirim [cek definisi resmi]), urut `sort_type 1 ascending`. Kode tab lain: 400 Dikirim, 500 Selesai; Belum Bayar/Semua [cek 100/200].
- `POST /api/v3/order/get_order_list_card_list` ±5 pesanan per panggilan → `ship_by_date` (batas kirim/LSR), `acl1_arrange_ship_date` = batas **batal otomatis** bila belum atur kirim, `acl2_3pl_ack_date` = batas batal bila kurir belum menerima paket, `masked_channel_id`. Kartu memuat nama/alamat/HP pembeli → skrip hanya menyimpan id + waktu + channel.
- `GET get_instant_order_banner` (`count`, `to_print_count`), `GET holiday_mode/get_unprocessed_order_return_number/`.
- Waktu epoch detik UTC (+7 = WIB). Rincian: `https://seller.shopee.co.id/portal/sale/order/<order_id>`.

| Kondisi | Level | Aksi (dikerjakan user) |
|---|---|---|
| Lewat `ship_by_date` (TERLAMBAT, sudah dihitung LSR) | **MERAH** (ritme-kerja §2.1: ≥1 pesanan lewat batas kirim = MERAH); bobot ganda bila poin penalti ≥2 (poin dari `--poin` atau snapshot kesehatan terbaru) | kirim/pastikan pickup SEKARANG |
| < 2 jam sebelum batal otomatis, atau sudah lewat | **MERAH** | kemas & atur kirim / pastikan pickup SEKARANG (batal = NFR) |
| Instant/IP belum dicetak (`to_print_count` > 0) | **MERAH** | cetak & serahkan (batas ±1 jam / 45 menit) |
| Batas kirim < 6 jam | KUNING | kirim hari ini |
| Sudah diatur kirim, batas kurir terima < 24 jam | KUNING | cek Serah Terima |
| Selebihnya (< 24 jam / > 24 jam) | HIJAU | urut batas terdekat |

Kategori dihitung dari `ship_by_date` **lebih dulu** (sudah lewat = TERLAMBAT, juga untuk pesanan yang sudah diatur kirim tetapi belum diterima kurir); batas batal otomatis hanya jadi info tambahan di kolom aksi ("batal otomatis dalam N jam"). Pesanan yang sudah diproses dan belum lewat batas kirim mengacu ke batas kurir terima. Tabel mencetak **sisa jam** ke batas kirim dan ke batal otomatis; acuan waktu = `--sekarang` (bawaan jam sekarang; snapshot `--file` > 3 jam diberi peringatan). `item_id`/`model_id` dari kartu pesanan (bila ada) → ringkasan per produk. Channel Instant dikenali dari id 8007/8008/80053… (`get_channel_display_name`) [cek daftar lengkap]. Exit 2 bila ada MERAH → cocok dijalankan tiap 1–2 jam pada jam kerja.

## 11. Retur, pembatalan, gagal kirim (`node operasional.js retur --port <p> --shop <id> [--halaman 3] [--sekarang <waktu WIB>]`)

- `POST /api/v4/seller_center/return/return_list/get_exceptional_case_list` (page_size 40, `flow_tab 1`, `case_tab 0`, `sorting_field 1`) + `get_key_action_count`. Uang `display_*` = Rp string biasa.
- Disimpan per kasus: `return_id`, jenis, status, **label** alasan persis (dipotong 60 karakter), solusi, kurir, refund, tenggat (`seller_due_date`, `seller_evidence_deadline`, `return_by_date`, `offer_due_date`, `seller_compensation_appeal_due_date`, `return_ship_due_date`), serta `item_id`, `model_id`, nama produk (bukan data pembeli; nama field di kasus retur belum teramati, dicari di luar objek pembeli [cek]). Objek `buyer` dan teks bebas tidak disimpan.
- Kasus/pesanan **multi-produk**: semua `item_id`/`model_id` disimpan di `items` dan dihitung di tiap produk pada `per_produk` (refund kasus multi-produk ikut tercatat di tiap produknya, jadi jumlah refund per produk bisa melebihi total [cek]).
- Ringkasan: per jenis, **per alasan persis** (label apa adanya, bukan dikelompokkan bebas), per status, per kurir, **per produk** (`item_id` → nama dari `profil.json`; model, 3 alasan teratas, refund retur).
- **Refund dipecah** (teks & `--json` `refund`): `sudah_direfund` (status Selesai / Dana Dikembalikan; arti "Selesai" = refund ke pembeli [cek]), `berpotensi` (masih diproses/menunggu tanggapan/barang dikirim kembali), `pembatalan` (Pembatalan sebelum kirim: dana kembali, barang tidak keluar → **bukan kerugian retur**), `tidak_jadi` (permintaan dibatalkan/ditolak). `refund_total` = jumlah semua (lama).
- Tenggat: daftar kasus bertenggat dengan **sisa jam** (`tenggat_terdekat`); < 24 jam = MERAH.
- `to_respond` dari `get_key_action_count` ≠ jumlah kasus berstatus "Menunggu Tanggapan" di daftar terbaca → KUNING **[cek]** (daftar terpotong, definisi status beda, atau data berubah): cocokkan di halaman Pengembalian sebelum menjawab angka.
- Pola umum (eksplorasi 10-12-2026): mayoritas kasus = Pembatalan sebelum kirim (bukan kerugian riil); alasan yang sering muncul: "Alasan Lainnya", "Ubah rincian & pesan ulang", "Tidak ada pembayaran", "Aktivitas tidak wajar".

| Alasan (pola label, dicocokkan berurutan) | Ambang | Level | Saran |
|---|---|---|---|
| Stok habis | ≥1 | **MERAH** | kesalahan penjual → NFR; sinkronkan stok, arsipkan SKU kosong (§7) |
| Penjual tidak mengatur pengiriman tepat waktu | ≥1 | **MERAH** | batal otomatis → NFR; jalankan `tenggat-kirim` harian |
| **Salah ukuran/varian dikirim** ("salah ukuran dikirim", "tidak sesuai pesanan", "salah kirim", "menerima produk yang salah", "penjual mengirim … salah", daftar "salah ukuran, salah warna") | ≥1 | KUNING | kesalahan packing → NFR. **QC packing**: cocokkan SKU & varian di label pesanan dengan barang sebelum segel, pisahkan rak per ukuran/varian, foto/video isi paket |
| **Ukuran tidak sesuai / size chart** | ≥1 | KUNING | Panduan Ukuran dalam **cm** per varian (fashion: lingkar dada, panjang badan, lebar bahu, panjang lengan), foto produk sedang diukur dengan meteran, toleransi ±1–2 cm, saran naik satu ukuran bila potongan kecil (`kategori.md` §6 Fashion, `seo-listing.md` Panduan Ukuran & foto ukuran) |
| **Warna berbeda dengan foto** | ≥1 | KUNING | foto ulang di cahaya alami tanpa filter, satu foto per varian warna, catatan "warna bisa sedikit berbeda karena layar" (`seo-listing.md`) |
| Salah/kurang/tidak sesuai/tidak original (lainnya) | ≥1 | KUNING | NFR; QC, foto & deskripsi |
| Aktivitas tidak wajar (sumber pembeli) | ≥2 | KUNING | batasi kuota voucher per pembeli di SKU promo |
| Tidak ada pembayaran (sumber pembeli) | ≥3 dan ≥10% kasus | KUNING | tinjau COD / jasa kirim dengan COD |
| **Cacat produk** (cacat, jahitan, sobek, noda, tidak berfungsi, kedaluwarsa) | ≥1 | KUNING | **QC produk** sebelum dikemas (jahitan/fungsi/tanggal kedaluwarsa per unit), tolak stok cacat dari pemasok, catat batch bermasalah |
| Pecah/rusak/bocor/hilang/penyok (perjalanan) | ≥1 | KUNING | Asuransi Pengiriman, video packing, kemasan |
| Ubah alamat/rincian, berubah pikiran | – | info | bukan NFR (edu 6868) |
| Tenggat kasus < 24 jam | ≥1 | **MERAH** | tanggapi di `/portal/sale/returnrefundcancel` (bukti: video packing, foto berat, resi) |

**Pola dominan = akar masalah:** satu label alasan (yang cocok dengan baris tabel di atas) mencakup **≥40% kasus dan ≥3 kasus** → **MERAH** "Akar masalah: <label> n/N kasus (x%)" dengan saran baris itu (menggantikan baris KUNING label yang sama). Kecuali alasan **bersumber dari pembeli** (tidak ada pembayaran, aktivitas tidak wajar): tidak dinaikkan, ambang barisnya tetap berlaku. Label dominan yang **tidak cocok** dengan baris mana pun (mis. "Berubah pikiran") → KUNING "Pola dominan … [cek]: baca detail kasus". Jawaban ke user dimulai dari akar masalah ini (mis. toko fashion dengan 58% retur "ukuran tidak sesuai" → perbaiki Panduan Ukuran dulu, baru hal lain).

Semua aksi retur (terima, tolak, banding, kirim bukti) = MUTASI → dilakukan user.

## 12. Riwayat ekspor laporan (`node operasional.js ekspor --port <p> --shop <id> [--jenis …]`)

- `GET /api/v3/settings/get_report_list/?parent_type=<jenis>&page_number=1&page_size=10&status=1,2,3,4`. `parent_type` teramati: `ps_reports_order` (sub_type mis. `ps_reports_order_completed`), `ps_product_performance` (eksplorasi 10-12-2026). Jenis Laporan Penghasilan/Saldo/Promosi [cek] → tambah lewat `--jenis`.
- Laporan Toko disimpan server **6 bulan**; skrip memberi KUNING bila ekspor terakhir > 150 hari (unduh/arsipkan).
- **Penghasilan Saya, Saldo, Kalkulator Biaya terkunci verifikasi password** (`check_pass_and_cache`) → skill tidak membacanya dan tidak mengakali gerbang. Pengingat bulanan (hari 1–7: KUNING): minta user mengekspor Laporan Penghasilan & Saldo bulan lalu dan memberi file xlsx. Penghasilan per pesanan tetap bisa dibaca dari rincian pesanan (`get_order_income_components`, lihat `biaya.md`).
- Membuat laporan baru = aksi tulis → user.

## 13. Multi-Gudang, alamat pickup, Dikelola Shopee (`node operasional.js gudang --port <p> --shop <id> [--halaman 3]`)

### 13.1 Multi-Gudang (edu 14858, 14866, 16693; 01-10-2026)
| Aturan | Isi |
|---|---|
| Ketersediaan | Hingga **30 gudang** per toko, menu Pengaturan Toko > Pengaturan Gudang / **Gudang Saya**. Hanya **penjual terpilih** (punya cabang/gudang di beberapa kota), daftar lewat tim Shopee; pengguna Open API wajib API v2. Mall tanpa akses → program Authorized Store (edu 14435) |
| Alokasi pesanan | Saat checkout: (1) stok tersedia, (2) gudang **terdekat** ke alamat pembeli, (3) ongkir & estimasi tiba dihitung dari gudang itu. Bila satu gudang tidak cukup, pesanan **dipecah** jadi 2 pengiriman / 2 nomor pesanan |
| Tampilan pembeli | "Dikirim Dari" = gudang terdekat yang punya stok. Gudang dengan stok 0 **tidak muncul** pada filter lokasi pencarian untuk kota itu |
| Stok | Diisi per variasi **per gudang** (form tambah/ubah produk, Edit Massal). Stok promosi **floating**: diambil dari total semua gudang (kecuali gudang Mode Libur), tidak bisa dibedakan per gudang |
| Mode Libur per gudang | Menghentikan pesanan baru untuk gudang itu; pesanan yang sudah masuk tetap wajib dipenuhi. Gudang **tidak bisa dihapus** (hanya Mode Libur / ubah) |
| Gudang Pengembalian | Maks. 1; bila tidak diatur / sedang libur, retur kembali ke gudang **pickup asal** pesanan |
| Jasa kirim | Jasa kirim hanya bisa diaktifkan bila melayani ≥1 gudang; tidak bisa dinonaktifkan bila jasa kirim lain tidak melayani ≥1 gudang (edu 16693) |
| Pengiriman | Alur atur kirim sama; Pengiriman Massal bisa **difilter per gudang** |
| Cabang Instant | Gudang-Cabang / Cabang Pengiriman Instant memakai akun cabang terpisah untuk pesanan Instant (Sub Akun + Ganti Toko, edu 28023) |
| Open API | Tanpa Multi-Gudang stok = `normal_stock`; dengan Multi-Gudang = `seller_stock[{location_id, stock}]` (edu 14866) |

### 13.2 Ongkir, GOX, tenggat per asal kirim
- Ongkir pembeli & estimasi tiba mengikuti **gudang yang dialokasikan**, jadi SKU yang kosong di gudang dekat pembeli membuat ongkir lebih mahal / tiba lebih lama → konversi turun di wilayah itu.
- Persen GOX ditentukan **kategori & ukuran produk** (edu 27684), bukan asal kirim; yang berubah per gudang adalah ongkir yang disubsidi, bukan persen biaya penjual [cek bila ada aturan khusus multi-gudang].
- Batas kirim per pesanan tetap dari `ship_by_date`/`acl*` pesanan itu; yang berbeda per gudang adalah **tim, jam pickup, dan cut-off kurir** setempat. `tenggat-kirim --multi-gudang` menghitung `per_gudang` bila pesanan membawa id gudang (lihat §13.4) dan menyebut gudang di alasan MERAH/KUNING. Pakai flag itu **hanya** bila `operasional.js gudang` menunjukkan Multi-Gudang aktif (`is_using_mwh`/whitelist); tanpa flag rincian per gudang mati, supaya id lain yang salah tangkap tidak memecah alarm toko 1 gudang.

### 13.3 Dikelola Shopee (Fulfilled by Shopee; edu 6935, 3229, 3232, 27907)
| Aturan | Isi |
|---|---|
| Syarat toko | Aktif 7 hari terakhir, rata-rata **≥50 pesanan/hari**, terdaftar **≥3 bulan**; tanpa produk melanggar/palsu/custom |
| Syarat produk | BPOM (makanan/minuman, obat, kecantikan), POSTEL (elektronik nirkabel), produk bermerek: merek resmi / distributor resmi + surat penunjukan; dinominasikan di `/portal/fbs/product/approved` |
| Biaya | Biaya pengemasan per unit menurut 5 ukuran (volume/berat) dan volume terjual (≥50 vs <50 unit/bulan); penyimpanan per m³/bulan berjenjang (0–60 hari Rp0, lalu naik); biaya inbound, RTS & reinbound. Ditagih **invoice bulanan** dipotong dari Saldo Penjual, **bukan** per pesanan; biaya Star/Mall/program lain tetap berlaku. Angka lengkap: edu 3232 (jangan disalin ke rumus tanpa cek tanggal) |
| Partial fulfillment | Toko tetap boleh mengirim dari gudang sendiri; pesanan otomatis dari lokasi dengan ongkir lebih rendah. Status pesanan "Diproses oleh Shopee" / "Diproses oleh Penjual"; ekspor pesanan kolom "Dikelola Shopee" Yes/No |
| Retur | Filter `fulfilled_by_shopee_option` ada di daftar retur (`BODY_RETUR`) |
| Tenggat | Pesanan Dikelola Shopee dikemas gudang Shopee → `tenggat-kirim` menandainya HIJAU, kategori "Dikelola Shopee", tidak dihitung terlambat |

### 13.4 Data & skrip (teramati baca-saja 11-12-2026, toko uji 1 gudang, tanpa Dikelola Shopee)
| Data | Endpoint / field | Nilai toko uji |
|---|---|---|
| Whitelist Multi-Gudang | `GET /api/seller_address/v1/warehouse/whitelist/check/` → `is_warehouse` (tanpa pembungkus `data`) | false |
| Multi-Gudang dipakai | `GET /api/seller_address/v1/check_mart_outlet_shop_with_warehouse/` → `is_using_mwh`, `show_outlet_tab` | false |
| Flag gudang toko | `get_shop_info.data.warehouse_flag`, `selleraccount/shop_info.data.shop_warehouse_flag` | 0 [cek arti nilai lain] |
| Alamat per peran | `GET /api/v3/general/get_shop_address` → `pickup_address_id`, `return_address_id`, `delivery_address_id`, `first_mile_pickup_address_ids`, `inbound_address_id` | pickup = retur; first-mile null |
| Daftar alamat | `GET /api/v3/settings/get_address` → `list[]` (nama, HP, alamat lengkap = PII) | **tidak dibaca skrip**; cukup id dari baris di atas |
| Stok penjual vs gudang Shopee | `search_product_list` → `stock_detail.total_seller_stock`, `total_shopee_stock`, `model_shopee_stock_sold_out`, `advanced_stock.{sellable_stock,in_transit_stock}`, model `tag.is_partial_fulfillment` | shopee 0 |
| Stok per lokasi | larik `{location_id, stock}` di `stock_detail` (nama larik diterima: `seller_stock_list`, `seller_stock`, `location_stock_list`, `warehouse_stock_list`) | **belum teramati** (toko uji 1 gudang) [cek di toko multi-gudang]. Bila Multi-Gudang aktif tapi larik tidak terbaca, `gudang` memberi KUNING "stok per lokasi tidak terbaca" (analisa per gudang tidak berjalan), bukan HIJAU diam-diam |
| Gudang per pesanan | `location_id` / `warehouse_id` / `pickup_address_id`, Dikelola: `is_fbs` / `fulfilled_by_shopee` (true atau 1) | **belum teramati** [cek]. Hanya dibaca dari objek kartu, `order_ext_info`, dan `package_ext_info_list[]`, tidak dari subobjek alamat pembeli/kurir |
| Metrik gudang | `homepage/cache-key-metrics`, `fbs-key-metrics` = -1000000 bila fitur tidak aktif (eksplorasi data-program) | – |

`operasional.js gudang` (kolektor ±6 request + produk 48/halaman) → `nilaiStokGudang`:
| Kondisi | Level | Saran |
|---|---|---|
| SKU berstok di satu gudang tapi 0 di gudang lain | KUNING | pindahkan/isi stok; pembeli dekat gudang kosong kena ongkir lebih mahal & produk hilang dari filter lokasi |
| Stok gudang Shopee habis (`model_shopee_stock_sold_out`) | KUNING | pesanan jatuh ke gudang sendiri (kemas sendiri, tenggat biasa) atau tidak terjual; kirim inbound ulang [cek alur] |
| Stok dalam perjalanan ke gudang Shopee | HIJAU (info) | belum bisa dijual |
| Alamat retur ≠ pickup; >1 alamat pickup first-mile | HIJAU (info) | catat untuk cek stok fisik & jam pickup tiap alamat |
| 1 gudang, tanpa Dikelola Shopee | HIJAU | perilaku lama: aturan stok §7 |

Semua pengaturan gudang, stok per gudang, alamat, Mode Libur gudang, dan nominasi Dikelola Shopee = MUTASI → dilakukan user.
