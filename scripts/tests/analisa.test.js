// node --test "scripts/tests/*.test.js" — penilaian offline atas snapshot toko fiktif (fixtures/snapshot-sintetis.json).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync } = require('child_process');
const A = require('../lib-analisa');

const S = require('./fixtures/snapshot-sintetis.json');
const sekarang = Date.parse('2026-12-01T12:00:00+07:00');
const hasil = A.nilai(S, null, { sekarang });
const ada = (lvl, re) => hasil.temuan.some(t => t.lvl === lvl && re.test(t.teks));

test('migrasi: snapshot tanpa versi -> schema terbaru + diambil', () => {
  const m = A.migrasi(S);
  assert.equal(m.schema_version, A.SCHEMA_VERSION);
  assert.equal(m.diambil, '2026-12-01T00:00:00+07:00');
  assert.throws(() => A.migrasi({ ...S, schema_version: A.SCHEMA_VERSION + 1 }), /lebih baru/);
});

test('redaksi: data pembeli di pesanan dibuang, angka tetap', () => {
  const r = A.redaksi(S);
  const o = r.pesanan.daftar[0];
  assert.deepEqual(Object.keys(o).sort(), ['items', 'order_sn', 'total']);
  assert.equal(r.pesanan.perlu_dikirim, 1);
  assert.equal(r.tren.d30.pembeli, 12); // bagian lain tidak disentuh
  assert.ok(!JSON.stringify(r).includes('Budi Contoh'));
});

