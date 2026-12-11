# Onboarding: analisa toko pertama kali

**Langkah pertama selalu analisa toko**, lalu **laporan harian pertama**: setelah skill dipasang, untuk toko baru, dan bila laporan analisa terakhir > 7 hari — sebelum saran apa pun (harga, promo, iklan, edit produk). Urutan: cabang (§0) → browser (§1) → `analisa-toko.js` (§2) → profil (§3) → `laporan.js harian` (§4) → sampaikan hasil (§5) → ritme (§6).

## 0. Tanya dulu: sudah punya toko Shopee?

- **Belum** (calon penjual) atau belum bisa login Seller Centre → **berhenti di sini**: tidak ada yang dianalisa. Konsultasi dari [toko-baru.md](toko-baru.md) §2 (syarat, biaya, pilihan produk, harga awal dengan `harga.js` offline). Pembuatan akun, verifikasi KTP/rekening dilakukan user sendiri.
- **Sudah** → lanjut §1, walau toko baru dan belum ada pesanan (analisa cepat karena katalog kecil; hasilnya menentukan tahap toko).
- **Sudah, tetapi browser tidak tersedia atau ditolak user** → jangan paksa §1; pilih §0.1 (ada snapshot) atau §0.2 (tidak ada snapshot).

### 0.1 Toko ada, tanpa browser, ada snapshot ≤ 7 hari

```bash
node <skill>/scripts/analisa-toko.js --dari-snapshot shopee-data/<shop_id>/snapshots/<tgl>.json [--tulis] [--sekarang <ISO>]
```
- Tanpa `--tulis`: laporan ke stdout saja. Dengan `--tulis`: juga disimpan ke `<SHOPEE_DATA_DIR>/<shop_id>/laporan/analisa-<tgl hari ini>.md`. Snapshot > 7 hari (atau tanpa tanggal) ditolak `--tulis` → minta data baru.
- Keluaran stdout di sesi yang sama **sudah memenuhi Aturan 0**, dengan syarat **tanggal snapshot disebut di jawaban** (baris "Data per …" di laporan). Label BASI (> 24 jam) di laporan tetap disampaikan.
- Lanjut offline: `laporan.js harian --shop <id> --offline` / `next-actions.js --shop <id>`.

### 0.2 Toko ada, tanpa browser/data, tanpa snapshot

Ini **bukan** calon penjual: tokonya ada, hanya datanya tidak terbaca. Jangan menawarkan browser lagi bila user sudah menolak.
1. Hitung umum dengan `harga.js` memakai asumsi tertulis (kategori, tipe toko, target/HPP yang disebut user), mis. `harga.js --kategori "L1 > L2 > L3" --qty 1 --target <Rp>`.
2. Tampilkan 3 kombinasi program: **tanpa program**, **GOX**, **GOX + Promo XTRA** (harga & bersih per pcs masing-masing).
3. Tanyakan (maks. sekali, ringkas): kategori L1 > L2 > L3, tipe toko (Non-Star/Star/Star+/Mall), program aktif, status PPh 22, laba minimal per pcs.
4. Beri rekomendasi **bersyarat** ("bila toko Star + GOX, harga minimal Rp …"). Tulis bahwa saran spesifik toko menunggu data (snapshot atau browser kapan pun user siap).
- Tanyakan juga sekali: **toko Mall / Star / Star+ / biasa?** dan **kirim dari berapa gudang?** Jawabannya dicocokkan dengan hasil analisa (§3).

## 1. Siapkan browser yang sudah login

Skrip membaca Seller Centre lewat browser Chromium (Edge/Chrome) yang dibuka dengan port debugging. **Satu toko = satu profil browser = satu port** (mis. 9222, 9223, …). Profil disimpan di folder project (mis. `.browser-profiles/toko1`), bukan di folder skill.

Windows (PowerShell):
```powershell
$b = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"   # Chrome: "C:\Program Files\Google\Chrome\Application\chrome.exe"
Start-Process $b -ArgumentList '--user-data-dir="<folder-project>\.browser-profiles\toko1"','--remote-debugging-port=9222','--disk-cache-size=104857600','--no-first-run','--no-default-browser-check','https://seller.shopee.co.id/'
```

macOS:
```bash
open -na "Google Chrome" --args --user-data-dir="$PWD/.browser-profiles/toko1" --remote-debugging-port=9222 --no-first-run --no-default-browser-check https://seller.shopee.co.id/
# Edge: open -na "Microsoft Edge" --args ...
```

