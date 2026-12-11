// node --test "scripts/tests/*.test.js" — gelombang 4: promo-cek flash-sale/voucher profil/koin/bep-saja, guard margin-dulu,
// ringkasan & exit guard, --sekarang, Nominasi Pintar offline, helper snapshot lib-kolektor, pesan price-ledger dampak.
// Data sintetis saja (ID 1001.. / toko-sintetis 2000003 disalin ke folder sementara).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('node:child_process');
const p = require('../promo-cek');
const K = require('../kampanye');
const k = require('../lib-kolektor');
const f = require('../fees');

const komp = f.komponen({ admin: 10 }); // bersih = harga setelah diskon × 0,9 − 1.250 (qty 1)
const NOW = Date.parse('2026-12-11T12:00:00+07:00') / 1000;
const stabil = h => [{ t: '2026-10-01', h }]; // ledger 30+ hari, semua patokan = h
const SINTETIS = path.resolve(__dirname, '../../../../../research/eval/toko-sintetis');
const SCRIPTS = path.join(__dirname, '..');

function salinToko(t, shop = '2000003') {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'w4-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  fs.cpSync(path.join(SINTETIS, shop), path.join(base, shop), { recursive: true });
  return base;
}
const jalan = (skrip, base, argv) => spawnSync(process.execPath, [path.join(SCRIPTS, skrip), ...argv], { encoding: 'utf8', cwd: base, env: { ...process.env, SHOPEE_DATA_DIR: base } });

// ---------------- promo-cek flash-sale ----------------
test('flash-sale toko: bersih, ruang diskon, impas HPP, syarat < low7 dari ledger', () => {
  const o = { jenis: 'toko', harga: 20000, komp, target: 12000, hpp: 11000, riwayat: stabil(19000), tanggal: '2026-12-11' };
  const ok = p.cekFlashSale({ ...o, hargaFs: 17000 });
  assert.equal(ok.bersih_pcs, f.hitung({ harga: 20000, diskon: 3000, komp }).bersih); // 14.050
  assert.equal(ok.harga_fs_maks, 18999);
  assert.equal(ok.harga_fs_min_target, 20000 - f.ruangDiskon({ harga: 20000, komp, target: 12000 }).rp);
  assert.ok(ok.harga_impas_hpp < ok.harga_fs_min_target);
  assert.equal(ok.verdict, 'LANJUT');
  assert.equal(p.cekFlashSale({ ...o, hargaFs: 19500 }).verdict, 'TOLAK'); // > low7 − 1
  const rugi = p.cekFlashSale({ ...o, hargaFs: 12000 }); // bersih 9.550 < HPP
  assert.equal(rugi.verdict, 'TOLAK');
  assert.match(rugi.alasan.map(x => x.teks).join('\n'), /Rugi terhadap modal/);
  assert.equal(p.cekFlashSale({ ...o, diskonPct: 10 }).harga_fs, 18000);
  assert.throws(() => p.cekFlashSale({ ...o, hargaFs: 21000 }), /harga-fs/);
  assert.throws(() => p.cekFlashSale({ ...o, jenis: 'x', hargaFs: 17000 }), /jenis/);
});

