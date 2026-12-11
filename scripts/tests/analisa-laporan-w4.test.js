// Uji gelombang 4: lib-analisa (chat/rating per tipe, kata terlarang, BPOM, beda, metrik 42/43, kampanye eligible, Promo Toko),
// next-actions (gabung topik/item, tahap nol disematkan, KPI+stok 0, harga vs kampanye, TERLAMBAT, label), laporan (agenda per
// tipe/VIP/rating/tahap, --tanpa-tulis, header), insight (Pembeli Terpilih, promo berakhir, KPI dua periode).
// Data karangan (shop_id 1000011.., nama "Contoh"); tidak membuka browser.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const A = require('../lib-analisa');
const NA = require('../next-actions');
const LP = require('../laporan');
const I = require('../insight');
const K = require('../kampanye');
const FX = require('./fixtures/snapshot-sintetis.json');

const NOW = Date.parse('2026-12-11T10:00:00+07:00'), now = NOW / 1000, HARI = 86400;
const salin = o => JSON.parse(JSON.stringify(o));
const prod = (id, nama, kat, harga, o = {}) => ({ id, nama, kategori: kat, create_time: now - 400 * HARI, harga_min: harga, harga_max: harga, ada_diskon: false, stok: 50, terjual_total: 100,
  bulky: false, grosir: true, paket: true, kombo: false, ssp: false, komisi_ams: false, min_beli: 1, kondisi: 1, foto: 9, video: 1, atribut: 5,
  models: [{ id: id * 10, nama: '', harga, harga_promo: 0, stok: 50, terjual_total: 100, bulky: false }], p30: { penjualan: harga * 10, unit: 10, pesanan: 10, pengunjung: 300, konversi: 0.03 }, ...o });
function snap(o = {}) {
  const S = { ...salin(FX), tanggal: '2026-12-11', diambil: '2026-12-11T09:00:00+07:00', schema_version: 2, pesanan: { perlu_dikirim: 0 }, kampanye: [],
    promo: { berakhir: [], voucher_aktif: [], paket_aktif: ['Paket A'], kombo_aktif: 0, voucher_ikuti_toko: 1, flash_sale_toko: 0, diskon_aktif: 1 } };
  S.toko = { shop_id: 1000021, nama: 'Toko Uji Contoh', official_shop: false, region: 'ID', is_new_shop: false };
  S.produk = [prod(501, 'Kaos Polos Katun Combed 30s Pria Wanita Contoh Hitam', 'Pakaian Pria > Atasan > Kaos', 45000)];
  S.tren = { d30: { penjualan: 4500000, pesanan: 60, unit: 70, pembeli: 50, pengunjung: 5000 }, d7: { penjualan: 1000000, pesanan: 14, pembeli: 12, pengunjung: 1200 }, d7_sebelumnya: { penjualan: 1000000, pesanan: 14, pembeli: 12, pengunjung: 1200 }, hari_tanpa_pesanan_7: 0 };
  S.kesehatan = { ...S.kesehatan, status_star_ps: 0, chat_dibalas: { nilai: 95, target: 70, lulus: true }, rating: 4.8, rating_target: 4.5 };
  return Object.assign(S, o);
}
const chatData = (total, rate, backlog) => ({ performa: { total_enquiry: total, total_responded_rate: rate, chat_responded_rate: rate }, belum_dibalas: { total: backlog, waktu: [] } });

// ---------------- lib-analisa ----------------
test('chat: Non-Star / toko nol / chat < 20 -> KUNING "Kesehatan Toko (target 70%)", Star -> MERAH di bawah batas pertahanan; proyeksi dua angka', () => {
  const S = snap(); S.kesehatan.chat_dibalas = { nilai: 50, target: 70, lulus: false };
  const non = A.nilai(S, { ...A.buatProfil(S), tipe_toko: 'Non-Star' }, { sekarang: NOW, chat: chatData(100, 0.5, 7) });
  const t = non.temuan.find(x => /Chat dibalas/.test(x.teks));
  assert.equal(t.lvl, 'KUNING'); assert.match(t.teks, /Kesehatan Toko \(target 70%\)/); assert.doesNotMatch(t.teks, /syarat Star/);
  assert.match(t.teks, /backlog 7 chat belum dibalas/); assert.match(t.teks, /lalu 67 chat baru berturut dibalas untuk 70%/); // ceil((70-50)/0,3)
  const star = A.nilai(S, { ...A.buatProfil(S), tipe_toko: 'Star' }, { sekarang: NOW, chat: chatData(100, 0.5, 7) });
  assert.equal(star.temuan.find(x => /Chat dibalas/.test(x.teks)).lvl, 'MERAH');
  assert.match(star.temuan.find(x => /Chat dibalas/.test(x.teks)).teks, /pertahanan Star 55% TERLEWATI/);
  const kecil = A.nilai(S, { ...A.buatProfil(S), tipe_toko: 'Star' }, { sekarang: NOW, chat: chatData(8, 0.5, 1) });
  assert.equal(kecil.temuan.find(x => /Chat dibalas/.test(x.teks)).lvl, 'KUNING'); // sampel kecil
  // Star di atas batas pertahanan tapi < 70%: KUNING
  S.kesehatan.chat_dibalas = { nilai: 60, target: 70, lulus: false };
  assert.equal(A.nilai(S, { ...A.buatProfil(S), tipe_toko: 'Star' }, { sekarang: NOW, chat: chatData(100, 0.6, 0) }).temuan.find(x => /Chat dibalas/.test(x.teks)).lvl, 'KUNING');
});

