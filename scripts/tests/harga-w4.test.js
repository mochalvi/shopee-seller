// Gelombang 4: HPP/untung, voucher+koin, min. belanja, profil+ruang/pasar, turun harga, resolver induk, affiliate --laba-min.
// Offline, data sintetis saja ("Produk A", shop_id 2000xxx).
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const f = require('../fees');
const A = require('../affiliate');

const jalankan = (skrip, ...argv) => {
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', skrip), ...argv], { encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr, json: () => JSON.parse(r.stdout) };
};
const run = (...argv) => jalankan('harga.js', ...argv);

test('HPP > target -> TOLAK, peringatan DI BAWAH MODAL / tidak konsisten, exit 2', () => {
  const r = run('--admin', '10', '--target', '7000', '--hpp', '8000');
  assert.equal(r.code, 2);
  const o = r.json();
  assert.equal(o.verdict, 'TOLAK');
  assert.match(o.peringatan_hpp.join(' '), /tidak konsisten/);
  assert.match(o.peringatan_hpp.join(' '), /DI BAWAH MODAL/);
  // harga sekarang di bawah HPP walau target terpenuhi
  const h = run('--admin', '10', '--harga', '10000', '--target', '5000', '--hpp', '9000');
  assert.equal(h.code, 2); assert.equal(h.json().verdict, 'TOLAK'); assert.ok(h.json().laba_per_pcs < 0);
  // HPP konsisten -> tidak ada peringatan
  const ok = run('--admin', '10', '--harga', '20000', '--target', '15000', '--hpp', '10000').json();
  assert.equal(ok.verdict, 'LANJUT'); assert.equal(ok.peringatan_hpp, undefined); assert.equal(ok.laba_per_pcs, ok.bersih - 10000);
});

test('--untung: target = HPP + untung; bentrok/ tanpa HPP -> exit 1', () => {
  const a = run('--admin', '8,25', '--hpp', '35000', '--untung', '15000').json();
  const b = run('--admin', '8,25', '--target', '50000').json();
  assert.equal(a.target, 50000); assert.equal(a.harga_rekomendasi, b.harga_rekomendasi);
  assert.equal(run('--admin', '8,25', '--hpp', '35000', '--untung', '15000', '--target', '40000').code, 1);
  assert.match(run('--admin', '8,25', '--untung', '15000').err, /--hpp/);
});

