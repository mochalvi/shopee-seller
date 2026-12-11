// Uji gelombang 4: operasional (tenggat/retur), kesehatan (status Star efektif, tren, poin), iklan (BEP lintas perubahan tarif, tangga modal).
// Offline, data sintetis. node --test scripts/tests/ops-kesehatan-iklan-w4.test.js
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { execFileSync } = require('child_process');
const O = require('../operasional');
const K = require('../kesehatan');
const I = require('../iklan');
const f = require('../fees');

const T = s => Date.parse(s);
const S = s => Math.floor(T(s) / 1000);
const now = T('2026-12-11T10:00:00+07:00');
const ada = (o, lv, re) => assert.ok(o.alasan.some(x => x.level === lv && re.test(x.teks)), `${lv} ${re} tidak ada: ${JSON.stringify(o.alasan)}`);
const tidak = (o, re) => assert.ok(!o.alasan.some(x => re.test(x.teks)), `${re} seharusnya tidak ada: ${JSON.stringify(o.alasan)}`);

// ---------------- operasional ----------------
test('parseSekarang: tanggal, jam WIB tanpa zona, ISO; tidak valid -> error', () => {
  assert.equal(O.parseSekarang('2026-12-11T10:00'), now);
  assert.equal(O.parseSekarang('2026-12-11 10:00'), now);
  assert.equal(O.parseSekarang('2026-12-11'), T('2026-12-11T00:00:00+07:00'));
  assert.equal(O.parseSekarang(undefined, 123), 123);
  assert.throws(() => O.parseSekarang('kemarin'), /--sekarang tidak valid/);
});

test('nilaiTenggat: TERLAMBAT = MERAH dari ship_by_date dulu (batal otomatis jauh = info), bobot poin >= 2, per produk', () => {
  const P = [
    { order_id: 1, tahap: 'proses', item_id: 501, model_id: 5011, ship_by_date: S('2026-12-11T07:00:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-13T07:00:00+07:00') }, // telat 3 jam, batal 45 jam lagi
    { order_id: 2, tahap: 'diproses', item_id: 501, ship_by_date: S('2026-12-11T04:00:00+07:00'), acl2_3pl_ack_date: S('2026-12-12T10:00:00+07:00') },                   // sudah atur kirim tapi lewat batas kirim
    { order_id: 3, tahap: 'proses', item_id: 502, ship_by_date: S('2026-12-11T13:00:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-11T11:00:00+07:00') },     // batal < 2 jam (tidak terlambat)
    { order_id: 4, tahap: 'proses', ship_by_date: S('2026-12-11T14:00:00+07:00'), auto_cancel_arrange_ship_date: S('2026-12-13T14:00:00+07:00') },                    // < 6 jam
  ];
  const o = O.nilaiTenggat(P, { sekarang: now, poin: 2, namaProduk: { 501: 'Kaos A' } });
  const by = Object.fromEntries(o.pesanan.map(r => [r.order_id, r]));
  assert.equal(by[1].kategori, 'TERLAMBAT'); assert.equal(by[1].level, 'MERAH');
  assert.match(by[1].aksi, /SEKARANG: lewat batas kirim 3 jam \(LSR\); batal otomatis dalam 45 jam/);
  assert.equal(by[2].kategori, 'TERLAMBAT'); assert.equal(by[2].level, 'MERAH'); assert.match(by[2].aksi, /pickup/);
  assert.equal(by[3].kategori, '<6 jam'); assert.equal(by[3].level, 'MERAH'); assert.equal(by[3].dekat_batal, true);
  assert.equal(by[4].level, 'KUNING');
  assert.equal(by[1].sisa_jam_kirim, -3); assert.equal(by[1].sisa_jam_batal, 45);
  const telat = o.alasan.find(x => /lewat batas kirim/.test(x.teks));
  assert.equal(telat.level, 'MERAH'); assert.equal(telat.bobot, 2); assert.match(telat.teks, /2 pesanan.*terlama lewat 6 jam.*Poin penalti sudah 2/);
  ada(o, 'MERAH', /^1 pesanan < 2 jam sebelum batal otomatis/); // hanya pesanan 3 (pesanan terlambat tidak ikut dihitung)
  ada(o, 'KUNING', /batas kirim < 6 jam/);
  assert.equal(o.level, 'MERAH'); assert.equal(o.sekarang, '2026-12-11T10:00:00+07:00');
  assert.deepEqual(o.per_produk[0], { item_id: '501', nama: 'Kaos A', model_id: ['5011'], jumlah: 2, terlambat: 2, merah: 2 });
  // Tanpa poin / poin 1: tetap MERAH, bobot 1, tanpa kalimat poin.
  const o1 = O.nilaiTenggat(P.slice(0, 1), { sekarang: now, poin: 1 });
  assert.equal(o1.alasan[0].bobot, 1); assert.ok(!/Poin penalti/.test(o1.alasan[0].teks)); assert.equal(o1.level, 'MERAH');
});

