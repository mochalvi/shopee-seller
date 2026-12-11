# Kesehatan Akun: Star, Star+, Mall, Poin Penalti, Metrik

Sumber utama: Pusat Edukasi Penjual (`https://seller.shopee.co.id/edu/article/<id>`), halaman Kesehatan Toko Seller Centre (SC), dan eksplorasi API baca-saja 10-12-2026 ("eksplorasi"). as_of **2026-12-11** kecuali disebut lain. Skrip: `scripts/kesehatan.js` (§8). `[cek]` = belum terverifikasi atau berubah cepat; verifikasi ulang sebelum dipakai untuk keputusan.

Ambang kedaluwarsa: aturan Star/penalti dianggap basi setelah 90 hari. Jawab dengan label "perlu verifikasi" bila lewat.

---

## 1. Tipe penjual

| Tipe | Ringkas | Sumber |
|---|---|---|
| Non-Star | Akses SC + alat promo gratis. Biaya admin per kategori sama dengan Star | edu 17995, 15965 |
| Star | Diundang mingguan bila kriteria terpenuhi. Tag Star, filter Star, upload s/d 10.000 produk | edu 7001 (02-09-2026) |
| Star+ | Otomatis setelah ≥24 minggu berturut-turut memenuhi kriteria Star | edu 7008 (02-09-2026) |
| Mall | Pemilik merek/distributor/retailer resmi, dokumen legal + HAKI | edu 27339 (28-10-2026) |

### 1.1 Kriteria Star (semua wajib)

| Kriteria | edu 7001 | Metrik di SC | **Pakai (lebih ketat)** |
|---|---|---|---|
| KTP disetujui | wajib | – | wajib |
| Pembeli berbeda 30 hari | ≥10 | – | ≥10 |
| Transaksi berhasil 30 hari | ≥20 pesanan, **atau** pendapatan bersih ≥Rp20 jt | – | ≥20 (atau ≥Rp20 jt) |
| Persentase Chat Dibalas | ≥60% | ≥70% (metric_list) | **≥70%** |
| Penilaian Toko | ≥4,4 | ≥4,5 (metric_list) | **≥4,5** |
| Poin Penalti | ≤1 | – | **≤1** |
| Pelanggaran Pre-Order | ≤20% maks. 5 hari (hanya jika ≥300 produk PO) | ≤20% | ≤20% |
| Riwayat bersih (pesanan tidak wajar, penyalahgunaan program) | wajib | – | wajib |
| Tidak menjual barang terlarang Star | wajib | – | wajib |

- Pesanan batal/retur tidak dihitung sebagai "transaksi berhasil" atau "pembeli berbeda".
- Kriteria halaman toko dihitung **harian**; kriteria Star dihitung **mingguan**.
- Konflik 60 vs 70 dan 4,4 vs 4,5 **terjawab** (eksplorasi 10-12-2026): ada **tiga set ambang** yang semuanya dibaca dari API. Skill wajib membaca `target_value` dari API setiap kali (bisa beda per toko/berubah), angka di bawah hanya contoh.

| Kriteria | A. Kesehatan Toko (tag `ps`, `shops/metric_list`) | B. **Pertahanan Star** mingguan (`v2/ps/landing_page`) | C. Star+ per minggu (`ps_plus/checking_page`) — **contoh lama**, berbeda per toko | D. Masuk Star (edu 7001) |
|---|---|---|---|---|
| Chat Dibalas | ≥70% | **≥55%** | ≥60% (contoh lama; toko lain teramati ≥85%) | ≥60% |
| Penilaian Toko | ≥4,5 | **≥4,30** | ≥4,40 (contoh lama; teramati juga ≥4,60) | ≥4,4 |
| Poin Penalti | – | **≤2** | ≤2 (contoh lama; teramati juga **<2**) | ≤1 |
| Pembeli berbeda 30 hari | – | ≥9 | ≥9 | ≥10 |
| Transaksi berhasil 30 hari | – | ≥10 **atau** pendapatan bersih ≥Rp19 jt (cukup salah satu) | sama | ≥20 atau Rp20 jt |

- **Ambang C (Star+) berbeda per toko** dan bisa berubah tiap minggu: selalu baca `target_value` dari `ps_plus/checking_page/metric_list`. Angka 60% / 4,40 / ≤2 di kolom C hanya contoh lama dari satu toko uji, **jangan dikutip sebagai syarat**. Operator dibaca apa adanya (`≥`, `≤`, `<`, `>`); untuk metrik bilangan bulat (poin, transaksi, pembeli) target ketat `< 2` dengan nilai 1 berarti margin 0 → "tambah 1 poin = gagal".
- A = alarm dini "sehat"; **B = batas agar Star tidak dicabut** (status `1` Gagal, `2` Baik, `3` Hati-hati = tepat di batas); C = syarat naik Star+ (status `4` Terpenuhi, `5` Belum, `6` Perlu Ditingkatkan); D = syarat diundang. Nilai Star = `metric_numerical_value / metric_factor`; `metric_data_type` 3 = pecahan (×100 → %).
- Versi mingguan Star ≠ versi harian Kesehatan Toko (angka chat bisa beda 1–2 poin): sumber berbeda, jangan dicampur.

