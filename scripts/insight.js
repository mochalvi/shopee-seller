#!/usr/bin/env node
// Insight toko (baca-saja): KPI harian, diagnosis produk, kata kunci, audit alat promo, rencana broadcast,
// hadiah penilaian, alarm harian. Bantuan: node insight.js --help
// Logika = fungsi murni yang diekspor (diuji di tests/insight.test.js). Sumber endpoint & ambang: eksplorasi 10-12-2026
// (research data-program, alat-promo, pesanan-keuangan); rujukan: references/strategi.md, seo-listing.md §8, alat-promo.md.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');

const BANTUAN = `Insight toko (baca-saja). Kolektor menyimpan ke shopee-data/<shop>/<area>/<tgl>.json; --file <snapshot> = analisa ulang tanpa browser.

  node insight.js kpi          --port <p> --shop <id> [--periode yesterday|past7days|past30days]   (cek data-ready-state dulu)
  node insight.js diagnosis    --port <p> --shop <id>            masalah per produk 30 hari + saran
  node insight.js kata-kunci   --port <p> --shop <id> [--lama <snapshot>]   top 30 kata kunci/L1, trending, diff minggu lalu
  node insight.js promo-audit  --port <p> --shop <id>            alat promo aktif/belum dipakai + quick win alat GRATIS
  node insight.js broadcast    --port <p> --shop <id>            kuota, tier, jadwal saran (kirim = aksi user)
  node insight.js review-prize --port <p> --shop <id> [--anggaran <koin>] [--koin-per-ulasan <n>]
  node insight.js alarm        --port <p> --shop <id> [--paksa]   ringkasan harian (tidak lebih sering dari 180 dtk)
  Semua: --json. Exit: 0 OK · 2 ada temuan MERAH / data belum siap · 1 error · 3-6 lihat cdp.js`;

const HARI = 86400;
const POLL_MIN_DETIK = 180; // SC sendiri mem-poll notifikasi tiap 180 dtk (notification/poll/config, eksplorasi 10-12-2026)
const arr = x => (Array.isArray(x) ? x : []);
const num = v => k.angka(v); // null untuk kosong & sentinel -1000000
const r1 = x => Math.round(x * 10) / 10;
const pct = x => (x == null ? '–' : String(r1(x * 100)).replace('.', ',') + '%'); // pecahan -> persen
const rp = x => (x == null ? '–' : 'Rp' + Math.round(x).toLocaleString('id-ID'));
const wibJam = s => (s ? k.wib(s)?.slice(0, 16).replace('T', ' ') : '–');

// Isi respons: {code,data} / {code,result} / {data,err_code}. Error hanya bila tidak ada isi dan kode bukan sukses.
function isi(j) {
  const d = j?.data ?? j?.result;
  const kode = j?.code ?? j?.err_code ?? 0;
  if (d == null && ![0, 200].includes(kode)) throw new Error(`code ${kode} ${j?.msg || j?.message || j?.err_msg || ''}`.trim());
  return d ?? null;
}
// Kumpulkan beberapa endpoint; kegagalan per bagian dicatat di _error, exit 3/5/6 (sesi, 429, guard) dilempar.
function pengumpul(get) {
  const out = {}, err = {};
  const ambil = async (kunci, p, opt) => { delete out[kunci]; try { out[kunci] = isi(await get(p, opt)); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; } return out[kunci]; };
  return { out, ambil, hasil: () => ({ ...out, _error: err }) };
}
const T = (lvl, teks) => ({ lvl, teks });
const urut = L => [...L].sort((a, b) => ['MERAH', 'KUNING', 'INFO'].indexOf(a.lvl) - ['MERAH', 'KUNING', 'INFO'].indexOf(b.lvl));
const dtWIB = (sekarang, mundur = 0) => k.tanggalWIB(new Date(sekarang - mundur * 864e5)).replace(/-/g, '');
const pertamaArr = o => (Array.isArray(o) ? o : Object.values(o || {}).find(Array.isArray) || []);
const cariAngka = (o, re) => { for (const [kk, v] of Object.entries(o || {})) if (re.test(kk) && num(v) != null) return num(v); return null; };

// ================= C4 KPI =================
const PERIODE = ['yesterday', 'past7days', 'past30days'];
// Ambang alarm KPI (data-program.md §5, eksplorasi 10-12-2026); heuristik, bukan aturan Shopee [cek].
const AMBANG_KPI = { turun: -0.3, cr: 0.01, crMinUv: 50, bounce: 0.4, pencarian: 0.85 };

async function kumpulKpi(get, { periode = 'yesterday', sekarang = Date.now() } = {}) {
  if (!PERIODE.includes(periode)) throw new Error(`--periode harus ${PERIODE.join('|')} (rentang bebas ditolak API: 10006).`);
  const siap = await get('/api/mydata/notice/data-ready-state/?page_type=dashboard');
  if (siap?.result !== true) throw Object.assign(new Error('Data Business Insights kemarin belum siap (biasanya ±10:00 WIB, sebagian 11:00/13:00). Coba lagi nanti; snapshot tidak disimpan.'), { exit: 2 });
  const P = pengumpul(get), dt = dtWIB(sekarang, 1);
  const m = await P.ambil('metrik', `/api/mydata/v3/dashboard/key-metrics/?period=${periode}&start_time=0&end_time=0&fetag=fetag`);
  if (m) P.out.metrik = Object.fromEntries(Object.entries(m).map(([kk, v]) => [kk, v && typeof v === 'object' ? { value: v.value, chain_ratio: v.chain_ratio } : v])); // tanpa points per jam
  await P.ambil('funnel', `/api/mydata/v3/sales/overview/funnel/?period=${periode}&start_time=0&end_time=0`);
  await P.ambil('trafik', `/api/mydata/traffic/dashboard/overview/?period=${periode}&dt=${dt}`);
  if (periode !== 'past7days') await P.ambil('trafik7', `/api/mydata/traffic/dashboard/overview/?period=past7days&dt=${dt}`);
  const s = await P.ambil('sumber', `/api/mydata/v1/dashboard/traffic-sources/?start_time=0&end_time=0&period=${periode}&order_type=confirmed&need_paid_ads=true`);
  if (s) P.out.sumber = { overview: s.overview, kartu: s.product_card?.total, rincian: arr(s.product_card?.breakdown).map(b => ({ source: b.source, sales_ratio: b.sales_ratio, product_clicks_ratio: b.product_clicks_ratio })), iklan: s.paid_ads?.total && { ads_expense: s.paid_ads.total.ads_expense, ads_roas: s.paid_ads.total.ads_roas } };
  return { periode, dt, ...P.hasil() };
}

