// Uji operasional.js (offline, data sintetis berbentuk respons nyata yang disamarkan). node --test scripts/tests/operasional.test.js
const test = require('node:test');
const assert = require('node:assert');
const { cekPath } = require('../cdp');
const O = require('../operasional');

const T = s => Date.parse(s);
const S = s => Math.floor(T(s) / 1000);
const now = T('2026-12-11T10:00:00+07:00');
const ada = (o, lv, re) => assert.ok(o.alasan.some(x => x.level === lv && re.test(x.teks)), `${lv} ${re} tidak ada: ${JSON.stringify(o.alasan)}`);

function palsu(jawab) {
  const panggil = [];
  const get = async (p, opt = {}) => { cekPath(p, opt.method || 'GET', opt.body); panggil.push({ p, body: opt.body }); return jawab(p, opt.body); };
  return { get, panggil };
}

test('ekstrakPesanan: hanya field tenggat, data pembeli dibuang', () => {
  const resp = { code: 0, data: { card_list: [
    { order_card: { card_header: { order_id: 1001, order_sn: 'x' }, buyer_info: { name: 'x', phone: 'x' }, order_ext_info: { ship_by_date: S('2026-12-11T23:59:00+07:00') },
      package_ext_info_list: [{ acl1_arrange_ship_date: S('2026-12-13T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-15T23:59:00+07:00') }], fulfillment_info: { masked_channel_id: 8005 }, shipping_address: 'x' } },
    { order_card: { card_header: { order_id: 1002 }, order_ext_info: { ship_by_date: S('2026-12-12T23:59:00+07:00') } } },
  ] } };
  const L = O.ekstrakPesanan(resp);
  assert.deepEqual(L[0], { tahap: 'proses', order_id: 1001, ship_by_date: S('2026-12-11T23:59:00+07:00'), acl1_arrange_ship_date: S('2026-12-13T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-15T23:59:00+07:00'), masked_channel_id: 8005 });
  assert.equal(L.length, 2);
  assert.ok(!/order_sn|phone|name|address/.test(JSON.stringify(L)));
});

