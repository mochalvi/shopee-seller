# Registri Endpoint Seller Centre (internal, tidak resmi)

Endpoint di bawah **bukan API resmi** (Open Platform). Diamati dari lalu lintas halaman Seller Centre (`https://seller.shopee.co.id`) saat eksplorasi read-only, as_of **2026-12-10**. Bisa berubah tanpa pemberitahuan. `[cek]` = belum diuji langsung atau perilaku belum pasti. ✓ = GET sudah diuji dan mengembalikan data.

## 0. Klasifikasi dan aturan pakai

| Kelas | Arti | Aturan skill |
|---|---|---|
| **BACA-GET** | GET yang hanya membaca | Boleh dipanggil otomatis **setelah cek identitas toko lulus** |
| **BACA-POST** | POST untuk list/search/metrics; tidak mengubah data | Boleh dipanggil lewat `cdp.js` `api(tab, path, {method:"POST", body})` bila segmen terakhir path bernama baca (`get/list/search/query/check/fetch/batch_get` atau mengandung `overview, metric, dashboard, detail, info, config, status, summary, history, report, performance`, dll.). Guard menolak path/query yang tampak seperti aksi tulis (lihat 1.5). Tetap hemat: jeda antar-request, jangan loop cepat |
| **MUTASI** | Membuat/mengubah/menghapus/mengirim/mendaftar/menominasikan/top up | **Tidak pernah** dipanggil tanpa persetujuan eksplisit user **per aksi** (sebut shop_id, objek, nilai lama → baru, bisa dibatalkan atau tidak). Default: user yang mengklik di UI |
| **DILARANG** | Verifikasi password/OTP, pembayaran, pinjaman, persetujuan S&K | Tidak pernah, walau diminta. Arahkan user melakukannya sendiri |

Aturan klasifikasi untuk endpoint baru (belum ada di registri):
- Nama mengandung `create, update, edit, save, delete, remove, set_, modify, submit, nominate, register, enroll, apply, publish, cancel, confirm, accept, reply, send, upload, topup, ship, toggle, hide, archive, unlist, boost, bump, withdraw, transfer, payout, unbind` (sebagai aksi) → **MUTASI** sampai terbukti sebaliknya.
- `get_*, list, search_*, query_*, check_*, metrics, overview, config` → kandidat BACA. Coba GET dulu; bila hasilnya `404`, `error_not_found`, atau `ERROR_CODEC_NOT_FOUND` → endpoint POST-only → kelas **BACA-POST**.
- Halaman yang dimuat bisa mengirim POST sendiri (mis. `/api/pas/v1/banner/modify/`). Skrip hanya boleh membuka halaman dari allowlist yang sudah diverifikasi bebas POST mutasi. Halaman form `*/create`, `*/new`, `*/edit`, pendaftaran, kontrak, onboarding **tidak dibuka** oleh skrip.

## 1. Mekanik umum

### 1.1 SPC_CDS (anti-CSRF)
- GET `/api/v3/*` dan `get_marketing_center_campaign_list` **wajib** query `SPC_CDS=<cookie SPC_CDS>&SPC_CDS_VER=2`. Tanpa itu: `{"code":403,"message":"csrf validation fail"}`. Endpoint lain umumnya jalan tanpa, tapi menyertakannya aman.
- Ambil dari cookie di tab Seller Centre (same-origin):
```js
const cds = document.cookie.match(/(?:^|;\s*)SPC_CDS=([^;]+)/)?.[1];
const u = new URL(path, location.origin);
u.searchParams.set('SPC_CDS', cds); u.searchParams.set('SPC_CDS_VER', '2');
const r = await fetch(u, { credentials: 'include' });
```
- `SPC_CDS` hanya di memori. **Buang** `SPC_CDS`/`SPC_CDS_VER` dari URL sebelum ditulis ke log/snapshot. Jangan pernah menyimpan cookie.

### 1.2 Cek identitas toko (wajib sebelum setiap run dan tepat sebelum setiap MUTASI)
- `GET /api/selleraccount/shop_info/` → `data.shop_id`, `data.name`.
- Cocokkan **shop_id** dengan konfigurasi port/profil. **Jangan pernah** memakai nama toko sebagai identitas (nama bisa diganti dan bisa mirip toko lain).
- Tidak cocok → STOP, laporkan.

### 1.3 Deteksi sesi habis, verifikasi, captcha → STOP
| Tanda | Arti | Tindakan |
|---|---|---|
| URL tab berpindah ke `/account/signin`, atau `fetch` ter-redirect ke `.../account/signin` (`r.redirected && /account\/signin/.test(r.url)`) | Sesi habis | STOP. Minta user login sendiri |
| Respons non-JSON (HTML) dari `/api/` atau 401/403 berulang [cek kode pasti] | Sesi/akses bermasalah | STOP setelah 1× coba ulang |
| Modal "masukkan password" / request `POST /api/v1/check_pass_and_cache/` | Halaman butuh verifikasi password (Penghasilan, Saldo, Kalkulator Biaya, Profil Toko) | STOP. **Jangan isi.** User verifikasi sendiri atau beri export CSV |
| Captcha / halaman verifikasi / URL berisi `verify` atau `captcha` [cek pola] | Bot detection | STOP seluruh run. Jangan coba melewati |
| 429 atau 403 beruntun | Rate limit | Back-off, hentikan run |

