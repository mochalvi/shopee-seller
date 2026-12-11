#!/usr/bin/env node
// Operasional: tenggat kirim, ringkasan retur/batal/gagal kirim, riwayat ekspor laporan. Kolektor baca-saja. Bantuan: --help
// Logika = fungsi murni yang diekspor (diuji di tests/operasional.test.js). Aturan & sumber: references/operasional.md §10–12.
// Satuan (eksplorasi 10-12-2026): /api/v3/order uang Rp ×100.000, waktu epoch detik UTC; retur display_* = Rp string biasa.
// Data pembeli (nama, alamat, HP, resi, username, isi alasan bebas) TIDAK disimpan: hanya id, waktu, kurir, status, label alasan.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');

const BANTUAN = `Operasional pesanan (baca-saja).

  node operasional.js tenggat-kirim --port <p> --shop <shop_id> [--maks 40]   pesanan Perlu Dikirim + batas kirim/batal otomatis
        MERAH: < 2 jam sebelum batal otomatis (atau sudah lewat), Instant belum dicetak. KUNING: terlambat (LSR) / < 6 jam.
  node operasional.js retur  --port <p> --shop <shop_id> [--halaman 3]   ringkasan per jenis/alasan/status/kurir + tenggat < 24 jam + saran
  node operasional.js ekspor --port <p> --shop <shop_id> [--jenis ps_reports_order,ps_product_performance]   riwayat ekspor laporan
  <subperintah> --file <snapshot.json> = nilai ulang tanpa browser.  Semua: --json.
  Exit: 0 aman · 2 ada MERAH · 1 error · 3-6 lihat cdp.js`;

const JAM = 3600e3;
const arr = x => (Array.isArray(x) ? x : []);
const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const ms = v => { const n = num(v); return n && n > 0 ? (n > 1e12 ? n : n * 1000) : null; };
const URUT = ['HIJAU', 'KUNING', 'MERAH'];
const terburuk = vs => vs.reduce((m, v) => (URUT.indexOf(v) > URUT.indexOf(m) ? v : m), 'HIJAU');
const jamLagi = (t, sekarang) => (t == null ? null : Math.round((t - sekarang) / JAM * 10) / 10);

// Nilai pertama untuk kunci `kunci` di subpohon (DFS, kedalaman terbatas).
function cari(o, kunci, d = 0) {
  if (!o || typeof o !== 'object' || d > 8) return undefined;
  if (!Array.isArray(o) && kunci in o && o[kunci] != null && o[kunci] !== '' && o[kunci] !== 0) return o[kunci];
  for (const v of Object.values(o)) { const r = cari(v, kunci, d + 1); if (r !== undefined) return r; }
  return undefined;
}
const adaKunci = (o, kunci) => cari(o, kunci) !== undefined;
function daftarDengan(o, kunci, d = 0) {
  if (!o || typeof o !== 'object' || d > 6) return null;
  if (Array.isArray(o)) { if (o.length && o.every(x => adaKunci(x, kunci))) return o; for (const x of o) { const r = daftarDengan(x, kunci, d + 1); if (r) return r; } return null; }
  for (const v of Object.values(o)) { const r = daftarDengan(v, kunci, d + 1); if (r) return r; }
  return null;
}

// ---------- tenggat kirim (C17) ----------
const FIELD = ['order_id', 'ship_by_date', 'auto_cancel_arrange_ship_date', 'acl1_arrange_ship_date', 'auto_cancel_3pl_ack_date', 'acl2_3pl_ack_date',
  'masked_channel_id', 'fulfillment_channel_id', 'checkout_channel_id', 'channel_id', 'create_time', 'is_auto_consignment'];
