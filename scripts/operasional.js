#!/usr/bin/env node
// Operasional: tenggat kirim, retur/batal/gagal kirim, ekspor laporan, gudang & stok per lokasi. Kolektor baca-saja. Bantuan: --help
// Logika = fungsi murni yang diekspor (diuji di tests/operasional.test.js). Aturan & sumber: references/operasional.md §10–13.
// Satuan (eksplorasi 10-12-2026): /api/v3/order uang Rp ×100.000, waktu epoch detik UTC; retur display_* = Rp string biasa.
// Data pembeli (nama, alamat, HP, resi, username, isi alasan bebas) TIDAK disimpan: hanya id, waktu, kurir, status, label alasan.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');

const BANTUAN = `Operasional pesanan (baca-saja).

  node operasional.js tenggat-kirim --port <p> --shop <shop_id> [--maks 40] [--multi-gudang] [--poin <n>]   pesanan Perlu Dikirim + batas kirim/batal otomatis
        --multi-gudang (hanya bila subperintah gudang menunjukkan Multi-Gudang aktif) = rincian & alasan per gudang.
        MERAH: lewat batas kirim (TERLAMBAT, dihitung LSR; bobot ganda bila poin penalti >= 2), < 2 jam sebelum batal otomatis,
        Instant belum dicetak. KUNING: batas kirim < 6 jam. Poin dibaca dari snapshot kesehatan terbaru bila --poin tidak diisi.
  node operasional.js retur  --port <p> --shop <shop_id> [--halaman 3]   ringkasan per jenis/alasan persis/status/kurir/produk, refund
        (sudah direfund / berpotensi / pembatalan), tenggat + sisa jam, pola dominan (>= 40% & >= 3 kasus) = MERAH akar masalah
  node operasional.js ekspor --port <p> --shop <shop_id> [--jenis ps_reports_order,ps_product_performance]   riwayat ekspor laporan
  node operasional.js gudang --port <p> --shop <shop_id> [--halaman 3]   Multi-Gudang / Dikelola Shopee / alamat pickup-retur + stok per lokasi
        1 gudang tanpa Dikelola Shopee = HIJAU (aturan stok biasa). Juga mencetak sinyal toko baru (is_new_shop, umur produk tertua).
  <subperintah> --file <snapshot.json> = nilai ulang tanpa browser.  Semua: --json.
  --sekarang <YYYY-MM-DD[THH:mm] WIB | ISO> = acuan waktu (bawaan: sekarang). Dengan --file lama, pakai waktu snapshot agar sisa jam benar.
  Exit: 0 aman · 2 ada MERAH · 1 error · 3-6 lihat cdp.js`;

const JAM = 3600e3;
const arr = x => (Array.isArray(x) ? x : []);
const num = v => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const ms = v => { const n = num(v); return n && n > 0 ? (n > 1e12 ? n : n * 1000) : null; };
const URUT = ['HIJAU', 'KUNING', 'MERAH'];
const terburuk = vs => vs.reduce((m, v) => (URUT.indexOf(v) > URUT.indexOf(m) ? v : m), 'HIJAU');
const jamLagi = (t, sekarang) => (t == null ? null : Math.round((t - sekarang) / JAM * 10) / 10);
// --sekarang: ISO lengkap, 'YYYY-MM-DD', atau 'YYYY-MM-DD[T ]HH:mm' tanpa zona (= WIB). Kembalikan epoch ms (dipakai juga kesehatan.js/iklan.js).
function parseSekarang(v, cadangan = Date.now()) {
  if (v == null || v === true || v === '') return cadangan;
  let t = String(v).trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) t += 'T00:00';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(t)) t += '+07:00';
  const m = Date.parse(t);
  if (!Number.isFinite(m)) throw new Error(`--sekarang tidak valid: "${v}" (pakai YYYY-MM-DD, YYYY-MM-DDTHH:mm WIB, atau ISO)`);
  return m;
}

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
  'masked_channel_id', 'fulfillment_channel_id', 'checkout_channel_id', 'channel_id', 'create_time', 'is_auto_consignment', 'item_id', 'model_id'];
