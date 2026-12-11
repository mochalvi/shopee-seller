// Uji ujung ke ujung (offline) tiga tipe toko sintetis: Mall fashion, toko baru 0 pesanan, Non-Star 2 gudang + hpp.
// Memastikan tidak ada temuan/saran yang salah untuk tipe toko itu (lib-analisa -> next-actions, iklan BEP, kesehatan, operasional).
const test = require('node:test');
const assert = require('node:assert');
const A = require('../lib-analisa');
const NA = require('../next-actions');
const I = require('../iklan');
const K = require('../kesehatan');
const O = require('../operasional');
const T = require('./fixtures/toko-tipe');
const { NOW, TGL } = T;

const jalankan = ({ S, lama, gudang, tenggat }, profil) => {
  const prof = profil || A.buatProfil(S, lama);
  const area = { snapshots: { S, tanggal: TGL } };
  if (gudang) area.gudang = { S: gudang, tanggal: TGL };
  if (tenggat) area['tenggat-kirim'] = { S: tenggat, tanggal: TGL };
  return { prof, n: A.nilai(S, prof, { sekarang: NOW }), o: NA.aturan({ shop: String(S.toko.shop_id), profil: prof, area }, { sekarang: NOW }) };
};

test('Mall fashion: rubrik Mall, tanpa saran/proyeksi Star, biaya Mall', () => {
  const { prof, n, o } = jalankan(T.mall());
  assert.equal(prof.tipe_toko, 'Mall');
  assert.equal(prof.program.mall, true);
  assert.ok(n.temuan.some(t => t.lvl === 'MERAH' && /pemantauan Mall/.test(t.teks)), 'chat < 60% = MERAH Mall (mall_sejak < 60 hari)');
  assert.ok(!n.temuan.some(t => /Star/.test(t.teks)));
  assert.ok(!/Proyeksi syarat Star/.test(n.laporan_md));
  assert.ok(!o.aksi.some(x => /Star|Volume 30 hari/.test(x.judul)));
  assert.match(n.laporan_md, /Tahap toko: normal/);
  assert.ok(n.cekHarga.every(r => !r.error && r.pct > 0));
});

test('Toko baru 0 pesanan: tahap nol, alarm volume jadi INFO, rating 0 bukan MERAH, aksi toko-baru', () => {
  const { n, o } = jalankan(T.baru());
  assert.equal(n.tahap.tahap, 'nol');
  assert.equal(n.tahap.tekan_alarm, true);
  assert.ok(!n.temuan.some(t => /Rating/.test(t.teks)), 'rating 0 = belum ada penilaian');
  assert.ok(n.temuan.filter(t => /Volume 30 hari|tanpa pesanan/.test(t.teks)).every(t => t.lvl === 'INFO'));
  assert.ok(!o.aksi.some(x => /Volume 30 hari|tanpa pesanan|Rating/.test(x.judul)));
  assert.ok(!o.aksi.some(x => x.level === 'MERAH'));
  assert.ok(o.aksi.some(x => /Toko tahap nol: .*toko-baru\.md §3/.test(x.judul)));
  assert.equal(K.nilaiRating({ bintang: 0, dasbor: { metric: {} } }).level, 'HIJAU');
});

test('Toko lama sepi tetap KUNING (alarm tidak ditekan)', () => {
  const t = T.baru();
  t.S.toko.is_new_shop = false;
  t.S.produk.forEach(p => { p.create_time -= 800 * 86400; });
  const { n } = jalankan(t);
  assert.equal(n.tahap.tahap, 'sepi');
  assert.ok(n.temuan.some(t => t.lvl === 'KUNING' && /Volume 30 hari/.test(t.teks)));
});

test('Non-Star 2 gudang + hpp: tenggat per gudang, <6 jam jadi aksi, BEP dari baris {item_id, hpp}', () => {
  const t = T.duaGudang();
  const prof = A.buatProfil(t.S, t.lama);
  prof.produk.forEach(r => { r.target = r.item_id === 301 ? 28000 : 70000; });
  prof.produk.push({ item_id: 301, hpp: '25.000' }, { item_id: 302, hpp: 60000 }); // isian user setelah analisa-toko
  const { n, o } = jalankan(t, prof);
  assert.equal(prof.tipe_toko, 'Non-Star');
  assert.equal(n.tahap.tahap, 'normal');
  assert.ok(!n.temuan.some(x => x.lvl === 'MERAH'));
  assert.ok(o.ringkas.some(s => /per gudang: WH-A KUNING/.test(s)));
  assert.ok(o.aksi.some(x => /< 6 jam.*gudang WH-A: 1/.test(x.judul)));
  assert.ok(!o.aksi.some(x => /belum punya target/.test(x.judul)), 'baris {item_id, hpp} bukan SKU tanpa target');
  const peta = I.petaBep(prof, null);
  assert.equal(peta['301'].hpp, 25000);
  assert.equal(peta['301'].keputusan, 'LAYAK');
  assert.equal(I.petunjukHpp(peta), null);
  // Tanpa flag multiGudang alarm tidak dipecah (toko 1 gudang).
  assert.equal(O.nilaiTenggat(t.tenggat.data.pesanan, { sekarang: NOW }).per_gudang, null);
});

test('buatProfil: baris {item_id, target, hpp} tanpa model_id diwariskan ke variasi', () => {
  const { S } = T.duaGudang();
  const p = A.buatProfil(S, { produk: [{ item_id: 301, target: 28000, hpp: 25000, qty: 2 }, { item_id: 301, model_id: 3010, target: 30000 }] });
  const r = p.produk.find(x => x.item_id === 301);
  assert.deepEqual([r.target, r.hpp, r.qty], [30000, 25000, 2]); // isian per variasi menang, sisanya dari baris produk
});

test('agenda laporan: toko Mall tanpa "Evaluasi Star", Non-Star tetap ada', () => {
  const LP = require('../laporan'), now = Date.parse('2026-12-11T10:00:00+07:00');
  const D = profil => ({ shop: '1000011', profil, area: { kesehatan: { S: { data: { poin: { total_point: 0 }, star: { next_suggest_time: now / 1000 + 86400 } } } } } });
  const ada = p => LP.agenda(D(p), { sekarang: now, hari: 3 }).some(x => /Evaluasi Star/.test(x.teks));
  assert.equal(ada({ tipe_toko: 'Non-Star', program: {} }), true);
  assert.equal(ada({ tipe_toko: 'Mall', program: { mall: true } }), false);
});

test('next-actions: snapshot gudang dengan SKU kosong di sebagian gudang jadi aksi STOK', () => {
  const t = T.duaGudang();
  t.gudang = JSON.parse(JSON.stringify(t.gudang));
  t.gudang.data.produk = [{ produk_id: 301, model_id: null, nama: 'Produk Gudang', stok_penjual: 5, stok_shopee: 0, shopee_habis: false, transit: 0, parsial: false,
    per_lokasi: [{ gudang: 'WH-A', stok: 5 }, { gudang: 'WH-B', stok: 0 }] }];
  const { o } = jalankan(t);
  assert.ok(o.aksi.some(x => x.tingkat === 'STOK' && /kosong di sebagian gudang/.test(x.judul)));
  assert.ok(o.ringkas.some(s => /Gudang: Multi-Gudang aktif.*WH-B: 1 kosong/.test(s)));
});
