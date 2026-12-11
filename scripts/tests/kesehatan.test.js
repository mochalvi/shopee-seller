// Uji kesehatan.js (offline, data sintetis berbentuk respons nyata yang disamarkan). node --test scripts/tests/kesehatan.test.js
const test = require('node:test');
const assert = require('node:assert');
const { cekPath } = require('../cdp');
const K = require('../kesehatan');

const T = s => Date.parse(s); // waktu uji eksplisit (+07:00)
const ada = (o, lv, re) => assert.ok(o.alasan.some(x => x.level === lv && re.test(x.teks)), `${lv} ${re} tidak ada: ${JSON.stringify(o.alasan)}`);

const configs = { metric_config_list: [
  { metric_id: 1, name_key: 'LATE_SHIPMENT_RATE', cmp_op: 'lt', calculation_range: 'l7d', update_period: 'weekly', metric_unit: 'percent' },
  { metric_id: 3, name_key: 'NON_FULFILLMENT_RATE', cmp_op: 'lt', calculation_range: 'l7d', update_period: 'weekly' },
  { metric_id: 42, name_key: 'CANCELLATION_RATE', cmp_op: 'lt' },
  { metric_id: 11, name_key: 'RESPONSE_RATE', cmp_op: 'gte', calculation_range: 'l30d' },
  { metric_id: 22, name_key: 'SHOP_RATING', cmp_op: 'gte' },
  { metric_id: 77, name_key: 'METRIK_BARU', cmp_op: 'lte' },
] };
const metricList = { metric_list: [
  { metric_id: 1, display_value: null, target_value: '10', compare_result: true, metric_tag: ['point'] },
  { metric_id: 3, display_value: '4.00', target_value: '10', compare_result: true, metric_tag: ['point'], children: [{ metric_id: 42, display_value: '6.00', target_value: '5', compare_result: false, metric_tag: null }] },
  { metric_id: 11, display_value: '60.00', target_value: '70', compare_result: false, metric_tag: ['ps'] },
  { metric_id: 22, display_value: '4.80', target_value: '4.5', compare_result: true, metric_tag: ['ps'] },
  { metric_id: 77, display_value: '1', target_value: '0', metric_tag: null },
] };
const tiers = { tier_config_list: [
  { tier: 0, point_threshold: 0, punishment_list: [] },
  { tier: 1, point_threshold: 3, punishment_list: [{ punishment_id: 107 }] },
  { tier: 2, point_threshold: 6, punishment_list: [{ punishment_id: 107 }, { punishment_id: 108 }] },
  { tier: 4, point_threshold: 12, punishment_list: [{ punishment_id: 107 }, { punishment_id: 108 }, { punishment_id: 105 }, { punishment_id: 106 }] },
] };
const kamus = { punishment_config_list: [105, 106, 107, 108].map(id => ({ punishment_id: id, name_key: { 105: 'punishment_disable_create_listing', 106: 'punishment_disable_edit_listing', 107: 'punishment_disable_marketing', 108: 'punishment_disable_free_ship' }[id] })) };
const seasons = { penalty_season_list: [{ year: 2026, quarter: 4, start_dt: '20260928', end_dt: '20261227' }, { year: 2026, quarter: 3, start_dt: '20260629', end_dt: '20260927' }] };
const sm = (key, status, target, num, factor = 1, type = 1) => ({ metric_key: key, status, target_value: target, metric_numerical_value: num, metric_factor: factor, metric_data_type: type, metric_name: key });

test('parseTarget & nilaiStar (satuan sellergrowth)', () => {
  assert.deepEqual(K.parseTarget('≥ 55.00%'), { op: 'gte', nilai: 55 });
  assert.deepEqual(K.parseTarget('≤ 2'), { op: 'lte', nilai: 2 });
  assert.deepEqual(K.parseTarget('≥ Rp 19000000'), { op: 'gte', nilai: 19000000 });
  assert.equal(K.nilaiStar(sm('crr', 3, '≥ 55.00%', 56250, 100000, 3)), 56.25);   // pecahan -> %
  assert.equal(K.nilaiStar(sm('shop_rating', 2, '≥ 4.30', 471000, 100000, 2)), 4.71);
  assert.equal(K.nilaiStar(sm('net_gmv', 1, '≥ Rp 19000000', 120000000000, 100000, 2)), 1200000);
  assert.equal(K.nilaiStar({ metric_value: '32' }), 32);
});

