// node --test "scripts/tests/*.test.js" — keuangan.js, data sintetis saja (ID 1001.., angka bulat).
const test = require('node:test');
const assert = require('node:assert');
const K = require('../keuangan');
const f = require('../fees');
const { cekPath } = require('../cdp');

const SEKARANG = Date.parse('2026-12-11T05:00:00Z'); // 11-12-2026 12:00 WIB
const ada = (L, lvl, re) => L.some(t => t.lvl === lvl && re.test(t.teks));
const getPalsu = (peta, log = []) => async (p, opt = {}) => {
  cekPath(p, opt.method || 'GET', opt.body); log.push(p);
  const kunci = Object.keys(peta).find(x => p.startsWith(x));
  if (!kunci) throw new Error('tak terduga: ' + p);
  return typeof peta[kunci] === 'function' ? peta[kunci](p, opt) : peta[kunci];
};

// Rincian penghasilan sintetis dalam satuan API (Rp ×100.000).
const n = (field_id, field_name, display_name, rp, sub = [], ext_info = {}) => ({ field_id, field_name, display_name, amount: Math.round(rp * 1e5), sub_breakdown: sub, ext_info });
function income({ sub = 20000, admin = 1800, rate = 9000, gox = 1900, grup = 'Ukuran Biasa (Kategori F)', layanan = [['Biaya Layanan Promo XTRA', 900]], pph = 0, ams = 0, lain = [], qty = 2, voucherPembeli = 0, ekstra = [] } = {}) {
  const lay = layanan.reduce((s, x) => s + x[1], 0);
  const top = [
    n(1, 'MERCHANDISE_SUBTOTAL', 'Subtotal Pesanan', sub),
    n(50, 'SHIPPING_SUBTOTAL', 'Subtotal Ongkos Kirim', 0, [n(52, 'ACTUAL_SHIPPING_FEE', 'Ongkir ke Jasa Kirim', -9000), n(54, 'SHIPPING_REBATE_FROM_SHOPEE', 'Potongan Ongkir dari Shopee', 9000)]),
    n(4100, 'PLATFORM_FEES', 'Biaya Platform', -(admin + 1250), [n(151, 'COMMISSION_FEE', 'Biaya Administrasi', -admin, [], { commission_fee_infos: [{ fee_rate: rate, rule_id: 1 }] }), n(176, 'SELLER_ORDER_PROCESSING_FEE', 'Biaya Proses Pesanan', -1250)]),
    ...(gox ? [n(4101, 'FSS_FEES', 'Biaya Gratis Ongkir XTRA', -gox, [n(9000, '', grup, -gox)])] : []),
    ...(lay ? [n(4102, 'SERVICE_FEES', 'Biaya Layanan', -lay, layanan.map(([l, v]) => n(9000, '', l, -v)))] : []),
    ...(ams ? [n(4103, 'PROMOTION_FEES', 'Biaya Promosi', -ams, [n(166, 'AMS_COMMISSION_FEE', 'Biaya Komisi AMS', -ams)])] : []),
    ...(lain.length ? [n(4104, 'OTHER_FEES', 'Biaya Lainnya', -lain.reduce((s, x) => s + x[1], 0), lain.map(([l, v]) => n(9001, '', l, -v)))] : []),
    ...(pph ? [n(173, 'TAX_SUBTOTAL', 'Pajak', -pph, [n(5005, 'ID_WHT', 'PPh 22', -pph)])] : []),
    ...ekstra,
  ];
  const escrow = top.reduce((s, x) => s + x.amount, 0) / 1e5;
  return { code: 0, data: { order_info: { status: 11 }, seller_income_breakdown: { breakdown: [...top, n(250, 'ESCROW_AMOUNT', 'Total Penghasilan', escrow)] },
    buyer_payment_breakdown: { breakdown: [n(1, 'MERCHANDISE_SUBTOTAL', 'Subtotal', sub), ...(voucherPembeli ? [n(6, 'SELLER_VOUCHER_DISCOUNT', 'Voucher Toko', -voucherPembeli)] : [])] },
    order_item_list: { order_items: [{ item_id: 2001, amount: qty, price: (sub / qty) * 1e5, model_name: 'Varian A' }] }, adjustment_info: { total_adjustment_amount: 0 } } };
}
const order = (tgl, o = {}) => ({ code: 0, data: { create_time: Date.parse(tgl + 'T10:00:00+07:00') / 1000, status: 4, buyer_user: { user_name: 'x' }, shipping_address: 'x', order_items: [{ amount: 2 }], ...o } });
const pesanan = (id, tgl, opsi) => K.ringkasPenghasilan(id, order(tgl).data, income(opsi).data);