test('ekstrakPesanan: item_id/model_id ikut disimpan, data pembeli tidak', () => {
  const L = O.ekstrakPesanan({ data: { card_list: [{ order_card: { card_header: { order_id: 9 }, buyer_info: { name: 'x', phone: '08' }, item_info_list: [{ item_id: 77, model_id: 770 }], order_ext_info: { ship_by_date: 1797000000 } } }] } });
  assert.equal(L[0].item_id, 77); assert.equal(L[0].model_id, 770);
  assert.ok(!/phone|"x"/.test(JSON.stringify(L)));
});

const k = (over = {}) => ({ jenis: 'Pengembalian', status: 'Menunggu Tanggapan Penjual', alasan: 'Ukuran tidak sesuai dengan deskripsi/size chart', solusi: null, kurir: 'K', refund: 100000, tenggat: null, item_id: null, model_id: null, ...over });

test('ringkasRetur: refund dipecah (sudah/berpotensi/pembatalan), pola dominan MERAH, saran khusus per alasan persis', () => {
  const B = [
    k({ status: 'Selesai', item_id: '11', model_id: '111' }), k({ status: 'Selesai', item_id: '11', model_id: '112' }), k({ item_id: '11' }), k({ status: 'Barang Dikirim Kembali', item_id: '11' }),
    k({ alasan: 'Warna berbeda dengan foto', refund: 50000, item_id: '12' }),
    k({ alasan: 'Tidak sesuai pesanan (salah ukuran dikirim)', refund: 40000 }),
    k({ jenis: 'Pembatalan', status: 'Dibatalkan', alasan: 'Pembeli ingin mengubah pesanan', refund: 30000 }),
    k({ status: 'Permintaan Dibatalkan', alasan: 'Berubah pikiran', refund: 20000 }),
  ];
  const o = O.ringkasRetur(B, { sekarang: now, namaProduk: { 11: 'Kaos Polos' } });
  assert.deepEqual(o.refund, { sudah_direfund: 200000, berpotensi: 290000, pembatalan: 30000, tidak_jadi: 20000 });
  assert.equal(o.refund_total, 540000);
  ada(o, 'MERAH', /^Akar masalah: "Ukuran tidak sesuai.*" 4\/8 kasus \(50%\).*Panduan Ukuran dalam cm.*foto produk sedang diukur.*kategori\.md §6, seo-listing\.md/);
  tidak(o, /^"Ukuran tidak sesuai/); // baris KUNING digantikan baris akar masalah
  ada(o, 'KUNING', /"Warna berbeda dengan foto" 1×: warna berbeda.*cahaya alami/);
  ada(o, 'KUNING', /salah ukuran dikirim\)" 1×: salah ukuran\/varian dikirim = kesalahan packing.*QC packing/);
  assert.equal(o.level, 'MERAH');
  assert.equal(o.per_produk[0].item_id, '11'); assert.equal(o.per_produk[0].nama, 'Kaos Polos'); assert.equal(o.per_produk[0].jumlah, 4);
  assert.deepEqual(o.per_produk[0].model_id, ['111', '112']); assert.equal(o.per_produk[0].refund, 400000);
  // 2 dari 8 (25%) atau 2 kasus (< 3) tidak dominan.
  const kecil = O.ringkasRetur([k(), k(), k({ alasan: 'Lainnya' }), k({ alasan: 'Lainnya' }), k({ alasan: 'Lainnya' })], { sekarang: now });
  ada(kecil, 'KUNING', /^"Ukuran tidak sesuai.*" 2×/); tidak(kecil, /Akar masalah/);
});

test('ringkasRetur: tenggat + sisa jam, to_respond beda hitungan status -> peringatan [cek]', () => {
  const B = [k({ tenggat: [T('2026-12-11T20:00:00+07:00')] }), k({ tenggat: [T('2026-12-13T10:00:00+07:00')] }), k({ status: 'Selesai', tenggat: [T('2026-12-10T10:00:00+07:00')] })];
  const o = O.ringkasRetur(B, { sekarang: now, aksi: { to_respond: 3 } });
  assert.deepEqual(o.tenggat_terdekat.map(x => x.sisa_jam), [10, 48]);
  assert.equal(o.mendesak.length, 1); ada(o, 'MERAH', /1 kasus bertenggat < 24 jam \(terdekat 10 jam lagi\)/);
  assert.equal(o.menunggu_tanggapan, 2); ada(o, 'KUNING', /^\[cek\] .*to_respond 3\) ≠ 2 kasus/);
  tidak(O.ringkasRetur(B, { sekarang: now, aksi: { to_respond: 2 } }), /\[cek\]/);
});

