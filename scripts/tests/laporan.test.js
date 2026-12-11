// Uji next-actions.js + laporan.js (offline, snapshot sintetis di folder sementara: ID 1001.., "Produk A").
// node --test "scripts/tests/*.test.js"
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const NA = require('../next-actions');
const LP = require('../laporan');
const K = require('../kampanye');

const SHOP = '1001';
const NOW = Date.parse('2026-12-11T10:00:00+07:00'), S = NOW / 1000, JAM = 3600;
const TGL = '2026-12-11';

// Snapshot analisa: fixture sintetis + 1 produk stok 0, 1 produk susu formula.
function snapAnalisa() {
  const s = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'snapshot-sintetis.json'), 'utf8'));
  s.tanggal = TGL; s.diambil = '2026-12-11T09:00:00+07:00'; s.toko.shop_id = Number(SHOP);
  const p = s.produk[0];
  s.produk.push({ ...p, id: 1002, nama: 'Produk B', stok: 0, models: [{ ...p.models[0], id: 20, stok: 0 }] },
    { ...p, id: 1003, nama: 'Produk C', kategori: 'Ibu & Bayi > Susu Formula & Makanan Bayi > Susu Formula' });
  return s;
}
const sesi = o => K.normSesi({
  session_id: o.id, session_name: o.nama, campaign_id: '3001', big_campaign_id: '2001', session_type: 2, nomination_start_time: S - 864000,
  nomination_end_time: o.tutup, session_start_time: o.tutup + 86400, session_end_time: o.tutup + 2 * 86400, status: 1, actions: 2, is_eligible: true, ineligible_reason: '',
  statistics: {}, mechanic_label: { id: 1, name: 'Produk Nominasi' }, absorbed_by: o.absorbed, description: 'Diskon ditanggung penjual.',
});
const iklanEntri = (id, state) => ({ title: 'Produk A', state, type: 'product_manual', subtype: 'product_homepage__roi_two__simple',
  campaign: { campaign_id: id, daily_budget: 0, total_budget: 0, start_time: S - 30 * 86400, end_time: 0, roi_two_target: 0 }, manual_product_ads: { item_id: 2001 }, report: {}, trait_data: [] });

// Tulis toko sintetis ke folder sementara; kembalikan base dir (dihapus setelah uji).
const sementara = [];
test.after(() => sementara.forEach(d => fs.rmSync(d, { recursive: true, force: true })));
function tokoSintetis({ poin = 1, tanpa = [] } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'laporan-')), root = path.join(base, SHOP);
  sementara.push(base);
  const tulis = (area, data, tgl = TGL) => { if (tanpa.includes(area)) return; fs.mkdirSync(path.join(root, area), { recursive: true }); fs.writeFileSync(path.join(root, area, tgl + '.json'), JSON.stringify(area === 'snapshots' ? data : { schema_version: 1, area, shop_id: SHOP, tanggal: tgl, data })); };
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, 'profil.json'), JSON.stringify({ shop_id: Number(SHOP), program: { gox: true }, produk: [{ item_id: 1001, nama: 'Produk A', harga: 45000, qty: 1, target: null, admin: 8 }] }));
  tulis('snapshots', snapAnalisa());
  tulis('kesehatan', { poin: { total_point: poin }, star: {} });
  tulis('kampanye', { count: { menunggu_nyata: 1 }, kampanye: [], sesi: [
    sesi({ id: '5001', nama: 'Kampanye A / Produk Nominasi', tutup: S + 10 * JAM }),
    sesi({ id: '5002', nama: 'Kampanye A / Koleksi Produk', tutup: S + 30 * JAM }),
    sesi({ id: '5003', nama: 'Kampanye B / Produk Nominasi', tutup: S + 20 * 24 * JAM }),
  ] });
  tulis('iklan', { wallet: { ads_credit: { total: 0, available: 0 } }, kampanye: { new_cpc_homepage: { entry_list: [iklanEntri(1001, 'ongoing'), iklanEntri(1002, 'paused')] } } });
  return base;
}

