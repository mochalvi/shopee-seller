**Bahasa:** [English](README.md) · Indonesia

# shopee-seller — skill Claude Code untuk penjual Shopee Indonesia

Skill [Claude Code](https://docs.claude.com/en/docs/claude-code) yang menjadikan Claude **konsultan pertumbuhan sekaligus operator Shopee Seller Centre**. Skill ini menganalisa toko dan produkmu, menghitung harga jual dari target untung bersih, menilai apakah sebuah promo atau kampanye masih menguntungkan, memantau kesehatan akun (Star, poin penalti, chat), dan membandingkan harga dengan pesaing.

Fokusnya: **menambah penjualan dengan memakai fitur, promo, program, dan subsidi Shopee, tanpa menggerus margin atau membahayakan akun.**

> Skill ini tidak berafiliasi dengan Shopee. Tarif dan aturan Shopee sering berubah; setiap angka di skill ini memakai tanggal dan sumber. Selalu verifikasi di Seller Centre sebelum keputusan yang menyangkut uang.

---

## Daftar isi

1. [Apa yang bisa dilakukan](#apa-yang-bisa-dilakukan)
2. [Cara kerja & keamanan](#cara-kerja--keamanan)
3. [Kebutuhan](#kebutuhan)
4. [Pemasangan](#pemasangan)
5. [Menyiapkan browser](#menyiapkan-browser)
6. [Mulai: analisa toko pertama](#mulai-analisa-toko-pertama)
7. [Contoh perintah ke Claude](#contoh-perintah-ke-claude)
8. [Skrip](#skrip)
9. [Profil toko & target harga](#profil-toko--target-harga)
10. [Rumus harga](#rumus-harga)
11. [Basis pengetahuan](#basis-pengetahuan)
12. [Struktur folder](#struktur-folder)
13. [Memperbarui tarif](#memperbarui-tarif)
14. [Banyak toko](#banyak-toko)
15. [Masalah umum](#masalah-umum)
16. [Keterbatasan](#keterbatasan)
17. [Kontribusi](#kontribusi)

---

## Apa yang bisa dilakukan

| Area | Contoh |
|---|---|
| **Analisa toko** | Penjualan, pesanan, pembeli, pengunjung, dan konversi untuk 7 dan 30 hari; sumber penjualan (pencarian, live, video, affiliate, iklan); semua produk lengkap dengan stok, konversi, jumlah foto/video, dan masalah judul |
| **Harga & margin** | Harga jual minimum dari target bersih per pcs; bersih per pcs dari harga sekarang; verdict **LANJUT / TAHAN / TOLAK** untuk diskon, voucher, dan harga kampanye |
| **Biaya Shopee** | Admin per kategori, Gratis Ongkir XTRA grup A–H (ukuran biasa/khusus, termasuk batas Rp per pcs), Promo XTRA/XTRA+, Live/Video XTRA, biaya proses Rp1.250 per pesanan, PPh 22, insentif UMK 50% |
| **Promo & kampanye** | Aturan dan cara menumpuk voucher, Paket Diskon, Kombo Hemat, Flash Sale Toko, Promo Ongkir, Koin; kampanye besar (tanggal kembar, payday), VIP, Patungan Biaya Voucher (Co-Fund), Serbu Rabu, Garansi Harga Terbaik, Nominasi Pintar, beserta tenggat nominasinya |
| **Klasifikasi fitur** | ±150 fitur Seller Centre dilabeli GRATIS / DISKON-PENJUAL / POTONGAN-BIAYA-LAYANAN / SUBSIDI-SHOPEE / KOMISI / BERBAYAR / INFO |
| **Iklan, affiliate, konten** | Jenis iklan, ROAS impas, risiko top up saldo, Iklan Eksternal, Affiliate (AMS), insentif Live & Video |
| **Kesehatan akun** | Syarat Star/Star+/Mall, poin penalti, jadwal evaluasi mingguan, chat dibalas, masa kemas, banding |
| **Listing & SEO** | Faktor ranking pencarian, aturan judul dan foto, Standar Produk Shopee (SSP), Optimasi AI |
| **Pesaing** | Scan per kata kunci: harga per isi (bundel dinormalisasi), persentil harga, jenis toko, posisi listingmu |
| **Strategi** | Urutan tuas (gratis → subsidi → komisi → berbayar), pohon diagnosa, rencana 72 jam / 7 / 30 / 90 hari, checklist kampanye H-30 s.d. H+7, playbook per kategori |
| **Ritme kerja** | Jadwal pengingat dan laporan harian, mingguan, bulanan, per kampanye, dengan ambang HIJAU/KUNING/MERAH |
| **Laporan & aksi berikutnya** | `laporan.js` menjalankan kolektor baca-saja dan menulis laporan harian/mingguan/bulanan; `next-actions.js` mengurutkan aksi (MERAH dulu, lalu kesehatan > stok > margin > gratis > subsidi > komisi > berbayar) |
| **Operasional & keuangan** | Batas kirim / batal otomatis, retur, ekspor laporan; rekonsiliasi penghasilan vs rumus biaya, pantau artikel tarif Edu Hub, free trial program |

## Cara kerja & keamanan

- Skrip membaca Seller Centre **lewat browser yang sudah kamu login-kan** (Edge/Chrome dengan Chrome DevTools Protocol). Skill tidak menyimpan password dan tidak memakai API resmi berbayar.
- **Baca-saja.** `scripts/cdp.js` menolak endpoint yang tampak seperti aksi tulis (create/update/delete/submit/register/top up, dst.). Perubahan di toko, misalnya harga, voucher, daftar kampanye, atau broadcast, dilakukan olehmu. Claude hanya boleh melakukannya di UI **setelah kamu menyetujui aksi itu secara spesifik**.
- **Tidak pernah** mengisi password, OTP, captcha, atau data bank. Kalau muncul halaman login atau captcha, skill berhenti dan memintamu menyelesaikannya.
- **Dicocokkan dengan shop_id**, bukan nama toko, supaya tidak tertukar antar toko.
- **Data toko tidak pernah masuk ke folder skill.** Profil, target untung, snapshot, dan laporan disimpan di `./shopee-data/` di folder kerjamu.

## Kebutuhan

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- Node.js **≥ 22** (memakai `fetch` dan `WebSocket` bawaan; tidak perlu `npm install`)
- Microsoft Edge atau Google Chrome
- Akun Shopee Seller Indonesia (seller.shopee.co.id)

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

Tambahkan ke `.gitignore` project kamu:

```
shopee-data/
.edge-profiles/
```

Cek pemasangan:

```bash
node --test ".claude/skills/shopee-seller/scripts/tests/*.test.js" .claude/skills/shopee-seller/scripts/test.js
```

## Menyiapkan browser

Buka browser dengan profil khusus dan port debugging. Satu toko = satu profil = satu port.

Windows (PowerShell):

```powershell
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
Start-Process $edge -ArgumentList '--user-data-dir="C:\shopee\.edge-profiles\toko1"','--remote-debugging-port=9222','--disk-cache-size=104857600','--no-first-run','https://seller.shopee.co.id/'
```

macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$HOME/.shopee-profiles/toko1" --remote-debugging-port=9222 --disk-cache-size=104857600 https://seller.shopee.co.id/
```

Login di jendela itu (termasuk OTP/captcha). Login tersimpan di profil, jadi biasanya cukup sekali. Cek browser siap:

```bash
curl http://127.0.0.1:9222/json/version
```

> Port debugging memberi akses penuh ke browser itu. Pakai profil khusus Shopee dan jangan buka port ke jaringan.

## Mulai: analisa toko pertama

Di Claude Code, cukup minta:

> *analisa toko Shopee saya, browser di port 9222*

Skill selalu memulai dengan **analisa toko** (aturan 0 di `SKILL.md`). Langkahnya:

1. `analisa-toko.js` membaca toko dan menulis `shopee-data/<shop_id>/profil.json`, snapshot, dan laporan.
2. Claude menanyakan **target bersih per pcs** (HPP + untung), **modal per pcs** (`hpp`, untuk BEP iklan), dan min. beli untuk produk utama, mengonfirmasi **tipe toko** (Mall / Star+ / Star / Non-Star), lalu menyimpannya di `profil.json`.
3. Claude menyampaikan tipe dan **tahap toko**, status toko, temuan MERAH (tenggat hari ini, risiko penalti/Star, stok 0, harga di bawah target), 3 peluang tercepat, posisi terhadap pesaing, dan pertanyaan yang perlu kamu jawab.

Detail: [references/00-onboarding.md](references/00-onboarding.md).

**Belum punya toko?** Cukup tanya (mis. *"saya mau mulai jualan di Shopee"*): Claude berkonsultasi dari [references/toko-baru.md](references/toko-baru.md) §2 tanpa browser dan tanpa analisa. **Toko baru dengan sedikit/tanpa pesanan:** analisa tetap jalan; laporan menampilkan `Tahap toko: nol/awal/tumbuh` dan saran mengikuti playbook 0 → 10 → 100 pesanan di `toko-baru.md`. Toko lama dengan < 10 pesanan per 30 hari = tahap `sepi`: diperlakukan sebagai penjualan turun, semua alarm tetap aktif.

## Contoh perintah ke Claude

- "Berapa harga jual minyak 2 liter supaya bersih Rp40.000?"
- "Kalau saya ikut voucher 5% di 12.12, masih untung?"
- "Fitur apa saja yang gratis untuk menaikkan penjualan?"
- "Kenapa pengunjung turun minggu ini?"
- "Cek pesaing untuk 'susu UHT 189ml' dan 'mi instan goreng isi 5'."
- "Apa yang harus saya kerjakan sebelum 1.1?"
- "Status Star saya aman?"
- "Buatkan rencana 30 hari tanpa anggaran iklan."

## Skrip

Jalankan dari folder project. `S=.claude/skills/shopee-seller`. Setiap skrip mencetak opsi lengkap dengan `--help`. Semua kolektor baca-saja, wajib `--port <p> --shop <shop_id>`, jeda ≥ 3 dtk antar-request, menyaring data pembeli, dan menyimpan ke `shopee-data/<shop_id>/<area>/<tanggal>.json`; hampir semua subperintah menerima `--file <snapshot>` (nilai ulang tanpa browser) dan `--json`.

| Skrip | Untuk | Subperintah |
|---|---|---|
| `laporan.js` | Laporan berkala: kolektor ringan + aksi prioritas + agenda | `harian` · `mingguan` · `bulanan` · `agenda` · `--offline` |
| `next-actions.js` | Mesin aturan offline: snapshot terbaru → aksi berperingkat | `--shop <id> [--maks 5]` |
| `analisa-toko.js` | Analisa toko (tugas pertama, lalu mingguan) | `--port <p> --shop <id>` · `--dari-snapshot <file>` |
| `harga.js` | Harga dari target bersih, bersih dari harga, verdict, grosir, ruang diskon, tumpukan promo, ROAS impas, banding segmen | lihat di bawah |
| `promo-cek.js` | Cek alat promo sebelum dipasang | `voucher` · `paket` · `ongkir` · `free-trial` · `chat-recovery` |
| `price-ledger.js` | Ledger harga harian per variasi → patokan terendah 7/14/30 hari untuk kampanye | `bangun` · `lihat` · `dampak` |
| `kampanye.js` | Kampanye & subsidi (nominasi tetap oleh kamu) | `kolektor` · `tenggat` · `guard` · `pola` · `ght` · `nominasi-pintar` · `fs-slots` |
| `kesehatan.js` | Kesehatan akun, Star/Star+, poin penalti, chat, penilaian | `snapshot` · `star` · `chat` · `rating` · `pulih` |
| `operasional.js` | Pesanan: batas kirim/batal otomatis, retur, riwayat ekspor, Multi-Gudang / Dikelola Shopee + stok per lokasi | `tenggat-kirim [--multi-gudang]` · `retur` · `ekspor` · `gudang` |
| `insight.js` | KPI, diagnosis produk, kata kunci, audit alat promo, broadcast, hadiah penilaian, alarm harian | `kpi` · `diagnosis` · `kata-kunci` · `promo-audit` · `broadcast` · `review-prize` · `alarm` |
| `iklan.js` | Iklan Shopee: snapshot, **preflight top up**, BEP, pengaman ubah, modal, Hemat GOX, mingguan | `snapshot` · `preflight` · `bep [--shop <id>]` (BEP semua produk dari `hpp` di profil) · `ubah` · `modal` · `hemat-gox` · `mingguan` |
| `affiliate.js` | Hitung komisi Affiliate (AMS), status, konversi, konten Live/Video | `komisi` · `status` · `konversi` · `konten` |
| `keuangan.js` | Rekonsiliasi penghasilan, pantau artikel tarif, program & free trial | `rekon` · `tarif-sync` · `program` |
| `pesaing.js` | Scan pesaing per kata kunci | lihat di bawah |
| `cdp.js`, `lib-kolektor.js`, `lib-analisa.js`, `fees.js` | Pustaka: koneksi + guard baca-saja, kerangka kolektor & satuan API, penilaian analisa, mesin biaya | — |

### `analisa-toko.js` — analisa toko (tugas pertama dan rutin)

```bash
node $S/scripts/analisa-toko.js --port 9222 [--shop <shop_id>]
```

Mengambil:

- identitas toko
- kesehatan akun (poin penalti, chat dibalas, rating, masa kemas, status Star)
- tren 30 hari dan 7 vs 7 hari sebelumnya
- sumber penjualan
- semua produk dan variasi, beserta kategori, stok, ukuran khusus, foto/video, dan performa 30 hari
- program aktif (GOX, Promo XTRA, dll.)
- promo toko yang aktif
- saldo iklan
- pesanan perlu dikirim
- tenggat nominasi kampanye

Lalu menulis:

| File | Isi |
|---|---|
| `shopee-data/<id>/laporan/analisa-<tanggal>.md` | Laporan dengan temuan MERAH/KUNING |
| `shopee-data/<id>/profil.json` | Profil toko + produk. Isian `target`/`qty` milikmu tidak ditimpa |
| `shopee-data/<id>/snapshots/<tanggal>.json` | Data mentah untuk perbandingan |

Data Business Insights baru lengkap setelah ±09:00 WIB.

### `harga.js` — kalkulator harga & verdict promo (offline)

```bash
# harga dari target
node $S/scripts/harga.js --kategori "Makanan & Minuman > Susu UHT" --gox --promo-xtra --qty 2 --target 10000
# bersih dari harga + diskon/voucher -> verdict
node $S/scripts/harga.js --kategori "Makanan & Minuman > Minyak" --gox --promo-xtra --qty 1 --target 40000 --harga 52999 --diskon-pct 5
# ukuran khusus, persen admin manual
node $S/scripts/harga.js --admin 9 --gox-grup F --ukuran khusus --gox --qty 1 --target 114000 --harga 149699
# semua produk di profil
node $S/scripts/harga.js --profil shopee-data/<id>/profil.json
```

| Opsi | Arti |
|---|---|
| `--kategori "A > B > C"` atau `--admin <persen>` | Persen admin (kategori dipetakan lewat `data/tarif.json`) |
| `--gox`, `--gox-grup A..H`, `--ukuran biasa\|khusus` | Gratis Ongkir XTRA |
| `--promo-xtra` / `--promo-xtra-plus` | Program Promo XTRA |
| `--kanal live\|video` | Pesanan dari Live/Video XTRA |
| `--pph22`, `--umk`, `--iklan-gox`, `--mall` | PPh 22 0,5%; admin 50% UMK; tarif GOX pengguna iklan; biaya pembayaran Mall |
| `--qty`, `--target`, `--harga` | Min. beli per pesanan, target bersih per pcs, harga jual |
| `--diskon <Rp/pcs>` / `--diskon-pct <persen>` / `--voucher <Rp/pesanan>` | Potongan yang ditanggung penjual |
| `--toleransi <persen>` | Batas TAHAN (default 5%) |
| `--json` | Keluaran JSON (mode profil) |

Verdict: **LANJUT** jika bersih ≥ target · **TAHAN** jika di bawah target tapi masih dalam toleransi (kamu yang memutuskan) · **TOLAK** jika lebih buruk dari itu.

### `pesaing.js` — scan pesaing

```bash
node $S/scripts/pesaing.js --port 9222 --keywords "minyak goreng 2 liter;susu uht 189ml" [--sort sales|relevancy] [--harga-kita 52999]
```

Skrip membuka halaman pencarian pembeli di tab baru dan mencatat ±60 listing per kata kunci: toko, jenis toko (Official/Star+/Star/reguler), harga, isi kemasan dan harga per isi, terjual per bulan, rating, lokasi, label, serta apakah itu listingmu. Hasilnya ditambahkan ke `shopee-data/<id>/pesaing/<tanggal>.csv`, disertai ringkasan persentil. Beri jeda dan jangan scan terlalu banyak kata kunci sekaligus. Kalau muncul captcha, skrip berhenti.

### `cdp.js` — pustaka

Dipakai oleh skrip lain dan bisa juga untuk skrip ad-hoc:

```js
const c = require('./.claude/skills/shopee-seller/scripts/cdp');
c.main(async () => {
  const tab = await c.seller(9222);              // tab Seller Centre yang sudah login
  await c.guard(tab, 123456789);                 // tolak bila shop_id beda
  const j = await c.api(tab, '/api/accounthealth/v1/sc/shops/overview');
  console.log(j); tab.close();
});
```

`api()` menambahkan `SPC_CDS` dari cookie, mendukung POST untuk endpoint baca, dan menolak endpoint tulis. Daftar endpoint ada di [references/api-endpoints.md](references/api-endpoints.md). Endpoint ini internal dan tidak resmi, jadi bisa berubah sewaktu-waktu.

### `test.js`

```bash
node --test "$S/scripts/tests/*.test.js" $S/scripts/test.js
```

Uji offline, hanya data sintetis.

### Exit code

`0` OK · `1` error · `2` ada temuan/verdict yang perlu perhatian · `3` browser/sesi/captcha · `4` shop_id tidak cocok / port terlarang · `5` rate limit (429) · `6` endpoint tulis ditolak. Pada 3 atau 5, berhenti dan jangan ulangi beruntun.

## Profil toko & target harga

`shopee-data/<shop_id>/profil.json` (contoh disingkat):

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

- `target` = **uang bersih per pcs** yang ingin kamu terima (HPP + untung). Kamu yang mengisi.
- `qty` = min. beli per pesanan. Biaya proses Rp1.250 dibagi ke qty ini.
- `hpp` = modal per pcs termasuk kemasan (angka atau teks seperti `"13.000"`). Dipakai BEP iklan (`iklan.js bep --shop <id>`); tanpa `hpp` yang sah, preflight top up selalu BLOKIR. Satu baris `{ "item_id": 111, "hpp": 36000 }` tanpa `model_id` berlaku untuk semua variasi produk itu.
- `tipe_toko` = `Mall` / `Star+` / `Star` / `Non-Star`. API hanya bisa menaikkan ke Mall dan tidak pernah menurunkan isianmu; Star+ tidak terbaca API, jadi isi sendiri. Toko Mall juga mengisi `"mall_sejak": "YYYY-MM-DD"` (awal status Mall, untuk rubrik pemantauan Mall 60 hari) dan tidak diberi saran Star.
- Bawaan 1 gudang. Kalau kirim dari beberapa gudang, jalankan `operasional.js gudang`; bila Multi-Gudang aktif, tenggat dipecah per gudang (`tenggat-kirim --multi-gudang`).
- `admin`/`gox_grup` hanya perlu diisi bila kategori belum dipetakan di `data/tarif.json`.
- `program.pph22` diisi `true` bila PPh 22 masih dipungut (belum upload Surat Pernyataan Omzet).

## Rumus harga

```
Σ%        = admin% + GOX% + Promo XTRA% (+ program lain)
harga/pcs = ceil_100( (target_bersih + 1.250 / qty) / (1 − Σ%) ) − 1      → berakhiran ...99
bersih    = (harga − diskon − voucher/qty) − Σ biaya% (dengan batas Rp per pcs) − 1.250/qty
```

Biaya dihitung dari harga **setelah** diskon/voucher yang ditanggung penjual. GOX dan Promo XTRA punya batas Rp per pcs, jadi skrip mencari harga terendah secara bertahap, bukan hanya memakai rumus tertutup. Penjelasan lengkap dan contoh ada di [references/biaya.md](references/biaya.md).

## Basis pengetahuan

| File | Isi |
|---|---|
| [00-onboarding.md](references/00-onboarding.md) | Langkah analisa pertama |
| [toko-baru.md](references/toko-baru.md) | Calon penjual & toko baru: tahap, 0 → 10 → 100 pesanan, iklan pertama |
| [klasifikasi-fitur.md](references/klasifikasi-fitur.md) | ±150 fitur Seller Centre: label biaya, siapa yang bayar, kegunaan |
| [biaya.md](references/biaya.md) | Semua komponen biaya, rumus harga, contoh |
| [alat-promo.md](references/alat-promo.md) | Alat promo self-serve, aturan tumpuk, jebakan margin |
| [kampanye-subsidi.md](references/kampanye-subsidi.md) | Kampanye besar, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, UMK, kalender |
| [iklan.md](references/iklan.md) | Jenis Iklan Shopee, modal, fase belajar, preflight top up, pengaman ubah |
| [iklan-affiliate-konten.md](references/iklan-affiliate-konten.md) | Iklan, ROAS impas, affiliate, live & video |
| [kesehatan-akun.md](references/kesehatan-akun.md) | Star/Star+/Mall, penalti, metrik, banding |
| [seo-listing.md](references/seo-listing.md) | Ranking pencarian, judul, foto, SSP, Optimasi AI |
| [operasional.md](references/operasional.md) | Pengemasan, cut-off, pickup, retur, stok |
| [edit-produk-ui.md](references/edit-produk-ui.md) | Ubah harga/variasi/foto lewat form UI (dengan izin per item) |
| [strategi.md](references/strategi.md) | Kerangka konsultasi & rencana 72 jam/7/30/90 hari |
| [kategori.md](references/kategori.md) | Playbook per kategori |
| [analisa-pesaing.md](references/analisa-pesaing.md) | Metode analisa pesaing |
| [ritme-kerja.md](references/ritme-kerja.md) | Pengingat & laporan berkala |
| [api-endpoints.md](references/api-endpoints.md) | Registri endpoint Seller Centre |
| [sumber.md](references/sumber.md) | ±120 artikel Edukasi Penjual Shopee + cara memperbarui |

Setiap fakta mencantumkan sumber (nomor artikel edu Shopee) dan tanggal. Tanda **[cek]** berarti fakta itu belum terverifikasi atau sumbernya bertentangan.

## Struktur folder

```
shopee-seller/
├─ SKILL.md            instruksi utama untuk Claude
├─ README.md / README.id.md
├─ data/tarif.json     tarif biaya yang dipakai skrip
├─ references/         basis pengetahuan (17 file)
└─ scripts/
   ├─ laporan.js        laporan harian/mingguan/bulanan + agenda
   ├─ next-actions.js   mesin aturan aksi prioritas (offline)
   ├─ analisa-toko.js   analisa toko (tugas pertama)
   ├─ harga.js          kalkulator harga & verdict
   ├─ promo-cek.js      cek alat promo
   ├─ price-ledger.js   ledger harga (patokan kampanye)
   ├─ kampanye.js  kesehatan.js  operasional.js  insight.js
   ├─ iklan.js  affiliate.js  keuangan.js  pesaing.js
   ├─ fees.js           mesin biaya (fungsi murni)
   ├─ cdp.js            akses browser baca-saja
   ├─ lib-kolektor.js   kerangka kolektor + satuan API
   ├─ lib-analisa.js    penilaian analisa (fungsi murni)
   └─ test.js + tests/  uji offline (data sintetis)
```

Data runtime (di luar skill):

```
<project>/shopee-data/<shop_id>/
├─ profil.json
├─ snapshots/<tanggal>.json
├─ <area>/<tanggal>.json      kesehatan, chat, rating, kampanye, iklan, affiliate, insight, keuangan, operasional, ...
├─ ledger/harga.json
├─ laporan/                   analisa-<tanggal>.md, laporan harian/mingguan/bulanan
└─ pesaing/<tanggal>.csv
```

Lokasinya bisa diubah dengan env `SHOPEE_DATA_DIR`.

## Memperbarui tarif

Saat Shopee mengubah tarif:

1. Buka artikel di [references/sumber.md](references/sumber.md) (ringkasan biaya, admin per kategori, GOX, Promo XTRA).
2. Ubah `data/tarif.json` (persen, `cap`, `as_of`, `sumber`) dan [references/biaya.md](references/biaya.md).
3. Jalankan test (lihat `test.js` di atas) dan sesuaikan bila angka acuannya berubah.

`keuangan.js tarif-sync` memantau artikel tarif dan mengusulkan perubahan; `keuangan.js rekon` membandingkan penghasilan nyata dengan rumus. `tarif.json` memetakan admin semua kategori Shopee lewat jalur kategori lengkap; untuk kategori baru/belum terpetakan, isi `admin`/`gox_grup` di profil atau pakai `--admin`.

## Banyak toko

- Satu profil browser dan satu port per toko (mis. 9222, 9223).
- Selalu jalankan dengan `--shop <shop_id>`; skrip berhenti dengan exit 4 bila yang login adalah toko lain.
- Data tiap toko terpisah di `shopee-data/<shop_id>/`.
- [references/strategi.md](references/strategi.md) memuat aturan anti-kanibalisasi untuk dua toko milik pemilik yang sama.

## Masalah umum

| Gejala | Penyebab / solusi |
|---|---|
| `Browser tidak jalan di port ...` | Browser belum dibuka dengan `--remote-debugging-port`, atau sudah tertutup |
| `Sesi habis` / exit 3 | Login ulang di jendela browser itu |
| `code 60001` / data penjualan kosong | Business Insights belum siap; jalankan setelah ±09:00 WIB |
| `403 csrf` | Cookie `SPC_CDS` tidak ada (belum login) |
| `Persen admin tidak diketahui` | Jalur kategori baru atau salah ketik; pakai jalur lengkap dari Seller Centre, atau isi `admin` dan `gox_grup` di profil |
| Scan pesaing 0 item | Captcha atau halaman login di shopee.co.id; selesaikan di browser, lalu ulangi |

## Keterbatasan

- Endpoint Seller Centre internal dan tidak resmi; bisa berubah tanpa pemberitahuan.
- Isi kemasan di scan pesaing ditebak dari judul (`isi N`, `xN`, `N pcs`), jadi cek manual sebelum memutuskan harga.
- Biaya kemasan tambahan dan ongkir yang ditanggung penjual tidak masuk ke verdict harga (masukkan ke target bersih); biaya iklan dihitung terpisah (`harga.js --roas`, `iklan.js bep`).
- Data tarif kategori dan aturan program sering berubah; fakta berumur > 30 hari atau bertanda [cek] wajib dicek ulang.
- Hanya Shopee Indonesia.

## Kontribusi

Perbaikan tarif, pemetaan kategori baru, endpoint, dan koreksi fakta sangat diterima. Sertakan sumber (URL artikel edu Shopee + tanggal) dan jalankan test. **Jangan pernah** menyertakan data toko, cookie, shop_id, atau HPP di commit.
