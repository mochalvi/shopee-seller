// node --test "scripts/tests/*.test.js" — price-ledger.js, data sintetis saja (ID 1001.., "Produk A").
const test = require('node:test');
const assert = require('node:assert');
const L = require('../price-ledger');

const snap = (tanggal, harga, promo = 0) => ({ tanggal, produk: [{ id: 1001, nama: 'Produk A', models: [{ id: 2001, harga, harga_promo: promo }, { id: 2002, harga: 0 }] }] });

test('dariSnapshot: harga efektif = promo bila aktif & lebih rendah; harga 0 dibuang', () => {
  assert.deepEqual(L.dariSnapshot(snap('2026-12-01', 10000, 9000)).map(o => [o.key, o.harga, o.normal]), [['1001:2001', 9000, 10000]]);
  assert.equal(L.dariSnapshot(snap('2026-12-01', 10000, 12000))[0].harga, 10000);
  assert.deepEqual(L.dariPesanan([{ tanggal: '2026-12-02T10:00', item_id: 1001, model_id: 2001, harga: 8500 }, { tanggal: '2026-12-02', harga: 0 }]).map(o => [o.tanggal, o.harga]), [['2026-12-02', 8500]]);
});

test('bangun: terendah per hari, gabung ledger lama, urut tanggal', () => {
  const lama = { '1001:2001': [{ t: '2026-11-30', h: 11000, n: 11000 }] };
  const obs = [...L.dariSnapshot(snap('2026-12-01', 10000)), ...L.dariPesanan([{ tanggal: '2026-12-01', item_id: 1001, model_id: 2001, harga: 9500 }])];
  const r = L.bangun(obs, lama)['1001:2001'];
  assert.deepEqual(r.map(x => [x.t, x.h]), [['2026-11-30', 11000], ['2026-12-01', 9500]]);
});

test('harian: harga dibawa maju, null sebelum observasi pertama', () => {
  const h = L.harian([{ t: '2026-12-02', h: 100 }, { t: '2026-12-04', h: 90 }], '2026-12-01', '2026-12-05').map(x => x.h);
  assert.deepEqual(h, [null, 100, 100, 90, 90]);
});

test('patokan: low7/14/30 & avg30 + tanda lengkap', () => {
  // 1-11 s.d. 30-11 = 10.000, 1-12 s.d. 10-12 = 9.000 (hari 31-40)
  const r = [{ t: '2026-11-01', h: 10000 }, { t: '2026-12-01', h: 9000 }];
  const p = L.patokan(r, '2026-12-10');
  assert.equal(p.low7, 9000); assert.equal(p.low30, 9000);
  assert.equal(p.avg30, Math.round((20 * 10000 + 10 * 9000) / 30));
  assert.deepEqual(p.lengkap, { low7: true, low14: true, low30: true, avg30: true });
  const baru = L.patokan([{ t: '2026-12-05', h: 9000 }], '2026-12-10');
  assert.equal(baru.hari_data, 6); assert.equal(baru.lengkap.low7, false); assert.equal(baru.low7, 9000);
  assert.equal(L.patokan([], '2026-12-10').low30, null);
});

test('dampak: promo menurunkan patokan kampanye berikutnya -> alarm; harga kembali setelah promo', () => {
  const r = [{ t: '2026-10-01', h: 10000 }];
  const d = L.dampak(r, { harga: 8000, mulai: '2026-12-12', akhir: '2026-12-12', pada: '2026-12-25' });
  assert.ok(d.alarm && /low14 10000 -> 8000/.test(d.alarm) && /low30/.test(d.alarm), d.alarm);
  assert.ok(!d.turun.find(x => x.patokan === 'low7'), 'low7 pada 25-12 tidak lagi memuat 12-12');
  assert.equal(d.sesudah.avg30, Math.round((29 * 10000 + 8000) / 30));
  assert.equal(L.dampak(r, { harga: 10000, mulai: '2026-12-12', akhir: '2026-12-12', pada: '2026-12-25' }).alarm, null);
});