test('ringkasPenghasilan: angka saja, fee_rate per mil, tanpa PII', () => {
  const p = pesanan('1001', '2026-12-05');
  assert.deepEqual(p.fee_rate, [9]);
  assert.equal(p.qty, 2);
  assert.equal(p.penjual.find(x => x.id === 151).rp, -1800);
  assert.ok(!JSON.stringify(p).match(/user_name|address|ext_info|"ext"/));
});

test('rekon: pesanan normal tarif baru = OK (selisih 0)', () => {
  const r = K.rekonPesanan(pesanan('1001', '2026-12-05'));
  assert.equal(r.status, 'OK');
  assert.equal(r.selisih, 0);
  assert.equal(r.gox_grup, 'F biasa');
  assert.deepEqual(r.baris.map(b => [b.nama, b.rp_rumus, b.rp_nyata]), [['admin', 1800, 1800], ['GOX F biasa', 1900, 1900], ['Promo XTRA', 900, 900], ['proses', 1250, 1250]]);
  assert.equal(r.escrow, 14150);
});

test('rekon: tarif mengikuti tanggal DIBUAT (GOX lama) + PPh 22 + AMS di luar rumus', () => {
  const r = K.rekonPesanan(pesanan('1002', '2026-11-20', { gox: 1200, grup: 'Ukuran Biasa (Kategori E)', pph: 100, ams: 500 }));
  assert.equal(r.status, 'OK');
  assert.ok(r.baris.some(b => b.nama === 'GOX E biasa (tarif lama)' && b.rp_rumus === 1200));
  assert.ok(r.baris.some(b => b.nama === 'PPh 22' && b.rp_rumus === 100));
  assert.deepEqual(r.lain, [{ nama: 'komisi AMS', rp: 500 }]);
  assert.equal(r.pph, true);
});

test('rekon: deteksi tarif berubah, biaya baru, PPh muncul, biaya lainnya, pembulatan ±1 tetap OK', () => {
  const gox = K.rekonPesanan(pesanan('1003', '2026-12-05', { gox: 2000 }));
  assert.equal(gox.status, 'CEK');
  assert.ok(ada(gox.temuan, 'KUNING', /GOX F biasa: nyata Rp2\.000 \(10%\) vs rumus Rp1\.900 \(tabel 9\.5%\).*tarif\/grup GOX berubah/));
  const baru = K.rekonPesanan(pesanan('1004', '2026-12-05', { layanan: [['Biaya Layanan Promo XTRA', 900], ['Biaya Layanan Baru X', 300]] }));
  assert.equal(baru.status, 'CEK');
  assert.ok(ada(baru.temuan, 'MERAH', /layanan: Biaya Layanan Baru X.*biaya baru/));
  const pph = K.rekonPesanan(pesanan('1005', '2026-09-20', { gox: 1300, grup: 'Ukuran Biasa (Kategori F)', pph: 100 })); // sebelum PPh berlaku
  assert.ok(ada(pph.temuan, 'KUNING', /PPh 22: nyata Rp100/));
  const lain = K.rekonPesanan(pesanan('1006', '2026-12-05', { lain: [['Premi Asuransi', 200]] }));
  assert.ok(ada(lain.temuan, 'KUNING', /lainnya: Premi Asuransi Rp200/));
  assert.equal(lain.status, 'OK');                                       // di luar rumus harga: dilaporkan, bukan selisih
  assert.equal(K.rekonPesanan(pesanan('1007', '2026-12-05', { admin: 1801 })).status, 'OK');
  const tanpaGrup = K.rekonPesanan(pesanan('1008', '2026-12-05', { grup: 'Biaya GOX' }));
  assert.equal(tanpaGrup.status, 'CEK');
});