Perilaku `api()` di `cdp.js` (otomatis): `fetch` ter-redirect ke URL berisi `signin/login/verify/captcha` → exit 3; path `/api/` membalas non-JSON → exit 3; 401/403 → exit 3; 429 → exit 5 dengan pesan back-off (hormati `Retry-After`, bila tidak ada tunggu ≥10 menit; **tidak ada retry otomatis**). Hasil `api()` = JSON respons, dengan properti non-enumerable `_http = { status, redirected, url }` (url sudah dibersihkan dari `SPC_CDS`).

Etika: tab milik sendiri (tutup setelah selesai, lihat 1.8), tab user tidak disentuh, timeout 60 detik per perintah CDP (`Tab.send`), jeda antar request, batas halaman per run, tanpa `Input.*` (klik/ketik) di kolektor.

### 1.4 Kode exit skrip
| Exit | Arti | Tindakan agen |
|---|---|---|
| 0 | OK | – |
| 1 | Error umum (argumen, JSON rusak, dll.) | Baca pesan, perbaiki |
| 2 | Ada temuan MERAH / verdict bukan LANJUT (skrip analisa/harga) | Laporkan ke user |
| 3 | Browser tidak jalan, sesi habis, captcha/verifikasi, non-JSON dari `/api/`, timeout CDP | STOP, minta user menyelesaikan di browser |
| 4 | Toko salah: shop_id tidak cocok, port tercatat milik toko lain, atau port terlarang | STOP, jangan ganti port sendiri; konfirmasi ke user |
| 5 | Rate limit (429) | STOP seluruh run, tunggu; jangan retry beruntun |
| 6 | Ditolak guard baca-saja (path/query/gql tampak tulis, origin/host lain) | Jangan akali; aksi tulis lewat UI dengan persetujuan user |

### 1.5 Guard baca-saja `api()` (fungsi `cekPath`)
- Path di-parse seperti browser (`new URL(path, SC)`): origin lain, fragment `#`, dan `%` di pathname → tolak. Dot-segment (`../`) dinormalisasi dulu, jadi `get_list/../delete_item` tetap tertolak.
- Query string (termasuk opsi `query`) didekode sekali; encoding rusak atau masih ter-encode ganda → tolak; kata MUTASI di query (mis. `?action=delete`) → tolak.
- Pengecualian sengaja: `add_on_` (Kombo Hemat), `confirmed` (`order_type=confirmed`, `confirmed_sales`), `bumped` (`get_bumped_product_list`), `boost_info`.
- GraphQL (`.../gql`): hanya **POST** dengan body `{query: "query ..."}` tanpa kata `mutation`/`subscription`. GET ke gql → tolak. Path dan query gql tetap dicek kata MUTASI (mis. `.../delete/gql` atau `gql?action=delete` → tolak).
- Uji guard: `node --test "<skill>/scripts/tests/*.test.js"` (pakai glob; Node 24 tidak menerima folder sebagai argumen `--test`).
- Non-GET hanya untuk nama baca (lihat BACA-POST).
- Fail-closed: endpoint baca yang namanya mengandung kata tulis tetap tertolak (`.../toggle/`, `get_shop_toggle`, semua `*nominat*` termasuk `get_auto_nomination_list|toggle`, gql `mutation`). Untuk data itu, buka halamannya lewat `openPage(..., {capture})` atau minta user.
- **Pengecualian sempit `IZIN`** (cdp.js, per 10-12-2026, sumber eksplorasi iklan & kesehatan-chat): pathname **persis** (+ `/` akhir opsional), metode terbatas; query tetap dicek kata MUTASI. Menambah entri = perubahan kode yang ditinjau user, bukan melonggarkan pola.

| Path | Metode | Kata yang salah kena | Uji live 10-12-2026 |
|---|---|---|---|
| `/api/pas/v1/topup/get_setting/`, `/topup/get_auto_topup_setting/` | GET, POST | `top_?up` | get_setting code 0 (PPN `tax.current_tax_rate` ×100.000 = 11%) |
| `/api/pas/v1/topup/auto_escrow/get_setting/`, `get_eligibility/`, `get_estimated_auto_ads_data/` | GET, POST | `top_?up` | get_eligibility code 0 |
| `/api/pas/v1/wallet/list_free_ads_credit/` | GET, POST | `edit` dalam "cr**edit**" | body `{}` → code 5 (param belum diketahui) [cek] |
| `/api/pas/v1/campaign_day/get_surge_setting/` | GET, POST | `_set` dalam "_set**ting**" | code 0 (`toggle_on`) |
| `/api/appeal_center/v1/sc/integration/list` | GET | `appeal` | code 200 |
| `/api/appeal_center/v1/sc/appeal_ticket/list` (kunci query `appeal_module_id` dikecualikan, nilainya tetap dicek) | GET | `appeal` | code 200 |

- Path ber-segmen `creator` (`/api/supply/creator/promotion/sellerCenter/*`, `/api/v3/affiliateplatform/creator/list`) **tidak** ditolak guard: "creator" tidak memuat "create". Catatan eksplorasi yang menyebutnya ditolak keliru. Data kreator = pihak ketiga → simpan agregat saja.
- `openPage()` hanya menerima `https://seller.shopee.co.id` dan `https://shopee.co.id` (tanpa user/port); selain itu exit 6.

### 1.6 Registri toko runtime (`toko.json`)
- Lokasi: `${SHOPEE_DATA_DIR || ./shopee-data}/toko.json`, bentuk `{"<shop_id>": {"port": 9222, "label": "<nama toko>"}}`. Di luar folder skill; jangan di-commit.
- `guard(tab, shopId)` (dipanggil skrip dengan `--shop`):
  - shopId diberikan tapi login sebagai toko lain → exit 4.
  - Port tercatat milik shop_id lain dari yang login → exit 4 (walau `--shop` kosong).
  - Port belum tercatat dan `--shop` cocok → dicatat otomatis.
