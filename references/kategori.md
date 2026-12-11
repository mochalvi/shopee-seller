# Playbook per Kategori (Shopee Indonesia: Non-Star, Star, Star+, Mall)

as_of: 2026-12-11 · Biaya admin: edu 15965 (16-11-2026), **Non-Star = Star = Star+**; Mall memakai tabel admin sendiri (tidak selalu lebih mahal, lihat `biaya.md` §Mall) + biaya pembayaran 1,8% (maks Rp50rb/qty, edu 6756). Grup GOX: edu 7216 (03-12-2026) & 27684 (01-12-2026), tarif baru berlaku non-Mall **1-12-2026**, Mall 1-1-2027. Angka "Admin"/"Total %" di §1 = **Non-Mall**; toko Mall baca §10.
Tabel resmi memakai sel rowspan → beberapa subkategori bisa salah baca; **selalu verifikasi di Kalkulator Biaya SC** sebelum menetapkan harga. Margin tipikal = sumber sekunder (blog alat penjual), keyakinan **rendah**.
**Definisi "Margin tipikal"**: laba setelah potongan platform (admin, GOX, Promo XTRA, proses), dalam **% dari harga jual**, **sebelum** iklan dan komisi affiliate [cek]. "Tipis" ≈ ≤5%. Karena margin ini dihitung **sebelum** komisi, `affiliate.js komisi --kategori --hpp` hanya memakainya sebagai **patokan informatif** (catatan tarif maks aman, batas bawah rentang; "Tipis" = 5%, "Tinggi"/"Sedang"/"Bervariasi" = tanpa angka), tidak memengaruhi keputusan. Laba minimum yang benar-benar harus tersisa sesudah komisi ditanyakan ke user (`--laba-min`) [cek].

---

## 0. Aturan lintas kategori

| Aturan | Detail |
|---|---|
| Struktur biaya | Admin% + GOX% (bila ikut) + Promo XTRA 4,5% (bila ikut, maks Rp60rb/qty) + Live/Video XTRA (pesanan kanal itu) + **Rp1.250/pesanan**. Semua % dari harga setelah diskon/voucher penjual |
| Tarif GOX grup (biasa / khusus) | A 1,5/3,5 · B 5,0/7,0 · C 6,5/8,5 · D 8,5/10,5 · E 9,0/11,0 · F 9,5/11,5 · G 10,5/12,5 · H 11,0/13,0; maks Rp60rb (biasa) / Rp80rb (khusus) per qty |
| **Ukuran khusus** | Berat ≥5 kg **ATAU** salah satu sisi ≥60 cm **ATAU** volume ≥20.000 cm³ → ukur dimensi riil (karton ringan pun bisa kena); jangan memalsukan dimensi |
| SKU murah | Harga satuan < Rp20.000 → wajib min. beli ≥2, Harga Grosir, atau paket (Rp1.250 > 6% harga) |
| Cap per qty | Cap GOX/Promo XTRA hanya berpengaruh pada barang mahal (±Rp630rb–1,3 jt ke atas) → % efektif elektronik mahal lebih kecil |
| Garansi 100% Ori (edu 6840) | Gratis; rating toko >4,5, produk bermerek; **tidak untuk repack/share-in-jar, tanpa merek, tanpa BPOM, barang bekas** |
| Produk lokal | Insentif 50% admin UMK (bukan pangan olahan siap saji & elektronik) dan program Pilih Lokal → lihat `kampanye-subsidi.md` §5 |
| Live/Video | Voucher Live/Video tidak berlaku untuk "Minyak & Bahan Pokok Lainnya", susu formula, alkohol, tisu, kompor/regulator gas (edu 19113, 26724) |

Data pasar FMCG online H1 2026 (Compas via media, sekunder): F&B +52% YoY (Shopee ±59% pangsa F&B), minyak goreng +123%, mi instan & pasta +91%, gula +79%, homecare +78%, ibu & bayi nilai +18,7% tapi volume +3,6%. Toko non-official memegang ±77% transaksi F&B → reseller masih punya ruang.

---

## 1. Tabel ringkas