test('flash-sale shopee: 5% di bawah low14 (--selisih-pct), ledger kurang = TAHAN [cek], --terendah manual, voucher terburuk [cek]', () => {
  const o = { jenis: 'shopee', harga: 20000, komp, target: 12000, hargaFs: 17000, tanggal: '2026-12-11' };
  assert.equal(p.cekFlashSale({ ...o, riwayat: stabil(18000) }).harga_fs_maks, 17100);
  assert.equal(p.cekFlashSale({ ...o, riwayat: stabil(18000), selisihPct: 2 }).harga_fs_maks, 17640);
  const baru = p.cekFlashSale({ ...o, riwayat: [{ t: '2026-12-05', h: 18000 }] });
  assert.equal(baru.verdict, 'TAHAN');
  assert.match(baru.alasan.find(x => x.verdict === 'TAHAN' && /Syarat FS/.test(x.teks)).teks, /^\[cek\] Syarat FS Shopee .*ledger baru 7\/14 hari/);
  assert.ok(baru.alasan.some(x => x.verdict === 'TAHAN' && /^HPP kosong: titik impas modal tidak dihitung/.test(x.teks)));
  assert.equal(p.cekFlashSale({ ...o, terendah: 18000 }).harga_fs_maks, 17100);
  // voucher toko aktif Rp5.000 min. belanja 30.000 -> 2 pcs, kasus terburuk berlabel [cek]
  const v = p.cekFlashSale({ ...o, riwayat: stabil(18000), target: 13500, vouchers: [{ nama: 'V1', nominal: 5000, minBelanja: 30000 }] });
  assert.equal(v.voucher[0].qty_terburuk, 2);
  assert.equal(v.bersih_terburuk_voucher, f.tumpuk({ harga: 20000, qty: 2, komp, diskon: 3000, voucher: 5000, minBelanja: 30000 }).bersih);
  const tv = v.alasan.find(x => /voucher toko "V1"/.test(x.teks));
  assert.equal(tv.verdict, 'TAHAN'); assert.match(tv.teks, /^\[cek\] Kasus terburuk/);
});

// ---------------- promo-cek voucher ----------------
test('voucher --hadiah koin: biaya koin dari jumlah bayar akhir, harga tidak dipotong', () => {
  const r = p.cekVoucher({ harga: 20000, komp, target: 15000, persen: 10, maks: 5000, minBelanja: 50000, kuota: 100, hadiah: 'koin' });
  const t = f.tumpuk({ harga: 20000, qty: 3, komp, koinPct: 10, koinMaks: 5000 });
  assert.deepEqual([r.hadiah, r.qty_terburuk, r.potongan, r.bersih_pcs, r.biaya_koin_pcs], ['koin', 3, 0, t.bersih, Math.round(5000 / 3)]);
  const n = p.cekVoucher({ harga: 20000, komp, target: 15000, nominal: 3000, minBelanja: 40000, kuota: 100, hadiah: 'koin' });
  assert.equal(n.bersih_pcs, f.tumpuk({ harga: 20000, qty: 2, komp, koinPct: 100, koinMaks: 3000 }).bersih);
  assert.match(n.alasan[0].teks, /tidak bertumpuk/);
  assert.throws(() => p.cekVoucher({ harga: 20000, komp, nominal: 1000, kuota: 1, hadiah: 'x' }), /hadiah/);
});

test('voucher profil: kasus terburuk per SKU, SKU gagal disebut, voucher aktif = pengganti (TAHAN), rasio AOV', () => {
  const skus = [
    { key: '1001:2001', nama: 'Produk A', harga: 30000, qty: 1, target: 20000, komp },
    { key: '1002:2002', nama: 'Produk B', harga: 9000, qty: 1, target: 6000, komp },
    { key: '1003:2003', nama: 'Produk C', harga: 0, qty: 1, target: 1, komp: null, error: 'kategori tidak dikenal' },
  ];
  const o = { tipe: 'toko', nominal: 5000, minBelanja: 50000, kuota: 100, abs: 40000 };
  const r = p.cekVoucherProfil(o, skus);
  assert.deepEqual(r.sku.map(x => [x.model, x.qty_terburuk ?? null, x.verdict]), [['1001:2001', 2, 'LANJUT'], ['1002:2002', 6, 'LANJUT'], ['1003:2003', null, 'TAHAN']]);
  assert.deepEqual(r.sku_gagal, ['1003:2003']);
  assert.equal(r.rasio_min_aov_pct, 125);
  const ketat = p.cekVoucherProfil({ ...o, nominal: 9000, minBelanja: 30000 }, skus.slice(0, 2));
  assert.equal(ketat.verdict, 'TOLAK');
  assert.match(ketat.alasan.find(x => /SKU gagal/.test(x.teks)).teks, /Produk A \[1001:2001\] TOLAK/);
  const ganti = p.cekVoucherProfil(o, skus.slice(0, 2), { voucherAktif: [{ nama: 'Voucher Lama' }] });
  assert.equal(ganti.verdict, 'TAHAN');
  assert.match(ganti.alasan.map(x => x.teks).join('\n'), /Voucher Lama.*MENGGANTIKAN/);
});

