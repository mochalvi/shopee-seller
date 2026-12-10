# Edit Produk lewat UI Seller Centre (harga, variasi, grosir, foto)

as_of: 2026-12-10 · Sumber: pelajaran lapangan saat mengubah listing nyata (sudah digeneralisasi) + edu yang dirujuk per poin.
Tanda **[cek]** = selektor/teks UI bisa berubah sewaktu-waktu; cocokkan dengan layar sebelum klik.

---

## 1. Kenapa lewat UI

- Endpoint tulis produk (`create_product_info`, `update_product_info`, dsb.) **diblokir untuk otomasi**: `fetch` langsung gagal oleh hook keamanan Shopee, dan mengakali hook itu (XHR buatan, token salinan) = membobol proteksi → **dilarang**.
- Jalan yang sah: form Seller Centre yang sama dipakai manusia (`/portal/product/<id>` untuk edit, `/portal/product/new` untuk baru), digerakkan lewat CDP: klik koordinat/elemen + `Input.insertText`.
- `api()` di `cdp.js` sengaja baca-saja (guard menolak path tulis, exit 6). Jangan menambah pengecualian untuk endpoint mutasi.

## 2. Urutan aman (wajib, per produk)

1. **Izin user per item**: tulis ringkas lalu tunggu "ya": `shop_id · item_id · nama · field · nilai lama → nilai baru` (harga per variasi, stok, grosir, foto mana diganti). Satu izin = satu daftar itu saja.
2. **Tab sendiri**: buka tab baru (`PUT /json/new`), jangan menempel ke "tab shopee pertama" (bisa tab toko lain / agen lain). Port terlarang (`SHOPEE_FORBIDDEN_PORTS`) tidak disentuh.
3. **Cocokkan shop_id** di tab itu (`guard(tab, shopId)`), bukan nama toko.
4. **Baca nilai lama** via `GET /api/v3/product/get_product_info?product_id=<id>&is_draft=false` dan simpan ke `shopee-data/<shop_id>/` (bukti + jalan pulang).
5. Buka `https://seller.shopee.co.id/portal/product/<id>`, tunggu form + isian AI selesai (±5–10 detik).
6. Ubah field sesuai izin saja. Periksa jebakan §3.
7. Klik **Update** (bukan Simpan & Arsipkan). Tangani dialog yang muncul; dialog yang mengubah status (tayang tanpa SSP, hapus listing) → berhenti, tanya user.
8. **Verifikasi** dengan `get_product_info` lagi: bandingkan tiap field dengan nilai baru yang diizinkan, dan field lain tidak berubah (model_id, atribut, berat, SSP).
9. **Tutup tab** (`/json/close/<id>`). Laporkan: apa yang berubah, di mana, hasil verifikasi.

### Aturan skrip ad-hoc
- Wajib `guard()` sebelum aksi apa pun dan wajib tab sendiri (pola `openPage()`); tutup tab di `finally`.
- **Dilarang** memanggil API mutasi langsung (fetch/XHR ke endpoint tulis), memalsukan header/token, atau menonaktifkan guard.
- Simpan skrip ad-hoc di folder kerja project (bukan folder skill); tidak menyimpan cookie/token ke disk.
- Satu produk per run; berhenti di error pertama, jangan coba ulang membabi buta.

## 3. Jebakan form

| Jebakan | Gejala | Cara aman |
|---|---|---|
| **Input harga tertukar dengan input opsi variasi** | Mengetik harga ke "input pertama yang cocok" malah mengganti nama opsi (mis. "1 pcs" jadi "12999") | Cari input lewat **nilai lama** di sel tabel variasi (baris opsi × kolom Harga), fokus, pilih semua, `insertText`. Jangan mengandalkan urutan input |
| **Atribut diisi AI otomatis** | Beberapa detik setelah load, atribut terisi sembarangan (rasa, "Mystery Box: Ya", klaim kesehatan) | Buka "Tampilkan lebih banyak", periksa semua atribut, kosongkan yang salah sebelum Update (`seo-listing.md` §4) |
| **Produk Berbahaya** | Simpan gagal / kategori kirim salah | Pastikan pilihan eksplisit (umumnya "Tidak") sesuai isi produk |
| "Berat" vs "Berat Produk" | Dua field mirip: berat kirim vs atribut | Cocokkan label persis |
| Jasa kirim tidak cocok berat | Simpan gagal untuk produk berat (mis. ambil di tempat maks ±3 kg, Same Day ada batas berat) [cek] | Matikan jasa kirim yang tidak muat, setelah izin user |
| Dialog SSP | Mengubah nama/deskripsi/atribut produk ber-SSP → "Info Tidak Sesuai dengan Standar Produk" | Pilihan bisa membuat produk tayang tanpa SSP → tanya user (§6) |
| Produk dalam promo | Harga/grosir terkunci selama promo/Mode Libur | Ubah setelah promo berakhir atau keluarkan dari promo (izin user) |