- Port terlarang (browser project lain): env `SHOPEE_FORBIDDEN_PORTS="9333,9444"` → `targets()`/`openPage()` menolak dengan exit 4 sebelum konek.

### 1.7 Satuan dan kesiapan data
Konvensi satuan per keluarga API (eksplorasi 10-12-2026; helper di `scripts/lib-kolektor.js`):

| Keluarga API | Uang | Persen / rasio | Waktu | Helper |
|---|---|---|---|---|
| `/api/v3/order`, `/api/v4/accounting`, `/api/marketing`, `/api/mkt/*`, `/api/pas`, AMS REST, seller-coach harga, `search_items` pembeli | Rp ×100.000 (kecuali `display_*_amount` retur & `get_one_order.total_price/order_price` = string Rp biasa) | ROAS PAS ×100.000 (`670000` = 6,7); persen program PAS & tarif AMS ×1.000 (`4000` = 4%); co-fund mkt & pajak PAS ×100.000 (`5000000` = 50%, `1100000` = 11%); `*_x100` = ×100 | epoch **detik** UTC (WIB = +7 jam); `4102416000` = tanpa batas; `0` = tidak ada | `rp100k`, `x100k`, `pct1k`, `pct100k`, `x100`, `wib` |
| `/api/mydata/*` | Rp apa adanya | pecahan (`0.0117` = 1,17%); `-1000000` = tidak ada data | `dt=YYYYMMDD` | `pecahan`, `angka` (sentinel → null) |
| `/api/supply/*` (Live/Video) | Rp apa adanya | – | durasi milidetik | `angka` |
| `/api/sellergrowth` (Star), `/api/accounthealth` | `metric_numerical_value / metric_factor` | idem; `-1000000` = tidak ada data | `appeal/tip` milidetik | `metrik`, `wib` (ms otomatis bila > 1e12) |

- Satuan harga di API produk seller (`search_product_list`) [cek mentah vs ×1e5]. `lowest_budget` game & `additional_fee` auto-escrow [cek].
- Data Business Insights harian siap **setelah 09:00 WIB**. Sebelumnya agregat mengembalikan `code 60001 "data isn't ready"` (deret `points` harian kadang tetap ada). Cek: `GET /api/mydata/notice/data-ready-state/?page_type=traffic_overview|chat|product_diagnosis`.
- `period` yang valid untuk mydata: `real_time | yesterday | past7days | past30days` dengan `start_time=0&end_time=0`. `day/week/month` dengan timestamp sendiri → `10006 invalid param` di beberapa endpoint; kecuali `traffic/dashboard/overview` yang memakai `period=day&dt=YYYYMMDD`.
- Real-time diperbarui ±30 detik; halaman Utama/Produk/Penjualan/Promosi per jam.

### 1.8 Kolektor: tab sendiri, jeda, simpan (`lib-kolektor.js`)
- **Satu unit kerja = satu tab Seller Centre milik sendiri**: `c.tabBaru(port)` membuka tab baru ke `/api/selleraccount/shop_info/` (JSON same-origin, tanpa SPA, jadi tidak ada XHR tulis bawaan halaman), lalu **wajib** ditutup di `finally`. Alasan: tab bersama dengan agen/skrip lain membuat POST menggantung dan WS diputus diam-diam (eksplorasi 10-12-2026). WS tertutup → semua perintah tertunda ditolak exit 3 (tidak menggantung).
- `c.seller(port)` (tab user yang sudah ada) hanya untuk skrip interaktif lama; memilih tab dengan origin persis `https://seller.shopee.co.id/` dan melewati `/account/signin` & `/edu/`.
- `jalankanKolektor({port, shop, area, fn, maks=40})`: `--shop` wajib → `guard()` → `fn({tab, me, baca})` → `simpan()`. `baca(path, opt)` = `api()` dengan jeda ≥3 detik antar-request (termasuk request pertama setelah `guard()`) dan batas `maks` request per run (lewat → exit 5).
- `simpan(shop, area, data)` → `<SHOPEE_DATA_DIR|./shopee-data>/<shop_id>/<area>/<YYYY-MM-DD WIB>.json` berisi `{schema_version, area, shop_id, tanggal, diambil (ISO +07:00), data}`; snapshot hari yang sama ditimpa.
- `saringPII()` rekursif membuang objek `buyer`/`user`(`_info`) utuh, `buyer_(user|user_id|id|name|username|info|address|phone|portrait|avatar)*`, `*_name` (kecuali nama objek bisnis: `item_name, product_name, model_name, metric_name, campaign_name, display_name, …`), `user_name/username`, `user_id`, `order_sn`, `images` (foto ulasan), `*phone*`, `*address`/`address`, `*tracking*`, `comment(s)`, `email`, `recipient*`, `nickname`, isi chat (`last_message`, `latest_message_content`, …). Sengaja **tidak** membuang metrik agregat (`buyers`, `buyer_inquire_count`, `repeat_buyer_rate`, `address_count`) maupun `name` voucher/kampanye (perbaikan review 11-12-2026). Tambahan per kolektor lewat opsi `buang`. Nilai string tidak dipindai → jangan simpan teks bebas (mis. `content`).

### 1.9 Peta endpoint per area (ringkas)
Detail, contoh body, dan field: `research/eksplorasi/<area>.md` di repo pengembang (bukan bagian skill). Usulan kolektor C1–C25: `research/eksplorasi/INDEKS.md` §2B.