test('rekon: voucher toko ditanggung penjual vs didanai Shopee', () => {
  const v = 2000, basis = 18000;
  const pen = K.rekonPesanan(pesanan('1009', '2026-12-05', { voucherPembeli: v, admin: 1620, gox: 1710, layanan: [['Biaya Layanan Promo XTRA', 810]], ekstra: [n(99, 'SELLER_VOUCHER', 'Voucher Penjual', -v)] }));
  assert.equal(pen.voucher_penjual, v);
  assert.equal(pen.status, 'OK', JSON.stringify(pen.temuan));
  assert.equal(f.hitung({ harga: 10000, qty: 2, voucher: v, komp: f.komponen({ admin: 9 }) }).pesanan.biaya[0].rp, basis * 0.09);
  const shp = K.rekonPesanan(pesanan('1010', '2026-12-05', { voucherPembeli: 1000 }));
  assert.equal(shp.voucher_penjual, 0);
  assert.ok(ada(shp.temuan, 'INFO', /didanai Shopee/));
  assert.equal(shp.status, 'OK');
});

test('rekon: kolektor 1 + 2n request baca, ringkasan & usulan profil dari pesanan terbaru', async () => {
  const log = [];
  const D = await K.kumpulRekon(getPalsu({
    '/api/v3/order/search_order_list_index': { code: 0, data: { index_list: [{ order_id: 1001 }, { order_id: 1002 }, { order_id: 1003 }] } },
    '/api/v3/order/get_one_order?order_id=1001': order('2026-12-05'), '/api/v3/order/get_one_order?order_id=1002': order('2026-11-20'), '/api/v3/order/get_one_order?order_id=1003': order('2026-12-06'),
    '/api/v4/accounting/': (p, o) => income(o.body.order_id === 1002 ? { gox: 1200, grup: 'Ukuran Biasa (Kategori E)', pph: 100 } : o.body.order_id === 1003 ? { gox: 2000 } : {}),
  }, log), { n: 3 });
  assert.equal(log.length, 7);
  assert.deepEqual(D.pesanan.map(p => p.order_id), ['1001', '1002', '1003']);
  const o = K.ringkasRekon(D);
  assert.deepEqual([o.jumlah, o.ok, o.cek], [3, 2, 1]);
  assert.deepEqual(o.profil_usulan, { dasar: 'pesanan 1003 dibuat 2026-12-06', gox: true, promo_xtra: true, promo_xtra_plus: false, pph22: false });
  assert.deepEqual(o.gox_terlihat.sort(), ['E biasa', 'F biasa']);
  assert.ok(ada(o.temuan, 'KUNING', /Pesanan 1003 \(2026-12-06\): GOX/));
  assert.ok(!JSON.stringify(D).includes('user_name'));
});

test('ekstrakAngka: format persen & rupiah Indonesia', () => {
  const e = K.ekstrakAngka('<p>Biaya 4,5% maks.&nbsp;Rp60.000/produk; tabel 2.50% &amp; Rp 1,5 juta, Rp20rb, Rp1.250 per pesanan.</p><script>var x="9%"</script>');
  assert.deepEqual(e.pct, [2.5, 4.5]);
  assert.deepEqual(e.rp, [1250, 20000, 60000, 1500000]);
  assert.equal(e.teks.includes('<'), false);
  assert.deepEqual(K.ekstrakAngka('biaya 3% maks. 20RB per kuantitas, Rp20rb, 2,5 jt').rp, [20000, 2500000]); // tanpa "Rp", tidak dobel
});

test('harapan dari data/tarif.json mencakup artikel biaya utama', () => {
  const H = K.harapan();
  assert.deepEqual(H[18196].pct, [f.T.program.promo_xtra.pct]);
  assert.deepEqual(H[25787].rp, [1250]);
  assert.ok(H[27684].pct.includes(9.5) && H[27684].rp.includes(80000));
  assert.ok(K.ARTIKEL_BIAYA.every(id => Number.isInteger(id)));
});

