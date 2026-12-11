// Uji promo-cek.js (offline, data sintetis). node --test scripts/tests/promo-cek.test.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const f = require('../fees');
const p = require('../promo-cek');

const komp = f.komponen({ admin: 10 }); // pembagi 0,9; proses Rp1.250/pesanan
const ada = (r, v, re) => assert.ok(r.alasan.some(x => x.verdict === v && re.test(x.teks)), `${v} ${re} tidak ada: ${JSON.stringify(r.alasan)}`);

test('terburuk', () => {
  assert.equal(p.terburuk([]), 'LANJUT');
  assert.equal(p.terburuk(['LANJUT', 'TAHAN']), 'TAHAN');
  assert.equal(p.terburuk(['TAHAN', 'TOLAK', 'LANJUT']), 'TOLAK');
});

test('voucher nominal: kasus terburuk = pesanan terkecil yang lolos min. belanja', () => {
  const r = p.cekVoucher({ harga: 20000, komp, target: 16000, nominal: 3000, minBelanja: 30000, kuota: 100 });
  assert.equal(r.qty_terburuk, 2);
  assert.equal(r.bersih_pcs, 16025); // (40.000 − 3.000) × 0,9 − 1.250 = 32.050 / 2
  assert.equal(r.bersih_tanpa_voucher, 17375);
  assert.equal(r.biaya_maks, 300000);
  assert.equal(r.verdict, 'LANJUT');
  assert.equal(p.cekVoucher({ harga: 20000, komp, target: 16500, nominal: 3000, minBelanja: 30000, kuota: 100 }).verdict, 'TAHAN'); // 2,9% di bawah
  assert.equal(p.cekVoucher({ harga: 20000, komp, target: 18000, nominal: 3000, minBelanja: 30000, kuota: 100 }).verdict, 'TOLAK');
});

test('voucher persen: wajib maks. diskon, biaya tak terbatas', () => {
  const r = p.cekVoucher({ harga: 20000, komp, target: 10000, persen: 10, minBelanja: 50000, kuota: 10 });
  assert.equal(r.verdict, 'TOLAK'); ada(r, 'TOLAK', /Maks\. Diskon/); assert.equal(r.biaya_maks, null);
  const ok = p.cekVoucher({ harga: 20000, komp, target: 10000, persen: 10, maks: 4000, minBelanja: 50000, kuota: 10 });
  assert.equal(ok.potongan, 4000); assert.equal(ok.biaya_maks, 40000); assert.equal(ok.qty_terburuk, 3);
  ada(ok, 'LANJUT', /Maks\. Diskon sudah membatasi/); // 10% × 50.000 = 5.000 > maks 4.000
});

test('voucher: aturan batas & kuota', () => {
  const base = { harga: 20000, komp, target: 10000, nominal: 3000, minBelanja: 30000, kuota: 10 };
  ada(p.cekVoucher({ ...base, minBelanja: 3000 }), 'TOLAK', /min\. belanja/);
  ada(p.cekVoucher({ ...base, kuota: undefined }), 'TAHAN', /Kuota/);
  ada(p.cekVoucher({ ...base, anggaran: 20000 }), 'TOLAK', /anggaran/);
  ada(p.cekVoucher({ ...base, perPembeli: 6 }), 'TOLAK', /per pembeli/);
  assert.equal(p.cekVoucher({ ...base, tipe: 'baru', perPembeli: 3 }).per_pembeli, 1);
  ada(p.cekVoucher({ ...base, abs: 40000 }), 'TAHAN', /AOV/);
  ada(p.cekVoucher({ ...base, abs: 100000 }), 'LANJUT', /peringatan sistem/); // 30% AOV < 50%
  ada(p.cekVoucher({ ...base, takBisaBatal: true }), 'TAHAN', /persetujuan eksplisit/);
  ada(p.cekVoucher({ ...base, target: undefined }), 'TAHAN', /Target/);
  const cf = p.cekVoucher({ ...base, cofundPorsi: 50 });
  assert.equal(cf.potongan_penjual, 1500); assert.equal(cf.biaya_maks, 15000);
  assert.throws(() => p.cekVoucher({ ...base, tipe: 'xyz' }), /tipe/);
  assert.throws(() => p.cekVoucher({ ...base, persen: 5 }), /salah satu/);
});

