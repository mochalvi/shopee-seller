// node --test "scripts/tests/*.test.js" — insight.js, data sintetis saja (ID 1001.., "Produk A").
const test = require('node:test');
const assert = require('node:assert');
const I = require('../insight');
const { cekPath } = require('../cdp');

const SEKARANG = Date.parse('2026-12-11T05:00:00Z'); // 11-12-2026 12:00 WIB
const now = SEKARANG / 1000, HARI = 86400;
const ada = (o, lvl, re) => o.temuan.some(t => t.lvl === lvl && re.test(t.teks));

// get() palsu: peta path (awal) -> respons; mencatat urutan & menolak path yang tidak lolos guard baca-saja.
function getPalsu(peta, log = []) {
  return async (p, opt = {}) => {
    cekPath(p, opt.method || 'GET', opt.body);
    log.push(p);
    const kunci = Object.keys(peta).find(x => p.startsWith(x));
    if (!kunci) throw new Error('tak terduga: ' + p);
    const v = peta[kunci];
    return typeof v === 'function' ? v(p, opt) : v;
  };
}

test('isi(): envelope data/result, kode sukses 0/200, error tanpa isi', () => {
  assert.deepEqual(I.isi({ code: 0, result: { a: 1 } }), { a: 1 });
  assert.deepEqual(I.isi({ code: 200, data: { a: 1 } }), { a: 1 });
  assert.deepEqual(I.isi({ err_code: 1000, data: [1] }), [1]);
  assert.throws(() => I.isi({ code: 10006, msg: 'invalid param' }), /10006/);
});

test('kpi: data belum siap -> exit 2, tanpa request lanjut', async () => {
  const log = [];
  await assert.rejects(I.kumpulKpi(getPalsu({ '/api/mydata/notice/data-ready-state/': { code: 0, result: false } }, log), { sekarang: SEKARANG }), e => e.exit === 2);
  assert.equal(log.length, 1);
  await assert.rejects(I.kumpulKpi(async () => ({}), { periode: 'day' }), /periode/);
});

const mk = (value, chain_ratio = 0) => ({ value, chain_ratio, points: [1, 2] });
const PETA_KPI = {
  '/api/mydata/notice/data-ready-state/': { code: 0, result: true },
  '/api/mydata/v3/dashboard/key-metrics/': { code: 0, result: { shop_pv: mk(400), shop_uv: mk(200, -0.4), product_clicks: mk(150), hybrid_uv: mk(220), confirmed_orders: mk(1, -0.5),
    confirmed_gmv: mk(50000, -0.5), confirmed_gmv_without_shopee_rebate: mk(48000), confirmed_sales_per_order: mk(50000), shop_uv_to_confirmed_buyers_rate: mk(0.005) } },
  '/api/mydata/v3/sales/overview/funnel/': { code: 0, result: { shop_uv: { value: 200, ratio: -0.4 } } },
  '/api/mydata/traffic/dashboard/overview/?period=yesterday': { code: 0, result: { data: { all: { bounce_rate: 0.45, new_followers: 0 } } } },
  '/api/mydata/traffic/dashboard/overview/?period=past7days': { code: 0, result: { data: { all: { new_followers: 0 } } } },
  '/api/mydata/v1/dashboard/traffic-sources/': { code: 0, result: { overview: { total_sales: 50000, product_card_ratio: 1, live_ratio: 0, video_ratio: 0, affiliate_ratio: 0, paid_ads_ratio: -1000000 },
    product_card: { total: { ctr: 0.03 }, breakdown: [{ source: 'psd_label_search', sales_ratio: 0.9, product_clicks_ratio: 0.8, ekstra: 1 }] }, paid_ads: { total: { ads_expense: -1000000, ads_roas: -1000000 } } } },
};