test('tarif-sync: angka hilang -> usulan (tidak menimpa), artikel berubah, artikel baru di kategori', () => {
  const art = (content, rtime = 1796000000) => K.ringkasArtikel({ title: 'Artikel A', content, rtime, cat_id: 271 });
  const lama = { tanggal: '2026-12-04', keadaan: { artikel: { 18196: art('Promo XTRA 4,5% maks Rp60.000') }, kategori: { 271: { artikel: [{ id: 1001, judul: 'Lama', rtime: 100 }] } } } };
  const D = { artikel: { 18196: art('Promo XTRA 5% maks Rp70.000', 1796100000), 25787: art('Biaya proses Rp1.250 per pesanan') }, kategori: { 271: { total: 2, artikel: [{ id: 1001, judul: 'Lama', rtime: 100 }, { id: 1002, judul: 'Artikel Baru', rtime: 200 }] } } };
  const o = K.analisaTarif(D, lama);
  assert.deepEqual(o.usulan[0], { artikel: 18196, kunci: 'program.promo_xtra', hilang: ['4,5%', 'Rp60.000'] });
  assert.ok(ada(o.temuan, 'MERAH', /Artikel 18196 "Artikel A" berubah .*persen baru 5%; persen hilang 4,5%/));
  assert.ok(ada(o.temuan, 'INFO', /Artikel 25787 .*mulai dipantau/) && !o.usulan.some(u => u.artikel === 25787));
  assert.ok(ada(o.temuan, 'KUNING', /Biaya Penjual: artikel baru 1002 "Artikel Baru"/));
  assert.equal(K.analisaTarif({ artikel: { 18196: art('4,5% maks Rp60.000') } }, null).usulan.length, 0);
});

test('tarif-sync: pilih halaman (kategori harian, artikel terlama, maks 8) + kolektor capture edu', async () => {
  const h = K.pilihHalaman({ artikel: [1001, 1002, 1003, 1004, 1005, 1006], diperiksa: { 1001: '2026-12-01', 1002: '2026-11-01' } });
  assert.equal(h.length, 8);
  assert.deepEqual(h.slice(0, 3), [['kategori', 271], ['kategori', 395], ['kategori', 1820]]);
  assert.deepEqual(h.slice(3).map(x => x[1]), [1003, 1004, 1005, 1006, 1002]);   // belum pernah dulu, lalu terlama
  const log = [], html = {};
  const _c = { SC: 'https://seller.shopee.co.id', sleep: async () => log.push('jeda'), openPage: async (port, url, o) => {
    log.push(url); assert.ok(o.capture.test('/help/api/v3/login/article/detail/?article_id=1'));
    return /article\//.test(url)
      ? { responses: [{ url: '/help/api/v3/login/article/detail/?lang=default&article_id=18196', json: { data: { title: 'Artikel A', content: '<p>4,5% Rp60.000</p>', rtime: 5 } } }] }
      : { responses: [{ url: '/help/api/v3/article/list/?l2_cat_id=271', json: { data: { total: 1, article_list: [{ article_id: 1001, title: 'A', rtime: 9 }] } } }] };
  } };
  const D = await K.kumpulTarif({ port: 9999, halaman: [['kategori', 271], ['artikel', 18196]], lama: { keadaan: { diperiksa: { 7216: '2026-12-01' } } }, tanggal: '2026-12-11', simpanHtml: (id, x) => { html[id] = x; }, _c });
  assert.deepEqual(log, ['jeda', 'https://seller.shopee.co.id/edu/category?sub_cat_id=271', 'jeda', 'https://seller.shopee.co.id/edu/article/18196']);
  assert.deepEqual(D.keadaan.diperiksa, { 7216: '2026-12-01', 18196: '2026-12-11' });
  assert.deepEqual(D.artikel[18196].pct, [4.5]);
  assert.equal(html[18196], '<p>4,5% Rp60.000</p>');
  assert.deepEqual(D.kategori[271].artikel, [{ id: 1001, judul: 'A', rtime: 9 }]);
});