| Area | Endpoint baca utama | Lewat capture/UI saja |
|---|---|---|
| Pesanan & keuangan | POST `/api/v3/order/search_order_list_index` (tab 300/400/500), GET `get_one_order`, POST `/api/v4/accounting/pc/seller_income/income_detail/get_order_income_components`, retur `/api/v4/seller_center/return/return_list/get_exceptional_case_list` | Penghasilan/Saldo (verifikasi password = DILARANG) |
| Alat promo | `/api/marketing/v4/public/get_marketing_tool_list`, `discount/list|metrics`, `voucher/list|config`, `bundle_deal/*`, `add_on_deal/*`, `shop_flash_sale/get_time_slot_id|get_item_criteria`, `/api/crm/v2/query_promotion_rights` | wizard/pop-up |
| Iklan (PAS, POST `/api/pas/v1/…`) | `wallet/get`, `meta/get_ads_data`, `homepage/query`, `config/get`, `setup_helper/get_recommended_roi_two_target`, `fss_program/get`, `smart_booster/get`, `transaction_history/get` (≤3 bulan), `rebate/get_overview` + entri IZIN di 1.5 | `banner/modify` (dipanggil halaman = MUTASI) |
| Kampanye | POST `/api/mkt/cmt/get_landing_page_campaign_count|list` (view_flag 1–4), `commonscene/get_session_list`, `session/get_session_detail_for_sc`, `/api/mkt/bidding/get_item_match_list` | `*nominat*` (produk ternominasi, Nominasi Pintar) |
| Kesehatan & chat | `/api/accounthealth/v1/sc/shops/overview|metric_list`, `metric/configs`, `penalty/*`, `/api/sellergrowth/v2/ps/landing_page`, `/api/mydata/v2/chat/dashboard/*`, `/api/chatbot/console/v1/*`, banding (IZIN) | `mini/conversation/attr` (token widget chat) |
| Affiliate & konten | POST `/api/v3/affiliateplatform/gql` (query saja), REST `config/ams`, `permission/initial`, `dashboard/seller_daily`, `conversion/report/list` (≤50/halaman); `/api/supply/lm/sellercenter/account/info`, `/api/supply/sellercenter/video/v3/overview` | AutoAdd AMS (hanya mutation) |
| Data & program | `/api/mydata/v3/dashboard/key-metrics`, `traffic/dashboard/overview`, `v4/product/performance`, `product/diagnosis/*`, `seller-coach/*`, `notice/data-ready-state`, `/api/sellergrowth/v1/sellerprogram/program/shop/cpp_list|cpp_recommend_list`, `program/detail` | daftar notifikasi |
| Tarif publik (Edu) | `openPage('/edu/article/<id>')` + capture `help/api/v3/login/article/detail` (bukan `api()`: code 1008) | – |

## 2. Registri

