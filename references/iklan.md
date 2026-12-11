# Iklan Shopee (PAS): jenis, biaya, ROAS, fase belajar, top up

as_of: 2026-12-11 · Sumber: eksplorasi Seller Centre baca-saja 10-12-2026 (`/api/pas/v1/config/get` dan endpoint lain yang disebut per baris), edu Seller Centre (`seller.shopee.co.id/edu/article/<id>`), FAQ Iklanku (`iklan.shopee.co.id/learn/faq/<a>/<b>`), S&K iklan help 71187.
Tanda **[cek]** = belum pasti / perlu dicocokkan dengan UI. Angka config bisa berbeda per toko dan berubah: skrip membaca `config/get` dari snapshot toko sendiri, angka di sini hanya bawaan.
Pelengkap: `iklan-affiliate-konten.md` (ringkasan iklan + affiliate + live/video), `biaya.md` (tarif admin/GOX), `api-endpoints.md` §2.9.

Prinsip: iklan adalah tuas **terakhir** (lihat `strategi.md`). Skill **tidak pernah** top up, mengubah kampanye, atau menyalakan fitur iklan. Semua perubahan dilakukan user di UI setelah setuju. Angka modal/saldo adalah simulasi, bukan nasihat keuangan.

---

## 0. Skrip `scripts/iklan.js`

| Subperintah | Butuh browser? | Fungsi | Exit 2 bila |
|---|---|---|---|
| `snapshot --port <p> --shop <id>` | ya (baca-saja) | Kolektor harian → `shopee-data/<shop>/iklan/<YYYY-MM-DD>.json`: config, saldo, biaya hari ini, semua kampanye (7 hari + 7 hari sebelumnya), rekomendasi ROAS toko & per produk, progres program Hemat GOX + riwayat 30 hari, status surge, misi, transaksi saldo 30 hari, Proteksi ROAS, setelan Isi Saldo Otomatis | – |
| `preflight --shop <id>` | tidak (pakai snapshot hari ini) | **Wajib sebelum menyarankan top up.** Daftar persetujuan per kampanye: ROAS bawah, **ROAS aktual 7 hari**, **serapan modal %** (biaya 7 hari ÷ modal harian × 7; > 100% = peringatan [cek]: modal baru diubah, Surge/Modal Dinamis, atau laporan bukan 7 hari), BEP efektif periode kampanye, ambang berhenti; bonus saldo + kedaluwarsa WIB | BLOKIR |
| `bep --harga --hpp [...] [--mulai] [--sampai]` | tidak | Margin sebelum iklan, ROAS BEP, BEP efektif, ACOS maks, target saran; periode bawaan hari ini s.d. +30 hari | TIDAK LAYAK |
| `bep --shop <id>` (atau `--profil <file>`) | tidak | BEP semua produk dari `hpp` di profil (+ `--hpp <file>`); tanpa hpp sama sekali → exit 1 dengan cara mengisi | ada TIDAK LAYAK/error |
| `ubah --shop --kampanye <id> --roas/--modal [--roas-user]` | tidak | Pengaman perubahan (fase belajar, sekali sehari, ±20%, 1,25× rekomendasi, modal minimum). `--modal <target>`: **tangga ≤20% per langkah, langkah berjarak 3 hari** (langkah Rp500; mulai besok bila `--terakhir-ubah` = hari ini), untung/hari di ROAS aktual 7 hari / ROAS dari user [cek] / BEP (biaya + PPN 11%; untung di modal target saat naik = [perkiraan] optimistis), ambang berhenti | TOLAK |
| `modal --jenis <jenis>` | tidak | Modal minimum & saldo yang perlu disiapkan (× hari fase belajar jenisnya × PPN; `--hari` hanya simulasi) | – |
| `hemat-gox` | tidak | Program Hemat Biaya Layanan GOX (target 4%) | – |
| `mingguan --shop <id>` | tidak | Laporan per kampanye + tren vs minggu lalu, tanda "ROAS < BEP 2 minggu → saran jeda" | ada saran jeda |