test('aturan: tingkat, MERAH dulu, gabung sepola, label biaya, izin, data belum dikumpulkan', () => {
  const base = tokoSintetis();
  const o = NA.aturan(NA.muat(SHOP, base), { sekarang: NOW });
  const cari = re => o.aksi.find(x => re.test(x.judul));
  // MERAH lintas tingkat di depan; urutan tingkat dihormati di dalam MERAH dan non-MERAH
  const merah = o.aksi.filter(x => x.level === 'MERAH'), sisa = o.aksi.filter(x => x.level !== 'MERAH');
  assert.ok(merah.length && o.aksi.indexOf(merah.at(-1)) < o.aksi.indexOf(sisa[0]));
  for (const L of [merah, sisa]) L.reduce((p, x) => (assert.ok(NA.TINGKAT.indexOf(x.tingkat) >= NA.TINGKAT.indexOf(p.tingkat), `${p.tingkat} -> ${x.tingkat}`), x));
  const stok = cari(/Stok 0 tapi live/); // 2 produk stok 0 digabung jadi 1 aksi
  assert.match(stok.judul, /\(\+1 serupa: Produk B\)/);
  assert.equal(stok.tingkat, 'STOK'); assert.equal(stok.izin, true); assert.equal(stok.biaya, 'GRATIS');
  assert.equal(cari(/susu formula/).tingkat, 'KESEHATAN');
  // kampanye: 1 aksi per level (≤24 jam MERAH, ≤72 jam KUNING) + perintah guard; sesi 20 hari hanya larangan naik harga
  const kp = o.aksi.filter(x => x.sumber === 'kampanye' && /tutup ≤/.test(x.judul));
  assert.deepEqual(kp.map(x => x.level), ['MERAH', 'KUNING']); assert.match(kp[0].judul, /^1 sesi kampanye tutup ≤10 jam/); assert.equal(kp[0].biaya, 'GRATIS');
  assert.match(kp[0].perintah, /kampanye\.js guard --shop 1001 --sesi 5001$/); assert.equal(kp[0].tenggat.slice(0, 13), '2026-12-11T20');
  assert.ok(cari(/sesi kampanye ≤30 hari: jangan naikkan harga/));
  assert.ok(cari(/Menunggu Konfirmasi/));
  // iklan: berjalan + saldo 0 -> BERBAYAR, wajib preflight
  const ik = cari(/saldo 0/); assert.equal(ik.tingkat, 'BERBAYAR'); assert.equal(ik.biaya, 'BERBAYAR'); assert.match(ik.perintah, /iklan\.js preflight --shop 1001/);
  // target kosong di profil -> MARGIN TANYA
  assert.equal(cari(/belum punya target bersih/).tingkat, 'MARGIN');
  assert.ok(o.belum.some(b => b.area === 'chat' && /kesehatan\.js chat/.test(b.perintah)));
  assert.match(NA.teks(o, { maks: 3 }), /Data belum dikumpulkan: .*chat/);
});

test('aturan: poin ≥ 3 membekukan saran kampanye; area kosong dilewati tanpa error', () => {
  const o = NA.aturan(NA.muat(SHOP, tokoSintetis({ poin: 3 })), { sekarang: NOW });
  assert.equal(o.bekukan_kampanye, true);
  assert.ok(!o.aksi.some(x => /guard --shop 1001 --sesi/.test(x.perintah || '')));
  assert.ok(o.aksi.some(x => x.level === 'MERAH' && /dibekukan/.test(x.judul)));
  const kosong = NA.aturan(NA.muat('9999', tokoSintetis()), { sekarang: NOW });
  assert.equal(kosong.aksi.length, 0); assert.equal(kosong.belum.length, Object.keys(NA.AREA).length);
});

test('skor & bobot tenggat', () => {
  assert.equal(NA.bobotTenggat(null, NOW), 1);
  assert.equal(NA.bobotTenggat('2026-12-11T20:00:00+07:00', NOW), 3);
  assert.equal(NA.bobotTenggat('2026-12-13T09:00:00+07:00', NOW), 2);
  assert.equal(NA.bobotTenggat('2026-12-16T09:00:00+07:00', NOW), 1.5);
  assert.equal(NA.skor({ dampak: 5, yakin: 0.9, ongkos: 0, usaha: 1, tenggat: null }, NOW), 4.5);
  assert.equal(NA.skor({ dampak: 3, yakin: 1, ongkos: 1, usaha: 2, tenggat: '2026-12-11T12:00:00+07:00' }, NOW), 3);
  assert.equal(NA.umurHari('2026-12-01', NOW), 10);
});

test('rencana: kolektor ringan harian, syarat iklan/pesaing, offline, hanya/lewati', () => {
  const D = NA.muat(SHOP, tokoSintetis());
  const h = LP.rencana('harian', D, { port: 9999 });
  assert.deepEqual(h.map(x => x.id), ['alarm', 'tenggat-kirim', 'kesehatan', 'chat', 'kampanye', 'iklan', 'ledger']);
  assert.deepEqual(h[0].argv, ['insight.js', 'alarm', '--shop', SHOP, '--port', '9999']);
  assert.equal(h.find(x => x.id === 'iklan').lewati, null); // ada kampanye iklan berjalan
  assert.deepEqual(h.find(x => x.id === 'ledger').argv, ['price-ledger.js', 'bangun', '--shop', SHOP]);
  const m = LP.rencana('mingguan', D, { port: 9999 });
  assert.match(m.find(x => x.id === 'pesaing').lewati, /kata_kunci/);
  assert.ok(m.some(x => x.id === 'snapshots' && x.argv[0] === 'analisa-toko.js'));
  assert.ok(LP.rencana('bulanan', D, { port: 9999 }).some(x => x.id === 'rekon'));
  const off = LP.rencana('harian', D, { port: 9999, offline: true });
  assert.ok(off.filter(x => !x.offline).every(x => x.lewati === 'mode --offline'));
  const pilih = LP.rencana('harian', D, { port: 9999, hanya: ['alarm'], lewati: [] });
  assert.deepEqual(pilih.filter(x => !x.lewati).map(x => x.id), ['alarm']);
  assert.equal(LP.rencana('harian', NA.muat(SHOP, tokoSintetis({ tanpa: ['iklan'] })), { port: 1 }).find(x => x.id === 'iklan').lewati, 'tidak ada tanda iklan aktif');
  assert.throws(() => LP.rencana('tahunan', D, {}), /Mode tidak dikenal/);
});