test('kpi: kumpul (6 request, points dibuang) + alarm sesuai ambang', async () => {
  const log = [];
  const D = await I.kumpulKpi(getPalsu(PETA_KPI, log), { sekarang: SEKARANG });
  assert.equal(log.length, 6);
  assert.ok(log.some(p => p.includes('dt=20261210')));                 // kemarin WIB
  assert.deepEqual(D.metrik.shop_uv, { value: 200, chain_ratio: -0.4 });
  assert.deepEqual(D.sumber.rincian[0], { source: 'psd_label_search', sales_ratio: 0.9, product_clicks_ratio: 0.8 });
  const o = I.analisaKpi(D);
  assert.equal(o.kpi.gmv, 50000);
  assert.equal(o.porsi.iklan, null);                                     // sentinel -> null, bukan angka negatif
  assert.equal(o.porsi.pencarian, 0.9);
  assert.ok(ada(o, 'MERAH', /Penjualan turun 50%/));
  assert.ok(ada(o, 'KUNING', /Pengunjung turun 40%/));
  assert.ok(ada(o, 'KUNING', /Konversi 0,5%/));
  assert.ok(ada(o, 'KUNING', /Bounce rate 45%/));
  assert.ok(ada(o, 'KUNING', /90% penjualan dari pencarian/));
  assert.ok(ada(o, 'KUNING', /Tidak ada pengikut baru 7 hari/));
  assert.equal(o.temuan[0].lvl, 'MERAH');
  // data sehat -> tanpa temuan
  const sehat = I.analisaKpi({ periode: 'past7days', metrik: { shop_uv: mk(500, 0.1), confirmed_gmv: mk(900000, 0.2), shop_uv_to_confirmed_buyers_rate: mk(0.03) },
    trafik: { data: { all: { bounce_rate: 0.3, new_followers: 4 } } }, sumber: { overview: { total_sales: 900000, product_card_ratio: 0.7 }, rincian: [{ source: 'psd_label_search', sales_ratio: 0.6 }] } });
  assert.equal(sehat.temuan.length, 0);
  assert.equal(sehat.kpi.follower_baru_7h, 4);                           // periode 7 hari memakai trafik itu sendiri
});

const produk = (o = {}) => ({ id: o.id || 1001, name: o.name || 'Produk A', image: 'x', product_card_impressions: 0, product_card_clicks: 0, ctr: 0, uv: 0,
  confirmed_order_conversion_rate: 0, add_to_cart_units: 0, confirmed_orders: 0, bounce_rate: 0, confirmed_sales: 0, ...o });

test('diagnosis: empat aturan per produk + diagnosis Shopee, paging berhenti di total', async () => {
  const log = [];
  const D = await I.kumpulDiagnosis(getPalsu({
    '/api/mydata/product/diagnosis/items_count/': { err_code: 1000, data: [{ metric_id: 10006, items_count: 2, x_days: 7 }, { metric_id: 10002, items_count: 0 }] },
    '/api/mydata/v4/product/performance/': (p) => ({ code: 0, result: { total: 4, items: p.includes('page_num=1&') ? [
      produk({ id: 1001, name: 'Produk A', product_card_impressions: 5000, ctr: 0.01, uv: 40, bounce_rate: 0.6 }),
      produk({ id: 1002, name: 'Produk B', product_card_impressions: 3000, ctr: 0.05, product_card_clicks: 150, confirmed_order_conversion_rate: 0.005 }),
      produk({ id: 1003, name: 'Produk C', add_to_cart_units: 20, confirmed_orders: 2 }),
      produk({ id: 1004, name: 'Produk D', product_card_impressions: 900, ctr: 0.01, confirmed_order_conversion_rate: -1000000 }),
    ] : [] } }),
  }, log), { shopId: 1001, sekarang: SEKARANG });
  assert.equal(log.length, 2);
  assert.equal(D.produk[0].image, undefined);
  const o = I.diagnosaProduk(D);
  const m = id => o.bermasalah.find(p => p.id === id)?.masalah.map(x => x.kode) || [];
  assert.deepEqual(m(1001), ['ctr', 'bounce']);
  assert.deepEqual(m(1002), ['konversi']);
  assert.deepEqual(m(1003), ['keranjang']);
  assert.deepEqual(m(1004), []);                                         // di bawah ambang impresi; sentinel bukan 0
  assert.deepEqual(o.sistem, [{ metric_id: 10006, label: 'konversi buruk', produk: 2, hari: 7 }]);
  assert.equal(o.bermasalah[0].id, 1001);                                // urut impresi
});