test('nilaiTenggat: MERAH < 2 jam sebelum batal otomatis, KUNING terlambat/<6 jam, Instant belum cetak', () => {
  const P = [
    { order_id: 1, tahap: 'proses', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T11:30:00+07:00') }, // 1,5 jam lagi batal
    { order_id: 2, tahap: 'proses', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-12T23:59:00+07:00') }, // terlambat
    { order_id: 3, tahap: 'proses', ship_by_date: S('2026-12-11T14:00:00+07:00'), acl1_arrange_ship_date: S('2026-12-13T23:59:00+07:00') },       // < 6 jam
    { order_id: 4, tahap: 'proses', ship_by_date: S('2026-12-12T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-14T23:59:00+07:00') }, // > 24 jam
    { order_id: 5, tahap: 'proses', ship_by_date: S('2026-12-09T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T08:00:00+07:00') }, // lewat batas batal
    { order_id: 6, tahap: 'diproses', ship_by_date: S('2026-12-10T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-11T20:00:00+07:00') },          // kurir belum terima < 24 jam
    { order_id: 7, tahap: 'diproses', ship_by_date: S('2026-12-11T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-13T23:59:00+07:00') },
  ];
  const o = O.nilaiTenggat(P, { sekarang: now });
  const by = Object.fromEntries(o.pesanan.map(r => [r.order_id, r]));
  assert.equal(by[1].level, 'MERAH'); assert.equal(by[1].sisa_jam_batal, 1.5); assert.match(by[1].aksi, /SEKARANG/);
  assert.equal(by[5].level, 'MERAH'); assert.match(by[5].aksi, /lewat batas batal/);
  assert.equal(by[2].level, 'KUNING'); assert.equal(by[2].kategori, 'TERLAMBAT');
  assert.equal(by[3].level, 'KUNING'); assert.equal(by[3].kategori, '<6 jam');
  assert.equal(by[4].level, 'HIJAU'); assert.equal(by[4].kategori, '>24 jam');
  assert.equal(by[6].level, 'KUNING'); assert.equal(by[6].kategori, '<24 jam');
  assert.equal(by[7].level, 'HIJAU'); assert.equal(by[7].kategori, '>24 jam'); // sudah diatur: acuan = batas kurir terima
  assert.equal(o.pesanan[0].level, 'MERAH');
  assert.equal(o.level, 'MERAH'); ada(o, 'MERAH', /2 pesanan < 2 jam/); ada(o, 'KUNING', /lewat batas kirim/);
  const i = O.nilaiTenggat([], { instantBelumCetak: 2 });
  assert.equal(i.level, 'MERAH'); ada(i, 'MERAH', /Instant belum dicetak/);
  assert.equal(O.nilaiTenggat([]).level, 'HIJAU');
  assert.equal(O.nilaiTenggat([{ order_id: 8, tahap: 'proses', fulfillment_channel_id: 8007 }]).pesanan[0].instant, true);
});

test('kumpulTenggat: POST baca lolos guard, kartu per 5 pesanan, batas --maks', async () => {
  const { get, panggil } = palsu((p, b) => {
    if (p.endsWith('search_order_list_index')) {
      const n = b.filter.order_to_ship_status === 1 ? 12 : 3;
      return { code: 0, data: { index_list: Array.from({ length: n }, (_, i) => ({ order_id: (b.filter.order_to_ship_status === 1 ? 1000 : 2000) + i })) } };
    }
    if (p.endsWith('get_order_list_card_list')) return { code: 0, data: { card_list: b.order_param_list.map(x => ({ order_card: { card_header: { order_id: x.order_id }, buyer_info: { name: 'x' }, order_ext_info: { ship_by_date: 1797000000 } } })) } };
    if (p.includes('instant_order_banner')) return { code: 0, data: { count: 1, to_print_count: 1 } };
    return { code: 0, data: { order_number: 2, return_number: 0 } };
  });
  const D = await O.kumpulTenggat(get, { shopId: 1001, maks: 13 });
  assert.equal(D.pesanan.length, 13);
  assert.equal(D.pesanan.filter(x => x.tahap === 'diproses').length, 1);
  assert.match(D._error.terpotong_diproses, /3 pesanan, dibaca 1/);
  const kartu = panggil.filter(x => x.p.endsWith('card_list'));
  assert.ok(kartu.every(x => x.body.order_param_list.length <= 5 && x.body.order_param_list[0].shop_id === 1001));
  assert.ok(panggil.length <= 40);
  assert.deepEqual(D.instant, { count: 1, to_print_count: 1 });
  assert.ok(!JSON.stringify(D).includes('"x"'));
});

const kasus = (et, alasan, over = {}) => ({ entity_type: et, return_id: 3000 + Math.floor(Math.random() * 1000), request_reason_text: alasan, request_solution_text: 'Pengembalian dana tanpa barang',
  header: { status_text: 'Dana Dikembalikan ke Pembeli', attribute_list: { return_attributes: {} } }, forward_logistics_info: { shipping_carrier: 'Kurir A' }, display_refund_amount: '10000.00',
  buyer: { name: 'x' }, ...over });

test('ringkasRetur: hitungan, saran per alasan, tenggat < 24 jam, tanpa PII', () => {
  const K = [kasus(1, 'Stok habis'), kasus(1, 'Aktivitas tidak wajar'), kasus(1, 'Aktivitas tidak wajar'), kasus(1, 'Tidak ada pembayaran'), kasus(2, 'Barang pecah/hancur'),
    kasus(2, 'Ubah alamat', { header: { status_text: 'Perlu Ditanggapi', attribute_list: { return_attributes: { seller_due_date: S('2026-12-11T20:00:00+07:00'), return_by_date: S('2026-12-20T00:00:00+07:00') } } } }),
    kasus(3, 'Pengiriman gagal', { forward_logistics_info: { shipping_carrier: 'Kurir B' } })];
  const B = K.map(O.barisRetur);
  assert.ok(!/buyer|"x"/.test(JSON.stringify(B)));
  const o = O.ringkasRetur(B, { sekarang: now });
  assert.equal(o.jumlah, 7); assert.equal(o.refund_total, 70000);
  assert.deepEqual(o.per_jenis[0], ['Pembatalan', 4]);
  assert.deepEqual(o.per_kurir[0], ['Kurir A', 6]);
  ada(o, 'MERAH', /Stok habis.*NFR/); ada(o, 'KUNING', /tidak wajar.*kuota voucher/); ada(o, 'KUNING', /pecah.*Asuransi/);
  assert.ok(!o.alasan.some(x => /pembayaran/.test(x.teks))); // 1 dari 7 < ambang 3
  assert.equal(o.mendesak.length, 1); assert.equal(o.mendesak[0].tenggat, '2026-12-11T20:00:00+07:00'); ada(o, 'MERAH', /tenggat < 24 jam/);
  assert.equal(o.level, 'MERAH');
  const sekali = O.ringkasRetur([kasus(1, 'Aktivitas tidak wajar')].map(O.barisRetur), { sekarang: now });
  assert.equal(sekali.level, 'HIJAU'); // 1× belum pola
});

test('kumpulRetur: paging 40 berhenti di halaman pendek, PII disaring', async () => {
  const { get, panggil } = palsu((p, b) => {
    if (p.endsWith('get_exceptional_case_list')) return { code: 0, data: { exceptional_case_list: Array.from({ length: b.page_number === 1 ? 40 : 5 }, () => kasus(1, 'Stok habis')) } };
    return { code: 0, data: { key_action_count_list: [{ type: 1, count: 2 }], buyer_name: 'x' } };
  });
  const D = await O.kumpulRetur(get, { halaman: 3 });
  assert.equal(D.kasus.length, 45);
  assert.equal(panggil.filter(x => x.p.endsWith('get_exceptional_case_list')).length, 2);
  assert.ok(!JSON.stringify(D).includes('"x"'));
});

test('ringkasEkspor & kumpulEkspor: laporan hampir kedaluwarsa, pengingat laporan terkunci', async () => {
  const per = { ps_reports_order: [{ sub_type: 'ps_reports_order_completed', status: 2, record_numbers: 38, create_time: S('2026-06-20T10:00:00+07:00'), file_name: 'Order.completed.20260501_20260531.xlsx' },
    { sub_type: 'ps_reports_order_completed', status: 2, record_numbers: 40, create_time: S('2026-06-01T10:00:00+07:00') }] };
  const o = O.ringkasEkspor(per, { sekarang: T('2026-12-03T10:00:00+07:00') });
  assert.equal(o.terakhir.ps_reports_order_completed.baris, 38);
  ada(o, 'KUNING', /6 bulan/); ada(o, 'KUNING', /Laporan Penghasilan/); // awal bulan -> KUNING
  assert.equal(O.ringkasEkspor({}, { sekarang: T('2026-12-20T10:00:00+07:00') }).level, 'HIJAU');
  const { get, panggil } = palsu(p => (p.includes('ps_reports_order') ? { code: 0, data: { list: [{ sub_type: 'a', status: 2, create_time: 1, extra: 'x' }] } } : { code: 1, message: 'invalid' }));
  const D = await O.kumpulEkspor(get, { jenis: ['ps_reports_order', 'ps_lain'] });
  assert.deepEqual(Object.keys(D.per), ['ps_reports_order']); assert.match(D._error.ps_lain, /code 1/);
  assert.ok(!JSON.stringify(D.per).includes('extra'));
  assert.equal(panggil.length, 2);
});