- HPP dibaca dari `shopee-data/<shop>/profil.json` (`produk[].hpp`, Rp modal per pcs termasuk kemasan; `analisa-toko.js` membuat field ini `null` dan tidak pernah menimpa isian user). Nilai boleh angka atau teks Rp (`"13.000"`, `"Rp13.000"`); teks lain/negatif → `error: hpp tidak valid` dan produk itu dianggap BEP tidak diketahui (preflight BLOKIR; satu variasi salah ketik tidak ditutupi variasi lain); `hpp: 0` dihitung tapi `sumber` diberi `[cek]`. Satu baris per variasi; baris `{"item_id": <id>, "hpp": <Rp>}` tanpa `model_id` = HPP semua variasi produk itu (diwariskan saat profil dibangun ulang). Beberapa variasi → dipakai **BEP efektif tertinggi** (konservatif), variasi tanpa hpp disebut di `sumber`. Profil Mall (`program.mall: true`) otomatis memakai admin Mall + biaya pembayaran 1,8%. Bila tidak ada satu pun HPP, `preflight`/`mingguan`/`bep --shop` mencetak cara mengisinya (bukan diam). `target` (bersih yang diinginkan) **tidak** dipakai sebagai HPP: harga dari rumus target membuat margin ≈ 0 sehingga "BEP" melonjak tak wajar; tanpa `hpp`/`bep` produk dianggap **BEP tidak diketahui (isi hpp)** dan preflight memblokir (perbaikan 11-12-2026). Tambahan/override: `--hpp <file.json>` berbentuk `{"<item_id>": {"hpp": 13000}}`, `{"<item_id>": 12.5}` (BEP langsung), `{"toko": 8}` (BEP untuk Iklan Produk Otomatis), atau `{"program": {...}, "produk": [...]}` seperti profil.
- **BEP lintas perubahan tarif**: bila periode (bep: `--mulai`..`--sampai`; preflight/ubah: hari ini s.d. akhir kampanye, tak terbatas = semua perubahan mendatang) melewati tanggal di `data/tarif.json` (`gox.berlaku_mulai`, `gox.berlaku_mulai_mall` mis. **01-01-2027 untuk Mall**, `program.*.berlaku_mulai`), BEP dihitung di tiap tanggal dan yang dipakai untuk status, BLOKIR, dan aturan berhenti adalah **BEP efektif tertinggi**; preflight mencetak "BEP efektif berubah dalam periode: … → …".
- `modal --jenis` dan `ubah --tipe` menerima alias garis bawah (`gmv_max` = `gmv-max`). `hemat-gox --shop` tanpa data `fss_program` di snapshot = pesan biasa (exit 0, bukan error) dengan status program dari `profil.program`.
- Iklan Produk Otomatis (semua produk) memakai BEP `toko` bila diisi; kalau tidak, **BEP efektif tertinggi** di antara produk (konservatif).
- Jalankan `snapshot` tiap hari: server hanya menyimpan laporan ≤ 3 bulan dan Riwayat Pengaturan ≤ 32 hari (eksplorasi 10-12-2026). Riwayat perubahan untuk `ubah` diturunkan dari deretan snapshot.
- `smart_booster/get` ditolak guard baca-saja (pola `boost`), jadi status **Mode Modal Dinamis** tidak terbaca → preflight menampilkan "cek di UI". Status Campaign Surge dibaca dari `campaign_day/get_surge_setting` + `meta/get_ads_data.campaign_day`.

---

## 1. Jenis iklan & modal minimum