test('barisRetur: item_id/model_id dari kasus mentah, objek pembeli dibuang', () => {
  const b = O.barisRetur({ entity_type: 2, return_id: 1, request_reason_text: 'Warna berbeda', buyer: { item_id: 999, name: 'x' }, item_list: [{ item_id: 42, model_id: 420, item_name: 'Kaos' }], header: { status_text: 'Selesai' } });
  assert.equal(b.item_id, '42'); assert.equal(b.model_id, '420'); assert.equal(b.produk, 'Kaos');
  assert.ok(!/"x"/.test(JSON.stringify(b)));
});

test('ringkasRetur: salah kirim (menerima/mengirim yang salah) = QC packing, bukan size chart; cacat = QC produk; alasan pembeli tidak MERAH; dominan tanpa aturan = KUNING [cek]', () => {
  const tiga = (alasan, x = {}) => [1, 2, 3].map(() => k({ alasan, ...x }));
  for (const a of ['Saya menerima produk yang salah (misal: salah ukuran, salah ', 'Penjual mengirim ukuran yang salah', 'Salah ukuran, warna tidak sesuai']) {
    const o = O.ringkasRetur(tiga(a), { sekarang: now });
    ada(o, 'MERAH', /Akar masalah: .*QC packing/); tidak(o, /Panduan Ukuran/);
  }
  const c = O.ringkasRetur(tiga('Produk cacat (jahitan lepas)'), { sekarang: now });
  ada(c, 'MERAH', /QC produk sebelum dikemas/); tidak(c, /Asuransi Pengiriman/);
  const bayar = O.ringkasRetur(tiga('Tidak ada pembayaran', { jenis: 'Pembatalan' }), { sekarang: now });
  tidak(bayar, /Akar masalah/); ada(bayar, 'KUNING', /tak dibayar/);
  const dua = O.ringkasRetur([...tiga('Tidak ada pembayaran').slice(0, 2), k({ alasan: 'Lainnya' }), k({ alasan: 'Lain' }), k({ alasan: 'X' })], { sekarang: now });
  tidak(dua, /pembayaran/); // 2 < ambang max(3, 10%)
  const pikir = O.ringkasRetur(tiga('Berubah pikiran'), { sekarang: now });
  ada(pikir, 'KUNING', /^Pola dominan: "Berubah pikiran" 3\/3 kasus \(100%\) \[cek\]/); assert.equal(pikir.level, 'KUNING');
});

test('multi-produk: barisRetur & ekstrakPesanan menyimpan semua item, per_produk menghitung tiap produk', () => {
  const b = O.barisRetur({ entity_type: 2, return_id: 7, request_reason_text: 'Warna berbeda', buyer: { item_id: 999 }, item_list: [{ item_id: 1, model_id: 10, item_name: 'A' }, { item_id: 2, model_id: 20, item_name: 'B' }] });
  assert.deepEqual(b.items.map(x => x.item_id), ['1', '2']); assert.ok(!JSON.stringify(b).includes('999'));
  assert.deepEqual(O.ringkasRetur([b], { sekarang: now }).per_produk.map(p => [p.item_id, p.jumlah]), [['1', 1], ['2', 1]]);
  const [p] = O.ekstrakPesanan({ list: [{ order_id: 5, ship_by_date: S('2026-12-11T09:00:00+07:00'), item_info: [{ item_id: 1, model_id: 2 }, { item_id: 3, model_id: 4 }] }] });
  const o = O.nilaiTenggat([p], { sekarang: now });
  assert.deepEqual(o.per_produk.map(x => [x.item_id, x.terlambat]), [['1', 1], ['3', 1]]);
});