### 1.2 Kriteria Star+ (edu 7008)
Sama dengan Star, kecuali: **Poin Penalti < 2** (edu) dan **≥24 minggu** berturut-turut memenuhi semua kriteria (`ps_plus_duration` 24, progres `ps_plus_current_week_cnt`). Ambang chat/penilaian/poin Star+ **berbeda per toko**: dibaca dari `target_value` API setiap kali (satu toko uji menampilkan ≤2, toko lain <2, chat ≥60% vs ≥85%); angka di §1.1 kolom C = contoh lama.
- **Status efektif dari API**: `ps_status_type` 2 = Star. Bila `ps_plus_current_week_cnt` < `ps_plus_duration` → toko **Star menuju Star+**; `≥` durasi → Star+. Bila profil menulis Star+ tetapi progres API < durasi: belum terverifikasi apakah penghitung direset setelah naik ke Star+ **[cek]**, jadi status ditulis "Star (menuju Star+) / Star+ menurut profil [cek]" dan **kedua** konsekuensi gagal C disebut (bukan versi ringan saja).
- **Kode bukan 2**: hanya 0/1 yang dianggap Non-Star **[cek]**. Kode lain (mis. kode Star+ yang belum terverifikasi) atau profil Star/Star+ dengan kode bukan 2 = **ragu**: pertahanan B tetap dinilai (status API 1 Gagal tetap MERAH) + KUNING [cek] untuk dicek di halaman Program Star.
- Notifikasi tiap **Senin**, status otomatis (tidak bisa ditolak, bisa keluar). Keluar Star+ = keluar Star juga.
- Gagal satu kriteria C: toko **Star+** → Star+ **dan** Star dicabut (edu 7008 [cek]); toko **Star menuju Star+** → **progres kembali ke 0, Star tetap** (Star hanya dicabut bila gagal kriteria B).

### 1.3 Mall (edu 27339)
- Produk aktif ≥10, produk PO <5%, punya toko fisik/website/toko marketplace lain, semua produk 100% original.
- **Wajib mengaktifkan Instant & Instant Prioritas untuk seluruh produk.**
- Dokumen: KTP/Akta, NIB (KBLI sesuai), NPWP/NITKU, HAKI produk + **HAKI kelas 35** (nama toko). Distributor: surat penunjukan. Kategori tertentu: BPOM/SPP-IRT, Kemenkes, Postel, SNI, dll.
- Pemantauan 60 hari pertama: chat ≥60%, poin <2, penilaian ≥4,4, produk ≥10, PO <5%. Gagal 60 hari berturut → dikeluarkan.
- Terbukti imitasi → refund **2×** ke pembeli + dikeluarkan.
- Status Kesehatan Toko (Sangat Baik dst.) **bukan** indikator status Mall.
- **Di skill** (`lib-analisa.js`, konstanta `MALL`): toko dengan `profil.json` `tipe_toko: "Mall"` / `program.mall: true` (atau snapshot `toko.official_shop: true`) **tidak** dinilai dengan ambang/proyeksi Star (§1.1) dan tidak diberi aksi "kejar Star" (`next-actions.js`). Rubrik yang dipakai (= ambang **pemantauan 60 hari pertama**): chat <60%, poin ≥2, penilaian <4,4, produk aktif <10. Level: **MERAH** bila `profil.json` `mall_sejak` (isian user, tanggal mulai status Mall) ≤ 60 hari lalu; selain itu (Mall lama / umur tidak diketahui) **KUNING [cek]** — belum ada sumber bahwa ambang ini tetap berlaku setelah 60 hari. Chat/penilaian di bawah target Kesehatan Toko tapi di atas batas Mall = KUNING. Teks temuan rubrik memuat "pemantauan Mall" agar tidak dibuang dedup `next-actions.js`; untuk toko Mall seluruh alasan `starGuard` (pertahanan/banding/daftar hitam Star) dibuang, poin & sanksi tetap dari `ringkasKesehatan`. Produk PO <5% dan kewajiban Instant belum terbaca di snapshot [cek].

### 1.3a Deteksi tipe toko (eksplorasi baca-saja 11-12-2026, toko uji Star non-Mall)
| Tipe | Field | Bukti |
|---|---|---|
| Mall | `GET /api/selleraccount/shop_info/` → `data.official_shop` = true | toko uji: `false`; nilai `true` pada toko Mall **[cek]** (belum ada toko Mall untuk dibuktikan). Field lain di respons yang sama: `is_mart_shop`, `is_direct_shop`, `is_3pf_shop`, `cb_option` (arti belum dicek) |
| Star | `GET /api/sellergrowth/v1/shop_performance/index/` → `shop_performance_ps_status` = 2 | toko uji: 2 (Star aktif) |
| Star+ | tidak ada kode tersendiri di dua endpoint di atas **[cek]**; `kesehatan.js` membaca progres `ps_plus_current_week_cnt`/`ps_plus_duration` dari `v2/ps/landing_page` | isian user `tipe_toko: "Star+"` **hanya dipercaya bila** progres API ≥ durasi, atau API tidak memuat progres sama sekali. Progres < durasi = Star menuju Star+ (star-guard mencetak peringatan bila profil bertentangan; perbarui profil) |
| Non-Star | bukan Mall dan `shop_performance_ps_status` 0/1 **[cek]** (kode non-Star belum diverifikasi pada toko non-Star nyata) | kode lain / data hilang → tipe di profil lama, atau `null` |

Aturan `tipeToko` (lib-analisa.js): API hanya boleh **menaikkan** ke Mall (`official_shop === true`). Isian user Mall (`tipe_toko: "Mall"` atau `program.mall: true`) **tidak** diturunkan oleh `official_shop` false/kosong; laporan & stderr analisa-toko menulis `[cek] API official_shop=…, tipe Mall dari isian user`. `tipe_toko` dan `program.mall` selalu selaras.