### 2.1 Identitas & toko
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/selleraccount/shop_info/` | shop_id, nama toko | Identitas utama ✓ | BACA-GET |
| GET | `/api/v3/general/get_shop_info` | rating presisi, flag logistik | SPC_CDS ✓ | BACA-GET |
| GET | `/api/marketing/v3/shop/profile/` | pengikut, rating histogram, jumlah produk, `is_taxable_shop` | ✓ | BACA-GET |
| GET | `/api/v3/settings/get_announcement_and_alert_list` | pengumuman/alert SC | SPC_CDS ✓ | BACA-GET |

### 2.2 Produk
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/v3/opt/mpsku/list/v2/search_product_list?page_number=1&page_size=48&list_type=<all\|live_all\|restock\|reviewing\|delisted\|shop_gmv_select>` | harga, stok, terjual, views, tag (bulky, ssp, discount, wholesale), model, kampanye berjalan | SPC_CDS ✓ | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/v2/get_product_list?page_number&page_size&list_type` | daftar produk (alternatif) | ✓ | BACA-GET |
| GET | `/api/v3/product/get_product_info?product_id=<id>&is_draft=false` | detail listing: foto, video, atribut, berat, dimensi, grosir, min beli | ✓ | BACA-GET |
| GET | `/api/v3/product/get_product_constraints/` | batas nama 5–255, deskripsi 20–3000, harga, stok | ✓ | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/get_product_count_limit` | jumlah live vs batas, diarsipkan | ✓ | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/get_banner_info` | SSP eligible, Garansi Harga Terbaik (uplift, auto-enroll) | ✓ | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/get_bumped_product_list` | slot Naikkan Produk + cooldown | ✓ | BACA-GET |
| GET | `/api/v3/opt/product/get_campaign_info_by_item_list/?item_id_list=a,b,c` | status iklan per produk | ✓ | BACA-GET |
| GET | `/api/v3/opt/optimizer/get_need_to_deal_with_product_overview` | pelanggaran, optimized, will_be_optimized | ✓ | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/get_component_visible_info`, `/v2/get_product_list_education_visible_info` | fitur aktif di Produk Saya | ✓ | BACA-GET |
| GET | `/api/v3/category/get_brand_registration_list`, `/api/v3/category/get_category_tree/` | merek terdaftar, pohon kategori | ✓ | BACA-GET |
| GET | `/api/v3/mpsku/list/v2/get_banned_product_list` | produk diblokir/diturunkan | [cek] | BACA-GET |
| GET | `/api/v3/opt/mpsku/list/get_boost_info?ids=` | info boost | format `ids` belum diketahui | BACA-GET |
| POST | `/api/ssp/list_my_ssp_model` | produk terhubung SSP | | BACA-POST |
| POST | `/api/v3/ai_optimizer/get_performance_dashboard_detail`, `get_ai_optimized_showcase_banner_v2`, `get_ai_optimizer_consent_setting_by_shop`, `get_kb_enrich_tasks_overview`, `search_kb_to_be_optimized_product_list` | Optimasi AI | | BACA-POST |
| POST | `/api/v2/itemopportunity/get_shop_po_statistic`, `search_po_cssp_list` | Produk Potensial | | BACA-POST |
| POST | `/api/v3/product/create_product_info` | buat produk | Diblokir hook keamanan bila dipanggil langsung; buat produk lewat form UI | MUTASI |
| POST | `/api/v3/general/upload_image/` | upload gambar | | MUTASI |

### 2.3 Pesanan, pengiriman, retur
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/v3/order/get_order_list_config` | channel per tab, instant flags | ✓ | BACA-GET |
| GET | `/api/v3/order/get_instant_order_banner` | `count`, `to_print_count` pesanan Instant | ✓ | BACA-GET |
| GET | `/api/v3/order/get_sort_filter_options/` | opsi urutan (ship-by) | ✓ | BACA-GET |
| GET | `/api/seller_shop/v1/holiday_mode/get_unprocessed_order_return_number/` | pesanan & retur belum diproses | ✓ | BACA-GET |
| GET | `/api/v3/order/get_mass_shipment_config`, `get_mass_shipment_filter_meta`, `get_mass_ship_combined_parcel_banner` | Pengiriman Massal | config ✓ | BACA-GET |
| GET | `/api/v3/shipment/get_prefer_delivery_timeslot?shipping_method=<id>` | slot pickup | wajib `shipping_method` | BACA-GET |
| GET | `/api/v3/logistics/get_channel_list` | channel, enabled, COD, limits, volumetric_factor | ✓ | BACA-GET |
| GET | `/api/v3/logistics/get_pause_status` | Jeda Pesanan Instant (aktif, sisa kuota) | ✓ | BACA-GET |
| GET | `/api/v3/logistics/check_compulsory_channel_status`, `get_dependent_channel_enablement_conflicts`, `get_thermal_print_status` | channel wajib, konflik, thermal | ✓ | BACA-GET |
| GET | `/api/v3/shipment/get_shop_operating_hour_config`, `get_shop_available_pickup_time`, `get_shop_instant_pickup_time`, `get_shop_special_pickup_time`, `get_shop_pop_up_setting` | jam operasional & pickup | ✓ | BACA-GET |
| GET | `/api/sc/insurance/v1/program/shop/checking_qualification/` | kelayakan asuransi pengiriman | ✓ | BACA-GET |
| POST | `/api/v3/order/search_order_list_index`, `get_order_list_meta_v2`, `get_order_list_card_list`, `get_order_list_to_ship_meta`, `get_order_list_combined_parcel_banner`, `get_invoice_meta_multi_shop`, `get_invoice_status` | daftar & meta pesanan | GET → 404 | BACA-POST |
| POST | `/api/v3/shipment/handover_center/get_pickup_handover_list` | serah terima | [cek] | BACA-POST |
| POST | `/api/v4/seller_center/return/get_return_page_setting`, `return_list/get_tab_options`, `return_list/seller_exceptional_get_to_do_count`, `get_progress_bar` | retur | GET → error_not_found | BACA-POST |
| POST | `/api/v4/accounting/pc/seller_income/income_detail/get_order_income_components` | rincian biaya per pesanan | [cek method] | BACA-POST |
| POST | `/api/v3/logistics/set_thermal_print_status`, `.../update_channel_toggle`, `set_direct_delivery_setting` | ubah setting kirim | path lengkap [cek] | MUTASI |

