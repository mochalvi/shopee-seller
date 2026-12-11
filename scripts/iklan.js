#!/usr/bin/env node
// Iklan Shopee (PAS): kolektor snapshot (baca-saja) + kalkulator & pengaman keputusan. Bantuan: node iklan.js --help
// Logika = fungsi murni yang diekspor (diuji di tests/iklan.test.js). Rujukan aturan & sumber: references/iklan.md.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const c = require('./cdp');
const k = require('./lib-kolektor');
const f = require('./fees');

const BANTUAN = `Iklan Shopee: snapshot, preflight top up, BEP, pengaman ubah, modal, program Hemat GOX, laporan mingguan.

  node iklan.js snapshot  --port <p> --shop <shop_id> [--produk-rek 8]     kolektor baca-saja -> shopee-data/<shop>/iklan/<tgl>.json
  node iklan.js preflight --shop <id> [--profil <profil.json>] [--hpp <file.json>] [--file <snapshot>]
        WAJIB sebelum menyarankan top up. BLOKIR bila ada kampanye berjalan dengan modal/periode tak terbatas
        atau ROAS bawah < BEP efektif; mencetak daftar persetujuan per kampanye.
  node iklan.js bep --harga <Rp> --hpp <Rp> [--qty 1] [--rek <ROAS p50>] [--batas 30]  + opsi biaya harga.js:
        --admin <%> | --kategori "L1 > L2 > L3"  --gox [--gox-grup A..H] [--ukuran khusus] --promo-xtra | --promo-xtra-plus
        --mall --pph22 --umk --iklan-gox --kanal live|video
  node iklan.js bep --shop <id> [--profil <profil.json>] [--hpp <file.json>]   BEP semua produk dari hpp di profil
  node iklan.js ubah --shop <id> --kampanye <campaign_id> (--roas <baru> | --modal <Rp baru>) [--terakhir-ubah YYYY-MM-DD]
        (offline tanpa snapshot: --tipe gmv-max|otomatis|live|lama --mulai YYYY-MM-DD --lama <nilai lama> [--rek <p50>] [--per-produk] [--cps])
  node iklan.js modal --jenis <jenis> [--hari <simulasi; bawaan = fase belajar>] [--rencana <Rp/hari>] [--shop <id>]   jenis: @JENIS@
  node iklan.js hemat-gox --penjualan <Rp 30 hari> --biaya <Rp 30 hari> [--bonus <Rp>] [--proteksi <Rp>]
        [--grup A..H] [--ukuran khusus] [--target 4] [--roas <ROAS iklan>] [--bep <ROAS BEP efektif>]   (atau --shop <id>)
  node iklan.js mingguan --shop <id> [--profil ...] [--hpp ...] [--file <snapshot>]
  Semua: --json. Exit: 0 OK · 2 BLOKIR/TOLAK/TIDAK LAYAK · 1 error · 3-6 lihat cdp.js

HPP (modal per pcs, Rp) dibaca dari shopee-data/<shop>/profil.json: isi "hpp" di tiap baris produk[] (analisa-toko.js
  tidak menimpanya). Baris {"item_id": <id>, "hpp": <Rp>} tanpa model_id = hpp semua variasi produk itu.
  Biaya Mall otomatis bila profil program.mall = true (tipe_toko Mall).
--hpp <file.json> (tambahan/override profil), salah satu bentuk:
  {"<item_id>": {"hpp": 13000}}            HPP per produk (Rp/pcs)
  {"<item_id>": 12.5}                      angka = ROAS BEP langsung (bukan HPP)
  {"toko": 8}                              ROAS BEP untuk Iklan Produk Otomatis (semua produk)
  {"program": {...}, "produk": [{"item_id": .., "model_id": .., "hpp": ..}]}   bentuk profil`;

const PPN = 1.11; // saldo iklan dibeli + PPN 11% (topup/get_setting current_tax_rate 1100000, eksplorasi 10-12-2026)
const HARI = 86400;
// Nilai bawaan = config/get toko uji, eksplorasi 10-12-2026. konfig() menimpanya dengan config/get dari snapshot bila ada.
const DEF = {
  modal: { 'gmv-max': 100000, otomatis: 100000, toko: 100000, 'live-gmv-roas': 60000, 'live-gmv-auto': 40000, 'live-view': 25000,
    video: 25000, 'manual-pencarian': 50000, 'manual-targeting': 50000, 'manual-semua': 100000, 'search-brand': 150000, 'brand-max-total': 5000000 },
  roas: { min: 1, maks: 50, maksProduk: 30, peringatan: 1.25, keras: 2 },
  belajar: { 'gmv-max': 7, live: 7, otomatis: 14, lama: 14 },
  ubah: { pct: 20, perHari: 1, turunModalPct: 20, blokHari: 7 },
};
const JENIS = Object.keys(DEF.modal);

const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, ceil1 = x => Math.ceil(x * 10 - 1e-9) / 10;
const rp = x => (x == null ? '–' : f.rp(x));
const arr = x => (Array.isArray(x) ? x : []);
const tk = x => (x === Infinity ? '∞ (margin <= 0)' : x);

// config/get (mentah) -> batas angka (Rp & ROAS biasa).
function konfig(cfg) {
  const a = cfg?.ads_config || {}, ro = a.roi_two || {}, cps = ro.cps || {}, live = a.live_stream_ads || {}, man = a.product_ads?.manual || {};
  const m = (v, d) => k.rp100k(v) ?? d, x = (v, d) => k.x100k(v) ?? d, n = (v, d) => (Number(v) > 0 ? Number(v) : d);
  return {
    modal: {
      'gmv-max': m(a.gms?.budget?.daily?.min, DEF.modal['gmv-max']), otomatis: m(a.gms?.budget?.daily?.min, DEF.modal.otomatis),
      toko: m(a.shop_ads?.min_daily_budget, DEF.modal.toko), 'live-gmv-roas': m(live.roi_two?.min_daily_budget, DEF.modal['live-gmv-roas']),
      'live-gmv-auto': m(live.simple_roi_two?.min_daily_budget, DEF.modal['live-gmv-auto']), 'live-view': m(live.max_view_roi_two?.min_daily_budget, DEF.modal['live-view']),
      video: m(a.video_ads?.min_daily_budget, DEF.modal.video), 'manual-pencarian': m(man.search_product?.min_daily_budget, DEF.modal['manual-pencarian']),
      'manual-targeting': m(man.targeting?.min_daily_budget, DEF.modal['manual-targeting']), 'manual-semua': m(man.all?.min_daily_budget, DEF.modal['manual-semua']),
      'search-brand': m(a.search_brand_ads?.min_daily_budget, DEF.modal['search-brand']), 'brand-max-total': m(a.brand_consideration_ads?.min_budget, DEF.modal['brand-max-total']),
    },
    roas: { min: x(ro.hard_lower_bound, DEF.roas.min), maks: x(ro.hard_upper_bound, DEF.roas.maks), maksProduk: DEF.roas.maksProduk,
      peringatan: x(ro.upper_bound_warning_multiplier_inflated, DEF.roas.peringatan), keras: x(ro.upper_bound_softcap_warning_multiplier_inflated, DEF.roas.keras) },
    belajar: { 'gmv-max': n(ro.cold_start_duration, DEF.belajar['gmv-max']), live: n(a.target_roi?.cold_start_duration_v2?.live_stream, DEF.belajar.live),
      otomatis: n(a.product_ads?.auto?.learning_duration, DEF.belajar.otomatis), lama: n(a.target_roi?.cold_start_duration, DEF.belajar.lama) },
    ubah: { pct: Math.abs(n(cps.change_target_roi_ratio_pct, DEF.ubah.pct)), perHari: n(cps.change_target_roi_daily_limit, DEF.ubah.perHari),
      turunModalPct: Math.abs(Number(cps.change_budget_lower_ratio_pct) || DEF.ubah.turunModalPct), blokHari: n(cps.campaign_block_period_days, DEF.ubah.blokHari) },
  };
}