Bila data kesehatan gagal diambil, `tipe_toko` dari profil lama dipakai (null = tidak diketahui).

### 1.4 Barang/klaim terlarang untuk Star (edu 7001)
- Obat racikan/resep, obat kuat/perangsang, miras, rokok.
- Produk bermerek tanpa izin distribusi.
- **Barang bekas tanpa keterangan kondisi** (tulis "bekas" + kondisi di judul/deskripsi).
- Voucher fisik/digital, pulsa, top up game, pesanan khusus/nota/pelunasan.
- Produk mistis, jasa titip/impor/sewa, produk kedaluwarsa (tanggal ED wajib jelas).
- Info produk tidak sesuai, konten dewasa.
- **Klaim berlebihan**: "100% Original", "ORI", "Dijamin Asli" dan sejenisnya.
- Star yang menulis "Original" lalu terbukti imitasi (dari ulasan): produk dihapus + poin penalti + Star dinonaktifkan.

---

## 2. Jadwal evaluasi Star (WIB, edu 7001)

| Hari | Peristiwa | Aksi skill |
|---|---|---|
| Senin (±13.00, `last_update_time`) | Evaluasi mingguan Kesehatan Toko diperbarui. Toko yang KTP-nya terverifikasi masuk Star. Status Star yang gagal dicabut (bila banding ditolak: **Senin 22.00** [cek], edu 7001, belum terlihat di API). Notifikasi Star+ | Ambil snapshot kesehatan setelah 09:00 |
| Selasa 00.00 | Biaya admin Star mulai berlaku untuk toko baru Star | – |
| Selasa **12.00** | Batas daftar ulang Star agar ditinjau minggu itu | Ingatkan bila Star baru hilang |
| Rabu | Notifikasi ringkasan 7 hari | – |
| Jumat | **Undangan Star dikirim**. Batas banding status Star **14.00** (`appeal/tip.appeal_cutoff_time`, eksplorasi 10-12-2026) | Deadline ≤72 jam di brief; `kesehatan.js star` |
| Minggu **23.59** | Batas hapus produk terlarang supaya bisa diundang lagi Senin berikutnya | Cek produk terlarang Jumat–Minggu |

- Keluar Star: biaya admin Star berhenti 00.00 keesokan harinya. Tidak diundang lagi **6 bulan** kecuali daftar ulang.
- Melanggar produk terlarang dua kali → diblokir dari Star **6 bulan**.
- **Periode jeda** (Natal, Imlek, Ramadan, lonjakan lain): tidak ada evaluasi, pendaftaran, maupun pemberhentian. Penanda: banner kuning, status "Dihentikan Sementara". [cek tanggal tiap tahun]

### 2.1 Banding status Star
- Hanya untuk kriteria **Persentase Chat Dibalas**. Untuk poin penalti, banding dulu lewat Kesehatan Toko > Penalti Saya.
- Batas **Jumat 14.00 WIB**. Shopee merespons ≤2×24 jam. Ajukan ulang **Senin 09.00**, keputusan **Senin 14.00** (`/api/sellergrowth/v1/ps/appeal/tip/` dalam milidetik, eksplorasi 10-12-2026; endpoint ini ditolak guard karena kata "appeal" → skrip menghitung dari aturan, tandai [cek] saat periode jeda).
- Ditolak → status nonaktif Senin 22.00 (edu 7001; belum terlihat di API [cek]).
- Skill **tidak pernah** mengajukan banding: `kesehatan.js star` hanya menyarankan user bila Chat Dibalas satu-satunya kriteria B yang gagal dan batas belum lewat.
- Contoh alasan yang diterima di edu: kekurangan SDM chat saat peak day (mis. tanggal kembar). Lampirkan bukti (screenshot, jadwal).
- Lokasi: `/portal/appeal-center` (tab Banding Penjual Star / Pelanggaran Produk / Pelanggaran Pesanan).

---

## 3. Poin penalti

Sumber: edu 7070 (26-10-2026), 15722 (09-10-2026), 15676, 6868 (16-09-2026).

### 3.1 Tingkatan dampak

| Poin | <3 | 3–5 | 6–8 | 9–11 | 12–14 | ≥15 |
|---|---|---|---|---|---|---|
| Tingkatan | 0 | I | II | III | IV | V |
| Dilarang ikut promosi Shopee | – | ✓ | ✓ | ✓ | ✓ | ✓ |
| Posisi produk diturunkan (beranda, kategori, pencarian) | – | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Gratis Ongkir dinonaktifkan** (sanksi 108, eksplorasi 10-12-2026) | – | – | ✓ | ✓ | ✓ | ✓ |
| Dilarang upload/ubah produk | – | – | – | – | ✓ | ✓ |
| Akun dibatasi (tidak terima pesanan baru) | – | – | – | – | – | ✓ |

- Sanksi berlangsung **28 hari**, diperpanjang bila poin bertambah. Pesanan lama dan chat tetap bisa diproses saat dibatasi.
- Banyak Promo Shopee hanya untuk toko ≤2 poin atau 0 poin (riset kalender/subsidi). Star butuh ≤1.
- Setiap kelipatan **3 poin pelanggaran produk** → produk tampil dibatasi **100 produk selama 28 hari**.
- PO >20% → produk tampil dibatasi **500 selama 7 hari**.
- Arti ID sanksi (`/api/accounthealth/v1/sc/penalty/punishments` → `punishment_config_list`, tier dari `penalty/tiers`, eksplorasi 10-12-2026; skrip membaca keduanya dari API):