test('keluaran: proses Rp1.250, rincian rekomendasi tanpa --harga, catatan PPh 22, tabel jalur L3', () => {
  const o = run('--kategori', 'Pakaian Wanita > Atasan > Kaos', '--gox', '--tanggal', '2026-12-11', '--target', '50000').json();
  assert.match(o.komp, /\+ proses Rp1\.250\/pesanan$/);
  assert.equal(o.rekomendasi.harga, o.harga_rekomendasi);
  assert.ok(o.rekomendasi.bersih >= 50000 && o.rekomendasi.rincian.length === 2 && o.rekomendasi.proses === 1250);
  assert.match(o.catatan.join(' '), /PPh 22 belum dihitung \(0,5% bila tidak dikecualikan/);
  assert.equal(o.tabel.admin, 'Pakaian Wanita > Atasan > Kaos');
  assert.ok(!run('--admin', '10', '--target', '5000', '--pph22').json().catatan);
});

test('voucher + koin: skenario terpisah, ambil terburuk, tidak dijumlah', () => {
  const base = ['--admin', '10', '--harga', '50000', '--target', '30000'];
  const both = run(...base, '--voucher', '5000', '--koin-pct', '10').json();
  const vOnly = run(...base, '--voucher', '5000').json(), kOnly = run(...base, '--koin-pct', '10').json();
  assert.equal(both.bersih, Math.min(vOnly.bersih, kOnly.bersih));
  assert.equal(both.skenario_promo.length, 2);
  assert.match(both.catatan.join(' '), /tidak bertumpuk/);
  assert.match(both.catatan.join(' '), /Koin Penjual/);
  const polos = run(...base).json().bersih, dijumlah = polos - (polos - vOnly.bersih) - (polos - kOnly.bersih);
  assert.ok(both.bersih > dijumlah); // tidak dijumlah
  assert.ok(!(both.voucher > 0 && (both.potongan_lain || []).some(x => /koin/.test(x.nama))));
});

test('--min-belanja di atas subtotal qty minimum: kasus terburuk = keranjang memenuhi min. belanja', () => {
  const o = run('--admin', '10', '--harga', '20000', '--voucher-pct', '10', '--voucher-maks', '10000', '--min-belanja', '50000', '--target', '14000').json();
  assert.equal(o.skenario_promo.length, 3);
  // (a) 3 pcs: (60000 - 6000 - 5400 - 1250) / 3; (b) produk lain: voucher 5000 × 20000/50000 = 2000
  assert.equal(o.skenario_promo[1].bersih, Math.round((60000 - 6000 - 5400 - 1250) / 3));
  assert.equal(o.skenario_promo[2].bersih, 18000 - 1800 - 1250);
  assert.equal(o.bersih, 14950);
  assert.ok(o.skenario_promo[0].bersih > o.bersih); // tanpa voucher = batas atas rentang
});

test('--turun-pct / --harga-baru: harga ...99, DI BAWAH TARGET tanpa toleransi', () => {
  const r = run('--admin', '10', '--harga', '20000', '--target', '15000', '--turun-pct', '10');
  assert.equal(r.code, 2);
  const o = r.json();
  assert.equal(o.verdict, 'LANJUT');
  assert.equal(o.harga_baru.harga, 17999);
  assert.equal(o.harga_baru.verdict, 'DI BAWAH TARGET (TOLAK)');
  const naik = run('--admin', '10', '--target', '10000', '--harga-baru', '13050').json();
  assert.equal(naik.harga_baru.harga, 12999); assert.equal(naik.harga_baru.verdict, 'LANJUT'); // dibulatkan ke BAWAH
  const kecil = run('--admin', '10', '--harga', '12999', '--target', '10000', '--turun-pct', '0,5').json();
  assert.equal(kecil.harga_baru.harga, 12899); // tidak pernah = harga lama
  assert.equal(run('--admin', '10', '--harga', '12999', '--target', '10000', '--turun-pct', '100').code, 1);
  assert.equal(run('--admin', '10', '--harga', '12999', '--target', '10000', '--turun-pct', '0').code, 1);
});

function profil(produk) {
  const p = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'harga-w4-')), 'profil.json');
  fs.writeFileSync(p, JSON.stringify({ nama: 'Toko Contoh', shop_id: 2000009, program: { gox: false }, produk }));
  return p;
}

test('--profil + --ruang: kolom Ruang diskon (Rp/%), HPP, dengan GOX vs pasar', () => {
  const p = profil([
    { nama: 'Produk A', admin: 10, gox_grup: 'E', qty: 1, harga: 20000, target: 14000, hpp: 9000, harga_pasar: 19000 },
    { nama: 'Produk B', admin: 10, qty: 1, harga: 20000, target: 14000 },
  ]);
  const t = run('--profil', p, '--ruang');
  assert.match(t.out, /\| Ruang diskon \(Rp\/%\) \|/);
  assert.match(t.out, /\| HPP \| Laba\/pcs \|/);
  assert.match(t.out, /Dengan GOX vs pasar/);
  const rows = run('--profil', p, '--ruang', '--json').json();
  assert.ok(rows[0].ruang_diskon.rp > 0 && rows[0].harga_dengan_gox > rows[0].harga_rekomendasi);
  assert.equal(rows[0].vs_pasar_pct, Math.round((rows[0].harga_dengan_gox - 19000) / 19000 * 1000) / 10);
  // baris profil dengan HPP > target -> exit 2
  assert.equal(run('--profil', profil([{ nama: 'Produk C', admin: 10, harga: 12000, target: 5000, hpp: 9000 }])).code, 2);
});

