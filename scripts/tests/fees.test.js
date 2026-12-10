// node --test scripts/tests/
const test = require('node:test');
const assert = require('node:assert');
const f = require('../fees');

const komp = f.komponen({ admin: 10 }); // tanpa cap: biaya = 10% basis + Rp1.250/pesanan

test('tumpuk tanpa promo == hitung', () => {
  const k = f.komponen({ admin: 10, gox: true, goxGrup: 'F', promoXtra: true });
  for (const qty of [1, 2, 5]) assert.equal(f.tumpuk({ harga: 12345, qty, komp: k }).bersih, f.hitung({ harga: 12345, qty, komp: k }).bersih);
});

test('tumpuk: diskon %, paket, voucher % + cap + min belanja, co-fund', () => {
  // 10.000 -10% = 9.000, paket -10% = 8.100; basis 8.100 -> bersih 8.100 - 810 - 1.250
  assert.equal(f.tumpuk({ harga: 10000, komp, diskonPct: 10, paketPct: 10 }).bersih, 6040);
  // voucher 10% maks 500 per pesanan, qty 2 subtotal 20.000 -> 500 -> 250/pcs
  const v = f.tumpuk({ harga: 10000, qty: 2, komp, voucherPct: 10, voucherMaks: 500 });
  assert.equal(v.voucher, 500); assert.equal(v.bersih, Math.round(9750 - 975 - 625));
  // min belanja tidak terpenuhi -> voucher 0
  assert.equal(f.tumpuk({ harga: 10000, komp, voucher: 2000, minBelanja: 50000 }).voucher, 0);
  // co-fund: penjual tanggung 50% voucher 2.000 -> basis 9.000
  const c = f.tumpuk({ harga: 10000, komp, voucher: 2000, cofundPorsi: 50 });
  assert.equal(c.voucher_penjual, 1000); assert.equal(c.bersih, 9000 - 900 - 1250);
});

test('tumpuk: koin, AMS x1,11 atas total bayar setelah voucher, ongkir toko', () => {
  // contoh resmi AMS: bayar 50.000 - voucher 5.000, komisi 10% -> 4.500 + PPN 495 = 4.995
  const t = f.tumpuk({ harga: 50000, komp, voucher: 5000, amsPct: 10 });
  assert.equal(t.potongan_lain[0].rp, 4995);
  const k = f.tumpuk({ harga: 50000, komp, koinPct: 10, koinMaks: 2000, ongkirToko: 3000 });
  assert.deepEqual(k.potongan_lain.map(x => x.rp), [2000, 3000]);
  assert.equal(k.bersih, 50000 - 5000 - 1250 - 5000);
});

test('ruangDiskon: batas tepat sebelum bersih < target', () => {
  const o = { harga: 10000, komp };
  const r = f.ruangDiskon({ ...o, target: 7000 });
  // (B)(0,9) - 1.250 >= 7.000 -> B >= 9.166,67 -> diskon maks 833
  assert.equal(r.rp, 833); assert.equal(r.pct, 8.3);
  assert.ok(f.tumpuk({ ...o, diskon: r.rp }).bersih >= 7000 - 0.5);
  assert.ok(f.tumpuk({ ...o, diskon: r.rp + 2 }).bersih < 7000 - 0.5);
  assert.deepEqual(f.ruangDiskon({ ...o, target: 99999 }), { rp: 0, pct: 0, kurang: true });
});

test('ruangDiskon: min. belanja diabaikan (voucher tetap berlaku)', () => {
  // voucher 1.000 tetap dipotong: 0,9 x (9.000 - d) - 1.250 >= 6.000 -> d <= 944,4 (+ toleransi pembulatan Rp0,5 -> 945; tanpa perbaikan: ~1.944 karena voucher hilang)
  const r = f.ruangDiskon({ harga: 10000, komp, voucher: 1000, minBelanja: 10000, target: 6000 });
  assert.equal(r.rp, 945); assert.match(r.catatan, /min\. belanja/);
  assert.equal(f.ruangDiskon({ harga: 10000, komp, voucher: 3000, minBelanja: 10000, target: 6000 }).kurang, true);
});

test('amsMaks: komisi maksimum menjaga target', () => {
  const o = { harga: 10000, komp, target: 7000 };
  const m = f.amsMaks(o); // (7.750 - 7.000) / (10.000 x 1,11) = 6,75% -> 6,7
  assert.equal(m, 6.7);
  assert.ok(f.tumpuk({ ...o, amsPct: m }).bersih >= 7000);
  assert.ok(f.tumpuk({ ...o, amsPct: m + 0.2 }).bersih < 7000);
  assert.equal(f.amsMaks({ ...o, target: 9000 }), 0);
});

test('roasBep', () => {
  assert.equal(f.roasBep(20000, 15000), 1.33);
  assert.equal(f.roasBep(20000, 15000, 10000), 4);
  assert.equal(f.roasBep(20000, 15000, 15000), Infinity);
});

test('ukuranDariDimensi', () => {
  assert.equal(f.ukuranDariDimensi(4999, 30, 20, 10), 'biasa');
  assert.equal(f.ukuranDariDimensi(5000), 'khusus');
  assert.equal(f.ukuranDariDimensi(100, 60, 5, 5), 'khusus');
  assert.equal(f.ukuranDariDimensi(100, 40, 25, 20), 'khusus'); // 20.000 cm3
  assert.equal(f.ukuranDariDimensi(100, 40, 25, 19), 'biasa');
});

test('umurTarif', () => {
  const as = Date.parse(f.T.as_of);
  assert.equal(f.umurTarif(new Date(as)), 0);
  assert.equal(f.umurTarif(new Date(as + 31 * 864e5)), 31);
});

test('vip pembeli', () => {
  assert.equal(f.vip(19999), 0);
  assert.equal(f.vip(20000), 4000);
  assert.equal(f.vip(50000), 10000);
  assert.equal(f.vip(200000), 30000); // cap
});

test('grosir: harga turun, tingkat ditolak bila tidak turun, validasi urutan', () => {
  const rows = f.grosir({ target: 10000, tingkat: [1, 2, 5, 10, 11], komp });
  assert.deepEqual(rows.map(r => r.qty), [1, 2, 5, 10, 11]);
  for (const r of rows) assert.ok(r.bersih >= 10000 - 0.5 && r.total === r.harga * r.qty);
  assert.ok(rows[1].harga < rows[0].harga && rows[2].harga < rows[1].harga);
  assert.equal(rows[4].status, 'TOLAK: harga tidak turun'); // 1.250/10 vs 1.250/11: beda < Rp100
  assert.throws(() => f.grosir({ target: 10000, tingkat: [1, 5, 5], komp }));
  assert.throws(() => f.grosir({ target: 10000, tingkat: [1, 0], komp }));
  const v = f.grosir({ target: 10000, tingkat: [1, 5], komp, promoVip: true });
  assert.equal(v[1].vip, f.vip(v[1].total)); assert.equal(v[1].harga_efektif, Math.round((v[1].total - v[1].vip) / 5));
});