test('pulihChat: rumus edu 11741', () => {
  assert.equal(K.pulihChat(5, 10, 70), 7);
  assert.equal(K.pulihChat(5, 10, 60), 3);
  assert.equal(K.pulihChat(5, 10, 55), 2);
  assert.equal(K.pulihChat(8, 10, 70), 0);
  assert.equal(K.pulihChat(0, 0, 70), 0);
  assert.throws(() => K.pulihChat(1, 2, 100));
});

test('musim: berjalan, reset Senin, perkiraan bila musim baru belum terbit', () => {
  const m = K.musim(seasons.penalty_season_list, T('2026-12-11T10:00:00+07:00'));
  assert.equal(m.kuartal, 4); assert.equal(m.akhir, '2026-12-27'); assert.equal(m.reset, '2026-12-28'); assert.equal(m.sisa_hari, 17); assert.equal(m.perkiraan, false);
  const p = K.musim(seasons.penalty_season_list, T('2026-12-30T10:00:00+07:00'));
  assert.equal(p.perkiraan, true); assert.equal(p.mulai, '2026-12-28');
});

test('jadwalBanding: Jumat 14.00 WIB berikutnya; pakai API bila ada', () => {
  const j = K.jadwalBanding(T('2026-12-10T20:00:00+07:00')); // Kamis
  assert.equal(j.batas, '2026-12-11T14:00:00+07:00'); assert.equal(j.ajukan_ulang, '2026-12-14T09:00:00+07:00'); assert.equal(j.keputusan, '2026-12-14T14:00:00+07:00');
  assert.equal(K.jadwalBanding(T('2026-12-11T15:00:00+07:00')).batas, '2026-12-18T14:00:00+07:00'); // lewat cutoff -> minggu depan
  assert.equal(j.lewat_minggu_ini, false);
  const jum = K.jadwalBanding(T('2026-12-11T14:01:00+07:00')), sab = K.jadwalBanding(T('2026-12-12T09:00:00+07:00'));
  assert.equal(jum.batas, '2026-12-18T14:00:00+07:00'); assert.equal(jum.lewat_minggu_ini, true); assert.equal(sab.lewat_minggu_ini, true);
  assert.equal(K.jadwalBanding(T('2026-12-14T10:00:00+07:00')).lewat_minggu_ini, true);  // Senin sebelum keputusan
  assert.equal(K.jadwalBanding(T('2026-12-14T15:00:00+07:00')).lewat_minggu_ini, false); // Senin setelah keputusan
  assert.equal(K.jadwalBanding(0, { appeal_cutoff_time: 1796972400000 }).sumber, 'api');
});

test('tierPoin: sanksi dari kamus API, jarak ke tier berikut', () => {
  const t2 = K.tierPoin(2, tiers.tier_config_list, kamus.punishment_config_list);
  assert.equal(t2.tier, 0); assert.deepEqual(t2.sanksi, []); assert.equal(t2.berikut.jarak, 1); assert.match(t2.berikut.sanksi_baru[0], /promosi/);
  const t6 = K.tierPoin(6, tiers.tier_config_list, kamus.punishment_config_list);
  assert.ok(t6.sanksi.some(s => /Gratis Ongkir/.test(s))); assert.equal(t6.berikut.ambang, 12);
  assert.ok(K.tierPoin(12, tiers.tier_config_list, kamus.punishment_config_list).sanksi.some(s => /upload/.test(s)));
});

