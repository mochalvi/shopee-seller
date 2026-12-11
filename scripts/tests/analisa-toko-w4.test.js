// Gelombang 4: analisa-toko.js --dari-snapshot --tulis / --sekarang (Aturan 0 offline). Data sintetis saja.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const CLI = path.join(__dirname, '..', 'analisa-toko.js');
const SNAP = { schema_version: 2, tanggal: '2026-12-08', diambil: '2026-12-08T02:00:00.000Z', port: 19001,
  toko: { shop_id: 2000009, nama: 'Toko Uji W4', official_shop: false, region: 'ID', is_new_shop: false }, produk: [] };

function siapkan() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'analisa-w4-'));
  const snapDir = path.join(base, '2000009', 'snapshots');
  fs.mkdirSync(snapDir, { recursive: true });
  const file = path.join(snapDir, '2026-12-08.json');
  fs.writeFileSync(file, JSON.stringify(SNAP));
  return { base, file, lapDir: path.join(base, '2000009', 'laporan') };
}
const jalan = (base, args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: base, env: { ...process.env, SHOPEE_DATA_DIR: base } });
const daftar = d => (fs.existsSync(d) ? fs.readdirSync(d) : []);

test('tanpa --tulis: stdout saja, tidak ada file laporan', () => {
  const { base, file, lapDir } = siapkan();
  const r = jalan(base, ['--dari-snapshot', file, '--sekarang', '2026-12-11T03:00:00Z']);
  assert.ok([0, 2].includes(r.status), r.stderr);
  assert.match(r.stdout, /# Analisa toko: Toko Uji W4 \(#2000009\)/);
  assert.match(r.stdout, /Data per 2026-12-08/);
  assert.deepStrictEqual(daftar(lapDir), []);
  assert.ok(!fs.existsSync(path.join(base, 'shopee-data')));
});

test('--tulis: menulis <SHOPEE_DATA_DIR>/<shop>/laporan/analisa-<tgl --sekarang WIB>.md = stdout', () => {
  const { base, file, lapDir } = siapkan();
  const r = jalan(base, ['--dari-snapshot', file, '--tulis', '--sekarang', '2026-12-11T20:00:00Z']); // WIB 12-12 03:00
  assert.ok([0, 2].includes(r.status), r.stderr);
  assert.deepStrictEqual(daftar(lapDir), ['analisa-2026-12-12.md']);
  const isi = fs.readFileSync(path.join(lapDir, 'analisa-2026-12-12.md'), 'utf8');
  assert.strictEqual(isi.trim(), r.stdout.trim());
  assert.match(isi, /BASI/); // --sekarang dipakai untuk umur snapshot (> 24 jam)
});

test('--tulis ditolak bila snapshot > 7 hari menurut --sekarang', () => {
  const { base, file, lapDir } = siapkan();
  const r = jalan(base, ['--dari-snapshot', file, '--tulis', '--sekarang', '2026-12-20T00:00:00Z']);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /> 7/);
  assert.deepStrictEqual(daftar(lapDir), []);
});

test('--sekarang tidak sah ditolak', () => {
  const { base, file } = siapkan();
  const r = jalan(base, ['--dari-snapshot', file, '--sekarang', 'kemarin']);
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /--sekarang/);
});

test('--tulis dengan salinan toko-sintetis (jika tersedia) menulis ke folder sementara', { skip: !fs.existsSync(path.join(__dirname, '..', '..', '..', '..', '..', 'research', 'eval', 'toko-sintetis', '2000001')) }, () => {
  const src = path.join(__dirname, '..', '..', '..', '..', '..', 'research', 'eval', 'toko-sintetis');
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'analisa-w4-sin-'));
  fs.cpSync(src, base, { recursive: true });
  const lapDir = path.join(base, '2000001', 'laporan');
  assert.ok(!daftar(lapDir).includes('analisa-2026-12-11.md'));
  const r = jalan(base, ['--dari-snapshot', path.join(base, '2000001', 'snapshots', '2026-12-11.json'), '--tulis', '--sekarang', '2026-12-11T05:00:00Z']);
  assert.ok([0, 2].includes(r.status), r.stderr);
  assert.ok(fs.existsSync(path.join(lapDir, 'analisa-2026-12-11.md')));
});