| Jenis | Model / cara kerja | Modal minimum | Sumber |
|---|---|---|---|
| Iklan Produk **GMV Max Auto** | Sistem atur target ROAS sendiri; ada rentang estimasi ROAS (`estimation.roi`) | **Rp100.000/hari** (`gms.budget.daily.min`) | config/get, 10-12-2026 |
| Iklan Produk **GMV Max ROAS** | Seller pasang target ROAS (1 desimal) | Rp100.000/hari | config/get |
| **Iklan Produk Otomatis** (Shop GMV Max, satu kampanye untuk semua produk) | Bisa kecualikan maks 30 produk; terkait Isi Saldo dari Penghasilan | Rp100.000/hari | config/get |
| Iklan Produk manual lama: pencarian / targeting / semua | CPC + kata kunci | Rp50.000 / Rp50.000 / Rp100.000 | config/get; manual kata kunci **sudah dimigrasi/ditutup** (`ads_toggle.enable_manual_mode_migration_v2`) |
| Iklan Toko / Toko+ | CPC; baris teratas pencarian | Rp100.000/hari, total min Rp150.000 | config/get `shop_ads`; maks 200 kata kunci, tagline ≤50 karakter, auto-whitelist rating ≥4,0 |
| Iklan Live | Hanya saat live; modal kelipatan Rp5.000 | View Max Rp25.000 · GMV Max Auto Rp40.000 · GMV Max ROAS Rp60.000 (target ROAS lama Rp60.000 + slot min 2 jam) | config/get `live_stream_ads` |
| Iklan Video | Maks 30 hari | Rp25.000/hari | config/get `video_ads` (belum aktif untuk semua toko [cek]) |
| Search Brand (Mall terpilih) | 1–180 hari, kreatif disetujui ±4 hari | Rp150.000/hari (premium/video Rp195.000) | config/get `search_brand_ads` |
| Brand Max (Mall terpilih) | Mulai ≥4 hari dari sekarang, 1–60 hari | Rp5 jt **total** | config/get `brand_consideration_ads` |
| Display | **Sunset 07-04-2026** | – | `meta/get_ads_data.ads_toggle` |

- Modal harian `0` di API = **Tak Terbatas**; `end_time 0` = tanpa tanggal akhir. Batas langkah input modal Rp500 (`ads_account.budget_input_step`).
- 1 iklan GMV Max per produk; mengaktifkan GMV Max menjeda iklan lain di produk yang sama (edu 17268, 21-08-2026).
- Tidak boleh diiklankan: produk hadiah/not for sale, susu formula, kesehatan seksual, obat resep (edu 17268).
- Eligibility per jenis untuk toko: `homepage/get_creation_prompt_card`, `product/get_setup_status` (`not_whitelisted` = belum dibuka untuk toko).

## 2. Satuan API PAS (wajib di skrip)

| Nilai | Skala | Contoh |
|---|---|---|
| Uang (modal, saldo, biaya, bid, laporan `cost`/`broad_gmv`) | Rp × 100.000 | `10000000000` → Rp100.000 |
| ROAS (`roi_two_target`, rekomendasi, batas keras) | × 100.000 | `670000` → 6,7 |
| Rekomendasi ROAS | `exact/lower_bound/upper_bound` berbentuk `{value, percentile}` | `{value: 600000, percentile: 50}` → 6 |
| Persen program (take rate `fss_program`) | × 1.000 | `4000` → 4% |
| Pengali (`*_inflated`) | × 100.000 | `125000` → 1,25× |
| Biaya hari ini (`ads_expense_today`) | berisi `total` + komponen + sub-bidding sekaligus | pakai `total` saja (jangan dijumlah) |
| Pajak (`current_tax_rate`) | × 100.000 | `1100000` → 11% |
| Waktu | epoch detik; hari mulai 17:00 UTC = 00:00 WIB | – |

Sumber: eksplorasi 10-12-2026. Satuan `cost`/`broad_gmv` di `report` diasumsikan sama dengan uang PAS lain (toko uji tanpa trafik, belum terverifikasi dengan angka bukan nol) **[cek]**. Skrip menghitung CTR/CPC/ROAS/ACOS/CR sendiri dari hitungan mentah, tidak memakai `broad_roi`/`ctr` server.

## 3. Saldo, PPN, top up

