#!/usr/bin/env node
// Keuangan & tarif (baca-saja): rekonsiliasi potongan nyata per pesanan vs fees.js, pantau artikel biaya Edu Hub (usulan,
// TIDAK menimpa data/tarif.json), pantau program penjual. Bantuan: node keuangan.js --help
// Logika = fungsi murni yang diekspor (diuji di tests/keuangan.test.js). Sumber: eksplorasi 10-12-2026 (research
// pesanan-keuangan §2b/§3, tarif-publik, data-program §2c/§2e); rujukan references/biaya.md, sumber.md.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const c = require('./cdp');
const k = require('./lib-kolektor');
const f = require('./fees');
const { isi, pengumpul } = require('./insight');

const BANTUAN = `Keuangan & tarif (baca-saja).

  node keuangan.js rekon      --port <p> --shop <id> [--n 10] [--order <id,id>]   rincian penghasilan nyata vs rumus fees.js
        |selisih| <= Rp3 = OK; komponen baru/berubah ditandai. Data pembeli tidak disimpan.
  node keuangan.js tarif-sync --port <p> --shop <id> [--artikel <id,id>] [--kategori <id,id>] [--maks 8]
        pantau artikel biaya & kategori Edu Hub (hash, rtime, angka); keluarkan USULAN perubahan data/tarif.json
  node keuangan.js program    --port <p> --shop <id>     program diikuti/ditawarkan, tarif S&K, free trial H-3, syarat
  Semua: --file <snapshot> (tanpa browser), --lama <snapshot> (pembanding), --json.
  Exit: 0 OK · 2 ada selisih/usulan/ALERT · 1 error · 3-6 lihat cdp.js`;

const arr = x => (Array.isArray(x) ? x : []);
const r2 = x => Math.round(x * 100) / 100;
const rp = x => (x == null ? '–' : f.rp(x));
const T = (lvl, teks) => ({ lvl, teks });
const urut = L => [...L].sort((a, b) => ['MERAH', 'KUNING', 'INFO'].indexOf(a.lvl) - ['MERAH', 'KUNING', 'INFO'].indexOf(b.lvl));

// ================= C1 rekonsiliasi penghasilan per pesanan =================
// field_id rincian penghasilan penjual (pesanan-keuangan.md §2b, eksplorasi 10-12-2026).
const FID = { SUB: 1, HARGA: 2, ONGKIR: 50, PLATFORM: 4100, ADMIN: 151, PROSES: 176, GOX: 4101, LAYANAN: 4102, PROMOSI: 4103, AMS: 166, LAIN: 4104, PAJAK: 173, PPH: 5005, ESCROW: 250 };
const TOLERANSI = 3; // Rp per pesanan: tiap komponen dibulatkan terpisah (selisih nyata 0..-1 pada 7 pesanan)

// Pohon breakdown -> daftar datar {id, induk, kode, label, rp}. Uang API ×100.000 -> Rp.
function rata(b, induk = null, out = []) {
  for (const x of arr(b)) { out.push({ id: x.field_id, induk, kode: x.field_name, label: x.display_name, rp: k.rp100k(x.amount) ?? 0, ext: x.ext_info }); rata(x.sub_breakdown, x.field_id, out); }
  return out;
}
// Respons get_one_order + get_order_income_components -> ringkasan angka saja (tanpa nama/alamat pembeli).
function ringkasPenghasilan(id, o, d) {
  const penjual = rata(d?.seller_income_breakdown?.breakdown);
  const fee = penjual.filter(x => x.id === FID.ADMIN).flatMap(x => arr(x.ext?.commission_fee_infos)).map(i => Number(i.fee_rate) / 1000).filter(Number.isFinite);
  const items = arr(d?.order_item_list?.order_items), qty = items.reduce((s, i) => s + (Number(i.amount) || 0), 0) || arr(o?.order_items).reduce((s, i) => s + (Number(i.amount) || 0), 0);
  return { order_id: String(id), dibuat: o?.create_time ?? null, status: d?.order_info?.status ?? o?.status ?? null, qty: qty || 1, fee_rate: fee,
    penjual: penjual.map(({ ext, ...x }) => x), pembeli: rata(d?.buyer_payment_breakdown?.breakdown).map(({ ext, induk, ...x }) => x),
    penyesuaian: k.rp100k(d?.adjustment_info?.total_adjustment_amount) ?? 0 };
}

async function kumpulRekon(get, { n = 10, order = null } = {}) {
  let ids = order;
  if (!ids) {
    const j = isi(await get('/api/v3/order/search_order_list_index', { method: 'POST', body: { order_list_tab: 500, entity_type: 1, pagination: { from_page_number: 1, page_number: 1, page_size: n }, filter: { fulfillment_type: 0, is_drop_off: 0, fulfillment_source: 0, action_filter: 0 } } }));
    ids = arr(j?.index_list).map(x => x.order_id).slice(0, n);
  }
  const pesanan = [], err = {};
  for (const id of ids) {
    try {
      const o = isi(await get(`/api/v3/order/get_one_order?order_id=${id}`));
      const d = isi(await get('/api/v4/accounting/pc/seller_income/income_detail/get_order_income_components', { method: 'POST', body: { order_id: Number(id), components: [2, 3, 4, 5] } }));
      pesanan.push(ringkasPenghasilan(id, o, d));
    } catch (e) { if (e.exit) throw e; err[id] = e.message; }
  }
  return { pesanan, _error: err };
}