test('kata kunci: baru masuk top 30 vs minggu lalu, peluang naik >=5x & <1.000 produk', async () => {
  const D = await I.kumpulKataKunci(getPalsu({
    '/api/mydata/v3/seller-coach/top-keyword/overview/': { code: 0, result: [{ l1_cat_id: 1, l1_cat_name: 'Kategori A', items: [{ keyword: 'kata a', search_cnt: 1000, score: 100 }, { keyword: 'kata b', search_cnt: 500, score: 50 }] }] },
    '/api/mydata/v3/seller-coach/trending-products/category/': { code: 0, result: [{ l1_cat_id: 1, l1_cat_name: 'Kategori A', keywords: [
      { keyword_title: 'tren a', rise_rate: 8.25, item_cnt: 300, image: 'x' }, { keyword_title: 'tren b', rise_rate: 9, item_cnt: 5000 }, { keyword_title: 'tren c', rise_rate: 2, item_cnt: 10 }] }] },
    '/api/mydata/v4/seller-coach/top-products/category/': { code: 0, result: { l3_categories: [{ l3_cat_name: 'Sub A', l3_unit_sold: 99 }] } },
  }));
  assert.equal(D.tren[0].keywords[0].image, undefined);
  const S = require('../lib-kolektor').saringPII(D);                       // snapshot tersimpan tetap punya nama kategori
  assert.equal(S.top[0].l1, 'Kategori A');
  assert.equal(I.analisaKataKunci(S, null).terlaris[0].l3, 'Sub A');
  assert.equal(I.analisaKataKunci(S, null).peluang[0].l1, 'Kategori A');
  const lama = { tanggal: '2026-12-04', top: [{ l1_cat_id: 1, items: [{ keyword: 'Kata A' }] }] };
  const o = I.analisaKataKunci(D, lama);
  assert.deepEqual(o.kategori[0].baru, ['kata b']);
  assert.deepEqual(o.peluang, [{ l1: 'Kategori A', kata: 'tren a', naik: 8.3, produk: 300 }]);
  assert.equal(I.analisaKataKunci(D, null).kategori[0].baru, null);       // tanpa pembanding
  assert.deepEqual(o.terlaris, [{ l3: 'Sub A', terjual: 99 }]);
});

test('statusWaktu & promoAktif: tanpa batas, terjadwal, berakhir', () => {
  assert.equal(I.statusWaktu({ start_time: now - 10, end_time: 4102416000 }, now), 'aktif');
  assert.equal(I.statusWaktu({ start_time: now + 10, end_time: now + 99 }, now), 'terjadwal');
  assert.equal(I.statusWaktu({ start_time: now - 99, end_time: now - 1 }, now), 'berakhir');
  assert.equal(I.statusWaktu({}, now), 'tidak diketahui');
});

const promoSnapshot = (o = {}) => ({
  diskon: { discounts: o.diskon || [{ discount_type: 3, bundle_deal: { start_time: now - 9 * HARI, end_time: now - HARI } }] },
  voucher: { voucher_list: o.voucher || [{ start_time: now - HARI, end_time: now + HARI, rule: { usecase: 1 } }] },
  ikuti: { follow_prize_list: [] }, fs: { flash_sale_list: [] }, fs_syarat: { failed_shops: o.fsGagal || [] },
  crm: { broadcast_times_info: { tier: 1, total_times: 1, sent_times: 0, is_penalty: false }, send_limit_info: { available: 120 }, broadcast_info_rights: { rights: ['bundle-deal'] } },
  rcmd: { rcmd_tools: [{ tool_name: 'discount', similarity_percentile: 0.52 }] }, koin: { balance: '0.00' },
});