// lama = data snapshot KPI sebelumnya (periode sama). Bila ada: perubahan dihitung dari value dua periode, chain_ratio API hanya
// pembanding (selisih > 5 poin persen ditandai [cek]: periode snapshot mungkin tidak berurutan atau data direvisi).
const SELISIH_CHAIN = 0.05;
function perubahanKpi(D, lama) {
  const m = D.metrik || {}, ml = lama?.metrik || {}, out = {};
  for (const [kunci, kk] of [['uv', 'shop_uv'], ['pesanan', 'confirmed_orders'], ['gmv', 'confirmed_gmv']]) {
    const b = num(m[kk]?.value), l = num(ml[kk]?.value), ch = num(m[kk]?.chain_ratio);
    const hitung = b != null && l > 0 && (!lama.periode || !D.periode || lama.periode === D.periode) ? Math.round((b / l - 1) * 1e4) / 1e4 : null;
    out[kunci] = { hitung, chain: ch, nilai: hitung ?? ch, sumber: hitung != null ? 'dua periode' : ch != null ? 'chain_ratio' : null,
      cocok: hitung == null || ch == null ? null : Math.abs(hitung - ch) <= SELISIH_CHAIN };
  }
  return out;
}
function analisaKpi(D, lama = null) {
  const m = D.metrik || {}, v = x => num(m[x]?.value), pb = perubahanKpi(D, lama), ch = x => ({ shop_uv: pb.uv.nilai, confirmed_gmv: pb.gmv.nilai, confirmed_orders: pb.pesanan.nilai })[x] ?? num(m[x]?.chain_ratio);
  const t = D.trafik?.data?.all || {}, t7 = (D.trafik7 || (D.periode === 'past7days' ? D.trafik : null))?.data?.all;
  const ov = D.sumber?.overview || {}, kartu = D.sumber?.kartu || {};
  const cari = arr(D.sumber?.rincian).find(b => /search$/.test(b.source || ''));
  const kpi = {
    pv: v('shop_pv'), uv: v('shop_uv'), hybrid_uv: v('hybrid_uv'), klik: v('product_clicks'), pesanan: v('confirmed_orders'),
    gmv: v('confirmed_gmv'), gmv_tanpa_subsidi: v('confirmed_gmv_without_shopee_rebate'), aov: v('confirmed_sales_per_order'),
    cr: v('shop_uv_to_confirmed_buyers_rate'), ctr: num(kartu.ctr), bounce: num(t.bounce_rate), follower_baru: num(t.new_followers),
    follower_baru_7h: t7 ? num(t7.new_followers) : null, uv_berubah: ch('shop_uv'), gmv_berubah: ch('confirmed_gmv'), pesanan_berubah: ch('confirmed_orders'),
  };
  const porsi = { kartu_produk: num(ov.product_card_ratio), live: num(ov.live_ratio), video: num(ov.video_ratio), affiliate: num(ov.affiliate_ratio), iklan: num(ov.paid_ads_ratio),
    pencarian: cari && num(cari.sales_ratio) != null && num(ov.product_card_ratio) != null ? Math.round(cari.sales_ratio * ov.product_card_ratio * 1e4) / 1e4 : null };
  const A = AMBANG_KPI, L = [];
  if (kpi.gmv_berubah != null && kpi.gmv_berubah <= A.turun) L.push(T('MERAH', `Penjualan turun ${pct(-kpi.gmv_berubah)} vs periode sebelumnya. Jalankan pohon diagnosa (references/strategi.md §2.1) + insight.js diagnosis.`));
  for (const [nama, x] of [['Pengunjung', pb.uv], ['Pesanan', pb.pesanan], ['Penjualan', pb.gmv]])
    if (x.cocok === false) L.push(T('INFO', `${nama}: hitung dua snapshot ${pct(x.hitung)} ≠ chain_ratio API ${pct(x.chain)} [cek periode snapshot]; dipakai angka dua snapshot.`));
  // Pesanan turun lebih dalam dari pengunjung = konversi ikut turun (masalah di halaman/stok/harga, bukan hanya trafik).
  if (kpi.pesanan_berubah != null && kpi.uv_berubah != null && kpi.pesanan_berubah < 0 && kpi.pesanan_berubah < kpi.uv_berubah - 0.03)
    L.push(T('KUNING', `Pesanan turun lebih dalam dari pengunjung (${pct(kpi.pesanan_berubah)} vs ${pct(kpi.uv_berubah)}) → konversi ikut turun: cek SKU stok 0, harga vs pesaing, promo/voucher yang berakhir.`));
  if (kpi.uv_berubah != null && kpi.uv_berubah <= A.turun) L.push(T('KUNING', `Pengunjung turun ${pct(-kpi.uv_berubah)} vs periode sebelumnya: cek stok/arsip, harga vs pesaing, promo yang berakhir.`));
  if (kpi.cr != null && kpi.uv >= A.crMinUv && kpi.cr < A.cr) L.push(T('KUNING', `Konversi ${pct(kpi.cr)} (<1%) dari ${kpi.uv} pengunjung: masalah di halaman produk (harga, foto, ulasan), bukan trafik.`));
  if (kpi.bounce != null && kpi.bounce > A.bounce) L.push(T('KUNING', `Bounce rate ${pct(kpi.bounce)} (>40%): foto utama/judul menjanjikan hal yang tidak dipenuhi halaman.`));
  if (porsi.pencarian != null && num(ov.total_sales) > 0 && porsi.pencarian > A.pencarian) L.push(T('KUNING', `${pct(porsi.pencarian)} penjualan dari pencarian (>85%): tergantung satu kanal; tambah rekomendasi (voucher ikuti toko, paket), live/video, affiliate.`));
  if (kpi.follower_baru_7h === 0) L.push(T('KUNING', 'Tidak ada pengikut baru 7 hari: aktifkan Voucher Ikuti Toko (gratis).'));
  return { periode: D.periode, kpi, porsi, perubahan: pb, pembanding: lama ? (lama.tanggal || 'snapshot sebelumnya') : null, temuan: urut(L), error: D._error || {} };
}

// ================= C5 diagnosis produk =================
// Ambang per produk 30 hari (data-program.md §5 + INDEKS C5); angka minimum = heuristik agar tidak berisik [cek].
const DIAG = { impresi: 1000, ctr: 0.02, klik: 100, cr: 0.01, atc: 10, atcKePesanan: 0.2, uvBounce: 30, bounce: 0.5 };
// metric_id product/diagnosis/items_count (eksplorasi 10-12-2026; label 10002/10005/10008 belum pasti) [cek].
const METRIK_DIAG = { 10000: 'penjualan turun', 10003: 'pesanan turun', 10004: 'konversi turun', 10006: 'konversi buruk', 10007: 'kunjungan turun', 10008: 'penjualan 30 hari rendah' };