// Mode kampanye -> label & kunci fase belajar.
function mode(e) {
  const t = String(e.type || ''), s = String(e.subtype || '');
  if (t === 'product_gms') return { label: 'Iklan Produk Otomatis', belajar: 'otomatis', jenis: 'otomatis' };
  if (/roi_two__simple/.test(s)) return { label: 'GMV Max Auto', belajar: 'gmv-max', jenis: 'gmv-max' };
  if (/roi_two__target/.test(s)) return { label: 'GMV Max ROAS', belajar: 'gmv-max', jenis: 'gmv-max' };
  if (/live/.test(t)) return { label: 'Iklan Live', belajar: 'live', jenis: 'live-gmv-roas' };
  if (/shop/.test(t)) return { label: 'Iklan Toko', belajar: 'lama', jenis: 'toko' };
  return { label: t || 'lain', belajar: 'lama', jenis: 'gmv-max' };
}

// report per kampanye (homepage/query) -> metrik. Uang ×100.000 (konvensi PAS); rasio dihitung sendiri dari hitungan mentah.
function lap(r) {
  if (!r) return null;
  const biaya = k.rp100k(r.cost) || 0, jual = k.rp100k(r.broad_gmv) || 0, imp = Number(r.impression) || 0, klik = Number(r.click) || 0, order = Number(r.broad_order) || 0;
  return { impresi: imp, klik, biaya, penjualan: jual, pesanan: order, terjual: Number(r.broad_order_amount) || 0,
    ctr: imp ? r2(klik / imp * 100) : null, cpc: klik ? Math.round(biaya / klik) : null, roas: biaya ? r2(jual / biaya) : null,
    acos: jual ? r2(biaya / jual * 100) : null, cr: klik ? r2(order / klik * 100) : null };
}

function normKampanye(e) {
  const cp = e.campaign || {}, mp = e.manual_product_ads || {}, md = mode(e);
  const akhir = Number(cp.end_time) || 0, harian = k.rp100k(cp.daily_budget) || 0, total = k.rp100k(cp.total_budget) || 0;
  const target = Number(cp.roi_two_target) > 0 ? k.x100k(cp.roi_two_target) : null, est = e.estimation?.roi;
  const estimasi = est ? { bawah: k.x100k(est.lower_bound), atas: k.x100k(est.upper_bound) } : null;
  const reb = arr(e.trait_data).find(t => t.trait === 'auto_rebate')?.generic_data?.string_field;
  return { id: String(cp.campaign_id ?? ''), judul: e.title ?? '', state: e.state, mode: md.label, belajar: md.belajar, jenis: md.jenis,
    item_id: mp.item_id != null ? String(mp.item_id) : null, cps: !!mp.cps, modal_harian: harian || null, modal_total: total || null,
    modal_tak_terbatas: !harian && !total, mulai: Number(cp.start_time) || null, akhir: akhir || null,
    periode_tak_terbatas: !akhir || akhir >= 4102416000, target_roas: target, estimasi,
    roas_bawah: target ?? estimasi?.bawah ?? null, proteksi_roas: reb ? `${reb.rebate_campaign_status}${reb.rebate_invalid_reason ? ' (' + reb.rebate_invalid_reason + ')' : ''}` : null,
    laporan: lap(e.report) };
}

// get_recommended_roi_two_target: exact/lower/upper = {value, percentile} (bentuk lama: angka langsung).
const nilai = v => (v && typeof v === 'object' ? v.value : v);
const rek = d => (d ? { p80: k.x100k(nilai(d.lower_bound)), p50: k.x100k(nilai(d.exact)), p20: k.x100k(nilai(d.upper_bound)), min: k.x100k(d.hard_lower_bound), maks: k.x100k(d.hard_upper_bound) } : null);
const kampanyeDari = x => (x?.entry_list ? x.entry_list : Object.values(x || {}).flatMap(v => arr(v?.entry_list))).map(normKampanye);

// Snapshot mentah (isi file .data) -> ringkasan ter-normalisasi.
function ringkas(D = {}, tanggal = null) {
  const w = D.wallet?.ads_credit || {}, exp = D.wallet?.ads_expense_today || {};
  const sb = D.smart_booster || {}, prog = D.fss?.progress || {}, at = D.auto_topup || {}, ae = D.auto_escrow || {};
  const hargaRek = Object.fromEntries(Object.entries(D.rek_item || {}).map(([id, v]) => [id, rek(v)]));
  const bonus = arr(D.transaksi?.translog_list).filter(t => t.topup?.expiry_date && Number(t.free_credit) > 0)
    .map(t => ({ jumlah: k.rp100k(t.free_credit), kedaluwarsa: k.wib(t.topup.expiry_date) }));
  return {
    tanggal, periode: { mulai: k.wib(D.mulai), akhir: k.wib(D.akhir) }, konfig: konfig(D.config),
    saldo: { total: k.rp100k(w.total), tersedia: k.rp100k(w.available), berbayar: k.rp100k(w.top_up), bonus: k.rp100k(w.free), beku: k.rp100k(w.frozen) },
    // exp berisi total + komponen + sub-bidding sekaligus: pakai total; fallback jumlah komponen daun saja.
    biaya_hari_ini: exp.total != null ? k.rp100k(exp.total) || 0 : ['product_ads', 'shop_ads', 'live_ads', 'video_ads', 'search_brand_ads'].reduce((s, x) => s + (k.rp100k(exp[x]) || 0), 0),
    isi_otomatis: at.status ?? null, isi_dari_penghasilan: ae.status ?? null,
    surge: { aktif: sb.enabled?.campaign_surge ?? D.surge?.toggle_on ?? null, hari_kampanye: D.meta?.campaign_day?.is_campaign_day ?? null, periode_kampanye: D.meta?.campaign_day?.is_campaign_period ?? null,
      nama: sb.campaign_surge?.campaign_day?.name ?? D.meta?.campaign_day?.campaign_day_name ?? null },
    modal_dinamis: sb.enabled ? !!sb.enabled.auto_budget_increase : null, // null = tidak terbaca (smart_booster ditolak guard)
    hemat_gox: D.fss ? { tarif_iklan: k.pct1k(prog.current_take_rate), target: k.pct1k(prog.target_take_rate), biaya: k.rp100k(prog.expense), penjualan: k.rp100k(prog.gmv) } : null,
    rek_toko: rek(D.rek_toko), rek_item: hargaRek, bonus_saldo: bonus,
    misi: arr(D.misi?.incentive_list).filter(m => !/expired|ended|finish|invalid/i.test(m.state)).map(m => {
      const x = m.extinfo?.[m.incentive_type] || {};
      return { jenis: m.incentive_type, state: m.state, berakhir: k.wib(m.end_time), target_belanja: k.rp100k(x.target_spending_amount), hadiah: k.rp100k(x.fixed_reward_amount), batas_aktivasi: k.wib(x.activate_deadline_time) };
    }),
    kampanye: kampanyeDari(D.kampanye), kampanye_lalu: D.kampanye_lalu ? kampanyeDari(D.kampanye_lalu) : null,
    error: D._error || {},
  };
}