| Kategori | Admin | GOX grup | Total % (admin + GOX biasa + Promo XTRA) | Margin tipikal (sekunder) | Tuas terbaik |
|---|---|---|---|---|---|
| Mi instan (Makanan Instan) | 9,00% | F | ~23,0% | Tipis | Min. beli/grosir, paket 5/10/20, karton |
| Susu & olahan (UHT, SKM, bubuk, yoghurt) | 8,25% | F | ~22,25% | Tipis | Paket ×6/×10, kombo add-on, Co-Fund |
| Minyak, gula, garam, bumbu, beras, tepung | 6,75% | F (≥5 kg khusus 11,5) | ~20,75% (khusus ~22,75%) | Tipis | Karton/2 pouch, kombo utama, konversi |
| Telur | 6,50% | F | ~20,5% | Tipis | Lokal/instan saja |
| Makanan ringan | 10,00% | F | ~24,0% | Sedang | Paket mix, hampers, Live/Video |
| Minuman, permen, cokelat, hampers | 9,50% | F | ~23,5% | Sedang | Paket, hampers musiman |
| Makanan beku & segar | 6,75% | F | ~20,75% | Sedang | Hanya bila bisa kirim instan/sameday |
| Ibu & bayi – popok | 9,00% | E [cek] | ~22,5% | Tipis | Karton/pack besar, grosir, repeat |
| Ibu & bayi – susu formula & makanan bayi | 6,75% | E [cek] | ~20,25% | Tipis | **Hanya harga dasar** (lihat §3) |
| Mainan bayi | 8,25–10,0% | H | ~23,75–25,5% | Sedang | Video, Live |
| HP & tablet | 5,25% | A | ~11,25% | 5–8% | SPayLater, tanggal kembar, garansi resmi |
| Aksesoris HP | 10,00% | D | ~23,0% | Tinggi | Paket (casing + pelindung layar), FS, min. beli |
| Elektronik rumah tangga kecil | 5,25% | D | ~18,25% | 5–8% | Video demo, SPayLater, iklan pencarian |
| AC / mesin cuci / kipas | 6,50% | D (sering khusus) | ~19,5–21,5% | Tipis | Ukuran khusus, instalasi, SPayLater |
| Laptop / monitor / komponen PC | 6,75% (desktop 5,25) | A / B | ~12,75–16,25% | Tipis | Garansi, spesifikasi lengkap |
| Pakaian wanita | 8,25% | E | ~21,75% | Laba 18–25% | Live/Video, affiliate, paket mix & match |
| Pakaian pria | 8,25% | F | ~22,25% | Sama | Sama |
| Sepatu | 9,00% | G | ~24,0% | Sama | Live try-on, tabel ukuran |
| Tas, jam tangan, aksesoris rambut | 9–10% | H | ~24,5–25,5% | Sama | Video, affiliate |
| Fashion muslim | 8,25% (sub olahraga/renang 10%) | E | ~21,75% | Sama | Ramadan, Live |
| Logam mulia & perhiasan | 4,25% | C | ~15,25% | Tipis | Kepercayaan, sertifikat |
| Kecantikan & perawatan | 8,25% | E | ~21,75% | Laba 15–20% | Affiliate & Live, sampel, 100% Ori |
| Rumah tangga – dapur & makan | ±10,0% [cek] | E | ~23,5% | Laba 12–18% | Paket set, video penggunaan |
| Rumah tangga – perawatan rumah (detergen, pembersih, pel, ember) | 9–10% | H | ~24,5–25,5% | Tipis | Refill/karton, repeat |
| Furniture, lampu | 9,5–10% | F | ~23,5–24% | Sedang | Ukuran khusus, foto ruang |
| Otomotif – aksesoris mobil/motor | 2,50% | [cek] | – | Bervariasi | Kompatibilitas jelas, video |
| Otomotif – oli / suku cadang | 8,25% / 9,5% [cek] | [cek] | – | Bervariasi | Nomor part, kompatibilitas |

Total di atas tanpa Rp1.250, iklan, komisi, Live/Video XTRA. Toko tanpa Promo XTRA: kurangi 4,5 poin.

---

## 2. Sembako / FMCG (mi instan, susu, minyak & bahan pokok)

Karakter: produk identik antar toko, harga sangat transparan, margin distribusi tipis vs total potongan 20–25%, pembelian rutin bulanan, barang berat. Pesaing: Mall/official (harga beli lebih murah), kanal belanja instan 1 jam milik supermarket (merebut eceran mendesak), reseller grosir.