async function kumpulDiagnosis(get, { shopId, sekarang = Date.now(), maksHalaman = 4 } = {}) {
  const P = pengumpul(get);
  await P.ambil('jumlah', `/api/mydata/product/diagnosis/items_count/?shopid=${shopId}&dt=${dtWIB(sekarang, 1)}&country=ID`);
  const produk = [];
  for (let hal = 1; hal <= maksHalaman; hal++) {
    const d = await P.ambil('performa', `/api/mydata/v4/product/performance/?period=past30days&start_time=0&end_time=0&keyword=&category_type=shopee&category_id=-1&page_num=${hal}&page_size=50&order_by=confirmed_sales.desc`);
    const items = arr(d?.items);
    produk.push(...items.map(({ image, ...p }) => p));
    if (!items.length || produk.length >= (d?.total || 0)) break;
  }
  delete P.out.performa;
  return { ...P.hasil(), produk };
}

function masalahProduk(o) {
  const M = [], D = DIAG;
  if (o.impresi >= D.impresi && o.ctr != null && o.ctr < D.ctr) M.push({ kode: 'ctr', teks: `${o.impresi} impresi tapi CTR ${pct(o.ctr)} (<2%): ganti foto utama & perbaiki judul (seo-listing.md §2–3)` });
  if (o.klik >= D.klik && o.cr != null && o.cr < D.cr) M.push({ kode: 'konversi', teks: `${o.klik} klik tapi konversi ${pct(o.cr)} (<1%): bandingkan harga per unit dengan pesaing (pesaing.js), ulasan, variasi` });
  if (o.atc >= D.atc && o.pesanan != null && o.pesanan / o.atc < D.atcKePesanan) M.push({ kode: 'keranjang', teks: `${o.atc} masuk keranjang, ${o.pesanan} pesanan: dorong dengan voucher min. belanja / promo ongkir / paket` });
  if (o.uv >= D.uvBounce && o.bounce != null && o.bounce > D.bounce) M.push({ kode: 'bounce', teks: `bounce ${pct(o.bounce)} (>50%): lengkapi deskripsi, foto detail, ukuran/isi` });
  return M;
}

function diagnosaProduk(D) {
  const produk = arr(D.produk).map(p => {
    const o = { id: p.id, nama: p.name, impresi: num(p.product_card_impressions), klik: num(p.product_card_clicks), ctr: num(p.ctr), uv: num(p.uv),
      cr: num(p.confirmed_order_conversion_rate), atc: num(p.add_to_cart_units), pesanan: num(p.confirmed_orders), bounce: num(p.bounce_rate), penjualan: num(p.confirmed_sales) };
    return { ...o, masalah: masalahProduk(o) };
  });
  const bermasalah = produk.filter(p => p.masalah.length).sort((a, b) => (b.impresi || 0) - (a.impresi || 0));
  const sistem = arr(D.jumlah).filter(x => x.items_count > 0).map(x => ({ metric_id: x.metric_id, label: METRIK_DIAG[x.metric_id] || `metric ${x.metric_id} [cek]`, produk: x.items_count, hari: x.x_days }));
  const L = bermasalah.slice(0, 10).map(p => T('KUNING', `"${p.nama}": ${p.masalah.map(m => m.teks).join('; ')}.`));
  for (const s of sistem) L.push(T('INFO', `Diagnosis Shopee: ${s.produk} produk "${s.label}" (${s.hari} hari). Lihat Data Bisnis > Produk > Diagnosis.`));
  return { produk: produk.length, bermasalah, sistem, temuan: L, ambang: DIAG, error: D._error || {} };
}

// ================= C6 kata kunci =================
async function kumpulKataKunci(get) {
  const P = pengumpul(get);
  // *_cat_name akan dibuang saringPII (pola _name$) -> pindah ke kunci aman l1/l3 sebelum disimpan.
  const t0 = await P.ambil('top', '/api/mydata/v3/seller-coach/top-keyword/overview/');
  if (t0) P.out.top = arr(t0).map(({ l1_cat_name, ...x }) => ({ ...x, l1: x.l1 ?? l1_cat_name }));
  const t = await P.ambil('tren', '/api/mydata/v3/seller-coach/trending-products/category/');
  if (t) P.out.tren = arr(t).map(({ l1_cat_name, ...x }) => ({ ...x, l1: x.l1 ?? l1_cat_name, keywords: arr(x.keywords).map(({ image, ...kw }) => kw) }));
  const t3 = await P.ambil('terlaris', '/api/mydata/v4/seller-coach/top-products/category/');
  if (t3) P.out.terlaris = { ...t3, l3_categories: arr(t3.l3_categories).map(({ l3_cat_name, ...x }) => ({ ...x, l3: x.l3 ?? l3_cat_name })) };
  return P.hasil();
}

// Peluang: naik >= 5x dengan < 1.000 produk bersaing (INDEKS C6, eksplorasi 10-12-2026) [heuristik].
const PELUANG = { naik: 5, produkMaks: 1000 };
function analisaKataKunci(D, lama) {
  const L = new Map(arr(lama?.top).map(x => [x.l1_cat_id, new Set(arr(x.items).map(i => String(i.keyword).toLowerCase()))]));
  const kategori = arr(D.top).map(x => {
    const s = L.get(x.l1_cat_id), items = arr(x.items);
    return { l1: x.l1 ?? x.l1_cat_name ?? `kategori #${x.l1_cat_id}`, teratas: items.slice(0, 10).map(i => ({ kata: i.keyword, cari: i.search_cnt, skor: i.score })),
      baru: s ? items.filter(i => !s.has(String(i.keyword).toLowerCase())).map(i => i.keyword) : null };
  });
  const peluang = arr(D.tren).flatMap(x => arr(x.keywords).filter(kw => kw.rise_rate >= PELUANG.naik && kw.item_cnt < PELUANG.produkMaks)
    .map(kw => ({ l1: x.l1 ?? x.l1_cat_name ?? `kategori #${x.l1_cat_id}`, kata: kw.keyword_title, naik: r1(kw.rise_rate), produk: kw.item_cnt }))).sort((a, b) => b.naik - a.naik);
  const terlaris = arr(D.terlaris?.l3_categories).slice(0, 10).map(x => ({ l3: x.l3 ?? x.l3_cat_name ?? `kategori #${x.l3_cat_id ?? '?'}`, terjual: x.l3_unit_sold }));
  const temuan = [...peluang.slice(0, 5).map(p => T('INFO', `Peluang "${p.kata}" (${p.l1}): naik ${p.naik}× dengan ${p.produk} produk bersaing. Pertimbangkan produk/judul yang relevan.`)),
    ...kategori.filter(x => x.baru?.length).map(x => T('INFO', `Kata kunci baru masuk top 30 ${x.l1}: ${x.baru.slice(0, 8).join(', ')}.`))];
  return { pembanding: lama?.tanggal || null, kategori, peluang, terlaris, temuan, error: D._error || {} };
}