### 2.4 Data / Business Insights (`/datacenter/`)
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/mydata/v3/dashboard/key-metrics/?period=past30days&start_time=0&end_time=0&fetag=fetag` | PV, UV, klik, pesanan dibuat/dibayar/siap kirim + points harian | 60001 sebelum 09:00 ✓ | BACA-GET |
| GET | `/api/mydata/v3/sales/overview/trends/?period=past30days&start_time=0&end_time=0`, `/sales/overview/funnel/` | deret harian, funnel | ✓ | BACA-GET |
| GET | `/api/mydata/traffic/dashboard/overview/?period=day&dt=YYYYMMDD`, `/traffic/dashboard/trend/` | pengunjung baru/lama, bounce, follower | ✓ | BACA-GET |
| GET | `/api/mydata/v1/dashboard/traffic-sources/?start_time=0&end_time=0&period=past30days&order_type=confirmed&need_paid_ads=true` | kontribusi organik/live/video/affiliate/iklan | ✓ (setelah 09:00) | BACA-GET |
| GET | `/api/mydata/v1/dashboard/traffic-sources/product-contribution/` | per produk | wajib `page_num, page_size, l1_source` | BACA-GET |
| GET | `/api/mydata/v4/product/performance/?period=past30days&start_time=0&end_time=0&keyword=&category_type=shopee&category_id=-1&page_num=1&page_size=50&order_by=confirmed_sales.desc` | performa per produk | setelah 09:00 | BACA-GET |
| GET | `/api/mydata/product/diagnosis/items_count/?shopid=<shop_id>&dt=YYYYMMDD&country=ID`, `/diagnosis/items/?metric_id=10000..10008&page_num=1&page_size=20&dt=` | Analisis Produk (penurunan, konversi buruk) | ✓ | BACA-GET |
| GET | `/api/mydata/v2/campaign_board/realtime_metrics/?event=confirmed`, `/api/mydata/campaign_board/historical_metrics/?event=confirmed&date=YYYYMMDD` | penjualan real-time & per jam | ✓ | BACA-GET |
| GET | `/api/mydata/v4/seller-coach/top-products/category/?l1_cat_id=&l2_cat_id=`, `/api/mydata/v3/seller-coach/top-products/item/?l1_cat_id&l2_cat_id&l3_cat_id&min_price&max_price` | Produk Terlaris kategori (lensa nasional) | harga ×1e5 | BACA-GET |
| GET | `/api/mydata/v3/seller-coach/trending-products/category/`, `/trending-products/item/?l1_cat_id&keyword` | Produk Populer | | BACA-GET |
| GET | `/api/mydata/v3/seller-coach/similar-product/item/?sort_by=unit_sold.desc&cat_id=&keyword=`, `/api/mydata/v4/seller-coach/seller-competing-products/?itemid&l2catid&l3catid` | produk serupa & harga pesaing | harga ×1e5 | BACA-GET |
| GET | `/api/mydata/v3/seller-coach/top-keyword/overview/` | Kata Kunci Teratas (indeks) | | BACA-GET |
| GET | `/api/mydata/marketing/new-discount/key-metrics/`, `/performance-list/` | performa Diskon/Paket/Kombo | `promotion_type=1` [cek param lain] | BACA-GET |
| GET | `/api/mydata/category/global/tree/?include_category_with_item=true&include_level=2` | kategori yang dipakai toko | | BACA-GET |
| GET | `/api/mydata/notice/data-ready-state/?page_type=` | data sudah siap? | | BACA-GET |

### 2.5 Kesehatan, penilaian, banding
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/accounthealth/v1/sc/shops/overview` | rating kesehatan, metrik gagal, poin, banding | ✓ | BACA-GET |
| GET | `/api/accounthealth/v1/sc/shops/metric_list` | metrik + target (id 4 kemas, 11 chat, 12 PO, 22 rating) | ✓ | BACA-GET |
| GET | `/api/accounthealth/v1/sc/shops/penalty/point_overview`, `/sc/penalty/tiers`, `/sc/penalty/seasons`, `/sc/shops/penalty/punishments`, `/sc/shops/penalty/punishment_delay`, `/sc/metric/configs` | poin, tier, musim, sanksi | ✓ | BACA-GET |
| GET | `/api/accounthealth/v1/sc/shops/violations` | **jenis** pelanggaran (bukan riwayat kejadian) | ✓ | BACA-GET |
| GET | `/api/sellergrowth/v1/shop_performance/index/` | status Star (`shop_performance_ps_status`, `not_meet_metric_count`) | ✓ | BACA-GET |
| GET | `/api/v2/shops/sellerCenter/improveOverview/` | listing & pesanan terlambat perlu ditangani | ✓ | BACA-GET |
| GET | `/api/v3/settings/get_rating_dashboard/` | ulasan 30 hari, tingkat ulasan, buruk belum dibalas | ✓ | BACA-GET |
| GET | `/api/v3/settings/search_shop_rating_comments_new/?rating_star=5,4,3,2,1&page_number=1&page_size=50&cursor=0` | daftar ulasan (produk, bintang, komentar) | ✓ | BACA-GET |
| GET | `/api/appeal_center/v1/sc/integration/list`, `/sc/appeal_ticket/list?page=1&page_size=10&appeal_module_id=101` | banding (modul 101 Star, 102 HAKI/produk, 103 pesanan) | lewat `api()` via IZIN (1.5) ✓ 10-12-2026 | BACA-GET |