- Saldo iklan **prabayar + PPN 11%** (beli Rp100rb bayar Rp111rb), **tidak bisa refund**. Paket Rp25rb, 50rb, 100rb, 200rb, 500rb, 1 jt, 5 jt, 10 jt, 50 jt; custom Rp25.000–Rp50.000.000 (`topup/get_setting`, 10-12-2026; PPN berlaku 01-01-2025).
- Ambang saldo rendah Rp25.000 (`low_balance_threshold`).
- Urutan potong: paling dekat kedaluwarsa → paling awal → Bonus Saldo Umum → Bonus Saldo 1:1 → saldo berbayar. **Bonus 1:1 hanya terpakai bila saldo berbayar cukup** (FAQ Iklanku, lihat `iklan-affiliate-konten.md` §1.2).
- Bonus saldo dari misi cepat kedaluwarsa (7–11 hari, `transaction_history` tipe `ads_credit_expiry`, eksplorasi 10-12-2026).
- **Isi Saldo Otomatis (ambang)**: nominal Rp25.000–Rp100 jt, ambang Rp12.000–Rp250.000, batas harian Rp25.000–Rp100 jt (config `auto_topup`). Status dibaca `topup/get_auto_topup_setting` (`not_configured` = mati).
- **Isi Saldo Otomatis dari Penghasilan** (auto-escrow): potong % dari tiap pesanan selesai, min 1%, **tidak kembali saat retur** (FAQ 570/2191). Field `additional_fee` min 1000, rekomendasi 3000, step 1000 → kemungkinan 1000 = 1% **[cek]**. Status `topup/auto_escrow/get_setting` (`disabled` = mati).
- Saldo yang perlu disiapkan (skrip `modal`): `modal harian × hari fase belajar`, dibayar ×1,11. Hari fase belajar per jenis: GMV Max/Live/lainnya **7**, Iklan Produk Otomatis **14** (config `product_ads.auto.learning_duration`). **Jangan sarankan top up di bawah modal min × hari fase belajar × 1,11** (mis. GMV Max: Rp100.000 × 7 × 1,11 = Rp777.000; Otomatis: Rp100.000 × 14 × 1,11 = Rp1.554.000), karena kampanye akan berhenti di tengah fase belajar. `--hari` hanya simulasi dan tidak menurunkan batas ini.

## 4. Bid (CPC) — hanya mode yang masih memakai bid

| Penempatan | Min | Maks | Step |
|---|---|---|---|
| Pencarian produk (exact/broad) | Rp200 | Rp12.000 | Rp10 |
| Pencarian toko | Rp300 | Rp10.000 | Rp1 |
| Targeting / rekomendasi | Rp150 | Rp5.000 | Rp10 |

Sumber: config/get `bid_price`, 10-12-2026. Default CPC Iklan Toko ±Rp357. GMV Max tidak memakai bid manual (kolom kata kunci tampil "Otomatis").

## 5. ROAS, BEP, target

Rumus resmi (edu 17525, 14-07-2026): **ROAS = penjualan iklan ÷ biaya iklan**; **ACOS = biaya ÷ penjualan** (= 1/ROAS); CTR = klik ÷ dilihat. Turunan: CPC = biaya ÷ klik; CR = pesanan ÷ klik.

```
margin_sebelum_iklan = (bersih/pcs − HPP) ÷ harga          bersih/pcs dari fees.js (admin, GOX, Promo XTRA, proses Rp1.250/pesanan)
ROAS_BEP             = 1 ÷ margin_sebelum_iklan
ROAS_BEP_efektif     = 1,11 ÷ margin_sebelum_iklan          biaya iklan dibayar dari saldo ber-PPN 11%
ACOS_maks            = margin_sebelum_iklan ÷ 1,11
target_saran         = maks(BEP_efektif, rekomendasi p50), dibulatkan ke atas 1 desimal
```
Keputusan skrip `bep` (eksplorasi 10-12-2026 + aturan skill):
- **TIDAK LAYAK** bila margin ≤ 0, BEP efektif > batas keras target ROAS (per produk **30**, toko/GMV Max **50**), atau > **2×** rekomendasi p50 (iklan hampir tidak tayang).
- **LAYAK TERBATAS** bila target > **1,25×** rekomendasi (peringatan Shopee: tayangan sedikit).
- Contoh sintetis: harga Rp20.000, HPP Rp13.000, admin 9% + GOX F 9,5% + Promo XTRA 4,5% → bersih Rp14.150, margin 5,75%, BEP 17,4, efektif 19,3 → tidak layak bila rekomendasi ±6–7. Harga Rp100.000, HPP Rp45.000, admin 10% → efektif 2,54 → target = rekomendasi.