test('ringkasKesehatan: nama dari kamus configs, alarm metrik/mingguan/poin', () => {
  const D = { overview: { performance_rating: 'good', failed_metric_count: 2, penalty_point: 3 }, configs, metric_list: metricList, tiers, kamus_sanksi: kamus, musim: seasons,
    poin: { total_point: 3, this_week_point_list: [{ point: 1 }] }, poin_kasus: { shop_point_list: [{ issue_dt: '20261207', violation_id: 5, point: 1, appeal_status: 'pending', appeal_remaining_days: 2 }] },
    pelanggaran: { violation_list: [{ violation_id: 5, translation_list: [{ language: 'ID', text: 'Keterlambatan tinggi' }] }] },
    mingguan: { 1: { overview: { display_value: '12.50', predicted_value: '11.00', target_value: '10.00', item_period: { start_dt: '20261130' } }, trends: { metric_trend_list: [{ item_period: { start_dt: '20261123' }, value: null }, { item_period: { start_dt: '20261130' }, value: '12.50' }] } } } };
  const o = K.ringkasKesehatan(D, { sekarang: T('2026-12-11T10:00:00+07:00') });
  assert.equal(o.rating, 'Baik');
  const nama = Object.fromEntries(o.metrik.map(m => [m.id, m.nama]));
  assert.equal(nama[11], 'Persentase Chat Dibalas'); assert.equal(nama[42], 'Tingkat Pembatalan'); assert.equal(nama[77], 'METRIK_BARU'); // tidak hardcode id
  assert.equal(o.metrik.find(m => m.id === 42).induk, 3);
  assert.equal(o.metrik.find(m => m.id === 77).lolos, false); // dihitung dari cmp_op bila compare_result kosong
  ada(o, 'KUNING', /Chat Dibalas/); ada(o, 'KUNING', /Tingkat Pembatalan/); // tag ps gagal target A = KUNING
  assert.ok(!o.alasan.some(x => x.level === 'MERAH' && /Chat Dibalas/.test(x.teks)));
  ada(o, 'MERAH', /minggu 2026-11-30 = 12\.5/); ada(o, 'KUNING', /diperkirakan 11/);
  ada(o, 'MERAH', />= 3: dilarang ikut promosi/); ada(o, 'MERAH', /Poin baru minggu ini/); ada(o, 'KUNING', /dibanding 2 hari/);
  assert.equal(o.kasus[0].pelanggaran, 'Keterlambatan tinggi');
  assert.equal(o.level, 'MERAH');
  assert.equal(o.mingguan[0].tren.length, 2);
});

const landing = (over = {}) => ({ ps_status_type: 2, last_update_time: 1796700000, next_suggest_time: 1797300000, ps_plus_duration: 24, ps_plus_current_week_cnt: 3,
  metrics: [sm('net_gmv', 1, '≥ Rp 19000000', 120000000000, 100000, 2), sm('crr', 2, '≥ 55.00%', 80000, 100000, 3), sm('penalty_points', 2, '≤ 2', 0),
    sm('unique_buyers', 2, '≥ 9', 30), sm('net_orders', 2, '≥ 10', 32), sm('shop_rating', 2, '≥ 4.30', 480000, 100000, 2)], ...over });

test('starGuard: HIJAU, transaksi ATAU pendapatan cukup salah satu', () => {
  const o = K.starGuard({ star: landing(), tiers, kamus_sanksi: kamus, musim: seasons }, { sekarang: T('2026-12-10T10:00:00+07:00') });
  assert.equal(o.star, true);
  assert.equal(o.level, 'HIJAU', JSON.stringify(o.alasan));
  const gmv = o.pertahanan.find(b => b.kunci === 'net_gmv');
  assert.equal(gmv.level, 'HIJAU'); assert.match(gmv.catatan, /salah satu/); assert.equal(gmv.margin, -17800000);
});