test('free-trial --bep-saja: hanya margin_pct & uplift_bep_pct', () => {
  const r = p.cekFreeTrial({ margin: 12, bepSaja: true });
  assert.deepEqual(Object.keys(r).filter(x => !['subperintah', 'program', 'dasar', 'verdict', 'alasan'].includes(x)), ['margin_pct', 'uplift_bep_pct']);
  assert.deepEqual([r.uplift_bep_pct, r.verdict], [60, 'TAHAN']);
  assert.equal(p.cekFreeTrial({ margin: 4, bepSaja: true }).verdict, 'TOLAK');
  assert.equal(p.cekFreeTrial({ margin: 20, bepSaja: true, program: 'xtra-plus' }).uplift_bep_pct, Math.round(2 / 13.5 * 1000) / 10);
  assert.throws(() => p.cekFreeTrial({ bepSaja: true }), /bep-saja/);
});

// ---------------- kampanye guard ----------------
const mentah = (o = {}) => ({
  session_id: o.id || '5001', session_name: 'Kampanye A / Produk Nominasi', campaign_id: '3001', big_campaign_id: '2001', session_type: 2,
  nomination_start_time: NOW - 864000, nomination_end_time: NOW + 48 * 3600, session_start_time: NOW + 3 * 86400, session_end_time: NOW + 4 * 86400,
  status: 1, actions: 2, is_eligible: true, statistics: {}, mechanic_label: { id: 1, name: 'Produk Nominasi' },
  description: o.desc ?? 'Harga promosi lebih rendah dari harga terendah 30 hari terakhir.',
});