// ---------------- kesehatan ----------------
const sm = (key, status, target, num, factor = 1, type = 1) => ({ metric_key: key, status, target_value: target, metric_numerical_value: num, metric_factor: factor, metric_data_type: type, metric_name: key });
const landing = (over = {}) => ({ ps_status_type: 2, ps_plus_duration: 24, ps_plus_current_week_cnt: 22, next_suggest_time: 1797300000,
  metrics: [sm('net_orders', 2, '≥ 10', 300), sm('crr', 2, '≥ 55.00%', 90000, 100000, 3), sm('penalty_points', 2, '≤ 2', 0), sm('unique_buyers', 2, '≥ 9', 50), sm('shop_rating', 2, '≥ 4.30', 480000, 100000, 2)], ...over });
const plus = { metric_list: [sm('crr', 6, '≥ 85.00%', 81000, 100000, 3), sm('penalty_points', 4, '< 2', 1), sm('shop_rating', 4, '≥ 4.60', 470000, 100000, 2)] };

test('parseTarget: operator < dan > (termasuk karakter lebar)', () => {
  assert.deepEqual(K.parseTarget('< 2'), { op: 'lt', nilai: 2 });
  assert.deepEqual(K.parseTarget('＜2'), { op: 'lt', nilai: 2 });
  assert.deepEqual(K.parseTarget('> 4.5'), { op: 'gt', nilai: 4.5 });
});

test('starGuard: progres API < durasi = Star menuju Star+; profil Star+ bertentangan -> kedua konsekuensi gagal C [cek]', () => {
  const tanpa = K.starGuard({ star: landing(), star_plus: plus }, { sekarang: now });
  assert.equal(tanpa.status_star, 'Star (menuju Star+)'); assert.equal(tanpa.konsekuensi_gagal_c, 'progres kembali ke 0, Star tetap');
  tidak(tanpa, /Star dicabut \(edu 7008\)/);
  const o = K.starGuard({ star: landing(), star_plus: plus }, { sekarang: now, profil: { tipe_toko: 'Star+' } });
  assert.equal(o.status_star, 'Star (menuju Star+) / Star+ menurut profil [cek]'); assert.equal(o.is_star_plus, false);
  assert.match(o.konsekuensi_gagal_c, /bila API benar .*progres kembali ke 0, Star tetap; bila profil benar .*Star\+ dan Star dicabut \(edu 7008\) \[cek\]/);
  ada(o, 'KUNING', /Profil menyebut Star\+.*progres Star\+ 22\/24.*\[cek.*Bila profil benar.*Star\+ dan Star dicabut/);
  ada(o, 'KUNING', /Star\+: Chat Dibalas 81 \(target ≥ 85.00%\) belum memenuhi.*progres 22\/24\): bila API benar.*progres kembali ke 0, Star tetap; bila profil benar.*Star dicabut/);
  // '< 2' dengan nilai 1 = margin 0 -> KUNING "tambah 1 poin = gagal"
  const pp = o.star_plus.find(b => b.kunci === 'penalty_points');
  assert.equal(pp.margin, 0); assert.equal(pp.level, 'KUNING'); ada(o, 'KUNING', /Poin Penalti 1 vs target < 2 \(margin 0\): tambah 1 poin = gagal/);
  assert.ok(o.banding && o.pertahanan.length === 5);
});

test('starGuard: progres >= durasi = Star+ (gagal = dicabut); API tanpa progres -> profil Star+ dipercaya [cek]', () => {
  const o = K.starGuard({ star: landing({ ps_plus_current_week_cnt: 30 }), star_plus: plus }, { sekarang: now });
  assert.equal(o.status_star, 'Star+'); ada(o, 'KUNING', /Star\+ dan Star dicabut \(edu 7008\)/);
  const p = K.starGuard({ star: landing({ ps_plus_current_week_cnt: undefined }) }, { sekarang: now, profil: { tipe_toko: 'Star+' } });
  assert.equal(p.status_star, 'Star+'); assert.match(p.status_sumber, /profil.*\[cek\]/); tidak(p, /Profil menyebut/);
  const q = K.starGuard({ star: landing({ ps_plus_current_week_cnt: undefined }) }, { sekarang: now });
  assert.equal(q.status_star, 'Star');
});