test('kumpulkan: jeda antar kolektor, hitung request, berhenti saat exit 3/5', async () => {
  const L = [{ id: 'a', argv: ['x'] }, { id: 'b', argv: ['x'] }, { id: 'c', argv: ['x'] }, { id: 'd', argv: ['x'], offline: true }];
  const tidur = []; let i = 0;
  const kode = [0, 3, 0, 0];
  const r = await LP.kumpulkan(L, { _tidur: async ms => tidur.push(ms), _jalankan: async () => ({ code: kode[i++], out: '# Judul\nSnapshot: f (7 request).', err: kode[i - 1] === 3 ? 'ERROR: Sesi habis' : '' }) });
  assert.deepEqual(r.hasil.map(h => h.status), ['OK', 'GAGAL', 'dilewati', 'OK']);
  assert.match(r.berhenti, /b exit 3/); assert.equal(r.total_request, 18); // (7 + 2 tab/guard) × 2 assert.deepEqual(tidur, [3000]);
  assert.equal(r.hasil[0].catatan, 'Judul'); assert.match(r.hasil[1].catatan, /^ERROR: Sesi habis/);
  i = 0; kode.fill(0);
  const b = await LP.kumpulkan(L.slice(0, 3), { maksRequest: 10, _tidur: async () => {}, _jalankan: async () => ({ code: 0, out: '(7 request)', err: '' }) });
  assert.deepEqual(b.hasil.map(h => h.status), ['OK', 'OK', 'dilewati']); // 9, 18 >= 10 -> stop
  assert.equal(LP.jumlahRequest('Snapshot: x (3 request).\nSnapshot: y (2 request).'), 5);
});

test('agenda: ritme + tenggat kampanye per hari, urut waktu', () => {
  const ag = LP.agenda(NA.muat(SHOP, tokoSintetis()), { sekarang: NOW, hari: 7 });
  const w = ag.map(x => Date.parse(x.waktu));
  assert.deepEqual(w, [...w].sort((a, b) => a - b));
  assert.ok(ag.some(x => x.sumber === 'kampanye' && /^1 sesi kampanye tutup/.test(x.teks) && x.waktu.startsWith('2026-12-11T20')));
  assert.ok(ag.some(x => /Senin: Laporan mingguan/.test(x.teks) && x.waktu.startsWith('2026-12-14')));
  assert.ok(ag.some(x => /Jumat: Batas banding/.test(x.teks)));
  assert.equal(LP.ritme('2026-12-01').some(x => /Laporan bulanan/.test(x.teks)), true);
  assert.equal(LP.mingguIso('2026-12-11'), '2026-W50'); assert.equal(LP.mingguIso('2027-01-01'), '2026-W53');
  assert.equal(LP.namaFile('mingguan', '2026-12-14'), 'mingguan-2026-W51.md'); assert.equal(LP.namaFile('bulanan', '2026-12-01'), 'bulanan-2026-12.md');
});

test('CLI offline: menulis laporan harian ke shopee-data/<shop>/laporan, tanpa browser', () => {
  const base = tokoSintetis(), skrip = path.join(__dirname, '..', 'laporan.js');
  const r = spawnSync(process.execPath, [skrip, 'harian', '--shop', SHOP, '--offline', '--sekarang', '2026-12-11T10:00:00+07:00'], { env: { ...process.env, SHOPEE_DATA_DIR: base }, encoding: 'utf8' });
  assert.equal(r.status, 2, r.stderr); // ada MERAH (stok 0)
  const md = fs.readFileSync(path.join(base, SHOP, 'laporan', 'harian-2026-12-11.md'), 'utf8');
  assert.match(md, /# Laporan harian · toko #1001/); assert.match(md, /\| alarm \| dilewati \| – \| – \| mode --offline \|/);
  assert.match(md, /## Aksi prioritas \(maks 5/); assert.match(md, /STOK · GRATIS · MERAH/); assert.match(md, /## Agenda 3 hari/);
  const tanpaPort = spawnSync(process.execPath, [skrip, 'harian', '--shop', SHOP], { env: { ...process.env, SHOPEE_DATA_DIR: base }, encoding: 'utf8' });
  assert.equal(tanpaPort.status, 1); assert.match(tanpaPort.stderr, /--port/);
});