function jenisLayanan(label) {
  const s = String(label || '');
  if (/XTRA\s*(\+|plus)/i.test(s)) return 'promo_xtra_plus';
  if (/promo\s*xtra/i.test(s)) return 'promo_xtra';
  if (/live/i.test(s)) return 'live';
  if (/video/i.test(s)) return 'video';
  if (/spaylater/i.test(s)) return 'spaylater';
  return null;
}

// Satu pesanan: komponen nyata vs rumus fees.js (tarif menurut tanggal pesanan DIBUAT). Non-Mall [cek Mall].
function rekonPesanan(P, { toleransi = TOLERANSI } = {}) {
  const S = P.penjual, by = id => S.find(x => x.id === id), anak = id => S.filter(x => x.induk === id);
  const nilai = id => Math.abs(by(id)?.rp || 0);
  const sub = (by(FID.SUB) || by(FID.HARGA))?.rp, qty = P.qty || 1;
  const tgl = P.dibuat ? k.tanggalWIB(new Date(P.dibuat * 1000)) : null;
  const temuan = [], baris = [];
  if (!(sub > 0)) return { order_id: P.order_id, dibuat: tgl, status: 'CEK', temuan: [T('KUNING', 'Subtotal pesanan tidak terbaca.')], baris };
  const admin = nilai(FID.ADMIN), proses = nilai(FID.PROSES), gox = nilai(FID.GOX), pph = nilai(FID.PPH) || nilai(FID.PAJAK);
  const mg = [...anak(FID.GOX), by(FID.GOX)].map(x => x?.label || '').join(' ').match(/Ukuran\s+(Biasa|Khusus).*?Kategori\s+([A-H])/i);
  const pctDari = x => (x / sub) * 100;
  let lay = (anak(FID.LAYANAN).length ? anak(FID.LAYANAN) : by(FID.LAYANAN) ? [by(FID.LAYANAN)] : []).filter(x => x.rp).map(x => ({ label: x.label, rp: Math.abs(x.rp), jenis: jenisLayanan(x.label) }));
  // Label generik "Biaya Layanan" tanpa rincian: tebak dari persen (4,5 = Promo XTRA, 6,5 = XTRA+).
  lay = lay.map(x => x.jenis ? x : { ...x, jenis: [['promo_xtra', f.T.program.promo_xtra.pct], ['promo_xtra_plus', f.T.program.promo_xtra_plus.pct]].find(([, p]) => Math.abs(pctDari(x.rp) - p) < 0.05)?.[0] || null });
  const ada = j => lay.some(x => x.jenis === j), layRp = j => lay.filter(x => x.jenis === j).reduce((s, x) => s + x.rp, 0);
  const kanal = ada('live') ? 'live' : ada('video') ? 'video' : undefined;
  const rates = [...new Set(P.fee_rate || [])];
  const rateAdmin = rates.length === 1 ? rates[0] : r2(pctDari(admin));
  if (rates.length > 1) temuan.push(T('INFO', `Beberapa kategori (admin ${rates.join('/')}%): admin dibandingkan memakai persen gabungan.`));
  if (gox && !mg) temuan.push(T('KUNING', 'GOX dipotong tetapi grup/ukuran tidak terbaca dari label; GOX tidak direkonsiliasi.'));
  // Voucher penjual: hanya mengurangi basis bila admin nyata cocok dengan basis (subtotal − voucher). Voucher didanai Shopee tidak.
  const v = Math.abs(P.pembeli?.find(x => /SELLER_VOUCHER/i.test(x.kode || ''))?.rp || 0);
  const vPenjual = v && Math.abs(admin - rateAdmin / 100 * (sub - v)) < Math.abs(admin - rateAdmin / 100 * sub) ? v : 0;
  if (v) temuan.push(T('INFO', vPenjual ? `Voucher toko ${rp(v)} ditanggung penjual (basis biaya turun).` : `Voucher toko ${rp(v)} tidak mengurangi penghasilan: didanai Shopee.`));
  let komp;
  try {
    komp = f.komponen({ admin: rateAdmin, gox: !!(gox && mg), goxGrup: mg?.[2], ukuran: /khusus/i.test(mg?.[1] || '') ? 'khusus' : 'biasa',
      promoXtra: ada('promo_xtra'), promoXtraPlus: ada('promo_xtra_plus'), kanal, pph22: pph > 0, tanggal: tgl || undefined });
  } catch (e) { return { order_id: P.order_id, dibuat: tgl, status: 'CEK', temuan: [...temuan, T('KUNING', e.message)], baris }; }
  const h = f.hitung({ harga: sub / qty, qty, voucher: vPenjual, komp });
  const nyataUntuk = nama => (nama === 'admin' ? admin : /^GOX/.test(nama) ? gox : /^Promo XTRA\+/.test(nama) ? layRp('promo_xtra_plus') : /^Promo XTRA/.test(nama) ? layRp('promo_xtra')
    : /^(live|video) XTRA/.test(nama) ? layRp(kanal) : nama === 'PPh 22' ? pph : 0);
  for (const b of h.pesanan.biaya) baris.push({ nama: b.nama, pct_tabel: b.pct, rp_rumus: b.rp, rp_nyata: nyataUntuk(b.nama) });
  if (pph && !komp.some(x => x.nama === 'PPh 22')) baris.push({ nama: 'PPh 22', pct_tabel: null, rp_rumus: 0, rp_nyata: pph });
  for (const x of lay.filter(x => !x.jenis || x.jenis === 'spaylater')) baris.push({ nama: `layanan: ${x.label}`, pct_tabel: null, rp_rumus: 0, rp_nyata: x.rp, baru: true });
  baris.push({ nama: 'proses', pct_tabel: null, rp_rumus: h.pesanan.proses, rp_nyata: proses });
  for (const b of baris) { b.pct_nyata = r2(pctDari(b.rp_nyata)); b.selisih = b.rp_nyata - b.rp_rumus; }
  const selisih = baris.reduce((s, b) => s + b.selisih, 0);
  const petunjuk = { admin: 'persen admin kategori berubah?', GOX: `tarif/grup GOX berubah? (pesanan dibuat ${tgl}; tabel ${/lama/.test(komp.find(x => /^GOX/.test(x.nama))?.nama || '') ? 'lama' : 'baru'})`, PPh: 'status PPh 22 toko berubah (muncul/hilang)?', proses: 'biaya proses berubah?' };
  for (const b of baris.filter(b => Math.abs(b.selisih) > toleransi))
    temuan.push(T(b.baru ? 'MERAH' : 'KUNING', `${b.nama}: nyata ${rp(b.rp_nyata)} (${b.pct_nyata}%) vs rumus ${rp(b.rp_rumus)}${b.pct_tabel != null ? ` (tabel ${b.pct_tabel}%)` : ''}${b.baru ? ' — biaya baru/tak dikenal' : ''}. ${petunjuk[b.nama.split(' ')[0]] || ''}`.trim()));
  // Di luar rumus harga (dilaporkan, tidak masuk selisih): AMS/promosi, biaya lainnya, platform lain (mis. Mall), ongkir, penyesuaian.
  const lain = [
    ...anak(FID.PROMOSI).concat(anak(FID.PROMOSI).length ? [] : [by(FID.PROMOSI)]).filter(x => x?.rp).map(x => ({ nama: x.id === FID.AMS ? 'komisi AMS' : x.label, rp: Math.abs(x.rp) })),
    ...anak(FID.LAIN).concat(anak(FID.LAIN).length ? [] : [by(FID.LAIN)]).filter(x => x?.rp).map(x => ({ nama: `lainnya: ${x.label}`, rp: Math.abs(x.rp), cek: true })),
    ...anak(FID.PLATFORM).filter(x => x.rp && ![FID.ADMIN, FID.PROSES].includes(x.id)).map(x => ({ nama: `platform: ${x.label}`, rp: Math.abs(x.rp), cek: true })),
  ];
  for (const x of lain.filter(x => x.cek)) temuan.push(T('KUNING', `${x.nama} ${rp(x.rp)} (di luar rumus; pre-order/asuransi/hemat kirim/biaya Mall?).`));
  const ongkir = by(FID.ONGKIR)?.rp || 0;
  if (Math.abs(ongkir) > toleransi) temuan.push(T('KUNING', `Ongkir bersih ${rp(ongkir)} (biasanya 0: ongkir kurir ditutup Shopee).`));
  if (P.penyesuaian) temuan.push(T('KUNING', `Penyesuaian ${rp(P.penyesuaian)}.`));
  const escrow = by(FID.ESCROW)?.rp ?? null, jumlah = S.filter(x => x.induk == null && x.id !== FID.ESCROW && !(x.id === FID.HARGA && by(FID.SUB))).reduce((s, x) => s + x.rp, 0);
  if (escrow != null && Math.abs(escrow - jumlah) > toleransi) temuan.push(T('KUNING', `Total penghasilan ${rp(escrow)} ≠ jumlah komponen ${rp(jumlah)}: ada komponen tak terpetakan.`));
  const ok = Math.abs(selisih) <= toleransi && !baris.some(b => b.baru) && !(gox && !mg);
  return { order_id: P.order_id, dibuat: tgl, qty, subtotal: sub, admin_pct: rateAdmin, gox_grup: mg ? `${mg[2]} ${mg[1].toLowerCase()}` : null, layanan: lay.map(x => x.jenis || x.label),
    pph: pph > 0, voucher_penjual: vPenjual, baris, lain, escrow, selisih, status: ok ? 'OK' : 'CEK', temuan };
}

