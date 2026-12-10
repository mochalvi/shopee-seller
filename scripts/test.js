// node --test scripts/test.js
const test = require('node:test');
const assert = require('node:assert');
const f = require('./fees');
const { MUTATION } = require('./cdp');

const star = (kategori, extra = {}) => f.komponen({ kategori, gox: true, promoXtra: true, ...extra });

test('kategori: level terdalam menang', () => {
  assert.equal(f.adminDariKategori('Makanan & Minuman > Kebutuhan Memasak > Minyak'), 6.75);
  assert.equal(f.adminDariKategori('Makanan & Minuman > Susu & Olahan > Susu UHT'), 8.25);
  assert.equal(f.adminDariKategori('Makanan & Minuman > Makanan Instan > Mie Instan'), 9);
  assert.equal(f.adminDariKategori('Makanan & Minuman > Makanan Instan > Mie & Pasta Instan'), 9);
  assert.equal(f.grupDariKategori('Makanan & Minuman > Makanan Instan'), 'F');
  assert.equal(f.adminDariKategori('Otomotif > Suku Cadang'), null);
});

test('harga dari target (rumus ceil_100 - 1)', () => {
  // susu UHT min 2, target 10.000: (10.000 + 625) / 0,7775 = 13.666 -> 13.699
  assert.equal(f.hargaUntuk({ target: 10000, qty: 2, komp: star('Makanan & Minuman > Susu UHT') }), 13699);
  // tanpa Promo XTRA: / 0,8225 -> 12.999
  assert.equal(f.hargaUntuk({ target: 10000, qty: 2, komp: f.komponen({ kategori: 'Makanan & Minuman > Susu UHT', gox: true }) }), 12999);
  // minyak 1 karton ukuran khusus: 6,75 + 11,5 + 4,5
  assert.equal(f.hargaUntuk({ target: 250000, qty: 1, komp: star('Makanan & Minuman > Minyak', { ukuran: 'khusus' }) }), 325299);
});

test('hitung bersih + cap per pcs', () => {
  const h = f.hitung({ harga: 13699, qty: 2, komp: star('Makanan & Minuman > Susu UHT') });
  assert.ok(h.bersih >= 10000 && h.bersih < 10100, String(h.bersih));
  // harga tinggi: GOX (cap 60.000) dan Promo XTRA (cap 60.000) terpotong cap
  const mahal = f.hitung({ harga: 2000000, komp: star('Makanan & Minuman > Minyak') });
  assert.equal(mahal.biaya.find(b => b.nama.startsWith('GOX')).rp, 60000);
  assert.equal(mahal.biaya.find(b => b.nama === 'Promo XTRA').rp, 60000);
  // diskon penjual menurunkan dasar biaya
  const d = f.hitung({ harga: 10000, diskon: 1000, komp: f.komponen({ admin: 10 }) });
  assert.equal(d.base, 9000); assert.equal(d.bersih, 9000 - 900 - 1250);
});

test('verdict', () => {
  assert.equal(f.verdict(10000, 10000), 'LANJUT');
  assert.equal(f.verdict(9700, 10000), 'TAHAN');
  assert.equal(f.verdict(9000, 10000), 'TOLAK');
});

test('cdp menolak endpoint tulis', () => {
  assert.ok(MUTATION.test('create_voucher'));
  assert.ok(MUTATION.test('update_item'));
  assert.ok(!MUTATION.test('get_rating_dashboard'));
});

test('guard api() menolak bypass', async () => {
  const { api } = require('./cdp');
  const tolak = p => assert.rejects(api(null, p.path, p.opt), e => e.exit === 6, JSON.stringify(p));
  await tolak({ path: '/api/x/get_list/../delete_item' });                 // dot-segment
  await tolak({ path: '/api/x/delete_item#/get_list' });                   // fragment
  await tolak({ path: 'https://evil.example/api/get_list' });              // origin lain
  await tolak({ path: '/api/x/get_and_delete' });
  await tolak({ path: '/api/x/del%65te_item' });                          // percent-encoding
  await tolak({ path: '/api/delete/get_list' });                           // kata tulis di segmen tengah                          // prefix get tidak membebaskan
  await tolak({ path: '/api/x/toggle_status', opt: { method: 'POST' } });   // toggle bukan baca
  await tolak({ path: '/api/gql', opt: { method: 'POST', body: { query: 'query{a} mutation{b}' } } });
});