test('hari jual: <7 MERAH, <14 KUNING, stok 0 MERAH', () => {
  assert.ok(ada('MERAH', /Stok "Kaos Polos.*habis ±5 hari/));
  assert.ok(ada('KUNING', /Stok "Sabun Mandi.*habis ±10 hari/));
  assert.ok(!hasil.temuan.some(t => /Stok "Kopi/.test(t.teks)));
  assert.ok(ada('MERAH', /Stok 0 tapi live: "Mobil Mainan"/));
});

test('diagnosa: pengunjung tinggi tanpa pesanan', () => {
  assert.ok(ada('KUNING', /Pengunjung tinggi tapi tidak membeli: "PROMO Charger/));
  assert.ok(!ada('KUNING', /Pengunjung tinggi.*Kaos/));
});

test('skor listing: kata terlarang, emoji, kata diulang, nama pendek', () => {
  const L = hasil.listing;
  assert.equal(L[1].skor, 100);
  assert.ok(L[2].masalah.some(m => /PROMO/.test(m)) && L[2].masalah.includes('emoji/simbol di judul'));
  assert.ok(L[3].masalah.some(m => /diulang >3×: sabun/.test(m)));
  assert.equal(L[4].skor, 55);
  assert.ok(ada('KUNING', /Listing "Mobil Mainan" skor 55/));
  assert.ok(!ada('KUNING', /Listing "Kopi/));
});

test('Star, promo berakhir, AOV voucher', () => {
  assert.ok(ada('KUNING', /Volume 30 hari belum memenuhi Star: 15 pesanan/));
  assert.ok(ada('KUNING', /voucher "Voucher Toko A" berakhir 2 hari lagi tanpa pengganti/));
  assert.ok(!ada('KUNING', /paket "Paket Hemat Lama"/)); // ada paket pengganti
  assert.ok(ada('KUNING', /Voucher "Voucher Toko A" min\. belanja Rp50\.000 < rata-rata pesanan Rp100\.000/));
  assert.match(hasil.laporan_md, /## Proyeksi syarat Star/);
  assert.ok(!A.nilai({ ...S, toko: { ...S.toko, official_shop: true } }, null, { sekarang }).laporan_md.includes('Proyeksi syarat Star'));
});

test('perubahan sejak snapshot sebelumnya + label basi', () => {
  const lama = structuredClone(S);
  lama.tanggal = '2026-11-30';
  lama.produk[0].harga_min = 40000; lama.produk[0].stok = 30; lama.produk[0].terjual_total -= 5;
  lama.produk.pop();
  lama.program[1].aktif = true;
  const r = A.nilai(S, null, { sekarang, sebelumnya: lama });
  assert.match(r.laporan_md, /## Perubahan sejak snapshot sebelumnya \(2026-11-30\)/);
  assert.match(r.laporan_md, /"Kaos Polos[^"]*": harga Rp40\.000 → Rp45\.000, stok 30 → 10, terjual \+5/);
  assert.match(r.laporan_md, /Produk baru: "Kopi/);
  assert.match(r.laporan_md, /Program tidak aktif lagi: promo_xtra/);
  assert.ok(!hasil.laporan_md.includes('BASI'));
  assert.match(A.nilai(S, null, { sekarang: sekarang + 2 * 864e5 }).laporan_md, /\*\*BASI\*\*/);
});

test('CLI --dari-snapshot berjalan offline, exit 2 bila ada MERAH', () => {
  const cli = path.join(__dirname, '..', 'analisa-toko.js');
  const fx = path.join(__dirname, 'fixtures', 'snapshot-sintetis.json');
  let out, code = 0;
  try { out = execFileSync(process.execPath, [cli, '--dari-snapshot', fx], { encoding: 'utf8' }); } catch (e) { out = e.stdout; code = e.status; }
  assert.equal(code, 2);
  assert.match(out, /# Analisa toko: Toko Contoh Sejahtera/);
});

test('regresi review: foto <3, %, konversi kosong, voucher ×1e5, tanpa tanggal, snapshot lama aneh', () => {
  const p0 = S.produk[0];
  assert.ok(A.kualitasListing({ ...p0, nama: 'Kopi Bubuk Arabika 100% Murni Kemasan 250 gram' }).judul_berisiko === false);
  const uji = produk => A.nilai({ ...S, produk: [produk] }, null, { sekarang }).temuan;
  assert.ok(uji({ ...p0, foto: 1 }).some(t => t.lvl === 'KUNING' && /Foto ".*hanya 1/.test(t.teks)));
  assert.ok(!uji({ ...p0, p30: { ...p0.p30, pengunjung: 500, pesanan: 40, konversi: undefined } }).some(t => /Pengunjung tinggi/.test(t.teks)));
  const vS = structuredClone(S); vS.promo.voucher_aktif[0].min_belanja = 5000 * 1e5; // satuan ×1e5: tidak boleh salah angka
  assert.ok(!A.nilai(vS, null, { sekarang }).temuan.some(t => /min\. belanja Rp500/.test(t.teks)));
  const tanpaTgl = { ...S }; delete tanpaTgl.tanggal;
  assert.match(A.nilai(tanpaTgl, null, { sekarang }).laporan_md, /umur data tidak diketahui/);
  assert.doesNotThrow(() => A.nilai(S, null, { sekarang, sebelumnya: { program: {}, produk: {} } }));
});

test('perbaikan minor: judul "100% Katun", konversi/pesanan null & sentinel, snapshot pembanding, migrasi tanpa tanggal', () => {
  const p0 = S.produk[0];
  const q = A.kualitasListing({ ...p0, nama: 'Kaos Polos Pria 100% Katun Combed 30s Lengan Pendek' });
  assert.ok(!q.masalah.includes('emoji/simbol di judul') && q.judul_berisiko === false);
  const uji = produk => A.nilai({ ...S, produk: [produk] }, null, { sekarang }).temuan.some(t => /Pengunjung tinggi/.test(t.teks));
  assert.equal(uji({ ...p0, p30: { ...p0.p30, pengunjung: 500, pesanan: null, konversi: null } }), false);       // tidak diketahui != 0
  assert.equal(uji({ ...p0, p30: { ...p0.p30, pengunjung: 500, pesanan: 3, konversi: -1000000 } }), false);      // sentinel mydata
  assert.equal(uji({ ...p0, p30: { ...p0.p30, pengunjung: 500, pesanan: 0, konversi: null } }), true);
  assert.equal(A.nilaiAda(-1000000), null);
  assert.equal(A.nilaiAda(0), 0);
  const nama = ['2026-11-30.json', 'catatan.json', '2026-12-01.json', '2026-12-02.json', 'snapshot-sintetis.json'];
  assert.equal(A.pilihSnapshotSebelumnya(nama, '2026-12-02.json'), '2026-12-01.json');
  assert.equal(A.pilihSnapshotSebelumnya(nama, '2026-12-02'), '2026-12-01.json');
  assert.equal(A.pilihSnapshotSebelumnya(nama, 'snapshot-sintetis.json'), null); // file tanpa tanggal: jangan tebak
  assert.equal(A.pilihSnapshotSebelumnya(nama, '2026-11-30.json'), null);
  const tanpa = { ...S, schema_version: 2, diambil: '2026-11-30T20:00:00Z' }; delete tanpa.tanggal;
  assert.equal(A.migrasi(tanpa).tanggal, '2026-12-01'); // 03:00 WIB
  const kosong = { ...S }; delete kosong.tanggal;
  const r = A.nilai(kosong, null, { sekarang, sebelumnya: { ...S, tanggal: undefined } });
  assert.match(r.laporan_md, /Data per tanggal tidak diketahui/);
  assert.match(r.laporan_md, /Perubahan sejak snapshot sebelumnya \(tanpa tanggal\)/);
});