Rekomendasi & batas (`setup_helper/get_recommended_roi_two_target`, config `roi_two`/`target_roi`, 10-12-2026):
- Rekomendasi = persentil pesaing: `lower_bound` **p80** (lebih banyak tayang), `exact` **p50**, `upper_bound` **p20** (lebih hemat). Tersedia untuk toko (`product_gms`), per produk (`product_manual` + item_id + campaign_id), dan Live.
- Batas keras: 1,0–50 (GMV Max/toko), 1,0–30 per produk, PPS 3–50. Presisi 1 desimal.
- Peringatan bila target > **1,25×** rekomendasi (`upper_bound_warning_multiplier_inflated 125000`), peringatan keras > **2×** (`upper_bound_softcap_warning_multiplier_inflated 200000`).
- Fallback rekomendasi bila data kurang: Iklan Otomatis 8,7 · manual semua 8,1 · pencarian 8,7 · targeting 7,4 · Toko otomatis 4,6 · Live 5,0 · GMV Max umum 8,0.
- GMV Max Auto: "ROAS bawah" = batas bawah estimasi (`estimation.roi.lower_bound`); GMV Max ROAS: target yang dipasang. Preflight membandingkan angka ini dengan BEP efektif.
- Atribusi GMV Max: klik 7 hari + tayang 1 hari (sumber sekunder) **[cek]**.

### 5.1 ROAS marjinal vs ROAS rata-rata
- **ROAS rata-rata** = penjualan iklan ÷ biaya iklan seluruh periode. **ROAS marjinal** = Δpenjualan ÷ Δbiaya akibat satu perubahan (mis. modal naik Rp100.000 → Rp120.000: bandingkan 7 hari sesudah vs 7 hari sebelum). Rupiah tambahan biasanya membeli trafik yang lebih mahal, jadi ROAS marjinal < ROAS rata-rata: rata-rata 6 bisa menyembunyikan tambahan yang hanya ROAS 2.
- Nilai keduanya **per 7 hari** (bukan harian; atribusi & fase belajar membuat angka harian berisik) terhadap **BEP efektif** (§5, tertinggi dalam periode bila tarif berubah). Kenaikan modal layak dipertahankan hanya bila ROAS marjinal ≥ BEP efektif; ROAS rata-rata ≥ BEP saja tidak cukup.
- Bila angka ROAS/penjualan dari user berbeda dengan snapshot: **tanyakan sumbernya** (halaman Iklan Shopee vs Business Insights vs perhitungan sendiri), **periode** (hari ini, 7 hari, 30 hari), dan **atribusi** (luas `broad_*` vs langsung `direct_*`, klik 7 hari vs tayang). Sampai jelas, pakai angka snapshot untuk keputusan dan tandai angka user **[cek]**; `ubah --roas-user` menampilkan keduanya berdampingan.