test('proyeksiChat & ambangTipe satu sumber', () => {
  const p = A.proyeksiChat(chatData(100, 0.5, 7), 70);
  assert.deepEqual([p.backlog, p.perlu, p.total], [7, require('../kesehatan').pulihChat(50, 100, 70), 100]);
  assert.equal(A.ambangTipe('Star').chat, 55); assert.equal(A.ambangTipe('Star+').rating, 4.4); assert.equal(A.ambangTipe('Non-Star').chat, 70);
});

test('kata terlarang: semua dilaporkan, "Rasa Original" dikecualikan; BPOM untuk kecantikan/pangan', () => {
  assert.deepEqual(A.kataTerlarang('PROMO Serum ORI 100% Asli Termurah promo'), ['PROMO', 'ORI', '100% Asli', 'Termurah']);
  assert.deepEqual(A.kataTerlarang('Keripik Singkong Rasa Original 250 gr Contoh'), []);
  assert.deepEqual(A.kataTerlarang('Kaos Original Contoh'), ['Original']);
  const q = A.kualitasListing(prod(1, 'PROMO Serum Wajah ORI 100% Asli Contoh Brightening 20 ml', 'Perawatan & Kecantikan > Perawatan Wajah > Serum', 50000));
  assert.ok(q.masalah.some(m => /"PROMO", "ORI", "100% Asli"/.test(m)));
  const S = snap({ produk: [prod(601, 'Serum Wajah Niacinamide 20 ml Contoh Kilau Brightening', 'Perawatan & Kecantikan > Perawatan Wajah > Serum & Essence Wajah', 60000)] });
  assert.ok(A.nilai(S, null, { sekarang: NOW }).temuan.some(t => t.lvl === 'KUNING' && /BPOM\/PIRT/.test(t.teks) && /kategori\.md/.test(t.teks)));
  assert.ok(!A.nilai(snap(), null, { sekarang: NOW }).temuan.some(t => /BPOM/.test(t.teks))); // kaos: tidak perlu izin edar
});

test('laporan analisa: "Isi target" hanya bila ada target kosong; kolom Eligible kampanye; Promo Toko ditandai', () => {
  const S = snap({ kampanye: [{ nama: 'Kampanye Contoh A', mulai: now + 5 * HARI, selesai: now + 6 * HARI, tutup_nominasi: now + 2 * HARI, tutup_terakhir: now + 2 * HARI, eligible: false, alasan: 'rating toko kurang' },
    { nama: 'Kampanye Contoh B', mulai: now + 8 * HARI, selesai: now + 9 * HARI, tutup_nominasi: now + 4 * HARI, tutup_terakhir: now + 4 * HARI, eligible: true }] });
  S.promo.aktif = [{ jenis: 'promo_toko', item_ids: [501] }];
  const prof = A.buatProfil(S);
  const kosong = A.nilai(S, prof, { sekarang: NOW }).laporan_md;
  assert.match(kosong, /Isi `target`/);
  prof.produk.forEach(r => { r.target = 20000; });
  const isi = A.nilai(S, prof, { sekarang: NOW }).laporan_md;
  assert.doesNotMatch(isi, /Isi `target`/);
  assert.match(isi, /\| Eligible \|/); assert.match(isi, /\| tidak: rating toko kurang \|/); assert.match(isi, /Kampanye Contoh B .*\| ya \|/);
  assert.match(isi, /ikut Promo Toko/); assert.match(isi, /\(Promo Toko\) \|/);
});