// --- BEP (K7) ---
// Item profil (harga, qty, kategori/admin, gox_grup, ukuran, hpp|bep) + program toko -> ROAS BEP.
// `target` (bersih yang diinginkan) TIDAK dipakai sebagai HPP: harga dari rumus target membuat margin ~0 dan BEP palsu -> null (BEP tidak diketahui).
// HPP isian user (profil/--hpp): angka, atau teks Rp gaya Indonesia ("13.000", "Rp13.000", "13.000,5"). Tidak valid -> NaN.
const hppRp = v => (typeof v === 'number' ? v : Number(String(v).replace(/^\s*rp\.?/i, '').replace(/[.\s]/g, '').replace(',', '.')));

function bepItem(it, program = {}) {
  if (Number(it.bep) > 0) return { bep: Number(it.bep), efektif: r2(Number(it.bep) * PPN), sumber: 'bep diisi user' };
  if (!(Number(it.harga) > 0) || it.hpp == null || it.hpp === '') return null;
  const modal = hppRp(it.hpp);
  // Batas kepercayaan: hpp salah ketik tidak boleh lolos sebagai BEP (NaN/negatif dulu = LAYAK palsu).
  if (!Number.isFinite(modal) || modal < 0) return { error: `hpp tidak valid: ${JSON.stringify(it.hpp)} (isi angka Rp per pcs, mis. 13000)` };
  const komp = f.komponen({ admin: it.admin, kategori: it.kategori, goxGrup: it.gox_grup, ukuran: it.ukuran, mall: program.mall, gox: program.gox,
    promoXtra: program.promo_xtra, promoXtraPlus: program.promo_xtra_plus, pph22: program.pph22, umk: program.umk, iklanGox: program.iklan_gox, kanal: it.kanal });
  return bep({ harga: Number(it.harga), qty: Number(it.qty) || 1, hpp: modal, komp, sumber: modal === 0 ? 'hpp (hpp 0 = modal nol? [cek])' : 'hpp' });
}

// margin sebelum iklan = (bersih/pcs - HPP) / harga; ROAS_BEP = 1/margin; efektif = 1,11/margin (biaya iklan dari saldo ber-PPN).
function bep({ harga, qty = 1, hpp, komp, rekomendasi = null, batas = DEF.roas.maksProduk, sumber = 'hpp' }) {
  const bersih = f.hitung({ harga, qty, komp }).bersih, margin = (bersih - hpp) / harga;
  const o = { harga, bersih, hpp, margin_pct: r2(margin * 100), sumber };
  if (margin <= 0) return { ...o, bep: Infinity, efektif: Infinity, acos_maks_pct: 0, keputusan: 'TIDAK LAYAK', alasan: ['Margin sebelum iklan <= 0: setiap rupiah iklan menambah rugi.'] };
  Object.assign(o, { bep: r2(1 / margin), efektif: r2(PPN / margin), acos_maks_pct: r2(margin / PPN * 100) });
  return { ...o, ...putusan(o.efektif, rekomendasi, batas) };
}

// Target ROAS = max(BEP efektif, p50) dibulatkan ke atas 1 desimal; tidak layak bila BEP efektif > batas keras atau > 2x p50.
function putusan(efektif, rekomendasi, batas = DEF.roas.maksProduk, R = DEF.roas) {
  const alasan = [], p50 = rekomendasi?.p50 ?? rekomendasi, target = ceil1(Math.max(efektif, Number(p50) || 0));
  if (efektif > batas) alasan.push(`BEP efektif ${efektif} > batas target ROAS ${batas}: target impas tidak bisa dipasang.`);
  if (p50 && efektif > R.keras * p50) alasan.push(`BEP efektif ${efektif} > ${R.keras}x rekomendasi ${p50}: iklan hampir tidak akan tayang.`);
  else if (p50 && target > R.peringatan * p50) alasan.push(`Target ${target} > ${R.peringatan}x rekomendasi ${p50}: tayangan akan sedikit (peringatan Shopee).`);
  const keputusan = efektif > batas || (p50 && efektif > R.keras * p50) ? 'TIDAK LAYAK' : alasan.length ? 'LAYAK TERBATAS' : 'LAYAK';
  return { target_saran: keputusan === 'TIDAK LAYAK' ? null : target, keputusan, alasan };
}

// Peta item_id -> BEP dari profil.json (produk[], satu baris per variasi) dan/atau file --hpp ({ "<item_id>": {hpp|bep,...} } atau format profil).
// Beberapa variasi satu produk: dipakai BEP efektif TERTINGGI (konservatif); variasi tanpa hpp disebut di `sumber`.
function petaBep(profil, hpp) {
  const prog = { ...(profil?.program || {}), ...(hpp?.program || {}) }, base = new Map();
  const kunci = p => `${p.item_id}:${p.model_id ?? ''}`;
  for (const p of arr(profil?.produk)) base.set(kunci(p), { ...p });
  // Baris profil {item_id, hpp} tanpa model_id & harga (ditambah user setelah analisa-toko menulis profil): wariskan ke variasi yang belum punya hpp/bep.
  for (const [kk, p] of base) {
    if (p.model_id != null || p.harga != null) continue;
    const sib = [...base.keys()].filter(x => x !== kk && x.startsWith(p.item_id + ':'));
    if (!sib.length) continue;
    for (const x of sib) { const v = base.get(x); base.set(x, { ...v, hpp: v.hpp ?? p.hpp, ...(v.bep == null && p.bep != null ? { bep: p.bep } : {}) }); }
    base.delete(kk);
  }
  // Entri --hpp tanpa model_id berlaku untuk semua variasi produk itu.
  const tempel = (id, mid, v) => {
    const isi = typeof v === 'number' ? { bep: v } : v, cocok = [...base.keys()].filter(x => x.startsWith(id + ':') && (mid == null || x === `${id}:${mid}`));
    if (!cocok.length) base.set(`${id}:${mid ?? ''}`, { item_id: id, ...isi });
    for (const x of cocok) base.set(x, { ...base.get(x), ...isi });
  };
  if (hpp?.produk) for (const p of arr(hpp.produk)) tempel(String(p.item_id), p.model_id ?? null, p);
  else for (const [id, v] of Object.entries(hpp || {})) if (/^\d+$/.test(id)) tempel(id, null, v);
  const out = {}, tanpa = {};
  for (const it of base.values()) {
    const id = String(it.item_id);
    try {
      const b = bepItem(it, prog);
      if (!b) { tanpa[id] = (tanpa[id] || 0) + 1; continue; }
      if (b.error) { out[id] = b; continue; } // satu variasi hpp tidak valid -> produk tidak punya BEP (BLOKIR), jangan ditutupi variasi lain
      if (!out[id] || (!out[id].error && b.efektif > out[id].efektif)) out[id] = b;
    } catch (e) { if (!out[id]) out[id] = { error: e.message }; }
  }
  for (const id of Object.keys(tanpa)) if (out[id] && !out[id].error) out[id] = { ...out[id], sumber: `${out[id].sumber} (${tanpa[id]} variasi tanpa hpp diabaikan)` };
  if (Number(hpp?.toko) > 0) out._toko = { bep: Number(hpp.toko), efektif: r2(Number(hpp.toko) * PPN), sumber: 'bep toko diisi user' };
  return out;
}