test('promo-audit: urutan quick win alat gratis, FS tidak layak, broadcast tanpa konten', async () => {
  const log = [], ok = { code: 0, data: {} };
  const D = await I.kumpulPromo(getPalsu({ '/api/': ok }, log));
  assert.equal(log.length, 14);                                          // semua lolos guard baca-saja
  const o = I.auditPromo(promoSnapshot(), SEKARANG);
  assert.deepEqual(o.quick_win.map(q => q.alat), ['Paket Diskon / Promo Toko', 'Voucher Ikuti Toko', 'Flash Sale Toko', 'Chat Broadcast', 'Voucher Pembeli Terpilih']);
  assert.equal(o.quick_win[3].url, null);                                // belum ada promo untuk dibroadcast
  assert.equal(o.aktif.voucher_toko.aktif, 1);
  assert.equal(o.koin, 0);
  const tdk = I.auditPromo(promoSnapshot({ fsGagal: [1001], diskon: [{ discount_type: 1, seller_discount: { start_time: now - HARI, end_time: now + HARI } }] }), SEKARANG);
  assert.equal(tdk.quick_win[0].alat, 'Voucher Ikuti Toko');             // promo toko aktif -> tidak disarankan lagi
  assert.equal(tdk.quick_win.find(q => q.alat === 'Flash Sale Toko').layak, false);
  assert.ok(tdk.quick_win.find(q => q.alat === 'Chat Broadcast').url);
  assert.ok(D._error);
});

test('broadcast: SIAP + jadwal 19:00 WIB; JANGAN bila penalti/kuota habis/tanpa promo', () => {
  const aktif = promoSnapshot({ diskon: [{ discount_type: 3, bundle_deal: { start_time: now - HARI, end_time: now + HARI } }] });
  const o = I.rencanaBroadcast(aktif, SEKARANG);
  assert.equal(o.keputusan, 'SIAP');
  assert.equal(o.jadwal_saran, '2026-12-11 19:00 WIB');
  assert.equal(I.rencanaBroadcast(aktif, Date.parse('2026-12-11T13:00:00Z')).jadwal_saran, '2026-12-12 19:00 WIB'); // sudah 20:00 WIB
  assert.equal(I.rencanaBroadcast(promoSnapshot(), SEKARANG).konten.join(), 'voucher_toko (1)');      // voucher toko aktif = konten
  assert.equal(I.rencanaBroadcast(promoSnapshot({ voucher: [] }), SEKARANG).keputusan, 'JANGAN');   // hanya paket berakhir
  const habis = structuredClone(aktif); habis.crm.broadcast_times_info.sent_times = 1;
  assert.match(I.rencanaBroadcast(habis, SEKARANG).alasan.join(), /kuota tier 1 habis/);
  const pen = structuredClone(aktif); pen.crm.broadcast_times_info.is_penalty = true;
  assert.equal(I.rencanaBroadcast(pen, SEKARANG).keputusan, 'JANGAN');
});

