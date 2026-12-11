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

test('ruangDiskon: min. belanja -> bersih tidak monoton, cari maksimum per segmen', () => {
  // d = 0 voucher berlaku; d >= 1 subtotal < min -> voucher hilang: 0,9 x (10.000 - d) - 1.250 >= 6.000 -> d <= 1.944
  assert.deepEqual(f.ruangDiskon({ harga: 10000, komp, voucher: 1000, minBelanja: 10000, target: 6000 }), { rp: 1944, pct: 19.4 });
  // voucher 2.000 membuat d = 0 di bawah target, tapi diskon >= 1.001 (subtotal < 9.000) aman
  const g = f.ruangDiskon({ harga: 10000, komp, voucher: 2000, minBelanja: 9000, target: 6000 });
  assert.equal(g.rp, 1944); assert.deepEqual(g.segmen, [[1001, 1944]]); assert.match(g.catatan, /segmen/);
  // berlubang: aman 0..600 (voucher berlaku), TIDAK aman 601..1.000, aman lagi 1.001..1.100
  const h = f.ruangDiskon({ harga: 10000, komp, voucher: 500, minBelanja: 9000, target: 6760 });
  assert.deepEqual(h.segmen, [[0, 600], [1001, 1100]]); assert.equal(h.rp, 1100);
  for (const [d, aman] of [[600, true], [601, false], [1000, false], [1001, true], [1100, true], [1101, false]])
    assert.equal(f.tumpuk({ harga: 10000, komp, voucher: 500, minBelanja: 9000, diskon: d }).bersih_pesanan >= 6759.5, aman, 'd=' + d);
  assert.equal(f.ruangDiskon({ harga: 10000, komp, voucher: 500, minBelanja: 9000, target: 9000 }).kurang, true);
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

// ---- tarif lengkap, segmen, tanggal, pembulatan (data/tarif.json 10-12-2026) ----
const K = {
  mie: 'Makanan & Minuman > Makanan Instan > Mie & Pasta Instan',
  kipas: 'Elektronik > Peralatan Listrik Besar > Kipas Angin',
  ssd: 'Komputer & Aksesoris > Penyimpanan Data > SSD',
  rem: 'Otomotif > Oli & Pelumas Kendaraan > Pelumas Rem',
  kaos: 'Pakaian Wanita > Atasan > Kaos',
  serum: 'Perawatan & Kecantikan > Perawatan Wajah > Serum & Essence Wajah',
  sapu: 'Perlengkapan Rumah > Perawatan Rumah > Sapu',
  hp: 'Handphone & Aksesoris > Handphone',
};

test('rekonsiliasi sintetis pola 7 pesanan: komponen dibulatkan terpisah, selisih <= Rp1', () => {
  // [opsi, harga, qty, rincian "nyata" (dihitung tangan, tiap komponen dibulatkan 0,5 naik), bersih nyata, tumpuk ekstra]
  const kasus = [
    [{ kategori: K.mie, tanggal: '2026-12-08', gox: 1, promoXtra: 1 }, 6125, 4, [2205, 2328, 1103], 17614],
    [{ kategori: K.mie, tanggal: '2026-11-28', gox: 1, promoXtra: 1, pph22: 1 }, 3950, 10, [3555, 2370, 1778, 198], 30349], // GOX lama E 6%
    [{ kategori: K.kipas, tanggal: '2026-12-05', gox: 1, promoXtra: 1 }, 85000, 1, [5525, 7225, 3825], 67175],
    [{ kategori: K.ssd, tanggal: '2026-12-03', gox: 1, promoXtra: 1 }, 250500, 1, [13151, 16283, 11273], 208543],
    [{ kategori: K.kaos, tanggal: '2026-12-09', gox: 1 }, 45250, 2, [7466, 8145], 73639],
    [{ kategori: K.serum, tanggal: '2026-12-15', mall: 1, gox: 1, promoXtra: 1 }, 120500, 1, [11990, 2169, 6628, 5423], 93040], // Mall: GOX lama s.d. 31-12-2026
  ];
  for (const [op, harga, qty, rincian, nyata] of kasus) {
    const h = f.hitung({ harga, qty, komp: f.komponen(op) });
    assert.deepEqual(h.pesanan.biaya.map(b => b.rp), rincian, op.kategori);
    assert.ok(Math.abs(h.pesanan.bersih - nyata) <= 1, op.kategori + ' ' + h.pesanan.bersih);
    const kasar = harga * qty * (1 - f.komponen(op).reduce((s, c) => s + c.pct, 0) / 100) - 1250; // tanpa pembulatan per komponen
    assert.ok(Math.abs(kasar - nyata) <= 2);
  }
  // pesanan affiliate + voucher didanai Shopee (porsi penjual 0): AMS dari total bayar setelah voucher x 2% x 1,11
  const t = f.tumpuk({ harga: 25500, qty: 3, komp: f.komponen({ kategori: K.rem, tanggal: '2026-11-21', gox: 1, promoXtra: 1, pph22: 1 }), voucher: 4500, cofundPorsi: 0, amsPct: 2 });
  assert.deepEqual(t.pesanan.biaya.map(b => b.rp), [6885, 5738, 3443, 383]); // GOX lama G 7,5% (Otomotif dulu G)
  assert.equal(t.bersih_pesanan, 76500 - 6885 - 5738 - 3443 - 383 - 1250 - 1598);
});

test('kategori non-makanan & tabel lengkap', () => {
  const cek = (k, admin, grup, mall) => { assert.equal(f.adminDariKategori(k), admin, k); assert.equal(f.grupDariKategori(k), grup, k); assert.equal(f.adminDariKategori(k, { mall: true }), mall, k); };
  cek(K.kipas, 6.5, 'D', 7.2); cek(K.ssd, 5.25, 'C', 4.2); cek(K.hp, 5.25, 'A', 4.7);   // elektronik
  cek(K.kaos, 8.25, 'E', 9.95); cek('Pakaian Pria > Atasan > Kaos', 8.25, 'F', 9.95);   // fashion: nama sama, grup beda per L1
  cek(K.serum, 8.25, 'E', 9.95);                                                         // kecantikan
  cek(K.sapu, 10, 'H', 11.7); cek('Perlengkapan Rumah > Perlengkapan Dapur > Panci', 10, 'E', 11.7); // rumah tangga
  cek('Makanan & Minuman > Susu & Olahan > Es Krim', 6.75, 'F', 9.95);
  cek('Makanan & Minuman > Makanan Ringan > Biskuit, Kue, & Wafer', 10, 'F', 10.2);
  // "Minyak" ada di beberapa L1: induk menentukan
  assert.equal(f.adminDariKategori('Ibu & Bayi > Kesehatan Bayi > Minyak'), 8.25);
  assert.equal(f.grupDariKategori('Ibu & Bayi > Kesehatan Bayi > Minyak'), 'E');
  // sub bernama sama dengan L1 lain (entri L1 tanpa induk) tidak boleh menang atas sub yang benar
  assert.equal(f.grupDariKategori('Tiket, Voucher, & Layanan > Makanan & Minuman'), 'D');
  // jenis sama di dua sub satu L1: sub di jalur menentukan
  assert.equal(f.adminDariKategori('Aksesoris Fashion > Anting > Anting'), 9);
  assert.equal(f.adminDariKategori('Aksesoris Fashion > Perhiasan Berharga > Anting'), 4.25);
  // L1 saja dengan tarif campuran -> null (minta jalur lengkap), sub nama L1 lain tidak bocor
  assert.equal(f.adminDariKategori('Makanan & Minuman'), null);
  assert.equal(f.adminDariKategori('Perawatan & Kecantikan'), 8.25); // seragam
  assert.throws(() => f.komponen({ kategori: 'Makanan & Minuman' }), /jalur/);
  assert.match(f.labelKategori(K.mie).admin, /Makanan Instan/);
  assert.match(f.labelKategori(K.mie, { tanggal: '2026-11-30' }).gox, /lama/);
});

test('Mall vs Non-Mall: admin tabel Mall + pembayaran 1,8% maks Rp50rb/qty', () => {
  const nm = f.komponen({ kategori: K.mie, tanggal: '2026-12-10' }), m = f.komponen({ kategori: K.mie, mall: true, tanggal: '2026-12-10' });
  assert.deepEqual(nm.map(c => c.pct), [9]);
  assert.deepEqual(m.map(c => [c.nama, c.pct, c.cap]), [['admin', 7.2, undefined], ['pembayaran mall', 1.8, 50000]]);
  const mahal = f.hitung({ harga: 5000000, qty: 2, komp: f.komponen({ kategori: K.hp, mall: true }) });
  assert.equal(mahal.pesanan.biaya[1].rp, 100000); // cap 50.000 x 2 qty
  assert.equal(mahal.pesanan.biaya[0].rp, 470000); // admin tanpa cap
});

test('tanggal pesanan: GOX lama/baru Non-Mall 1-12-2026, Mall 1-1-2027; PPh sejak 2-10-2026', () => {
  const gox = (tanggal, mall = false) => f.komponen({ kategori: K.mie, gox: true, mall, tanggal }).find(c => c.nama.startsWith('GOX'));
  assert.deepEqual([gox('2026-11-30').pct, gox('2026-11-30').cap], [6, 40000]);   // lama E
  assert.deepEqual([gox('2026-12-01').pct, gox('2026-12-01').cap], [9.5, 60000]); // baru F
  assert.equal(gox('31-12-2026', true).pct, 6); assert.equal(gox('2027-01-01', true).pct, 9.5);
  assert.equal(f.komponen({ admin: 9, gox: true, goxGrup: 'F', ukuran: 'khusus', tanggal: '2026-11-01' })[1].cap, 60000); // khusus lama
  assert.throws(() => f.komponen({ admin: 9, gox: true, goxGrup: 'F', iklanGox: true, tanggal: '2026-11-01' }), /lama/);
  assert.equal(f.komponen({ admin: 9, pph22: true, tanggal: '2026-10-01' }).length, 1);
  assert.equal(f.komponen({ admin: 9, pph22: true, tanggal: '2026-10-02' }).length, 2);
  assert.equal(f.komponen({ admin: 9, umk: true, tanggal: '2026-11-12' })[0].pct, 9);
  assert.equal(f.komponen({ admin: 9, umk: true, tanggal: '2026-11-13' })[0].pct, 4.5);
  assert.equal(f.tanggalIso('1-12-2026'), '2026-12-01');
  assert.throws(() => f.tanggalIso('2026/12/01'), /Tanggal/);
});

test('program: free trial, Live/Video, SPayLater, Pre-Order', () => {
  const n = o => f.komponen({ admin: 9, ...o }).slice(1).map(c => [c.nama, c.pct]);
  assert.deepEqual(n({ promoXtra: true, freeTrial: true }), [['Promo XTRA (free trial)', 0]]);
  assert.deepEqual(n({ promoXtraPlus: true, freeTrial: true }), [['Promo XTRA+ (free trial)', 4.5]]);
  assert.deepEqual(n({ promoXtraPlus: true, promoXtra: true }), [['Promo XTRA+', 6.5]]); // XTRA+ menggantikan PX
  assert.deepEqual(n({ kanal: 'live' }), [['live XTRA', 3]]);
  assert.deepEqual(n({ kanal: 'video', promoXtra: true }), [['Promo XTRA', 4.5], ['video XTRA', 2]]);
  assert.deepEqual(n({ spaylater: 6 }), [['SPayLater XTRA 6 bln', 4]]);
  assert.throws(() => f.komponen({ admin: 9, spaylater: 12 }), /3 atau 6/);
  assert.deepEqual(n({ po: true, kategori: K.kaos }), [['Pre-Order', 3]]);
  assert.deepEqual(n({ po: true, kategori: 'Perlengkapan Rumah > Kamar Mandi > Handuk Mandi' }), []); // kategori bebas
  assert.deepEqual(n({ po: true, kategori: K.kaos, umurProduk: 10 }), []);                          // produk < 30 hari
  assert.deepEqual(n({ po: true, kategori: K.kaos, kanal: 'live' }), [['live XTRA', 3]]);             // PO via Live bebas
  // Live XTRA cap Rp20.000/qty
  assert.equal(f.hitung({ harga: 1000000, qty: 3, komp: f.komponen({ admin: 0, kanal: 'live' }) }).pesanan.biaya[1].rp, 60000);
});

test('AMS pesanan tidak langsung dikenai 50%', () => {
  const a = f.tumpuk({ harga: 50000, komp, amsPct: 10, amsTL: 100 });
  assert.equal(a.potongan_lain[0].rp, Math.round(50000 * 0.1 * 0.5 * 1.11));
  assert.equal(f.amsMaks({ harga: 10000, komp, target: 7000, amsTL: 100 }), 13.5);
});

test('bandingSegmen: Non-Mall vs Mall x kombinasi', () => {
  const rows = f.bandingSegmen({ kategori: K.mie, qty: 5, harga: 5399, target: 4000, tanggal: '2026-12-10' });
  assert.equal(rows.length, f.KOMBINASI.length * 2);
  const cari = (seg, k) => rows.find(r => r.segmen === seg && r.kombinasi === k);
  assert.equal(cari('Non-Mall', 'GOX + Promo XTRA').potongan_pct, 23);
  assert.equal(cari('Mall', 'GOX').potongan_pct, 15); // 7,2 + 1,8 + GOX lama E 6
  assert.equal(f.bandingSegmen({ kategori: K.mie, harga: 5399, tanggal: '2027-01-02' }).find(r => r.segmen === 'Mall' && r.kombinasi === 'GOX').potongan_pct, 18.5);
  for (const r of rows) { assert.ok(r.bersih >= 0 && r.harga_min > 0 && r.verdict); assert.ok(f.hitung({ harga: r.harga_min, qty: 5, komp: f.komponen({ kategori: K.mie, tanggal: '2026-12-10', mall: r.segmen === 'Mall', ...f.KOMBINASI.find(k => k[0] === r.kombinasi)[1] }) }).bersih >= 4000); }
  const tanpaKat = f.bandingSegmen({ admin: 9, harga: 10000 });
  assert.ok(tanpaKat.filter(r => r.segmen === 'Mall').every(r => /admin Mall/.test(r.error)));
  assert.ok(f.bandingSegmen({ admin: 9, adminMall: 7.2, goxGrup: 'F', harga: 10000 }).every(r => !r.error));
});

test('hitung: cap per kuantitas dikali qty di tingkat pesanan', () => {
  const h = f.hitung({ harga: 1000000, qty: 2, komp: f.komponen({ admin: 0, gox: true, goxGrup: 'F', tanggal: '2026-12-10' }) });
  assert.equal(h.pesanan.biaya[1].rp, 120000); assert.equal(h.biaya[1].rp, 60000);
});