Urutan tuas:
1. **Harga per unit + min. beli / Harga Grosir bertingkat** (mis. 1–4, 5–9, ≥10). Grosir butuh semua variasi berharga sama → pisah listing bila beda harga.
2. **Paket Diskon bertingkat / Kombo Hemat / Hadiah Min. Belanja** → AOV naik, Rp1.250 terbagi. Waspadai tumpuk dengan Promo Toko.
3. **Listing karton/dus terpisah** (bukan variasi): beda grup ukuran, beda berat, pembeli stok mencari "1 dus/karton". Ukur dimensi (≥20.000 cm³ = khusus).
4. **GOX + Promo XTRA** bila margin muat: voucher ongkir pemicu utama checkout barang berat; Promo XTRA membuka kampanye besar & Co-Fund 50%.
5. **GHT & kampanye** (Serbu Rabu, VIP, double date) untuk 1–3 SKU penarik trafik, dengan guard.
6. **Garansi 100% Ori** untuk produk bermerek kemasan pabrik (rating >4,5).
7. **Repeat**: Voucher Ikuti Toko → Pembeli Terpilih → Broadcast Pengingat Pembelian Berulang (siklus 2–4 minggu).
8. Iklan hanya untuk SKU dengan ROAS_BEP wajar (sembako sering BEP >12). Affiliate 8–10% rekomendasi Shopee hampir mustahil kecuali paket bernilai besar/hampers.
9. Musim: Ramadan–Lebaran (hampers, biskuit, minyak, gula), gajian, double date. Siapkan stok karton & paket hampers ≥2 minggu sebelum puncak.

Jebakan:
- Minyak & bahan pokok: **tidak dapat voucher Live/Video**; ≥5 kg → GOX 11,5%; Promo Ongkir Toko pada barang berat cepat menghabiskan margin.
- Susu UHT/SKM: margin hampir tidak muat diskon penjual → pakai Co-Fund / paket, jangan diskon langsung; jangan iklankan bila harga di atas median pasar.
- Mi instan: Rp1.250 memakan ±20%+ pada eceran qty 1; voucher berulang pada paket besar bisa terdeteksi "aktivitas tidak wajar" → wajib batas per pembeli.
- Repack/curah tanpa merek: tidak bisa 100% Ori; perhatikan izin edar pangan (PIRT/BPOM) [cek kebijakan Shopee].
- Produk dengan nama varian "bubble wrap/kardus" bisa ditolak di Serbu Rabu (larangan produk kemasan tambahan) [cek].
- Status "pangan olahan siap saji" untuk mi instan pada insentif UMK [cek].

---

## 3. Ibu & bayi

- Popok & kebutuhan rutin: perlakukan seperti sembako (pack besar/karton, grosir, repeat bulanan).
- **Susu formula bayi & pengganti ASI — PP 28/2024 Ps. 33**: dilarang diskon, potongan harga, hadiah, promosi silang/bundling. Shopee juga melarang susu formula diiklankan; voucher Live/Video tidak berlaku. Aturan skill: **tanpa Promo Toko, Paket, Kombo, voucher, hadiah, Nominasi Pintar, kampanye, iklan, affiliate**; hapus kata "PROMO" dari judul. Pelanggaran bisa poin (1–2) [cek]. Andalkan harga dasar, stok, kecepatan kirim, 100% Ori. Apakah voucher Promo XTRA (dibiayai Shopee) pada SKU ini melanggar: [cek] → default keluarkan SKU dari program yang bisa memberi diskon.
- Susu pertumbuhan anak/dewasa ≠ susu formula bayi; cek kategori yang tercatat di SC (kategori menentukan admin & aturan).
- Grup GOX ibu & bayi: E 9,0% (edu 7216 per subkategori) vs "umumnya D 8,5%" [cek] → default **E** (lebih aman untuk margin). Mainan bayi H.
- Pasar: nilai naik tapi volume nyaris datar → persaingan harga ketat.

## 4. Otomotif & barang bekas
- Badge Star melarang **barang bekas tanpa keterangan** dan klaim "ORI/original/100% asli" di judul; perbaiki sebelum batas mingguan (Minggu 23:59) [cek].
- Barang bekas: tulis "bekas" + kondisi jelas, foto cacat, video packing; tidak boleh FS Toko & 100% Ori; pertimbangkan asuransi pengiriman (retur barang pecah sering ditolak bandingnya).
- Cantumkan kompatibilitas/nomor part untuk menekan retur.
- Katalog campur (sembako + otomotif + elektronik) mengacaukan sinyal kategori toko, iklan, dan relevansi promo → idealnya toko terpisah atau fokus satu kategori.

## 5. Elektronik & HP
- Admin & GOX terendah (HP/tablet 5,25% + grup A 1,5%), tapi margin juga paling tipis; cap per qty menurunkan % efektif barang mahal → Promo XTRA relatif lebih murah di barang >Rp1,3 jt.
- Tuas: SPayLater 0% (biaya penjual 2,5% tenor 3 bln / 4% tenor 6 bln, hanya pesanan SPayLater), tanggal kembar, garansi resmi, iklan pencarian, affiliate 2–4% (aksesoris 4–6%).
- VIP: porsi penjual elektronik kecil (0,6–2%). FS Shopee: cukup 2% di bawah terendah 14 hari; FS Toko diskon ≥1%.
- Aksesoris HP (10% + D): produk murah → paket & min. beli wajib.
- Elektronik dalam negeri tidak dapat insentif 50% admin UMK.