// ================= C7 promo-audit =================
const PROMO_URL = {
  pusat: '/portal/marketing', paket: '/portal/marketing/bundle/new', promo_toko: '/portal/marketing/discount/create', ikuti_toko: '/portal/marketing/follow-prize/new',
  flash_sale: '/portal/marketing/shop-flash-sale/create', broadcast: '/portal/crm/broadcast/create/normal', pembeli_terpilih: '/portal/marketing/vouchers/new?usecase=4',
};
async function kumpulPromo(get) {
  const P = pengumpul(get), M = '/api/marketing';
  await P.ambil('alat', `${M}/v4/public/get_marketing_tool_list/`);
  await P.ambil('rcmd', `${M}/v4/public/get_mkt_rcmd_tool/`);
  await P.ambil('belum_dipakai', `${M}/v4/public/get_mkt_center_rcmd/`);
  await P.ambil('diskon', `${M}/v3/public/discount/list/`, { method: 'POST', body: { discount_type: 0, time_status: 0, offset: 0, limit: 50 } });
  await P.ambil('diskon_metrik', `${M}/v3/public/discount/metrics/`, { method: 'POST', body: {} });
  await P.ambil('voucher', `${M}/v3/voucher/list/?offset=0&limit=50&promotion_type=0`);
  await P.ambil('voucher_metrik', `${M}/v3/voucher/promotion_tool/metrics/?tool_name=marketing_voucher`);
  await P.ambil('ikuti', `${M}/v4/follow_prize/list/?offset=0&limit=10`);
  await P.ambil('fs_syarat', `${M}/v4/shop_flash_sale/check_shops/`);
  await P.ambil('fs', `${M}/v4/shop_flash_sale/get_shop_flash_sale_list/?offset=0&limit=10&type=0`);
  await P.ambil('koin', `${M}/v4/coin/get_coin_account/`);
  await P.ambil('crm', '/api/crm/v2/query_promotion_rights', { method: 'POST', body: {} });
  await P.ambil('crm_data', '/api/crm/v2/query_data_over_view', { method: 'POST', body: {} });
  await P.ambil('ongkir', '/api/v4/logistics_promotion/get_logistics_promotion_list/', { method: 'POST', body: { status: 0, offset: 0, limit: 10 } });
  return P.hasil();
}

// Status waktu promo: start/end epoch detik (4102416000 = tanpa batas).
function statusWaktu(o, now) {
  const s = Number(o?.start_time ?? o?.claim_start_time) || 0, e = Number(o?.end_time ?? o?.claim_end_time) || 0;
  if (!s && !e) return 'tidak diketahui';
  return now < s ? 'terjadwal' : !e || now < e ? 'aktif' : 'berakhir';
}
const JENIS_DISKON = { 1: 'promo_toko', 2: 'kombo', 3: 'paket' };
const USECASE = { 1: 'toko', 2: 'produk', 3: 'pembeli_baru', 4: 'pembeli_terpilih', 5: 'terbatas', 6: 'live', 7: 'video' };

// Hitung promo aktif/terjadwal per jenis dari snapshot (dipakai promo-audit & broadcast).
function promoAktif(D, now) {
  const n = {}, tambah = (j, st) => { n[j] = n[j] || { aktif: 0, terjadwal: 0 }; if (st === 'aktif' || st === 'terjadwal') n[j][st]++; };
  for (const x of arr(D.diskon?.discounts)) tambah(JENIS_DISKON[x.discount_type] || 'diskon_lain', statusWaktu(x.seller_discount || x.add_on_deal || x.bundle_deal || x, now));
  for (const v of arr(D.voucher?.voucher_list)) tambah('voucher_' + (USECASE[v.rule?.usecase] || 'lain'), statusWaktu(v, now));
  for (const v of pertamaArr(D.ikuti?.follow_prize_list ?? D.ikuti)) tambah('ikuti_toko', statusWaktu(v, now));
  for (const v of pertamaArr(D.fs?.flash_sale_list ?? D.fs)) tambah('flash_sale', statusWaktu(v, now));
  return n;
}
const ada = (n, j) => (n[j]?.aktif || 0) + (n[j]?.terjadwal || 0) > 0;

function hakBroadcast(crm) {
  const b = crm?.broadcast_times_info || {}, s = crm?.send_limit_info || {};
  const total = num(b.total_times), terkirim = num(b.sent_times);
  return { tier: b.tier ?? null, sisa_kali: total != null ? Math.max(0, total - (terkirim || 0)) : null, penerima: num(s.available), penalti: !!b.is_penalty, penalti_selesai: b.penalty_end_time || null, konten: arr(crm?.broadcast_info_rights?.rights) };
}