function ringkasRekon(D, opsi) {
  const hasil = arr(D.pesanan).map(p => rekonPesanan(p, opsi));
  const terbaru = [...hasil].filter(x => x.dibuat).sort((a, b) => (a.dibuat < b.dibuat ? 1 : -1))[0];
  const L = hasil.flatMap(x => x.temuan.filter(t => t.lvl !== 'INFO').map(t => T(t.lvl, `Pesanan ${x.order_id} (${x.dibuat}): ${t.teks}`)));
  const cek = hasil.filter(x => x.status === 'CEK').length;
  if (hasil.length && !cek) L.push(T('INFO', `${hasil.length} pesanan cocok dengan rumus (|selisih| ≤ Rp${opsi?.toleransi ?? TOLERANSI}).`));
  return { jumlah: hasil.length, ok: hasil.length - cek, cek, hasil,
    profil_usulan: terbaru && { dasar: `pesanan ${terbaru.order_id} dibuat ${terbaru.dibuat}`, gox: !!terbaru.gox_grup, promo_xtra: terbaru.layanan.includes('promo_xtra'), promo_xtra_plus: terbaru.layanan.includes('promo_xtra_plus'), pph22: terbaru.pph },
    admin_terlihat: [...new Set(hasil.map(x => x.admin_pct).filter(x => x != null))], gox_terlihat: [...new Set(hasil.map(x => x.gox_grup).filter(Boolean))],
    temuan: urut(L), error: D._error || {} };
}