test('starGuard: KUNING status 3 / poin = batas / chat margin < 5', () => {
  const S = landing();
  S.metrics[1] = sm('crr', 3, '≥ 55.00%', 56250, 100000, 3);
  S.metrics[2] = sm('penalty_points', 3, '≤ 2', 2);
  const o = K.starGuard({ star: S }, { sekarang: T('2026-12-10T10:00:00+07:00') });
  assert.equal(o.level, 'KUNING');
  ada(o, 'KUNING', /Chat Dibalas 56\.25/); ada(o, 'KUNING', /1 poin lagi = Star dicabut/);
  const S2 = landing(); S2.metrics[1] = sm('crr', 2, '≥ 55.00%', 58000, 100000, 3); // status Baik tapi margin 3 poin
  assert.equal(K.starGuard({ star: S2 }).pertahanan.find(b => b.kunci === 'crr').level, 'KUNING');
});

test('starGuard: hanya chat gagal sebelum Jumat 14.00 -> sarankan user banding; poin >= 6 -> Gratis Ongkir', () => {
  const S = landing(); S.metrics[1] = sm('crr', 1, '≥ 55.00%', 50000, 100000, 3);
  const o = K.starGuard({ star: S }, { sekarang: T('2026-12-10T10:00:00+07:00') });
  assert.equal(o.level, 'MERAH'); ada(o, 'MERAH', /USER mengajukan banding Star sebelum 2026-12-11 14:00/);
  const lewat = K.starGuard({ star: S, banding_tip: { appeal_cutoff_time: T('2026-12-11T14:00:00+07:00') } }, { sekarang: T('2026-12-11T15:00:00+07:00') });
  ada(lewat, 'MERAH', /sudah lewat/);
  for (const t of ['2026-12-11T14:01:00+07:00', '2026-12-12T09:00:00+07:00']) { // tanpa API: Jumat 14:01 & Sabtu
    const x = K.starGuard({ star: S }, { sekarang: T(t) });
    ada(x, 'MERAH', /sudah lewat/); assert.ok(!x.alasan.some(y => /banding Star sebelum/.test(y.teks)));
  }
  const S3 = landing(); S3.metrics[2] = sm('penalty_points', 1, '≤ 2', 6);
  const o3 = K.starGuard({ star: S3, poin: { total_point: 6 } });
  ada(o3, 'MERAH', /Gratis Ongkir dinonaktifkan/); ada(o3, 'MERAH', /Bekukan semua saran kampanye/);
  assert.ok(!o3.alasan.some(x => /banding Star sebelum/.test(x.teks))); // bukan hanya chat
});

test('starGuard: Star+ (C) gagal = KUNING, bukan pencabutan; toko bukan Star', () => {
  const o = K.starGuard({ star: landing(), star_plus: { metrics: [sm('crr', 5, '≥ 60.00%', 57000, 100000, 3), sm('net_orders', 4, '≥ 10', 32), sm('net_gmv', 5, '≥ Rp 19000000', 1, 1, 2)] } });
  assert.equal(o.star_plus.find(b => b.kunci === 'crr').level, 'KUNING');
  assert.equal(o.star_plus.find(b => b.kunci === 'net_gmv').level, 'HIJAU');
  ada(o, 'KUNING', /Star\+: Chat Dibalas/);
  assert.equal(K.starGuard({ star: { ps_status_type: 1, metrics: [] } }).star, false);
});

