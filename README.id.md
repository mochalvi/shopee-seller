**Bahasa:** [English](README.md) · Indonesia

# shopee-seller — skill Claude Code untuk penjual Shopee Indonesia

Skill [Claude Code](https://docs.claude.com/en/docs/claude-code) yang menjadikan Claude **konsultan pertumbuhan sekaligus operator Shopee Seller Centre**. Skill ini menganalisa toko dan produkmu, menghitung harga jual dari target untung bersih, menilai apakah promo atau kampanye masih menguntungkan, memantau kesehatan akun (Star, poin penalti, chat, penilaian), batas kirim dan retur, serta membandingkan harga dengan pesaing.

Tujuannya: **menambah penjualan dengan fitur, promo, program, dan subsidi Shopee sendiri, tanpa menggerus margin atau membahayakan akun.**

> Skill ini tidak berafiliasi dengan Shopee. Tarif dan aturan Shopee sering berubah; setiap angka di skill ini memakai tanggal dan sumber. Selalu verifikasi di Seller Centre sebelum keputusan yang menyangkut uang.

---

## Daftar isi

1. [Untuk siapa](#untuk-siapa)
2. [Apa yang bisa dilakukan](#apa-yang-bisa-dilakukan)
3. [Dua cara menjalankan: dengan atau tanpa browser](#dua-cara-menjalankan-dengan-atau-tanpa-browser)
4. [Keamanan](#keamanan)
5. [Kebutuhan](#kebutuhan)
6. [Pemasangan](#pemasangan)
7. [Menyiapkan browser (opsional)](#menyiapkan-browser-opsional)
8. [Mulai](#mulai)
9. [Contoh perintah](#contoh-perintah)
10. [Skrip](#skrip)
11. [Profil toko & target harga](#profil-toko--target-harga)
12. [Rumus harga](#rumus-harga)
13. [Basis pengetahuan (Bahasa Indonesia)](#basis-pengetahuan-bahasa-indonesia)
14. [Struktur folder & lokasi data](#struktur-folder--lokasi-data)
15. [Memperbarui tarif](#memperbarui-tarif)
16. [Banyak toko](#banyak-toko)
17. [Menjalankan test](#menjalankan-test)
18. [Masalah umum](#masalah-umum)
19. [Keterbatasan & tanda [cek]](#keterbatasan--tanda-cek)
20. [Kontribusi](#kontribusi)

---

## Untuk siapa

| Penjual | Yang dilakukan skill secara berbeda |
|---|---|
| Toko **Non-Star** | Hitungan biaya tanpa Promo XTRA kecuali kamu ikut; jalan menuju Star (syarat, evaluasi mingguan) |
| Toko **Star / Star+** | Cek syarat Star/Star+, poin penalti, saran yang bergantung pada Promo XTRA / VIP. Star+ tidak terbaca dari API, jadi kamu konfirmasi di profil |
| Toko **Mall** (official) | Biaya layanan Mall dan rubrik pemantauan Mall (`mall_sejak`); **tidak ada saran Star/Star+** |
| **Toko baru** (0–100 pesanan) | Analisa menampilkan *tahap toko* (`nol` / `awal` / `tumbuh`); saran mengikuti playbook 0 → 10 → 100 pesanan, alarm volume Star hanya INFO, iklan berbayar menunggu syaratnya terpenuhi |
| **Calon penjual** (belum punya toko, tanpa browser) | Konsultasi murni dari `references/toko-baru.md`: pilih kategori, harga dengan asumsi, listing pertama. Tidak ada skrip yang butuh login |
| **Multi-gudang / Dikelola Shopee** | Stok per lokasi (SKU kosong di satu gudang), batas kirim dipecah per gudang, pesanan Dikelola Shopee tidak dihitung ke tim kamu |
| **Beberapa toko, satu pemilik** | Satu profil browser + port per toko, semua dicocokkan lewat `shop_id`, aturan anti-kanibalisasi |

Semua kategori didukung: `data/tarif.json` memetakan biaya admin untuk setiap jalur kategori Shopee Indonesia.

## Apa yang bisa dilakukan

| Area | Contoh |
|---|---|
| **Analisa toko** | Penjualan, pesanan, pembeli, pengunjung, konversi 7 dan 30 hari; sumber penjualan (pencarian, live, video, affiliate, iklan); semua produk dengan stok, konversi, jumlah foto/video, masalah judul; tipe toko dan tahap toko |
| **Diagnosa penjualan turun** | Pohon diagnosa: kesehatan dan tenggat dulu, lalu KPI, diagnosis produk, ledger harga, promo (voucher berakhir), tarif, penilaian, pesaing; produk stok 0 × penjualan 30 hari |
| **Harga & margin** | Harga minimum dari target bersih per pcs; bersih per pcs dari harga sekarang; verdict **LANJUT / TAHAN / TOLAK** untuk diskon, voucher, harga kampanye; harga grosir; ubah harga massal (`--turun-pct`) beserta SKU yang jatuh di bawah target |
| **Biaya Shopee** | Admin per kategori, Gratis Ongkir XTRA grup A–H termasuk batas Rp per pcs dan ukuran khusus, Promo XTRA / XTRA+, Live/Video XTRA, biaya proses Rp1.250 per pesanan, PPh 22, insentif UMK 50%, biaya layanan Mall |
| **Promo & kampanye** | Voucher (kasus terburuk per SKU, min. belanja vs AOV, 1 voucher penjual per checkout), Paket Diskon, Kombo Hemat, Flash Sale (patokan `low14` FS Shopee vs `low7` FS Toko), Promo Ongkir, Koin; kampanye besar, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, Nominasi Pintar; tenggat nominasi dan guard kampanye per SKU yang menandai sesi **TIDAK BISA DIBATALKAN** |
| **Klasifikasi fitur** | ±150 fitur Seller Centre dilabeli GRATIS / DISKON-PENJUAL / POTONGAN-BIAYA-LAYANAN / SUBSIDI-SHOPEE / KOMISI / BERBAYAR / INFO |
| **Iklan, affiliate, konten** | ROAS impas dari HPP, **preflight top up** (top up bisa menghidupkan kampanye lama yang masih "berjalan"), pengaman ubah fase belajar, modal, Hemat GOX; komisi Affiliate (AMS) setelah voucher; Live & Video |
| **Kesehatan akun** | Syarat Star/Star+/Mall, poin penalti (saran kampanye dibekukan bila ≥ 3 poin), evaluasi mingguan, chat dibalas & pemulihan, penilaian, banding |
| **Operasional** | Batas kirim / batal otomatis (terlambat = MERAH, dihitung LSR), pesanan Instant, retur per alasan persis/produk dengan akar masalah dominan, ekspor laporan, stok Multi-Gudang |
| **Keuangan** | Rekonsiliasi penghasilan vs rumus biaya, pantau artikel tarif Edu Hub, free trial program |
| **Listing & SEO** | Faktor ranking, aturan judul/foto, Standar Produk Shopee, Optimasi AI, kata kunci |
| **Pesaing** | Scan per kata kunci: harga per isi (bundel dinormalisasi), persentil, jenis toko, posisi listingmu |
| **Laporan & aksi berikutnya** | `laporan.js` laporan harian/mingguan/bulanan + agenda; `next-actions.js` mengurutkan aksi: MERAH dulu, lalu kesehatan > stok > margin > gratis > subsidi > komisi > berbayar, masing-masing dengan label biaya, nilai, menu Seller Centre, skrip, dan perlu izin atau tidak |

## Dua cara menjalankan: dengan atau tanpa browser

| Mode | Kapan | Cara membaca data |
|---|---|---|
| **Browser (CDP)** | Kamu punya toko dan bisa login Seller Centre | Skrip berbicara dengan jendela Edge/Chrome yang kamu login-kan sendiri, lewat Chrome DevTools Protocol (`--port <p> --shop <shop_id>`). Kolektor menyimpan snapshot ke `shopee-data/<shop_id>/<area>/<tgl>.json` |
| **Tanpa browser** | Tidak ada browser, kamu menolak akses browser, atau belum jadi penjual | **Snapshot:** hampir semua subperintah menerima `--file <snapshot>`; `analisa-toko.js --dari-snapshot <file>` menyusun ulang analisa dari snapshot berumur ≤ 7 hari; `laporan.js --offline` dan `next-actions.js` hanya memakai snapshot tersimpan. **Tanpa data sama sekali:** `harga.js` / `promo-cek.js` menghitung dengan asumsi yang ditulis jelas dan saran bersyarat ("bila toko Anda Star + GOX, maka …"). **Calon penjual:** konsultasi saja |

Jawaban dari snapshot selalu menyebut tanggal snapshot. Atur `SHOPEE_DATA_DIR` untuk membaca data dari folder lain.

## Keamanan

- **Baca-saja.** `scripts/cdp.js` menolak endpoint yang tampak seperti aksi tulis (create/update/delete/submit/register/top up, …; exit 6). Semua aksi tulis (voucher, harga, nominasi kampanye, top up, broadcast, balas chat, arsip) dikerjakan olehmu di UI, atau oleh Claude di UI **hanya setelah kamu menyetujui aksi itu secara spesifik** (shop_id, item, nilai lama → baru). Aksi yang tidak bisa dibatalkan disebut jelas.
- **Tidak pernah** mengisi password, OTP, captcha, atau data bank, dan tidak mengubah pengaturan keamanan. Muncul halaman login, captcha, atau 429 → skill berhenti dan memintamu menyelesaikannya.
- **Dicocokkan dengan shop_id**, bukan nama toko (exit 4 bila beda).
- **Margin dulu:** tidak ada saran diskon/voucher/nominasi tanpa bersih per pcs setelah semua potongan.
- Kolektor memberi jeda ≥ 3 dtk antar request dan membuang data pembeli (nama, telepon, alamat).
- **Data toko tidak pernah masuk ke folder skill.** Profil, target, HPP, snapshot, dan laporan tetap di `./shopee-data/`.
- Port debugging memberi kendali penuh atas browser itu: pakai profil khusus Shopee dan jangan buka port ke jaringan.

## Kebutuhan

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- Node.js **≥ 22** (`fetch` dan `WebSocket` bawaan; tanpa `npm install`)
- Khusus mode browser: Microsoft Edge atau Google Chrome dan akun Shopee Seller Indonesia (seller.shopee.co.id)

## Pemasangan

Per project (disarankan; data tersimpan di project itu):

```bash
cd <folder-project-kamu>
git clone https://github.com/mochalvi/shopee-seller .claude/skills/shopee-seller
```

Atau global, untuk semua project:

```bash
git clone https://github.com/mochalvi/shopee-seller ~/.claude/skills/shopee-seller
```

Tambahkan ke `.gitignore` project:

```
shopee-data/
.edge-profiles/
```

Cek pemasangan dengan test (lihat [Menjalankan test](#menjalankan-test)).

## Menyiapkan browser (opsional)

Satu toko = satu profil browser = satu port debugging.

Windows (PowerShell):

```powershell
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
Start-Process $edge -ArgumentList '--user-data-dir="C:\shopee\.edge-profiles\toko1"','--remote-debugging-port=9222','--disk-cache-size=104857600','--no-first-run','https://seller.shopee.co.id/'
```

macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$HOME/.shopee-profiles/toko1" --remote-debugging-port=9222 --disk-cache-size=104857600 https://seller.shopee.co.id/
```

Login sendiri di jendela itu (termasuk OTP/captcha); login tersimpan di profil. Cek: `curl http://127.0.0.1:9222/json/version`.

## Mulai

Minta ke Claude: *"analisa toko Shopee saya, browser di port 9222"*.

Skill selalu **menganalisa dulu, baru memberi saran** (Aturan 0 di `SKILL.md`):

1. `analisa-toko.js` membaca toko dan menulis `shopee-data/<shop_id>/profil.json`, snapshot, dan `laporan/analisa-<tgl>.md`.
2. Claude menanyakan **target bersih per pcs**, **HPP per pcs** (`hpp`, perlu untuk BEP iklan), dan minimal beli produk utama, lalu mengonfirmasi **tipe toko** (Mall / Star+ / Star / Non-Star).
3. Claude melaporkan tipe dan tahap toko, temuan MERAH (tenggat hari ini, risiko penalti/Star, stok 0, harga di bawah target), 3 peluang tercepat, posisi terhadap pesaing, dan pertanyaan terbuka.

Tanpa browser, aturan yang sama dipenuhi oleh `analisa-toko.js --dari-snapshot <snapshot ≤ 7 hari>`. Calon penjual melewati analisa. Detail: [references/00-onboarding.md](references/00-onboarding.md).

## Contoh perintah

Diambil dari skenario evaluasi (toko sintetis). Claude menjawab dalam bahasa yang kamu pakai.

- "Penjualan minggu ini turun 45% dan pengunjung juga turun. Kenapa, dan apa yang harus saya kerjakan hari ini?" (offline dari snapshot)
- "Pagi ini saya harus mengerjakan apa?" → laporan harian + 5 aksi teratas
- "Saya belum punya toko. Mau jualan skincare di Shopee. Mulai dari mana dan harganya bagaimana?"
- "Toko saya baru 12 hari, belum ada pesanan. Apa yang pertama?"
- "Kami kirim dari gudang Jakarta dan Surabaya. Pesanan mana yang telat, dan SKU mana yang kosong di salah satu gudang?"
- "Retur 'ukuran tidak sesuai' terus masuk. Apa yang harus diperbaiki?"
- "Kami toko Mall pakai GMV Max. ROAS-nya masih di atas BEP? Aman top up Rp500.000?"
- "Voucher toko Rp3.000 min. belanja Rp50.000 masih untung?"
- "Nominasi 12.12 tutup malam ini. SKU mana yang ikut dan di harga berapa?"
- "Shopee mengundang Flash Sale diskon 15%. Ikut atau tidak?"
- "Turunkan semua harga 10%: SKU mana yang jatuh di bawah target?"
- "Tanpa browser. Toko Star dengan Gratis Ongkir XTRA, minyak goreng 2 L, mau bersih Rp40.000. Harganya berapa?"
- "Status Star saya aman? Poin penalti sudah 2."
- "Cek pesaing untuk 'kaos polos' dan 'kemeja flanel'."

## Skrip

Jalankan dari folder project (`S=.claude/skills/shopee-seller`). Setiap skrip menampilkan opsinya dengan `--help`. Kolektor baca-saja dan butuh `--port <p> --shop <shop_id>`; hampir semua subperintah menerima `--file <snapshot>` dan `--json`.

| Skrip | Untuk | Subperintah |
|---|---|---|
| `laporan.js` | Laporan berkala: kolektor ringan + aksi prioritas + agenda | `harian` · `mingguan` · `bulanan` · `agenda` · `--offline` |
| `next-actions.js` | Mesin aturan offline: snapshot terbaru → aksi berperingkat | `--shop <id> [--maks 5]` |
| `analisa-toko.js` | Analisa toko (tugas pertama, lalu mingguan) | `--port <p> --shop <id>` · `--dari-snapshot <file> [--tulis]` |
| `harga.js` | Harga dari target, bersih dari harga, verdict, grosir, ruang diskon, tumpukan promo, ROAS impas, ubah harga massal | `--profil <profil.json>` · `--kategori "L1 > L2" --gox --promo-xtra --qty 1 --target 40000 --harga 52999` · `--turun-pct <x>` |
| `promo-cek.js` | Cek alat promo sebelum dipasang | `voucher` · `paket` · `ongkir` · `flash-sale` · `free-trial` · `chat-recovery` |
| `price-ledger.js` | Ledger harga harian per variasi → patokan terendah 7/14/30 hari | `bangun` · `lihat` · `dampak` |
| `kampanye.js` | Kampanye & subsidi (nominasi tetap oleh kamu) | `kolektor` · `tenggat` · `guard` · `pola` · `ght` · `nominasi-pintar` · `fs-slots` |
| `kesehatan.js` | Kesehatan akun, Star/Star+, poin penalti, chat, penilaian | `snapshot` · `star` · `chat` · `rating` · `pulih` |
| `operasional.js` | Batas kirim/batal otomatis, retur, riwayat ekspor, stok Multi-Gudang / Dikelola Shopee | `tenggat-kirim [--multi-gudang]` · `retur` · `ekspor` · `gudang` |
| `insight.js` | KPI, diagnosis produk, kata kunci, audit promo, broadcast, hadiah penilaian, alarm harian | `kpi` · `diagnosis` · `kata-kunci` · `promo-audit` · `broadcast` · `review-prize` · `alarm` |
| `iklan.js` | Iklan Shopee: snapshot, preflight top up, BEP, pengaman ubah, modal, Hemat GOX, mingguan | `snapshot` · `preflight` · `bep` · `ubah` · `modal` · `hemat-gox` · `mingguan` |
| `affiliate.js` | Komisi Affiliate (AMS), status, konversi, konten Live/Video | `komisi` · `status` · `konversi` · `konten` |
| `keuangan.js` | Rekonsiliasi penghasilan, pantau artikel tarif, program & free trial | `rekon` · `tarif-sync` · `program` |
| `pesaing.js` | Scan pesaing per kata kunci | `--port <p> --shop <id> --keywords "kw1;kw2" [--harga-kita <Rp>]` |
| `cdp.js`, `lib-kolektor.js`, `lib-analisa.js`, `fees.js` | Pustaka: koneksi + guard baca-saja, kerangka kolektor, penilaian analisa, mesin biaya | — |

Verdict: **LANJUT** = bersih ≥ target · **TAHAN** = di bawah target tetapi masih dalam `--toleransi` (bawaan 5%), butuh keputusan eksplisit kamu · **TOLAK** = lebih buruk; ditulis "saran: jangan ikut", keputusan tetap di kamu.

Exit code: `0` OK · `1` error · `2` MERAH / TOLAK / BLOKIR / RUGI sesuai skrip (**TAHAN keluar 0**, jadi selalu baca verdict-nya) · `3` browser/sesi/captcha · `4` shop_id salah / port terlarang · `5` rate limit (429) · `6` endpoint tulis ditolak. Exit 3 atau 5 → berhenti, jangan ulangi beruntun.

## Profil toko & target harga

`shopee-data/<shop_id>/profil.json` (dipersingkat):

```json
{
  "shop_id": 123456789,
  "nama": "Toko Contoh",
  "port": 9222,
  "tipe_toko": "Star",
  "program": { "gox": true, "promo_xtra": true, "promo_xtra_plus": false, "pph22": false, "umk": false, "iklan_gox": false, "mall": false },
  "produk": [
    { "item_id": 111, "model_id": 222, "nama": "Minyak Goreng 2 L", "harga": 52999,
      "kategori": "Makanan & Minuman > Kebutuhan Memasak > Minyak", "ukuran": "biasa",
      "admin": null, "gox_grup": null, "qty": 1, "target": 40000, "hpp": 36000 }
  ]
}
```

- `target` = uang bersih per pcs yang ingin kamu terima (HPP + untung). `qty` = minimal beli per pesanan (biaya Rp1.250 dibagi rata). `hpp` = modal per pcs termasuk kemasan; tanpa `hpp` yang sah, preflight top up iklan selalu BLOKIR. Baris tanpa `model_id` berlaku untuk semua variasi.
- `tipe_toko` = `Mall` / `Star+` / `Star` / `Non-Star`. API hanya bisa menaikkan ke Mall dan tidak pernah menurunkan isianmu. Toko Mall juga mengisi `"mall_sejak": "YYYY-MM-DD"`.
- `admin` / `gox_grup` hanya untuk kategori yang belum dipetakan di `data/tarif.json`. `program.pph22: true` bila PPh 22 masih dipotong.
- `analisa-toko.js` tidak pernah menimpa isianmu.

## Rumus harga

```
Σ%        = admin% + GOX% + Promo XTRA% (+ program lain)
harga/pcs = ceil_100( (target_bersih + 1.250 / qty) / (1 − Σ%) ) − 1      → berakhiran ...99
bersih    = (harga − diskon − voucher/qty) − Σ biaya% (dengan batas Rp per pcs) − 1.250/qty
```

Biaya dihitung dari harga **setelah** diskon/voucher yang ditanggung penjual. Karena GOX dan Promo XTRA punya batas Rp per pcs, skrip mencari harga terendah langkah demi langkah. Penjelasan dan contoh: [references/biaya.md](references/biaya.md).

## Basis pengetahuan (Bahasa Indonesia)

Ke-18 file references ditulis dalam **Bahasa Indonesia**. Setiap fakta mencantumkan sumber (artikel Shopee Edukasi Penjual) dan tanggal.

| File | Isi |
|---|---|
| [00-onboarding.md](references/00-onboarding.md) | Analisa pertama, cabang tanpa browser |
| [toko-baru.md](references/toko-baru.md) | Calon penjual & toko baru: tahap, 0 → 10 → 100 pesanan, iklan pertama |
| [strategi.md](references/strategi.md) | Kerangka konsultasi, pohon diagnosa, rencana 72 jam/7/30/90 hari, aturan banyak toko |
| [klasifikasi-fitur.md](references/klasifikasi-fitur.md) | ±150 fitur Seller Centre: label biaya, siapa yang bayar, tujuan |
| [biaya.md](references/biaya.md) | Semua komponen biaya, rumus harga, contoh |
| [alat-promo.md](references/alat-promo.md) | Alat promo mandiri, aturan tumpuk, jebakan margin |
| [kampanye-subsidi.md](references/kampanye-subsidi.md) | Kampanye, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, Flash Sale, kalender |
| [iklan.md](references/iklan.md) | Iklan Shopee, modal, fase belajar, preflight top up, pengaman ubah |
| [iklan-affiliate-konten.md](references/iklan-affiliate-konten.md) | ROAS impas, affiliate, live & video |
| [kesehatan-akun.md](references/kesehatan-akun.md) | Star/Star+/Mall, penalti, metrik, banding |
| [operasional.md](references/operasional.md) | Pengemasan, tenggat, pickup, retur, stok, multi-gudang |
| [seo-listing.md](references/seo-listing.md) | Ranking pencarian, judul, foto, SSP, Optimasi AI |
| [kategori.md](references/kategori.md) | Playbook per kategori, biaya Mall |
| [analisa-pesaing.md](references/analisa-pesaing.md) | Metode analisa pesaing |
| [ritme-kerja.md](references/ritme-kerja.md) | Pengingat & laporan berkala, ambang HIJAU/KUNING/MERAH |
| [edit-produk-ui.md](references/edit-produk-ui.md) | Ubah harga/variasi/foto lewat form UI (izin per item) |
| [api-endpoints.md](references/api-endpoints.md) | Registri endpoint Seller Centre dan konvensi satuan |
| [sumber.md](references/sumber.md) | Sumber resmi Shopee per topik + cara memperbaruinya |

## Struktur folder & lokasi data

```
shopee-seller/
├─ SKILL.md            instruksi utama untuk Claude
├─ README.md / README.id.md
├─ data/tarif.json     tarif biaya untuk semua kategori
├─ references/         basis pengetahuan (18 file, Bahasa Indonesia)
└─ scripts/            skrip + pustaka, test.js + tests/ (data sintetis)
```

Data runtime, di luar skill (ubah lokasinya dengan `SHOPEE_DATA_DIR`):

```
<project>/shopee-data/
├─ toko.json                       registri: shop_id → port
└─ <shop_id>/
   ├─ profil.json
   ├─ snapshots/<tgl>.json
   ├─ <area>/<tgl>.json            kesehatan, rating, kampanye, iklan, insight, operasional, gudang, ...
   ├─ ledger/harga.json
   ├─ laporan/                     analisa-<tgl>.md, laporan harian/mingguan/bulanan
   └─ pesaing/<tgl>.csv
```

## Memperbarui tarif

1. Buka artikel tarif yang tercantum di [references/sumber.md](references/sumber.md).
2. Perbarui `data/tarif.json` (persen, `cap`, `as_of`, `sumber`) dan [references/biaya.md](references/biaya.md).
3. Jalankan test dan sesuaikan angka acuan bila berubah.

`keuangan.js tarif-sync` memantau artikel tarif dan mengusulkan perubahan; `keuangan.js rekon` membandingkan penghasilan nyata dengan rumus.

## Banyak toko

Satu profil browser dan port per toko, selalu `--shop <shop_id>` (exit 4 bila toko lain yang login), data terpisah per `shopee-data/<shop_id>/`. Aturan anti-kanibalisasi untuk dua toko satu pemilik: [references/strategi.md](references/strategi.md).

## Menjalankan test

```bash
node --test ".claude/skills/shopee-seller/scripts/tests/*.test.js" .claude/skills/shopee-seller/scripts/test.js
```

270+ test offline dengan data sintetis saja; tanpa browser atau jaringan.

## Masalah umum

| Gejala | Penyebab / solusi |
|---|---|
| `Browser tidak jalan di port ...` | Browser tidak dibuka dengan `--remote-debugging-port`, atau sudah ditutup |
| `Sesi habis` / exit 3 | Login ulang di jendela browser itu |
| `code 60001` / data penjualan kosong | Business Insights belum siap; jalankan setelah ±09:00 WIB |
| `403 csrf` | Cookie `SPC_CDS` tidak ada (belum login) |
| `Persen admin tidak diketahui` | Jalur kategori baru atau salah ketik; pakai jalur lengkap dari Seller Centre atau isi `admin`/`gox_grup` di profil |
| Snapshot ditolak | `--dari-snapshot` hanya menerima snapshot ≤ 7 hari; ambil ulang atau pakai `--file` per skrip |
| Scan pesaing 0 item | Captcha/login di shopee.co.id; selesaikan di browser, lalu ulangi |

## Keterbatasan & tanda [cek]

- Endpoint Seller Centre bersifat internal dan tidak resmi; bisa berubah tanpa pemberitahuan.
- **[cek]** menandai fakta yang belum terverifikasi penuh, hanya dibaca dari cuplikan/gambar, atau bertentangan dengan sumber lain. Fakta berumur > 30 hari atau bertanda [cek] wajib dicek ulang di Seller Centre sebelum keputusan uang.
- Sebagian nama field baru teramati di toko uji satu gudang (field multi-gudang bertanda [cek]).
- Isi paket di scan pesaing ditebak dari judul; cek dulu sebelum dipakai untuk harga.
- Biaya kemasan tambahan dan ongkir yang ditanggung penjual tidak masuk verdict harga (masukkan ke target bersih); biaya iklan dihitung terpisah (`harga.js --roas`, `iklan.js bep`).
- Perkiraan (penjualan hilang, hari stok kosong) adalah proyeksi dari snapshot, bukan angka terukur.
- Hanya Shopee Indonesia.

## Kontribusi

Koreksi tarif, pemetaan kategori baru, endpoint, dan koreksi fakta dipersilakan. Sertakan sumber (URL artikel edu Shopee + tanggal) dan jalankan test. **Jangan pernah** meng-commit data toko, cookie, shop_id, atau HPP.