test('--banding-segmen menghormati --hpp', () => {
  const rows = run('--admin', '9', '--admin-mall', '7,2', '--gox-grup', 'F', '--harga', '10000', '--hpp', '7000', '--tanggal', '2026-12-10', '--banding-segmen', '--json').json();
  assert.ok(rows.every(r => r.hpp === 7000));
  const rugi = rows.filter(r => r.bersih != null && r.bersih < 7000);
  assert.ok(rugi.length > 0 && rugi.every(r => /DI BAWAH MODAL/.test(r.verdict)));
  assert.match(run('--admin', '9', '--admin-mall', '7,2', '--gox-grup', 'F', '--harga', '10000', '--hpp', '7000', '--banding-segmen').out, /Laba vs HPP/);
  assert.ok(rugi.every(r => r.peringatan_hpp.some(w => /DI BAWAH MODAL/.test(w))));
  assert.equal(run('--admin', '9', '--admin-mall', '7,2', '--gox-grup', 'F', '--harga', '10000', '--hpp', '7000', '--banding-segmen', '--json').code, 2);
  // hanya --target < HPP (tanpa --harga): semua baris TAHAN, catatan ke stderr, exit 2
  const t = run('--admin', '9', '--admin-mall', '7,2', '--gox-grup', 'F', '--target', '6000', '--hpp', '7000', '--tanggal', '2026-12-10', '--banding-segmen', '--json');
  assert.equal(t.code, 2);
  assert.ok(t.json().filter(r => !r.error).every(r => r.verdict === 'TAHAN (TARGET < HPP)' && r.peringatan_hpp));
  assert.match(t.err, /target-HPP tidak konsisten/);
});

test('resolver kategori: L2 Pakaian Wanita diterima, L1 campuran ditolak dengan rentang, turunan seragam diturunkan dari induk', () => {
  assert.equal(f.adminDariKategori('Pakaian Wanita > Atasan'), 8.25);
  assert.equal(f.grupDariKategori('Pakaian Wanita > Atasan'), 'E');
  assert.equal(f.adminDariKategori('Pakaian Wanita'), null);
  assert.throws(() => f.komponen({ kategori: 'Pakaian Wanita' }), /campuran: admin 8,25–10%/);
  assert.equal(f.adminDariKategori('Pakaian Wanita > Kaos Kaki & Stocking'), null); // 9% vs 10%: campuran
  // tabel sintetis: L2 tanpa entri sendiri tapi semua turunan sama
  const daftar = [
    { pola: '^(?:Jenis A|Jenis B)$', admin: 7, label: 'Induk X > Sub Y', induk: 'Induk X', sub: 'Sub Y' },
    { pola: '^(?:Jenis C)$', admin: 7, label: 'Induk X > Sub Y', induk: 'Induk X', sub: 'Sub Y' },
    { pola: '^(?:Jenis D)$', admin: 9, label: 'Induk X > Sub Z', induk: 'Induk X', sub: 'Sub Z' },
  ];
  const t = f.turunan('Induk X > Sub Y', daftar, [], 'admin');
  assert.equal(t.admin, 7); assert.match(t.label, /diturunkan dari induk/);
  assert.equal(f.turunan('Induk X', daftar, [], 'admin'), null);
  assert.equal(f.turunan('Induk X > Sub Y > Jenis Baru', daftar, [], 'admin').admin, 7);
});

