# Onboarding: analisa toko pertama kali

**Langkah pertama selalu analisa toko**, lalu **laporan harian pertama**: setelah skill dipasang, untuk toko baru, dan bila laporan analisa terakhir > 7 hari — sebelum saran apa pun (harga, promo, iklan, edit produk). Urutan: browser (§1) → `analisa-toko.js` (§2) → profil (§3) → `laporan.js harian` (§4) → sampaikan hasil (§5) → ritme (§6).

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
| `produk[].target` | uang bersih per pcs yang ingin diterima (HPP + untung) | wajib untuk verdict harga/promo |
| `produk[].qty` | min. beli per pesanan | biaya proses Rp1.250 dibagi qty |
| `produk[].admin`, `gox_grup` | isi bila kategori belum dipetakan di `data/tarif.json` | cek Kalkulator Biaya SC |
| `program.pph22` | true bila PPh 22 0,5% masih dipungut | false bila Surat Pernyataan Omzet sudah diupload |
| `program.umk` | true bila insentif UMK 50% admin aktif | |
| `program.iklan_gox` | true bila biaya iklan bersih ≥ 4% penjualan 30 hari | tarif GOX lebih rendah |
| `kata_kunci` (opsional) | daftar kata kunci pencarian produk utama, mis. `["kaos polos", "kaos katun"]` | dipakai `laporan.js mingguan` untuk `pesaing.js` (maks 10) |
| anggaran iklan, kapasitas packing/hari, siapa membalas chat | konteks strategi | simpan di `catatan` |

Lalu `node <skill>/scripts/harga.js --profil shopee-data/<id>/profil.json` untuk tabel harga vs target.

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
1. **Status toko** dalam 3–5 baris (penjualan 30 hari, tren 7 hari, konversi, kesehatan/Star).
2. **Aksi MERAH** dari laporan harian (tenggat hari ini, risiko penalti/Star, stok 0 live, harga di bawah target) — masing-masing dengan aksi, label biaya, dan siapa yang mengerjakan.
3. **3 peluang tercepat** urut tuas: gratis → subsidi → komisi → berbayar ([strategi.md](strategi.md), [klasifikasi-fitur.md](klasifikasi-fitur.md)).
4. **Pesaing** untuk 2–3 produk utama (`pesaing.js`).
5. **Pertanyaan** yang menghalangi keputusan (target, anggaran, kapasitas, kata kunci).
6. Usulan ritme laporan ([ritme-kerja.md](ritme-kerja.md)).

## 6. Setelah onboarding

- Harian `laporan.js harian`, Senin `laporan.js mingguan` (ikut menjalankan ulang `analisa-toko.js` → Aturan 0 tetap ≤ 7 hari), tgl 1 `laporan.js bulanan`; jadwal lengkap di [ritme-kerja.md](ritme-kerja.md).
- Simpan keputusan penting user (target, anggaran, program yang diikuti) di `profil.json` → `catatan`.