const adaBep = b => typeof b?.efektif === 'number' && !Number.isNaN(b.efektif); // Infinity = margin <= 0 (TIDAK LAYAK), tetap BEP

// Pesan cara mengisi HPP bila tidak ada satu pun BEP yang bisa dihitung (null = ada BEP).
function petunjukHpp(peta, shop = '<shop_id>') {
  if (Object.values(peta || {}).some(b => adaBep(b))) return null;
  const salah = Object.entries(peta || {}).filter(([, b]) => b?.error).map(([id, b]) => `- ${id}: ${b.error}`);
  return [`HPP belum diisi${salah.length ? '/tidak valid' : ''}: BEP iklan tidak bisa dihitung, jadi preflight memblokir dan laporan menandai "BEP tidak diketahui".`, ...salah,
    `Cara mengisi: buka shopee-data/${shop}/profil.json (dibuat analisa-toko.js), isi "hpp": <modal per pcs, Rp, termasuk kemasan> di tiap baris produk[]`,
    `(atau satu baris {"item_id": <id>, "hpp": <Rp>} tanpa model_id untuk semua variasi), lalu ulangi perintah.`,
    `Alternatif: --hpp <file.json> berisi {"<item_id>": {"hpp": 13000}} atau {"toko": <ROAS BEP>} (lihat --help).`].join('\n');
}

// BEP untuk kampanye: per item; Iklan Produk Otomatis (semua produk) memakai _toko atau BEP efektif TERTINGGI (konservatif).
function bepKampanye(kp, peta) {
  if (kp.item_id) return adaBep(peta[kp.item_id]) ? peta[kp.item_id] : null;
  if (peta._toko) return peta._toko;
  const semua = Object.entries(peta).filter(([id, b]) => id !== '_toko' && adaBep(b));
  return semua.length ? { ...semua.reduce((a, b) => (b[1].efektif > a[1].efektif ? b : a))[1], sumber: 'BEP produk tertinggi (konservatif)' } : null;
}

// --- Preflight top up (L1) ---
function preflight(R, peta, { hariIni = k.tanggalWIB() } = {}) {
  const K = R.konfig || konfig(), blok = [], peringatan = [], persetujuan = [], dijeda = [];
  if (R.tanggal !== hariIni) blok.push(`Snapshot bertanggal ${R.tanggal || '?'}, bukan hari ini (${hariIni}). Jalankan "iklan.js snapshot" dulu.`);
  if (Object.keys(R.error || {}).some(x => x === 'kampanye')) blok.push('Daftar kampanye gagal dibaca: tidak bisa menilai risiko.');
  for (const kp of R.kampanye) {
    if (!['ongoing', 'scheduled'].includes(kp.state)) { if (kp.state === 'paused') dijeda.push(kp); continue; }
    const b = bepKampanye(kp, peta), masalah = [], saran = [];
    if (kp.modal_tak_terbatas) { masalah.push('modal Tak Terbatas'); saran.push(`pasang modal harian (min ${rp(K.modal[kp.jenis] ?? K.modal['gmv-max'])})`); }
    if (kp.periode_tak_terbatas) { masalah.push('periode tanpa tanggal akhir'); saran.push('pasang tanggal berakhir'); }
    if (!b) { masalah.push('BEP tidak diketahui (isi hpp produk di profil)'); saran.push('isi HPP lalu ulangi preflight'); }
    else if (kp.roas_bawah == null) { masalah.push('ROAS bawah tidak diketahui'); saran.push(`ganti ke GMV Max ROAS dengan target >= ${ceil1(b.efektif)}`); }
    else if (kp.roas_bawah < b.efektif) {
      masalah.push(`ROAS bawah ${kp.roas_bawah} < BEP efektif ${tk(b.efektif)}`);
      saran.push(ceil1(b.efektif) > (kp.item_id ? K.roas.maksProduk : K.roas.maks) ? 'JEDA (BEP di atas batas target ROAS)' : `jeda, atau ubah ke GMV Max ROAS target >= ${ceil1(b.efektif)}`);
    }
    if (masalah.length) blok.push(`Kampanye ${kp.id} (${kp.mode}, ${kp.judul}): ${masalah.join('; ')}.`);
    persetujuan.push({ id: kp.id, judul: kp.judul, mode: kp.mode, modal: kp.modal_harian ?? (kp.modal_tak_terbatas ? 'Tak Terbatas' : `total ${rp(kp.modal_total)}`),
      modal_harian: kp.modal_harian, modal_total: kp.modal_total, hari_belajar: K.belajar[kp.belajar] ?? K.belajar.lama,
      periode: kp.periode_tak_terbatas ? 'tak terbatas' : k.wib(kp.akhir), roas_bawah: kp.roas_bawah, bep_efektif: b?.efektif ?? null,
      status: masalah.length ? 'UBAH/JEDA DULU' : 'boleh jalan bila disetujui', masalah, saran });
  }
  if (R.surge?.aktif) peringatan.push(`Campaign Surge aktif${R.surge.nama ? ` (${R.surge.nama})` : ''}${R.surge.hari_kampanye ? ', hari ini campaign day' : ''}: target ROAS bisa diturunkan & modal +20% s.d. 5x/hari. Matikan di UI bila ROAS < BEP.`);
  if (R.modal_dinamis) peringatan.push('Mode Modal Dinamis / Auto Budget Increase aktif: modal naik otomatis.');
  else if (R.modal_dinamis == null) peringatan.push('Status Mode Modal Dinamis / Auto Budget Increase tidak terbaca: user cek di halaman Iklan Shopee.');
  if (R.isi_otomatis && !/not_configured|off|disable/i.test(R.isi_otomatis)) peringatan.push(`Isi Saldo Otomatis berstatus "${R.isi_otomatis}": top up bisa berulang tanpa disadari.`);
  if (R.isi_dari_penghasilan && !/off|disable|not_configured/i.test(R.isi_dari_penghasilan)) peringatan.push(`Isi Saldo dari Penghasilan berstatus "${R.isi_dari_penghasilan}": % penghasilan tiap pesanan dipotong.`);
  if (dijeda.length) peringatan.push(`${dijeda.length} kampanye dijeda (tidak jalan otomatis saat saldo diisi); jangan lanjutkan sebelum dinilai dengan preflight.`);
  // Kebutuhan saldo per kampanye: modal harian × hari fase belajar jenisnya; modal total = seluruh modal total (bisa habis dalam periode).
  const aman = persetujuan.filter(p => !p.masalah.length), modalHarian = aman.reduce((s, p) => s + (p.modal_harian || 0), 0);
  const saldo = aman.reduce((s, p) => s + (p.modal_harian ? p.modal_harian * p.hari_belajar : p.modal_total || 0), 0);
  const rencana = blok.length ? null : { modal_harian: modalHarian, modal_total: aman.reduce((s, p) => s + (p.modal_harian ? 0 : p.modal_total || 0), 0),
    hari: Math.max(0, ...aman.filter(p => p.modal_harian).map(p => p.hari_belajar)), saldo_dibutuhkan: saldo, bayar_termasuk_ppn: Math.round(Math.max(0, saldo - (R.saldo?.tersedia || 0)) * PPN) };
  return { status: blok.length ? 'BLOKIR' : 'BOLEH_DENGAN_PERSETUJUAN', blok, peringatan, persetujuan, saldo: R.saldo, rencana_top_up: rencana };
}