test('affiliate --laba-min: tarif maks aman < impas; default kategori', () => {
  const komp = f.komponen({ admin: 8.25 });
  const o = A.kalkulator({ harga: 100000, tarif: 10, komp, hpp: 50000, labaMin: { pct: 30 } });
  assert.equal(o.laba_min.rp, 30000);
  assert.ok(o.tarif_maks_aman < o.tarif_maks);
  assert.equal(o.tarif_maks_aman, f.amsMaks({ harga: 100000, qty: 1, komp, diskon: 0, voucher: 0, target: 80000 }));
  assert.equal(o.keputusan, 'PERINGATAN');
  assert.deepEqual(A.bacaLabaMin('5.000'), { rp: 5000 });
  assert.deepEqual(A.bacaLabaMin('15%'), { pct: 15 });
  assert.equal(A.patokanKategori('Pakaian Wanita > Atasan').rek_min, 8);
  assert.equal(A.patokanKategori('Handphone & Aksesoris > Aksesoris Handphone').rek_min, 4);
  const r = jalankan('affiliate.js', 'komisi', '--harga', '100000', '--tarif', '10', '--hpp', '50000', '--kategori', 'Pakaian Wanita > Atasan > Kaos', '--gox', '--json');
  const j = JSON.parse(r.out);
  assert.equal(j.laba_min.pct, 18); assert.ok(j.tarif_maks_aman < j.tarif_maks);
  assert.match(jalankan('affiliate.js', 'komisi', '--harga', '100000', '--tarif', '10', '--hpp', '50000', '--admin', '8,25', '--laba-min', '15%').out, /tarif maks AMAN/);
});

test('affiliate: patokan kategori tidak memengaruhi keputusan; --laba-min desimal; aman "tidak ada"', () => {
  // regresi: --kategori tanpa --hpp -> LAYAK exit 0 (dengan/tanpa --target), tanpa laba_min default
  for (const ekstra of [[], ['--target', '40000']]) {
    const r = jalankan('affiliate.js', 'komisi', '--harga', '69999', '--tarif', '10', '--kategori', 'Pakaian Wanita > Atasan > Kaos', '--gox', ...ekstra, '--json');
    assert.equal(r.code, 0); const j = JSON.parse(r.out);
    assert.equal(j.keputusan, 'LAYAK'); assert.equal(j.laba_min, undefined);
  }
  // dengan --hpp: patokan kategori dicetak sebagai catatan, tarif di atas aman tidak menjadi PERINGATAN
  const k = JSON.parse(jalankan('affiliate.js', 'komisi', '--harga', '100000', '--tarif', '15', '--hpp', '50000', '--kategori', 'Pakaian Wanita > Atasan > Kaos', '--gox', '--json').out);
  assert.ok(k.tarif > k.tarif_maks_aman && k.keputusan === 'LAYAK' && k.catatan.some(c => /tarif maks aman/.test(c)));
  assert.equal(A.patokanKategori('Handphone & Aksesoris > Aksesoris Handphone').laba_min_pct, null); // "Tinggi" = tanpa angka
  assert.equal(A.patokanKategori('Perlengkapan Rumah > Perawatan Rumah').laba_min_pct, 5); // "Tipis"
  assert.deepEqual(A.bacaLabaMin('7.5'), { pct: 7.5 });
  assert.deepEqual(A.bacaLabaMin('7,5'), { pct: 7.5 });
  assert.deepEqual(A.bacaLabaMin('5,000'), { rp: 5000 });
  assert.deepEqual(A.bacaLabaMin('Rp500'), { rp: 500 });
  assert.deepEqual(A.bacaLabaMin('99'), { pct: 99 });
  assert.throws(() => A.bacaLabaMin('100'), /ambigu/);
  // laba minimum tidak tercapai bahkan di 0% -> tarif_maks_aman null (bukan 0), PERINGATAN
  const komp = f.komponen({ admin: 8.25 });
  const o = A.kalkulator({ harga: 69999, tarif: 5, komp, hpp: 35000, labaMin: { pct: 50 } });
  assert.equal(o.tarif_maks_aman, null); assert.equal(o.keputusan, 'PERINGATAN');
  assert.ok(o.peringatan.some(w => /tidak ada/.test(w)));
  // bersih tanpa komisi < HPP -> tarif_maks null, TIDAK LAYAK, MCN tidak layak
  const rugi = A.kalkulator({ harga: 30000, tarif: 0, komp, hpp: 35000, mcn: [3] });
  assert.equal(rugi.tarif_maks, null); assert.equal(rugi.keputusan, 'TIDAK LAYAK'); assert.equal(rugi.mcn[0].layak, false);
});