### 5.2 Pola jawaban "apakah budget/modal Rp X layak?"
1. **Ya / tidak / bertahap** dalam kalimat pertama.
2. **BEP efektif** produk/kampanye (sebut bila naik karena perubahan tarif dalam periode) → **untung/hari** di modal target pada ROAS aktual 7 hari (dan ROAS user bila berbeda, bertanda [cek]): `untung = modal × 1,11 × (ROAS ÷ BEP efektif − 1)`.
3. **Langkah bertahap**: tangga `ubah --modal <target>` (≤20% per langkah, **tanggal langkah berjarak ≥3 hari**; beri 7 hari bila menilai dengan ROAS marjinal 7 hari). Jangan menaikkan modal beberapa hari berturut-turut tanpa menilai langkah sebelumnya. Bila setelan sudah diubah hari ini, langkah pertama besok (maks 1x/hari). Untung/hari di modal target memakai ROAS sekarang = **[perkiraan] optimistis** (ROAS marjinal biasanya lebih rendah, §5.1).
4. **Checklist sebelum mulai**: fase belajar selesai · tanggal akhir & modal harian terpasang (bukan Tak Terbatas) · `preflight` tidak BLOKIR · stok cukup untuk tambahan pesanan · ambang berhenti dicatat (ROAS 3 hari < BEP → kembali ke langkah sebelumnya; ROAS 7 hari < BEP → jeda).
5. Temuan MERAH lain (stok, poin, saldo bonus, kampanye lain rugi) **cukup 1 baris** di akhir, tidak mengalihkan jawaban.

## 6. Fase belajar & aturan mengubah

| Hal | Nilai | Sumber | Status |
|---|---|---|---|
| Fase belajar GMV Max (ROAS/Auto) | **7 hari** (`roi_two.cold_start_duration`) | config/get 10-12-2026 | resmi |
| Fase belajar Iklan Live | 7 hari (`cold_start_duration_v2.live_stream`) | config/get | resmi |
| Fase belajar Iklan Produk Otomatis | **14 hari** (`product_ads.auto.learning_duration`) | config/get | resmi |
| Fase belajar target ROAS lama | 14 hari (`target_roi.cold_start_duration`) | config/get | resmi |
| Ubah target ROAS | maks **±20%**, **1×/hari** (`cps.change_target_roi_ratio_pct 20`, `change_target_roi_daily_limit 1`) | config/get | resmi untuk mode CPS; skill memakai untuk semua tipe = **default konservatif** |
| Turunkan modal | maks **20%**, 1×/hari (`change_budget_lower_ratio_pct -20`, `decrease_budget_daily_limit 1`) | config/get | sama seperti di atas |
| Naikkan modal | ≤ 20%/hari | panduan edu 17268 | **default konservatif** |
| Kampanye baru diblok diubah | 7 hari (`campaign_block_period_days 7`) | config/get | resmi untuk CPS |
| Tidak ubah apa pun 7 hari pertama, lalu maks 1 perubahan/hari ≤20% | – | edu 17268 (21-08-2026) | panduan |

Skrip `ubah` menolak usulan bila: masih fase belajar (umur kampanye < hari di atas), sudah ada perubahan hari ini (dari snapshot atau `--terakhir-ubah`), |Δ| > 20% (menampilkan rentang langkah aman), target di luar batas keras, target > 1,25× rekomendasi, atau modal < minimum. Label aturan tercetak: "aturan resmi config roi_two.cps" hanya untuk kampanye `cps: true`; selain itu "default konservatif".
Arah perubahan: ROAS aktual turun → naikkan target ROAS / turunkan modal; trafik turun → turunkan target / naikkan modal; setelan benar tapi tetap buruk → periksa foto, harga, ulasan, permintaan (edu 17268).
Grafik `report/get_time_graph` memuat `roi_target_setting.is_cold_start` = penanda fase belajar.

## 7. Proteksi ROAS

- Untuk GMV Max ROAS / Iklan Produk Otomatis; Iklan Produk Otomatis **butuh Isi Saldo dari Penghasilan aktif** (`rebate_invalid_reason: auto_escrow_off`, eksplorasi 10-12-2026).
- Periode mingguan Senin–Minggu. Kompensasi = **biaya − penjualan iklan ÷ (target ROAS × 0,8)** (×0,7 bila Akselerasi Performa / Optimasi Periode Promo aktif) (FAQ 559/2063).
- Dibayar sebagai **Saldo 1:1** (kedaluwarsa 180 hari), bukan uang; ambang ≥25 konversi/minggu dari sumber sekunder **[cek]**.
- Artinya kerugian tertahan di sekitar ROAS 0,8 × target, tetapi pengembalian hanya bisa dipakai untuk iklan lagi. Jangan jadikan alasan memasang target di bawah BEP.
- Baca: `rebate/get_overview`, `rebate/campaign_get`, `rebate/list_campaign_history`.

