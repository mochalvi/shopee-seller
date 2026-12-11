// node --test "scripts/tests/*.test.js" — data sintetis saja.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const k = require('../lib-kolektor');

test('konversi satuan per keluarga API', () => {
  assert.equal(k.rp100k(3598500000), 35985);          // AMS/order ×100.000
  assert.equal(k.rp100k('2699500000'), 26995);        // string juga
  assert.equal(k.x100k(670000), 6.7);                 // ROAS PAS
  assert.equal(k.pct1k(4000), 4);                     // tarif AMS / program PAS
  assert.equal(k.pct1k(500), 0.5);
  assert.equal(k.pct100k(5000000), 50);               // co-fund
  assert.equal(k.pct100k(1100000), 11);               // PPN PAS
  assert.equal(k.x100(4550), 45.5);                   // *_x100
  assert.equal(k.pecahan(0.0117), 1.17);              // mydata
  assert.equal(k.pecahan(-1000000), null);            // sentinel
  assert.equal(k.angka(-1000000), null);
  assert.equal(k.angka(''), null);
  assert.equal(k.angka('abc'), null);
  assert.equal(k.angka(0), 0);
  assert.equal(k.metrik({ metric_numerical_value: 133765300000, metric_factor: 100000 }), 1337653);
  assert.equal(k.metrik({ metric_numerical_value: 98.5 }), 98.5);
});

test('waktu WIB', () => {
  assert.equal(k.wib(1796922000), '2026-12-11T00:00:00+07:00');     // 10-12-2026 17:00 UTC
  assert.equal(k.wib(1796922000000), '2026-12-11T00:00:00+07:00');  // milidetik
  assert.equal(k.wib(4102416000), 'tanpa_batas');
  assert.equal(k.wib(0), null);
  assert.equal(k.wib(null), null);
  assert.equal(k.tanggalWIB(new Date('2026-12-10T17:30:00Z')), '2026-12-11'); // lewat tengah malam WIB
  assert.equal(k.tanggalWIB(new Date('2026-12-10T16:59:59Z')), '2026-12-10');
});

test('saringPII rekursif', () => {
  const masuk = {
    order_id: 1001, buyer_user: { id: 9 }, buyer_username: 'x', user_name: 'x', shop_name: 'x', nickname: 'x',
    item_name: 'Produk A', metric_name: 'Chat', comment_count: 3,
    list: [{ recipient_address: 'x', phone: 'x', tracking_number: 'x', comment: 'x', rating_star: 5, model_name: 'Varian A' }],
    chat: { last_message: 'x', unread: 2 }, email: 'x',
  };
  assert.deepEqual(k.saringPII(masuk), {
    order_id: 1001, item_name: 'Produk A', metric_name: 'Chat', comment_count: 3,
    list: [{ rating_star: 5, model_name: 'Varian A' }], chat: { unread: 2 },
  });
  assert.deepEqual(k.saringPII({ x_sn: 'x', a: 1 }, { buang: /^x_sn$/ }), { a: 1 });
  // metrik agregat & nama objek bisnis tidak ikut terbuang
  const metrik = { buyers: 12, buyer_inquire_count: 3, repeat_buyer_rate: 0.1, buyer_count: 4, address_count: 1, name: 'Voucher A', display_name: 'Kampanye A' };
  assert.deepEqual(k.saringPII(metrik), metrik);
  // sampel list ulasan (sintetis): hanya angka/rating yang tersisa
  const ulasan = { list: [{ comment_id: 1001, rating_star: 4, user_id: 9, user_name: 'x', comment: 'x', order_sn: 'x', images: ['x'], buyer_user: { name: 'x' }, user: { name: 'x', portrait: 'x' }, ctime: 1796922000 }] };
  assert.deepEqual(k.saringPII(ulasan), { list: [{ comment_id: 1001, rating_star: 4, ctime: 1796922000 }] });
  assert.equal(k.saringPII(null), null);
});

function dirSementara(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopee-kol-'));
  const lama = process.env.SHOPEE_DATA_DIR;
  process.env.SHOPEE_DATA_DIR = dir;
  t.after(() => { if (lama === undefined) delete process.env.SHOPEE_DATA_DIR; else process.env.SHOPEE_DATA_DIR = lama; fs.rmSync(dir, { recursive: true, force: true }); });
  return dir;
}

test('simpan: schema_version, tanggal WIB, PII tersaring', t => {
  const dir = dirSementara(t);
  const file = k.simpan(1001, 'iklan', { saldo: 1, buyer_name: 'x' }, { sekarang: new Date('2026-12-10T18:00:00Z') });
  assert.equal(file, path.join(dir, '1001', 'iklan', '2026-12-11.json'));
  const isi = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(isi.schema_version, k.SCHEMA_VERSION);
  assert.equal(isi.tanggal, '2026-12-11');
  assert.equal(isi.diambil, '2026-12-11T01:00:00+07:00');
  assert.deepEqual(isi.data, { saldo: 1 });
  assert.throws(() => k.simpan(1001, '../x', {}));
});

function cdpPalsu(log, { shopId = 1001, gagalGuard = false } = {}) {
  return {
    tabBaru: async port => { log.push('buka:' + port); return { close: async () => log.push('tutup') }; },
    guard: async (tab, shop) => { if (gagalGuard) throw Object.assign(new Error('toko salah'), { exit: 4 }); log.push('guard:' + shop); return { shop_id: shopId }; },
    api: async (tab, p) => { log.push('api:' + p); return { code: 0, p }; },
    sleep: async ms => log.push('jeda:' + (ms > 0)),
  };
}

test('jalankanKolektor: guard, jeda, simpan, tab ditutup', async t => {
  const dir = dirSementara(t);
  const log = [];
  const r = await k.jalankanKolektor({ port: 9999, shop: '1001', area: 'uji', _c: cdpPalsu(log), fn: async ({ baca }) => ({ a: await baca('/api/a'), b: await baca('/api/b') }) });
  assert.equal(r.request, 2);
  assert.deepEqual(log, ['buka:9999', 'guard:1001', 'jeda:true', 'api:/api/a', 'jeda:true', 'api:/api/b', 'tutup']);
  assert.ok(r.file.startsWith(path.join(dir, '1001', 'uji')));
});

test('jalankanKolektor: wajib shop, batas request, tab tetap ditutup saat gagal', async t => {
  dirSementara(t);
  await assert.rejects(k.jalankanKolektor({ port: 9999, area: 'uji', fn: async () => ({}) }), e => e.exit === 1);
  let log = [];
  await assert.rejects(k.jalankanKolektor({ port: 9999, shop: '1001', area: 'uji', _c: cdpPalsu(log, { gagalGuard: true }), fn: async () => ({}) }), e => e.exit === 4);
  assert.equal(log.at(-1), 'tutup');
  log = [];
  await assert.rejects(k.jalankanKolektor({ port: 9999, shop: '1001', area: 'uji', maks: 1, _c: cdpPalsu(log), fn: async ({ baca }) => { await baca('/api/a'); await baca('/api/b'); } }), e => e.exit === 5);
  assert.equal(log.at(-1), 'tutup');
});