test('paket: konversi jenis, tumpuk Promo Toko, tingkat wajib naik', () => {
  assert.equal(Math.round(p.pctPaket('nominal', 4000, 20000, 2) * 1e6) / 1e6, 10);
  assert.equal(Math.round(p.pctPaket('harga', 36000, 20000, 2) * 1e6) / 1e6, 10);
  assert.throws(() => p.pctPaket('x', 1, 1, 1));
  const r = p.cekPaket({ harga: 20000, komp, target: 14000, tingkat: [{ qty: 2, nilai: 5 }, { qty: 3, nilai: 8 }, { qty: 4, nilai: 8 }] });
  assert.deepEqual(r.tingkat.map(x => x.verdict), ['LANJUT', 'LANJUT', 'TOLAK']);
  assert.match(r.tingkat[2].catatan, /tidak naik/);
  // bersih di diskon_maks_pct >= target, +0,2% di atasnya < target
  const t = r.tingkat[0], at = pct => f.tumpuk({ harga: 20000, qty: 2, komp, paketPct: pct }).bersih;
  assert.ok(at(t.diskon_maks_pct) >= 14000 - 0.5 && at(t.diskon_maks_pct + 0.2) < 14000, JSON.stringify(t));
  const tumpuk = p.cekPaket({ harga: 20000, komp, target: 14000, diskonPct: 10, tingkat: [{ qty: 2, nilai: 5 }] });
  assert.ok(tumpuk.tingkat[0].bersih_pcs < r.tingkat[0].bersih_pcs);
  assert.equal(tumpuk.tingkat[0].harga_akhir_pcs, 17100); // 20.000 × 0,9 × 0,95
  ada(p.cekPaket({ harga: 20000, komp, target: 1, tingkat: [1, 2, 3, 4].map(q => ({ qty: q + 1, nilai: q })) }), 'TOLAK', /maks 3/);
  assert.throws(() => p.cekPaket({ harga: 20000, komp, tingkat: [{ qty: 3, nilai: 5 }, { qty: 2, nilai: 8 }] }), /naik/);
  assert.equal(p.cekPaket({ harga: 20000, komp, tingkat: [{ qty: 2, nilai: 5 }] }).verdict, 'TAHAN'); // tanpa target
  const ongkir = p.cekPaket({ harga: 20000, komp, target: 1, ongkirPaket: 10000, tingkat: [{ qty: 2, nilai: 5 }] });
  assert.equal(ongkir.tingkat[0].bersih_pcs, r.tingkat[0].bersih_pcs - 5000);
});

test('ongkir: min > potongan, potongan < margin kontribusi, Batas Modal', () => {
  const base = { harga: 20000, komp, hpp: 12000, modal: 200000 };
  const r = p.cekOngkir({ ...base, tingkat: [{ min: 40000, potongan: 5000 }, { min: 60000, potongan: 4000 }] });
  // 2 pcs: bersih 34.750 − HPP 24.000 = 10.750
  assert.equal(r.tingkat[0].margin_kontribusi, 10750); assert.equal(r.tingkat[0].verdict, 'LANJUT');
  assert.match(r.tingkat[1].catatan, /lebih besar/);
  assert.match(p.cekOngkir({ ...base, tingkat: [{ min: 40000, potongan: 11000 }] }).tingkat[0].catatan, /margin/);
  assert.match(p.cekOngkir({ ...base, tingkat: [{ min: 5000, potongan: 5000 }] }).tingkat[0].catatan, /17-01-2024/);
  ada(p.cekOngkir({ ...base, modal: undefined, tingkat: [{ min: 40000, potongan: 5000 }] }), 'TAHAN', /Batas Modal/);
  ada(p.cekOngkir({ ...base, berat: 6000, tingkat: [{ min: 40000, potongan: 5000 }] }), 'TAHAN', /5 kg/);
  ada(p.cekOngkir({ ...base, tingkat: [1, 2, 3, 4].map(i => ({ min: i * 40000, potongan: i * 1000 })) }), 'TOLAK', /maks 3/);
  assert.equal(p.cekOngkir({ ...base, abs: 50000, tingkat: [{ min: 40000, potongan: 5000 }] }).tingkat[0].verdict, 'TAHAN');
  assert.equal(p.cekOngkir({ ...base, pesananHari: 4, hari: 7, tingkat: [{ min: 40000, potongan: 5000 }] }).saran_modal, 140000);
  assert.throws(() => p.cekOngkir({ harga: 20000, komp, tingkat: [{ min: 40000, potongan: 5000 }] }), /hpp/);
});