## 8. Fitur yang menambah belanja otomatis

| Fitur | Efek (config/get & UI, 10-12-2026) | Sikap skill |
|---|---|---|
| **Campaign Surge** (Smart Booster) | Default **ON** saat campaign day (bisa dimatikan): target ROAS diturunkan (Auto 10%, ROAS 0–30%), modal iklan produk **+20% s.d. 5×/hari**, bid manual dioptimasi | Bila ROAS < BEP: sarankan user mematikan sebelum campaign day |
| Mode Modal Dinamis / Auto Budget Increase | +Rp10.000–Rp300.000 per kenaikan (default Rp20.000), 1–5×/hari (default 3), untuk produk/live/toko, maks 10 produk dikecualikan | Default mati sampai ROAS ≥ BEP; status tidak terbaca skrip → user cek |
| Akselerasi Performa (Rapid Boost) | Trafik tambahan fase belajar; Proteksi ROAS turun ke ×0,7 | Hindari bila margin tipis |
| Isi Saldo Otomatis (ambang / dari Penghasilan) | Top up berulang tanpa klik | Preflight memberi peringatan bila aktif |

Klaim uplift Shopee (bukan jaminan): Smart Booster GMV +20%, Isi Saldo Otomatis +10% penjualan, Campaign Surge +15%.

## 9. Program Hemat Biaya Layanan GOX (fee waiver)

- Syarat: peserta Gratis Ongkir XTRA; **Persentase Biaya Iklan Bersih = biaya iklan bersih ÷ total penjualan 30 hari ≥ 4%** (naik dari 3% pada 01-12-2026 non-Mall; Mall 01-01-2027). Kategori perangkat/perhiasan/logam mulia (>50% penjualan): 0,5% (edu 27370, 11-09-2026; `fss_program/list_history` terverifikasi 3% → 4% pada 01-12-2026).
- Biaya iklan bersih = biaya iklan − bonus saldo − kompensasi Proteksi ROAS. Dievaluasi harian; mulai 02-05-2026, tanpa tanggal akhir (`fss_program/get`).
- Manfaat: tarif GOX turun (ukuran biasa: grup A/B 0,5 poin; C–F 1,5 poin; G/H 2 poin) — tabel lengkap di `biaya.md` / `data/tarif.json` (`gox.*_pengguna_iklan`).
- Skrip `hemat-gox`: kekurangan belanja = 4% × penjualan − biaya bersih; hemat GOX ≈ penjualan × selisih tarif (tanpa cap per produk, jadi perkiraan atas); biaya netto = kekurangan × 1,11 − hemat GOX.
- **Layak dikejar hanya bila ROAS iklan ≥ BEP efektif**: belanja tambahan menutup dirinya, hemat GOX jadi bonus. Bila ROAS < BEP, hemat 1,5 poin tidak menutup 4% belanja yang rugi.

## 10. Risiko top up & preflight (WAJIB)

**Mengisi saldo seketika menjalankan semua kampanye berstatus `ongoing`**, termasuk yang dijeda sistem karena saldo Rp0 (UI: "Semua iklan telah dijeda"). Kampanye GMV Max Auto dengan modal Tak Terbatas dan periode tanpa akhir bisa langsung menghabiskan saldo. Diagnosis kampanye Shopee bisa tetap "Baik" dan tidak mendeteksi risiko ini (eksplorasi 10-12-2026).