// --- Pengaman ubah (K8) ---
// Hari terakhir setelan kampanye berubah, dari deretan snapshot [{tanggal, kampanye:[norm]}] urut naik.
function riwayatUbah(seri, id) {
  let prev = null, terakhir = null;
  const kunci = kp => JSON.stringify([kp.modal_harian, kp.modal_total, kp.target_roas, kp.state, kp.akhir]);
  for (const s of seri) {
    const kp = s.kampanye.find(x => x.id === String(id));
    if (!kp) continue;
    if (prev != null && kunci(kp) !== prev) terakhir = s.tanggal;
    prev = kunci(kp);
  }
  return terakhir;
}

// usul: { kampanye:{mulai(epoch), belajar, target_roas, modal_harian, item_id, jenis}, roas?, modal?, terakhirUbah, rekomendasi(p50), resmi }
function ubah(u, K = konfig(), sekarang = Date.now()) {
  const kp = u.kampanye, alasan = [], hariIni = k.tanggalWIB(new Date(sekarang));
  const umur = kp.mulai ? Math.floor((sekarang / 1000 - kp.mulai) / HARI) : null, belajar = K.belajar[kp.belajar] ?? K.belajar.lama;
  if (umur == null) alasan.push('Tanggal mulai kampanye tidak diketahui: anggap masih fase belajar.');
  else if (umur < belajar) alasan.push(`Fase belajar: kampanye baru ${umur} hari (< ${belajar} hari). Jangan ubah dulu.`);
  if (u.terakhirUbah === hariIni) alasan.push(`Sudah ada perubahan hari ini (${hariIni}); maks ${K.ubah.perHari}x/hari.`);
  const cek = (lama, baru, nama, turunPct = K.ubah.pct) => {
    if (!(lama > 0)) return;
    const d = (baru - lama) / lama * 100, batasNaik = K.ubah.pct;
    if (d > batasNaik + 1e-9 || -d > turunPct + 1e-9) alasan.push(`${nama} berubah ${r1(d)}% (> ±${d > 0 ? batasNaik : turunPct}%). Batas langkah: ${nama === 'Modal' ? rp(lama * (1 - turunPct / 100)) + ' – ' + rp(lama * (1 + batasNaik / 100)) : r1(lama * (1 - turunPct / 100)) + ' – ' + r1(lama * (1 + batasNaik / 100))}.`);
  };
  if (u.roas != null) {
    const maks = kp.item_id ? K.roas.maksProduk : K.roas.maks;
    if (u.roas < K.roas.min || u.roas > maks) alasan.push(`Target ROAS ${u.roas} di luar batas ${K.roas.min}–${maks}.`);
    if (u.rekomendasi && u.roas > K.roas.peringatan * u.rekomendasi) alasan.push(`Target ${u.roas} > ${K.roas.peringatan}x rekomendasi ${u.rekomendasi}: iklan nyaris tidak tayang.`);
    cek(kp.target_roas, u.roas, 'Target ROAS');
  }
  if (u.modal != null) {
    const min = K.modal[kp.jenis] ?? K.modal['gmv-max'];
    if (u.modal > 0 && u.modal < min) alasan.push(`Modal ${rp(u.modal)} < minimum ${rp(min)}.`);
    cek(kp.modal_harian, u.modal, 'Modal', K.ubah.turunModalPct);
  }
  const label = u.resmi ? 'aturan resmi config roi_two.cps (iklan CPS)' : 'default konservatif (panduan edu 17268 + config roi_two.cps; belum resmi untuk semua tipe)';
  return { boleh: !alasan.length, keputusan: alasan.length ? 'TOLAK' : 'BOLEH', alasan, aturan: label, umur_hari: umur, fase_belajar_hari: belajar };
}

// --- Modal & saldo (K9) ---
// Hari fase belajar per jenis (untuk batas bawah top up): otomatis 14, live 7, lainnya 7 (GMV Max, K9 INDEKS).
const hariBelajar = (jenis, K) => (jenis === 'otomatis' ? K.belajar.otomatis : /^live/.test(jenis) ? K.belajar.live : K.belajar['gmv-max']);
// hari = simulasi user (bawaan = fase belajar jenisnya); batas bawah selalu memakai fase belajar, terlepas dari hari.
function modal({ jenis, hari = null, rencana = null }, K = konfig()) {
  const min = K.modal[jenis];
  if (min == null) throw new Error(`Jenis iklan tidak dikenal: ${jenis}. Pilih: ${Object.keys(K.modal).join(', ')}`);
  if (jenis === 'brand-max-total') return { jenis, min_total: min, bayar_termasuk_ppn: Math.round(min * PPN), catatan: 'Brand Max: minimum total kampanye (Mall terpilih).' };
  const hb = hariBelajar(jenis, K), h = Number(hari) > 0 ? Number(hari) : hb;
  const m = Math.max(min, Number(rencana) || 0), saldo = m * h, o = { jenis, min_harian: min, modal_harian: m, hari: h, saldo_dibutuhkan: saldo, bayar_termasuk_ppn: Math.round(saldo * PPN) };
  if (rencana != null && rencana < min) o.catatan = `Rencana ${rp(rencana)}/hari di bawah minimum ${rp(min)}: dipakai minimum.`;
  o.batas_bawah_top_up = Math.round(min * hb * PPN);
  o.aturan = `Jangan sarankan top up < ${rp(o.batas_bawah_top_up)} (modal min × ${hb} hari fase belajar × PPN 11%).`;
  return o;
}

// --- Program Hemat Biaya Layanan GOX (K10) ---
// Biaya iklan bersih = biaya - bonus saldo - kompensasi Proteksi ROAS; tarif iklan = bersih / penjualan 30 hari (edu 27370).
function hematGox({ penjualan, biaya, bonus = 0, proteksi = 0, target = 4, grup = null, ukuran = 'biasa', roas = null, bepEfektif = null }) {
  if (!(penjualan > 0)) throw new Error('--penjualan (30 hari) wajib > 0');
  const bersih = Math.max(0, biaya - bonus - proteksi), tarif = r2(bersih / penjualan * 100), kurang = Math.max(0, Math.ceil(target / 100 * penjualan - bersih));
  const o = { penjualan, biaya_bersih: bersih, tarif_iklan_pct: tarif, target_pct: target, tercapai: tarif >= target, kurang_belanja: kurang, kurang_bayar_ppn: Math.round(kurang * PPN) };
  if (grup) {
    const g = String(grup).toUpperCase(), tb = f.T.gox, normal = tb[ukuran]?.[g], iklan = tb[ukuran + '_pengguna_iklan']?.[g];
    if (normal == null || iklan == null) throw new Error('Grup GOX A..H / ukuran biasa|khusus tidak dikenal');
    Object.assign(o, { gox_normal_pct: normal, gox_iklan_pct: iklan, hemat_gox: Math.round(penjualan * (normal - iklan) / 100), catatan_cap: 'Perkiraan tanpa cap GOX per produk; hemat nyata bisa lebih kecil.' });
    o.biaya_netto_tambahan = o.kurang_bayar_ppn - o.hemat_gox;
  }
  o.keputusan = o.tercapai ? 'SUDAH TERCAPAI' : roas == null || bepEfektif == null ? 'CEK ROAS DULU' : roas >= bepEfektif ? 'LAYAK DIKEJAR' : 'TIDAK LAYAK';
  o.alasan = o.tercapai ? 'Tarif iklan bersih sudah >= target.' : o.keputusan === 'CEK ROAS DULU' ? 'Isi --roas dan --bep: belanja tambahan hanya layak bila iklan sendiri sudah >= BEP.'
    : o.keputusan === 'LAYAK DIKEJAR' ? `ROAS ${roas} >= BEP ${bepEfektif}: belanja tambahan menutup dirinya, hemat GOX jadi bonus.` : `ROAS ${roas} < BEP ${bepEfektif}: hemat GOX tidak menutup rugi iklan.`;
  return o;
}