test('starGuard Non-Star: tanpa banding & tabel pertahanan, ringkasan progres; poin 2 = MERAH, poin 1 = KUNING', () => {
  const D = { star: { ps_status_type: 0, metrics: [sm('net_orders', 1, '≥ 10', 4), sm('crr', 2, '≥ 55.00%', 90000, 100000, 3)] }, poin: { total_point: 2 } };
  const o = K.starGuard(D, { sekarang: now, profil: { tipe_toko: 'Non-Star' } });
  assert.equal(o.star, false); assert.equal(o.banding, null); assert.deepEqual(o.pertahanan, []); assert.deepEqual(o.star_plus, []);
  assert.deepEqual(o.progres_star, { terpenuhi: 1, total: 2, kurang: ['Transaksi berhasil 30 hari 4 (target ≥ 10)'] });
  ada(o, 'HIJAU', /Non-Star: 1\/2 kriteria Star/); tidak(o, /banding|gagal target/);
  // Bawaan: baris poin 1/2 hanya dari ringkasKesehatan (next-actions menggabungkan keduanya -> tidak dobel); CLI star memakai poinLengkap.
  tidak(o, /Poin 2 >= 2/); assert.equal(o.level, 'HIJAU');
  const lengkap = K.starGuard(D, { sekarang: now, profil: { tipe_toko: 'Non-Star' }, poinLengkap: true });
  ada(lengkap, 'MERAH', /Poin 2 >= 2: mode hati-hati/); assert.equal(lengkap.level, 'MERAH');
  const satu = K.starGuard({ ...D, poin: { total_point: 1 } }, { sekarang: now, poinLengkap: true });
  ada(satu, 'KUNING', /Poin 1: jaga LSR\/NFR/); assert.equal(satu.level, 'KUNING');
  // Profil Star tetapi API kode 0 -> RAGU: pertahanan B tetap dinilai + [cek]
  const pf = K.starGuard(D, { profil: { tipe_toko: 'Star' } });
  assert.equal(pf.star, true); ada(pf, 'KUNING', /API ps_status_type 0 .*profil menyebut Star: pertahanan Star \(kriteria B\) tetap dinilai/);
  ada(pf, 'MERAH', /Transaksi berhasil 30 hari 4 gagal target/);
  // ringkasKesehatan memakai aturan poin yang sama
  ada(K.ringkasKesehatan({ poin: { total_point: 2 } }, { sekarang: now }), 'MERAH', /Poin 2 >= 2/);
});

test('starGuard regresi: ps_status_type bukan 2 + profil Star+/kode tak dikenal -> kegagalan B tetap MERAH', () => {
  const B = [sm('crr', 1, '≥ 55.00%', 50000, 100000, 3), sm('shop_rating', 1, '≥ 4.30', 410000, 100000, 2), sm('penalty_points', 2, '≤ 2', 0)];
  const o = K.starGuard({ star: { ps_status_type: 3, ps_plus_duration: 24, metrics: B } }, { sekarang: now, profil: { tipe_toko: 'Star+' } });
  assert.equal(o.star, true); assert.equal(o.level, 'MERAH'); assert.match(o.status_star, /\[cek: API ps_status_type 3\]/);
  ada(o, 'MERAH', /Chat Dibalas 50 gagal target/); ada(o, 'MERAH', /Penilaian Toko 4.1 gagal target/); tidak(o, /^Non-Star/);
  // Kode tak dikenal tanpa profil -> tetap ragu (B dinilai)
  const u = K.starGuard({ star: { ps_status_type: 5, metrics: B } }, { sekarang: now });
  assert.equal(u.star, true); assert.equal(u.level, 'MERAH'); assert.match(u.status_sumber, /tidak dikenal.*\[cek\]/);
  // Kode 0 + profil Non-Star -> Non-Star murni (progres, tanpa alarm pencabutan)
  const n = K.starGuard({ star: { ps_status_type: 0, metrics: B } }, { sekarang: now, profil: { tipe_toko: 'Non-Star' } });
  assert.equal(n.star, false); tidak(n, /gagal target/);
});