// get_order_list_card_list (memuat nama/alamat/HP pembeli) -> hanya field tenggat per pesanan.
function ekstrakPesanan(resp, tahap = 'proses') {
  return arr(daftarDengan(resp, 'order_id')).map(x => {
    const o = { tahap };
    FIELD.forEach(f => { const v = cari(x, f); if (v !== undefined && (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean')) o[f] = v; });
    return o;
  }).filter(o => o.order_id);
}
const INSTANT = /^(8007|8008|80053|80054|80055)$/; // Instant/Instant Prioritas/SPX Instant (get_channel_display_name, eksplorasi 10-12-2026) [cek lainnya]
// Kategori & level per pesanan. tahap 'proses' = belum atur kirim (batas = auto_cancel_arrange_ship_date);
// 'diproses' = sudah atur kirim, belum diterima kurir (batas = auto_cancel_3pl_ack_date).
function nilaiTenggat(pesanan, { sekarang = Date.now(), instantBelumCetak = 0 } = {}) {
  const rows = arr(pesanan).map(p => {
    const kirim = ms(p.ship_by_date), batal = p.tahap === 'diproses' ? ms(p.auto_cancel_3pl_ack_date ?? p.acl2_3pl_ack_date) : ms(p.auto_cancel_arrange_ship_date ?? p.acl1_arrange_ship_date);
    const sisaKirim = jamLagi(kirim, sekarang), sisaBatal = jamLagi(batal, sekarang), ch = String(p.fulfillment_channel_id ?? p.masked_channel_id ?? p.checkout_channel_id ?? p.channel_id ?? '');
    // Sudah diatur kirim: batas kirim sudah terpenuhi, acuan = batas kurir menerima paket.
    const acuan = p.tahap === 'diproses' ? sisaBatal : sisaKirim ?? sisaBatal;
    const kategori = acuan == null ? 'tanpa batas' : acuan < 0 ? 'TERLAMBAT' : acuan < 6 ? '<6 jam' : acuan < 24 ? '<24 jam' : '>24 jam';
    let level = 'HIJAU', aksi = p.tahap === 'diproses' ? 'pastikan paket di-pickup / diantar ke counter' : 'kemas & atur kirim';
    if (sisaBatal != null && sisaBatal < 2) { level = 'MERAH'; aksi = sisaBatal < 0 ? 'lewat batas batal otomatis: cek status (kemungkinan batal + NFR)' : `${aksi} SEKARANG: batal otomatis dalam ${sisaBatal} jam (NFR)`; }
    else if (kategori === 'TERLAMBAT' || kategori === '<6 jam') level = 'KUNING';
    if (p.tahap === 'diproses' && sisaBatal != null && sisaBatal < 24 && level === 'HIJAU') level = 'KUNING';
    return { order_id: String(p.order_id), tahap: p.tahap, channel_id: ch || null, instant: INSTANT.test(ch), batas_kirim: k.wib(kirim), batas_batal: k.wib(batal), sisa_jam_kirim: sisaKirim, sisa_jam_batal: sisaBatal, kategori, level, aksi };
  }).sort((x, y) => URUT.indexOf(y.level) - URUT.indexOf(x.level) || (x.sisa_jam_batal ?? 1e9) - (y.sisa_jam_batal ?? 1e9));
  const al = [];
  if (instantBelumCetak > 0) al.push({ level: 'MERAH', teks: `${instantBelumCetak} pesanan Instant belum dicetak: cetak & serahkan sekarang (batas ±1 jam / 45 menit).` });
  const n = lv => rows.filter(r => r.level === lv).length;
  if (n('MERAH')) al.push({ level: 'MERAH', teks: `${n('MERAH')} pesanan < 2 jam sebelum batal otomatis (masuk NFR).` });
  const telat = rows.filter(r => r.kategori === 'TERLAMBAT').length;
  if (telat) al.push({ level: 'KUNING', teks: `${telat} pesanan sudah lewat batas kirim (dihitung LSR): kirim hari ini.` });
  const per = rows.reduce((m, r) => ({ ...m, [r.kategori]: (m[r.kategori] || 0) + 1 }), {});
  return { jumlah: rows.length, per_kategori: per, level: terburuk([...rows.map(r => r.level), ...al.map(x => x.level)]), alasan: al, pesanan: rows };
}

async function kumpulTenggat(get, { shopId, maks = 40 }) {
  const err = {}, D = { pesanan: [] };
  const coba = async (kunci, fn) => { try { return await fn(); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  const isiOk = j => { if (j?.code != null && j.code !== 0) throw new Error(`code ${j.code} ${j.message || j.msg || ''}`.trim()); return j?.data ?? j; };
  // order_to_ship_status 1 = perlu diproses, 2 = telah diproses [cek kode 2] (tab 300 Perlu Dikirim, eksplorasi 10-12-2026)
  for (const [st, tahap] of [[1, 'proses'], [2, 'diproses']]) {
    const ids = await coba('index_' + tahap, async () => arr(isiOk(await get('/api/v3/order/search_order_list_index', { method: 'POST', body: {
      order_list_tab: 300, entity_type: 1, pagination: { from_page_number: 1, page_number: 1, page_size: 40 },
      filter: { order_to_ship_status: st, fulfillment_type: 0, is_drop_off: 0, fulfillment_source: 0, action_filter: 0 }, sort: { sort_type: 1, ascending: true } } }))?.index_list).map(x => x.order_id).filter(Boolean)) || [];
    const sisa = Math.max(0, maks - D.pesanan.length);
    if (ids.length > sisa) err['terpotong_' + tahap] = `${ids.length} pesanan, dibaca ${sisa} (--maks)`;
    for (let i = 0; i < Math.min(ids.length, sisa); i += 5) { // UI memanggil ±5 per permintaan
      const potong = ids.slice(i, Math.min(i + 5, sisa));
      const r = await coba(`kartu_${tahap}_${i}`, async () => isiOk(await get('/api/v3/order/get_order_list_card_list', { method: 'POST', body: {
        order_list_tab: 300, need_count_down_desc: true, order_param_list: potong.map(order_id => ({ order_id, shop_id: Number(shopId), region_id: 'ID' })) } })));
      const L = ekstrakPesanan(r, tahap);
      D.pesanan.push(...(L.length ? L : potong.map(order_id => ({ order_id, tahap }))));
    }
  }
  D.instant = await coba('instant', async () => { const d = isiOk(await get('/api/v3/order/get_instant_order_banner')); return { count: num(d?.count), to_print_count: num(d?.to_print_count) }; });
  D.belum_diproses = await coba('belum_diproses', async () => { const d = isiOk(await get('/api/seller_shop/v1/holiday_mode/get_unprocessed_order_return_number/')); return { pesanan: num(d?.order_number), retur: num(d?.return_number) }; });
  return { ...D, _error: err };
}

// ---------- retur (C18) ----------
const JENIS = { 1: 'Pembatalan', 2: 'Pengembalian', 3: 'Pengiriman Gagal' };
const TENGGAT = ['seller_due_date', 'seller_evidence_deadline', 'return_by_date', 'offer_due_date', 'seller_compensation_appeal_due_date', 'return_ship_due_date'];
// Kasus mentah -> baris tanpa PII (alasan = label kategori, dipotong 60 karakter).
function barisRetur(x) {
  const attr = x?.header?.attribute_list?.return_attributes || {};
  const tenggat = TENGGAT.map(t => ms(attr[t] ?? x?.[t])).filter(Boolean).sort((p, q) => p - q);
  return { return_id: x.return_id ? String(x.return_id) : null, jenis: JENIS[x.entity_type] || `jenis ${x.entity_type}`, status: x.header?.status_text || null,
    alasan: String(x.request_reason_text || x.return_info?.reason || 'tidak diketahui').slice(0, 60), solusi: x.request_solution_text || null,
    kurir: x.forward_logistics_info?.shipping_carrier || null, refund: num(x.display_refund_amount), tenggat: tenggat.length ? tenggat : null };
}
// Pola alasan -> saran (pesanan-keuangan.md §4/§6; NFR: edu 6868).
const ATURAN_ALASAN = [
  [/stok habis|out of stock/i, 'MERAH', 'kesalahan penjual -> masuk NFR. Sinkronkan stok, arsipkan SKU kosong'],
  [/tidak (mengatur|atur) pengiriman|tepat waktu/i, 'MERAH', 'batal otomatis karena telat atur kirim -> NFR. Pakai `tenggat-kirim` harian'],
  [/salah|kurang|tidak sesuai|berbeda|tidak original|palsu/i, 'KUNING', 'retur karena kesalahan penjual -> NFR. Cek QC, foto & deskripsi'],
  [/aktivitas tidak wajar/i, 'KUNING', 'indikasi penyalahgunaan voucher/promo: batasi kuota voucher per pembeli pada SKU promo'],
  [/tidak ada pembayaran|belum bayar|pembayaran/i, 'KUNING', 'banyak pesanan tak dibayar: tinjau COD / jasa kirim dengan COD'],
  [/pecah|hancur|rusak|bocor|hilang/i, 'KUNING', 'barang rusak/hilang: aktifkan Asuransi Pengiriman, rekam video packing, perkuat kemasan'],
];
function ringkasRetur(kasus, { sekarang = Date.now(), aksi = null } = {}) {
  const B = arr(kasus).map(x => ('jenis' in x ? x : barisRetur(x)));
  const hitung = f => Object.entries(B.reduce((m, x) => { const kk = f(x) ?? '–'; m[kk] = (m[kk] || 0) + 1; return m; }, {})).sort((p, q) => q[1] - p[1]);
  const al = [];
  const alasan = hitung(x => x.alasan);
  for (const [teks, n] of alasan) {
    const a = ATURAN_ALASAN.find(([re]) => re.test(teks));
    if (!a) continue;
    const ambang = /tidak wajar/.test(teks) ? 2 : /pembayaran/.test(teks) ? Math.max(3, Math.ceil(B.length * 0.1)) : 1;
    if (n >= ambang) al.push({ level: a[1], teks: `"${teks}" ${n}×: ${a[2]}.` });
  }
  const mendesak = B.filter(x => x.tenggat?.some(t => t > sekarang && t - sekarang < 24 * JAM)).map(x => ({ return_id: x.return_id, jenis: x.jenis, status: x.status, tenggat: k.wib(x.tenggat.find(t => t > sekarang)) }));
  if (mendesak.length) al.push({ level: 'MERAH', teks: `${mendesak.length} kasus bertenggat < 24 jam: tanggapi di Pengembalian/Pembatalan (tanpa tanggapan biasanya diputus untuk pembeli).` });
  return { jumlah: B.length, per_jenis: hitung(x => x.jenis), per_alasan: alasan, per_status: hitung(x => x.status), per_kurir: hitung(x => x.kurir), per_solusi: hitung(x => x.solusi),
    refund_total: B.reduce((s, x) => s + (x.refund || 0), 0), mendesak, aksi, level: terburuk(al.map(x => x.level)), alasan: al };
}
const BODY_RETUR = p => ({ language: 'id', is_reverse_sorting_order: false, page_number: p, page_size: 40, keyword: null, pending_action: null, request_solution: null,
  forward_logistics_statuses: [], reverse_logistics_statuses: [], return_reasons: [], create_time_range: { lower_value: null, upper_value: null }, compensation_amount_option: null,
  advanced_fulfilment_option: null, seller_request_statuses: [], validation_type_option: null, request_adjusted: null, refund_amount_range: { lower_value: null, upper_value: null },
  invoice_statuses: null, fulfilled_by_shopee_option: null, flow_tab: 1, case_tab: 0, sorting_field: 1, key_action_due_time_range: { lower_value: null, upper_value: null }, platform_type: 'sc' });
async function kumpulRetur(get, { halaman = 3 } = {}) {
  const err = {}, R = '/api/v4/seller_center/return/', kasus = [];
  const coba = async (kunci, fn) => { try { return await fn(); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  const isiOk = j => { if (j?.code != null && j.code !== 0) throw new Error(`code ${j.code} ${j.message || j.msg || ''}`.trim()); return j?.data ?? j; };
  for (let p = 1; p <= halaman; p++) {
    const L = await coba('daftar_' + p, async () => arr(isiOk(await get(R + 'return_list/get_exceptional_case_list', { method: 'POST', body: BODY_RETUR(p) }))?.exceptional_case_list));
    if (!L) break;
    kasus.push(...L.map(barisRetur));
    if (L.length < 40) break;
    if (p === halaman) err.terpotong = `lebih dari ${halaman * 40} kasus (--halaman)`;
  }
  const aksi = await coba('aksi', async () => k.saringPII(isiOk(await get(R + 'return_list/get_key_action_count', { method: 'POST', body: { flow_tab: 1, case_tab: 0, key_action_due_time_range: { lower_value: null, upper_value: null }, language: 'id', platform_type: 'sc' } }))));
  return { kasus, aksi, _error: err };
}

// ---------- ekspor laporan (C20) ----------
const JENIS_EKSPOR = ['ps_reports_order', 'ps_product_performance']; // parent_type teramati (eksplorasi 10-12-2026); penghasilan/saldo [cek]
function ringkasEkspor(per, { sekarang = Date.now() } = {}) {
  const baris = Object.entries(per || {}).flatMap(([jenis, L]) => arr(L).map(x => ({ jenis, sub_type: x.sub_type || null, status: num(x.status), dibuat: ms(x.create_time ?? x.ctime ?? x.created_at), baris: num(x.record_numbers), file: x.file_name ? String(x.file_name).slice(0, 80) : null })));
  const terakhir = {};
  baris.forEach(b => { const kk = b.sub_type || b.jenis; if (!terakhir[kk] || (b.dibuat || 0) > (terakhir[kk].dibuat || 0)) terakhir[kk] = b; });
  const al = [], hari = t => (t ? Math.floor((sekarang - t) / (24 * JAM)) : null);
  Object.entries(terakhir).forEach(([kk, b]) => {
    if (b.dibuat && hari(b.dibuat) > 150) al.push({ level: 'KUNING', teks: `Ekspor ${kk} terakhir ${hari(b.dibuat)} hari lalu: laporan disimpan server 6 bulan, unduh/arsipkan sekarang.` });
  });
  const tgl = new Date(sekarang + 7 * JAM);
  al.push({ level: tgl.getUTCDate() <= 7 ? 'KUNING' : 'HIJAU', teks: 'Laporan Penghasilan & Saldo terkunci password (skill tidak bisa membaca): minta user mengekspor laporan bulan lalu dari Penghasilan Saya / Saldo Saya lalu memberikan file xlsx-nya.' });
  return { jumlah: baris.length, terakhir: Object.fromEntries(Object.entries(terakhir).map(([kk, b]) => [kk, { ...b, dibuat: k.wib(b.dibuat), umur_hari: hari(b.dibuat) }])), level: terburuk(al.map(x => x.level)), alasan: al };
}
async function kumpulEkspor(get, { jenis = JENIS_EKSPOR } = {}) {
  const err = {}, per = {};
  for (const j of jenis) {
    try {
      const r = await get(`/api/v3/settings/get_report_list/?parent_type=${encodeURIComponent(j)}&page_number=1&page_size=10&status=1,2,3,4`);
      if (r?.code != null && r.code !== 0) throw new Error(`code ${r.code} ${r.message || ''}`.trim());
      const L = arr(r?.data?.list ?? r?.data?.report_list ?? daftarDengan(r?.data, 'sub_type'));
      per[j] = L.map(x => ({ sub_type: x.sub_type, status: x.status, record_numbers: x.record_numbers, create_time: x.create_time ?? x.ctime ?? x.created_at, file_name: x.file_name ?? x.name }));
    } catch (e) { if (e.exit) throw e; err[j] = e.message; }
  }
  return { per, _error: err };
}

module.exports = { cari, daftarDengan, ekstrakPesanan, nilaiTenggat, kumpulTenggat, barisRetur, ringkasRetur, kumpulRetur, ringkasEkspor, kumpulEkspor, JENIS_EKSPOR, BODY_RETUR };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const ada = v => v !== undefined && v !== true;
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const cetak = (o, teks) => { console.log(a.json ? JSON.stringify(o, null, 2) : teks(o)); if (o.level === 'MERAH') process.exitCode = 2; };
const daftar = o => o.alasan.map(x => `- ${x.level}: ${x.teks}`);
const galat = e => (Object.keys(e || {}).length ? ['', 'Catatan baca: ' + Object.entries(e).map(([x, m]) => `${x} (${m})`).join('; ')] : []);
const tabel = (kol, rows) => ['| ' + kol.join(' | ') + ' |', '|' + kol.map(() => '---').join('|') + '|', ...rows.map(r => '| ' + r.map(v => (v == null ? '–' : v)).join(' | ') + ' |')].join('\n');
const rp = x => 'Rp' + Math.round(x || 0).toLocaleString('id-ID');
const pasang = L => L.map(([x, n]) => `${x} ${n}`).join(', ') || '–';
async function data(area, fn) {
  if (ada(a.file)) return baca(a.file).data;
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return r.data;
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'tenggat-kirim') {
    const D = await data('tenggat-kirim', ({ baca: g, me }) => kumpulTenggat(g, { shopId: me.shop_id, maks: Number(a.maks) || 40 }));
    const o = nilaiTenggat(D.pesanan, { instantBelumCetak: D.instant?.to_print_count || 0 });
    return cetak({ ...o, instant: D.instant, belum_diproses: D.belum_diproses, error: D._error }, x => [`# Tenggat kirim: ${x.level} (${x.jumlah} pesanan; ${Object.entries(x.per_kategori).map(([kk, n]) => `${kk} ${n}`).join(', ') || 'kosong'})`,
      x.instant ? `Instant: ${x.instant.count ?? 0} pesanan, belum dicetak ${x.instant.to_print_count ?? 0}.` : '', x.belum_diproses ? `Belum diproses (versi Mode Libur): pesanan ${x.belum_diproses.pesanan ?? '–'}, retur ${x.belum_diproses.retur ?? '–'}.` : '', '',
      x.pesanan.length ? tabel(['Level', 'order_id', 'Tahap', 'Batas kirim', 'Batal otomatis', 'Kategori', 'Aksi'], x.pesanan.map(p => [p.level, p.order_id, p.tahap, p.batas_kirim?.slice(0, 16).replace('T', ' '), p.batas_batal?.slice(0, 16).replace('T', ' '), p.kategori, p.aksi])) : 'Tidak ada pesanan perlu dikirim.',
      '', ...daftar(x), ...galat(x.error), '', 'Rincian pesanan: https://seller.shopee.co.id/portal/sale/order/<order_id>. Atur kirim/cetak dilakukan user.'].filter(s => s !== '').join('\n'));
  }
  if (cmd === 'retur') {
    const D = await data('retur', ({ baca: g }) => kumpulRetur(g, { halaman: Number(a.halaman) || 3 }));
    const o = ringkasRetur(D.kasus, { aksi: D.aksi });
    return cetak({ ...o, error: D._error }, x => [`# Retur/batal/gagal kirim: ${x.level} (${x.jumlah} kasus terbaru, refund ${rp(x.refund_total)})`,
      `Jenis: ${pasang(x.per_jenis)}`, `Alasan: ${pasang(x.per_alasan.slice(0, 10))}`, `Status: ${pasang(x.per_status.slice(0, 6))}`, `Kurir: ${pasang(x.per_kurir.slice(0, 6))}`,
      ...x.mendesak.map(m => `- ${m.jenis} ${m.return_id ?? ''} tenggat ${m.tenggat}`), '', ...daftar(x), ...galat(x.error)].join('\n'));
  }
  if (cmd === 'ekspor') {
    const jenis = ada(a.jenis) ? String(a.jenis).split(',').map(s => s.trim()).filter(s => /^[a-z0-9_]+$/.test(s)) : JENIS_EKSPOR;
    const D = await data('ekspor', ({ baca: g }) => kumpulEkspor(g, { jenis }));
    const o = ringkasEkspor(D.per);
    return cetak({ ...o, error: D._error }, x => [`# Riwayat ekspor laporan (${x.jumlah} entri)`, ...Object.entries(x.terakhir).map(([kk, b]) => `- ${kk}: terakhir ${b.dibuat ?? '–'} (${b.umur_hari ?? '?'} hari), ${b.baris ?? '?'} baris${b.file ? `, ${b.file}` : ''}`),
      '', ...daftar(x), ...galat(x.error)].join('\n'));
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