// --- Laporan mingguan (L2) ---
function mingguan(R, peta, lalu = null) {
  const sebelum = new Map(arr(R.kampanye_lalu ?? lalu?.kampanye).map(x => [x.id, x]));
  const baris = R.kampanye.filter(kp => kp.state !== 'closed' || kp.laporan?.biaya).map(kp => {
    const L = kp.laporan || {}, P = sebelum.get(kp.id)?.laporan, b = bepKampanye(kp, peta), o = { id: kp.id, judul: kp.judul, mode: kp.mode, state: kp.state, ...L, roas_lalu: P?.roas ?? null, bep_efektif: b?.efektif ?? null };
    o.tren_roas = o.roas != null && o.roas_lalu != null ? r2(o.roas - o.roas_lalu) : null;
    const rugi = x => x?.biaya > 0 && b && (x.roas ?? 0) < b.efektif;
    o.tanda = !L.biaya ? 'tanpa belanja' : rugi(L) && rugi(P) ? 'ROAS < BEP 2 minggu: SARAN JEDA (user yang klik)' : rugi(L) ? 'ROAS < BEP minggu ini: pantau' : !b ? 'BEP tidak diketahui' : 'OK';
    return o;
  });
  const tot = baris.reduce((s, x) => ({ biaya: s.biaya + (x.biaya || 0), penjualan: s.penjualan + (x.penjualan || 0), pesanan: s.pesanan + (x.pesanan || 0), klik: s.klik + (x.klik || 0), impresi: s.impresi + (x.impresi || 0) }), { biaya: 0, penjualan: 0, pesanan: 0, klik: 0, impresi: 0 });
  tot.roas = tot.biaya ? r2(tot.penjualan / tot.biaya) : null; tot.acos = tot.penjualan ? r2(tot.biaya / tot.penjualan * 100) : null;
  return { periode: R.periode, total: tot, baris, jeda: baris.filter(x => /SARAN JEDA/.test(x.tanda)).map(x => x.id), hemat_gox: R.hemat_gox, saldo: R.saldo };
}

// Snapshot pembanding minggu lalu: yang TERBARU dengan tanggal <= (terakhir - 7 hari); daftar path urut naik.
function pembanding(files) {
  if (files.length < 2) return null;
  const batas = new Date(Date.parse(path.basename(files.at(-1)).slice(0, 10)) - 7 * 864e5).toISOString().slice(0, 10) + '.json';
  return files.slice(0, -1).findLast(fl => path.basename(fl) <= batas) || files[0];
}

// --- Kolektor (C9) ---
// get(path, {method, body}) = baca() dari jalankanKolektor (jeda >= 3 dtk, batas request, guard). Hanya endpoint baca PAS.
// Periode laporan: 7 hari penuh s.d. kemarin (awal = 00:00 WIB hari ini, epoch) + 7 hari sebelumnya.
async function kumpul(get, { awal, maksRek = 8, ref = () => crypto.randomUUID() }) {
  const out = { mulai: awal - 7 * HARI, akhir: awal - 1 }, err = {};
  const ambil = async (p, body = {}) => {
    const j = await get('/api/pas/v1/' + p, { method: 'POST', body });
    if (j?.code !== 0) throw new Error(`${p}: code ${j?.code} ${j?.msg || ''}`.trim());
    return j.data ?? null;
  };
  const coba = async (kunci, p, body) => { try { out[kunci] = await ambil(p, body); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; } };
  // Iklan Produk (wajib) + Iklan Live (boleh gagal, mis. code 3 no permission). Paging 50, maks 5 halaman.
  const daftar = async (mulai, akhir, kunci) => {
    const o = {};
    for (const tipe of ['new_cpc_homepage', 'live_stream_homepage']) {
      try {
        const list = [];
        for (let off = 0, total = 1; off < total && off < 250; off += 50) {
          const d = await ambil('homepage/query/', { start_time: mulai, end_time: akhir, offset: off, limit: 50, filter: { campaign_type: tipe } });
          list.push(...arr(d?.entry_list)); total = Number(d?.total) || 0;
          if (!arr(d?.entry_list).length) break;
        }
        o[tipe] = { entry_list: list };
      } catch (e) { if (e.exit || tipe === 'new_cpc_homepage') throw e; err[kunci + '_live'] = e.message; }
    }
    return o;
  };
  await coba('config', 'config/get/', { required_config_list: ['ads_config', 'bid_price', 'sc_config', 'auto_topup'] });
  await coba('wallet', 'wallet/get/', {});
  await coba('meta', 'meta/get_ads_data/', { info_type_list: ['ads_expense', 'ads_credit', 'campaign_day', 'has_ads', 'incentive', 'ads_toggle'] });
  try { out.kampanye = await daftar(out.mulai, out.akhir, 'kampanye'); } catch (e) { if (e.exit) throw e; err.kampanye = e.message; }
  try { out.kampanye_lalu = await daftar(out.mulai - 7 * HARI, out.mulai - 1, 'kampanye_lalu'); } catch (e) { if (e.exit) throw e; err.kampanye_lalu = e.message; }
  await coba('rek_toko', 'setup_helper/get_recommended_roi_two_target/', { reference_id: ref(), campaign_type: 'product_gms' });
  const kandidat = Object.values(out.kampanye || {}).flatMap(v => v.entry_list).filter(e => ['ongoing', 'paused', 'scheduled'].includes(e.state) && e.manual_product_ads?.item_id)
    .sort((x, y) => (x.state === 'ongoing' ? 0 : 1) - (y.state === 'ongoing' ? 0 : 1)).slice(0, maksRek);
  out.rek_item = {};
  for (const e of kandidat) {
    try { out.rek_item[e.manual_product_ads.item_id] = await ambil('setup_helper/get_recommended_roi_two_target/', { reference_id: ref(), campaign_type: 'product_manual', item_id: e.manual_product_ads.item_id, campaign_id: e.campaign.campaign_id }); }
    catch (x) { if (x.exit) throw x; err['rek_' + e.manual_product_ads.item_id] = x.message; }
  }
  await coba('fss', 'fss_program/get/', {});
  await coba('fss_riwayat', 'fss_program/list_history/', { start_time: awal - 30 * HARI, end_time: awal - 1, limit: 31, offset: 0 });
  // smart_booster/get ditolak guard (pola 'boost'); status surge dibaca dari campaign_day/get_surge_setting + meta.campaign_day.
  await coba('surge', 'campaign_day/get_surge_setting/', {});
  await coba('misi', 'incentive/query/', { reference_id: ref() });
  await coba('transaksi', 'transaction_history/get/', { start_time: awal - 30 * HARI, end_time: awal + HARI - 1, transaction_type_list: [], limit: 50, offset: 0, new_transaction_log_flag: true });
  await coba('proteksi', 'rebate/get_overview/', {});
  await coba('auto_topup', 'topup/get_auto_topup_setting/', {});
  await coba('auto_escrow', 'topup/auto_escrow/get_setting/', {});
  return { ...out, _error: err };
}