test('free trial: laba tambahan vs biaya program setelah trial', () => {
  const r = p.cekFreeTrial({ omzetHarian: 1000000, uplift: 15, margin: 12, mulai: '2026-12-01' });
  assert.equal(r.laba_tambahan_hari, 18000); assert.equal(r.biaya_setelah_trial_hari, 51750); assert.equal(r.uplift_bep_pct, 60);
  assert.equal(r.verdict, 'TOLAK'); ada(r, 'TOLAK', /halaman khusus/);
  assert.equal(r.hari_terakhir_trial, '2026-12-14'); assert.equal(r.ingatkan, '2026-12-11');
  assert.equal(p.cekFreeTrial({ omzetHarian: 1000000, omzetTrial: 1700000, margin: 12 }).verdict, 'LANJUT'); // 84.000 ≥ 76.500
  assert.equal(p.cekFreeTrial({ omzetHarian: 1000000, uplift: 55, margin: 12 }).verdict, 'TAHAN');          // kurang tipis (≤10%)
  assert.equal(p.cekFreeTrial({ omzetHarian: 1000000, uplift: 500, margin: 4 }).verdict, 'TOLAK');          // margin ≤ 4,5%
  const plus = p.cekFreeTrial({ omzetHarian: 1000000, uplift: 100, margin: 20, program: 'xtra-plus', hariData: 5 });
  assert.equal(plus.pct_normal, 6.5); assert.equal(plus.pct_trial, 4.5); ada(plus, 'TAHAN', /Data baru/);
  assert.throws(() => p.cekFreeTrial({ omzetHarian: 1000000, margin: 10 }), /uplift/);
});

test('chat recovery: rumus x = ceil((t·N − R)/(1 − t))', () => {
  assert.equal(p.chatPerlu(7, 12, 0.7), 5);
  assert.equal(p.chatPerlu(7, 12, 0.6), 1);
  assert.equal(p.chatPerlu(7, 12, 0.55), 0);
  assert.equal(p.chatPerlu(7, 10, 0.7), 0);  // tepat di batas
  assert.equal(p.chatPerlu(0, 0, 0.7), 0);
  assert.equal(p.chatPerlu(9, 10, 1), Infinity);
  const r = p.cekChat({ dibalas: 7, total: 12 });
  assert.deepEqual(r.target.map(x => [x.target_pct, x.perlu_dibalas_berturut, x.verdict]), [[70, 5, 'TAHAN'], [60, 1, 'TAHAN'], [55, 0, 'LANJUT']]);
  assert.equal(r.verdict, 'TAHAN');
  assert.equal(p.cekChat({ dibalas: 7, total: 12, target: [100] }).verdict, 'TOLAK');
  assert.throws(() => p.cekChat({ dibalas: 8, total: 5 }));
});