test('program: ALERT tarif berubah, H-3 tagihan, program baru, syarat tidak terpenuhi', async () => {
  const log = [];
  const D = await K.kumpulProgram(getPalsu({
    '/api/sellergrowth/v1/sellerprogram/program/shop/cpp_list/': { code: 200, data: { items: [{ program_id: 1001, cpp_category: 'CCB', shop_program_status: 1, program_image_name: 'x' }] } },
    '/api/sellergrowth/v1/sellerprogram/program/shop/cpp_recommend_list/': { code: 200, data: { items: [{ program_id: 1002, cpp_category: 'VXT', category_type: 6, charge_start_date: '13-12-2026 00:00' }] } },
    '/api/sellergrowth/v1/sellerprogram/program/detail/?program_id=1001': { code: 200, data: { program_id: 1001, display_name: 'Promo XTRA', program_name: 'SM_CCB', is_current_shop_join: true, program_terms_conditions: '<p>Biaya 5% maks Rp60.000</p>', shop_metrics_detail: [{ metric_key: 'last_7d_login', program_target_metric_value: 'YES', shop_metric_value: 'NO', status: 2 }] } },
    '/api/sellergrowth/v1/sellerprogram/program/detail/?program_id=1002': { code: 200, data: { program_id: 1002, display_name: 'Video XTRA', program_terms_conditions: 'Biaya 3% (2% bila ikut Promo XTRA) maks Rp20.000' } },
  }, log));
  assert.equal(log.length, 4);
  assert.ok(log[2].endsWith('category_type=2'));                         // CCB -> 2 bila list tanpa category_type
  const lama = { tanggal: '2026-12-04', tawar: [], detail: { 1001: { hash: 'lama', pct: [4.5], rp: [60000] } } };
  const o = K.analisaProgram(D, lama, { sekarang: SEKARANG });
  assert.ok(ada(o.temuan, 'MERAH', /ALERT TARIF Promo XTRA: 4,5% \(data\/tarif\.json\)/));
  assert.ok(ada(o.temuan, 'MERAH', /ALERT TARIF Promo XTRA: persen di S&K berubah 4,5% → 5%/));
  assert.ok(ada(o.temuan, 'MERAH', /Video XTRA: mulai ditagih 2026-12-13 00:00 WIB \(H-2\)/));
  assert.ok(ada(o.temuan, 'INFO', /Program baru ditawarkan: Video XTRA \(potongan 2%\/3%, maks Rp20\.000\)/));
  assert.ok(ada(o.temuan, 'KUNING', /syarat last_7d_login belum terpenuhi/));
  assert.ok(!o.temuan.some(t => /ALERT TARIF Video/.test(t.teks)));     // 3%/2%/Rp20.000 cocok tarif.json
  const live = K.analisaProgram({ ikut: [{ program_id: 1003, cpp_category: 'LXT', shop_program_status: 1 }], tawar: [], detail: { 1003: K.ringkasProgramDetail({ program_id: 1003, display_name: 'Live XTRA', is_current_shop_join: true, program_terms_conditions: 'biaya layanan 3% maks. 20RB per kuantitas' }) } }, null, { sekarang: SEKARANG });
  assert.ok(!live.temuan.some(t => t.lvl === 'MERAH'));                 // tarif "bila ikut Promo XTRA" tidak tertulis = INFO
  assert.ok(ada(live.temuan, 'INFO', /Live XTRA: tarif 2%/));
  assert.equal(K.waktuProgram('13-12-2026 00:00'), Date.parse('2026-12-13T00:00:00+07:00'));
  assert.equal(K.waktuProgram(1796922000), 1796922000000);
  assert.equal(K.waktuProgram(''), null);
});

test('program: detail program kedua gagal -> tidak ada detail basi, tidak ada ALERT TARIF palsu', async () => {
  const B = '/api/sellergrowth/v1/sellerprogram/program';
  const D = await K.kumpulProgram(getPalsu({
    [`${B}/shop/cpp_list/`]: { code: 200, data: { items: [{ program_id: 1001, cpp_category: 'CCB', category_type: 2 }, { program_id: 1002, cpp_category: 'LXT', category_type: 4 }] } },
    [`${B}/shop/cpp_recommend_list/`]: { code: 200, data: { items: [] } },
    [`${B}/detail/?program_id=1001`]: { code: 200, data: { program_id: 1001, display_name: 'Promo XTRA', program_terms_conditions: 'Biaya 4,5% maks Rp60.000' } },
    [`${B}/detail/?program_id=1002`]: () => { throw new Error('HTTP 500'); },
  }));
  assert.ok(D.detail[1001]);
  assert.equal(D.detail[1002], undefined);
  assert.equal(D._detail, undefined);
  const o = K.analisaProgram(D, null, { sekarang: SEKARANG });
  assert.ok(!o.temuan.some(t => /ALERT TARIF/.test(t.teks) && /Rp20\.000|3%/.test(t.teks)));
});