| punishment_id | name_key | Arti | Tier (poin) |
|---|---|---|---|
| 107 | punishment_disable_marketing | tidak boleh ikut promosi/kampanye Shopee | ≥3 |
| 108 | punishment_disable_free_ship | **Gratis Ongkir dinonaktifkan** | ≥6 |
| 105 / 106 | disable_create_listing / disable_edit_listing | tidak bisa upload / ubah produk | ≥12 |
| 109 | punishment_freeze_shop | toko dibekukan | ≥15 |
| 110–112 | freeze_account / ban_device | sanksi berat di luar tier | – |
| 1109–1116 | metrics_listing_limit_point_3…15 | batas produk tampil per tier pelanggaran produk | – |
| 2008 | punishment_order_limit | batas jumlah pesanan | – |

### 3.2 Musim dan reset
- **Koreksi (eksplorasi 10-12-2026):** musim = Senin–**Minggu**, 13 minggu, dari `/api/accounthealth/v1/sc/penalty/seasons` (`start_dt`/`end_dt` YYYYMMDD). Q4-2026 = 28-09-2026 s.d. **27-12-2026 (Minggu)** → poin 0 mulai Senin 28-12-2026. Q1-2027 belum terbit per 11-12-2026: skrip memperkirakan 13 minggu dari akhir musim terakhir dan menandai [cek].
- Riwayat poin per kasus: `shops/penalty/points?start_dt=<awal musim>&end_dt=<akhir musim>&page_num=1&page_size=50` (tanpa tanggal → status -1900000; uji live 11-12-2026). Poin LSR dicatat **Senin** setelah minggu buruk.
- Penalti yang jatuh <4 minggu sebelum kuartal baru tetap berjalan 28 hari penuh (melewati reset).
- Poin diperbarui tiap **Senin** (evaluasi mingguan).

### 3.3 Pemicu poin (ringkas)

| Pelanggaran | Poin |
|---|---|
| Pesanan Tidak Terselesaikan (NFR) ≥10% (7 hari) | 1 |
| NFR ≥10% dan ≥30 pesanan | 2 |
| NFR ≥60% (<30 / ≥30 pesanan) | 3 / 4 |
| Keterlambatan Pengiriman (LSR) ≥10% | 1 |
| LSR ≥10% dan ≥50 pesanan terlambat | 2 |
| Upload produk terlarang | 1/2 + dihapus |
| Produk terlarang berat | 3/6 + pembatasan/blokir |
| Imitasi, info palsu, HAKI, hak distribusi, **spam/penyalahgunaan merek**, pakai halaman produk lama untuk produk baru | 3/6 + dihapus |
| Upload ulang produk yang dihapus tanpa perubahan | 1–2 + dihapus |
| **Menaikkan harga sebelum promo** agar diskon tampak besar | 1/2 + dihapus |
| Bahasa asing selain Inggris di nama/deskripsi | 1 + dihapus |
| Promosi susu formula bayi (bentuk apa pun) | 1/2 + dihapus |
| Pelanggaran nama toko | 2 |
| Penyalahgunaan subsidi Gratis Ongkir/voucher | 1 |
| Paket kosong/berbeda (ke-1/2/3) | 6 / 9 / pembatasan |
| Alamat retur palsu | 2 |
| Pemalsuan pesanan/penilaian, crawling/scraping, toko lokal palsu | 3/6/9 atau pembatasan |
| Chat/balasan ulasan kasar, penyalahgunaan data pembeli, **meminta pembeli membatalkan**, transaksi di luar Shopee | 2 |
| Mencantumkan marketplace lain atau kontak pribadi (WA, HP, medsos) | 2 |
| Konten tidak pantas di Live | 3 |
| Produk berbahaya tidak dideklarasikan | 1/2 |

### 3.4 Banding poin
- Lewat Kesehatan Toko > Penalti Saya, untuk poin di **kuartal yang sama**.
- Keterlambatan karena kurir: banding **≤14 hari kalender** (Kesehatan Toko > Tingkat Keterlambatan Pengiriman; rute `/portal/accounthealth/lsr` [cek]).
- Banding pelanggaran produk: syarat di edu 18608; banding massal ada di halaman Pelanggaran Produk.

---

## 4. Metrik Kesehatan Toko

Peringkat keseluruhan: **Sangat Baik / Baik / Perlu Ditingkatkan / Buruk**, dari target + poin **3 bulan terakhir** (edu 6962, 15674, 14022, 17541). Setiap metrik punya kolom "Berdampak pada" (Poin Penalti / Star / Pembatasan Jumlah Produk).

| Metrik | Jendela | Target resmi | Catatan |
|---|---|---|---|
| Pesanan Tidak Terselesaikan (NFR) | 7 hari | <10% | Batal oleh penjual/sistem + retur karena kesalahan penjual |
| Keterlambatan Pengiriman (LSR) | 7 hari | <10% (ideal **<2%**) | Dihitung bila ≥2 pesanan |
| Masa Pengemasan | rata-rata 30 hari | <2 hari (SC) | Lihat `operasional.md` |
| Pelanggaran Produk Berat / Ringan | – | 0 | |
| Produk Pre-Order | – | ≤20% | |
| Persentase Chat Dibalas | 30 hari | ≥70% (SC) / ≥60% (edu) | Lihat 4.1 |
| Waktu Respon Chat | – | [cek] | Target tampil sebagai gambar |
| Tingkat Kepuasan Chat | 30 hari | ≥70% (SC) | |
| Keseluruhan Penilaian | – | ≥4,5 (SC) / ≥4,4 (edu) | |