module.exports = { kumpul, DEF, PPN, JENIS, konfig, mode, lap, normKampanye, ringkas, bepItem, bep, putusan, petaBep, petunjukHpp, bepKampanye, preflight, riwayatUbah, ubah, modal, hariBelajar, hematGox, mingguan, pembanding };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const ada = v => v !== undefined && v !== true;
const rpNum = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
const des = v => (ada(v) ? Number(String(v).replace(',', '.')) : undefined);
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const cetak = (o, teks) => console.log(a.json ? JSON.stringify(o, null, 2) : teks(o));

function seriSnapshot(shop) {
  const dir = c.dataDir(shop, 'iklan');
  return fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().map(x => path.join(dir, x));
}
function muat() {
  if (!a.shop && !ada(a.file)) throw new Error('Wajib --shop <shop_id> (atau --file <snapshot.json>).');
  const files = ada(a.file) ? [path.resolve(a.file)] : seriSnapshot(a.shop);
  if (!files.length) throw new Error(`Belum ada snapshot iklan untuk toko ${a.shop}. Jalankan: node iklan.js snapshot --port <p> --shop ${a.shop}`);
  const S = baca(files.at(-1)), R = ringkas(S.data, S.tanggal);
  const shop = a.shop || S.shop_id;
  return { R, peta: muatPeta(shop), files, shop };
}
function muatPeta(shop) {
  const prof = ada(a.profil) ? path.resolve(a.profil) : path.join(c.dataDir(shop), 'profil.json');
  if (ada(a.profil) && !fs.existsSync(prof)) throw new Error('Profil tidak ditemukan: ' + prof);
  if (a.hpp === true) throw new Error('--hpp butuh <file.json> (format: lihat --help).');
  return petaBep(fs.existsSync(prof) ? baca(prof) : null, ada(a.hpp) ? baca(a.hpp) : null);
}
const opsiBiaya = () => ({ admin: des(a.admin), kategori: ada(a.kategori) ? a.kategori : undefined, goxGrup: ada(a['gox-grup']) ? a['gox-grup'] : undefined, ukuran: a.ukuran, mall: !!a.mall,
  gox: !!a.gox, promoXtra: !!a['promo-xtra'], promoXtraPlus: !!a['promo-xtra-plus'], pph22: !!a.pph22, umk: !!a.umk, iklanGox: !!a['iklan-gox'], kanal: ada(a.kanal) ? a.kanal : undefined });

async function snapshot() {
  const port = Number(a.port), maksRek = Number(a['produk-rek'] ?? 8);
  const awal = Math.floor((Date.now() / 1000 + 7 * 3600) / HARI) * HARI - 7 * 3600; // 00:00 WIB hari ini
  const r = await k.jalankanKolektor({ port, shop: a.shop, area: 'iklan', fn: ({ baca }) => kumpul(baca, { awal, maksRek }) });
  const R = ringkas(r.data, k.tanggalWIB());
  console.log(`Snapshot: ${r.file} (${r.request} request). Kampanye: ${R.kampanye.length} (${R.kampanye.filter(x => x.state === 'ongoing').length} berjalan). Saldo tersedia ${rp(R.saldo.tersedia)}.`);
  const e = Object.keys(R.error); if (e.length) console.log('Gagal dibaca: ' + e.map(x => `${x} (${R.error[x]})`).join('; '));
}

const tabel = (kol, rows) => ['| ' + kol.join(' | ') + ' |', '|' + kol.map(() => '---').join('|') + '|', ...rows.map(r => '| ' + r.map(v => (v == null ? '–' : tk(v))).join(' | ') + ' |')].join('\n');