// Urutan quick win alat GRATIS (alat-promo.md §5, INDEKS C7): Paket/Promo Toko -> Ikuti Toko -> FS Toko -> Broadcast -> Pembeli Terpilih.
// Promo yang sudah berakhir (≤ `hari` terakhir) tanpa promo sejenis aktif/terjadwal -> perlu lanjutan.
const NAMA_JENIS = { promo_toko: 'Promo Toko', kombo: 'Kombo Hemat', paket: 'Paket Diskon', voucher_toko: 'Voucher Toko', voucher_produk: 'Voucher Produk', ikuti_toko: 'Voucher Ikuti Toko', flash_sale: 'Flash Sale Toko' };
function promoBerakhir(D, now, n, hari = 30) {
  const L = [], cek = (jenis, nama, o) => {
    const e = Number(o?.end_time ?? o?.claim_end_time) || 0;
    if (statusWaktu(o, now) === 'berakhir' && e > now - hari * HARI && !ada(n, jenis)) L.push({ jenis, nama: nama || NAMA_JENIS[jenis] || jenis, selesai: e });
  };
  for (const x of arr(D.diskon?.discounts)) { const o = x.seller_discount || x.add_on_deal || x.bundle_deal || x; cek(JENIS_DISKON[x.discount_type] || 'diskon_lain', o.name || x.name, o); }
  for (const v of arr(D.voucher?.voucher_list)) cek('voucher_' + (USECASE[v.rule?.usecase] || 'lain'), v.name, v);
  return L.sort((a, b) => b.selesai - a.selesai);
}
function auditPromo(D, sekarang = Date.now(), { pesanan_30 = null, tahap = null } = {}) {
  const now = sekarang / 1000, n = promoAktif(D, now), Q = [];
  const fsLayak = D.fs_syarat ? !arr(D.fs_syarat.failed_shops).length : null, bc = hakBroadcast(D.crm);
  const adaPromoKonten = ['paket', 'kombo', 'promo_toko', 'flash_sale'].some(j => ada(n, j));
  if (!ada(n, 'paket') && !ada(n, 'promo_toko')) Q.push({ alat: 'Paket Diskon / Promo Toko', url: PROMO_URL.paket, alasan: 'tidak ada paket maupun promo toko aktif; paket menaikkan qty per pesanan (cek bersih: promo-cek.js paket)' });
  if (!ada(n, 'ikuti_toko')) Q.push({ alat: 'Voucher Ikuti Toko', url: PROMO_URL.ikuti_toko, alasan: 'menambah pengikut; berlaku 7 hari setelah klaim' });
  if (!ada(n, 'flash_sale')) Q.push(fsLayak === false ? { alat: 'Flash Sale Toko', url: null, alasan: 'toko belum memenuhi syarat FS Toko (rating, chat, telat kirim/batal); perbaiki dulu', layak: false } : { alat: 'Flash Sale Toko', url: PROMO_URL.flash_sale, alasan: 'slot gratis; harga FS jadi patokan terendah kampanye (cek bersih dulu)' });
  if (bc.sisa_kali > 0 && !bc.penalti) Q.push({ alat: 'Chat Broadcast', url: adaPromoKonten ? PROMO_URL.broadcast : null, alasan: adaPromoKonten ? `kuota ${bc.sisa_kali}×, ${bc.penerima ?? '?'} penerima` : 'kuota ada tapi belum ada promo untuk dibroadcast: buat paket/FS dulu' });
  // Pembeli Terpilih = ajak pembeli LAMA: tidak relevan bila belum ada pesanan 30 hari / toko tahap nol-calon.
  const tanpaPembeli = pesanan_30 === 0 || ['nol', 'calon'].includes(tahap);
  if (!ada(n, 'voucher_pembeli_terpilih') && !tanpaPembeli) Q.push({ alat: 'Voucher Pembeli Terpilih', url: PROMO_URL.pembeli_terpilih, alasan: 'ajak pembeli lama belanja lagi (min. belanja >= AOV)' });
  const metrik = { diskon_7h: D.diskon_metrik?.metrics || D.diskon_metrik || null, voucher_7h: D.voucher_metrik || null, broadcast_30h: D.crm_data || null };
  const rcmd = arr(D.rcmd?.rcmd_tools).map(t => ({ alat: t.tool_name, dipakai_toko_serupa: t.similarity_percentile }));
  const berakhir = promoBerakhir(D, now, n);
  const L = [...berakhir.map(b => T('KUNING', `${NAMA_JENIS[b.jenis] || b.jenis} "${b.nama}" berakhir sejak ${wibJam(b.selesai).slice(0, 10)} tanpa pengganti: siapkan promo lanjutan (cek bersih dulu).`)),
    ...Q.map((q, i) => T(i < 2 ? 'KUNING' : 'INFO', `Quick win ${i + 1}: ${q.alat} — ${q.alasan}.`))];
  return { aktif: n, quick_win: Q, berakhir, fs_layak: fsLayak, broadcast: bc, koin: num(D.koin?.balance), metrik, rekomendasi_shopee: rcmd, belum_dipakai_menurut_shopee: arr(D.belum_dipakai?.tools), temuan: L, error: D._error || {} };
}

// ================= C24 broadcast =================
async function kumpulBroadcast(get) {
  const P = pengumpul(get), M = '/api/marketing';
  await P.ambil('crm', '/api/crm/v2/query_promotion_rights', { method: 'POST', body: {} });
  const h = await P.ambil('riwayat', '/api/crm/v2/query_promotion_list', { method: 'POST', body: { body: { pagination: { limit: 10, offset: 0 } } } });
  if (h) P.out.riwayat = { jumlah: pertamaArr(h).length, total: h.total ?? h.pagination?.total ?? null }; // isi riwayat (grup pembeli) tidak disimpan
  await P.ambil('diskon', `${M}/v3/public/discount/list/`, { method: 'POST', body: { discount_type: 0, time_status: 0, offset: 0, limit: 50 } });
  await P.ambil('voucher', `${M}/v3/voucher/list/?offset=0&limit=50&promotion_type=0`);
  await P.ambil('fs', `${M}/v4/shop_flash_sale/get_shop_flash_sale_list/?offset=0&limit=10&type=0`);
  return P.hasil();
}

// Aturan: jam kirim 07:00–21:00 WIB, <=10 produk, 1 voucher, <=250 karakter (alat-promo.md §3.9); kirim = aksi user dengan izin.
const BC = { jamMulai: 7, jamAkhir: 21, jamSaran: 19 }; // 19:00 = puncak malam [heuristik]
function rencanaBroadcast(D, sekarang = Date.now()) {
  const now = sekarang / 1000, n = promoAktif(D, now), bc = hakBroadcast(D.crm);
  const konten = Object.entries(n).filter(([j, x]) => x.aktif > 0 && !/voucher_(pembeli_baru|terbatas|live|video)/.test(j)).map(([j, x]) => `${j} (${x.aktif})`);
  const wib = new Date(sekarang + 7 * 36e5), jam = wib.getUTCHours() + wib.getUTCMinutes() / 60;
  const hari = jam < BC.jamSaran ? 0 : 1;
  const saran = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate() + hari, BC.jamSaran) - 7 * 36e5);
  let keputusan = 'SIAP', alasan = [];
  if (bc.penalti) { keputusan = 'JANGAN'; alasan.push(`penalti broadcast aktif${bc.penalti_selesai ? ' s.d. ' + wibJam(bc.penalti_selesai) : ''} (block rate > 2%)`); }
  if (bc.sisa_kali === 0) { keputusan = 'JANGAN'; alasan.push(`kuota tier ${bc.tier ?? '?'} habis; tunggu periode berikutnya`); }
  if (bc.penerima === 0) { keputusan = 'JANGAN'; alasan.push('tidak ada penerima tersedia'); }
  if (!konten.length) { keputusan = 'JANGAN'; alasan.push('tidak ada promo aktif untuk dibroadcast: buat paket/FS/voucher dulu'); }
  if (bc.sisa_kali == null) alasan.push('kuota tidak terbaca [cek di /portal/crm/broadcast]');
  return { keputusan, alasan, tier: bc.tier, sisa_kali: bc.sisa_kali, penerima: bc.penerima, konten, konten_boleh: bc.konten,
    jadwal_saran: keputusan === 'SIAP' ? k.wib(saran.getTime()).slice(0, 16).replace('T', ' ') + ' WIB' : null,
    aturan: 'Jam 07:00–21:00 WIB · ≤10 produk · 1 voucher · pesan ≤250 karakter · tier 1 = 1×/2 minggu, tier 2 = 1×/minggu, tier 3 = 2×/minggu · pengiriman dilakukan user setelah setuju',
    riwayat: D.riwayat || null, error: D._error || {} };
}