test('nilaiChat: due soon, belum dibalas > 6 jam, agen < 70%, pemulihan', () => {
  const now = T('2026-12-11T12:00:00+07:00'), s = ms => Math.floor(ms / 1000);
  const o = K.nilaiChat({ performa: { total_enquiry: 10, total_responded_rate: 0.6, chat_responded_rate: 0.5, chatbot_responded_rate: 1, chat_response_time: 5000 },
    belum_dibalas: { total: 3, waktu: [s(now - 7 * 3600e3), s(now - 2 * 3600e3), s(now - 40 * 3600e3)] }, antrean: { total_due_soon_conv_count: 1, total_over_due_conv_count: 0 },
    ai: { status: 0, faq_pending: 4 } }, { sekarang: now });
  assert.equal(o.dibalas, 6); assert.deepEqual(o.pulih, { 70: 4, 60: 0, 55: 0 });
  assert.equal(o.level, 'MERAH'); assert.equal(o.belum_dibalas_bisa_diselamatkan, 2);
  ada(o, 'MERAH', /hampir lewat/); ada(o, 'MERAH', /> 6 jam/); ada(o, 'KUNING', /Balasan agen 50%/); ada(o, 'KUNING', /< 70%/); ada(o, 'KUNING', /FAQ/); ada(o, 'KUNING', /AI Chat tidak aktif/);
  assert.equal(K.nilaiChat({ performa: { total_enquiry: 20, total_responded_rate: 0.5, chat_responded_rate: 0.9 } }).level, 'MERAH'); // < 55%
  assert.equal(K.nilaiChat({ performa: { total_enquiry: 20, total_responded_rate: 0.95, chat_responded_rate: 0.95 } }).level, 'HIJAU');
});

test('hanyaAngka & ulasanBuruk: tidak ada teks/PII yang tersimpan', () => {
  assert.deepEqual(K.hanyaAngka({ a: 1, b: 'isi chat', c: { d: true, e: 'x' }, f: [1, 'x'], g: { h: 'x' } }), { a: 1, c: { d: true }, f: [1, undefined] });
  const L = K.ulasanBuruk([
    { product_id: 1001, rating_star: 1, ctime: 1796922000, user_name: 'x', comment: 'x', order_sn: 'x', images: ['x'], reply: null },
    { product_id: 1002, rating_star: 3, ctime: 1796922000, reply: { comment: 'x' } },
    { product_id: 1003, rating_star: 5, ctime: 1796922000 },
  ]);
  assert.deepEqual(L, [{ product_id: '1001', bintang: 1, tanggal: '2026-12-11', dibalas: false }, { product_id: '1002', bintang: 3, tanggal: '2026-12-11', dibalas: true }]);
});

test('nilaiRating: target B, ulasan buruk per produk', () => {
  const o = K.nilaiRating({ bintang: 4.35, dasbor: { metric: { ratings_received: 9, order_review_rate: 0.2, order_review_rate_previous: 0.34, good_rating_rate: 0.85 }, unreplied_bad_ratings: 2 },
    buruk: [{ product_id: '1001', bintang: 1, dibalas: false }, { product_id: '1001', bintang: 2, dibalas: false }, { product_id: '1002', bintang: 3, dibalas: true }] }, { targetB: 4.3 });
  assert.equal(o.level, 'KUNING'); assert.deepEqual(o.per_produk, [{ product_id: '1001', belum_dibalas: 2 }]);
  ada(o, 'KUNING', /tipis/); ada(o, 'KUNING', /balas hari ini/); ada(o, 'KUNING', /Tingkat ulasan turun/); ada(o, 'KUNING', /Ulasan baik 85%/);
  assert.equal(K.nilaiRating({ bintang: 4.2 }).level, 'MERAH');
});

// Pengganti get() jalankanKolektor: setiap path wajib lolos guard baca-saja.
function palsu(jawab) {
  const panggil = [];
  const get = async (p, opt = {}) => { cekPath(p, opt.method || 'GET', opt.body); panggil.push(p); return jawab(p); };
  return { get, panggil };
}