test('review-prize: tanpa dana -> TIDAK SEKARANG; dengan anggaran -> maks ulasan + prioritas', async () => {
  const rek = { products: [{ item_id: 1001, item_name: 'Produk A', quality_rating_count: 25, view_count: 900 }, { item_id: 1002, item_name: 'Produk B', quality_rating_count: 3, view_count: 500 }, { item_id: 1003, item_name: 'Produk C', quality_rating_count: 0, view_count: 800 }] };
  const D = { koin: { balance: '0.00' }, rekomendasi: rek };
  assert.equal(I.rencanaReviewPrize(D).keputusan, 'TIDAK SEKARANG');
  assert.equal(I.rencanaReviewPrize(D, { anggaran: 10000 }).keputusan, 'ISI --koin-per-ulasan');
  const o = I.rencanaReviewPrize(D, { anggaran: 10000, koinPerUlasan: 300 });
  assert.equal(o.maks_ulasan, 33);
  assert.deepEqual(o.prioritas.map(p => p.id), [1003, 1002]);            // >= 20 ulasan berkualitas dibuang, urut dilihat
  assert.equal(o.syarat.minimum_characters, 50);
  // kolektor: get_incentive_setting lewat capture halaman (guard menolak "_setting"), bukan api()
  assert.throws(() => cekPath('/api/marketing/v4/review_prize/get_incentive_setting/'), e => e.exit === 6);
  const log = [];
  const _c = { SC: 'https://seller.shopee.co.id', sleep: async () => log.push('jeda'), openPage: async (port, url, o2) => { log.push('page:' + url); assert.ok(o2.capture.test('/api/marketing/v4/review_prize/get_incentive_setting/')); return { responses: [{ url: '/api/marketing/v4/review_prize/get_incentive_setting/', json: { code: 0, data: { minimum_characters: 60 } } }] }; } };
  const K = await I.kumpulReviewPrize(getPalsu({ '/api/marketing/v4/coin/': { code: 0, data: { balance: '500.00' } }, '/api/marketing/v4/review_prize/get_recommend_products/': { code: 0, data: rek } }), { port: 9999, _c });
  assert.equal(K.syarat.minimum_characters, 60);
  assert.equal(I.rencanaReviewPrize(K, { koinPerUlasan: 100 }).maks_ulasan, 5);
  assert.deepEqual(log, ['jeda', 'page:https://seller.shopee.co.id/portal/marketing/review-prize/list']);
});

test('alarm: important notice & alert di atas, angka to-do, pengumuman kedaluwarsa dibuang, batas poll 180 dtk', async () => {
  const log = [];
  const D = await I.kumpulAlarm(getPalsu({
    '/api/v2/content/get_biz_content/?channel_name=Homepage+important': { code: 0, items: [] },
    '/api/v2/content/get_biz_content/': { code: 0, data: { items: [{ title: 'Pengumuman A', page_url: 'u', release_time: now - HARI, offline_time: now + HARI, detail: 'panjang' }, { title: 'Lama', offline_time: now - 1 }] } },
    '/api/': { code: 0, data: {} },
  }, log), { shopId: 1001, sekarang: SEKARANG });
  assert.equal(log.length, 9);
  assert.deepEqual(D.pengumuman[0], { title: 'Pengumuman A', page_url: 'u', release_time: now - HARI, offline_time: now + HARI });
  const o = I.ringkasAlarm({ ...D, todo: { shipment_to_process: 3, order_return_refund_cancel: 1, product_banned_deboosted: 0 }, instan: { to_print_count: 1 },
    penting: [{ title: 'Penting A', offline_time: now + HARI }], alert: { alert_info: [] }, unread: { folder_unread_counts: [{ folder_id: 1, count: 2 }, { folder_id: 2, count: 3 }] } }, SEKARANG);
  assert.equal(o.temuan[0].teks.startsWith('Pemberitahuan penting'), true);
  assert.ok(ada(o, 'MERAH', /Instant belum dicetak/));
  assert.ok(ada(o, 'KUNING', /3 pesanan perlu dikirim/));
  assert.ok(ada(o, 'INFO', /Pengumuman A/) && !ada(o, 'INFO', /Lama/));
  assert.equal(o.angka.notifikasi, 5);
  assert.equal(I.bolehPoll('2026-12-11T11:58:30+07:00', SEKARANG), false);
  assert.equal(I.bolehPoll('2026-12-11T11:56:59+07:00', SEKARANG), true);
  assert.equal(I.bolehPoll(null, SEKARANG), true);
});

test('diagnosis: halaman 2 gagal -> berhenti, tanpa duplikat halaman 1', async () => {
  const D = await I.kumpulDiagnosis(getPalsu({
    '/api/mydata/product/diagnosis/items_count/': { err_code: 1000, data: [] },
    '/api/mydata/v4/product/performance/': (p) => { if (!p.includes('page_num=1&')) throw new Error('HTTP 500');
      return { code: 0, result: { total: 120, items: [produk({ id: 1001 }), produk({ id: 1002 })] } }; },
  }), { shopId: 1001, sekarang: SEKARANG });
  assert.deepEqual(D.produk.map(p => p.id), [1001, 1002]);
  assert.ok(D._error.performa);
});