### 2.6 Layanan pembeli
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/mydata/v2/chat/dashboard/trends/?period=past30days&start_time=0&end_time=0` | chat masuk/dibalas/tidak + rate bergulir | ✓ | BACA-GET |
| GET | `/api/mydata/v2/chat/dashboard/funnel/`, `/api/mydata/v1/chat/dashboard/details/non-responded/` | funnel, chat belum dibalas | setelah 09:00 | BACA-GET |
| GET | `/api/chatbot/console/v1/toggles`, `/chatbot_performance`, `/kb/questions/overview`, `/kb/enrich_tasks_overview` | Asisten AI Chat | ✓ | BACA-GET |

### 2.7 Promo toko (`/portal/marketing`)
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/marketing/v4/public/get_toggle/` | alat promo yang aktif untuk toko | pakai v4 | BACA-GET |
| GET | `/api/marketing/v4/public/get_marketing_tool_list/` | daftar alat | | BACA-GET |
| GET | `/api/marketing/v3/voucher/list/?offset=0&limit=50&promotion_type=0` | daftar voucher + status | ✓ | BACA-GET |
| GET | `/api/marketing/v3/voucher/promotion_tool/metrics/?tool_name=marketing_voucher`, `/voucher/config/` (`abs` = rata-rata keranjang), `/voucher/toggle/`, `/voucher/has_seller_voucher/`, `/voucher/promotion/threshold/` | metrik & konfigurasi voucher | | BACA-GET |
| GET | `/api/marketing/v3/bundle_deal/list/?offset=0&limit=10&time_status=1` | Paket Diskon | | BACA-GET |
| GET | `/api/marketing/v3/add_on_deal/list/?count=50&offset=0&status=0&sub_type=2` | Kombo Hemat | | BACA-GET |
| GET | `/api/marketing/v4/shop_flash_sale/check_shops/`, `/get_shop_flash_sale_list/?offset=0&limit=10&type=0`, `/get_item_criteria/` | Flash Sale Toko | | BACA-GET |
| GET | `/api/marketing/v4/follow_prize/list/?offset=0&limit=10`, `/api/marketing/v4/game/get_game_list/?offset=0&limit=10`, `/api/marketing/v4/review_prize/list/?offset=0&limit=10&review_prize_type=2`, `/review_prize/get_recommend_products/` | Voucher Ikuti Toko, Game, Hadiah Penilaian | | BACA-GET |
| GET | `/api/marketing/v4/public/get_promotion_tool_metrics/?tool_name=<marketing_shop_flash_sale\|marketing_shop_game\|marketing_follow_prize>` | metrik alat | | BACA-GET |
| GET | `/api/marketing/v4/coin/get_coin_account/`, `/coin/get_transaction_list/?start_time&end_time&channel_type=0&offset=0&limit=10` | Koin Penjual | | BACA-GET |
| GET | `/api/marketing/v3/public/promotion/threshold/` | ambang promo | arti nilai [cek] | BACA-GET |
| POST | `/api/marketing/v3/public/discount/list/` body `{"discount_type":0,"time_status":0,"offset":0,"limit":10}`, `/discount/active/`, `/discount/metrics/` | Promo Toko (diskon) | | BACA-POST |
| POST | `/api/marketing/v4/discount/get_shop_toggle/`, `/get_shop_whitelist_info/`, `/get_seller_discount_period_limit/` | setting diskon | | BACA-POST |
| POST | `/api/marketing/v3/bundle_deal/metrics/`, `/settings/`, `/api/marketing/v3/add_on_deal/metrics/`, `/settings/` | metrik & batas | | BACA-POST |
| POST | `/api/marketing/v3/voucher/check_cofund_campaign_voucher/`, `/voucher/list_packages/` | voucher co-fund/paket | | BACA-POST |
| POST | `/api/v4/logistics_promotion/get_logistics_promotion_list/`, `/get_shop_logistics_info/` | Promo Ongkir Toko | | BACA-POST |
| POST | `/api/crm/v2/query_promotion_rights`, `/query_data_over_view`, `/query_promotion_list` | Chat Broadcast kuota & riwayat | | BACA-POST |
| POST | `/api/v4/streaming_promotion/get_list/`, `/business_metrics/`, `/get_active_counts/`; `/api/marketing/v4/sample_discount/search_sample_discounts/` | promo livestream, sampel | | BACA-POST |