## 4. Ganti foto

Aturan file: maks **9 foto**, ≤ **2 MB**, rasio **1:1** disarankan **1024×1024 px** (SSP mensyaratkan 1:1 penuh). Detail isi foto: `seo-listing.md` §3.

Langkah (dicek 10-12-2026, [cek]):
1. Hover foto di galeri → popover **Ubah dengan AI / Ubah / Preview / Delete**. Hapus foto lama yang diganti (Delete) bila slot penuh.
2. Upload banyak file sekaligus lewat **`input[type=file]` pertama** di galeri (atribut `multiple`) dengan `DOM.setFileInputFiles`.
3. Muncul modal **"Pembuat Foto AI"** (kadang didahului tip "Lanjut") → klik **"Terapkan ke Produk (N)"**; N harus = jumlah file.
4. **Cover Produk mengikuti foto pertama** → atur urutan agar cover yang diinginkan di posisi 1.
5. Update → verifikasi `images` di `get_product_info` (jumlah & urutan).

Gambar promosi harga (angka, harga coret, tabel grosir): ikuti `seo-listing.md` §3.1 dan tunjukkan draf ke user sebelum dipasang.

## 5. Variasi

- **Hapus satu opsi**: ikon tong sampah di opsi itu (`.options-item-btn` [cek]). Opsi lain **mempertahankan model_id** dan tautan SSP → riwayat penjualan/ulasan per variasi aman. Jangan menghapus lalu membuat ulang seluruh tipe variasi (model_id baru).
- Menambah opsi = model baru (stok/harga diisi dari nol).
- Harga/stok massal: "Terapkan Ke Semua" lalu koreksi per baris lewat nilai lama (§3).
- Maks 2 tipe variasi; nama tipe dari dropdown Shopee lebih baik untuk pencarian.

## 6. Harga grosir (edu 5431)

- Hanya bisa bila **semua variasi berharga sama**; disembunyikan saat produk ikut **Paket Diskon / Kombo Hemat**; terkunci saat promo/Mode Libur.
- Tingkat: tingkat berikutnya **min otomatis = maks sebelumnya + 1**; maks tingkat terakhir boleh **9999**.
- Harga tiap tingkat dihitung dari target bersih per pcs dengan biaya proses dibagi qty minimum tingkat itu (`alat-promo.md` §3.4). Rencana skrip: `harga.js --grosir 5,10,20`.
- Contoh generik (min. beli 1): tingkat 5–9, 10–19, 20–9999.

## 7. Standar Produk Shopee (SSP)

- Produk lama tidak bisa langsung "ditempeli" SSP; "Upload dan Terapkan" dari katalog membuka form produk **baru**. Produk serupa yang sudah ada harus dihapus (arsip tidak cukup) → aksi tak bisa dibatalkan, izin user eksplisit.
- Mengubah nama/deskripsi/min. beli/atribut setelah SSP bisa melepas SSP diam-diam → cek `ssp_id` di `search_product_list` setelah Update.
- Saran SSP sering salah (kategori/merek keliru) → cek kategori, merek, variasi sebelum menerapkan. Detail kriteria: `seo-listing.md` §5.

## 8. Checklist sebelum lapor "selesai"
- [ ] Izin user tercatat (shop_id, item, nilai lama → baru).
- [ ] Tab sendiri, shop_id cocok, tab ditutup.
- [ ] Nilai lama disimpan; nilai baru terverifikasi via `get_product_info`.
- [ ] Atribut AI, Produk Berbahaya, berat, jasa kirim, SSP tidak berubah tanpa izin.
- [ ] Harga baru ≥ harga minimum (`harga.js`) dan tidak melanggar beku harga kampanye (`kampanye-subsidi.md` §2).
