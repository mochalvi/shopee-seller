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

test('--profil: persen admin produk tidak valid -> exit 1 (bukan ERROR per baris)', () => {
  const fs = require('node:fs'), os = require('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harga-'));
  for (const admin of [150, 'abc', -1]) {
    const p = path.join(dir, 'p.json');
    fs.writeFileSync(p, JSON.stringify({ nama: 'Toko Contoh', shop_id: 1, program: {}, produk: [{ nama: 'Produk A', admin, target: 8000, harga: 12000 }] }));
    const r = run('--profil', p);
    assert.equal(r.code, 1, String(admin)); assert.match(r.err, /Produk A.*0\.\.100/);
  }
  const ok = path.join(dir, 'ok.json');
  fs.writeFileSync(ok, JSON.stringify({ nama: 'Toko Contoh', shop_id: 1, program: {}, produk: [{ nama: 'Produk A', admin: '9,5', target: 8000, harga: 12000 }] }));
  assert.equal(run('--profil', ok, '--json').json()[0].komp.startsWith('admin 9.5%'), true);
});

test('--mall --tanggal --kategori lengkap', () => {
  const kaos = 'Pakaian Wanita > Atasan > Kaos';
  const m = run('--kategori', kaos, '--mall', '--tanggal', '2026-12-20', '--gox', '--target', '50000').json();
  assert.equal(m.segmen, 'Mall'); assert.equal(m.tanggal, '2026-12-20');
  assert.match(m.komp, /admin 9\.95% \+ pembayaran mall 1\.8% \(maks Rp50\.000\) \+ GOX G biasa \(tarif lama\) 7\.5%/);
  assert.match(m.tabel.gox, /pemetaan lama/);
  const n = run('--kategori', kaos, '--tanggal', '01-12-2026', '--gox', '--target', '50000').json();
  assert.equal(n.segmen, 'Non-Mall'); assert.match(n.komp, /admin 8\.25% \+ GOX E biasa 9%/);
  assert.match(run('--kategori', 'Handphone & Aksesoris > Handphone', '--gox', '--target', '1000000').json().komp, /admin 5\.25% \+ GOX A biasa 1\.5%/);
  assert.equal(run('--kategori', kaos, '--tanggal', '2026/12/01', '--target', '1').code, 1);
  assert.equal(run('--kategori', kaos, '--tanggal', '31-02-2026', '--target', '1').code, 1); // tanggal tidak ada di kalender
  const r = run('--kategori', 'Makanan & Minuman', '--target', '1000');
  assert.equal(r.code, 1); assert.match(r.err, /jalur/);
  assert.match(run('--kategori', kaos, '--po', '--target', '50000').json().komp, /Pre-Order 3%/);
});

test('--banding-segmen', () => {
  const a = ['--kategori', 'Makanan & Minuman > Makanan Instan > Mie & Pasta Instan', '--qty', '5', '--harga', '5399', '--target', '4000', '--tanggal', '2026-12-10', '--banding-segmen'];
  const rows = run(...a, '--json').json();
  assert.equal(rows.length, 14);
  assert.deepEqual([...new Set(rows.map(r => r.segmen))], ['Non-Mall', 'Mall']);
  const t = run(...a);
  assert.equal(t.code, 0); assert.match(t.out, /\| Segmen \| Kombinasi/); assert.match(t.out, /\| Mall \| GOX \| 15%/);
  assert.equal(run('--admin', '9', '--banding-segmen').code, 1);
  assert.match(run('--admin', '9', '--admin-mall', '7,2', '--gox-grup', 'F', '--harga', '10000', '--tanggal', '2026-12-10', '--banding-segmen').out, /\| Mall \| GOX \+ Promo XTRA \| 20%/);
});

test('--ruang dengan --min-belanja menampilkan segmen aman', () => {
  const o = run('--admin', '10', '--harga', '10000', '--voucher', '500', '--min-belanja', '9.000', '--target', '6760', '--ruang').json();
  assert.deepEqual(o.ruang_diskon.segmen, [[0, 600], [1001, 1100]]);
});