test('chat jendela 30 hari: hari lama keluar', () => {
  const harian = [{ tanggal: '2026-11-01', total: 4, dibalas: 0 }, { tanggal: '2026-11-02', total: 0, dibalas: 0 }, { tanggal: '2026-11-03', total: 6, dibalas: 6 }];
  assert.deepEqual(p.chatJendela(harian, 0.7), { hari: 1, keluar_s_d: '2026-11-01', rasio: 100 });
  const h2 = [{ tanggal: 'a', total: 2, dibalas: 2 }, { tanggal: 'b', total: 1, dibalas: 1 }, { tanggal: 'c', total: 5, dibalas: 0 }]; // hari tak terbalas paling baru
  assert.equal(p.chatJendela(h2, 0.7, 0), null);
  assert.equal(p.chatJendela(h2, 0.7, 3).hari, 3); // jendela kosong tidak dihitung lolos
  const r = p.cekChat({ dibalas: 3, total: 8, harian: h2, baruPerHari: 3 });
  assert.equal(r.target[0].jendela.hari, 3);
});

test('adaptor API (sintetis, bentuk dari uji live 11-12-2026)', () => {
  const cfg = { abs: 52000.5, max_usage_limit_per_user: 5, direct_voucher_config: { threshold: { discount_to_min_spend_basket__fixed_value_ratio_low: 40, discount_to_min_spend_basket__fixed_value_ratio_high: 160 } } };
  assert.deepEqual(p.voucherDariConfig(cfg), { abs: 52000.5, maksPerPembeli: 5, ambang: { rendah: 40, tinggi: 160 } });
  assert.deepEqual(p.voucherDariConfig({}), { abs: undefined, maksPerPembeli: undefined, ambang: { rendah: 50, tinggi: 150 } });
  const d0 = 1796922000 - 2 * 86400; // 00.00 WIB
  const funnel = { chats_enquired: { value: 10, ratio: 0.1 }, responded_chats: { value: 6, ratio: -1000000 } };
  const trends = { chats_enquired: [{ timestamp: d0 + 86400, value: 4 }, { timestamp: d0, value: 6 }], responded_chats: [{ timestamp: d0, value: 5 }, { timestamp: d0 + 86400, value: -1000000 }] };
  assert.deepEqual(p.chatDariApi(funnel, trends), { total: 10, dibalas: 6, harian: [{ tanggal: '2026-12-09', total: 6, dibalas: 5 }, { tanggal: '2026-12-10', total: 4, dibalas: 0 }] });
  assert.deepEqual(p.chatDariApi({ chats_enquired: { value: -1000000 } }, null), { total: null, dibalas: null, harian: [] });
});

// ---- CLI ----
const run = (...argv) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'promo-cek.js'), ...argv], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

test('CLI: exit 2 hanya bila TOLAK, tabel markdown & --json', () => {
  const tolak = run('voucher', '--admin', '10', '--harga', '20.000', '--persen', '10', '--min-belanja', '50.000', '--kuota', '10', '--target', '10000');
  assert.equal(tolak.code, 2); assert.match(tolak.out, /verdict: \*\*TOLAK\*\*/);
  const tahan = run('voucher', '--admin', '10', '--harga', '20000', '--nominal', '3000', '--min-belanja', '30000', '--target', '10000', '--json');
  assert.equal(tahan.code, 0); assert.equal(JSON.parse(tahan.out).verdict, 'TAHAN'); // kuota kosong
  const pk = run('paket', '--admin', '10', '--harga', '20000', '--target', '14000', '--tingkat', '2:5,3:7.5');
  assert.equal(pk.code, 0); assert.match(pk.out, /\| qty \| diskon_pct/); assert.match(pk.out, /\| 3 \| 7,5 \|/);
  assert.equal(run('paket', '--admin', '10', '--harga', '20000', '--jenis', 'nominal', '--target', '1', '--tingkat', '2:4.000', '--json').code, 0);
  const ok = run('ongkir', '--admin', '10', '--harga', '20000', '--hpp', '12000', '--modal', '100000', '--tingkat', '40.000:5.000', '--json');
  assert.equal(JSON.parse(ok.out).tingkat[0].min_belanja, 40000);
  const ft = run('free-trial', '--omzet-harian', '1.000.000', '--omzet-trial', '1.700.000', '--admin', '10', '--harga', '20000', '--hpp', '15000', '--json');
  assert.equal(JSON.parse(ft.out).margin_pct, 8.8); // (16.750 − 15.000) / 20.000 = 8,75%
  assert.equal(ft.code, 2);
  assert.equal(run('chat-recovery', '--dibalas', '7', '--total', '12', '--target', '70,60').code, 0);
  assert.equal(run('chat-recovery', '--dibalas', '7', '--total', '12', '--target', '100').code, 2);
});

