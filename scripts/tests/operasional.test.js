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

test('nilaiTenggat: MERAH terlambat & < 2 jam sebelum batal otomatis, KUNING <6 jam, Instant belum cetak', () => {
  const P = [
    { order_id: 1, tahap: 'proses', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T11:30:00+07:00') }, // 1,5 jam lagi batal
    { order_id: 2, tahap: 'proses', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-12T23:59:00+07:00') }, // terlambat
    { order_id: 3, tahap: 'proses', ship_by_date: S('2026-12-11T14:00:00+07:00'), acl1_arrange_ship_date: S('2026-12-13T23:59:00+07:00') },       // < 6 jam
    { order_id: 4, tahap: 'proses', ship_by_date: S('2026-12-12T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-14T23:59:00+07:00') }, // > 24 jam
    { order_id: 5, tahap: 'proses', ship_by_date: S('2026-12-09T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T08:00:00+07:00') }, // lewat batas batal
    { order_id: 6, tahap: 'diproses', ship_by_date: S('2026-12-11T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-11T20:00:00+07:00') },          // kurir belum terima < 24 jam
    { order_id: 9, tahap: 'diproses', ship_by_date: S('2026-12-10T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-12T20:00:00+07:00') },          // sudah diatur tapi batas kirim lewat = tetap TERLAMBAT
    { order_id: 7, tahap: 'diproses', ship_by_date: S('2026-12-11T23:59:00+07:00'), acl2_3pl_ack_date: S('2026-12-13T23:59:00+07:00') },
  ];
  const o = O.nilaiTenggat(P, { sekarang: now });
  const by = Object.fromEntries(o.pesanan.map(r => [r.order_id, r]));
  assert.equal(by[1].level, 'MERAH'); assert.equal(by[1].sisa_jam_batal, 1.5); assert.match(by[1].aksi, /SEKARANG/);
  assert.equal(by[5].level, 'MERAH'); assert.match(by[5].aksi, /lewat batas batal/);
  assert.equal(by[2].level, 'MERAH'); assert.equal(by[2].kategori, 'TERLAMBAT'); // ritme-kerja §2.1: lewat batas kirim = MERAH
  assert.equal(by[3].level, 'KUNING'); assert.equal(by[3].kategori, '<6 jam');
  assert.equal(by[4].level, 'HIJAU'); assert.equal(by[4].kategori, '>24 jam');
  assert.equal(by[6].level, 'KUNING'); assert.equal(by[6].kategori, '<24 jam');
  assert.equal(by[9].level, 'MERAH'); assert.equal(by[9].kategori, 'TERLAMBAT');
  assert.equal(by[7].level, 'HIJAU'); assert.equal(by[7].kategori, '>24 jam'); // sudah diatur: acuan = batas kurir terima
  assert.equal(o.pesanan[0].level, 'MERAH');
  assert.equal(o.level, 'MERAH'); ada(o, 'MERAH', /2 pesanan < 2 jam/); ada(o, 'MERAH', /lewat batas kirim/);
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

test('nilaiTenggat 2 gudang: per_gudang, alasan menyebut gudang, Dikelola Shopee tidak dihitung MERAH', () => {
  const P = [
    { order_id: 11, tahap: 'proses', location_id: 'GA', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T11:00:00+07:00') }, // MERAH
    { order_id: 12, tahap: 'proses', location_id: 'GB', ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-12T23:59:00+07:00') }, // terlambat
    { order_id: 13, tahap: 'proses', location_id: 'GB', ship_by_date: S('2026-12-12T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-14T23:59:00+07:00') },
    { order_id: 14, tahap: 'proses', location_id: 'GA', is_fbs: true, ship_by_date: S('2026-12-10T23:59:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T10:30:00+07:00') },
  ];
  const o = O.nilaiTenggat(P, { sekarang: now, multiGudang: true });
  assert.deepEqual(o.per_gudang.GA, { jumlah: 2, level: 'MERAH', merah: 1, terlambat: 1 });
  assert.deepEqual(o.per_gudang.GB, { jumlah: 2, level: 'MERAH', merah: 1, terlambat: 1 });
  const by = Object.fromEntries(o.pesanan.map(r => [r.order_id, r]));
  assert.equal(by[14].level, 'HIJAU'); assert.equal(by[14].dikelola_shopee, true); assert.match(by[14].aksi, /gudang Shopee/);
  ada(o, 'MERAH', /^1 pesanan < 2 jam.*gudang GA: 1\)/); ada(o, 'MERAH', /lewat batas kirim.*gudang GA: 1, gudang GB: 1/);
  assert.equal(O.nilaiTenggat(P.slice(0, 1), { sekarang: now, multiGudang: true }).per_gudang, null); // 1 gudang: perilaku lama
  // Toko tidak terdeteksi Multi-Gudang: id lokasi (mungkin salah tangkap) tidak memecah alarm.
  const satu = O.nilaiTenggat(P, { sekarang: now });
  assert.equal(satu.per_gudang, null); assert.ok(!satu.alasan.some(x => /gudang GA/.test(x.teks)));
  // is_fbs bernilai angka (pola is_managed: 0/1) tetap dikenali.
  assert.equal(O.nilaiTenggat([{ ...P[3], is_fbs: 1 }], { sekarang: now }).pesanan[0].level, 'HIJAU');
  assert.equal(O.nilaiTenggat([{ ...P[3], is_fbs: 0 }], { sekarang: now }).pesanan[0].level, 'MERAH');
});

test('ekstrakPesanan: field gudang hanya dari kartu/order_ext_info/package_ext_info_list, bukan alamat pembeli', () => {
  const kartu = { order_id: 21, buyer_address: { location_id: 'ALAMAT_PEMBELI' }, order_ext_info: { ship_by_date: 1 }, package_ext_info_list: [{ warehouse_id: 'GX', is_fbs: 0 }] };
  const [o] = O.ekstrakPesanan({ data: { card_list: [{ order_card: kartu }] } });
  assert.equal(o.location_id, undefined); assert.equal(o.warehouse_id, 'GX'); assert.equal(o.is_fbs, 0);
  const [o2] = O.ekstrakPesanan({ data: { card_list: [{ order_id: 22, location_id: 'GA', logistics: { location_id: 'KURIR' } }] } });
  assert.equal(o2.location_id, 'GA');
});

const produkGudang = (id, nama, sd, tag = {}) => ({ id, name: nama, cover_image: 'x', model_list: [{ id: id * 10, name: 'M', tag, stock_detail: sd }] });

test('barisStok + nilaiStokGudang: 2 gudang, SKU bolong, stok gudang Shopee habis, 1 gudang = HIJAU', () => {
  const L = [
    produkGudang(1, 'Produk A', { total_seller_stock: 50, total_shopee_stock: 0, seller_stock_list: [{ location_id: 'GA', stock: 50 }, { location_id: 'GB', stock: 0 }] }),
    produkGudang(2, 'Produk B', { total_seller_stock: 30, total_shopee_stock: 0, seller_stock_list: [{ location_id: 'GA', stock: 10 }, { location_id: 'GB', stock: 20 }] }),
    produkGudang(3, 'Produk C', { total_seller_stock: 5, total_shopee_stock: 0, model_shopee_stock_sold_out: true, advanced_stock: { in_transit_stock: 12 } }, { is_partial_fulfillment: true }),
  ];
  const B = O.barisStok(L);
  assert.equal(B.length, 3); assert.ok(!JSON.stringify(B).includes('cover'));
  assert.deepEqual(B[0].per_lokasi, [{ gudang: 'GA', stok: 50 }, { gudang: 'GB', stok: 0 }]);
  const o = O.nilaiStokGudang(B, { alamat: { pickup: 1, retur: 2, first_mile: [1, 3] } });
  assert.equal(o.multi_gudang, true); assert.equal(o.dikelola_shopee, true);
  assert.deepEqual(o.per_gudang, { GA: { sku: 2, kosong: 0, unit: 60 }, GB: { sku: 2, kosong: 1, unit: 20 } });
  assert.deepEqual(o.sku_bolong, ['Produk A / M']);
  ada(o, 'KUNING', /1 SKU kosong di sebagian gudang.*Produk A/); ada(o, 'KUNING', /gudang Shopee habis.*Produk C/);
  ada(o, 'HIJAU', /perjalanan.*12 unit/); ada(o, 'HIJAU', /Alamat retur berbeda/); ada(o, 'HIJAU', /2 alamat pickup/);
  assert.equal(o.level, 'KUNING');
  const buta = O.nilaiStokGudang(O.barisStok([produkGudang(5, 'Produk E', { total_seller_stock: 9 })]), { multi_gudang: true });
  assert.equal(buta.level, 'KUNING'); ada(buta, 'KUNING', /stok per lokasi tidak terbaca/);
  const satu = O.nilaiStokGudang(O.barisStok([produkGudang(4, 'Produk D', { total_seller_stock: 9, total_shopee_stock: 0 })]), { alamat: { pickup: 1, retur: 1 } });
  assert.equal(satu.level, 'HIJAU'); assert.equal(satu.multi_gudang, false); assert.equal(satu.per_gudang, null); ada(satu, 'HIJAU', /1 gudang/);
});

test('kumpulGudang: endpoint baca lolos guard, alamat hanya id, paging produk', async () => {
  const { get, panggil } = palsu((p, b) => {
    if (p.includes('whitelist/check')) return { is_warehouse: true };
    if (p.includes('check_mart_outlet')) return { is_using_mwh: true, show_outlet_tab: false };
    if (p.includes('get_shop_address')) return { code: 0, data: { pickup_address_id: 7, return_address_id: 7, first_mile_pickup_address_ids: null, full_address: 'x' } };
    if (p.includes('get_shop_metric')) return { code: 0, data: { is_new_shop: true, is_managed: 0 } };
    const pg = Number(new URL(p, 'https://a').searchParams.get('page_number'));
    return { code: 0, data: { page_info: { total: 50 }, products: Array.from({ length: pg === 1 ? 48 : 2 }, (_, i) => produkGudang(pg * 100 + i, 'P', { total_seller_stock: 1 })).map((x, i) => ({ ...x, create_time: S('2026-11-20T00:00:00+07:00') + i })) } };
  });
  const D = await O.kumpulGudang(get, { halaman: 3 });
  assert.equal(D.whitelist, true); assert.deepEqual(D.mwh, { is_using_mwh: true, show_outlet_tab: false });
  assert.deepEqual(D.alamat, { pickup: 7, retur: 7, first_mile: [], inbound: null }); assert.ok(!JSON.stringify(D).includes('"x"'));
  assert.deepEqual(D.toko, { is_new_shop: true, is_managed: 0 });
  assert.equal(D.produk.length, 50); assert.equal(panggil.filter(x => x.p.includes('search_product_list')).length, 2);
  assert.equal(D.produk_tertua, T('2026-11-20T00:00:00+07:00'));
});

test('kumpulGudang: paging dihitung per PRODUK, bukan per baris model', async () => {
  const { get, panggil } = palsu(p => {
    if (!p.includes('search_product_list')) return { code: 0, data: {} };
    const pg = Number(new URL(p, 'https://a').searchParams.get('page_number'));
    const n = pg === 1 || pg === 2 ? 48 : 4; // total 100 produk x 2 model
    return { code: 0, data: { page_info: { total: 100 }, products: Array.from({ length: n }, (_, i) => ({ id: pg * 100 + i, name: 'P', model_list: [{ id: 1, stock_detail: {} }, { id: 2, stock_detail: {} }] })) } };
  });
  const D = await O.kumpulGudang(get, { halaman: 3 });
  assert.equal(panggil.filter(x => x.p.includes('search_product_list')).length, 3);
  assert.equal(D.produk.length, 200); assert.equal(D._error.terpotong, undefined);
  const D2 = await O.kumpulGudang(get, { halaman: 2 });
  assert.match(D2._error.terpotong, /lebih dari 96 produk/);
});

test('tahapToko: nol/awal/tumbuh/sepi/normal/tidak diketahui', () => {
  assert.equal(O.tahapToko({ pesanan_30: 0, umur_hari: 10 }).tahap, 'nol');
  assert.equal(O.tahapToko({ pesanan_30: 0, is_new_shop: true }).tahap, 'nol');
  assert.equal(O.tahapToko({ is_new_shop: true }).tahap, 'awal');
  assert.equal(O.tahapToko({}).tahap, 'tidak diketahui');
  assert.equal(O.tahapToko({ pesanan_30: -5, umur_hari: 10 }).tahap, 'tidak diketahui');
  assert.equal(O.tahapToko({ pesanan_30: 4, umur_hari: 60 }).tahap, 'awal');
  // Toko LAMA yang sepi/mati suri bukan toko baru: alarm tidak ditekan.
  for (const x of [{ pesanan_30: 0, umur_hari: 400 }, { pesanan_30: 0, umur_hari: 2000 }, { pesanan_30: 3, umur_hari: 900 }, { pesanan_30: 0 }, { pesanan_30: 3, is_new_shop: false, umur_hari: 20 }]) {
    const s = O.tahapToko(x); assert.equal(s.tahap, 'sepi', JSON.stringify(x)); assert.equal(s.tekan_alarm, false); assert.match(s.rujukan, /strategi\.md/);
  }
  assert.equal(O.tahapToko({ pesanan_30: 0, umur_hari: 10 }).tekan_alarm, true);
  const t = O.tahapToko({ pesanan_30: 40, umur_hari: 20 });
  assert.deepEqual(t, { tahap: 'tumbuh', baru: true, muda: true, tekan_alarm: false, baseline_30_hari: true, rujukan: 'toko-baru.md §4 (10 → 100 pesanan)' });
  assert.equal(O.tahapToko({ pesanan_30: 40, umur_hari: 400 }).tahap, 'normal');
  assert.equal(O.tahapToko({ pesanan_30: 150, is_new_shop: true }).tahap, 'normal');
});