test('trenKesehatan: snapshot >= 7 hari, penilaian turun >= 0,1 / chat turun >= 5 pp = KUNING + proyeksi [perkiraan]', () => {
  const D = (r, c) => ({ star: landing({ metrics: [sm('crr', 2, '≥ 55.00%', c * 1000, 100000, 3), sm('shop_rating', 2, '≥ 4.30', r * 100000, 100000, 2)] }) });
  const tr = K.trenKesehatan({ data: D(4.56, 81), waktu: T('2026-12-11T09:00:00+07:00') }, { data: D(4.79, 90), waktu: T('2026-12-04T09:00:00+07:00') });
  assert.equal(tr.level, 'KUNING');
  ada(tr, 'KUNING', /^Penilaian toko turun 4,79 → 4,56 \(-0,23 dalam 7 hari\)\. \[perkiraan\] linear: ±4,33 7 hari lagi; menyentuh batas 4,30 dalam ±8 hari/);
  ada(tr, 'KUNING', /^Chat Dibalas turun 90% → 81% \(-9 pp dalam 7 hari\)\. \[perkiraan\]/);
  const stabil = K.trenKesehatan({ data: D(4.75, 88), waktu: T('2026-12-11T09:00:00+07:00') }, { data: D(4.79, 90), waktu: T('2026-12-04T09:00:00+07:00') });
  assert.equal(stabil.level, 'HIJAU'); assert.equal(stabil.alasan.length, 0);
  assert.equal(K.trenKesehatan({ data: D(4.5, 80), waktu: T('2026-12-11T09:00:00+07:00') }, { data: D(4.9, 95), waktu: T('2026-12-08T09:00:00+07:00') }), null); // < 7 hari
  // Sumber berbeda (kini Star B, lalu Kesehatan Toko saja) -> tidak dibandingkan, catatan [cek], tanpa KUNING palsu
  const tokoSaja = { data: { metric_list: [] }, waktu: T('2026-12-04T09:00:00+07:00') };
  const A = K.angkaTren(D(4.56, 81)); assert.equal(A.star.rating, 4.56); assert.equal(A.toko.rating, null);
  const P = K.angkaTren(tokoSaja.data); P.toko.rating = 4.9; P.toko.chat = 95;
  const campur = K.trenKesehatan({ data: D(4.56, 81), waktu: T('2026-12-11T09:00:00+07:00') }, tokoSaja);
  assert.equal(campur.rating, null); assert.equal(campur.alasan.length, 0);
});

test('nilaiChat: target B/C tambahan masuk daftar pulih tanpa mengubah alarm; nilaiRating: nama produk', () => {
  const o = K.nilaiChat({ performa: { total_enquiry: 100, total_responded_rate: 0.81 } }, { tambahanPulih: [85, 55] });
  assert.deepEqual(Object.keys(o.pulih).map(Number).sort((a, b) => b - a), [85, 70, 60, 55]);
  assert.equal(o.pulih[85], K.pulihChat(81, 100, 85)); assert.equal(o.level, 'HIJAU');
  const r = K.nilaiRating({ buruk: [{ product_id: '7', bintang: 1, dibalas: false }] }, { namaProduk: { 7: 'Casing' } });
  assert.deepEqual(r.per_produk[0], { product_id: '7', nama: 'Casing', belum_dibalas: 1 });
});

// ---------------- iklan ----------------
const profilMall = { program: { mall: true, gox: true }, produk: [{ item_id: 1, model_id: 10, harga: 89000, qty: 1, admin: 10, gox_grup: 'D', ukuran: 'biasa', hpp: 41000 }] };

test('tanggalHitung & petaBep: periode melewati GOX Mall 2027-01-01 -> BEP tertinggi + catatan; periode sebelum -> satu tanggal', () => {
  const tg = I.tanggalHitung('2026-12-11', '2027-01-31');
  assert.ok(tg.some(x => x.tanggal === f.T.gox.berlaku_mulai_mall && /GOX Mall/.test(x.label)));
  assert.ok(!I.tanggalHitung('2026-12-11', '2026-12-31').some(x => x.tanggal === f.T.gox.berlaku_mulai_mall));
  const sebelum = I.petaBep(profilMall, null, { mulai: '2026-12-11', akhir: '2026-12-31' })[1];
  const lintas = I.petaBep(profilMall, null, { mulai: '2026-12-11', akhir: '2027-01-31' })[1];
  const tak = I.petaBep(profilMall, null, { mulai: '2026-12-11', akhir: null })[1];
  assert.ok(lintas.efektif > sebelum.efektif, `${lintas.efektif} > ${sebelum.efektif}`);
  assert.equal(lintas.dipakai_tanggal, '2027-01-01'); assert.match(lintas.catatan_tarif, /2026-12-11 .* → 2027-01-01 .*tarif GOX Mall.*dipakai tertinggi/);
  assert.equal(tak.efektif, lintas.efektif);
  assert.equal(sebelum.catatan_tarif ?? null, null);
  // Non-Mall: GOX Non-Mall sudah berlaku 2026-12-01 -> tidak berubah
  const nm = I.petaBep({ ...profilMall, program: { gox: true } }, null, { mulai: '2026-12-11', akhir: '2027-01-31' })[1];
  assert.equal(nm.catatan_tarif, null);
});