`iklan.js preflight` (memakai snapshot **hari ini**; snapshot lama = BLOKIR):
1. **BLOKIR** saran top up bila ada kampanye `ongoing`/`scheduled` dengan: modal Tak Terbatas, periode tanpa tanggal akhir, ROAS bawah < BEP efektif (BEP tertinggi dalam periode kampanye, termasuk sesudah perubahan tarif), atau BEP tidak diketahui (isi HPP dulu). ROAS aktual 7 hari < BEP efektif pada kampanye yang targetnya di atas BEP = peringatan "rugi berjalan".
2. Mencetak **daftar persetujuan per kampanye** (`[ ]`): mode, modal, periode, ROAS bawah, BEP efektif, status, saran (pasang modal harian ≥ minimum, pasang tanggal akhir, ubah ke GMV Max ROAS dengan target ≥ BEP, atau jeda).
3. Peringatan: Campaign Surge aktif / hari kampanye, Mode Modal Dinamis (tidak terbaca), Isi Saldo Otomatis aktif, kampanye dijeda yang jangan dilanjutkan tanpa dinilai, BEP berubah dalam periode, bonus saldo kedaluwarsa ≤7 hari (tanggal & jam WIB).
4. Bila tidak ada blokir: kebutuhan saldo = Σ (modal harian × hari fase belajar jenis kampanye: 7 GMV Max/Live, 14 Otomatis/lama) + Σ modal total kampanye bermodal total; rencana top up = kebutuhan − saldo tersedia, dibayar ×1,11.
5. User mengubah/menjeda kampanye di UI, menjalankan snapshot + preflight lagi, lalu **user sendiri** yang top up.

## 11. Laporan & metrik

- `homepage/query` (`filter.campaign_type`: `new_cpc_homepage` Iklan Produk; `live_stream_homepage` Iklan Live; Iklan Toko belum diketahui **[cek]**) memuat daftar kampanye + `report` per kampanye untuk periode yang diminta. `report/get` & `report/get_time_graph` untuk rincian; **rentang maks 3 bulan**.
- Metrik: `impression`, `click`, `cost`, `broad_gmv` (penjualan atribusi luas), `broad_order`, `broad_order_amount`, `direct_*` (atribusi langsung), `atc`, `sov` (Iklan Toko), `voucher_amount` (Voucher Spesial Toko).
- `mingguan`: 7 hari penuh s.d. kemarin vs 7 hari sebelumnya. Tanda: **"ROAS < BEP 2 minggu: SARAN JEDA (user yang klik)"**, "ROAS < BEP minggu ini: pantau", "tanpa belanja", "BEP tidak diketahui".

## 12. Endpoint

Baca (POST `/api/pas/v1/...`, dipakai kolektor): `config/get`, `wallet/get`, `meta/get_ads_data`, `homepage/query`, `setup_helper/get_recommended_roi_two_target`, `fss_program/get|list_history`, `campaign_day/get_surge_setting`, `incentive/query`, `transaction_history/get` (≤3 bulan), `rebate/get_overview`, `topup/get_auto_topup_setting`, `topup/auto_escrow/get_setting` (dua terakhir & surge lewat pengecualian sempit guard). Lainnya di `api-endpoints.md` §2.9.
**Dilarang dipanggil skrip** (tulis/efek samping): `product/edit|publish|mass_create`, `homepage/mass_edit`, `smart_booster/set`, `smart_voucher/set`, `campaign_day/set_surge_setting`, `topup/edit_auto_topup_setting`, `topup/claim_voucher`, `incentive/modify|*/mass_create`, `todo/*/mass_optimize_campaign`, `todo/enhance_roas/optimize`, `product/upgrade_to_*`, `campaign_accelerator/edit`, `agent/action`, `report/export_job/trigger`, `qss/sign_up_program`, serta alur bayar `portal/value-add/ads/*`.

## 13. Belum pasti [cek]

- Satuan `cost`/`broad_gmv` di laporan (diasumsikan ×100.000) dan `additional_fee` auto-escrow (1000 = 1%?).
- Status Mode Modal Dinamis tanpa `smart_booster/get` (ditolak guard; perlu pengecualian sempit yang ditinjau user bila ingin dibaca).
- `campaign_type` untuk daftar Iklan Toko di `homepage/query`.
- Model biaya GMV Max: CPM (edu 17268) vs CPC (panduan SC).
- Aturan ±20%/hari resmi hanya terbukti untuk mode CPS (`roi_two.cps`); untuk tipe lain dipakai sebagai default konservatif.