// Ringkasan per produk (item_id) dari baris yang punya item_id; nama dari peta profil {item_id: nama} bila ada.
// Baris multi-produk (r.items = [{item_id, model_id, nama}]) dihitung sekali per produk yang dikandungnya.
function perProduk(rows, namaProduk = {}, isi = () => ({})) {
  const g = new Map();
  for (const r of rows) {
    const items = arr(r.items).length ? r.items : r.item_id != null ? [{ item_id: r.item_id, model_id: r.model_id, nama: r.produk }] : [];
    const sudah = new Set();
    for (const it of items) {
      if (it.item_id == null) continue;
      const id = String(it.item_id), x = g.get(id) || { item_id: id, nama: namaProduk[id] ?? it.nama ?? null, model_id: [], jumlah: 0, _rows: [] };
      if (it.model_id != null && !x.model_id.includes(String(it.model_id))) x.model_id.push(String(it.model_id));
      if (!sudah.has(id)) { x.jumlah++; x._rows.push(r); sudah.add(id); }
      g.set(id, x);
    }
  }
  return [...g.values()].map(({ _rows, ...x }) => ({ ...x, ...isi(_rows) })).sort((p, q) => q.jumlah - p.jumlah);
}
// Field gudang/Dikelola Shopee: nama belum teramati (toko uji 1 gudang) [cek]. TIDAK dicari DFS: kartu memuat alamat pembeli/kurir
// yang bisa punya location_id sendiri -> hanya di objek kartu, order_ext_info, dan package_ext_info_list (pesanan-keuangan.md).
const FIELD_GUDANG = ['location_id', 'warehouse_id', 'pickup_address_id', 'is_fbs', 'fulfilled_by_shopee'];
function simpulDengan(o, kunci, d = 0) {
  if (!o || typeof o !== 'object' || d > 6) return null;
  if (!Array.isArray(o) && kunci in o) return o;
  for (const v of Object.values(o)) { const r = simpulDengan(v, kunci, d + 1); if (r) return r; }
  return null;
}
// Semua produk dalam satu pesanan/kasus: tiap objek yang memuat item_id (atau itemid) -> {item_id, model_id, nama} dari objek yang sama.
// Data pembeli tidak disentuh (hanya field produk yang diambil). Unik per item_id+model_id.
function daftarItem(o, d = 0, out = [], lihat = new Set()) {
  if (!o || typeof o !== 'object' || d > 8) return out;
  if (!Array.isArray(o)) {
    const id = o.item_id ?? o.itemid;
    if (['number', 'string'].includes(typeof id) && String(id) !== '' && String(id) !== '0') {
      const mid = o.model_id ?? o.modelid, nm = o.item_name ?? o.product_name ?? o.name;
      const it = { item_id: String(id), model_id: ['number', 'string'].includes(typeof mid) ? String(mid) : null, nama: typeof nm === 'string' ? nm.slice(0, 60) : null };
      const kk = it.item_id + '/' + it.model_id;
      if (!lihat.has(kk)) { lihat.add(kk); out.push(it); }
    }
  }
  for (const v of Object.values(o)) daftarItem(v, d + 1, out, lihat);
  return out;
}
// get_order_list_card_list (memuat nama/alamat/HP pembeli) -> hanya field tenggat per pesanan.
function ekstrakPesanan(resp, tahap = 'proses') {
  return arr(daftarDengan(resp, 'order_id')).map(x => {
    const o = { tahap };
    const ok = v => typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean';
    FIELD.forEach(f => { const v = cari(x, f); if (v !== undefined && ok(v)) o[f] = v; });
    const c = simpulDengan(x, 'order_id') || x, tempat = [c, c.order_ext_info, ...arr(c.package_ext_info_list)];
    FIELD_GUDANG.forEach(f => { const s = tempat.find(t => t && typeof t === 'object' && t[f] != null && t[f] !== '' && ok(t[f])); if (s) o[f] = s[f]; });
    const items = daftarItem(x);
    if (items.length > 1) o.items = items;
    return o;
  }).filter(o => o.order_id);
}
const INSTANT = /^(8007|8008|80053|80054|80055)$/; // Instant/Instant Prioritas/SPX Instant (get_channel_display_name, eksplorasi 10-12-2026) [cek lainnya]
// Kategori & level per pesanan. tahap 'proses' = belum atur kirim (batas = auto_cancel_arrange_ship_date);
// 'diproses' = sudah atur kirim, belum diterima kurir (batas = auto_cancel_3pl_ack_date).
// multiGudang: true hanya bila toko terdeteksi Multi-Gudang (is_using_mwh/whitelist); tanpa itu rincian per gudang dimatikan
// agar id lain yang salah tangkap tidak memecah alarm toko 1 gudang.
function nilaiTenggat(pesanan, { sekarang = Date.now(), instantBelumCetak = 0, multiGudang = false, poin = null, namaProduk = {} } = {}) {
  const rows = arr(pesanan).map(p => {
    const kirim = ms(p.ship_by_date), batal = p.tahap === 'diproses' ? ms(p.auto_cancel_3pl_ack_date ?? p.acl2_3pl_ack_date) : ms(p.auto_cancel_arrange_ship_date ?? p.acl1_arrange_ship_date);
    const sisaKirim = jamLagi(kirim, sekarang), sisaBatal = jamLagi(batal, sekarang), ch = String(p.fulfillment_channel_id ?? p.masked_channel_id ?? p.checkout_channel_id ?? p.channel_id ?? '');
    // Sudah diatur kirim: acuan = batas kurir menerima paket (kecuali batas kirim sudah lewat = tetap TERLAMBAT).
    const acuan = p.tahap === 'diproses' ? sisaBatal : sisaKirim ?? sisaBatal;
    const gudang = p.location_id ?? p.warehouse_id ?? p.pickup_address_id ?? null, dikelola = [true, 1, '1'].includes(p.is_fbs) || [true, 1, '1'].includes(p.fulfilled_by_shopee);
    // Kategori dihitung dari ship_by_date LEBIH DULU (lewat = TERLAMBAT, sudah dihitung LSR); batal otomatis = info tambahan di aksi.
    // Dikelola Shopee: dikemas gudang Shopee, bukan tanggung jawab tim penjual -> kategori sendiri, tidak dihitung terlambat.
    const kategori = dikelola ? 'Dikelola Shopee' : sisaKirim != null && sisaKirim < 0 ? 'TERLAMBAT' : acuan == null ? 'tanpa batas' : acuan < 0 ? 'TERLAMBAT' : acuan < 6 ? '<6 jam' : acuan < 24 ? '<24 jam' : '>24 jam';
    const dasar = p.tahap === 'diproses' ? 'pastikan paket di-pickup / diantar ke counter' : 'kemas & atur kirim';
    const infoBatal = sisaBatal == null ? '' : sisaBatal < 0 ? '; lewat batas batal otomatis: cek status (kemungkinan batal + NFR)' : `; batal otomatis dalam ${sisaBatal} jam (NFR)`;
    const dekatBatal = !dikelola && sisaBatal != null && sisaBatal < 2;
    let level = 'HIJAU', aksi = dasar;
    if (kategori === 'TERLAMBAT') { level = 'MERAH'; aksi = `${dasar} SEKARANG: lewat batas kirim${sisaKirim != null && sisaKirim < 0 ? ` ${-sisaKirim} jam` : ''} (LSR)${infoBatal}`; }
    else if (dekatBatal) { level = 'MERAH'; aksi = sisaBatal < 0 ? 'lewat batas batal otomatis: cek status (kemungkinan batal + NFR)' : `${dasar} SEKARANG: batal otomatis dalam ${sisaBatal} jam (NFR)`; }
    else if (kategori === '<6 jam') level = 'KUNING';
    if (p.tahap === 'diproses' && sisaBatal != null && sisaBatal < 24 && level === 'HIJAU') level = 'KUNING';
    if (dikelola) { level = 'HIJAU'; aksi = 'dikemas & dikirim gudang Shopee (Dikelola Shopee): pantau saja'; }
    return { order_id: String(p.order_id), tahap: p.tahap, item_id: p.item_id != null ? String(p.item_id) : null, model_id: p.model_id != null ? String(p.model_id) : null, ...(arr(p.items).length ? { items: p.items } : {}),
      gudang: gudang == null ? null : String(gudang), dikelola_shopee: dikelola, channel_id: ch || null, instant: INSTANT.test(ch), batas_kirim: k.wib(kirim), batas_batal: k.wib(batal),
      sisa_jam_kirim: sisaKirim, sisa_jam_batal: sisaBatal, dekat_batal: dekatBatal, kategori, level, aksi };
  }).sort((x, y) => URUT.indexOf(y.level) - URUT.indexOf(x.level) || (x.sisa_jam_kirim ?? x.sisa_jam_batal ?? 1e9) - (y.sisa_jam_kirim ?? y.sisa_jam_batal ?? 1e9));
  const al = [], nPoin = num(poin);
  if (instantBelumCetak > 0) al.push({ level: 'MERAH', teks: `${instantBelumCetak} pesanan Instant belum dicetak: cetak & serahkan sekarang (batas ±1 jam / 45 menit).` });
  // Multi-gudang: tiap gudang punya tim/jam pickup sendiri -> sebut gudang yang harus bergerak.
  const gd = multiGudang ? [...new Set(rows.map(r => r.gudang).filter(Boolean))] : [];
  const perGd = f => (gd.length > 1 ? ` (${gd.map(g => [g, rows.filter(r => r.gudang === g && f(r)).length]).filter(([, x]) => x).map(([g, x]) => `gudang ${g}: ${x}`).join(', ')})` : '');
  const telatR = rows.filter(r => r.kategori === 'TERLAMBAT'), telat = telatR.length;
  if (telat) {
    // ritme-kerja §2.1: pesanan lewat batas kirim >= 1 = MERAH. Poin >= 2: tiap keterlambatan mendekatkan LSR >= 10% = poin berikut -> bobot ganda.
    const terlama = Math.max(...telatR.map(r => -(r.sisa_jam_kirim ?? 0)));
    const berat = nPoin != null && nPoin >= 2;
    al.push({ level: 'MERAH', bobot: berat ? 2 : 1, teks: `${telat} pesanan sudah lewat batas kirim (dihitung LSR): kirim SEKARANG, terlama lewat ${r1(terlama)} jam${perGd(r => r.kategori === 'TERLAMBAT')}.` +
      (berat ? ` Poin penalti sudah ${nPoin}: LSR >= 10% = poin berikut (kesehatan-akun.md §3), prioritas di atas aksi lain.` : '') });
  }
  const nDekat = rows.filter(r => r.dekat_batal).length;
  if (nDekat) al.push({ level: 'MERAH', teks: `${nDekat} pesanan < 2 jam sebelum batal otomatis (masuk NFR)${perGd(r => r.dekat_batal)}.` });
  // Level KUNING per pesanan "<6 jam" tanpa alasan = tidak muncul sebagai aksi di next-actions/laporan.
  const mepet = r => r.kategori === '<6 jam' && r.level === 'KUNING', nMepet = rows.filter(mepet).length;
  if (nMepet) al.push({ level: 'KUNING', teks: `${nMepet} pesanan batas kirim < 6 jam: kemas & atur kirim sekarang${perGd(mepet)}.` });
  const per = rows.reduce((m, r) => ({ ...m, [r.kategori]: (m[r.kategori] || 0) + 1 }), {});
  const per_gudang = gd.length > 1 ? Object.fromEntries(gd.map(g => { const R = rows.filter(r => r.gudang === g); return [g, { jumlah: R.length, level: terburuk(R.map(r => r.level)), merah: R.filter(r => r.level === 'MERAH').length, terlambat: R.filter(r => r.kategori === 'TERLAMBAT').length }]; })) : null;
  const per_produk = perProduk(rows, namaProduk, R => ({ terlambat: R.filter(r => r.kategori === 'TERLAMBAT').length, merah: R.filter(r => r.level === 'MERAH').length }));
  return { sekarang: k.wib(sekarang), poin: nPoin, jumlah: rows.length, per_kategori: per, per_gudang, per_produk, level: terburuk([...rows.map(r => r.level), ...al.map(x => x.level)]), alasan: al, pesanan: rows };
}
const r1 = x => Math.round(x * 10) / 10;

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
// Kasus mentah -> baris tanpa PII (alasan = label kategori persis, dipotong 60 karakter). item_id/model_id/nama produk
// (bukan data pembeli) disimpan untuk ringkasan per produk; nama field di kasus retur belum teramati [cek] -> dicari DFS.
function barisRetur(x) {
  const attr = x?.header?.attribute_list?.return_attributes || {};
  const tenggat = TENGGAT.map(t => ms(attr[t] ?? x?.[t])).filter(Boolean).sort((p, q) => p - q);
  const tanpaPembeli = { ...x, buyer: undefined, buyer_info: undefined, user: undefined };
  const id = cari(tanpaPembeli, 'item_id') ?? cari(tanpaPembeli, 'itemid'), mid = cari(tanpaPembeli, 'model_id') ?? cari(tanpaPembeli, 'modelid');
  const nama = cari(tanpaPembeli, 'item_name') ?? cari(tanpaPembeli, 'product_name'), items = daftarItem(tanpaPembeli);
  return { return_id: x.return_id ? String(x.return_id) : null, jenis: JENIS[x.entity_type] || `jenis ${x.entity_type}`, status: x.header?.status_text || null,
    alasan: String(x.request_reason_text || x.return_info?.reason || 'tidak diketahui').slice(0, 60), solusi: x.request_solution_text || null,
    kurir: x.forward_logistics_info?.shipping_carrier || null, refund: num(x.display_refund_amount), tenggat: tenggat.length ? tenggat : null,
    item_id: ['number', 'string'].includes(typeof id) ? String(id) : null, model_id: ['number', 'string'].includes(typeof mid) ? String(mid) : null,
    produk: typeof nama === 'string' ? nama.slice(0, 60) : null, ...(items.length > 1 ? { items } : {}) };
}
// Pola alasan -> saran (pesanan-keuangan.md §4/§6; NFR: edu 6868). Urutan penting: aturan spesifik dulu (find = cocok pertama).
// Kolom ke-4: 'pembeli' = alasan bersumber dari pembeli (tidak dinaikkan ke MERAH "Akar masalah", ambang sendiri tetap berlaku).
const SALAH_KIRIM = new RegExp([
  'salah (ukuran|varian|warna|barang|produk|model|size)[^,;]{0,15}dikirim', 'dikirim salah', 'salah kirim', 'tidak sesuai pesanan', 'varian (salah|tertukar)',
  '(menerima|terima|diterima)[^.;]{0,25}(produk|barang|pesanan|item)[^.;]{0,10}(yang )?salah', '(produk|barang|item) yang salah',
  'mengirim(kan)?[^.;]{0,30}salah', 'kirim(kan)? (produk|barang|ukuran|varian|warna)[^.;]{0,20}salah', 'salah (ukuran|warna|varian|model)\\s*[,/]',
].join('|'), 'i');
const ATURAN_ALASAN = [
  [/stok habis|out of stock/i, 'MERAH', 'kesalahan penjual -> masuk NFR. Sinkronkan stok, arsipkan SKU kosong'],
  [/tidak (mengatur|atur) pengiriman|tepat waktu/i, 'MERAH', 'batal otomatis karena telat atur kirim -> NFR. Pakai `tenggat-kirim` harian'],
  [SALAH_KIRIM, 'KUNING',
    'salah ukuran/varian dikirim = kesalahan packing -> NFR. QC packing: cocokkan SKU & varian di label pesanan dengan barang sebelum segel, pisahkan rak per ukuran/varian, foto/video isi paket'],
  [/ukuran|size/i, 'KUNING', 'ukuran tidak sesuai/size chart: lengkapi Panduan Ukuran dalam cm per varian (fashion: lingkar dada, panjang badan, lebar bahu, panjang lengan), foto produk sedang diukur dengan meteran, tulis toleransi ±1–2 cm dan saran "pilih satu ukuran lebih besar" bila potongan kecil (kategori.md §6, seo-listing.md)'],
  [/warna/i, 'KUNING', 'warna berbeda dengan foto: foto ulang di cahaya alami tanpa filter, satu foto per varian warna, tulis catatan "warna bisa sedikit berbeda karena layar" (seo-listing.md)'],
  [/salah|kurang|tidak sesuai|berbeda|tidak original|palsu/i, 'KUNING', 'retur karena kesalahan penjual -> NFR. Cek QC, foto & deskripsi'],
  [/aktivitas tidak wajar/i, 'KUNING', 'indikasi penyalahgunaan voucher/promo: batasi kuota voucher per pembeli pada SKU promo', 'pembeli'],
  [/tidak ada pembayaran|belum bayar|pembayaran/i, 'KUNING', 'banyak pesanan tak dibayar: tinjau COD / jasa kirim dengan COD', 'pembeli'],
  [/cacat|jahitan|sobek|robek|noda|bolong|tidak berfungsi|tidak bisa (dipakai|digunakan|menyala)|mati total|kedaluwarsa|expired/i, 'KUNING',
    'cacat produk (bukan kerusakan perjalanan): QC produk sebelum dikemas (cek jahitan/fungsi/tanggal kedaluwarsa per unit), tolak stok cacat dari pemasok, catat batch bermasalah'],
  [/pecah|hancur|rusak|bocor|hilang|penyok/i, 'KUNING', 'barang rusak/hilang di perjalanan: aktifkan Asuransi Pengiriman, rekam video packing, perkuat kemasan (bila rusaknya dari produk, bukan perjalanan: QC sebelum kirim)'],
];
// Refund dipecah: pembatalan sebelum kirim (dana kembali, barang tidak keluar -> bukan kerugian retur), sudah direfund (status Selesai /
// Dana Dikembalikan), tidak jadi (permintaan dibatalkan/ditolak), sisanya berpotensi/diproses. Arti "Selesai" = refund ke pembeli [cek].
const SUDAH_REFUND = /selesai|dana dikembalikan|refund(ed)? (berhasil|selesai)|dikembalikan ke pembeli/i, TIDAK_JADI = /dibatalkan|ditolak|tidak jadi/i;
const MENUNGGU = /menunggu tanggapan|perlu ditanggapi|perlu tanggapan|menunggu respons/i;
const kelasRefund = x => (x.jenis === 'Pembatalan' ? 'pembatalan' : SUDAH_REFUND.test(x.status || '') ? 'sudah_direfund' : TIDAK_JADI.test(x.status || '') ? 'tidak_jadi' : 'berpotensi');
function ringkasRetur(kasus, { sekarang = Date.now(), aksi = null, namaProduk = {} } = {}) {
  const B = arr(kasus).map(x => ('jenis' in x ? x : barisRetur(x)));
  const hitung = f => Object.entries(B.reduce((m, x) => { const kk = f(x) ?? '–'; m[kk] = (m[kk] || 0) + 1; return m; }, {})).sort((p, q) => q[1] - p[1]);
  const al = [];
  const alasan = hitung(x => x.alasan);
  for (const [teks, n] of alasan) {
    const a = ATURAN_ALASAN.find(([re]) => re.test(teks)), pct = B.length ? Math.round(n / B.length * 100) : 0, dominan = n >= 3 && pct >= 40;
    if (!a) { // alasan tanpa aturan (mis. "Berubah pikiran"): hanya ditandai bila dominan, tanpa saran otomatis
      if (dominan && teks !== 'tidak diketahui') al.push({ level: 'KUNING', teks: `Pola dominan: "${teks}" ${n}/${B.length} kasus (${pct}%) [cek]: belum ada aturan saran; baca detail kasus (bukti foto/chat) untuk mencari akar masalah.` });
      continue;
    }
    const pembeli = a[3] === 'pembeli';
    const ambang = /tidak wajar/.test(teks) ? 2 : /pembayaran/.test(teks) ? Math.max(3, Math.ceil(B.length * 0.1)) : 1;
    // Pola dominan (>= 40% kasus dan >= 3 kasus) dari sisi penjual = akar masalah -> MERAH, satu baris (menggantikan baris KUNING label yang sama).
    // Alasan bersumber dari pembeli (pembayaran, aktivitas tidak wajar) tidak dinaikkan dan tetap memakai ambangnya sendiri.
    if (dominan && !pembeli) al.push({ level: 'MERAH', teks: `Akar masalah: "${teks}" ${n}/${B.length} kasus (${pct}%): ${a[2]}.` });
    else if (n >= ambang) al.push({ level: a[1], teks: `"${teks}" ${n}×${dominan ? ` (${pct}%)` : ''}: ${a[2]}.` });
  }
  const tenggat_terdekat = B.map(x => ({ x, t: x.tenggat?.find(t => t > sekarang) })).filter(y => y.t).sort((p, q) => p.t - q.t)
    .map(({ x, t }) => ({ return_id: x.return_id, jenis: x.jenis, status: x.status, alasan: x.alasan, tenggat: k.wib(t), sisa_jam: jamLagi(t, sekarang) }));
  const mendesak = tenggat_terdekat.filter(m => m.sisa_jam < 24);
  if (mendesak.length) al.push({ level: 'MERAH', teks: `${mendesak.length} kasus bertenggat < 24 jam (terdekat ${mendesak[0].sisa_jam} jam lagi): tanggapi di Pengembalian/Pembatalan (tanpa tanggapan biasanya diputus untuk pembeli).` });
  const nTanggap = B.filter(x => MENUNGGU.test(x.status || '')).length, tr = num(aksi?.to_respond);
  if (tr != null && tr !== nTanggap) al.push({ level: 'KUNING', teks: `[cek] Hitungan "perlu ditanggapi" API (to_respond ${tr}) ≠ ${nTanggap} kasus berstatus menunggu tanggapan di daftar terbaca (daftar terpotong, status beda definisi, atau data berubah): cocokkan jumlahnya di halaman Pengembalian/Pembatalan sebelum menjawab.` });
  const refund = { sudah_direfund: 0, berpotensi: 0, pembatalan: 0, tidak_jadi: 0 };
  B.forEach(x => { refund[kelasRefund(x)] += x.refund || 0; });
  const per_produk = perProduk(B, namaProduk, R => ({ alasan: Object.entries(R.reduce((m, x) => ({ ...m, [x.alasan]: (m[x.alasan] || 0) + 1 }), {})).sort((p, q) => q[1] - p[1]).slice(0, 3),
    refund: R.filter(x => kelasRefund(x) !== 'pembatalan').reduce((s, x) => s + (x.refund || 0), 0) }));
  return { sekarang: k.wib(sekarang), jumlah: B.length, per_jenis: hitung(x => x.jenis), per_alasan: alasan, per_status: hitung(x => x.status), per_kurir: hitung(x => x.kurir), per_solusi: hitung(x => x.solusi),
    refund_total: B.reduce((s, x) => s + (x.refund || 0), 0), refund, per_produk, menunggu_tanggapan: nTanggap, mendesak, tenggat_terdekat, aksi, level: terburuk(al.map(x => x.level)), alasan: al };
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

// ---------- gudang & pemenuhan (multi-gudang, Dikelola Shopee) ----------
// Teramati 11-12-2026 (toko uji 1 gudang): stock_detail.total_seller_stock / total_shopee_stock / model_shopee_stock_sold_out /
// advanced_stock.in_transit_stock, model tag.is_partial_fulfillment. Rincian stok per lokasi di toko multi-gudang belum teramati:
// diterima bila berupa larik {location_id, stock|sellable_stock} (Open API v2: seller_stock[location_id, stock], edu 14866) [cek].
const LARIK_LOKASI = ['seller_stock_list', 'seller_stock', 'location_stock_list', 'warehouse_stock_list'];
function stokPerLokasi(sd) {
  const L = LARIK_LOKASI.map(kk => sd?.[kk]).find(x => Array.isArray(x) && x.length) || [];
  return L.map(x => ({ gudang: String(x.location_id ?? x.warehouse_id ?? '?'), stok: num(x.stock ?? x.sellable_stock ?? x.available_stock ?? x.current_stock) ?? 0 }));
}
// search_product_list -> baris per model (tanpa gambar/harga).
function barisStok(produk) {
  return arr(produk).flatMap(p => (arr(p.model_list).length ? p.model_list : [p]).map(m => {
    const sd = m.stock_detail || p.stock_detail || {};
    return { produk_id: p.id ?? null, model_id: m === p ? null : m.id ?? null, nama: String(p.name || '').slice(0, 60) + (m !== p && m.name ? ` / ${String(m.name).slice(0, 30)}` : ''),
      stok_penjual: num(sd.total_seller_stock) ?? num(sd.total_available_stock) ?? 0, stok_shopee: num(sd.total_shopee_stock) ?? 0, shopee_habis: !!sd.model_shopee_stock_sold_out,
      transit: num(sd.advanced_stock?.in_transit_stock) ?? 0, parsial: !!(m.tag?.is_partial_fulfillment ?? p.tag?.is_partial_fulfillment), per_lokasi: stokPerLokasi(sd) };
  }));
}
const daftarNama = L => L.slice(0, 5).map(r => `"${r.nama}"`).join(', ') + (L.length > 5 ? ` +${L.length - 5} lagi` : '');
// profil: { multi_gudang, alamat: { pickup, retur, first_mile[] } } dari kumpulGudang. Tanpa data gudang -> HIJAU (perilaku lama).
function nilaiStokGudang(baris, profil = {}) {
  const B = arr(baris), al = [];
  const lokasi = [...new Set(B.flatMap(r => r.per_lokasi.map(x => x.gudang)))];
  const dikelola = B.some(r => r.stok_shopee > 0 || r.shopee_habis || r.transit > 0 || r.parsial);
  const multi = !!profil.multi_gudang || lokasi.length > 1;
  const bolong = B.filter(r => r.per_lokasi.length > 1 && r.per_lokasi.some(x => x.stok <= 0) && r.per_lokasi.some(x => x.stok > 0));
  if (bolong.length) al.push({ level: 'KUNING', teks: `${bolong.length} SKU kosong di sebagian gudang (${daftarNama(bolong)}): pembeli dekat gudang itu dilayani dari gudang lebih jauh (ongkir & estimasi tiba naik, pesanan bisa terpecah) dan produk hilang dari filter lokasi gudang itu. Pindahkan/isi stok (edu 14866).` });
  const habisShopee = B.filter(r => r.shopee_habis && r.stok_shopee <= 0);
  if (habisShopee.length) al.push({ level: 'KUNING', teks: `${habisShopee.length} SKU stok gudang Shopee habis (${daftarNama(habisShopee)}): pesanan jatuh ke gudang sendiri (kemas & kirim sendiri, tenggat biasa) atau tidak terjual bila stok sendiri 0. Kirim inbound ulang [cek alur].` });
  const transit = B.filter(r => r.transit > 0);
  if (transit.length) al.push({ level: 'HIJAU', teks: `${transit.length} SKU punya stok dalam perjalanan ke gudang Shopee (${transit.reduce((s, r) => s + r.transit, 0)} unit): belum bisa dijual.` });
  const A = profil.alamat || {};
  if (A.pickup && A.retur && String(A.pickup) !== String(A.retur)) al.push({ level: 'HIJAU', teks: 'Alamat retur berbeda dari alamat pickup: barang retur tidak kembali ke gudang pengirim, catat saat cek stok fisik.' });
  if (arr(A.first_mile).length > 1) al.push({ level: 'HIJAU', teks: `${A.first_mile.length} alamat pickup first-mile terdaftar: pastikan jam pickup tiap alamat diatur.` });
  if (multi && !lokasi.length) al.push({ level: 'KUNING', teks: 'Multi-Gudang aktif tetapi stok per lokasi tidak terbaca dari search_product_list [cek nama field]: analisa per gudang TIDAK berjalan. Cek stok per gudang manual di Produk Saya / Gudang Saya.' });
  if (!multi && !dikelola) al.push({ level: 'HIJAU', teks: '1 gudang, tanpa Dikelola Shopee: analisa per gudang tidak diperlukan, pakai aturan stok biasa (operasional.md §7).' });
  const per_gudang = lokasi.length ? Object.fromEntries(lokasi.map(g => [g, { sku: B.filter(r => r.per_lokasi.some(x => x.gudang === g)).length, kosong: B.filter(r => r.per_lokasi.some(x => x.gudang === g && x.stok <= 0)).length, unit: B.reduce((s, r) => s + (r.per_lokasi.find(x => x.gudang === g)?.stok || 0), 0) }])) : null;
  return { multi_gudang: multi, dikelola_shopee: dikelola, jumlah_sku: B.length, per_gudang, sku_bolong: bolong.map(r => r.nama), level: terburuk(al.map(x => x.level)), alasan: al };
}
async function kumpulGudang(get, { halaman = 3 } = {}) {
  const err = {}, D = { produk: [] };
  const coba = async (kunci, fn) => { try { return await fn(); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  D.whitelist = await coba('whitelist', async () => (await get('/api/seller_address/v1/warehouse/whitelist/check/'))?.is_warehouse ?? null);
  D.mwh = await coba('mwh', async () => { const j = await get('/api/seller_address/v1/check_mart_outlet_shop_with_warehouse/'); return { is_using_mwh: j?.is_using_mwh ?? null, show_outlet_tab: j?.show_outlet_tab ?? null }; });
  D.alamat = await coba('alamat', async () => { const d = (await get('/api/v3/general/get_shop_address'))?.data || {}; // hanya id, tanpa isi alamat
    return { pickup: d.pickup_address_id ?? null, retur: d.return_address_id ?? null, first_mile: arr(d.first_mile_pickup_address_ids), inbound: d.inbound_address_id || null }; });
  D.toko = await coba('toko', async () => { const d = (await get('/api/mkt/cmt/commonscene/get_shop_metric', { method: 'POST', body: {} }))?.data || {}; return { is_new_shop: d.is_new_shop ?? null, is_managed: d.is_managed ?? null }; });
  let tertua = null, nProduk = 0;
  for (let p = 1; p <= halaman; p++) {
    const d = await coba('produk_' + p, async () => (await get(`/api/v3/opt/mpsku/list/v2/search_product_list?page_number=${p}&page_size=48&list_type=live_all`))?.data);
    const L = arr(d?.products);
    L.forEach(x => { const t = ms(x.create_time); if (t && (!tertua || t < tertua)) tertua = t; });
    D.produk.push(...barisStok(L)); nProduk += L.length; // D.produk = baris per MODEL, total = jumlah PRODUK
    if (!L.length || nProduk >= (num(d?.page_info?.total) || 0)) break;
    if (p === halaman) err.terpotong = `lebih dari ${halaman * 48} produk (--halaman)`;
  }
  D.produk_tertua = tertua;
  return { ...D, _error: err };
}

// ---------- tahap toko (jalur toko baru, references/toko-baru.md §1) ----------
// Masukan dari snapshot: is_new_shop (get_shop_metric), pesanan_30 (tren.d30.pesanan), umur_hari (produk tertua / tanggal buka toko).
// shortcut: umur_hari = proksi create_time produk live tertua; toko lama yang membuat ulang semua listing terbaca muda.
// Karena itu is_new_shop (bila terbaca) didahulukan; ganti dengan tanggal buka toko bila field-nya ditemukan.
// nol/awal/tumbuh HANYA untuk toko muda (baru, atau umur < 90 hari bila is_new_shop tak terbaca). Toko lama < 10 pesanan = 'sepi': alarm tetap penuh.
function tahapToko({ is_new_shop = null, pesanan_30 = null, umur_hari = null } = {}) {
  const u = num(umur_hari), baru = is_new_shop != null ? is_new_shop === true || is_new_shop === 1 : u != null && u >= 0 && u < 30;
  // is_new_shop terbaca false -> proksi umur diabaikan (salah tebak = alarm tetap penuh, kegagalan yang aman).
  const muda = baru || (is_new_shop == null && u != null && u >= 0 && u < 90);
  const p = num(pesanan_30); // negatif = data rusak -> tidak diketahui
  const tahap = p != null && p < 0 ? 'tidak diketahui' : p == null ? (baru ? 'awal' : 'tidak diketahui') : muda ? (p === 0 ? 'nol' : p < 10 ? 'awal' : p < 100 ? 'tumbuh' : 'normal') : p < 10 ? 'sepi' : 'normal';
  const rujukan = { nol: 'toko-baru.md §3 (0 → 10 pesanan)', awal: 'toko-baru.md §3 (0 → 10 pesanan)', tumbuh: 'toko-baru.md §4 (10 → 100 pesanan)',
    sepi: 'strategi.md §3 (toko lama sepi: diagnosa penurunan, alarm tetap aktif)', normal: 'strategi.md §3', 'tidak diketahui': 'jalankan analisa-toko.js dulu' }[tahap];
  // tekan_alarm: hanya toko muda tahap nol/awal boleh menurunkan alarm volume/hari-tanpa-pesanan dari KUNING ke info.
  return { tahap, baru, muda, tekan_alarm: tahap === 'nol' || tahap === 'awal', baseline_30_hari: p != null && p >= 10, rujukan };
}

module.exports = { parseSekarang, perProduk, daftarItem, cari, daftarDengan, ekstrakPesanan, nilaiTenggat, kumpulTenggat, barisRetur, ringkasRetur, kumpulRetur, ringkasEkspor, kumpulEkspor, JENIS_EKSPOR, BODY_RETUR,
  stokPerLokasi, barisStok, nilaiStokGudang, kumpulGudang, tahapToko };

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
let SNAP = null; // isi file --file (untuk shop_id & waktu ambil)
async function data(area, fn) {
  if (ada(a.file)) { SNAP = baca(a.file); return SNAP.data; }
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return r.data;
}
const tokoId = () => (ada(a.shop) ? String(a.shop) : SNAP?.shop_id != null ? String(SNAP.shop_id) : null);
// Snapshot terbaru suatu area di shopee-data (SHOPEE_DATA_DIR); null bila tidak ada.
function terbaruArea(shop, area) {
  try {
    const dir = c.dataDir(shop, area), f = fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().at(-1);
    return f ? baca(path.join(dir, f)) : null;
  } catch { return null; }
}
function namaProduk(shop) {
  try { const P = baca(path.join(c.dataDir(shop), 'profil.json')); return Object.fromEntries(arr(P.produk).map(p => [String(p.item_id), String(p.nama || '').replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 60)])); } catch { return {}; }
}
// Acuan waktu: --sekarang, selain itu jam sekarang. Snapshot --file yang lebih tua dari 3 jam diberi peringatan (sisa jam dihitung dari sekarang).
function acuanWaktu() {
  const t = parseSekarang(a.sekarang), diambil = SNAP?.diambil ? Date.parse(SNAP.diambil) : null;
  const basi = !ada(a.sekarang) && diambil && t - diambil > 3 * JAM ? `Snapshot diambil ${SNAP.diambil} (${Math.round((t - diambil) / JAM)} jam lalu): sisa jam dihitung dari sekarang; pakai --sekarang ${SNAP.diambil.slice(0, 16)} untuk menilai pada waktu snapshot.` : null;
  return { t, basi };
}
const jamTeks = x => (x == null ? '–' : `${x > 0 ? '+' : ''}${String(x).replace('.', ',')} j`);

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'tenggat-kirim') {
    const D = await data('tenggat-kirim', ({ baca: g, me }) => kumpulTenggat(g, { shopId: me.shop_id, maks: Number(a.maks) || 40 }));
    const { t, basi } = acuanWaktu(), shop = tokoId();
    let poin = ada(a.poin) ? Number(a.poin) : null, asalPoin = ada(a.poin) ? '--poin' : null;
    if (poin == null && shop) { const S = terbaruArea(shop, 'kesehatan')?.data; const v = num(S?.poin?.total_point) ?? num(S?.overview?.penalty_point); if (v != null) { poin = v; asalPoin = 'snapshot kesehatan terbaru'; } }
    const o = nilaiTenggat(D.pesanan, { sekarang: t, instantBelumCetak: D.instant?.to_print_count || 0, multiGudang: a['multi-gudang'] === true, poin, namaProduk: shop ? namaProduk(shop) : {} });
    return cetak({ ...o, asal_poin: asalPoin, peringatan_waktu: basi, instant: D.instant, belum_diproses: D.belum_diproses, error: D._error }, x => [`# Tenggat kirim: ${x.level} (${x.jumlah} pesanan; ${Object.entries(x.per_kategori).map(([kk, n]) => `${kk} ${n}`).join(', ') || 'kosong'})`,
      `Acuan waktu ${x.sekarang.slice(0, 16).replace('T', ' ')} WIB${x.poin != null ? ` · poin penalti ${x.poin} (${x.asal_poin})` : ''}.`, x.peringatan_waktu ? `PERINGATAN: ${x.peringatan_waktu}` : '',
      x.instant ? `Instant: ${x.instant.count ?? 0} pesanan, belum dicetak ${x.instant.to_print_count ?? 0}.` : '', x.belum_diproses ? `Belum diproses (versi Mode Libur): pesanan ${x.belum_diproses.pesanan ?? '–'}, retur ${x.belum_diproses.retur ?? '–'}.` : '',
      x.per_gudang ? 'Per gudang: ' + Object.entries(x.per_gudang).map(([g, v]) => `${g} ${v.level} (${v.jumlah} pesanan, MERAH ${v.merah}, terlambat ${v.terlambat})`).join('; ') : '',
      x.per_produk.length ? 'Per produk: ' + x.per_produk.slice(0, 8).map(p => `${p.nama || p.item_id} ${p.jumlah} (terlambat ${p.terlambat})`).join('; ') : '', '',
      x.pesanan.length ? tabel(['Level', 'order_id', 'Tahap', 'Batas kirim', 'Sisa kirim', 'Batal otomatis', 'Sisa batal', 'Kategori', 'Aksi'], x.pesanan.map(p => [p.level, p.order_id, p.tahap, p.batas_kirim?.slice(0, 16).replace('T', ' '), jamTeks(p.sisa_jam_kirim), p.batas_batal?.slice(0, 16).replace('T', ' '), jamTeks(p.sisa_jam_batal), p.kategori, p.aksi])) : 'Tidak ada pesanan perlu dikirim.',
      '', ...daftar(x), ...galat(x.error), '', 'Rincian pesanan: https://seller.shopee.co.id/portal/sale/order/<order_id>. Atur kirim/cetak dilakukan user.'].filter(s => s !== '').join('\n'));
  }
  if (cmd === 'retur') {
    const D = await data('retur', ({ baca: g }) => kumpulRetur(g, { halaman: Number(a.halaman) || 3 }));
    const { t, basi } = acuanWaktu(), shop = tokoId();
    const o = ringkasRetur(D.kasus, { sekarang: t, aksi: D.aksi, namaProduk: shop ? namaProduk(shop) : {} });
    return cetak({ ...o, peringatan_waktu: basi, error: D._error }, x => [`# Retur/batal/gagal kirim: ${x.level} (${x.jumlah} kasus terbaru)`,
      `Acuan waktu ${x.sekarang.slice(0, 16).replace('T', ' ')} WIB.`, x.peringatan_waktu ? `PERINGATAN: ${x.peringatan_waktu}` : '',
      `Refund: sudah direfund ${rp(x.refund.sudah_direfund)} · berpotensi/diproses ${rp(x.refund.berpotensi)} · pembatalan sebelum kirim ${rp(x.refund.pembatalan)} (bukan kerugian retur)${x.refund.tidak_jadi ? ` · tidak jadi ${rp(x.refund.tidak_jadi)}` : ''}. Total nilai kasus ${rp(x.refund_total)}.`,
      `Jenis: ${pasang(x.per_jenis)}`, `Status: ${pasang(x.per_status.slice(0, 6))}`, `Kurir: ${pasang(x.per_kurir.slice(0, 6))}`,
      x.aksi ? `Perlu ditanggapi (API): ${x.aksi.to_respond ?? '–'} · di daftar: ${x.menunggu_tanggapan}` : '', '',
      '## Per alasan (label persis)', ...x.per_alasan.slice(0, 12).map(([al, n]) => `- ${al}: ${n} (${Math.round(n / x.jumlah * 100)}%)`),
      ...(x.per_produk.length ? ['', '## Per produk', ...x.per_produk.slice(0, 10).map(p => `- ${p.nama || 'item ' + p.item_id} (item_id ${p.item_id}${p.model_id.length ? `, model ${p.model_id.join('/')}` : ''}): ${p.jumlah} kasus; ${p.alasan.map(([al, n]) => `${al} ${n}`).join(', ')}; refund retur ${rp(p.refund)}`)] : []),
      ...(x.tenggat_terdekat.length ? ['', '## Tenggat (sisa jam)', ...x.tenggat_terdekat.slice(0, 10).map(m => `- ${m.jenis} ${m.return_id ?? ''} (${m.status ?? '–'}): ${m.tenggat.slice(0, 16).replace('T', ' ')} WIB, ${jamTeks(m.sisa_jam)}`)] : []),
      '', ...daftar(x), ...galat(x.error)].filter(s => s !== '').join('\n'));
  }
  if (cmd === 'ekspor') {
    const jenis = ada(a.jenis) ? String(a.jenis).split(',').map(s => s.trim()).filter(s => /^[a-z0-9_]+$/.test(s)) : JENIS_EKSPOR;
    const D = await data('ekspor', ({ baca: g }) => kumpulEkspor(g, { jenis }));
    const o = ringkasEkspor(D.per);
    return cetak({ ...o, error: D._error }, x => [`# Riwayat ekspor laporan (${x.jumlah} entri)`, ...Object.entries(x.terakhir).map(([kk, b]) => `- ${kk}: terakhir ${b.dibuat ?? '–'} (${b.umur_hari ?? '?'} hari), ${b.baris ?? '?'} baris${b.file ? `, ${b.file}` : ''}`),
      '', ...daftar(x), ...galat(x.error)].join('\n'));
  }
  if (cmd === 'gudang') {
    const D = await data('gudang', ({ baca: g }) => kumpulGudang(g, { halaman: Number(a.halaman) || 3 }));
    const o = nilaiStokGudang(D.produk, { multi_gudang: D.mwh?.is_using_mwh === true || D.whitelist === true, alamat: D.alamat });
    const umur = D.produk_tertua ? Math.floor((Date.now() - D.produk_tertua) / (24 * JAM)) : null;
    return cetak({ ...o, whitelist_gudang: D.whitelist, mwh: D.mwh, alamat: D.alamat, toko: D.toko, umur_produk_tertua_hari: umur, error: D._error }, x => [`# Gudang & pemenuhan: ${x.level} (${x.jumlah_sku} SKU)`,
      `Multi-Gudang: ${x.multi_gudang ? 'aktif' : 'tidak'} (whitelist ${x.whitelist_gudang ?? '–'}, is_using_mwh ${x.mwh?.is_using_mwh ?? '–'}) · Dikelola Shopee: ${x.dikelola_shopee ? 'ada stok/aktivitas' : 'tidak terlihat'}`,
      `Alamat (id): pickup ${x.alamat?.pickup ?? '–'}, retur ${x.alamat?.retur ?? '–'}, first-mile ${x.alamat?.first_mile?.length || 0}`,
      `Sinyal toko baru: is_new_shop ${x.toko?.is_new_shop ?? '–'}, produk tertua ${x.umur_produk_tertua_hari ?? '?'} hari (lihat toko-baru.md §1)`,
      x.per_gudang ? '\n' + tabel(['Gudang', 'SKU', 'SKU kosong', 'Unit'], Object.entries(x.per_gudang).map(([g, v]) => [g, v.sku, v.kosong, v.unit])) : '',
      '', ...daftar(x), ...galat(x.error), '', 'Pengaturan gudang/stok/alamat = MUTASI: dilakukan user di Pengaturan Toko > Gudang Saya / Alamat Saya.'].filter(s => s !== '').join('\n'));
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