test('preflight: BEP per periode kampanye, kolom ROAS 7 hari & serapan modal, bonus saldo WIB, ambang berhenti', () => {
  const kp = (id, akhir, over = {}) => ({ id, judul: 'P' + id, state: 'ongoing', mode: 'GMV Max ROAS', belajar: 'gmv-max', jenis: 'gmv-max', item_id: '1', modal_harian: 100000, modal_total: null,
    modal_tak_terbatas: false, mulai: S('2026-11-01T00:00:00+07:00'), akhir: S(akhir), periode_tak_terbatas: false, target_roas: 3.3, roas_bawah: 3.3, laporan: { biaya: 560000, roas: 3.1 }, ...over });
  const R = { tanggal: '2026-12-11', konfig: I.konfig(), kampanye: [kp('A', '2026-12-31T23:59:00+07:00'), kp('B', '2027-01-31T23:59:00+07:00')], saldo: { tersedia: 0 },
    bonus_saldo: [{ jumlah: 50000, kedaluwarsa: '2026-12-16T23:59:00+07:00' }, { jumlah: 10000, kedaluwarsa: '2026-12-01T23:59:00+07:00' }] };
  const petaKampanye = x => I.petaBep(profilMall, null, { mulai: '2026-12-11', akhir: x.id === 'A' ? '2026-12-31' : '2027-01-31' });
  const o = I.preflight(R, I.petaBep(profilMall, null), { hariIni: '2026-12-11', petaKampanye });
  const [a, b] = o.persetujuan;
  assert.ok(b.bep_efektif > a.bep_efektif);
  assert.equal(a.roas_7h, 3.1); assert.equal(a.serapan_modal_pct, 80); assert.match(a.berhenti, /jeda bila ROAS 7 hari < /);
  // B: target 3,3 < BEP sesudah 2027-01-01 -> BLOKIR; A: target di atas BEP tetapi ROAS aktual 3,2 < BEP -> peringatan rugi berjalan
  assert.ok(b.bep_efektif > 3.3 && a.bep_efektif < 3.3, `${a.bep_efektif} ${b.bep_efektif}`);
  assert.equal(o.status, 'BLOKIR'); assert.ok(o.blok.some(x => /Kampanye B .*ROAS bawah 3.3 < BEP efektif/.test(x)));
  assert.ok(o.peringatan.some(x => /Kampanye A .*ROAS aktual 7 hari 3.1 < BEP efektif/.test(x)));
  assert.ok(o.peringatan.some(x => /Kampanye B: BEP efektif berubah/.test(x)));
  assert.deepEqual(o.bonus_saldo.map(x => [x.kedaluwarsa_wib, x.sisa_hari]), [['2026-12-16 23:59 WIB', 5]]);
  assert.ok(o.peringatan.some(x => /Bonus saldo Rp50\.000 kedaluwarsa 2026-12-16 23:59 WIB \(5 hari lagi\)/.test(x)));
  assert.ok(!o.peringatan.some(x => /serapan modal/.test(x)));
  const R2 = { ...R, kampanye: [kp('C', '2026-12-31T23:59:00+07:00', { laporan: { biaya: 987000, roas: 4 } })] };
  const o2 = I.preflight(R2, I.petaBep(profilMall, null), { hariIni: '2026-12-11' });
  assert.equal(o2.persetujuan[0].serapan_modal_pct, 141); assert.ok(o2.peringatan.some(x => /Kampanye C .*serapan modal 141% \(> 100%\) \[cek\].*Surge/.test(x)));
});