// ================= C25 hadiah penilaian =================
const SYARAT_ULASAN = { minimum_characters: 50, minimum_pictures: 1, minimum_videos: 1 }; // get_incentive_setting, eksplorasi 10-12-2026
const TARGET_ULASAN = 20; // ulasan berkualitas per produk (klaim halaman Hadiah Penilaian, alat-promo.md §3.8)
async function kumpulReviewPrize(get, { port, _c = c } = {}) {
  const P = pengumpul(get);
  await P.ambil('koin', '/api/marketing/v4/coin/get_coin_account/');
  await P.ambil('rekomendasi', '/api/marketing/v4/review_prize/get_recommend_products/');
  // get_incentive_setting ditolak guard (pola "_set" di "_setting"): baca lewat capture halaman, tanpa klik.
  await _c.sleep(3000);
  try {
    const r = await _c.openPage(port, _c.SC + '/portal/marketing/review-prize/list', { capture: /review_prize\/get_incentive_setting/, wait: 8000, maxChars: 0 });
    const j = r.responses.find(x => /get_incentive_setting/.test(x.url))?.json;
    if (j) P.out.syarat = isi(j);
  } catch (e) { if (e.exit) throw e; }
  return P.hasil();
}
function rencanaReviewPrize(D, { anggaran = null, koinPerUlasan = null } = {}) {
  const saldo = num(D.koin?.balance), dana = anggaran ?? saldo, syarat = { ...SYARAT_ULASAN, ...(D.syarat || {}) };
  const produk = pertamaArr(D.rekomendasi).map(p => ({ id: p.item_id ?? p.id ?? p.product_id ?? null, nama: p.item_name ?? p.name ?? p.product_name ?? null,
    ulasan_berkualitas: cariAngka(p, /quality|berkualitas/i), dilihat: cariAngka(p, /view|visit|uv/i), pesanan: cariAngka(p, /order|sold/i) }))
    .filter(p => p.ulasan_berkualitas == null || p.ulasan_berkualitas < TARGET_ULASAN)
    .sort((a, b) => (b.dilihat || 0) - (a.dilihat || 0) || (a.ulasan_berkualitas || 0) - (b.ulasan_berkualitas || 0));
  const o = { saldo_koin: saldo, dana, syarat, target_per_produk: TARGET_ULASAN, prioritas: produk.slice(0, 10) };
  if (!(dana > 0)) return { ...o, keputusan: 'TIDAK SEKARANG', alasan: 'tanpa saldo/anggaran koin. Hadiah Penilaian dibayar dengan Koin Penjual (1 koin = Rp1, top up = aksi berbayar user).' };
  if (!(koinPerUlasan > 0)) return { ...o, keputusan: 'ISI --koin-per-ulasan', alasan: 'beri koin per ulasan untuk menghitung jumlah ulasan maksimum.' };
  return { ...o, keputusan: 'LAYAK', maks_ulasan: Math.floor(dana / koinPerUlasan), alasan: `dana ${dana} koin ÷ ${koinPerUlasan} koin/ulasan; utamakan produk ramai dilihat dengan ulasan berkualitas < ${TARGET_ULASAN}.` };
}

// ================= C19 alarm harian =================
async function kumpulAlarm(get, { shopId, sekarang = Date.now() } = {}) {
  const P = pengumpul(get);
  await P.ambil('jumlah', '/api/seller_shop/v1/holiday_mode/get_unprocessed_order_return_number/');
  await P.ambil('meta', '/api/v3/order/get_order_list_meta_v2', { method: 'POST', body: { shop_list: [{ shop_id: Number(shopId), region_id: 'ID' }], current_time: Math.floor(sekarang / 1000) } });
  await P.ambil('instan', '/api/v3/order/get_instant_order_banner');
  await P.ambil('todo', '/api/miscellaneous/homepage/get_to_do_list_summary/');
  await P.ambil('ght', '/api/miscellaneous/homepage/get_bidding_module_info/');
  await P.ambil('penting', '/api/v2/content/get_biz_content/?channel_name=Homepage+important+notice&display_size=1');
  await P.ambil('pengumuman', '/api/v2/content/get_biz_content/?channel_name=Homepage+announcement&display_size=10');
  await P.ambil('alert', '/api/v3/settings/get_announcement_and_alert_list');
  await P.ambil('unread', '/api/v2/notification/unread_count');
  for (const kk of ['penting', 'pengumuman']) if (P.out[kk]) P.out[kk] = arr(P.out[kk].items ?? P.out[kk]).map(x => ({ title: x.title, page_url: x.page_url, release_time: x.release_time, offline_time: x.offline_time }));
  return P.hasil();
}
const bolehPoll = (terakhirIso, sekarang = Date.now(), min = POLL_MIN_DETIK) => !terakhirIso || (sekarang - Date.parse(terakhirIso)) / 1000 >= min;