test('CLI: error = exit 1', () => {
  assert.equal(run('xyz').code, 1);
  assert.equal(run('voucher', '--admin', '10', '--nominal', '3000').code, 1);           // tanpa harga
  assert.equal(run('voucher', '--admin', '150', '--harga', '1', '--nominal', '1').code, 1);
  assert.equal(run('paket', '--admin', '10', '--harga', '20000', '--tingkat', '2-5').code, 1);
  assert.match(run('--help').out, /chat-recovery --dibalas/);
});

test('voucher tanpa min. belanja: TAHAN (bukan TOLAK), margin tetap diputuskan', () => {
  const r = p.cekVoucher({ harga: 20000, komp, target: 10000, nominal: 3000, kuota: 10 });
  assert.equal(r.verdict, 'TAHAN'); ada(r, 'TAHAN', /Tanpa min\. belanja/);
  assert.ok(!r.alasan.some(x => /hampir gratis/.test(x.teks)));
  assert.equal(p.cekVoucher({ harga: 20000, komp, target: 16000, nominal: 3000, kuota: 10 }).verdict, 'TOLAK'); // bersih < target
});

test('free trial: program dasar (XTRA+ menggantikan Promo XTRA)', () => {
  const o = { omzetHarian: 1000000, omzetTrial: 1150000, margin: 12, program: 'xtra-plus' };
  const r = p.cekFreeTrial(o); // default dasar xtra
  assert.equal(r.dasar, 'xtra'); assert.equal(r.biaya_tambahan_hari, 29750); assert.equal(r.netto_hari, -11750);
  assert.equal(r.uplift_bep_pct, 36.4); // (6,5 − 4,5)/(12 − 6,5)
  const n = p.cekFreeTrial({ ...o, dasar: 'none' });
  assert.equal(n.biaya_tambahan_hari, 74750); assert.equal(n.netto_hari, -56750); assert.equal(n.uplift_bep_pct, 118.2);
  assert.equal(p.cekFreeTrial({ ...o, omzetTrial: 1400000 }).verdict, 'LANJUT'); // 48.000 ≥ 46.000
  assert.throws(() => p.cekFreeTrial({ ...o, program: 'xtra', dasar: 'xtra' }), /dasar/);
  assert.equal(p.cekFreeTrial({ omzetHarian: 1000000, uplift: 15, margin: 12 }).dasar, 'none');
});

test('CLI: hitungan non-uang tidak dicetak sebagai Rp; input salah gagal sebelum baca live', () => {
  const ch = run('chat-recovery', '--dibalas', '1500', '--total', '2400');
  assert.match(ch.out, /\| dibalas \| 1\.500 \|/); assert.doesNotMatch(ch.out, /Rp2\.400/);
  // port 1 tak ada browser: bila live dipanggil dulu, exit 3; validasi lebih dulu = exit 1
  assert.equal(run('voucher', '--admin', '10', '--nominal', '3000', '--port', '1', '--shop', '1001').code, 1);
  assert.equal(run('voucher', '--admin', '10', '--harga', '20000', '--persen', '150', '--port', '1', '--shop', '1001').code, 1);
  assert.equal(run('chat-recovery', '--target', '150', '--port', '1', '--shop', '1001').code, 1);
});