function teksPreflight(o) {
  const L = [`# Preflight top up iklan: ${o.status}`, ''];
  if (o.blok.length) L.push('**JANGAN top up dulu.** Alasan:', ...o.blok.map(x => '- ' + x), '');
  if (o.peringatan.length) L.push('Peringatan:', ...o.peringatan.map(x => '- ' + x), '');
  L.push(`Saldo tersedia ${rp(o.saldo?.tersedia)} (berbayar ${rp(o.saldo?.berbayar)}, bonus ${rp(o.saldo?.bonus)}).`, '', '## Persetujuan per kampanye (saldo diisi = semua kampanye berjalan langsung belanja)', '');
  L.push(tabel(['Setuju?', 'Kampanye', 'Mode', 'Modal/hari', 'Periode', 'ROAS bawah', 'BEP efektif', 'Status', 'Saran'], o.persetujuan.map(p => ['[ ]', `${p.id} ${p.judul}`, p.mode, typeof p.modal === 'number' ? rp(p.modal) : p.modal, p.periode, p.roas_bawah, p.bep_efektif, p.status, p.saran.join('; ') || '–'])));
  if (o.rencana_top_up) L.push('', `Rencana (bila semua disetujui): modal harian ${rp(o.rencana_top_up.modal_harian)}/hari × fase belajar (maks ${o.rencana_top_up.hari} hari)${o.rencana_top_up.modal_total ? ` + modal total ${rp(o.rencana_top_up.modal_total)}` : ''} = ${rp(o.rencana_top_up.saldo_dibutuhkan)}; kekurangan dibayar termasuk PPN ±${rp(o.rencana_top_up.bayar_termasuk_ppn)}. Top up dilakukan user sendiri.`);
  return L.join('\n');
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN.replace('@JENIS@', JENIS.join(', ')));
  if (cmd === 'snapshot') return snapshot();
  if (cmd === 'preflight') {
    const { R, peta, shop } = muat(), o = preflight(R, peta), ph = petunjukHpp(peta, shop);
    if (ph) o.petunjuk_hpp = ph;
    cetak(o, x => teksPreflight(x) + (ph ? '\n\n' + ph : '')); process.exitCode = o.status === 'BLOKIR' ? 2 : 0; return;
  }
  if (cmd === 'bep' && !ada(a.harga) && (ada(a.shop) || ada(a.profil))) {
    const peta = muatPeta(a.shop), ph = petunjukHpp(peta, a.shop);
    if (ph) throw new Error(ph);
    cetak(peta, x => tabel(['Produk', 'Bersih/pcs', 'HPP', 'Margin %', 'ROAS BEP', 'BEP efektif', 'Keputusan', 'Sumber'],
      Object.entries(x).map(([id, b]) => [id, b.bersih != null ? rp(b.bersih) : null, b.hpp != null ? rp(b.hpp) : null, b.margin_pct, b.bep, b.efektif, b.error ? 'ERROR: ' + b.error : b.keputusan, b.sumber]))
      + '\nProduk tanpa hpp/bep tidak tercantum. Target ROAS saran butuh rekomendasi p50: pakai bep --harga --hpp --rek.');
    process.exitCode = Object.values(peta).some(b => b.error || b.keputusan === 'TIDAK LAYAK') ? 2 : 0; return;
  }
  if (cmd === 'bep') {
    const harga = rpNum(a.harga), hpp = rpNum(a.hpp);
    if (!(harga > 0) || hpp == null) throw new Error('Wajib --harga dan --hpp (Rp per pcs), atau --shop <id> untuk BEP semua produk dari hpp di profil.json.');
    const o = bep({ harga, hpp, qty: Number(a.qty) || 1, komp: f.komponen(opsiBiaya()), rekomendasi: des(a.rek), batas: des(a.batas) ?? DEF.roas.maksProduk });
    cetak(o, x => [`Harga ${rp(x.harga)} · bersih/pcs ${rp(x.bersih)} · HPP ${rp(x.hpp)} · margin sebelum iklan ${x.margin_pct}%`,
      `ROAS BEP ${x.bep} · BEP efektif (+PPN 11%) ${x.efektif} · ACOS maks ${x.acos_maks_pct}%`, `Keputusan: ${x.keputusan}${x.target_saran ? ` · target ROAS saran ${x.target_saran}` : ''}`, ...x.alasan.map(s => '- ' + s)].join('\n'));
    process.exitCode = o.keputusan === 'TIDAK LAYAK' ? 2 : 0; return;
  }
  if (cmd === 'ubah') {
    let kp, K = konfig(), terakhir = ada(a['terakhir-ubah']) ? f.tanggalIso(a['terakhir-ubah']) : null, rekom = des(a.rek), resmi = false;
    if (ada(a.kampanye)) {
      const { R, files } = muat(); K = R.konfig;
      kp = R.kampanye.find(x => x.id === String(a.kampanye));
      if (!kp) throw new Error(`Kampanye ${a.kampanye} tidak ada di snapshot terbaru.`);
      const seri = files.map(fl => { const S = baca(fl); return { tanggal: S.tanggal, kampanye: ringkas(S.data).kampanye }; });
      terakhir = terakhir || riwayatUbah(seri, kp.id);
      rekom = rekom ?? (kp.item_id ? R.rek_item[kp.item_id]?.p50 : R.rek_toko?.p50);
    } else {
      const t = a.tipe || 'gmv-max', mulai = ada(a.mulai) ? Date.parse(f.tanggalIso(a.mulai) + 'T00:00:00+07:00') / 1000 : null;
      kp = { mulai, belajar: { 'gmv-max': 'gmv-max', otomatis: 'otomatis', live: 'live', lama: 'lama' }[t] || 'lama', jenis: t === 'otomatis' ? 'otomatis' : 'gmv-max',
        target_roas: ada(a.roas) ? des(a.lama) : null, modal_harian: ada(a.modal) ? rpNum(a.lama) : null, item_id: a['per-produk'] ? 'produk' : null };
    }
    resmi = !!(a.cps || kp.cps);
    const o = ubah({ kampanye: kp, roas: des(a.roas), modal: rpNum(a.modal), terakhirUbah: terakhir, rekomendasi: rekom, resmi }, K);
    cetak(o, x => [`Usulan ubah: ${x.keputusan} (umur ${x.umur_hari ?? '?'} hari, fase belajar ${x.fase_belajar_hari} hari)`, ...x.alasan.map(s => '- ' + s), `Aturan: ${x.aturan}. Perubahan dilakukan user di UI.`].join('\n'));
    process.exitCode = o.boleh ? 0 : 2; return;
  }
  if (cmd === 'modal') {
    const K = a.shop ? muat().R.konfig : konfig();
    const o = modal({ jenis: a.jenis, hari: Number(a.hari) || null, rencana: rpNum(a.rencana) ?? null }, K);
    cetak(o, x => (x.min_total ? `${x.jenis}: minimum total ${rp(x.min_total)} (bayar +PPN ${rp(x.bayar_termasuk_ppn)}).` : [`${x.jenis}: modal min ${rp(x.min_harian)}/hari; dipakai ${rp(x.modal_harian)} × ${x.hari} hari = ${rp(x.saldo_dibutuhkan)} saldo (bayar +PPN ${rp(x.bayar_termasuk_ppn)}).`, x.catatan, x.aturan].filter(Boolean).join('\n')));
    return;
  }
  if (cmd === 'hemat-gox') {
    let o = { penjualan: rpNum(a.penjualan), biaya: rpNum(a.biaya) ?? 0, bonus: rpNum(a.bonus) ?? 0, proteksi: rpNum(a.proteksi) ?? 0 };
    if (a.shop && o.penjualan == null) { const h = muat().R.hemat_gox; if (!h) throw new Error('Snapshot tanpa data program (fss_program).'); o = { penjualan: h.penjualan, biaya: h.biaya, bonus: 0, proteksi: 0, target: h.target }; }
    const x = hematGox({ ...o, target: des(a.target) ?? o.target ?? 4, grup: ada(a.grup) ? a.grup : null, ukuran: a.ukuran === 'khusus' ? 'khusus' : 'biasa', roas: des(a.roas) ?? null, bepEfektif: des(a.bep) ?? null });
    cetak(x, y => [`Tarif iklan bersih ${y.tarif_iklan_pct}% dari penjualan 30 hari ${rp(y.penjualan)} (target ${y.target_pct}%).`,
      y.tercapai ? 'Target tercapai.' : `Kurang belanja iklan bersih ${rp(y.kurang_belanja)} (bayar +PPN ${rp(y.kurang_bayar_ppn)}).`,
      y.hemat_gox != null ? `GOX ${y.gox_normal_pct}% -> ${y.gox_iklan_pct}%: hemat ±${rp(y.hemat_gox)}/30 hari; biaya netto tambahan ${rp(y.biaya_netto_tambahan)}. ${y.catatan_cap}` : '',
      `Keputusan: ${y.keputusan}. ${y.alasan}`].filter(Boolean).join('\n'));
    return;
  }
  if (cmd === 'mingguan') {
    const { R, peta, files, shop } = muat();
    const fl = !R.kampanye_lalu && pembanding(files), lalu = fl ? ringkas(baca(fl).data) : null;
    const o = mingguan(R, peta, lalu), ph = petunjukHpp(peta, shop);
    if (ph) o.petunjuk_hpp = ph;
    cetak(o, x => [`# Laporan iklan mingguan ${x.periode.mulai?.slice(0, 10)} s.d. ${x.periode.akhir?.slice(0, 10)}`, '',
      `Total: biaya ${rp(x.total.biaya)}, penjualan ${rp(x.total.penjualan)}, pesanan ${x.total.pesanan}, ROAS ${x.total.roas ?? '–'}, ACOS ${x.total.acos ?? '–'}%.`,
      x.hemat_gox ? `Program Hemat GOX: tarif iklan ${x.hemat_gox.tarif_iklan}% / target ${x.hemat_gox.target}%.` : '', '',
      tabel(['Kampanye', 'Mode', 'Status', 'Impresi', 'Klik', 'CTR%', 'CPC', 'Biaya', 'Penjualan', 'ROAS', 'ROAS lalu', 'ACOS%', 'CR%', 'BEP ef.', 'Tanda'],
        x.baris.map(b => [`${b.id} ${b.judul}`, b.mode, b.state, b.impresi, b.klik, b.ctr, b.cpc, rp(b.biaya), rp(b.penjualan), b.roas, b.roas_lalu, b.acos, b.cr, b.bep_efektif, b.tanda])), x.petunjuk_hpp ? '\n' + x.petunjuk_hpp : ''].join('\n'));
    process.exitCode = o.jeda.length ? 2 : 0; return;
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
