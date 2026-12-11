// Uji tipe toko (Mall/Star/Star+/Non-Star) + rubrik & biaya Mall + HPP di profil -> BEP iklan. Data sintetis saja (toko 1000001, "Produk A").
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const A = require('../lib-analisa');
const I = require('../iklan');
const NA = require('../next-actions');

const S = require('./fixtures/snapshot-sintetis.json');
const sekarang = Date.parse('2026-12-01T12:00:00+07:00');
const mallS = { ...S, toko: { ...S.toko, official_shop: true }, kesehatan: { ...S.kesehatan, chat_dibalas: { nilai: 65, target: 70, lulus: false } } };

test('tipeToko: official_shop -> Mall, ps 2 -> Star (Star+ isian user dipertahankan), lainnya Non-Star, data hilang -> profil lama', () => {
  assert.equal(A.tipeToko(mallS), 'Mall');
  const star = { ...S, kesehatan: { ...S.kesehatan, status_star_ps: 2 } };
  assert.equal(A.tipeToko(star), 'Star');
  assert.equal(A.tipeToko(star, { tipe_toko: 'Star+' }), 'Star+');
  assert.equal(A.tipeToko(S, { tipe_toko: 'Star+' }), 'Non-Star'); // API bukan Star lagi: isian lama tidak menang
  assert.equal(A.tipeToko({ ...S, kesehatan: { _error: 'x' } }, { tipe_toko: 'Star' }), 'Star');
  assert.equal(A.tipeToko({ ...S, kesehatan: { _error: 'x' } }), null);
});

test('buatProfil: program.mall & tipe_toko dari API, hpp dipertahankan & diwariskan dari baris produk', () => {
  const lama = { program: { gox: true }, produk: [{ item_id: S.produk[0].id, model_id: S.produk[0].models[0]?.id ?? null, hpp: 30000, target: 40000 }, { item_id: S.produk[1].id, hpp: 12000 }] };
  const p = A.buatProfil(mallS, lama);
  assert.equal(p.tipe_toko, 'Mall');
  assert.equal(p.program.mall, true);
  assert.equal(p.program.gox, true);
  assert.equal(p.produk[0].hpp, 30000);
  assert.equal(p.produk[1].hpp, 12000); // baris {item_id, hpp} tanpa model_id
  assert.equal(p.produk[2].hpp, null);
  assert.equal(A.buatProfil(S).program.mall, false); // tanpa bukti API / isian user: tidak dinaikkan ke Mall
});

test('nilai Mall: tanpa ambang Star, rubrik Mall, harga pakai biaya Mall', () => {
  const prof = A.buatProfil(mallS);
  prof.produk = prof.produk.map(r => ({ ...r, admin: 10, target: 10000 }));
  prof.mall_sejak = '2026-11-01'; // 30 hari sebelum `sekarang`: masih pemantauan 60 hari pertama
  prof.program = { mall: true }; // tanpa GOX/Promo XTRA: tanggal berlaku GOX Mall berbeda, selisih murni = biaya pembayaran
  const h = A.nilai(mallS, prof, { sekarang });
  const teks = h.temuan.map(t => `${t.lvl} ${t.teks}`).join('\n');
  assert.doesNotMatch(teks, /Volume 30 hari|syarat Star/);
  assert.doesNotMatch(h.laporan_md, /Proyeksi syarat Star/);
  assert.match(teks, /MERAH Produk aktif 5 < 10 \(syarat Mall/);
  assert.match(teks, /KUNING Chat dibalas 65% < target 70% \(Kesehatan Toko; batas Mall 60%\)/);
  assert.match(h.laporan_md, /Tipe toko: Mall/);
  // Mall lama / umur tidak diketahui: rubrik pemantauan 60 hari jadi KUNING [cek]
  const lama = A.nilai(mallS, { ...prof, mall_sejak: undefined }, { sekarang }).temuan.find(t => /Produk aktif/.test(t.teks));
  assert.equal(lama.lvl, 'KUNING'); assert.match(lama.teks, /isi mall_sejak.*\[cek\]/);
  // Non-Mall dengan admin sama: bersih lebih besar (Mall + pembayaran 1,8%)
  const non = A.nilai(S, { ...prof, tipe_toko: 'Non-Star', program: { ...prof.program, mall: false } }, { sekarang });
  assert.ok(A.nilai(S, null, { sekarang }).temuan.some(t => /Volume 30 hari/.test(t.teks)));
  const r0 = h.cekHarga[0], n0 = non.cekHarga[0];
  assert.equal(Math.round((r0.pct - n0.pct) * 10) / 10, 1.8);
  assert.ok(r0.bersih < n0.bersih && r0.rek > n0.rek);
});

test('next-actions: toko Mall tidak diberi aksi kejar Star', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'na-mall-')), root = path.join(base, '1000001');
  fs.mkdirSync(path.join(root, 'snapshots'), { recursive: true });
  fs.writeFileSync(path.join(root, 'snapshots', '2026-12-01.json'), JSON.stringify(mallS));
  fs.writeFileSync(path.join(root, 'profil.json'), JSON.stringify(A.buatProfil(mallS)));
  const o = NA.aturan(NA.muat('1000001', base), { sekarang });
  assert.ok(!o.aksi.some(x => /Star|Volume 30 hari/.test(x.judul)));
  assert.ok(o.aksi.some(x => x.tingkat === 'KESEHATAN' && /syarat Mall/.test(x.judul)));
  fs.rmSync(base, { recursive: true, force: true });
});