## 6. Fashion
- Margin cukup untuk iklan, affiliate 8–10%, dan Live/Video XTRA (2–3%). Kategori favorit Live.
- Tuas: Live & Video (try-on), affiliate + sampel, voucher Promo XTRA fashion 12–20% & Beli 2 Gratis 1 tiap Rabu, Paket mix & match, tabel ukuran, foto model. Super Fashion Day tgl 30, Cuci Gudang (produk tanpa penjualan 30 hari, diskon ≥15–50%).
- Jebakan: retur ukuran (Bebas Pengembalian: ongkir retur berubah pikiran ditanggung Shopee [cek syarat]); sepatu/tas/jam di grup G–H (GOX 10,5–11%).

## 7. Kecantikan & perawatan
- Admin 8,25%, GOX E. Wajib **BPOM**; tanpa BPOM tidak bisa 100% Ori dan berisiko diturunkan. Klaim berlebihan (memutihkan instan, menyembuhkan) dilarang.
- Tuas terkuat: affiliate & Live (voucher Live/Video kecantikan 20–30%), sampel untuk kreator, voucher Promo XTRA kecantikan 15%, 100% Ori, Pilih Lokal untuk merek lokal.

## 8. Rumah tangga
- Peralatan dapur & makan (±10% [cek] + E): paket set, video penggunaan, affiliate lifestyle 6–8%.
- Perawatan rumah (detergen, pembersih, pel, ember; GOX **H** 11%): FMCG margin tipis → refill/karton, repeat, homecare online tumbuh cepat. Tisu dikecualikan dari voucher Live/Video.
- Furniture/lampu (F): sering ukuran khusus → hitung GOX khusus & ongkir.
- Cuci Gudang berlaku untuk Home & Living.

## 9. Makanan ringan & frozen
- Makanan ringan (10% + F ≈ 24%): paket mix, hampers musiman (Ramadan, Natal, akhir tahun), Live, Pilih Lokal & insentif UMK untuk camilan produksi sendiri (bukan pangan siap saji).
- Frozen/segar (6,75% + F): hanya layak bila pengiriman instan/sameday & area lokal; bersaing langsung dengan kanal belanja instan supermarket; izin edar & rantai dingin wajib.

---

## 10. Toko Mall (semua kategori)

Tipe toko terdeteksi otomatis oleh `analisa-toko.js` (`profil.json` → `tipe_toko: "Mall"`, `program.mall: true`, dari `shop_info.official_shop` [cek: belum dibuktikan pada toko Mall nyata]). Dengan `program.mall`, `harga.js --profil`, laporan analisa, dan BEP `iklan.js` otomatis memakai biaya Mall.

| Aspek | Mall | Sumber |
|---|---|---|
| Admin | Tabel admin Mall per kategori (`tarif.json` → `mall.admin_kategori`, 2,5–11,7%); bisa lebih rendah dari Non-Mall (mis. Makanan Instan 7,20 vs 9,00) | edu 15965 |
| Biaya pembayaran | +1,8% per pesanan, maks Rp50.000/qty, semua kategori | edu 6756 |
| GOX | Tarif & pemetaan grup lama s.d. 31-12-2026, baru mulai 1-1-2027 | edu 27684 |
| Total % | admin Mall + 1,8% + GOX + Promo XTRA (bila ikut) + Rp1.250/pesanan → hitung `harga.js --kategori "L1 > L2 > L3" --mall`; banding dengan Non-Mall: `--banding-segmen` | `biaya.md` |
| Syarat yang memengaruhi playbook | Semua produk 100% original + HAKI (kelas 35 untuk nama toko); produk aktif ≥10; produk PO <5%; **Instant & Instant Prioritas wajib untuk seluruh produk** (ukuran/berat barang besar perlu dicek ke kurir instan [cek]) | edu 27339 |
| Kesehatan | Bukan ambang Star: pemantauan 60 hari pertama chat ≥60%, poin <2, penilaian ≥4,4 (rubrik `kesehatan-akun.md` §1.3). Tidak ada "kejar Star" untuk Mall | edu 27339 |
| Imitasi | Terbukti imitasi → refund 2× ke pembeli + dikeluarkan dari Mall | edu 27339 |

- Aturan lintas kategori §0 (ukuran khusus, SKU murah, cap per qty, larangan voucher Live/Video per kategori) tetap berlaku untuk Mall.
- Kategori berizin (BPOM/SPP-IRT, Kemenkes, Postel, SNI) wajib dokumen saat daftar Mall (edu 27339); playbook per kategori di §2–9 tetap dipakai untuk tuas penjualan.