Linux:
```bash
google-chrome --user-data-dir="$PWD/.browser-profiles/toko1" --remote-debugging-port=9222 --no-first-run --no-default-browser-check https://seller.shopee.co.id/ &
# atau: chromium / microsoft-edge dengan argumen yang sama
```

- User login sendiri di jendela itu (termasuk OTP/captcha). Login tersimpan di profil untuk run berikutnya.
- Cek: `curl http://127.0.0.1:9222/json/version` (Windows: `Invoke-RestMethod http://127.0.0.1:9222/json/version`).
- Browser bawaan agen/otomasi sering kena captcha Shopee — pakai browser asli dengan profil terpisah. Jangan pasang ekstensi di profil ini.
- Port yang dipakai project lain (bukan Shopee) masukkan ke env `SHOPEE_FORBIDDEN_PORTS="9333"` agar skrip menolak menyentuhnya.
- Jangan pernah mengisi password/OTP untuk user.

## 2. Kenali toko

```bash
node <skill>/scripts/analisa-toko.js --port 9222
```

Run pertama tanpa `--shop` untuk mengetahui shop_id. Run berikutnya selalu pakai `--shop <shop_id>` supaya tidak salah toko.

**Registri toko** `shopee-data/toko.json` (diisi otomatis oleh `guard()` pada run pertama dengan `--shop <shop_id>` di port yang belum tercatat; bisa juga ditulis manual):
```json
{ "123456789": { "port": 9222, "label": "Toko A" }, "987654321": { "port": 9223, "label": "Toko B" } }
```
- Kunci = shop_id (identitas tetap; nama toko bisa diganti dan bisa mirip antartoko). Port tercatat milik toko lain dari yang sedang login → skrip berhenti (exit 4).
- Periksa isinya bersama user setelah run pertama tiap toko; catat juga di CLAUDE.md project bila perlu. File ini data toko: jangan di-commit ke repo publik.

Hasil:
- `shopee-data/<shop_id>/laporan/analisa-<tanggal>.md` — laporan lengkap + temuan MERAH/KUNING.
- `shopee-data/<shop_id>/profil.json` — program aktif + semua produk/variasi dengan kategori, harga, ukuran (biasa/khusus).
- `shopee-data/<shop_id>/snapshots/<tanggal>.json` — data mentah untuk perbandingan berikutnya.

Data Business Insights baru lengkap setelah ±09:00 WIB; sebelum itu sebagian metrik bisa kosong.

## 3. Lengkapi profil bersama user

Tanyakan dan isi di `profil.json` (jangan menebak):

| Field | Arti | Catatan |
|---|---|---|
| `tipe_toko` | `Mall` / `Star+` / `Star` / `Non-Star` — konfirmasi baris "Tipe toko" di laporan | API hanya bisa menaikkan ke Mall, tidak pernah menurunkan isian user. Mall belum terdeteksi → isi `"Mall"`. Star+ tidak terbaca API → isi `"Star+"` bila ya |
| `mall_sejak` (Mall saja) | tanggal mulai status Mall, `"YYYY-MM-DD"` | rubrik pemantauan Mall 60 hari pertama jadi MERAH; tanpa field ini hanya KUNING ([kesehatan-akun.md](kesehatan-akun.md) §1.3) |
| `produk[].target` | uang bersih per pcs yang ingin diterima (HPP + untung) | wajib untuk verdict harga/promo |
| `produk[].hpp` | modal per pcs (Rp) termasuk kemasan; angka atau teks `"13.000"` | wajib untuk BEP iklan: tanpa hpp sah, `iklan.js preflight` selalu BLOKIR. Satu baris `{ "item_id": <id>, "hpp": 13000 }` tanpa `model_id` berlaku untuk semua variasi. Cek: `iklan.js bep --shop <id>` |
| `produk[].qty` | min. beli per pesanan | biaya proses Rp1.250 dibagi qty |
| `produk[].admin`, `gox_grup` | isi bila kategori belum dipetakan di `data/tarif.json` | cek Kalkulator Biaya SC |
| `program.pph22` | true bila PPh 22 0,5% masih dipungut | false bila Surat Pernyataan Omzet sudah diupload |
| `program.umk` | true bila insentif UMK 50% admin aktif | |
| `program.iklan_gox` | true bila biaya iklan bersih ≥ 4% penjualan 30 hari | tarif GOX lebih rendah |
| `kata_kunci` (opsional) | daftar kata kunci pencarian produk utama, mis. `["kaos polos", "kaos katun"]` | dipakai `laporan.js mingguan` untuk `pesaing.js` (maks 10) |
| anggaran iklan, kapasitas packing/hari, siapa membalas chat | konteks strategi | simpan di `catatan` |