function ringkasAlarm(D, sekarang = Date.now()) {
  const now = sekarang / 1000, td = D.todo || {}, L = [];
  const tayang = x => !x.offline_time || x.offline_time > now;
  const penting = arr(D.penting).filter(tayang), alert = D.alert?.alert_info;
  const adaAlert = Array.isArray(alert) ? alert.length > 0 : alert && typeof alert === 'object' ? Object.keys(alert).length > 0 : !!alert;
  for (const p of penting) L.push(T('MERAH', `Pemberitahuan penting Shopee: "${p.title}"${p.page_url ? ' — ' + p.page_url : ''}.`));
  if (adaAlert) L.push(T('MERAH', 'Ada alert (banner merah) di Seller Centre: buka beranda.'));
  const kirim = num(td.shipment_to_process) ?? num(D.meta?.to_ship_tab_meta?.order?.l2_to_process) ?? num(D.jumlah?.order_number);
  const cetak = num(D.instan?.to_print_count), retur = num(td.order_return_refund_cancel) ?? num(D.jumlah?.return_number);
  const blokir = num(td.product_banned_deboosted), ght = num(D.ght?.pending_bidding_model_count) ?? num(td.promotion_to_join_bidding);
  if (cetak > 0) L.push(T('MERAH', `${cetak} pesanan Instant belum dicetak: proses sekarang (batas atur kirim ±2 jam).`));
  if (blokir > 0) L.push(T('MERAH', `${blokir} produk diblokir/diturunkan: perbaiki di Produk Saya.`));
  if (kirim > 0) L.push(T('KUNING', `${kirim} pesanan perlu dikirim: cek batas kirim (batal otomatis = poin penalti/NFR).`));
  if (retur > 0) L.push(T('KUNING', `${retur} pengembalian/pembatalan menunggu tindakan: perhatikan tenggat.`));
  if (ght > 0) L.push(T('INFO', `${ght} model menunggu keputusan Garansi Harga Terbaik.`));
  const unread = arr(D.unread?.folder_unread_counts).reduce((s, x) => s + (num(x.count) || 0), 0);
  if (unread) L.push(T('INFO', `${unread} notifikasi belum dibaca.`));
  for (const p of arr(D.pengumuman).filter(tayang).slice(0, 5)) L.push(T('INFO', `Pengumuman: ${p.title} (tayang s.d. ${wibJam(p.offline_time)}).`));
  return { angka: { perlu_dikirim: kirim, belum_dicetak: cetak, retur, produk_diblokir: blokir, ght_tertunda: ght, notifikasi: unread }, temuan: urut(L), error: D._error || {} };
}

module.exports = { PROMO_URL, isi, pengumpul, AMBANG_KPI, PERIODE, kumpulKpi, analisaKpi, DIAG, METRIK_DIAG, kumpulDiagnosis, masalahProduk, diagnosaProduk,
  kumpulKataKunci, analisaKataKunci, PELUANG, kumpulPromo, statusWaktu, promoAktif, hakBroadcast, auditPromo, kumpulBroadcast, rencanaBroadcast,
  kumpulReviewPrize, rencanaReviewPrize, kumpulAlarm, bolehPoll, ringkasAlarm };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const adaArg = v => v !== undefined && v !== true;
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const cetak = (o, teks) => console.log(a.json ? JSON.stringify(o, null, 2) : teks(o));
const daftarTemuan = L => (L.length ? L.map(t => `- **${t.lvl}** ${t.teks}`) : ['- Tidak ada temuan.']);
const daftarError = e => (Object.keys(e || {}).length ? ['', 'Gagal dibaca: ' + Object.entries(e).map(([kk, v]) => `${kk} (${v})`).join('; ')] : []);
const merah = o => o.temuan?.some(t => t.lvl === 'MERAH');