### 2.8 Program & kampanye Shopee
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/marketing/v4/public/get_marketing_center_campaign_list/?language=id` | daftar kampanye | **wajib SPC_CDS** ✓ | BACA-GET |
| GET | `/api/sellergrowth/v1/sellerprogram/program/shop/cpp_list/`, `/cpp_recommend_list/` | program biaya (Gratis Ongkir XTRA, Promo XTRA, dll.) yang diikuti/direkomendasikan | ✓ | BACA-GET |
| GET | `/api/sellergrowth/v1/sellerprogram/program/detail/?program_id=<id>&category_type=<n>` | detail & tarif program | ID program [cek per waktu] | BACA-GET |
| GET | `/api/sc/sellerprogram/sspl/v1/shop/sspl_detail` | SPayLater | | BACA-GET |
| GET | `/api/marketing/v4/public/category_tree/?include_level=3` | kategori kampanye | | BACA-GET |
| GET | `/api/seller_mission_pc/v1/exclusive_mission/detail`, `/v1/ads_mission/detail` | misi | | BACA-GET |
| POST | `/api/mkt/cmt/get_landing_page_campaign_count`, `get_landing_page_campaign_list`, `get_campaign_type_config`, `campaign/all_campaign_tiers`, `commonscene/get_shop_metric`, `commonscene/get_campaign_detail`, `commonscene/get_session_list` | kampanye, sesi, kelayakan | sesi ada di `data.general.*_session` **dan** `data.list[*]` | BACA-POST |
| POST | `/api/mkt/cmt/commonscene/get_auto_nomination_toggle`, `get_auto_nomination_contract`, `get_auto_nomination_list` | Nominasi Pintar | jangan buka modal kontrak | BACA-POST |
| POST | `/api/mkt/bidding/get_item_match_list`, `get_ongoing_statistics`, `get_shop_settings`, `check_shop_permission` | Garansi Harga Terbaik | | BACA-POST |
| POST | `/api/seller_mission_pc/v2/get_mission_list`, `/v1/recurring_mission/mission/list` | Misi Penjual | | BACA-POST |
| – | nominasi produk/sesi, daftar program, toggle auto-nominasi, terima kontrak | – | | MUTASI / S&K = DILARANG |
| GET | `/api/seller_address/v1/warehouse/whitelist/check/`, `/api/seller_address/v1/check_mart_outlet_shop_with_warehouse/`, `/api/v3/general/get_shop_address` (id alamat saja) | Multi-Gudang, alamat pickup/retur (`operasional.js gudang`, rincian operasional.md §13.4) | `get_shop_metric` di atas juga memberi `is_new_shop` (tahap toko). `/api/v3/settings/get_address` = PII (nama, HP, alamat): **jangan dibaca** | BACA-GET |

### 2.9 Iklan, affiliate, live
| Method | Path | Gunanya | Catatan | Kelas |
|---|---|---|---|---|
| GET | `/api/pas/v1/wallet/get/` | saldo iklan + biaya hari ini per jenis | ✓ | BACA-GET |
| GET | `/api/pas/v1/rebate/get_overview/`, `/smart_booster/get/`, `/todo/list_task/`, `/product/get_setup_status/`, `/homepage/get_creation_prompt_card/`, `/shop/check_has_enough_active_item/` | proteksi ROAS, booster, tugas, kelayakan | ✓ | BACA-GET |
| GET/POST | `/api/pas/v1/topup/get_setting/`, `/topup/get_auto_topup_setting/`, `/topup/auto_escrow/get_eligibility/`, `/topup/auto_escrow/get_setting/`, `/wallet/list_free_ads_credit/`, `/campaign_day/get_surge_setting/` | paket top up, PPN 11%, isi saldo otomatis, bonus saldo, Campaign Surge | lewat `api()` via IZIN (1.5); top up sendiri = DILARANG | BACA |
| GET | `/api/pas/v1/transaction_history/get/` | riwayat biaya iklan | format `start_time` belum diketahui [cek] | BACA-GET |
| GET | `/api/v3/affiliateplatform/config/ams`, `/permission/initial`, `/api/v1/affiliateplatform/commissions/frozen-status` | batas komisi AMS, izin | ✓ | BACA-GET |
| GET | `/api/supply/lm/sellercenter/account/info`, `/api/supply/creator/promotion/sellerCenter/taskList` | izin live, misi kreator | | BACA-GET |
| POST | `/api/pas/v1/fss_program/get`, `/incentive/list_banner/`, `/config/get/`, `/meta/get_ads_data/` | progres Hemat Biaya GOX, data iklan | | BACA-POST |
| POST | `/api/v3/affiliateplatform/gql` | data AMS (GraphQL; bisa baca atau tulis) | `api()` hanya meloloskan POST `query` tanpa mutation/subscription | BACA-POST* |
| POST | `/api/pas/v1/banner/modify/` | dipanggil halaman iklan saat dimuat | | MUTASI |
| – | top up saldo, isi saldo otomatis, buat/ubah kampanye iklan, set komisi AMS | – | top up/pembayaran = DILARANG untuk skill | MUTASI/DILARANG |

### 2.10 Keuangan (terkunci)
- Penghasilan Saya, Saldo Saya, Kalkulator Biaya, Profil Toko → butuh verifikasi password (`POST /api/v1/check_pass_and_cache/` = **DILARANG**). Alternatif: rincian per pesanan di halaman detail pesanan, atau export CSV oleh user.

## 3. Sisi pembeli (analisa pesaing)

Tujuan: melihat hasil pencarian seperti pembeli. Detail metode di `analisa-pesaing.md`.

- Buka `https://shopee.co.id/search?keyword=<kata kunci>` di **tab baru** pada browser yang sudah login (sort: tambah `&sortBy=sales` untuk Terlaris, `&sortBy=price&order=asc` untuk harga termurah).
- Aktifkan CDP `Network.enable`, tangkap respons yang URL-nya cocok `/api/v4/search/search_items`, ambil body via `Network.getResponseBody`. Scroll halaman beberapa kali (`window.scrollTo`) untuk memuat kartu lanjutan. Tutup tab.
- **Jangan** memanggil `search_items` langsung lewat `fetch`/skrip: hanya rekaman pasif dari halaman yang dibuka normal.
- Field yang diambil per kartu (`items[]`): `item_data.{itemid, shopid, shop_data.shop_name, item_card_display_price.{price, strikethrough_price, original_price, discount}, item_card_display_sold_count.{monthly_sold_count, historical_sold_count}, item_rating.{rating_star, rating_count[0]}, is_sold_out}`, `item_card_displayed_asset.{name, seller_flag.name, shop_location, promotion_label_list[].data.text, image_overlay, estimated_delivery_time}`, `search_item_tracking` (JSON string → `is_ads`), plus `total_count`.
- Akun di browser itu adalah akun pembeli pribadi: **hanya field listing** yang dibaca/disimpan. Jangan membaca alamat, riwayat, keranjang, atau data akun. Jangan mengubah alamat untuk "melihat kota lain".
- Hasil dipersonalisasi oleh alamat pembeli → beri label "pandangan pembeli lokal".
- Etika: jeda ≥6 detik antar halaman, ≤12 halaman per run. `pesaing.js` menjeda 6–9 detik antar kata kunci dan membatasi 10 kata kunci per run (`--maks`); beri `--shop <shop_id>` agar guard toko berjalan. **Captcha/login wall = STOP** seluruh run, beralih ke data seller-coach (2.4) atau riset web publik.

## 4. Sepuluh endpoint baca terpenting
| Kebutuhan | Endpoint |
|---|---|
| Identitas toko | `GET /api/selleraccount/shop_info/` |
| Daftar produk | `GET /api/v3/opt/mpsku/list/v2/search_product_list?page_number=1&page_size=48&list_type=live_all` + SPC_CDS |
| Kesehatan & poin | `GET /api/accounthealth/v1/sc/shops/overview`, `/metric_list`, `/penalty/point_overview` |
| Dashboard KPI | `GET /api/mydata/v3/dashboard/key-metrics/?period=past30days&start_time=0&end_time=0&fetag=fetag` |
| Performa chat | `GET /api/mydata/v2/chat/dashboard/trends/?period=past30days&start_time=0&end_time=0` |
| Kampanye | `GET /api/marketing/v4/public/get_marketing_center_campaign_list/?language=id` + SPC_CDS |
| Program | `GET /api/sellergrowth/v1/sellerprogram/program/shop/cpp_list/` |
| Saldo iklan | `GET /api/pas/v1/wallet/get/` |
| Voucher | `GET /api/marketing/v3/voucher/list/?offset=0&limit=50&promotion_type=0` |
| Diskon | `POST /api/marketing/v3/public/discount/list/` (BACA-POST) atau `GET /api/mydata/marketing/new-discount/performance-list/` |