// ================= C2 tarif-sync (Edu Hub) =================
// Artikel biaya yang dipantau + kategori Edu (INDEKS C2, references/sumber.md §3). Tanggal = rtime saat eksplorasi 10-12-2026.
const ARTIKEL_BIAYA = [18196, 27684, 7216, 15965, 3489, 28568, 19969, 26718, 25787, 27810, 6756, 26517, 28672, 27370, 7187, 16055, 26720, 19113];
const KATEGORI_EDU = { 271: 'Biaya Penjual', 395: 'Program Shopee', 1820: 'Update Kebijakan', 2203: 'Update Logistik', 1881: 'FAQ Penjual', 275: 'Analisa Performa Toko', 330: 'Iklan Shopee', 2232: 'Penjual Star' };
const KATEGORI_HARIAN = [271, 395, 1820];
const MAKS_HALAMAN = 8;

function teksBersih(html) {
  return String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n))).replace(/\s+/g, ' ').trim();
}
// Angka persen & rupiah dalam teks Indonesia: "4,5%", "2.50%", "Rp60.000", "Rp 60rb", "Rp1,5 juta".
function ekstrakAngka(html) {
  const t = teksBersih(html), pct = new Set(), rpSet = new Set();
  for (const m of t.matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s?%/g)) pct.add(Number(m[1].replace(',', '.')));
  for (const m of t.matchAll(/Rp\.?\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?\s?(rb|ribu|jt|juta)?(?![\p{L}\d])/giu)) {
    const dasar = Number(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2] : ''));
    rpSet.add(Math.round(dasar * (m[3] ? (/^j/i.test(m[3]) ? 1e6 : 1e3) : 1)));
  }
  // Tanpa "Rp" tetapi bersatuan: "maks. 20RB", "1,5 juta" (S&K Live XTRA, eksplorasi 11-12-2026).
  for (const m of t.matchAll(/(?<![\d.,]|Rp\.?\s?)(\d{1,3}(?:[.,]\d{1,3})?)\s?(rb|ribu|jt|juta)(?![\p{L}\d])/giu))
    rpSet.add(Math.round(Number(/,\d{3}$|\.\d{3}$/.test(m[1]) ? m[1].replace(/[.,]/, '') : m[1].replace(',', '.')) * (/^j/i.test(m[2]) ? 1e6 : 1e3)));
  const urutAngka = s => [...s].filter(Number.isFinite).sort((a, b) => a - b);
  return { teks: t, pct: urutAngka(pct), rp: urutAngka(rpSet) };
}
const hash = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
function ringkasArtikel(d) {
  const e = ekstrakAngka(d?.content);
  return { judul: d?.title ?? null, rtime: d?.rtime ?? null, cat_id: d?.cat_id ?? null, hash: hash(e.teks), pct: e.pct, rp: e.rp, panjang: e.teks.length };
}

// Angka yang WAJIB ada di artikel menurut data/tarif.json. Hilang = kemungkinan tarif berubah.
function harapan(TF = f.T) {
  const P = TF.program, g = TF.gox, v = o => Object.values(o || {});
  const x = (pct = [], rpL = [], kunci) => ({ pct: [...new Set(pct)], rp: [...new Set(rpL)], kunci });
  return {
    15965: x(TF.admin_kategori.map(a => a.admin), [], 'admin_kategori[].admin'),
    27684: x([...v(g.biasa), ...v(g.khusus)], [g.cap.biasa, g.cap.khusus], 'gox.biasa/khusus/cap'),
    7216: x([...v(g.biasa), ...v(g.khusus)], [], 'gox.biasa/khusus'),
    27370: x([...v(g.biasa_pengguna_iklan), ...v(g.khusus_pengguna_iklan)], [], 'gox.*_pengguna_iklan'),
    18196: x([P.promo_xtra.pct], [P.promo_xtra.cap], 'program.promo_xtra'),
    28568: x([P.free_trial.promo_xtra_plus], [], 'program.free_trial'),
    19969: x([P.live_xtra.pct, P.live_xtra.pct_jika_promo_xtra], [P.live_xtra.cap], 'program.live_xtra'),
    26718: x([P.video_xtra.pct, P.video_xtra.pct_jika_promo_xtra], [P.video_xtra.cap], 'program.video_xtra'),
    25787: x([], [TF.biaya_proses_per_pesanan], 'biaya_proses_per_pesanan'),
    27810: x([P.pph22.pct], [], 'program.pph22'),
    6756: x([P.mall_pembayaran.pct], [P.mall_pembayaran.cap], 'program.mall_pembayaran'),
    26517: x([P.preorder.pct], [], 'program.preorder'),
    28672: x([P.umk.faktor_admin * 100], [], 'program.umk'),
  };
}