test('beda: rating & ulasan baik, product_id -> nama, promo berakhir sejak <tgl> tanpa pengganti', () => {
  const lama = snap({ tanggal: '2026-12-04', diambil: '2026-12-04T09:00:00+07:00' }), baru = snap();
  lama.kesehatan = { ...lama.kesehatan, rating: 4.79, good_rating_rate: 0.92 }; baru.kesehatan = { ...baru.kesehatan, rating: 4.56, good_rating_rate: 0.86 };
  lama.promo.berakhir = [{ jenis: 'voucher', nama: 'Voucher Contoh Desember', mulai: now - 20 * HARI, selesai: now - 4 * HARI }, { jenis: 'paket', nama: 'Paket Contoh', mulai: now - 20 * HARI, selesai: now - 2 * HARI }];
  baru.promo.berakhir = [{ jenis: 'paket', nama: 'Paket Contoh Baru', mulai: now - HARI, selesai: now + 30 * HARI }];
  baru.produk.push({ ...prod(777, 'Produk Baru Contoh Tujuh Tujuh Tujuh Kaos', 'Pakaian Pria > Atasan > Kaos', 30000), nama: undefined });
  lama.produk.push({ ...prod(777, 'Produk Baru Contoh Tujuh Tujuh Tujuh Kaos', 'Pakaian Pria > Atasan > Kaos', 30000), stok: 0 });
  const d = A.beda(lama, baru, NOW);
  assert.ok(d.includes('Rating toko 4.79 → 4.56 (turun)'));
  assert.ok(d.some(x => /Ulasan baik 92,00% → 86,00%/.test(x)));
  assert.ok(d.includes('voucher "Voucher Contoh Desember" berakhir sejak 2026-12-07 tanpa pengganti'));
  assert.ok(!d.some(x => /Paket Contoh" berakhir/.test(x)), 'paket punya pengganti');
  assert.ok(d.some(x => /^"Produk Baru Contoh Tujuh Tujuh Tujuh Kaos": stok 0 → 50/.test(x)), d.join('\n'));
});

test('metrik 42/43 gagal -> KUNING dengan alasan retur teratas', () => {
  const S = snap(); S.kesehatan.metrik_gagal_detail = [{ id: 43, nilai: '7.40', target: '5' }];
  const t = A.nilai(S, null, { sekarang: NOW, retur: { per_alasan: [['Ukuran tidak sesuai deskripsi', 7], ['Warna beda', 2]] } }).temuan.find(x => /Tingkat Pengembalian/.test(x.teks));
  assert.equal(t.lvl, 'KUNING'); assert.match(t.teks, /7,40% melewati batas 5%.*"Ukuran tidak sesuai deskripsi" 7×/);
  assert.match(A.nilai(S, null, { sekarang: NOW }).temuan.find(x => /Tingkat Pengembalian/.test(x.teks)).teks, /operasional\.js retur/);
});

// ---------------- next-actions ----------------
const kes = ({ nfr = 2.3, retur43 = null } = {}) => ({
  configs: [{ metric_id: 3, metric_config: { name_key: 'NON_FULFILLMENT_RATE', cmp_op: 'lt' } }, { metric_id: 43, metric_config: { name_key: 'RETURN_REFUND_RATE', cmp_op: 'lt' } }],
  metric_list: [{ metric_id: 3, display_value: nfr, target_value: 10, metric_tag: ['point'] }, ...(retur43 != null ? [{ metric_id: 43, display_value: retur43, target_value: 5, compare_result: false }] : [])],
  poin: { total_point: 1 }, star: {} });

test('next-actions: satu aksi chat (topik), proyeksi + pulih --target; label tanpa dobel; izin baca-saja', () => {
  const S = snap(); S.kesehatan.chat_dibalas = { nilai: 60, target: 70, lulus: false };
  const chat = { ...chatData(100, 0.6, 5), ai: { status: 0, faq_pending: 2 } };
  const D = { shop: '1000021', profil: { ...A.buatProfil(S), tipe_toko: 'Non-Star' }, area: { snapshots: { S, tanggal: '2026-12-11' }, kesehatan: { S: { data: kes() }, tanggal: '2026-12-11' }, chat: { S: { data: chat }, tanggal: '2026-12-11' } } };
  const o = NA.aturan(D, { sekarang: NOW });
  const ch = o.aksi.filter(x => x.topik === 'chat');
  assert.equal(ch.length, 1, ch.map(x => x.judul).join('\n'));
  assert.match(ch[0].judul, /Proyeksi: backlog 5 chat belum dibalas \+ 34 chat baru berturut dibalas untuk 70%/);
  assert.match(ch[0].judul, /Terkait: .*FAQ AI/);
  assert.match(ch[0].perintah, /pulih --dibalas 60 --total 100 --target 70$/);
  const t = NA.teks(o, { maks: 30 });
  assert.doesNotMatch(t, /GRATIS · GRATIS/); assert.match(t, /\*\*\[KESEHATAN · GRATIS\]\*\*/);
  assert.match(NA.teks({ aksi: [{ tingkat: 'GRATIS', biaya: 'GRATIS', level: 'KUNING', judul: 'x', skor: 1 }], belum: [] }), /\*\*\[GRATIS\]\*\* x/);
  assert.equal(NA.izinDari('Ada 3 sesi kampanye: jangan naikkan harga SKU itu'), false);
  assert.equal(NA.izinDari('2 kasus menunggu: tanggapi di Pengembalian'), true);
});

test('next-actions: tahap nol disematkan #1-2, Pembeli Terpilih tidak disarankan', () => {
  const S = snap({ toko: { shop_id: 1000022, nama: 'Toko Baru Contoh', official_shop: false, is_new_shop: true } });
  S.produk = [prod(701, 'Tumbler Stainless 500ml Contoh Anti Bocor Varian Satu', 'Perlengkapan Rumah > Peralatan Dapur > Botol Minum', 59000, { create_time: now - 10 * HARI, p30: { penjualan: 0, unit: 0, pesanan: 0, pengunjung: 40, konversi: 0 } })];
  S.tren = { d30: { penjualan: 0, pesanan: 0, unit: 0, pembeli: 0, pengunjung: 120 }, d7: { penjualan: 0, pesanan: 0, pembeli: 0, pengunjung: 50 }, d7_sebelumnya: { penjualan: 0, pesanan: 0, pembeli: 0, pengunjung: 70 }, hari_tanpa_pesanan_7: 7 };
  const stok0 = prod(702, 'Botol Minum Kaca Contoh 600ml Tutup Bambu Varian Dua', 'Perlengkapan Rumah > Peralatan Dapur > Botol Minum', 49000, { stok: 0, create_time: now - 10 * HARI });
  S.produk.push(stok0);
  const promo = { diskon: { discounts: [] }, voucher: { voucher_list: [] }, ikuti: { follow_prize_list: [] }, fs: { flash_sale_list: [] }, fs_syarat: { failed_shops: [] }, crm: {} };
  const o = NA.aturan({ shop: '1000022', profil: A.buatProfil(S), area: { snapshots: { S, tanggal: '2026-12-11' }, 'promo-audit': { S: { data: promo }, tanggal: '2026-12-11' } } }, { sekarang: NOW });
  assert.match(o.aksi[0].judul, /^Toko tahap nol/); assert.match(o.aksi[1].judul, /^Pesanan pertama/);
  assert.ok(o.aksi.some(x => x.level === 'MERAH' && /Stok 0/.test(x.judul)) && o.aksi.findIndex(x => x.level === 'MERAH') === 2);
  assert.ok(!o.aksi.some(x => /Pembeli Terpilih/.test(x.judul)));
});

test('next-actions: KPI penjualan MERAH + stok 0 porsi besar -> satu aksi omzet hilang; risiko NFR; harga per item & vs kampanye', () => {
  const lalu = snap({ tanggal: '2026-12-04', diambil: '2026-12-04T09:00:00+07:00' }), S = snap();
  const besar = (stok, o = {}) => prod(801, 'Casing HP Silikon Bening Contoh Anti Kuning Model A', 'Handphone & Aksesoris > Aksesoris > Casing', 25000,
    { stok, p30: { penjualan: 3000000, unit: 120, pesanan: 110, pengunjung: 3000, konversi: 0.04 }, models: [{ id: 8010, nama: '', harga: 25000, harga_promo: 0, stok, terjual_total: 100, bulky: false }], ...o });
  lalu.produk = [besar(12), prod(802, 'Kabel Data USB-C Contoh 1 Meter Fast Charging', 'Handphone & Aksesoris > Aksesoris > Kabel', 20000)];
  // produk 802 punya 2 variasi -> 2 baris harga di bawah target untuk item yang sama
  const kabel = prod(802, 'Kabel Data USB-C Contoh 1 Meter Fast Charging', 'Handphone & Aksesoris > Aksesoris > Kabel', 20000,
    { models: [{ id: 8021, nama: '1m', harga: 20000, harga_promo: 0, stok: 50, terjual_total: 50, bulky: false }, { id: 8022, nama: '2m', harga: 20000, harga_promo: 0, stok: 50, terjual_total: 50, bulky: false }] });
  S.produk = [besar(0), kabel];
  const profil = A.buatProfil(S); profil.tipe_toko = 'Star'; profil.produk.forEach(r => { r.target = r.item_id === 802 ? 30000 : 10000; });
  const kpi = m => ({ periode: 'past7days', metrik: { shop_uv: { value: m[0], chain_ratio: m[2] }, confirmed_orders: { value: m[1], chain_ratio: m[3] }, confirmed_gmv: { value: m[1] * 25000, chain_ratio: m[3] } } });
  const ses = K.normSesi({ session_id: '9101', session_name: 'Kampanye Contoh / Produk Nominasi', campaign_id: '3101', big_campaign_id: '2101', session_type: 2, nomination_start_time: now - 10 * HARI,
    nomination_end_time: now + 10 * HARI, session_start_time: now + 12 * HARI, session_end_time: now + 13 * HARI, status: 1, actions: 2, is_eligible: true, ineligible_reason: '', statistics: {},
    mechanic_label: { id: 1, name: 'Produk Nominasi' }, description: 'Diskon ditanggung penjual.' });
  const D = { shop: '1000023', profil, area: {
    snapshots: { S, lalu, tanggal: '2026-12-11' }, kesehatan: { S: { data: kes({ nfr: 2 }) }, tanggal: '2026-12-11' },
    kpi: { S: { data: kpi([5640, 341, -0.38, -0.45]) }, lalu: { data: kpi([9100, 612, 0.02, 0.02]) }, tanggal: '2026-12-11' },
    kampanye: { S: { data: { count: {}, kampanye: [], sesi: [ses] } }, tanggal: '2026-12-11' } } };
  const o = NA.aturan(D, { sekarang: NOW });
  const akar = o.aksi.find(x => x.jenis === 'stok0-kpi');
  assert.ok(akar, o.aksi.map(x => x.judul).join('\n'));
  assert.match(akar.judul, /^Penjualan turun 44%: \d+% omzet 30 hari dari SKU stok 0 \("Casing HP Silikon/);
  // stok lama 12, laju 4/hari -> habis ±3 hari setelah 4-12; 7 hari jarak -> 4 hari kosong; 3.000.000/30 × 4 = Rp400.000
  assert.match(akar.judul, /kehilangan penjualan ±Rp400\.000 \(penjualan 30 hari ÷ 30 × 4 hari kosong\)/);
  assert.match(akar.judul, /Risiko: NFR 2%, poin aktif 1 .*±2 pembatalan lagi minggu ini → NFR ≥10% = 1 poin/); // ceil(10%×14 − 2%×14)
  assert.ok(o.aksi.indexOf(akar) < 5, 'masuk 5 besar');
  assert.ok(!o.aksi.some(x => x.sumber === 'kpi' && /^Penjualan turun/.test(x.judul)), 'KPI tidak dobel');
  const harga = o.aksi.filter(x => x.jenis === 'harga');
  assert.equal(harga.length, 1);
  assert.match(harga[0].judul, /^Tanya dulu: ikut kampanye ≤30 hari \(1 sesi\)\? Harga di bawah target: "Kabel Data USB-C Contoh 1 Meter Fast Charging" 2 variasi .*naikkan semua variasi \(1m, 2m\)/);
  assert.equal(harga[0].level, 'MERAH'); // verdict TOLAK (bersih jauh di bawah target) tetap MERAH, hanya diberi catatan tanya
  assert.ok(o.aksi.some(x => /Pesanan turun lebih dalam dari pengunjung/.test(x.judul)));
});

test('next-actions: harga vs kampanye hanya untuk SKU bentrok; TAHAN -> KUNING, TOLAK tetap MERAH', () => {
  const x = (id, lv, judul) => ({ tingkat: 'MARGIN', level: lv, judul, jenis: 'harga', item_id: id, dampak: lv === 'MERAH' ? 5 : 3, yakin: 1, usaha: 1 });
  const out = [x(1, 'MERAH', 'Harga di bawah target: "A" bersih Rp1 < Rp2 → naikkan ke Rp3.'), x(2, 'KUNING', 'Harga di bawah target: "B" bersih Rp1 < Rp2 → naikkan ke Rp3.'),
    x(3, 'KUNING', 'Harga di bawah target: "C" bersih Rp1 < Rp2 → naikkan ke Rp3.'), x(4, 'MERAH', 'Harga di bawah target: "D" bersih Rp1 < Rp2 → naikkan ke Rp3.')];
  const produk = [{ id: 1, stok: 50 }, { id: 2, stok: 50 }, { id: 3, stok: 2 }, { id: 4, stok: 2 }];
  NA.pascaAturan(out, { sekarang: NOW, kampanye30: 1, sesi30: [{ stok_min: 10 }], nominasiItem: new Set(['4']), produk });
  const by = id => out.find(y => y.item_id === id);
  assert.equal(by(1).level, 'MERAH'); assert.equal(by(1).bentrok_kampanye, 1);   // eligible, TOLAK -> tetap MERAH
  assert.equal(by(2).level, 'KUNING'); assert.equal(by(2).bentrok_kampanye, 1);  // eligible, TAHAN
  assert.equal(by(3).bentrok_kampanye, undefined);                               // stok < stok min sesi: tidak bentrok
  assert.equal(by(4).level, 'MERAH'); assert.equal(by(4).bentrok_kampanye, 1);   // di Nominasi Pintar
  assert.match(NA.urutkan(out, NOW).find(y => y.item_id === 1).judul, /^Tanya dulu: ikut kampanye/);
  assert.doesNotMatch(NA.urutkan(out, NOW).find(y => y.item_id === 3).judul, /Tanya dulu/);
});

test('next-actions: aksi banding Star tidak tertelan topik chat', () => {
  const banding = 'Hanya Chat Dibalas yang gagal: sarankan USER mengajukan banding Star sebelum 2026-12-11 14:00.';
  assert.equal(NA.topikDari('KESEHATAN', banding), null);
  assert.equal(NA.topikDari('KESEHATAN', 'Chat Dibalas 50% < 55%.'), 'chat');
  const a = (judul, menu) => ({ tingkat: 'KESEHATAN', level: 'MERAH', judul, menu, topik: NA.topikDari('KESEHATAN', judul), dampak: 5, yakin: 1, usaha: 1 });
  const o = NA.urutkan([a(banding, NA.MENU.banding), a('Chat Dibalas 50% < 55%.', NA.MENU.chat)], NOW);
  assert.equal(o.length, 2); assert.ok(o.some(x => x.menu === NA.MENU.banding && /banding Star/.test(x.judul)));
});

test('next-actions: risiko NFR — sudah >=10% tidak "±1 lagi"; 2 poin hanya bila >=30 pesanan tak terselesaikan', () => {
  const s0 = () => [{ tingkat: 'STOK', level: 'MERAH', jenis: 'stok0', item_id: 1, judul: 'Stok 0 tapi live: "A".', dampak: 6 }];
  let out = s0(); NA.pascaAturan(out, { sekarang: NOW, nfr: 12, poin: 0, pesanan7: 40, produk: [] });
  assert.match(out[0].judul, /NFR sudah ≥10% → 1 poin/); assert.doesNotMatch(out[0].judul, /±\d+ pembatalan lagi/);
  out = s0(); NA.pascaAturan(out, { sekarang: NOW, nfr: 2, poin: 0, pesanan7: 100, produk: [] });
  assert.match(out[0].judul, /±8 pembatalan lagi minggu ini → NFR ≥10% = 1 poin/); // 10 tak terselesaikan < 30
  out = s0(); NA.pascaAturan(out, { sekarang: NOW, nfr: 2, poin: 0, pesanan7: 400, produk: [] });
  assert.match(out[0].judul, /= 2 poin \[cek/);
});

test('next-actions: tahap calon (profil) disematkan #1', () => {
  const o = NA.aturan({ shop: '1000027', profil: { tahap: 'calon', produk: [] }, area: {} }, { sekarang: NOW });
  assert.match(o.aksi[0].judul, /^Calon penjual: konsultasi toko-baru\.md §2/); assert.equal(o.tahap, 'calon');
});

test('lib-analisa: beda tanpa Flash Sale Toko; BPOM tidak untuk alat kesehatan/beras/makanan hewan; metrik 42 bukan alasan retur', () => {
  const lama = snap({ tanggal: '2026-12-04', diambil: '2026-12-04T09:00:00+07:00' }), baru = snap();
  lama.promo.berakhir = [{ jenis: 'flash_sale', nama: null, mulai: now - 3 * HARI, selesai: now - 2 * HARI }];
  assert.ok(!A.beda(lama, baru, NOW).some(x => /flash_sale/.test(x)));
  assert.equal(A.perluIzinEdar('Kesehatan > Alat Kesehatan > Termometer'), false);
  assert.equal(A.perluIzinEdar('Makanan & Minuman > Bahan Pokok > Beras'), false);
  assert.equal(A.perluIzinEdar('Perlengkapan Hewan > Makanan Hewan > Makanan Kucing'), false);
  assert.equal(A.perluIzinEdar('Makanan & Minuman > Makanan Ringan > Keripik'), true);
  assert.equal(A.perluIzinEdar('Kesehatan > Suplemen Makanan > Vitamin'), true);
  const t42 = A.metrikRetur({ id: 42, nilai: 6, target: 5 }, { per_alasan: [['Ukuran salah', 3]] });
  assert.match(t42, /stok kosong atau telat atur kirim/); assert.doesNotMatch(t42, /alasan retur/);
  assert.match(A.metrikRetur({ id: 43, nilai: 6, target: 5 }, { per_alasan: [['–', 5], ['Barang rusak', 2]] }), /"Barang rusak" 2×/);
  assert.match(A.metrikRetur({ id: 43, nilai: 6, target: 5 }, { per_alasan: [['–', 5]] }), /jalankan operasional\.js retur/);
});

test('lib-analisa: tanpa opsi, data chat & kampanye dibaca dari shopee-data (dua angka chat, sampel kecil, Eligible per sesi)', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'w4b-')), lama = process.env.SHOPEE_DATA_DIR;
  try {
    const S = snap({ kampanye: [{ nama: 'Kampanye Contoh C', mulai: now + 5 * HARI, selesai: now + 6 * HARI, tutup_nominasi: now + 2 * HARI, tutup_terakhir: now + 2 * HARI },
      { nama: 'Kampanye Contoh D', mulai: now + 5 * HARI, selesai: now + 6 * HARI, tutup_nominasi: now + 3 * HARI, tutup_terakhir: now + 3 * HARI }] });
    S.kesehatan.chat_dibalas = { nilai: 50, target: 70, lulus: false };
    const prof = { ...A.buatProfil(S), tipe_toko: 'Star' };
    // tanpa data pendamping: kolom Eligible disembunyikan + petunjuk; chat Star di bawah 55% = MERAH dengan petunjuk jumlah chat
    process.env.SHOPEE_DATA_DIR = base;
    const r0 = A.nilai(S, prof, { sekarang: NOW });
    assert.doesNotMatch(r0.laporan_md, /\| Eligible \|/); assert.match(r0.laporan_md, /kampanye\.js kolektor/);
    assert.match(r0.temuan.find(x => /Chat dibalas/.test(x.teks)).teks, /jumlah chat tidak diketahui/);
    const root = path.join(base, String(S.toko.shop_id));
    fs.mkdirSync(path.join(root, 'chat'), { recursive: true }); fs.mkdirSync(path.join(root, 'kampanye'), { recursive: true });
    fs.writeFileSync(path.join(root, 'chat', '2026-12-11.json'), JSON.stringify({ data: chatData(8, 0.5, 2) }));
    fs.writeFileSync(path.join(root, 'kampanye', '2026-12-11.json'), JSON.stringify({ data: { sesi: [{ kampanye: 'Kampanye Contoh C', eligible: false, alasan: 'rating toko kurang' }, { kampanye: 'Kampanye Contoh D', eligible: true }] } }));
    const r = A.nilai(S, prof, { sekarang: NOW });
    const ch = r.temuan.find(x => /Chat dibalas/.test(x.teks));
    assert.equal(ch.lvl, 'KUNING'); assert.match(ch.teks, /baru 8 chat/); assert.match(ch.teks, /backlog 2 chat belum dibalas/);
    assert.match(r.laporan_md, /Kampanye Contoh C .*\| tidak: rating toko kurang \|/); assert.match(r.laporan_md, /Kampanye Contoh D .*\| ya \|/);
    assert.equal(A.nilai(S, prof, { sekarang: NOW, muatArea: false }).temuan.find(x => /Chat dibalas/.test(x.teks)).lvl, 'MERAH');
  } finally { if (lama == null) delete process.env.SHOPEE_DATA_DIR; else process.env.SHOPEE_DATA_DIR = lama; fs.rmSync(base, { recursive: true, force: true }); }
});

test('next-actions: TERLAMBAT = MERAH di atas aksi harga; tenggat = batas kirim paling awal; Instant = waktu pesanan + 1 jam', () => {
  const S = snap(); const profil = A.buatProfil(S); profil.produk.forEach(r => { r.target = 60000; }); // harga 45.000 -> TOLAK (MERAH)
  const ord = (id, jamKirim, o = {}) => ({ tahap: 'proses', order_id: id, ship_by_date: now + jamKirim * 3600, auto_cancel_arrange_ship_date: now + (jamKirim + 48) * 3600, fulfillment_channel_id: 8003, ...o });
  const pesanan = [ord(1, -5), ord(2, -2), ord(3, 3), ord(4, 30), ord(5, 2, { fulfillment_channel_id: 8007, create_time: now - 1800 })];
  const D = { shop: '1000024', profil, area: { snapshots: { S, tanggal: '2026-12-11' }, 'tenggat-kirim': { S: { data: { pesanan, instant: { to_print_count: 1 } } }, tanggal: '2026-12-11' } } };
  const o = NA.aturan(D, { sekarang: NOW });
  const telat = o.aksi.find(x => /lewat batas kirim/.test(x.judul)), margin = o.aksi.find(x => x.tingkat === 'MARGIN' && /Harga di bawah target/.test(x.judul));
  assert.equal(telat.level, 'MERAH'); assert.ok(o.aksi.indexOf(telat) < o.aksi.indexOf(margin));
  assert.equal(telat.tenggat, require('../lib-kolektor').wib(now - 5 * 3600));
  assert.equal(o.aksi.find(x => /< 6 jam/.test(x.judul)).tenggat, require('../lib-kolektor').wib(now + 2 * 3600));
  assert.equal(o.aksi.find(x => /Instant/.test(x.judul)).tenggat, require('../lib-kolektor').wib(now - 1800 + 3600));
});

test('next-actions: metrik 43 gagal -> aksi dengan alasan retur teratas, baris generik dibuang', () => {
  const kasus = [1, 2, 3].map(i => ({ return_id: String(i), jenis: 'Pengembalian', status: 'Selesai', alasan: 'Ukuran tidak sesuai deskripsi', solusi: 'Dana', kurir: 'X', refund: 1000, tenggat: [] }));
  const D = { shop: '1000025', profil: null, area: { kesehatan: { S: { data: kes({ retur43: 7.4 }) }, tanggal: '2026-12-11' }, retur: { S: { data: { kasus } }, tanggal: '2026-12-11' } } };
  const o = NA.aturan(D, { sekarang: NOW });
  const r = o.aksi.filter(x => /Tingkat Pengembalian/.test(x.judul));
  assert.equal(r.length, 1, r.map(x => x.judul).join('\n'));
  assert.match(r[0].judul, /alasan retur teratas "Ukuran tidak sesuai deskripsi" 3×/);
});

// ---------------- laporan ----------------
test('agenda: disaring per tipe, VIP (promo_xtra), rating 100% Ori, tahap baru §1.6', () => {
  const jumat = '2026-12-11', kamis = '2026-12-17', tgl12 = '2026-12-12';
  const ada = (tgl, ctx, re) => LP.ritme(tgl, ctx).some(x => re.test(x.teks));
  assert.equal(ada(jumat, { tipe: 'Non-Star' }, /banding Star/), false);
  assert.equal(ada(jumat, { tipe: 'Star' }, /banding Star/), true);
  assert.equal(ada(jumat, {}, /banding Star/), true); // tipe tidak diketahui: tetap tampil
  assert.equal(ada(tgl12, { vip: false }, /VIP/), false); assert.equal(ada(tgl12, { vip: true }, /VIP Day/), true);
  assert.equal(ada(kamis, { rating: 4.4 }, /100% Ori/), false); assert.equal(ada(kamis, { rating: 4.8 }, /100% Ori/), true);
  const nol = LP.ritme('2026-12-14', { tahap: 'nol' });
  assert.ok(nol.every(x => !/Laporan mingguan|Serbu|VIP|banding/.test(x.teks)) && nol.some(x => /§1\.6/.test(x.teks)) && nol.some(x => /tentukan ulang tahap/.test(x.teks)));
  assert.equal(LP.ritme('2026-12-14', { tahap: 'calon' }).length, 0);
  const S = snap(); const ctx = LP.konteksAgenda({ profil: { tipe_toko: 'Non-Star', program: { promo_xtra: false } }, area: { snapshots: { S } } }, NOW);
  assert.deepEqual(ctx, { tipe: 'Non-Star', vip: false, rating: 4.8, tahap: 'normal' });
});

test('laporan CLI: --tanpa-tulis tidak menulis; header Toko: <nama profil> (#id) · data per', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'w4-')), root = path.join(base, '1000026');
  try {
    fs.mkdirSync(path.join(root, 'snapshots'), { recursive: true });
    fs.writeFileSync(path.join(root, 'snapshots', '2026-12-11.json'), JSON.stringify(snap()));
    fs.writeFileSync(path.join(root, 'profil.json'), JSON.stringify({ ...A.buatProfil(snap()), nama: 'Toko Uji Contoh' }));
    const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'laporan.js'), 'harian', '--shop', '1000026', '--offline', '--tanpa-tulis', '--sekarang', '2026-12-11T10:00:00+07:00'],
      { env: { ...process.env, SHOPEE_DATA_DIR: base }, encoding: 'utf8' });
    assert.ok([0, 2].includes(r.status), r.stderr);
    assert.match(r.stdout, /Toko: Toko Uji Contoh \(#1000026\) · data per 2026-12-11 09:00 WIB · jam acuan 2026-12-11 10:00 WIB/);
    assert.match(r.stdout, /\| ledger \| dilewati \| – \| – \| --tanpa-tulis/);
    assert.match(r.stdout, /tidak disimpan: --tanpa-tulis/);
    assert.equal(fs.existsSync(path.join(root, 'laporan')), false);
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

// ---------------- insight ----------------
test('promo-audit: Pembeli Terpilih dilewati bila 0 pesanan/tahap nol; voucher berakhir terdeteksi; similarity apa adanya', () => {
  const D = { diskon: { discounts: [] }, voucher: { voucher_list: [{ name: 'Voucher Contoh 10%', start_time: now - 30 * HARI, end_time: now - 5 * HARI, rule: { usecase: 1 } }] },
    ikuti: { follow_prize_list: [] }, fs: { flash_sale_list: [] }, fs_syarat: { failed_shops: [] }, crm: {}, rcmd: { rcmd_tools: [{ tool_name: 'bundle_deal', similarity_percentile: 72 }] } };
  const alat = o => o.quick_win.map(q => q.alat);
  assert.ok(alat(I.auditPromo(D, NOW)).includes('Voucher Pembeli Terpilih'));
  assert.ok(!alat(I.auditPromo(D, NOW, { pesanan_30: 0 })).includes('Voucher Pembeli Terpilih'));
  assert.ok(!alat(I.auditPromo(D, NOW, { tahap: 'nol', pesanan_30: 3 })).includes('Voucher Pembeli Terpilih'));
  const o = I.auditPromo(D, NOW);
  assert.equal(o.berakhir.length, 1); assert.equal(o.berakhir[0].nama, 'Voucher Contoh 10%');
  assert.ok(o.temuan.some(t => t.lvl === 'KUNING' && /Voucher Toko "Voucher Contoh 10%" berakhir sejak 2026-12-06 tanpa pengganti/.test(t.teks)));
  assert.equal(o.rekomendasi_shopee[0].dipakai_toko_serupa, 72);
  // voucher toko baru yang aktif = pengganti -> tidak dilaporkan
  D.voucher.voucher_list.push({ name: 'Voucher Contoh Baru', start_time: now - HARI, end_time: now + 10 * HARI, rule: { usecase: 1 } });
  assert.equal(I.auditPromo(D, NOW).berakhir.length, 0);
});

test('KPI: perubahan dari dua periode, tanda bila beda dengan chain_ratio, pesanan turun lebih dalam dari pengunjung', () => {
  const m = (uv, ord, gmv, ch = {}) => ({ periode: 'past7days', metrik: { shop_uv: { value: uv, chain_ratio: ch.uv ?? 0 }, confirmed_orders: { value: ord, chain_ratio: ch.ord ?? 0 }, confirmed_gmv: { value: gmv, chain_ratio: ch.gmv ?? 0 } } });
  const o = I.analisaKpi(m(5640, 341, 7780000, { uv: -0.38, ord: -0.45, gmv: 0.10 }), { ...m(9100, 612, 14150000), tanggal: '2026-12-04' });
  assert.equal(o.pembanding, '2026-12-04');
  assert.equal(o.perubahan.uv.cocok, true); assert.equal(o.perubahan.gmv.cocok, false); // chain +10% vs hitung -45%
  assert.ok(o.kpi.gmv_berubah < -0.4);
  assert.ok(o.temuan.some(t => t.lvl === 'MERAH' && /Penjualan turun 45%/.test(t.teks)));
  assert.ok(o.temuan.some(t => /Penjualan: hitung dua snapshot -45% ≠ chain_ratio API 10% \[cek/.test(t.teks)));
  assert.ok(o.temuan.some(t => t.lvl === 'KUNING' && /Pesanan turun lebih dalam dari pengunjung \(-44,3% vs -38%\) → konversi ikut turun/.test(t.teks)));
  // tanpa snapshot lama: chain_ratio dipakai
  const t = I.analisaKpi(m(100, 10, 100000, { uv: -0.1, ord: -0.5, gmv: -0.5 }));
  assert.equal(t.perubahan.pesanan.sumber, 'chain_ratio'); assert.ok(t.temuan.some(x => /Pesanan turun lebih dalam/.test(x.teks)));
});