Lalu `node <skill>/scripts/harga.js --profil shopee-data/<id>/profil.json` untuk tabel harga vs target.

**Gudang:** bila user mengirim dari > 1 alamat/gudang atau memakai Dikelola Shopee, jalankan `node <skill>/scripts/operasional.js gudang --port <p> --shop <id>`. Multi-Gudang aktif → tenggat kirim dibaca per gudang (`operasional.js tenggat-kirim --multi-gudang`; `next-actions.js` otomatis memakai snapshot `gudang`). 1 gudang → lewati.

## 4. Laporan harian pertama

```bash
node <skill>/scripts/laporan.js harian --shop <shop_id> --port 9222
```

Menjalankan kolektor ringan berurutan (alarm, tenggat kirim, kesehatan/Star, chat, tenggat kampanye, iklan bila ada tanda iklan, ledger harga), masing-masing di tab sendiri dengan guard shop_id dan jeda ≥ 3 detik, lalu `next-actions.js` atas semua snapshot. Hasil: `shopee-data/<shop_id>/laporan/harian-<tanggal>.md` berisi status pengumpulan, ringkasan, **3–5 aksi prioritas** (label biaya, nilai, menu SC, skrip, izin), dan agenda 3 hari.

- Beban: alarm + tenggat kirim + kesehatan + chat ±50 request (uji 11-12-2026, termasuk tab & guard), kampanye ±40, iklan bervariasi; batas bawaan 150. Batasi dengan `--maks-request <n>` atau `--hanya alarm,kesehatan,...`; captcha/login/429 → semua langkah browser sisanya dihentikan (exit 3/5), minta user menyelesaikan dulu.
- Tanpa browser (atau untuk menyusun ulang): `laporan.js harian --shop <id> --offline`.
- "Data belum dikumpulkan: …" di akhir daftar aksi = area yang belum punya snapshot; jalankan perintah yang disebut bila area itu relevan (mis. `insight.js promo-audit` sebelum saran promo).

## 5. Sampaikan hasil

Format jawaban ke user:
1. **Status toko** dalam 3–5 baris: **tipe toko** dan **tahap toko** (baris "Tipe toko" / "Tahap toko" di laporan analisa), penjualan 30 hari, tren 7 hari, konversi, kesehatan (Star untuk non-Mall; rubrik Mall untuk Mall — jangan saran Star ke toko Mall).
   - Tahap `nol`/`awal`/`tumbuh` → saran dari [toko-baru.md](toko-baru.md) §3–5 (bukan tren/baseline). Tahap `sepi` = toko lama yang anjlok → diagnosa penurunan [strategi.md](strategi.md) §2.
2. **Aksi MERAH** dari laporan harian (tenggat hari ini, risiko penalti/Star, stok 0 live, harga di bawah target) — masing-masing dengan aksi, label biaya, dan siapa yang mengerjakan.
3. **3 peluang tercepat** urut tuas: gratis → subsidi → komisi → berbayar ([strategi.md](strategi.md), [klasifikasi-fitur.md](klasifikasi-fitur.md)).
4. **Pesaing** untuk 2–3 produk utama (`pesaing.js`).
5. **Pertanyaan** yang menghalangi keputusan (target, anggaran, kapasitas, kata kunci).
6. Usulan ritme laporan ([ritme-kerja.md](ritme-kerja.md)).

## 6. Setelah onboarding

- Harian `laporan.js harian`, Senin `laporan.js mingguan` (ikut menjalankan ulang `analisa-toko.js` → Aturan 0 tetap ≤ 7 hari), tgl 1 `laporan.js bulanan`; jadwal lengkap di [ritme-kerja.md](ritme-kerja.md). Ritme toko baru ([ritme-kerja.md](ritme-kerja.md) §1.6) hanya untuk tahap nol/awal/tumbuh, **bukan** untuk tahap sepi.
- Simpan keputusan penting user (target, anggaran, program yang diikuti) di `profil.json` → `catatan`.