const profilHpp = (o = {}) => ({ shop_id: 1000001, program: { gox: false, ...o.program }, produk: [
  { item_id: 2001, model_id: 1, nama: 'Produk A [Kecil]', harga: 50000, admin: 10, qty: 1, hpp: 20000 },
  { item_id: 2001, model_id: 2, nama: 'Produk A [Besar]', harga: 50000, admin: 10, qty: 1, hpp: 30000 },
  { item_id: 2001, model_id: 3, nama: 'Produk A [Sedang]', harga: 50000, admin: 10, qty: 1, hpp: null },
  { item_id: 2002, nama: 'Produk B', harga: 40000, admin: 10, qty: 1, target: 20000 },
] });

test('petaBep: hpp profil per variasi -> BEP tertinggi; Mall menaikkan BEP; tanpa hpp -> petunjuk', () => {
  const peta = I.petaBep(profilHpp(), null);
  assert.equal(peta[2001].hpp, 30000);
  assert.match(peta[2001].sumber, /1 variasi tanpa hpp/);
  assert.equal(peta[2002], undefined); // target bukan HPP
  assert.equal(I.petunjukHpp(peta), null);
  assert.ok(I.petaBep(profilHpp({ program: { mall: true } }), null)[2001].efektif > peta[2001].efektif);
  assert.equal(I.petaBep(profilHpp(), { 2001: { hpp: 10000 } })[2001].hpp, 10000); // --hpp tanpa model_id = semua variasi
  const kosong = I.petaBep({ produk: [{ item_id: 2002, harga: 40000, admin: 10 }] }, null);
  assert.match(I.petunjukHpp(kosong, '1000001'), /shopee-data\/1000001\/profil\.json[\s\S]*"hpp"/);
});

test('CLI iklan.js bep --profil: jalan dengan hpp, pesan jelas tanpa hpp; --help memuat format --hpp', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'iklan-hpp-'));
  const run = (...argv) => spawnSync(process.execPath, [path.join(__dirname, '..', 'iklan.js'), ...argv], { encoding: 'utf8', cwd: dir });
  const ada = path.join(dir, 'ada.json'), kosong = path.join(dir, 'kosong.json');
  fs.writeFileSync(ada, JSON.stringify(profilHpp()));
  fs.writeFileSync(kosong, JSON.stringify({ produk: [{ item_id: 2002, harga: 40000, admin: 10 }] }));
  const ok = run('bep', '--profil', ada, '--json');
  assert.equal(JSON.parse(ok.stdout)[2001].hpp, 30000);
  const no = run('bep', '--profil', kosong);
  assert.equal(no.status, 1);
  assert.match(no.stderr + no.stdout, /HPP belum diisi/);
  assert.match(run('--help').stdout, /\{"<item_id>": \{"hpp": 13000\}\}/);
  assert.ok(!fs.existsSync(path.join(dir, 'shopee-data'))); // --profil tidak membuat folder data
  fs.rmSync(dir, { recursive: true, force: true });
});

test('tipeToko/buatProfil: isian user Mall tidak diturunkan API; kode ps tak dikenal -> profil lama', () => {
  for (const off of [undefined, false]) for (const ps of [0, 2, undefined]) {
    const x = { ...S, toko: { ...S.toko, official_shop: off }, kesehatan: { ...S.kesehatan, status_star_ps: ps } };
    for (const lama of [{ tipe_toko: 'Mall' }, { program: { mall: true } }]) {
      const p = A.buatProfil(x, lama);
      assert.equal(p.tipe_toko, 'Mall'); assert.equal(p.program.mall, true);
    }
    assert.match(A.catatanMall(x, { tipe_toko: 'Mall' }), /\[cek\] API official_shop=(false|kosong), tipe Mall dari isian user/);
  }
  assert.equal(A.catatanMall(mallS, { tipe_toko: 'Mall' }), '');
  assert.equal(A.buatProfil({ ...S, kesehatan: { _error: 'x' } }, {}).program.mall, false); // tipe null -> mall false (konsisten)
  const ps3 = { ...S, kesehatan: { ...S.kesehatan, status_star_ps: 3 } };
  assert.equal(A.tipeToko(ps3, { tipe_toko: 'Star+' }), 'Star+');
  assert.equal(A.tipeToko(ps3), null);
  assert.equal(A.buatProfil(mallS, { mall_sejak: '2026-11-01' }).mall_sejak, '2026-11-01');
});