Kamus `metric_id` (`/api/accounthealth/v1/sc/metric/configs` → `metric_config_list`, eksplorasi 10-12-2026). Skrip mengambil nama dari `name_key` API, bukan dari tabel ini:

| id | name_key | Jendela | Update | Target (`metric_list`) | Tag |
|---|---|---|---|---|---|
| 1 | LATE_SHIPMENT_RATE | 7 hari | mingguan | <10% | point |
| 3 | NON_FULFILLMENT_RATE | 7 hari | mingguan | <10% | point |
| 42 / 43 | CANCELLATION_RATE / RETURN_REFUND_RATE (anak NFR) | 7 hari | mingguan | <5% | – |
| 4 | PREPARATION_TIME | 30 hari | harian | <2 hari | – |
| 11 | RESPONSE_RATE (Chat Dibalas) | 30 hari | harian | ≥70% | ps |
| 95 | CSAT_RATE | 30 hari | harian | ≥70% | – |
| 22 | SHOP_RATING | kumulatif | harian | ≥4,5 | ps |
| 12 / 15 | PRE_ORDER_LISTING_RATE / lama PO | 1 / 30 hari | harian / mingguan | ≤20% / <6 [cek] | listing_limit |
| 52 (54/55/56) / 53 | pelanggaran produk berat (terlarang/imitasi/spam) / ringan | 7 hari | mingguan | 0 | point |

- **Metrik 43 (RETURN_REFUND_RATE) ≠ NFR**: 43 adalah anak NFR dan hanya menghitung retur/refund karena kesalahan penjual dalam jendela 7 hari; NFR (id 3) = pembatalan penjual (42) + retur kesalahan penjual (43) + batal otomatis. Jangan menyebut angka 43 sebagai "NFR", dan jangan menjumlah semua kasus retur di `operasional.js retur` sebagai 43 (pembatalan pembeli, berubah pikiran, dan retur yang dimenangkan penjual tidak dihitung) **[cek definisi persis per kasus di Kesehatan Toko]**.
- `display_value: null` = tidak ada data (mis. 0 pesanan) → dianggap lolos. `metric_tag`: `point` memicu poin, `ps` kriteria Star, `listing_limit` pembatasan produk.
- LSR/NFR mingguan: `shops/metric/available_time_range` (minggu final terakhir) → `shops/metric/overview?metric_id&dt` (`predicted_value` = perkiraan minggu depan) → `shops/metric/trends` (±12 minggu). `shops/metric/items` berisi nomor pesanan → jangan disimpan.
- Peringkat `performance_rating`: `good` = Baik (teramati); `excellent`/`need_improvement`/`poor` [cek].

### 4.1 Chat Dibalas (edu 11741, 17-03-2026)
- Dibalas **≤12 jam, termasuk akhir pekan dan libur**. Tips resmi: balas <1 jam.
- <2 percakapan → "Data Tidak Mencukupi".
- **Dihitung sebagai balasan**: Template Pesan di Asisten Chat, Asisten AI Chat. **Tidak dihitung**: Pesan Otomatis (auto-reply).
- Wajib dibalas: chat manual (termasuk balasan pembeli atas Broadcast kita), stiker, "Chat dengan Penjual" dari FAQ, penawaran. Chat dari penjual lain juga dihitung.
- Chat yang masuk saat Mode Libur aktif tidak dihitung; yang masuk sebelumnya tetap dihitung.
- Rumus pemulihan: perlu `x` chat berturut dibalas agar `(dibalas + x)/(total + x) ≥ target` → `x ≥ (target·total − dibalas)/(1 − target)`. `node kesehatan.js pulih --dibalas 7 --total 12` → 70%: 5 · 60%: 1 · 55%: 0.
- Asisten AI menjawab ±100% dalam ±2 detik; rasio rendah hampir selalu dari chat yang dialihkan ke **agen** (`chat_performance_v2`: `chat_responded_rate` agen vs `chatbot_responded_rate`, eksplorasi 10-12-2026).
- Kesehatan Toko memakai data **s.d. kemarin**; Manajemen Chat & Business Insights s.d. hari ini.

### 4.2 NFR dan LSR (edu 6868, 7094)
- NFR **dihitung**: batal penjual (mis. stok habis), batal otomatis karena tidak diatur kirim, retur karena produk salah/kurang/kosong/tidak original/beda deskripsi/rusak/tidak sampai.
- NFR **tidak dihitung**: retur berubah pikiran, alamat salah, rincian pesanan salah, pengiriman lama, Bebas Pengembalian, kurir Shopee gagal pickup.
- LSR: tidak menghitung pesanan luar negeri dan keterlambatan kurir ke pembeli.

### 4.3 Keuntungan toko sehat
Chat Broadcast, Panduan Penjualan, Sub-Akun, Dekorasi Toko, **peningkatan posisi pencarian**, undangan promosi Shopee, prioritas nominasi Star/Star+.

---

## 5. Alarm kesehatan (dipakai `health`/brief harian)

Prinsip: angka konflik → ambil yang lebih ketat. KUNING = waspada, beri tindakan pencegahan. MERAH = darurat, bekukan saran yang menambah risiko.

