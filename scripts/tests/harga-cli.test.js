// Uji CLI harga.js (offline, tanpa browser).
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const run = (...argv) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'harga.js'), ...argv], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr, json: () => JSON.parse(r.stdout) };
};

test('persen: --admin 9.5 == --admin 9,5 (bukan 95%)', () => {
  const a = run('--admin', '9.5', '--target', '10000').json(), b = run('--admin', '9,5', '--target', '10000').json();
  assert.equal(a.harga_rekomendasi, b.harga_rekomendasi);
  assert.match(a.komp, /admin 9\.5%/);
});

test('persen di luar 0..100 -> exit 1', () => {
  const r = run('--admin', '150', '--target', '10000');
  assert.equal(r.code, 1); assert.match(r.err, /0\.\.100/);
  assert.equal(run('--admin', '10', '--harga', '10000', '--ams', '-1').code, 1);
});

test('rupiah tetap pakai titik ribuan', () => {
  assert.equal(run('--admin', '10', '--harga', '12.345').json().harga, 12345);
});

test('--grosir dengan VIP saat --promo-xtra', () => {
  const r = run('--admin', '10', '--promo-xtra', '--target', '10000', '--grosir', '5,10,11', '--json');
  assert.equal(r.code, 2); // tingkat 11 tidak turun
  const rows = JSON.parse(r.out);
  assert.deepEqual(rows.map(x => x.qty), [1, 5, 10, 11]);
  assert.ok('vip' in rows[0] && 'harga_efektif' in rows[0]);
  assert.ok(!('vip' in run('--admin', '10', '--target', '10000', '--tier', '5', '--json').json()[0]));
  assert.equal(run('--admin', '10', '--target', '10000', '--grosir', '5,3').code, 1);
  assert.match(run('--admin', '10', '--promo-xtra', '--target', '10000', '--grosir', '5').out, /Harga efektif/);
});

test('--grosir 1,5,10 dan --qty sama dengan tingkat pertama tidak gagal', () => {
  assert.deepEqual(run('--admin', '10', '--target', '10000', '--grosir', '1,5,10', '--json').json().map(x => x.qty), [1, 5, 10]);
  assert.deepEqual(run('--admin', '10', '--target', '10000', '--qty', '5', '--grosir', '5,10', '--json').json().map(x => x.qty), [5, 10]);
  const r = run('--admin', '10', '--target', '10000', '--grosir');
  assert.equal(r.code, 1); assert.match(r.err, /daftar qty/);
});

test('--profil: persen global salah -> exit 1', () => {
  const fs = require('node:fs'), os = require('node:os');
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'harga-')), 'profil.json');
  fs.writeFileSync(p, JSON.stringify({ nama: 'Toko Contoh', shop_id: 1, program: {}, produk: [{ nama: 'A', admin: 10, target: 8000, harga: 12000 }] }));
  const r = run('--profil', p, '--diskon-pct', '150');
  assert.equal(r.code, 1); assert.match(r.err, /0\.\.100/);
  assert.equal(run('--profil', p).code, 0);
});

test('--ruang, --ams-maks, --roas --hpp', () => {
  const o = run('--admin', '10', '--harga', '10000', '--target', '7000', '--ruang', '--ams-maks', '--roas', '--hpp', '5000').json();
  assert.deepEqual(o.ruang_diskon, { rp: 833, pct: 8.3 });
  assert.equal(o.ams_maks_pct, 6.7);
  assert.equal(o.roas.bep, Math.round(10000 / (7750 - 5000) * 100) / 100);
  assert.equal(o.roas.jaga_target, Math.round(10000 / 750 * 100) / 100);
  assert.match(run('--admin', '10', '--harga', '10000', '--roas').json().roas.catatan, /--hpp/);
});

test('tumpukan promo lewat CLI', () => {
  const o = run('--admin', '10', '--harga', '50000', '--voucher', '5000', '--ams', '10', '--ongkir-toko', '3000', '--target', '30000').json();
  assert.deepEqual(o.potongan_lain.map(x => x.rp), [4995, 3000]);
  assert.equal(o.bersih, 45000 - 4500 - 1250 - 4995 - 3000);
});

test('--berat/--dim memilih ukuran khusus', () => {
  assert.equal(run('--admin', '10', '--gox', '--gox-grup', 'F', '--berat', '6.000', '--target', '10000').json().ukuran, 'khusus');
  const d = run('--admin', '10', '--gox', '--gox-grup', 'F', '--dim', '40x30x20', '--target', '10000').json();
  assert.equal(d.ukuran, 'khusus'); assert.match(d.komp, /GOX F khusus/);
  assert.equal(run('--admin', '10', '--berat', '500', '--dim', '10x10x10', '--target', '10000').json().ukuran, 'biasa');
  assert.equal(run('--admin', '10', '--dim', '10x10', '--target', '10000').code, 1);
});

test('--help', () => {
  const h = run('--help');
  assert.equal(h.code, 0); assert.match(h.out, /--grosir/); assert.match(h.out, /--ams-maks/);
});