// Halaman per run: kategori harian dulu, lalu artikel yang paling lama tidak diperiksa (belum pernah = paling dulu).
function pilihHalaman({ artikel = ARTIKEL_BIAYA, kategori = KATEGORI_HARIAN, diperiksa = {}, maks = MAKS_HALAMAN } = {}) {
  const kat = kategori.slice(0, maks).map(id => ['kategori', Number(id)]);
  const art = [...artikel].map(Number).sort((a, b) => String(diperiksa[a] || '').localeCompare(String(diperiksa[b] || '')) || artikel.indexOf(a) - artikel.indexOf(b));
  return [...kat, ...art.slice(0, Math.max(0, maks - kat.length)).map(id => ['artikel', id])];
}

async function kumpulTarif({ port, halaman, lama = {}, tanggal = k.tanggalWIB(), simpanHtml = null, _c = c }) {
  const out = { artikel: {}, kategori: {} }, err = {};
  for (const [i, [jenis, id]] of halaman.entries()) {
    await _c.sleep(3000); // juga sebelum halaman pertama (setelah guard)
    try {
      const url = jenis === 'artikel' ? `${_c.SC}/edu/article/${id}` : `${_c.SC}/edu/category?sub_cat_id=${id}`;
      const r = await _c.openPage(port, url, { capture: /\/help\/api\/v3\/(login\/)?article\/(detail|list)/, wait: 8000, maxChars: 0 });
      if (jenis === 'artikel') {
        const det = r.responses.filter(x => /article\/detail/.test(x.url));
        const d = (det.find(x => new RegExp(`article_id=${id}(&|$)`).test(x.url)) || det[0])?.json?.data;
        if (d?.content == null) throw new Error('detail artikel tidak tertangkap (help API hanya dari halaman edu)');
        out.artikel[id] = ringkasArtikel(d);
        simpanHtml?.(id, d.content);
      } else {
        const lst = r.responses.filter(x => /article\/list/.test(x.url));
        const d = (lst.find(x => new RegExp(`l2_cat_id=${id}(&|$)`).test(x.url)) || lst[0])?.json?.data;
        if (!d) throw new Error('daftar artikel tidak tertangkap');
        out.kategori[id] = { total: d.total ?? null, artikel: arr(d.article_list).map(a => ({ id: a.article_id, judul: a.title, rtime: a.rtime })) };
      }
    } catch (e) { if (e.exit) throw e; err[`${jenis}_${id}`] = e.message; }
  }
  // Keadaan kumulatif: pembanding run berikutnya (artikel/kategori terakhir dikenal + tanggal diperiksa).
  const L = lama.keadaan || {}, diperiksa = { ...L.diperiksa };
  for (const id of Object.keys(out.artikel)) diperiksa[id] = tanggal;
  return { ...out, keadaan: { artikel: { ...L.artikel, ...out.artikel }, kategori: { ...L.kategori, ...out.kategori }, diperiksa }, _error: err };
}

const sama = (a, b) => Math.abs(a - b) < 1e-6;
const fmtPct = x => String(x).replace('.', ',') + '%';
function analisaTarif(D, lama = null, TF = f.T) {
  const H = harapan(TF), L = [], usulan = [], LK = lama?.keadaan || {};
  for (const [id, a] of Object.entries(D.artikel || {})) {
    const o = LK.artikel?.[id], h = H[id], nama = `Artikel ${id} "${a.judul}"`;
    if (h && (a.pct.length || a.rp.length)) {
      const hilang = [...h.pct.filter(x => !a.pct.some(y => sama(x, y))).map(fmtPct), ...h.rp.filter(x => !a.rp.includes(x)).map(rp)];
      if (hilang.length) {
        usulan.push({ artikel: Number(id), kunci: h.kunci, hilang });
        L.push(T('MERAH', `${nama}: angka ${hilang.join(', ')} dari data/tarif.json (${h.kunci}) tidak ditemukan → kemungkinan tarif berubah. Baca artikelnya, minta persetujuan user, baru perbarui data/tarif.json + references/biaya.md (tidak otomatis).`));
      }
    }
    if (!o) L.push(T('INFO', `${nama}: mulai dipantau (rtime ${k.wib(a.rtime)?.slice(0, 10) ?? '–'}).`));
    else if (o.hash !== a.hash) {
      const baru = a.pct.filter(x => !o.pct.some(y => sama(x, y))), hilang = o.pct.filter(x => !a.pct.some(y => sama(x, y)));
      L.push(T(baru.length || hilang.length ? 'MERAH' : 'KUNING', `${nama} berubah (rtime ${k.wib(o.rtime)?.slice(0, 10) ?? '–'} → ${k.wib(a.rtime)?.slice(0, 10) ?? '–'})${baru.length ? `; persen baru ${baru.map(fmtPct).join(', ')}` : ''}${hilang.length ? `; persen hilang ${hilang.map(fmtPct).join(', ')}` : ''}.`));
      if (baru.length || hilang.length) usulan.push({ artikel: Number(id), persen_baru: baru, persen_hilang: hilang });
    }
  }
  for (const [id, kat] of Object.entries(D.kategori || {})) {
    const o = LK.kategori?.[id];
    if (!o) { L.push(T('INFO', `Kategori ${id} (${KATEGORI_EDU[id] || '?'}): ${kat.total ?? kat.artikel.length} artikel mulai dipantau.`)); continue; }
    const lamaMap = new Map(arr(o.artikel).map(x => [String(x.id), x.rtime]));
    for (const x of kat.artikel.filter(x => !lamaMap.has(String(x.id)) || x.rtime > lamaMap.get(String(x.id))))
      L.push(T(KATEGORI_HARIAN.includes(Number(id)) ? 'KUNING' : 'INFO', `${KATEGORI_EDU[id] || 'Kategori ' + id}: ${lamaMap.has(String(x.id)) ? 'diperbarui' : 'artikel baru'} ${x.id} "${x.judul}" (${k.wib(x.rtime)?.slice(0, 10) ?? '–'}). Baca: ${c.SC}/edu/article/${x.id}`));
  }
  return { pembanding: lama?.tanggal || null, usulan, temuan: urut(L), error: D._error || {} };
}