// Snapshot terakhir sebelum hari ini (nama file YYYY-MM-DD.json), untuk diff.
function snapshotLama(shop, area, sebelum = k.tanggalWIB()) {
  const dir = path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(shop), area);
  const f = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x < sebelum + '.json').sort().pop() : null;
  try { return f ? baca(path.join(dir, f)) : null; } catch { return null; }
}
async function data(area, fn) {
  if (adaArg(a.file)) { const S = baca(a.file); return { D: S.data, S }; }
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return { D: r.data, S: { shop_id: String(a.shop), tanggal: k.tanggalWIB(), data: r.data } };
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'kpi') {
    const { D, S } = await data('kpi', ({ baca: get }) => kumpulKpi(get, { periode: adaArg(a.periode) ? a.periode : 'yesterday' }));
    // Snapshot KPI sebelumnya (shopee-data/<shop>/kpi/, tanggal < snapshot ini): perubahan dihitung dari value dua periode.
    const L = adaArg(a.lama) ? baca(a.lama) : snapshotLama(S.shop_id || a.shop, 'kpi', S.tanggal || k.tanggalWIB());
    const o = analisaKpi(D, L?.data ? { ...L.data, tanggal: L.tanggal } : null), x = o.kpi, p = o.porsi;
    const ubah = Object.entries(o.perubahan).filter(([, v]) => v.nilai != null).map(([kk, v]) => `${kk} ${pct(v.nilai)} (${v.sumber}${v.cocok === false ? `; chain_ratio ${pct(v.chain)} [cek]` : ''})`);
    cetak(o, () => [`# KPI ${o.periode}`, '', `Pembanding: ${o.pembanding || 'chain_ratio API (belum ada snapshot sebelumnya)'}${ubah.length ? ' · ' + ubah.join(', ') : ''}`, `Pengunjung ${x.uv ?? '–'} (${pct(x.uv_berubah)} vs sebelumnya) · PV ${x.pv ?? '–'} · klik produk ${x.klik ?? '–'} · pesanan ${x.pesanan ?? '–'}`,
      `Penjualan ${rp(x.gmv)} (${pct(x.gmv_berubah)}) · tanpa subsidi Shopee ${rp(x.gmv_tanpa_subsidi)} · AOV ${rp(x.aov)} · konversi ${pct(x.cr)} · CTR ${pct(x.ctr)} · bounce ${pct(x.bounce)} · pengikut baru ${x.follower_baru ?? '–'} (7 hari ${x.follower_baru_7h ?? '–'})`,
      `Porsi penjualan: kartu produk ${pct(p.kartu_produk)} (pencarian ${pct(p.pencarian)}), live ${pct(p.live)}, video ${pct(p.video)}, affiliate ${pct(p.affiliate)}, iklan ${pct(p.iklan)}`, '', ...daftarTemuan(o.temuan), ...daftarError(o.error)].join('\n'));
    process.exitCode = merah(o) ? 2 : 0; return;
  }
  if (cmd === 'diagnosis') {
    const { D } = await data('diagnosis', ({ baca: get, me }) => kumpulDiagnosis(get, { shopId: me.shop_id }));
    const o = diagnosaProduk(D);
    cetak(o, () => [`# Diagnosis produk 30 hari (${o.produk} produk, ${o.bermasalah.length} bermasalah)`, '',
      '| Produk | Impresi | CTR | Klik | Konversi | Keranjang | Pesanan | Bounce | Masalah |', '|---|---|---|---|---|---|---|---|---|',
      ...o.bermasalah.map(p => `| ${p.nama} | ${p.impresi ?? '–'} | ${pct(p.ctr)} | ${p.klik ?? '–'} | ${pct(p.cr)} | ${p.atc ?? '–'} | ${p.pesanan ?? '–'} | ${pct(p.bounce)} | ${p.masalah.map(m => m.kode).join(', ')} |`),
      '', ...daftarTemuan(o.temuan), ...daftarError(o.error)].join('\n'));
    return;
  }
  if (cmd === 'kata-kunci') {
    const { D, S } = await data('kata-kunci', ({ baca: get }) => kumpulKataKunci(get));
    const L = adaArg(a.lama) ? baca(a.lama) : snapshotLama(S.shop_id || a.shop, 'kata-kunci', S.tanggal);
    const o = analisaKataKunci(D, L && { ...L.data, tanggal: L.tanggal });
    cetak(o, () => [`# Kata kunci (pembanding: ${o.pembanding || 'belum ada'})`, ...o.kategori.flatMap(x => ['', `## ${x.l1}`, x.teratas.map(t => `${t.kata} (${t.cari?.toLocaleString('id-ID')})`).join(' · '), x.baru ? `Baru masuk top 30: ${x.baru.join(', ') || '–'}` : '']),
      '', '## Peluang (naik ≥5×, <1.000 produk)', ...(o.peluang.length ? o.peluang.slice(0, 15).map(p => `- ${p.kata} (${p.l1}): ${p.naik}×, ${p.produk} produk`) : ['- –']), ...daftarError(o.error)].join('\n'));
    return;
  }
  if (cmd === 'promo-audit') {
    const { D, S } = await data('promo-audit', ({ baca: get }) => kumpulPromo(get));
    // Pesanan 30 hari & tahap dari snapshot analisa terakhir (bila ada): Pembeli Terpilih dilewati untuk toko tanpa pembeli.
    const SN = snapshotLama(S.shop_id || a.shop, 'snapshots', k.tanggalWIB(new Date(Date.now() + 864e5)));
    const An = require('./lib-analisa');
    const o = auditPromo(D, Date.now(), SN ? { pesanan_30: SN.tren?.d30?.pesanan ?? null, tahap: An.tahap(An.migrasi(SN)).tahap } : {});
    cetak(o, () => ['# Audit alat promo', '', `Aktif/terjadwal: ${Object.entries(o.aktif).map(([j, x]) => `${j} ${x.aktif}/${x.terjadwal}`).join(', ') || 'tidak ada'} · FS Toko layak: ${o.fs_layak ?? '?'} · koin ${o.koin ?? '–'}`,
      ...(o.berakhir.length ? ['', '## Berakhir tanpa pengganti', ...o.berakhir.map(b => `- ${b.jenis} "${b.nama}" berakhir ${wibJam(b.selesai)}`)] : []),
      '', '## Quick win (alat gratis; dibuat user di UI)', ...o.quick_win.map((q, i) => `${i + 1}. ${q.alat}: ${q.alasan}${q.url ? ` — ${c.SC}${q.url}` : ''}`),
      o.rekomendasi_shopee.length ? `\nDipakai toko serupa: ${o.rekomendasi_shopee.map(r => `${r.alat} ${r.dipakai_toko_serupa ?? '–'}%`).join(', ')}` : '', ...daftarError(o.error)].join('\n'));
    return;
  }
  if (cmd === 'broadcast') {
    const { D } = await data('broadcast', ({ baca: get }) => kumpulBroadcast(get));
    const o = rencanaBroadcast(D);
    cetak(o, () => [`# Rencana Chat Broadcast: ${o.keputusan}`, `Tier ${o.tier ?? '?'} · sisa ${o.sisa_kali ?? '?'}× · penerima ${o.penerima ?? '?'} · konten aktif: ${o.konten.join(', ') || 'tidak ada'}`,
      ...o.alasan.map(s => '- ' + s), o.jadwal_saran ? `Jadwal saran: ${o.jadwal_saran}` : '', `Aturan: ${o.aturan}`, ...daftarError(o.error)].join('\n'));
    process.exitCode = o.keputusan === 'SIAP' ? 0 : 2; return;
  }
  if (cmd === 'review-prize') {
    const { D } = await data('review-prize', ({ baca: get, port }) => kumpulReviewPrize(get, { port }));
    const o = rencanaReviewPrize(D, { anggaran: adaArg(a.anggaran) ? Number(a.anggaran) : null, koinPerUlasan: adaArg(a['koin-per-ulasan']) ? Number(a['koin-per-ulasan']) : null });
    cetak(o, () => [`# Hadiah Penilaian: ${o.keputusan}`, o.alasan, `Saldo koin ${o.saldo_koin ?? '–'} · syarat ulasan ≥${o.syarat.minimum_characters} karakter + ${o.syarat.minimum_pictures} foto + ${o.syarat.minimum_videos} video${o.maks_ulasan != null ? ` · maks ${o.maks_ulasan} ulasan` : ''}`,
      ...o.prioritas.map(p => `- ${p.nama ?? p.id}: dilihat ${p.dilihat ?? '–'}, ulasan berkualitas ${p.ulasan_berkualitas ?? '–'}`), ...daftarError(D._error)].join('\n'));
    return;
  }
  if (cmd === 'alarm') {
    const L = !adaArg(a.file) && !a.paksa ? snapshotLama(a.shop, 'alarm', k.tanggalWIB(new Date(Date.now() + 864e5))) : null; // termasuk hari ini
    if (L && !bolehPoll(L.diambil)) {
      console.error(`Alarm terakhir ${L.diambil} (< ${POLL_MIN_DETIK} dtk lalu): menampilkan hasil tersimpan. --paksa untuk ambil ulang.`);
      const o = ringkasAlarm(L.data); cetak(o, () => daftarTemuan(o.temuan).join('\n')); process.exitCode = merah(o) ? 2 : 0; return;
    }
    const { D } = await data('alarm', ({ baca: get, me }) => kumpulAlarm(get, { shopId: me.shop_id }));
    const o = ringkasAlarm(D), x = o.angka;
    cetak(o, () => [`# Alarm harian`, `Perlu dikirim ${x.perlu_dikirim ?? '–'} · Instant belum dicetak ${x.belum_dicetak ?? '–'} · retur/batal ${x.retur ?? '–'} · produk diblokir ${x.produk_diblokir ?? '–'} · GHT ${x.ght_tertunda ?? '–'} · notifikasi ${x.notifikasi}`,
      '', ...daftarTemuan(o.temuan), ...daftarError(o.error)].join('\n'));
    process.exitCode = merah(o) ? 2 : 0; return;
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