const smB = (key, status, target, num, factor = 1, type = 1) => ({ metric_key: key, status, target_value: target, metric_numerical_value: num, metric_factor: factor, metric_data_type: type, metric_name: key });

test('next-actions Mall: chat 50% tetap MERAH walau kolektor kesehatan ada; alasan starGuard (metrik B gagal) dibuang', () => {
  const S50 = { ...mallS, kesehatan: { ...mallS.kesehatan, chat_dibalas: { nilai: 50, target: 70, lulus: false }, rating: 4.2, rating_target: 4.5 } };
  const profil = { ...A.buatProfil(S50), mall_sejak: '2026-11-15' };
  const star = { ps_status_type: 2, metrics: [smB('unique_buyers', 1, '≥ 10', 5), smB('net_orders', 1, '≥ 10', 3), smB('crr', 1, '≥ 55.00%', 50000, 100000, 3)] };
  const D = { shop: '1000001', profil, area: { snapshots: { S: S50, tanggal: '2026-12-01' }, kesehatan: { S: { star }, tanggal: '2026-12-01' } } };
  const o = NA.aturan(D, { sekarang });
  const merah = o.aksi.filter(x => x.tingkat === 'KESEHATAN' && x.level === 'MERAH').map(x => x.judul).join('\n');
  assert.match(merah, /Chat dibalas 50% < 60% \(pemantauan Mall/);
  assert.match(merah, /Rating 4\.20 < 4\.4 \(pemantauan Mall/);
  assert.ok(!o.aksi.some(x => /Pembeli berbeda|Transaksi berhasil|banding Star|Star/.test(x.judul)), o.aksi.map(x => x.judul).join('\n'));
  // Toko non-Mall dengan data sama tetap mendapat alasan starGuard
  const non = NA.aturan({ ...D, profil: { ...profil, tipe_toko: 'Star', program: { mall: false } }, area: { ...D.area, snapshots: { S: { ...S50, toko: { ...S50.toko, official_shop: false } }, tanggal: '2026-12-01' } } }, { sekarang });
  assert.ok(non.aksi.some(x => /Pembeli berbeda|Transaksi berhasil/.test(x.judul)));
});

test('bepItem/petaBep: hpp teks Rp diparse, tidak valid -> error & BLOKIR, hpp 0 -> peringatan', () => {
  const it = hpp => ({ item_id: 2001, harga: 50000, admin: 10, qty: 1, hpp });
  assert.equal(I.bepItem(it('13.000')).hpp, 13000);
  assert.equal(I.bepItem(it('Rp13.000')).hpp, 13000);
  assert.equal(I.bepItem(it(13000)).hpp, 13000);
  for (const v of ['abc', -1, '-5.000']) assert.match(I.bepItem(it(v)).error, /hpp tidak valid/);
  assert.match(I.bepItem(it(0)).sumber, /hpp 0 = modal nol\? \[cek\]/);
  // satu variasi salah ketik -> produk error (tidak ditutupi variasi valid), preflight BLOKIR
  const peta = I.petaBep({ produk: [{ ...it(20000), model_id: 1 }, { ...it('abc'), model_id: 2 }] }, null);
  assert.match(peta[2001].error, /hpp tidak valid/);
  assert.equal(I.bepKampanye({ item_id: 2001 }, peta), null);
  assert.equal(I.bepKampanye({}, peta), null);
  assert.match(I.petunjukHpp(peta, '1000001'), /tidak valid[\s\S]*2001: hpp tidak valid/);
  assert.equal(I.petaBep({ produk: [] }, { toko: 'abc' })._toko, undefined);
});

test('harga.js --profil --roas: --hpp eksplisit menang atas hpp profil; hpp profil "13.000" diparse', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'harga-hpp-')), prof = path.join(dir, 'p.json');
  fs.writeFileSync(prof, JSON.stringify({ program: {}, produk: [{ item_id: 1, nama: 'Produk A', harga: 50000, admin: 10, qty: 1, target: 30000, hpp: '13.000' }] }));
  const run = (...argv) => spawnSync(process.execPath, [path.join(__dirname, '..', 'harga.js'), '--profil', prof, '--roas', '--json', ...argv], { encoding: 'utf8', cwd: dir });
  const hppDari = r => { const j = JSON.parse(r.stdout); return (Array.isArray(j) ? j : j.hasil || j.produk || [j])[0].roas.hpp; };
  assert.equal(hppDari(run()), 13000);
  assert.equal(hppDari(run('--hpp', '20000')), 20000);
  fs.rmSync(dir, { recursive: true, force: true });
});