| Metrik | HIJAU | KUNING | MERAH |
|---|---|---|---|
| Chat Dibalas (30 hari) | ≥80% | 70–<80% | <70% |
| Penilaian Toko | ≥4,6 | 4,5–<4,6 | <4,5 |
| Poin penalti (musim berjalan), semua tipe | 0 | 1 | **≥2** (= ritme-kerja §2.1; Star/Star+: 2 = batas B, satu poin lagi Star dicabut; ≥3 = dilarang ikut promosi/kampanye, baris sendiri) |
| Keterlambatan (LSR 7 hari) | <2% | 2–<10% | ≥10% |
| Tidak Terselesaikan (NFR 7 hari) | <5% | 5–<10% | ≥10% |
| Masa Pengemasan | <1,5 hari | 1,5–<2 hari | ≥2 hari |
| Volume Star (proyeksi 30 hari) | ≥25 transaksi & ≥12 pembeli | 20–24 transaksi atau 10–11 pembeli | <20 transaksi (dan <Rp20 jt) atau <10 pembeli |
| Produk PO | <10% | 10–20% | >20% |
| Pelanggaran produk aktif | 0 | – | ≥1 |
| Stok 0 tapi Live | 0 SKU | ≥1 SKU | ada pesanan masuk untuk SKU stok 0 |

Catatan: ambang HIJAU/KUNING di atas adalah ambang kerja skill (lebih ketat dari Shopee), bukan aturan resmi. Skrip (`aturanPoin` di `kesehatan.js`, dipakai `snapshot` & `star`) memakai ambang poin yang sama: 1 = KUNING, 2 = MERAH "mode hati-hati", ≥3/≥6/≥12 = MERAH dengan sanksi masing-masing.

### 5.1 star-guard (`kesehatan.js star`, dari snapshot)
Menilai kriteria **B** (pertahanan) dan **C** (Star+) dengan margin = jarak ke target (positif = aman; target ketat `<`/`>` pada metrik bilangan bulat: margin dikurangi 1, jadi `< 2` dengan nilai 1 = margin 0):
- **Status efektif** dari API (§1.2): Star / Star menuju Star+ (progres < durasi) / Star+ (progres ≥ durasi) / Non-Star (kode 0/1 [cek]). Profil `tipe_toko` hanya dipakai bila API tidak memuat kode/progres; bertentangan dengan API → KUNING [cek]. Profil Star+ vs progres < durasi → kedua konsekuensi gagal C ditulis. Kode tak dikenal atau profil Star/Star+ dengan kode bukan 2 → pertahanan B **tetap dinilai** (kegagalan B tidak dibuang).
- **MERAH**: status API 1 (Gagal), margin < 0, atau target tidak lolos di B. Pengecualian: transaksi ATAU pendapatan — bila salah satu lolos, pasangannya tidak MERAH.
- **KUNING**: status 3 (Hati-hati), poin margin 0 (B "1 poin lagi = Star dicabut"; C "tambah 1 poin = gagal"), Chat Dibalas margin < 5 poin persen, atau kriteria C belum terpenuhi. Konsekuensi C ditulis sesuai status: Star menuju Star+ = "progres kembali ke 0, Star tetap"; Star+ = "Star+ dan Star dicabut (edu 7008) [cek]".
- Blok **Banding Star** dan tabel pertahanan **hanya untuk Star/Star+**. Non-Star: ringkasan progres "x/y kriteria Star terpenuhi" (HIJAU, tanpa alarm pencabutan).
- Hanya Chat Dibalas yang gagal & sebelum Jumat 14.00 → sarankan **user** mengajukan banding. Antara Jumat 14.00 dan keputusan Senin 14.00 (`lewat_minggu_ini`) → MERAH "batas banding minggu ini sudah lewat", jangan sarankan banding (revisi 11-12-2026).
- Poin 1 KUNING · 2 MERAH (mode hati-hati) · ≥3 bekukan saran kampanye · ≥6 peringatan Gratis Ongkir mati (hitung ulang harga tanpa GOX) · ≥12 larang rencana upload/edit. Baris poin 1/2 dicetak `snapshot` (ringkasKesehatan) dan CLI `star`; `starGuard` bawaan (dipakai next-actions/laporan bersama ringkasKesehatan) hanya mencetak baris ≥3 agar tidak dobel.
- **Tren**: dibandingkan snapshot kesehatan ≥7 hari lalu (`star` dan `snapshot --file`): penilaian turun ≥0,1 atau Chat Dibalas turun ≥5 poin persen → KUNING dengan proyeksi linear 7 hari dan perkiraan hari menyentuh batas B, berlabel **[perkiraan]** (bukan prediksi Shopee). Hanya sumber yang sama dibandingkan (kriteria Star B dengan Star B, Kesehatan Toko dengan Kesehatan Toko; §1.1 "jangan dicampur"); bila snapshot kini dan lalu memakai sumber berbeda (mis. toko baru jadi Star) → tidak dibandingkan, catatan [cek].
- Banner `is_pause` = periode jeda (tidak ada evaluasi); `listing_metrics_list[].to_do_cnt` > 0 = produk melanggar perlu dihapus (MERAH untuk Star, KUNING non-Star).
- `--sekarang <YYYY-MM-DD[THH:mm] WIB>` = acuan waktu (jadwal banding, musim).