test('kumpulKesehatan: hanya GET baca, riwayat poin memakai tanggal musim, error per bagian', async () => {
  const { get, panggil } = palsu(p => {
    if (p.endsWith('shops/overview')) return { status: 200, data: { penalty_point: 2 } };
    if (p.endsWith('metric/configs')) return { status: 200, data: configs };
    if (p.endsWith('penalty/seasons')) return { status: 200, data: seasons };
    if (p.includes('available_time_range')) return { status: 200, data: { available_end_time_dt: '20261206' } };
    if (p.includes('penalty/points')) return p.includes('start_dt=20260928&end_dt=20261227') ? { status: 200, data: { shop_point_list: [], total: 0 } } : { status: -1900000, error: 'failed to parse compact dt' };
    if (p.includes('violations')) return { status: 200, data: { violation_list: [{ violation_id: 5, translation_list: [{ language: 'EN', text: 'x' }, { language: 'ID', text: 'y' }] }] } };
    if (p.includes('landing_page')) return landing();
    if (p.includes('time_list')) return { code: 0, data: [['08/12/2026', '15/12/2026'], ['01/12/2026', '08/12/2026']] };
    if (p.includes('checking_page/metric_list')) return { code: 0, data: { metrics: [] } };
    if (p.includes('appeal_ticket/list')) return { code: 200, data: { count: 0, data: [{ x: 1 }] } };
    if (p.includes('shops/metric_list')) return { status: 500, error: 'x' };
    return { status: 200, data: {} };
  });
  const D = await K.kumpulKesehatan(get);
  assert.ok(panggil.length <= 25, String(panggil.length));
  assert.deepEqual(D.poin_kasus, { shop_point_list: [], total: 0 });
  assert.match(D._error.metric_list, /status 500/);
  assert.equal(D.star.ps_status_type, 2);
  assert.ok(panggil.some(p => p.includes('start_time=08/12/2026&end_time=15/12/2026')));
  assert.deepEqual(D.banding_star, { count: 0 });
  assert.deepEqual(D.pelanggaran.violation_list[0].translation_list, [{ language: 'ID', text: 'y' }]);
  assert.ok(D.musim.penalty_season_list.length <= 4);
  assert.ok(!panggil.some(p => /ps\/appeal\/tip|toggles/.test(p))); // ditolak guard -> tidak dipanggil
});

test('kumpulChat & kumpulRating: tanpa isi chat / nama / komentar', async () => {
  const { get } = palsu(p => {
    if (p.includes('chat_performance_v2')) return { total_enquiry: 12, total_responded_rate: 0.58, show_toggle_metric: 'x' };
    if (p.includes('non-responded')) return { code: 0, data: { total: 2, non_responded_item: [{ sender: 'x', send_msg: 'x', send_msg_id: 'x', sent_timestamp: 1796922000 }] } };
    if (p.includes('funnel')) return { code: 0, data: { chats_enquired: 12, customer_satisfaction: -1000000, catatan: 'x' } };
    if (p.includes('get_status')) return { status: 200, data: { status: 1 } };
    if (p.includes('questions/overview')) return { code: 0, data: { pending_count: 3 } };
    if (p.includes('get_rating_dashboard')) return { code: 0, data: { metric: { ratings_received: 9 }, unreplied_bad_ratings: 1, message: 'x' } };
    if (p.includes('get_shop_info')) return { code: 0, data: { rating_star: 4.8, weight_unit: 'x' } };
    if (p.includes('search_shop_rating_comments_new')) return { code: 0, data: { counts: { all_count: 78, to_reply_count: 1 }, list: [{ product_id: 1001, rating_star: 2, ctime: 1796922000, user_name: 'x', comment: 'x', order_sn: 'x' }] } };
    return { code: 0, data: {} };
  });
  const C = await K.kumpulChat(get, { shopId: 1001 });
  const teks = JSON.stringify(C);
  assert.ok(!/sender|send_msg|"x"/.test(teks), teks);
  assert.deepEqual(C.belum_dibalas, { total: 2, waktu: [1796922000] });
  assert.equal(C.ai.status, 1); assert.equal(C.ai.faq_pending, 3);
  const R = await K.kumpulRating(get);
  const tr = JSON.stringify(R);
  assert.ok(!/user_name|comment"|order_sn|"x"/.test(tr), tr);
  assert.equal(R.bintang, 4.8); assert.equal(R.counts.all_count, 78);
  assert.deepEqual(R.buruk, [{ product_id: '1001', bintang: 2, tanggal: '2026-12-11', dibalas: false }]);
});