test('rencanaModal: tangga <= 20%/hari (langkah Rp500), untung/hari di ROAS aktual/user/BEP, ambang berhenti; ubah --modal menyertakan rencana', () => {
  const bep = { bep: 3, efektif: 3.33 };
  const r = I.rencanaModal({ lama: 100000, target: 200000, bep, roasAktual: 5, roasUser: 8, hariIni: '2026-12-11' });
  assert.deepEqual(r.tangga.map(t => t.modal), [120000, 144000, 172500, 200000]);
  assert.ok(r.tangga.every((t, i) => t.modal <= (i ? r.tangga[i - 1].modal : 100000) * 1.2 + 1e-9));
  // Langkah berjarak 3 hari (tiap langkah dinilai >= 3 hari); setelan sudah diubah hari ini -> mulai besok.
  assert.deepEqual(r.tangga.map(t => t.tanggal), ['2026-12-11', '2026-12-14', '2026-12-17', '2026-12-20']); assert.equal(r.hari_total, 10);
  assert.equal(I.rencanaModal({ lama: 100000, target: 200000, hariIni: '2026-12-11', terakhirUbah: '2026-12-11' }).tangga[0].tanggal, '2026-12-12');
  const sk0 = r.skenario.find(z => z.nama === 'ROAS dari user'); assert.match(sk0.catatan, /\[cek\]/); assert.match(sk0.label_target, /\[perkiraan\] optimistis/);
  assert.equal(r.skenario.find(z => /BEP/.test(z.nama)).label_target, null);
  const sk = Object.fromEntries(r.skenario.map(z => [z.nama, z]));
  assert.equal(sk['BEP efektif (impas)'].untung_per_hari_target, 0);
  assert.equal(sk['ROAS aktual 7 hari'].untung_per_hari_target, Math.round(200000 * 1.11 * (5 / 3.33 - 1)));
  assert.ok(sk['ROAS dari user'].untung_per_hari_target > sk['ROAS aktual 7 hari'].untung_per_hari_target);
  assert.ok(r.berhenti.some(x => /ROAS 3 hari terakhir < 3.33/.test(x)) && r.berhenti.some(x => /ROAS marjinal/.test(x)));
  const turun = I.rencanaModal({ lama: 200000, target: 100000, min: 100000, bep });
  assert.deepEqual(turun.tangga.map(t => t.modal), [160000, 128000, 102500, 100000]); assert.equal(turun.arah, 'turun');
  assert.ok(turun.skenario.every(z => z.label_target == null));
  assert.match(I.rencanaModal({ lama: 100000, target: 150000 }).berhenti[0], /BEP tidak diketahui/);
  const kp = { mulai: S('2026-11-01T00:00:00+07:00'), belajar: 'gmv-max', jenis: 'gmv-max', modal_harian: 100000, item_id: '1', laporan: { roas: 5 } };
  const u = I.ubah({ kampanye: kp, modal: 200000, bep }, undefined, now);
  assert.equal(u.keputusan, 'TOLAK'); assert.equal(u.rencana_modal.hari, 4); assert.equal(u.rencana_modal.skenario[0].roas, 5);
});

test('modal & normJenis: alias gmv_max diterima', () => {
  assert.equal(I.normJenis('GMV_MAX'), 'gmv-max');
  assert.deepEqual(I.modal({ jenis: 'gmv_max' }), I.modal({ jenis: 'gmv-max' }));
});

// ---------------- CLI pada data sintetis (tanpa browser) ----------------
const ROOT = path.resolve(__dirname, '../../../../..'), SINTETIS = path.join(ROOT, 'research/eval/toko-sintetis');
const fs = require('fs');
const jalan = (skrip, args) => {
  try { return { out: execFileSync(process.execPath, [path.join(__dirname, '..', skrip), ...args], { cwd: ROOT, env: { ...process.env, SHOPEE_DATA_DIR: SINTETIS }, encoding: 'utf8' }), kode: 0 }; }
  catch (e) { return { out: String(e.stdout || '') + String(e.stderr || ''), kode: e.status }; }
};
const adaSintetis = fs.existsSync(path.join(SINTETIS, '2000001'));

test('CLI: retur --file sintetis memecah refund & menandai akar masalah; hemat-gox tanpa fss_program bukan error; rating --file tanpa --shop', { skip: !adaSintetis && 'data sintetis tidak ada' }, () => {
  const r = jalan('operasional.js', ['retur', '--file', path.join(SINTETIS, '2000001/retur/2026-12-11.json'), '--sekarang', '2026-12-11T09:00', '--json']);
  const o = JSON.parse(r.out);
  assert.equal(r.kode, 2); assert.ok(o.refund.sudah_direfund > 0 && o.refund.pembatalan > 0);
  assert.ok(o.alasan.some(x => x.level === 'MERAH' && /Akar masalah/.test(x.teks)));
  const h = jalan('iklan.js', ['hemat-gox', '--shop', '2000002']);
  assert.equal(h.kode, 0, h.out); assert.match(h.out, /tidak memuat Program Hemat Biaya Layanan GOX/);
  const rt = jalan('kesehatan.js', ['rating', '--file', path.join(SINTETIS, '2000005/rating/2026-12-11.json'), '--json']);
  const ro = JSON.parse(rt.out);
  assert.equal(ro.target_b, 4.3); assert.equal(ro.target_b_asal, 'default 4,3 [cek]'); assert.equal(ro.catatan_target, null);
  const st = jalan('kesehatan.js', ['star', '--shop', '2000005', '--json']);
  const so = JSON.parse(st.out);
  assert.match(so.status_star, /^Star \(menuju Star\+\)/); assert.ok(so.tren && so.alasan.some(x => /\[perkiraan\]/.test(x.teks)));
});