#### Templat jawaban "status Star/kesehatan toko saya?" (±25 baris)
```
Status: <Star | Star menuju Star+ (progres 22/24 minggu) | Star+ | Non-Star>  (sumber: API kesehatan <tanggal snapshot>)
Level: <MERAH/KUNING/HIJAU> — <1 kalimat inti, mis. "aman minggu ini, tapi penilaian turun cepat">

Pertahanan Star (B, evaluasi Senin <tgl>):            [hanya Star/Star+]
- Chat Dibalas <nilai>% vs <target> (margin <m>)
- Penilaian <nilai> vs <target> (margin <m>)
- Poin <nilai> vs <target> (margin <m>)
- Transaksi <n> / pendapatan <Rp> vs <target> (cukup salah satu)
- Pembeli berbeda <n> vs <target>
Star+ (C, ambang dari API toko ini):                  [hanya Star/Star+]
- <kriteria belum/tipis + target_value API>; bila gagal: <progres ke 0, Star tetap | Star+ & Star dicabut>
Progres menuju Star: <x/y kriteria>                    [hanya Non-Star]
Tren 7 hari: penilaian <lalu → kini>, chat <lalu → kini>; [perkiraan] <proyeksi>
Poin musim ini <n> (reset <tgl>); <jarak ke sanksi berikut>

Yang perlu dilakukan (urut MERAH dulu, maks 3):
1. <aksi + menu SC + tenggat>
2. ...
Banding: <batas Jumat 14.00 bila hanya chat gagal | tidak perlu>
Catatan [cek]: <angka yang bertentangan / belum terverifikasi>
```

### 5.2 Ringkasan snapshot (`kesehatan.js snapshot`)
- Metrik `compare_result=false`: MERAH bila tag `point`; tag `ps`/lainnya KUNING, karena target `metric_list` = set A (alarm dini). Star baru terancam bila gagal target B, yang dinilai oleh `star` (revisi 11-12-2026).
- LSR/NFR minggu final ≥ batas → MERAH (poin dicatat Senin); `predicted_value` ≥ batas → KUNING.
- Sanksi aktif / poin baru minggu ini → MERAH; kasus penalti dengan `appeal_remaining_days` > 0 → KUNING (masih bisa dibanding di Penalti Saya).

### 5.3 chat-watch & rating-watch
| Alarm | Level | Sumber |
|---|---|---|
| `total_due_soon_conv_count` / `total_over_due_conv_count` > 0 (opsi `--antrean`) | MERAH | capture `webchat/.../mini/conversation/attr` |
| Chat belum dibalas berumur 6–12 jam (dari `sent_timestamp` non-responded, tanpa isi) | MERAH; < 6 jam KUNING | `mydata/v1/chat/dashboard/details/non-responded` |
| Chat Dibalas < 55% (B) MERAH · < 70% (A) KUNING + jumlah chat pemulihan | | `chat_performance_v2` |
| Balasan agen < 70% → aktifkan Asisten AI + FAQ/Template (dihitung balasan) | KUNING | edu 11741 |
| Waktu balas agen rata-rata > 12 jam | KUNING | |
| AI nonaktif (`accounthealth/v1/sc/chatbot/get_status` ≠ 1 [cek]) / FAQ pending > 0 | KUNING | `chatbot/console/v1/kb/questions/overview` |
| Penilaian < target B (4,30) MERAH · < B + 0,1 KUNING | | `get_shop_info.rating_star`, target dari snapshot Star |
| Ulasan buruk (1–3★) belum dibalas → tugas balas hari ini, per product_id | KUNING | `get_rating_dashboard.unreplied_bad_ratings` + daftar 1–3★ |
| Tingkat ulasan turun > 30% vs 30 hari lalu / ulasan baik < 90% | KUNING | `get_rating_dashboard.metric` |

Privasi: chat hanya angka + waktu kirim (tanpa pengirim/isi); ulasan hanya `product_id` (dipetakan ke nama produk dari `profil.json`), bintang, tanggal, status balas. `rating --file` tanpa `--shop`/`--kesehatan` memakai batas default 4,3 **[cek]** (galat baca dicatat di `catatan_target`, tidak di label).

**Pedoman balas ulasan buruk** (draf disusun skill, dikirim user):
- Sopan, singkat, akui masalah, tanpa menyalahkan pembeli, tanpa data pembeli (nama, nomor pesanan, alamat).
- Arahkan **hanya ke fitur resmi Shopee**: ajukan **Pengembalian Barang/Dana** di aplikasi (bila masih dalam masa pengajuan) atau hubungi toko lewat **chat Shopee**.
- **Jangan** menawarkan tukar barang/kirim ulang di luar alur resmi, transfer/refund manual, atau kontak di luar platform (WhatsApp, nomor HP, media sosial, tautan luar): melanggar kebijakan Shopee dan menghapus perlindungan pembeli maupun penjual.
- Sebut perbaikan konkret bila ada (mis. "panduan ukuran sudah kami perbarui dalam cm").

### 5.4 Respons per level
- **Poin ≥2 / KUNING poin:** mode hati-hati. Jangan sarankan volume di atas kapasitas kirim harian. Setiap saran "ikut sesi kampanye" wajib disertai cek kapasitas dan stok. Tolak rencana yang berisiko pembatalan penjual.
- **Poin ≥3:** bekukan semua saran kampanye Shopee (toko dilarang ikut promosi, produk diturunkan). Tampilkan sisa hari sanksi 28 hari dan tanggal reset kuartal.
- **Poin ≥12:** larang rencana upload/edit produk.
- **Chat MERAH:** tampilkan rumus pemulihan (4.1), deadline banding Jumat 14.00, sarankan Asisten AI Chat + Template Pesan (keduanya dihitung) dan jadwal cek chat ≥3×/hari.
- **Menjelang kampanye:** larang Mode Libur, cek jadwal pickup khusus, cek stok vs alokasi sesi.
- Deadline jadwal Star (Jumat 14.00, Minggu 23.59, Senin 22.00, Selasa 12.00) masuk daftar deadline ≤72 jam.

---