// ================= C3 program-watch =================
const CAT_TYPE = { FSS: 1, CCB: 2, LXT: 4, VXT: 6 }; // cpp_category -> category_type (eksplorasi 10-12-2026; ID program bisa berganti)
function ringkasProgramItem(x) {
  return { program_id: x.program_id, cpp_category: x.cpp_category ?? null, category_type: x.category_type ?? CAT_TYPE[x.cpp_category] ?? null, program_name: x.program_name ?? null,
    shop_program_status: x.shop_program_status ?? null, onboarding_time: x.onboarding_time ?? null, free_trial_end_date: x.free_trial_end_date || null,
    charge_start_date: x.charge_start_date || null, signup_due_time: x.signup_due_time || null, fee_table: x.fee_tip_info?.popup_config?.fee_table ?? null };
}
function ringkasProgramDetail(d) {
  const e = ekstrakAngka([d.program_terms_conditions, d.program_desc, d.program_introduction, d.program_faq].filter(Boolean).join(' '));
  return { program_id: d.program_id, category_type: d.category_type, display_name: d.display_name, program_name: d.program_name, ikut: !!d.is_current_shop_join,
    shop_program_status: d.shop_program_status ?? null, onboarding_time: d.onboarding_time || null, suggest_offboarding_time: d.suggest_offboarding_time || null,
    free_trial_end_date: d.free_trial_end_date || null, charge_start_date: d.charge_start_date || null, program_end: d.program_end ?? null, allow_seller_opt_out: d.allow_seller_opt_out ?? null,
    syarat: arr(d.shop_metrics_detail).map(m => ({ metric_key: m.metric_key, target: m.program_target_metric_value, nilai: m.shop_metric_value, status: m.status })),
    hash: hash(e.teks), pct: e.pct, rp: e.rp };
}
async function kumpulProgram(get, { maks = 8 } = {}) {
  const P = pengumpul(get), B = '/api/sellergrowth/v1/sellerprogram/program';
  const ikut = arr((await P.ambil('ikut', `${B}/shop/cpp_list/`))?.items).map(ringkasProgramItem);
  const tawar = arr((await P.ambil('tawar', `${B}/shop/cpp_recommend_list/`))?.items).map(ringkasProgramItem);
  Object.assign(P.out, { ikut, tawar, detail: {} });
  const unik = [...new Map([...ikut, ...tawar].filter(x => x.category_type != null).map(x => [x.program_id, x])).values()].slice(0, maks);
  for (const x of unik) {
    const d = await P.ambil('_detail', `${B}/detail/?program_id=${x.program_id}&category_type=${x.category_type}`);
    if (d) P.out.detail[x.program_id] = ringkasProgramDetail(d);
  }
  delete P.out._detail;
  return P.hasil();
}
// "DD-MM-YYYY HH:mm" (WIB) atau epoch detik -> ms.
function waktuProgram(v) {
  if (v == null || v === '' || v === 0) return null;
  if (typeof v === 'number' || /^\d+$/.test(String(v))) return Number(v) > 1e12 ? Number(v) : Number(v) * 1000;
  const m = String(v).match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  return m ? Date.parse(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}T${(m[4] || '0').padStart(2, '0')}:${m[5] || '00'}:00+07:00`) : null;
}
function jenisProgram(p) {
  const nama = `${p.program_name || ''} ${p.display_name || ''}`;
  return { FSS: 'gox', CCB: /plus|XTRA\s*\+/i.test(nama) ? 'promo_xtra_plus' : 'promo_xtra', LXT: 'live_xtra', VXT: 'video_xtra' }[p.cpp_category] || null;
}
function harapanProgram(jenis, TF = f.T) {
  const P = TF.program, g = TF.gox, v = o => Object.values(o);
  if (jenis === 'gox') return { pct: [Math.min(...v(g.biasa)), Math.max(...v(g.biasa)), Math.min(...v(g.khusus)), Math.max(...v(g.khusus))], rp: [g.cap.biasa, g.cap.khusus] };
  // Tarif khusus "bila ikut Promo XTRA" sering tidak ditulis di S&K program -> opsional (INFO bila tidak ada).
  if (jenis === 'live_xtra' || jenis === 'video_xtra') return { pct: [P[jenis].pct], rp: [P[jenis].cap], opsional: [P[jenis].pct_jika_promo_xtra] };
  if (jenis) return { pct: [P[jenis].pct], rp: [P[jenis].cap] };
  return null;
}
function analisaProgram(D, lama = null, { sekarang = Date.now(), TF = f.T } = {}) {
  const L = [], baris = [], LD = lama?.detail || {}, lamaTawar = new Set(arr(lama?.tawar).map(x => String(x.program_id)));
  const semua = [...arr(D.ikut).map(x => ({ ...x, sumber: 'ikut' })), ...arr(D.tawar).map(x => ({ ...x, sumber: 'tawar' }))];
  for (const it of [...new Map(semua.map(x => [x.program_id, x])).values()]) {
    const d = D.detail?.[it.program_id] || {}, p = { ...it, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v != null)) }, nama = d.display_name || it.program_name || `program ${it.program_id}`;
    const jenis = jenisProgram(p), h = harapanProgram(jenis, TF), ikut = d.ikut || it.shop_program_status === 1;
    baris.push({ program_id: it.program_id, nama, jenis, ikut, sumber: it.sumber, pct: d.pct || [], rp: d.rp || [] });
    if (h && d.pct?.length) {
      const hilang = [...h.pct.filter(x => !d.pct.some(y => sama(x, y))).map(fmtPct), ...h.rp.filter(x => !d.rp.includes(x)).map(rp)];
      if (hilang.length) L.push(T('MERAH', `ALERT TARIF ${nama}: ${hilang.join(', ')} (data/tarif.json) tidak ada di S&K program → cek tarif baru; perbarui tarif.json setelah disetujui user.`));
      const ops = (h.opsional || []).filter(x => !d.pct.some(y => sama(x, y)));
      if (ops.length) L.push(T('INFO', `${nama}: tarif ${ops.map(fmtPct).join('/')} (bila ikut Promo XTRA) tidak tertulis di S&K; cek di rincian pesanan (keuangan.js rekon).`));
    } else if (h && d.hash) L.push(T('INFO', `${nama}: S&K tanpa angka persen; cek tarif manual di Pengelolaan Program Saya.`));
    const o = LD[it.program_id];
    if (o && d.hash && o.hash !== d.hash) {
      const beda = d.pct.filter(x => !o.pct.some(y => sama(x, y))).concat(o.pct.filter(x => !d.pct.some(y => sama(x, y))));
      L.push(T(beda.length ? 'MERAH' : 'KUNING', beda.length ? `ALERT TARIF ${nama}: persen di S&K berubah ${o.pct.map(fmtPct).join('/')} → ${d.pct.map(fmtPct).join('/')}.` : `${nama}: teks S&K berubah (angka sama). Baca ulang syaratnya.`));
    }
    if (it.sumber === 'tawar' && lama && !lamaTawar.has(String(it.program_id))) L.push(T('INFO', `Program baru ditawarkan: ${nama}${d.pct?.length ? ` (potongan ${d.pct.map(fmtPct).join('/')}${d.rp?.length ? ', maks ' + d.rp.map(rp).join('/') : ''})` : ''}. Hitung dampak dengan harga.js sebelum ikut.`));
    for (const [kunci, label] of [['charge_start_date', 'mulai ditagih'], ['free_trial_end_date', 'free trial berakhir']]) {
      const t = waktuProgram(p[kunci]); if (t == null) continue;
      const hari = (t - sekarang) / 864e5;
      if (hari >= 0 && hari <= 3) L.push(T('MERAH', `${nama}: ${label} ${k.wib(t)?.slice(0, 16).replace('T', ' ')} WIB (H-${Math.ceil(hari)}). Tidak mau lanjut berbayar? Berhenti lewat halaman program (aksi user).`));
      else if (hari > 3) L.push(T('INFO', `${nama}: ${label} ${k.wib(t)?.slice(0, 10)}.`));
    }
    if (ikut) for (const s of arr(d.syarat).filter(s => s.status != null && s.status !== 4)) L.push(T('KUNING', `${nama}: syarat ${s.metric_key} belum terpenuhi (target ${s.target}, toko ${s.nilai}) → risiko dikeluarkan dari program.`));
  }
  return { pembanding: lama?.tanggal || null, program: baris, temuan: urut(L), error: D._error || {} };
}

module.exports = { FID, TOLERANSI, rata, ringkasPenghasilan, kumpulRekon, jenisLayanan, rekonPesanan, ringkasRekon,
  ARTIKEL_BIAYA, KATEGORI_EDU, KATEGORI_HARIAN, teksBersih, ekstrakAngka, ringkasArtikel, harapan, pilihHalaman, kumpulTarif, analisaTarif,
  CAT_TYPE, ringkasProgramItem, ringkasProgramDetail, kumpulProgram, waktuProgram, jenisProgram, harapanProgram, analisaProgram };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const adaArg = v => v !== undefined && v !== true;
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const cetak = (o, teks) => console.log(a.json ? JSON.stringify(o, null, 2) : teks(o));
const daftar = L => (L.length ? L.map(t => `- **${t.lvl}** ${t.teks}`) : ['- Tidak ada temuan.']);
const daftarError = e => (Object.keys(e || {}).length ? ['', 'Gagal dibaca: ' + Object.entries(e).map(([kk, v]) => `${kk} (${v})`).join('; ')] : []);
const ids = v => (adaArg(v) ? String(v).split(/[,;\s]+/).filter(Boolean) : null);

function snapshotLama(shop, area, sebelum = k.tanggalWIB()) {
  if (adaArg(a.lama)) return baca(a.lama);
  const dir = path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(shop), area);
  const fl = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x < sebelum + '.json').sort().pop() : null;
  try { return fl ? baca(path.join(dir, fl)) : null; } catch { return null; }
}
async function data(area, fn) {
  if (adaArg(a.file)) { const S = baca(a.file); return { D: S.data, tanggal: S.tanggal, shop: S.shop_id }; }
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return { D: r.data, tanggal: k.tanggalWIB(), shop: String(a.shop) };
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'rekon') {
    const n = Math.min(15, Math.max(1, Number(a.n) || 10)); // 1 + 2n request <= 40 per run
    const { D } = await data('rekon', ({ baca: get }) => kumpulRekon(get, { n, order: ids(a.order) }));
    const o = ringkasRekon(D);
    cetak(o, x => [`# Rekonsiliasi penghasilan: ${x.ok}/${x.jumlah} OK`, '',
      '| Pesanan | Dibuat | Subtotal | Admin % | GOX | Layanan | PPh | Selisih | Status |', '|---|---|---|---|---|---|---|---|---|',
      ...x.hasil.map(h => `| ${h.order_id} | ${h.dibuat ?? '–'} | ${rp(h.subtotal)} | ${h.admin_pct ?? '–'} | ${h.gox_grup ?? '–'} | ${(h.layanan || []).join(', ') || '–'} | ${h.pph ? 'ya' : 'tidak'} | ${h.selisih ?? '–'} | ${h.status} |`),
      '', x.profil_usulan ? `Usulan profil (dari ${x.profil_usulan.dasar}): gox ${x.profil_usulan.gox}, promo_xtra ${x.profil_usulan.promo_xtra}, promo_xtra_plus ${x.profil_usulan.promo_xtra_plus}, pph22 ${x.profil_usulan.pph22}.` : '',
      `Admin terlihat: ${x.admin_terlihat.join(', ') || '–'}% · grup GOX: ${x.gox_terlihat.join(', ') || '–'}`, '', ...daftar(x.temuan), ...daftarError(x.error)].join('\n'));
    process.exitCode = o.cek ? 2 : 0; return;
  }
  if (cmd === 'tarif-sync') {
    let D, tanggal, L;
    if (adaArg(a.file)) { ({ D, tanggal } = await data('tarif-sync')); L = adaArg(a.lama) ? baca(a.lama) : null; }
    else {
      // Keadaan kumulatif: snapshot terakhir TERMASUK hari ini (run ulang di hari yang sama tidak menghapus riwayat).
      L = snapshotLama(a.shop, 'tarif-sync', k.tanggalWIB(new Date(Date.now() + 864e5)));
      const halaman = pilihHalaman({ artikel: ids(a.artikel)?.map(Number) || ARTIKEL_BIAYA, kategori: ids(a.kategori)?.map(Number) || (ids(a.artikel) ? [] : KATEGORI_HARIAN),
        diperiksa: L?.data?.keadaan?.diperiksa || {}, maks: Math.min(MAKS_HALAMAN, Number(a.maks) || MAKS_HALAMAN) });
      ({ D, tanggal } = await data('tarif-sync', ({ me, port }) => {
        const dir = c.dataDir(me.shop_id, 'tarif-sync', 'edu');
        return kumpulTarif({ port, halaman, lama: L?.data || {}, simpanHtml: (id, html) => fs.writeFileSync(path.join(dir, `edu-${id}.html`), html) });
      }));
    }
    const o = analisaTarif(D, L ? { ...L.data, tanggal: L.tanggal } : null);
    cetak(o, x => [`# Tarif-sync Edu Hub ${tanggal} (pembanding ${x.pembanding || 'belum ada'})`, `Diperiksa: artikel ${Object.keys(D.artikel || {}).join(', ') || '–'} · kategori ${Object.keys(D.kategori || {}).join(', ') || '–'}`,
      '', ...daftar(x.temuan), x.usulan.length ? '\nUSULAN (perlu persetujuan user; data/tarif.json TIDAK diubah otomatis):\n' + JSON.stringify(x.usulan, null, 1) : '', ...daftarError(x.error)].join('\n'));
    process.exitCode = o.usulan.length ? 2 : 0; return;
  }
  if (cmd === 'program') {
    const { D, tanggal, shop } = await data('program', ({ baca: get }) => kumpulProgram(get));
    const L = snapshotLama(shop || a.shop, 'program', tanggal);
    const o = analisaProgram(D, L ? { ...L.data, tanggal: L.tanggal } : null);
    cetak(o, x => [`# Program penjual (pembanding ${x.pembanding || 'belum ada'})`, '', '| Program | Jenis | Ikut | Persen di S&K | Maks |', '|---|---|---|---|---|',
      ...x.program.map(p => `| ${p.nama} | ${p.jenis || '–'} | ${p.ikut ? 'ya' : p.sumber === 'tawar' ? 'ditawarkan' : 'tidak'} | ${p.pct.map(fmtPct).join(', ') || '–'} | ${p.rp.map(rp).join(', ') || '–'} |`),
      '', ...daftar(x.temuan), ...daftarError(x.error)].join('\n'));
    process.exitCode = o.temuan.some(t => t.lvl === 'MERAH') ? 2 : 0; return;
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