test('guard: margin dulu — ledger <30 hari + bersih di harga−1 < target = TOLAK [cek]; margin lolos = TANYA', () => {
  const s = K.normSesi(mentah());
  const baru = [{ t: '2026-12-05', h: 12000 }];
  const g = o => K.guardSku({ sesi: s, riwayat: baru, toko: { promo_xtra: true }, tanggal: '2026-12-11', sekarang: NOW, ...o });
  const tolak = g({ sku: { key: '1001:2001', harga: 12000, stok: 50, target: 11000, qty: 1, komp } });
  assert.equal(tolak.keputusan, 'TOLAK');
  assert.equal(tolak.harga_maks, 11999); assert.equal(tolak.harga_maks_sementara, true);
  assert.match(tolak.alasan[0], /bersih 9549 < target 11000 .*ledger <30 hari.*\[cek\]/);
  const tanya = g({ sku: { key: '1001:2001', harga: 12000, stok: 50, target: 8000, qty: 1, komp } });
  assert.equal(tanya.keputusan, 'TANYA'); assert.match(tanya.alasan[0], /patokan low30 tidak bisa dihitung.*\[cek\]/);
  // harga usulan eksplisit: margin tetap dicek dulu
  assert.equal(g({ sku: { key: '1001:2001', harga: 12000, stok: 50, target: 8000, qty: 1, komp }, harga: 9000 }).keputusan, 'TOLAK');
  // ledger lengkap tidak berubah perilakunya
  assert.equal(K.guardSku({ sesi: s, sku: { key: '1001:2001', harga: 12000, stok: 50, target: 8000, qty: 1, komp }, riwayat: stabil(12000), tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'IKUT');
});

test('fsRencana: margin dulu walau ledger <7 hari', () => {
  const crit = { criteria_id: 16, min_promo_stock: 1, min_discount: 5, max_discount: 99, need_lowest_price: true };
  const r = K.fsRencana({ sku: { key: '1001:2001', harga: 12000, stok: 50, target: 11000, qty: 1, komp }, kriteria: crit, riwayat: [], tanggal: '2026-12-11' });
  assert.equal(r.keputusan, 'TOLAK'); assert.match(r.alasan[0], /ledger <7 hari.*\[cek\]/);
});

test('ringkasGuard, exitGuard, parseSekarang', () => {
  const rows = [{ model: 'a', keputusan: 'IKUT' }, { model: 'a', keputusan: 'TOLAK' }, { model: 'b', keputusan: 'TANYA' }, { model: 'b', keputusan: 'IKUT' }];
  assert.deepEqual(K.ringkasGuard(rows, { a: { nama: 'Produk A' } }).map(x => [x.model, x.nama, x.IKUT, x.TANYA, x.TOLAK]), [['a', 'Produk A', 1, 0, 1], ['b', null, 1, 1, 0]]);
  assert.equal(K.exitGuard(rows), 2);
  assert.equal(K.exitGuard([{ keputusan: 'IKUT' }]), 0);
  assert.equal(K.exitGuard([{ keputusan: 'TAHAN' }]), 2);
  const t = Date.parse('2026-12-11T10:00:00+07:00') / 1000;
  assert.deepEqual(['2026-12-11 10:00', '2026-12-11T10:00', '2026-12-11T03:00:00Z'].map(K.parseSekarang), [t, t, t]);
  assert.equal(K.parseSekarang('2026-12-11'), Date.parse('2026-12-11T00:00:00+07:00') / 1000);
  assert.throws(() => K.parseSekarang('besok'), /--sekarang/);
});

// ---------------- Nominasi Pintar & helper snapshot ----------------
const rekaman = [
  { url: '/api/mkt/cmt/commonscene/get_auto_nomination_toggle', json: { data: { toggle: 1 } } },
  { url: '/api/mkt/cmt/commonscene/get_auto_nomination_list', json: { data: { sign_contract_type: 1, page_info: { total_count: 1 }, list: [
    { item_id: 1001, item_name: 'Produk A', models: [{ model_id: 2001, current_price: '1200000000', p0_floor_price: '900000000', p0_hard_check_price: '1100000000' }] }] } } },
];

test('nominasiBaris + ringkasNominasiPintar: toggle, sign_contract_type, baris p0_* dalam Rp', () => {
  const B = K.nominasiBaris(rekaman);
  assert.equal(B.meta.sign_contract_type, 1);
  const R = k.ringkasNominasiPintar(B, { tanggal: '2026-12-11' });
  assert.deepEqual([R.toggle, R.sign_contract_type, R.total], [1, 1, 1]);
  assert.deepEqual(R.baris[0], { key: '1001:2001', item_id: 1001, model_id: 2001, nama: 'Produk A', harga_kini: 12000, p0_floor_price: 9000, p0_hard_check_price: 11000, aktif: null });
});

test('promoAktif: hanya yang berjalan, item_ids/model_ids (null = semua/tidak diketahui), uang voucher apa adanya', () => {
  const A = k.promoAktif({
    voucher: [{ voucher_id: 1, name: 'V Produk', start_time: 100, end_time: 300, value: '5000', discount: 0, min_price: '60000', rule: { usecase: 2, item_id_list: [1001] } },
      { voucher_id: 2, name: 'V Lama', start_time: 10, end_time: 50, value: '1000' }],
    paket: [{ bundle_deal_id: 7, start_time: 100, end_time: 300, extinfo: { name: 'Paket A' }, items: [{ item_id: 1002, model_id: 2002 }] }],
  }, 200);
  assert.deepEqual(A.map(x => [x.jenis, x.nama, x.item_ids, x.model_ids]), [['voucher', 'V Produk', ['1001'], null], ['paket', 'Paket A', ['1002'], ['2002']]]);
  assert.deepEqual([A[0].nilai, A[0].min_belanja, A[0].tipe_usecase], [5000, 60000, 2]);
});

// ---------------- CLI (offline, data sintetis disalin) ----------------
test('CLI promo-cek flash-sale --shop (offline): exit 2 bila bukan LANJUT; voucher profil menyebut SKU gagal', t => {
  const base = salinToko(t);
  const r = jalan('promo-cek.js', base, ['flash-sale', '--jenis', 'toko', '--shop', '2000003', '--item', '3300000000', '--diskon-pct', '10', '--json']);
  assert.equal(r.status, 2, r.stderr);
  const o = JSON.parse(r.stdout);
  assert.deepEqual([o.subperintah, o.patokan, o.hpp], ['flash-sale', 'low7', 33500]);
  assert.ok(o.voucher.length >= 1); // voucher aktif dari snapshot
  const v = jalan('promo-cek.js', base, ['voucher', '--shop', '2000003', '--tipe', 'toko', '--nominal', '5000', '--min-belanja', '60000', '--kuota', '100', '--json']);
  const vo = JSON.parse(v.stdout);
  assert.equal(vo.mode, 'profil'); assert.ok(vo.sku_gagal.length > 0); assert.equal(v.status, vo.verdict === 'TOLAK' ? 2 : 0);
  assert.ok(!fs.existsSync(path.join(base, '2000003', 'promo-cek-voucher'))); // tidak ada mode browser
});

test('CLI kampanye guard: ringkasan per item, exit 2 bila ada TOLAK/TANYA, --sekarang; nominasi-pintar --file offline', t => {
  const base = salinToko(t);
  const r = jalan('kampanye.js', base, ['guard', '--shop', '2000003', '--sekarang', '2026-12-11T10:00']);
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stdout, /## Ringkasan per item\n\| Model \| Nama \| IKUT \| TANYA \| TOLAK \|/);
  const h = jalan('kampanye.js', base, ['--help']);
  assert.match(h.stdout, /Exit 2 bila ada TOLAK\/TAHAN\/TANYA/);
  const file = path.join(base, 'rekaman.json');
  fs.writeFileSync(file, JSON.stringify([{ url: rekaman[0].url, json: rekaman[0].json }, { url: rekaman[1].url, json: { data: { sign_contract_type: 2, list: [
    { item_id: 3300000000, models: [{ model_id: 330000000000, current_price: String(38499e5), p0_floor_price: String(20000e5), p0_hard_check_price: String(25000e5) }] }] } } }]));
  const n = jalan('kampanye.js', base, ['nominasi-pintar', '--shop', '2000003', '--file', file, '--json']);
  assert.equal(n.status, 2, n.stderr); // bersih di hard-check 25.000 < target 29.800 -> RUGI
  const no = JSON.parse(n.stdout);
  assert.deepEqual([no.meta.toggle, no.meta.sign_contract_type, no.rows[0].status, no.rows[0].p0_hard_check_price], [1, 2, 'RUGI', 25000]);
  const tg = jalan('kampanye.js', base, ['tenggat', '--shop', '2000003', '--sekarang', '2026-12-11 10:00', '--json']);
  assert.equal(JSON.parse(tg.stdout).sekarang, Date.parse('2026-12-11T10:00:00+07:00') / 1000);
});

test('CLI price-ledger dampak tanpa --model: pesan bantuan, bukan "Model undefined"', t => {
  const base = salinToko(t);
  const r = jalan('price-ledger.js', base, ['dampak', '--shop', '2000003', '--harga', '1000']);
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stderr, /undefined/);
  assert.match(r.stderr, /dampak butuh --model.*\n.*Pakai: node price-ledger\.js dampak/);
  assert.match(r.stderr, /3300000000:330000000000/);
});

// ---------------- review gelombang 4 (G4) ----------------
test('voucher profil: tanpa AOV = TAHAN isi --abs; target profil kosong + --target = konsisten (target_sumber)', () => {
  const skus = [{ key: '1001:2001', nama: 'Produk A', harga: 30000, qty: 1, target: null, komp }];
  const r = p.cekVoucherProfil({ tipe: 'toko', nominal: 5000, minBelanja: 50000, kuota: 100, target: 5000 }, skus);
  assert.equal(r.rasio_min_aov_pct, undefined);
  assert.ok(r.alasan.some(x => x.verdict === 'TAHAN' && /isi --abs/.test(x.teks)));
  assert.deepEqual([r.sku[0].target, r.sku[0].target_sumber, r.sku[0].verdict], [5000, '--target', 'LANJUT']);
  assert.doesNotMatch(r.sku[0].catatan, /target kosong/);
  const kosong = p.cekVoucherProfil({ tipe: 'toko', nominal: 5000, minBelanja: 50000, kuota: 100, abs: 40000 }, skus);
  assert.equal(kosong.sku[0].catatan, 'target kosong');
});

test('CLI voucher --shop: AOV dari snapshot (rasio), --harga = mode satu SKU, voucher berakhir (--pada) tidak dihitung', t => {
  const base = salinToko(t);
  const arg = ['voucher', '--shop', '2000003', '--tipe', 'toko', '--nominal', '5000', '--min-belanja', '60000', '--kuota', '100', '--json'];
  const v = JSON.parse(jalan('promo-cek.js', base, arg).stdout);
  assert.deepEqual([v.mode, v.rasio_min_aov_pct, v.aov], ['profil', 76, 78816]);
  assert.match(v.alasan.map(x => x.teks).join('\n'), /76% AOV .*biaya bocor/);
  assert.ok(v.alasan.some(x => /voucher penjual aktif/.test(x.teks)));
  const lewat = JSON.parse(jalan('promo-cek.js', base, [...arg, '--pada', '2026-12-20']).stdout);
  assert.ok(!lewat.alasan.some(x => /voucher penjual aktif/.test(x.teks))); // selesai 15-12 (promo.berakhir) < --pada
  const satu = JSON.parse(jalan('promo-cek.js', base, ['voucher', '--shop', '2000003', '--harga', '20000', '--admin', '10', '--target', '15000', '--nominal', '5000', '--min-belanja', '60000', '--kuota', '100', '--json']).stdout);
  assert.deepEqual([satu.mode, satu.qty_terburuk, satu.sku], ['satu-sku', 3, undefined]);
  const adm = JSON.parse(jalan('promo-cek.js', base, [...arg, '--admin', '10']).stdout);
  assert.ok(adm.alasan.some(x => /MENIMPA komponen biaya profil untuk semua 12 SKU/.test(x.teks)));
});

test('CLI kampanye nominasi-pintar offline tanpa snapshot: tidak membuat folder kosong', t => {
  const base = salinToko(t);
  const r = jalan('kampanye.js', base, ['nominasi-pintar', '--shop', '2000003']);
  assert.equal(r.status, 1);
  assert.ok(!fs.existsSync(path.join(base, '2000003', 'nominasi-pintar')));
  jalan('kampanye.js', base, ['guard', '--shop', '2000003', '--sekarang', '2026-12-11T10:00']);
  assert.ok(!fs.existsSync(path.join(base, '2000003', 'nominasi-pintar')));
});

test('voucher profil --item: voucher aktif dicocokkan per item_id persis (bukan prefix)', t => {
  const base = salinToko(t);
  const snapDir = path.join(base, '2000003', 'snapshots'), sf = path.join(snapDir, fs.readdirSync(snapDir).sort().at(-1)), S = JSON.parse(fs.readFileSync(sf, 'utf8'));
  const pr = (S.data || S).promo;
  pr.aktif = [{ jenis: 'voucher', nama: 'V Prefix', nilai: 1000, min_belanja: 10000, item_ids: ['330000000'], selesai: 4102444800 }];
  fs.writeFileSync(sf, JSON.stringify(S));
  const v = JSON.parse(jalan('promo-cek.js', base, ['voucher', '--shop', '2000003', '--tipe', 'produk', '--item', '3300000000', '--nominal', '1000', '--min-belanja', '10000', '--kuota', '10', '--json']).stdout);
  assert.ok(!v.alasan.some(x => /V Prefix/.test(x.teks)));
});