## 6. Endpoint baca (detail di `api-endpoints.md`; semua GET, eksplorasi 10-12-2026)
- Kesehatan: `accounthealth/v1/sc/` `shops/overview`, `metric/configs`, `shops/metric_list`, `shops/metric/available_time_range|overview|trends`, `shops/penalty/point_overview|points|punishments`, `penalty/tiers|punishments|seasons`, `shops/violations`, `chatbot/get_status`.
- Star: `/api/sellergrowth/v2/ps/landing_page/` (kriteria B, `last_update_time`, `next_suggest_time`, `is_pause`), `v1/ps/ps_plus/checking_page/time_list/` + `metric_list/?start_time=DD/MM/YYYY&end_time=DD/MM/YYYY` (C), `v1/ps/listing/metrics/list/`. Banding: `/api/appeal_center/v1/sc/appeal_ticket/list?appeal_module_id=101` (pengecualian sempit guard; 101 Star, 102 produk, 103 pesanan).
- Chat: `/webchat/api/workbenchapi/v1.2/sc/chat_performance_v2?shop_id=`, `/api/mydata/v2/chat/dashboard/funnel|trends/?period=past30days&start_time=0&end_time=0`, `/api/chatbot/console/v1/chatbot_performance`, `kb/questions/overview`, `kb/enrich_tasks_overview`. `chatbot/console/v1/toggles` ditolak guard (kata "toggle") → tidak dibaca.
- Penilaian: `/api/v3/settings/get_rating_dashboard/`, `search_shop_rating_comments_new/?rating_star=1,2,3&page_size=50…` (pakai `counts` + product_id/bintang/tanggal saja), `/api/v3/general/get_shop_info` (`rating_star`).
- **Tulis, dilarang**: `ps/appeal/create`, `ps/landing_page/optin`, `ps/listing/delete`, berhenti Star, `appeal_ticket/action`, `chatbot/update_status`, ekspor (unduhan, perlu izin user).

Catatan lama:
- `GET /api/accounthealth/v1/sc/shops/overview` → `performance_rating`, `failed_metric_count`, `penalty_point`, `appeal_count`.
- `GET /api/accounthealth/v1/sc/shops/metric_list` → metrik + target. `metric_id` teramati: 4 masa pengemasan, 11 chat dibalas, 12 pre-order, 22 penilaian. [cek per versi]
- `GET /api/accounthealth/v1/sc/shops/penalty/point_overview`, `/sc/penalty/tiers`, `/sc/penalty/seasons`, `/sc/shops/violations` (daftar **jenis** pelanggaran, bukan riwayat per pesanan), `/sc/shops/penalty/punishments`.
- `GET /api/sellergrowth/v1/shop_performance/index/` → status Star (`shop_performance_ps_status`, `not_meet_metric_count`, `is_blacklist`).
- `GET /api/mydata/v2/chat/dashboard/trends/?period=past30days&start_time=0&end_time=0` → chat masuk/dibalas/tidak dibalas harian.

## 7. Checklist kesehatan mingguan (Senin, setelah evaluasi ±13.00 WIB)
- [ ] `kesehatan.js snapshot` lalu `kesehatan.js star`; harian: `kesehatan.js chat` + `rating`.
- [ ] Identitas toko dicek (shop_id) sebelum membaca apa pun.
- [ ] Poin penalti musim ini, tambahan minggu ini, tanggal reset kuartal.
- [ ] Status Star/Star+ dan jumlah metrik gagal.
- [ ] Chat dibalas 30 hari + daftar chat belum dibalas (`/api/mydata/v1/chat/dashboard/details/non-responded/`).
- [ ] Penilaian toko + ulasan buruk belum dibalas.
- [ ] LSR, NFR, masa pengemasan.
- [ ] Pelanggaran produk (Diblokir/Diturunkan/Dihapus) = 0.
- [ ] Proyeksi volume Star 30 hari (transaksi, pembeli berbeda).
- [ ] Produk terlarang Star / klaim "ORI/100% asli" / barang bekas tanpa keterangan.
- [ ] Apakah sedang periode jeda Star (banner kuning)?

---

## 8. Skrip `scripts/kesehatan.js` (baca-saja)

| Perintah | Isi | Simpan |
|---|---|---|
| `snapshot --port <p> --shop <id>` | ±20 request: metrik bernama, LSR/NFR mingguan + prediksi, poin + kasus, tier & sanksi, musim, Star B & C, produk melanggar Star, tiket banding Star | `shopee-data/<id>/kesehatan/<tgl>.json` |
| `star --shop <id> [--profil <file>] [--sekarang <waktu>]` | star-guard §5.1 dari snapshot terbaru (offline): status efektif API, tren vs snapshot ≥7 hari | – |
| `chat --port <p> --shop <id> [--antrean]` | §5.3, tanpa isi chat | `.../chat/<tgl>.json` |
| `rating --port <p> --shop <id>` | §5.3 penilaian | `.../rating/<tgl>.json` |
| `pulih --dibalas <n> --total <n> [--shop <id>]` | rumus §4.1; `--shop` (dan `chat`) menambah target Chat Dibalas B & C dari snapshot kesehatan terbaru ke daftar pemulihan | – |

Exit 2 = ada MERAH. Uji live 11-12-2026 (toko uji Star): snapshot 20 request tanpa error; `shops/penalty/points` butuh tanggal musim (diperbaiki). `chat_performance_v2` terbaca via `api()` tanpa konteks halaman dan tanpa wrapper `{code,data}`; `total_responded_rate` berupa pecahan 0–1 (uji live 11-12-2026). Subperintah `rating` belum diuji live [cek].
