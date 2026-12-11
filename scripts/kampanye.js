#!/usr/bin/env node
// Kampanye Shopee (Pusat Promosi): kolektor baca-saja + tenggat + guard IKUT/TOLAK/TANYA + pola jadwal + GHT
// + Nominasi Pintar + slot Flash Sale Toko. Logika = fungsi murni yang diekspor (tests/kampanye.test.js).
// Rujukan aturan, kode status & sumber: references/kampanye-subsidi.md §9 (eksplorasi 10-12-2026).
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');
const f = require('./fees');
const L = require('./price-ledger');

const BANTUAN = `Kampanye Shopee (semua baca-saja; nominasi/daftar tetap dilakukan user di UI).

  node kampanye.js kolektor --port <p> --shop <id> [--horizon 14] [--detail 12]   -> shopee-data/<shop>/kampanye/<tgl>.json
  node kampanye.js tenggat  --shop <id> [--horizon 14] [--sekarang <YYYY-MM-DD[THH:mm] WIB | ISO>] [--file <snapshot>]   exit 2 bila ada MERAH
  node kampanye.js guard    --shop <id> [--sesi <session_id>] [--model <item:model>] [--harga <Rp promo>] [--stok-promo <n>]
        [--voucher-pct <%> --voucher-maks <Rp> --min-belanja <Rp>] [--anggaran <Rp>] [--usulan <file.json>] [--berisiko] [--sekarang <tgl>]
        IKUT/TOLAK/TANYA per SKU × sesi + ringkasan per item (target & qty dari profil.json, patokan dari ledger price-ledger.js).
        Urutan: margin dulu (bersih < target = TOLAK walau ledger belum lengkap; ledger < jendela -> batas atas = harga − 1 [cek]),
        lalu syarat harga sesi; TANYA hanya bila belum bisa dipastikan. Exit 2 bila ada TOLAK/TAHAN/TANYA.
  node kampanye.js pola     --shop <id> [--port <p>]       riwayat sesi berakhir -> pola & prediksi bulan depan
  node kampanye.js ght      --shop <id> [--port <p>]       Garansi Harga Terbaik: must-win vs bersih, stok saran. Exit 2 bila PERINGATAN/TOLAK
  node kampanye.js nominasi-pintar --shop <id> (--port <p> | --file <snapshot.json | rekaman.json>)
        rekam/baca Nominasi Pintar; tandai floor/hard-check rugi. Tanpa --port & --file = snapshot nominasi-pintar terbaru. Exit 2 bila RUGI
  node kampanye.js fs-slots --shop <id> [--port <p>] [--hari 3]   sesi FS Toko + kriteria + harga maks per SKU
  Dengan --port = ambil data baru dulu (jeda >= 3 dtk, maks ±40 request). Semua: --json. Exit 1 = error input.`;

const JAM = 3600, HARI = 86400;
const arr = x => (Array.isArray(x) ? x : []);
const ep = v => (Number(v) > 0 ? Number(v) : null);
const r0 = x => (x == null ? null : Math.round(x));
const wibTgl = e => new Date((e + 7 * JAM) * 1000).toISOString().slice(0, 10);
const jamWib = e => (e ? new Date((e + 7 * JAM) * 1000).toISOString().slice(5, 16).replace('T', ' ').replace(/^(\d\d)-(\d\d)/, '$2-$1') : '–');
const BULAN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

// ---------- Normalisasi (kartu, aturan mesin, aturan teks, sesi) ----------
const cofund = r => (r ? { aturan: r.co_fund_rule_name ?? null, shopee_pct: k.pct100k(r.shopee_percent), seller_pct: k.pct100k(r.seller_percent) } : null);
const pctSkema = v => (Number(v) > 100 ? k.pct100k(v) : k.angka(v)); // [cek] satuan discount_percentage skema co-fund

function normKartu(x) {
  return { id: String(x.id), nama: x.name, status: x.status, aksi: x.campaign_action, scene: x.campaign_scene_str ?? String(x.campaign_scene), tier: x.campaign_tier?.id ?? null,
    nom_awal_tutup: ep(x.nomination_timeslot?.earliest_nomination_end_time), nom_akhir_tutup: ep(x.nomination_timeslot?.latest_nomination_end_time),
    eksternal: !!x.is_external_campaign, nominasi_pintar: !!x.is_easy_nomination_campaign, diundang: !!x.is_invited,
    co_fund: x.has_co_fund_voucher_session ? cofund(x.co_fund_rule) : null, konfirmasi_voucher: ep(x.voucher_customize_info?.earliest_confirm_cutoff_time),
    slot_berbayar: Number(x.paid_slot_setting || 0) !== 0, statistik_sesi: x.session_statistics ?? null, url: x.url ?? null };
}

// rule_set_kv_display_info -> syarat mesin (nama rule: kampanye.md §2.5).
function aturanMesin(rsk) {
  const o = { stok_min: null, diskon_min: null, diskon_max: null, rating_min: null, penalti_max: null, ado_min: null, cek_harga: false, libur_dilarang: false, lain: [] };
  for (const g of arr(rsk?.groups)) for (const r of arr(g.rules)) {
    const n = Number(String(r.right).replace(',', '.')), ge = /^>=?$/.test(r.prediction), le = /^<=?$/.test(r.prediction);
    if (r.name === 'item_promo_stock' && ge) o.stok_min = n;
    else if (r.name === 'discount_limit') { const p = Number((String(r.right).match(/([\d.]+)\s*%/) || [])[1]); if (ge) o.diskon_min = p; if (le) o.diskon_max = p; }
    else if (r.name === 'shop_rating' && ge) o.rating_min = n;
    else if (r.name === 'shop_penalty' && le) o.penalti_max = n;
    else if (r.name === 'l30d_average_daily_order' && ge) o.ado_min = n;
    else if (r.name === 'pricing_application__') o.cek_harga = true;
    else if (r.name === 'shop_on_vacation') o.libur_dilarang = /no/i.test(r.right);
    else if (!['shop_rating', 'shop_penalty', 'l30d_average_daily_order', 'shop_status', 'active_in_l30d'].includes(r.name)) o.lain.push(r.prediction ? `${r.name} ${r.prediction} ${r.right}` : r.name);
  }
  return o;
}

// Teks S&K bebas -> petunjuk (bisa salah; field API menang bila bertentangan).
function teksAturan(desc = '') {
  const t = String(desc || ''), o = { wajib_px: false, patokan: [], selisih_pct: null, selisih_ragu: false, stok_min: null, bisa_batal: null, nominasi_akhir: null };
  o.wajib_px = /(wajib|harus|aktif di program|mengikuti progr?am|khusus (penjual|toko)[^.\n]{0,30})\s*(promo\s*xtra)/i.test(t) || /promo\s*xtra[^.\n]{0,15}\b(wajib)/i.test(t);
  if (/terendah[^.\n]{0,40}\b7 hari/i.test(t)) o.patokan.push('low7');
  if (/terendah[^.\n]{0,40}\b14 hari/i.test(t)) o.patokan.push('low14');
  if (/terendah[^.\n]{0,40}\b30 hari/i.test(t)) o.patokan.push('low30');
  if (/rata[\s-]*rata[^.\n]{0,50}\b30 hari/i.test(t)) o.patokan.push('avg30');
  // dua urutan: "5% di bawah rata-rata" dan "lebih rendah minimum 50% dari rata-rata" (S&K nyata, eksplorasi 11-12-2026)
  const s = t.match(/(?:lebih rendah|di ?bawah)\s*(?:min(?:imum|imal)?\.?\s*)?(\d+(?:[.,]\d+)?)\s*%|(\d+(?:[.,]\d+)?)\s*%\s*(?:lebih rendah|di ?bawah)/i);
  if (s) o.selisih_pct = Number((s[1] || s[2]).replace(',', '.'));
  // kalimat patokan memuat angka % tetapi pola tak terbaca -> ragu (guard: TANYA, jangan anggap 0%)
  else if (o.patokan.length) o.selisih_ragu = t.split(/[.\n]/).some(k => /rata[\s-]*rata|terendah/i.test(k) && /\d+(?:[.,]\d+)?\s*%/.test(k));
  const st = t.match(/stok[^.\n\d]{0,25}?(?:min(?:imum|imal)?\.?|>=|≥)\s*:?\s*(\d+)/i); if (st) o.stok_min = Number(st[1]);
  if (/tidak (dapat|bisa|boleh) dibatalkan|tidak dapat membatalkan/i.test(t)) o.bisa_batal = false;
  else if (/(dapat|bisa|boleh) (membatalkan|dibatalkan)/i.test(t)) o.bisa_batal = true;
  const n = t.match(/nominasi[^.\n]{0,80}?(\d{1,2})\s*[-–]\s*(\d{1,2})\s+([a-z]{3})[a-z]*\.?\s+(\d{4})/i);
  if (n && BULAN[n[3].toLowerCase()]) o.nominasi_akhir = `${n[4]}-${String(BULAN[n[3].toLowerCase()]).padStart(2, '0')}-${n[2].padStart(2, '0')}`;
  return o;
}

function normSesi(s, kartu = {}, d = {}) {
  const x = { ...s, ...d }, teks = teksAturan(x.description);
  let alasan = x.ineligible_reason || null;
  try { const j = JSON.parse(alasan); alasan = j?.err_msg || alasan; } catch {}
  const o = {
    big_id: String(x.big_campaign_id || kartu.id || ''), kampanye: kartu.nama ?? x.campaign_name ?? null, session_id: String(x.session_id), sub_id: x.campaign_id ?? null,
    tipe: x.session_type === 1 ? 'voucher' : 'produk', label: x.mechanic_label?.name ?? null, nama: x.session_name,
    nom_buka: ep(x.nomination_start_time), nom_tutup: ep(x.nomination_end_time), rev_buka: ep(x.reverse_nomination_start_time), rev_tutup: ep(x.reverse_nomination_end_time),
    cutoff: ep(x.voucher_session_exclusive_info?.seller_confirm_cutoff_time), tayang_mulai: ep(x.session_start_time), tayang_akhir: ep(x.session_end_time),
    status: x.status ?? null, bisa_nominasi: x.actions === 2, eligible: x.is_eligible !== false, alasan,
    slot: x.nomination_seat_unlimited ? null : x.nomination_seat ?? null, statistik: x.statistics ?? {}, absorbed_by: x.absorbed_by ?? null,
    co_fund: x.co_fund_rule || x.voucher_scheme_list ? { ...cofund(x.co_fund_rule), min_budget: k.rp100k(x.min_seller_budget),
      skema: arr(x.voucher_scheme_list).map(v => ({ pct: pctSkema(v.discount_percentage), maks: k.rp100k(v.max_discount_cap), min_belanja: k.rp100k(v.min_spend_amount) })) } : null,
    opt_out: x.seller_opt_out ?? null, berbayar: Number(x.charge_type || 0) !== 0 || Number(x.paid_slot_setting || 0) !== 0,
    aturan: aturanMesin(x.rule_set_kv_display_info), teks, detail: !!d.session_id, deskripsi: String(x.description || '').slice(0, 1500), konflik: [],
  };
  if (teks.nominasi_akhir && o.bisa_nominasi && o.nom_tutup && teks.nominasi_akhir < wibTgl(o.nom_tutup))
    o.konflik.push(`teks S&K: nominasi s.d. ${teks.nominasi_akhir}, API: ${wibTgl(o.nom_tutup)} (ikuti API)`);
  if (teks.stok_min != null && o.aturan.stok_min != null && teks.stok_min !== o.aturan.stok_min) o.konflik.push(`stok min teks ${teks.stok_min} vs mesin ${o.aturan.stok_min} (pakai yang lebih besar)`);
  return o;
}

// Sesi dari get_session_list: general.{product,voucher}_session + list[].{product,voucher}_session, dedupe per session_id.
function sesiDariList(d) {
  const m = new Map();
  for (const g of [d?.general, ...arr(d?.list)]) for (const s of [...arr(g?.product_session), ...arr(g?.voucher_session)]) if (s?.session_id && !m.has(String(s.session_id))) m.set(String(s.session_id), s);
  return [...m.values()];
}

// Mentah kolektor -> data snapshot. raw = { count, lists: {1..4: [kartu]}, sesi: {big_id: data get_session_list}, detail: {session_id: data} }
function ringkasKampanye(raw) {
  const kartu = new Map();
  for (const vf of [1, 2, 3, 4]) for (const x of arr(raw.lists?.[vf])) if (!kartu.has(`${x.id}|${x.campaign_scene_str}`)) kartu.set(`${x.id}|${x.campaign_scene_str}`, normKartu(x));
  const nyata = vf => arr(raw.lists?.[vf]).filter(x => !x.is_easy_nomination_campaign).length; // kartu Nominasi Pintar ikut dihitung di tiap tab
  const K = [...kartu.values()], sesi = [];
  for (const [big, d] of Object.entries(raw.sesi || {})) {
    const kp = K.find(x => x.id === big) || {};
    for (const s of sesiDariList(d)) sesi.push(normSesi(s, kp, raw.detail?.[String(s.session_id)] || {}));
  }
  const cn = raw.count || {};
  return { count: { tersedia: cn.available_campaign_count ?? null, nominasi: cn.nominated_campaign_count ?? null, menunggu: cn.pending_campaign_count ?? null, diundang: cn.invited_campaign_count ?? null,
    menunggu_nyata: raw.lists?.[3] ? nyata(3) : null, diundang_nyata: raw.lists?.[4] ? nyata(4) : null }, kampanye: K, sesi };
}

// ---------- L3: tenggat ----------
const isCofund = s => s.absorbed_by === 2 || /co-?fund/i.test(`${s.label} ${s.nama}`);
const BERISIKO_PRODUK = /pasti diskon|ingatkan diskon/i;
// mechanic_label tidak akurat (semua sesi produk 1.1 berlabel "Ingatkan Diskon", kampanye.md eksplorasi 10-12-2026):
// klasifikasi dari session_name; label hanya dipakai untuk "Pasti Diskon".
const berisiko = s => (s.tipe === 'produk' ? BERISIKO_PRODUK.test(s.nama || '') || /pasti diskon/i.test(s.label || '') : !isCofund(s));
const batasAman = s => (s.nom_tutup && isCofund(s) ? s.nom_tutup - HARI : s.nom_tutup); // Co-Fund diproses H-1 // voucher EDR/Puncak/Gajian: TOLAK default (§1.1)

function tenggat(data, { sekarang = Date.now() / 1000, horizon = 14, sebelumnya = null } = {}) {
  const lama = new Set(arr(sebelumnya?.sesi).map(s => s.session_id)), lamaK = new Set(arr(sebelumnya?.kampanye).map(x => x.id));
  const rows = [], tidakLayak = [];
  for (const s of arr(data?.sesi)) {
    if (!s.bisa_nominasi || !s.nom_tutup || s.nom_tutup < sekarang) continue; // actions 1 = sudah tutup walau jam lokal bilang buka
    const rek = (s.statistik?.pending_seller_count || 0) > 0 || (s.statistik?.recommended_count || 0) > 0;
    const kand = [['nominasi', s.nom_tutup]];
    if (rek && s.rev_tutup && s.rev_tutup >= sekarang) kand.push(['konfirmasi rekomendasi', s.rev_tutup]);
    if (s.cutoff && s.cutoff >= sekarang) kand.push(['konfirmasi voucher', s.cutoff]);
    let [jenis, batas] = kand.reduce((a, b) => (b[1] < a[1] ? b : a));
    const catatan = [];
    if (isCofund(s)) { batas -= HARI; catatan.push('Co-Fund diproses H-1: daftar paling lambat'); }
    const sisa = (batas - sekarang) / JAM;
    if (sisa > horizon * 24) continue;
    if (!s.eligible) { tidakLayak.push({ session_id: s.session_id, kampanye: s.kampanye, nama: s.nama, alasan: s.alasan || '–', batas }); continue; }
    if (s.status === 2) catatan.push('sudah tayang: ikut sisa periode');
    if (rek) catatan.push(`Shopee merekomendasikan produk: konfirmasi sebelum ${jamWib(s.rev_tutup || batas)}`);
    if (s.teks.bisa_batal === false) catatan.push('TIDAK BISA DIBATALKAN');
    if (s.konflik.length) catatan.push(...s.konflik);
    rows.push({ level: sisa < 0 ? 'LEWAT' : sisa <= 24 ? 'MERAH' : sisa <= 72 ? 'KUNING' : 'INFO', batas, sisa_jam: Math.round(sisa), jenis, session_id: s.session_id, kampanye: s.kampanye, nama: s.nama,
      tipe: s.tipe, label: s.label, biaya: isCofund(s) ? `co-fund (penjual ${s.co_fund?.seller_pct ?? '?'}%)` : s.berbayar ? 'BERBAYAR' : 'ditanggung penjual',
      stok_min: Math.max(s.aturan.stok_min || 0, s.teks.stok_min || 0) || null, baru: !!sebelumnya && !lama.has(s.session_id),
      aksi: sisa < 0 ? 'terlambat: jangan daftar' : berisiko(s) ? 'default TOLAK (hitung dulu: guard --berisiko)' : 'jalankan guard per SKU', catatan });
  }
  rows.sort((a, b) => a.batas - b.batas);
  const kampanyeBaru = sebelumnya ? arr(data?.kampanye).filter(x => !lamaK.has(x.id) && !x.nominasi_pintar).map(x => ({ id: x.id, nama: x.nama, status: x.status })) : [];
  return { sekarang, horizon, rows, tidak_layak: tidakLayak, kampanye_baru: kampanyeBaru, ringkas: { merah: rows.filter(r => r.level === 'MERAH').length, kuning: rows.filter(r => r.level === 'KUNING').length } };
}

// ---------- L4: guard per SKU × sesi ----------
// sku = { key, harga (normal), stok, target, qty, komp }; toko = { promo_xtra, anggaran }; voucher = { pct, maks, min_belanja }.
function guardSku({ sesi: s, sku, riwayat, toko = {}, harga, stokPromo, voucher, tanggal, izinBerisiko = false, sekarang = Date.now() / 1000 }) {
  const alasan = [], tanda = [];
  const o = { session_id: s.session_id, sesi: s.nama, model: sku.key, harga_normal: sku.harga, target: sku.target ?? null, alasan, tanda };
  const putus = (kep, why) => (alasan.push(why), { ...o, keputusan: kep });
  if (s.teks.bisa_batal === false) tanda.push('TIDAK BISA DIBATALKAN');
  if (s.opt_out === 0) tanda.push('keluar hanya lewat CS');
  if (s.tipe === 'produk') tanda.push('stok promo tidak boleh dikurangi setelah disetujui');
  if (s.konflik.length) tanda.push(...s.konflik);
  if (!s.bisa_nominasi) return putus('TOLAK', 'nominasi sudah tutup (actions=1)');
  if (isCofund(s) && batasAman(s) < sekarang) return putus('TOLAK', 'lewat batas aman H-1 Co-Fund (Shopee memproses H-1): jangan daftar');
  if (!s.eligible) return putus('TOLAK', `toko tidak layak: ${s.alasan || 'syarat toko'}`);
  if (s.teks.wajib_px && !toko.promo_xtra) return putus('TOLAK', 'sesi mewajibkan Promo XTRA, toko tidak ikut');
  if (s.berbayar) return putus('TOLAK', 'slot berbayar: hitung ROI dulu (Paket Kampanye)');
  const stokMin = Math.max(s.aturan.stok_min || 0, s.teks.stok_min || 0);
  if (stokMin && sku.stok != null && sku.stok < stokMin) return putus('TOLAK', `stok ${sku.stok} < stok minimum sesi ${stokMin}`);
  if (stokMin && stokPromo != null && stokPromo < stokMin) return putus('TOLAK', `stok promo ${stokPromo} < ${stokMin}`);
  if (sku.target == null) return putus('TANYA', 'target bersih SKU belum diisi di profil.json');

  // Harga promo maksimum dari patokan ledger + batas diskon mesin.
  const jenis = s.teks.patokan.length ? s.teks.patokan : s.aturan.cek_harga ? ['low30'] : [];
  const pk = jenis.length ? L.patokan(riwayat || [], tanggal) : null;
  o.patokan = pk && Object.fromEntries(jenis.map(j => [j, pk[j]]));
  if (s.tipe === 'produk') {
    // 1) batas atas harga: patokan ledger lengkap; patokan belum lengkap (ledger < jendela) -> sementara harga sekarang − 1 [cek]
    const batas = [], kurang = [];
    for (const j of jenis) {
      if (pk[j] == null || !pk.lengkap[j]) { kurang.push(j); continue; }
      batas.push(Math.floor(pk[j] * (1 - (s.teks.selisih_pct || 0) / 100)) - 1);
    }
    if (kurang.length) { batas.push(sku.harga - 1); o.harga_maks_sementara = true; }
    if (!s.teks.patokan.length && s.aturan.cek_harga) alasan.push('sesi punya cek harga server; patokan tak disebut di S&K -> pakai terendah 30 hari (konservatif) [cek]');
    if (s.aturan.diskon_min) batas.push(Math.floor(sku.harga * (1 - s.aturan.diskon_min / 100)));
    o.harga_maks = batas.length ? Math.min(...batas) : sku.harga;
    const hargaMin = s.aturan.diskon_max ? Math.ceil(sku.harga * (1 - s.aturan.diskon_max / 100)) : 0;
    const h = harga ?? o.harga_maks;
    // 2) cek margin DULU dan terpisah: bersih < target -> TOLAK walau ledger belum lengkap.
    // co-fund produk: penjual hanya menanggung porsinya (absorbed_by 2); selain itu diskon penuh ditanggung penjual.
    const porsi = s.absorbed_by === 2 && s.co_fund?.seller_pct != null ? s.co_fund.seller_pct / 100 : 1;
    if (porsi < 1) alasan.push(`co-fund: penjual menanggung ${s.co_fund.seller_pct}% diskon`);
    o.harga_dipakai = h;
    o.bersih = f.hitung({ harga: sku.harga, qty: sku.qty, diskon: (sku.harga - h) * porsi, komp: sku.komp }).bersih;
    const catLedger = kurang.length ? `ledger <30 hari: patokan ${kurang.join('/')} belum lengkap (${pk.hari_data} hari), batas atas sementara = harga sekarang − 1 [cek]` : null;
    if (o.bersih < sku.target - 0.5) return putus('TOLAK', `bersih ${o.bersih} < target ${sku.target} pada harga ${h}${harga == null ? ' (batas atas)' : ''}` + (catLedger ? `; ${catLedger}` : ''));
    // 3) syarat harga sesi
    if (h > o.harga_maks) return putus('TOLAK', `harga usulan ${h} > harga maks ${o.harga_maks} (patokan/diskon min): kemungkinan ditolak Shopee`);
    if (h < hargaMin) return putus('TOLAK', `harga ${h} < batas diskon maks sesi (${hargaMin})`);
    if (s.teks.selisih_ragu && !s.aturan.diskon_min) return putus('TANYA', 'S&K menyebut selisih % dari patokan tetapi angkanya tak terbaca: baca S&K sesi dan isi --harga manual');
    // 4) TANYA hanya bila margin lolos tetapi patokan belum bisa dipastikan
    if (kurang.length) return putus('TANYA', `patokan ${kurang.join('/')} tidak bisa dihitung: ledger baru ${pk.hari_data} hari (jalankan price-ledger.js bangun tiap hari). Bersih ${o.bersih} >= target pada ${h}; cek harga patokan di UI lalu ulang dengan --harga [cek]`);
  } else {
    const skema = voucher ? [voucher] : arr(s.co_fund?.skema);
    if (!skema.length) return putus('TANYA', 'isi --voucher-pct/--voucher-maks/--min-belanja untuk sesi voucher');
    const porsi = s.absorbed_by === 2 ? (s.co_fund?.seller_pct ?? 100) : 100;
    if (s.co_fund?.min_budget) {
      alasan.push(`anggaran voucher min Rp${s.co_fund.min_budget.toLocaleString('id-ID')}/sesi`);
      if (toko.anggaran != null && toko.anggaran < s.co_fund.min_budget) return putus('TOLAK', `anggaran ${toko.anggaran} < min ${s.co_fund.min_budget}`);
    }
    // kasus terburuk dari dua skenario: (a) keranjang SKU ini saja yang memenuhi min. belanja; (b) min. belanja dipenuhi produk lain,
    // SKU ini dibeli qty minimum dan voucher tetap berlaku (potongan pct × subtotal, batas maks pro-rata terhadap min. belanja).
    const hasil = skema.flatMap(v => {
      const qa = Math.max(sku.qty || 1, Math.ceil((v.min_belanja || 0) / sku.harga)), qb = sku.qty || 1, sub = sku.harga * qb;
      const maksB = v.maks == null ? Infinity : v.min_belanja && sub < v.min_belanja ? v.maks * sub / v.min_belanja : v.maks;
      const b = (q, maks, min) => f.tumpuk({ harga: sku.harga, qty: q, komp: sku.komp, voucherPct: v.pct, voucherMaks: maks, minBelanja: min, cofundPorsi: porsi }).bersih;
      return [{ v, q: qa, b: b(qa, v.maks ?? Infinity, v.min_belanja || 0) }, { v, q: qb, campur: true, b: b(qb, maksB, 0) }];
    });
    const w = hasil.reduce((a, b) => (b.b < a.b ? b : a));
    o.harga_dipakai = sku.harga; o.bersih = w.b;
    alasan.push(`voucher ${w.v.pct}% maks ${w.v.maks ?? '∞'} min ${w.v.min_belanja || 0}, keranjang ${w.q} pcs${w.campur ? ' (+produk lain)' : ''}, porsi penjual ${porsi}%`);
  }
  if (o.bersih < sku.target - 0.5) return putus('TOLAK', `bersih ${o.bersih} < target ${sku.target}`);
  if (berisiko(s) && !izinBerisiko) return putus('TOLAK', `label berisiko (${s.label || s.tipe}): default TOLAK walau bersih ${o.bersih} >= target; ulang dengan --berisiko bila user setuju`);
  if (s.tipe === 'voucher' && s.teks.bisa_batal === false) return putus('TANYA', `bersih ${o.bersih} >= target, tetapi voucher tidak bisa dibatalkan: butuh persetujuan eksplisit user`);
  return putus('IKUT', `bersih ${o.bersih} >= target ${sku.target}` + (harga == null && s.tipe === 'produk' ? ` pada harga maks ${o.harga_maks}` : ''));
}

// Ringkasan per item: nama + jumlah IKUT/TANYA/TOLAK lintas sesi (urut: paling banyak TOLAK dulu).
function ringkasGuard(rows, peta = {}) {
  const m = new Map();
  for (const r of rows) {
    const key = r.model ?? '?', x = m.get(key) || m.set(key, { model: key, nama: peta[key]?.nama ?? null, IKUT: 0, TANYA: 0, TOLAK: 0, TAHAN: 0 }).get(key);
    x[r.keputusan] = (x[r.keputusan] || 0) + 1;
  }
  return [...m.values()].sort((a, b) => b.TOLAK - a.TOLAK || b.TANYA - a.TANYA || String(a.model).localeCompare(String(b.model)));
}
// Exit guard: 2 bila ada TOLAK/TAHAN/TANYA (agen wajib membaca alasan sebelum lanjut), selain itu 0.
const exitGuard = rows => (rows.some(r => ['TOLAK', 'TAHAN', 'TANYA'].includes(r.keputusan)) ? 2 : 0);
// --sekarang: ISO lengkap, 'YYYY-MM-DD', atau 'YYYY-MM-DD[T ]HH:mm' tanpa zona (= WIB). Kembalikan epoch detik.
function parseSekarang(v) {
  if (v == null || v === true) return Date.now() / 1000;
  let t = String(v).trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) t += 'T00:00';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(t)) t += '+07:00';
  const ms = Date.parse(t);
  if (!Number.isFinite(ms)) throw new Error(`--sekarang tidak valid: "${v}" (pakai YYYY-MM-DD, YYYY-MM-DDTHH:mm WIB, atau ISO)`);
  return ms / 1000;
}

// ---------- C11: pola jadwal ----------
const HARI_NAMA = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const kunciPola = n => String(n || '').toLowerCase().replace(/\b(jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)[a-z]*\b/g, ' ').replace(/part\s*\d+/g, ' ').replace(/[\d|:–\-.,/()]+/g, ' ').replace(/\s+/g, ' ').trim();
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };

function pola(ended) {
  const grup = new Map();
  for (const s of ended) { const key = `${s.big_id}|${kunciPola(s.nama)}`; (grup.get(key) || grup.set(key, []).get(key)).push(s); }
  return [...grup.values()].map(xs => {
    const d = xs.filter(x => x.tayang_mulai).sort((a, b) => a.tayang_mulai - b.tayang_mulai);
    const tgl = d.map(x => new Date((x.tayang_mulai + 7 * JAM) * 1000));
    const lead = median(d.filter(x => x.nom_tutup).map(x => (x.tayang_mulai - x.nom_tutup) / JAM));
    const hariM = tgl.map(t => t.getUTCDay()), nH = h => hariM.filter(x => x === h).length, dom = hariM.reduce((a, h) => (nH(h) > nH(a) ? h : a), hariM[0]);
    const o = { kunci: kunciPola(xs[0].nama), big_id: xs[0].big_id, contoh: xs[0].nama, n: xs.length, lead_jam: lead == null ? null : Math.round(lead * 10) / 10, buka_hari: median(d.filter(x => x.nom_buka && x.nom_tutup).map(x => Math.round((x.nom_tutup - x.nom_buka) / HARI))), pola: 'tidak teratur', prediksi: [] };
    if (!tgl.length) return o;
    const akhir = tgl.at(-1), lead_s = (lead ?? 0) * JAM, iso = t => t.toISOString().slice(0, 10);
    const tambah = t => ({ tayang: iso(t), nominasi_tutup_perkiraan: lead != null ? jamWib(t.getTime() / 1000 - 7 * JAM - lead_s) : null });
    if (d.length >= 3 && nH(dom) / hariM.length >= 0.8) {
      o.pola = `mingguan tiap ${HARI_NAMA[dom]}`;
      for (let t = new Date(akhir), i = 0; i < 4;) { t = new Date(t.getTime() + HARI * 1000); if (t.getUTCDay() === dom) { o.prediksi.push(tambah(t)); i++; } }
    } else {
      const bulan = new Map();
      tgl.forEach(t => { const dd = t.getUTCDate(); (bulan.get(dd) || bulan.set(dd, new Set()).get(dd)).add(t.getUTCMonth()); });
      const hariTetap = [...bulan].filter(([, m]) => m.size >= 2).map(([dd]) => dd).sort((a, b) => a - b);
      if (hariTetap.length) {
        o.pola = `bulanan tgl ${hariTetap.join(', ')}`;
        const y = akhir.getUTCFullYear(), m = akhir.getUTCMonth() + 1;
        o.prediksi = hariTetap.map(dd => tambah(new Date(Date.UTC(y, m, dd, akhir.getUTCHours(), akhir.getUTCMinutes()))));
      }
    }
    return o;
  }).sort((a, b) => b.n - a.n);
}

// ---------- C12: Garansi Harga Terbaik ----------
const BID = { 0: 'belum ikut', 20: 'ditarik', 30: 'menang' };
function ghtModel(lists) {
  const out = [];
  for (const [sumber, d] of Object.entries(lists)) for (const it of arr(d?.list)) for (const m of arr(it.model_list)) {
    const p = m.product_info || {}, b = m.bidding_info || {}, cs = m.cspu_info || {}, rw = m.item_reward_info || it.item_reward_info || {};
    out.push({ sumber, key: L.kunci(p.item_id ?? it.item_id, p.model_id), nama: p.item_name ?? it.item_name, bid_status: b.bid_status ?? null, status: BID[b.bid_status] ?? String(b.bid_status),
      harga_kini: k.rp100k(p.current_price), harga_asli: k.rp100k(p.original_price), must_win: k.rp100k(b.must_win_floor_price), harga_saran: k.rp100k(cs.suggested_price),
      harga_akhir_pembeli: k.rp100k(cs.suggest_final_price), stok: p.normal_stock ?? null, stok_saran: cs.suggested_stock ?? null, impresi: k.angka(rw.impressions), rebate_pct: b.platform_rebate_ratio || 0 });
  }
  return out;
}
function ght(models, petaSku, sebelumnya = []) {
  const lama = new Map(sebelumnya.map(x => [x.key, x]));
  return models.map(m => {
    const sku = petaSku[m.key], tanda = [];
    const bersih = h => (sku?.komp && h ? f.hitung({ harga: sku.harga ?? h, qty: sku.qty, diskon: Math.max(0, (sku.harga ?? h) - h), komp: sku.komp }).bersih : null);
    const o = { ...m, bersih_kini: bersih(m.harga_kini), bersih_must_win: bersih(m.must_win), target: sku?.target ?? null, tanda };
    if (o.target != null && m.bid_status === 30 && o.bersih_kini != null && o.bersih_kini < o.target) tanda.push('MENANG TAPI RUGI: bersih < target');
    if (o.target != null && m.bid_status !== 30 && o.bersih_must_win != null && o.bersih_must_win < o.target) tanda.push('jangan kejar must-win (bersih < target)');
    const l = lama.get(m.key);
    if (l?.must_win && m.must_win && m.must_win < l.must_win * 0.9) tanda.push(`must-win turun ${Math.round((1 - m.must_win / l.must_win) * 100)}% sejak snapshot lalu`);
    if (m.stok_saran != null && m.stok != null && m.stok <= m.stok_saran) tanda.push(`stok ${m.stok} <= saran ${m.stok_saran}`);
    if (!sku?.target) tanda.push('target belum diisi');
    o.status_guard = tanda.some(t => /RUGI|turun/.test(t)) ? 'PERINGATAN' : tanda.some(t => /jangan|stok/.test(t)) ? 'TOLAK' : 'OK';
    return o;
  });
}

// ---------- C13: Nominasi Pintar (dari rekaman XHR halaman) ----------
function nominasiBaris(responses) {
  const rows = [], meta = { toggle: null, total: null, kontrak: null, sign_contract_type: null, log: 0 };
  const jalan = (o, ctx) => {
    if (Array.isArray(o)) return o.forEach(x => jalan(x, ctx));
    if (!o || typeof o !== 'object') return;
    const c2 = { item_id: o.item_id ?? ctx.item_id, model_id: o.model_id ?? ctx.model_id, harga: o.current_price ?? o.price ?? o.model_price ?? o.original_price ?? ctx.harga, nama: o.item_name ?? o.product_name ?? ctx.nama };
    if ('p0_hard_check_price' in o || 'p0_floor_price' in o) {
      const n = v => k.rp100k(v) || null;
      rows.push({ key: L.kunci(c2.item_id, c2.model_id), item_id: c2.item_id ?? null, model_id: c2.model_id ?? null, nama: c2.nama ?? null, harga_kini: n(c2.harga), floor: n(o.p0_floor_price), hard_check: n(o.p0_hard_check_price),
        p0_floor_price: n(o.p0_floor_price), p0_hard_check_price: n(o.p0_hard_check_price), harga_promo_terbaik: n(o.best_promo_price ?? o.promo_price ?? o.p0_price), aktif: o.status ?? o.toggle ?? o.is_enabled ?? null });
      return;
    }
    Object.values(o).forEach(v => jalan(v, c2));
  };
  for (const r of responses) {
    const d = r.json?.data;
    if (/get_auto_nomination_toggle/.test(r.url)) meta.toggle = d?.toggle ?? null;
    if (/get_auto_nomination_list/.test(r.url)) { meta.total = d?.page_info?.total_count ?? meta.total; meta.kontrak = d?.sign_contract_type ?? meta.kontrak; meta.sign_contract_type = meta.kontrak; jalan(d, {}); }
    if (/get_seller_operation_log|get_auto_nomination_log/.test(r.url)) meta.log += arr(d?.list || d?.logs).length;
  }
  return { meta, rows };
}
function nominasiPintar({ meta, rows }, petaSku) {
  const hasil = rows.map(r => {
    const sku = petaSku[r.key], o = { ...r, target: sku?.target ?? null, tanda: [] };
    const bersih = h => (sku?.komp && h ? f.hitung({ harga: sku.harga ?? r.harga_kini ?? h, qty: sku.qty, diskon: Math.max(0, (sku.harga ?? r.harga_kini ?? h) - h), komp: sku.komp }).bersih : null);
    o.bersih_hard_check = bersih(r.hard_check); o.bersih_floor = bersih(r.floor);
    if (sku?.komp && o.target != null) o.harga_min_target = f.hargaUntuk({ target: o.target, qty: sku.qty, komp: sku.komp });
    if (o.target == null) o.status = 'TANYA';
    else if (o.bersih_hard_check != null && o.bersih_hard_check < o.target) { o.status = 'RUGI'; o.tanda.push('bersih di hard-check < target: nonaktifkan baris (user, di UI)'); }
    else if (o.bersih_floor != null && o.bersih_floor < o.target) { o.status = 'PERIKSA'; o.tanda.push(`floor rugi: isi Harga Promo Terbaik >= ${o.harga_min_target ?? 'harga minimum'} dan <= hard-check`); }
    else o.status = 'OK';
    return o;
  });
  const peringatan = [];
  if (meta.total != null && meta.total > rows.length) peringatan.push(`Halaman hanya memuat ${rows.length} dari ${meta.total} baris; sisanya cek di UI [cek].`);
  if (meta.kontrak != null && meta.kontrak !== 2) peringatan.push('Kontrak S&K Nominasi Pintar belum disetujui (sign_contract_type != 2): jangan disetujui tanpa user.');
  return { meta, rows: hasil, peringatan };
}

// ---------- C8: Flash Sale Toko ----------
function fsKriteria(crit, kategori) {
  const lv = String(kategori || '').split('>').map(s => s.trim().toLowerCase()).filter(Boolean);
  const pairs = arr(crit?.pair_ids), byId = id => arr(crit?.criteria).find(c => c.criteria_id === id);
  const hit = pairs.find(p => arr(p.category_name_list).some(n => lv.includes(String(n).toLowerCase())));
  return byId((hit || pairs.find(p => !arr(p.cat_id).length) || {}).criteria_id) || null;
}
function fsRencana({ sku, kriteria, riwayat, tanggal, saran }) {
  const o = { model: sku.key, harga_normal: sku.harga, target: sku.target ?? null, kriteria_id: kriteria?.criteria_id ?? null, alasan: [] };
  const putus = (kep, why) => (o.alasan.push(why), { ...o, keputusan: kep });
  if (!kriteria) return putus('TANYA', 'kriteria produk tidak ditemukan');
  if (sku.stok != null && sku.stok < (kriteria.min_promo_stock || 1)) return putus('TOLAK', `stok ${sku.stok} < ${kriteria.min_promo_stock}`);
  const batas = [Math.floor(sku.harga * (1 - (kriteria.min_discount || 0) / 100))];
  let kurang = null;
  if (kriteria.need_lowest_price) {
    const pk = L.patokan(riwayat || [], tanggal);
    if (pk.low7 == null || !pk.lengkap.low7) { kurang = `wajib < harga terendah 7 hari; ledger baru ${pk.hari_data} hari`; batas.push(sku.harga - 1); }
    else { batas.push(pk.low7 - 1); o.low7 = pk.low7; }
  }
  o.harga_maks = Math.min(...batas);
  o.harga_min_diskon_maks = Math.ceil(sku.harga * (1 - (kriteria.max_discount ?? 99) / 100));
  if (saran) o.saran_shopee = saran;
  if (sku.target == null) return putus('TANYA', 'target bersih belum diisi di profil.json');
  // margin dulu: rugi di batas atas -> TOLAK walau ledger belum lengkap
  o.bersih = f.hitung({ harga: sku.harga, qty: sku.qty, diskon: sku.harga - o.harga_maks, komp: sku.komp }).bersih;
  o.harga_min_target = f.hargaUntuk({ target: sku.target, qty: sku.qty, komp: sku.komp });
  if (o.bersih < sku.target - 0.5) return putus('TOLAK', `bersih ${o.bersih} di harga maks ${o.harga_maks} < target ${sku.target}` + (kurang ? '; ledger <7 hari, batas atas sementara = harga − 1 [cek]' : ''));
  if (kurang) return putus('TANYA', `${kurang} (bersih di batas atas sementara ${o.harga_maks} >= target) [cek]`);
  return putus('IKUT', `harga FS ${o.harga_min_target}..${o.harga_maks} (bersih >= target)`);
}

// ---------- Profil/katalog -> peta SKU ----------
function kompDari(r, p = {}) {
  return f.komponen({ admin: r.admin, kategori: r.kategori, goxGrup: r.gox_grup, ukuran: r.ukuran, mall: p.mall, gox: p.gox, promoXtra: p.promo_xtra, promoXtraPlus: p.promo_xtra_plus, pph22: p.pph22, umk: p.umk, iklanGox: p.iklan_gox });
}
function petaSku(profil, snapshot) {
  const stok = new Map(), harga = new Map();
  for (const p of arr(snapshot?.produk)) for (const m of arr(p.models)) { stok.set(L.kunci(p.id, m.id), m.stok); harga.set(L.kunci(p.id, m.id), m.harga); }
  const out = {};
  for (const r of arr(profil?.produk)) {
    const key = L.kunci(r.item_id, r.model_id);
    let komp = null, error = null;
    try { komp = kompDari(r, profil.program); } catch (e) { error = e.message; }
    out[key] = { key, nama: r.nama, kategori: r.kategori, harga: harga.get(key) ?? r.harga, stok: stok.get(key) ?? null, target: r.target ?? null, qty: r.qty || 1, komp, error };
  }
  return out;
}

module.exports = { normKartu, aturanMesin, teksAturan, normSesi, sesiDariList, ringkasKampanye, isCofund, berisiko, tenggat, guardSku, kunciPola, pola, ghtModel, ght,
  nominasiBaris, nominasiPintar, fsKriteria, fsRencana, kompDari, petaSku, jamWib, ringkasGuard, exitGuard, parseSekarang };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const ada = v => v !== undefined && v !== true;
const num = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
const baca = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const cetak = (o, teks) => console.log(a.json ? JSON.stringify(o, null, 2) : teks(o));
const tabel = (kol, rows) => ['| ' + kol.join(' | ') + ' |', '|' + kol.map(() => '---').join('|') + '|', ...rows.map(r => '| ' + r.map(v => (v == null ? '–' : String(v).replace(/\|/g, '/'))).join(' | ') + ' |')].join('\n');
// Baca-saja: tanpa mkdir (c.dataDir membuat folder; folder area kosong tidak boleh muncul hanya karena membaca).
const dirBaca = (...sub) => path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(a.shop), ...sub);
const seri = area => { const d = dirBaca(area); if (!fs.existsSync(d)) return []; return fs.readdirSync(d).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().map(x => path.join(d, x)); };
const terbaru = (area, wajib = true) => {
  const fl = ada(a.file) && area === 'kampanye' ? [path.resolve(a.file)] : seri(area);
  if (!fl.length && wajib) throw new Error(`Belum ada snapshot ${area} untuk toko ${a.shop}. Jalankan subperintah dengan --port dulu.`);
  return fl.length ? { S: baca(fl.at(-1)), lalu: fl.length > 1 ? baca(fl.at(-2)) : null } : { S: null, lalu: null };
};
const muatSku = () => {
  const prof = path.join(dirBaca(), 'profil.json'), snaps = seri('snapshots');
  if (!fs.existsSync(prof)) throw new Error(`profil.json belum ada: jalankan analisa-toko.js lalu isi target & qty per SKU.`);
  const P = baca(prof);
  return { P, peta: petaSku(P, snaps.length ? baca(snaps.at(-1)) : null) };
};
const hariIni = () => k.tanggalWIB();

async function kolektor() {
  const horizon = Number(a.horizon) || 14, maksDetail = Number(a.detail ?? 12);
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area: 'kampanye', maks: 38, fn: async ({ baca: get }) => {
    const raw = { lists: {}, sesi: {}, detail: {} }, err = {}, now = Date.now() / 1000;
    const post = async (p, body) => { const j = await get('/api/mkt/cmt/' + p, { method: 'POST', body }); if (j?.code !== 0) throw new Error(`${p}: code ${j?.code} ${j?.msg || ''}`); return j.data; };
    const coba = async (kunci, fn) => { try { return await fn(); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
    raw.count = await coba('count', () => post('get_landing_page_campaign_count', {}));
    for (const vf of [1, 2, 3, 4]) raw.lists[vf] = await coba('list' + vf, async () => {
      const out = [];
      for (let off = 0, total = 1; off < total && off < 60; off += 20) { const d = await post('get_landing_page_campaign_list', { campaign_scene: [], view_flag: vf, pagination: { offset: off, limit: 20, sort_type: 9 }, sc_page: 0 }); out.push(...arr(d?.list)); total = d?.pagination?.total_cnt ?? 0; }
      return out;
    }) || [];
    const big = [...new Set(Object.values(raw.lists).flat().filter(x => x.campaign_scene_str === 'CAMPAIGN_SCENE_BIG_CAMPAIGN').map(x => String(x.id)))];
    for (const id of big) { const d = await coba('sesi_' + id, () => post('commonscene/get_session_list', { campaign_id: id, view_type: 0, session_type: 0, mechanic_label_ids: [] })); if (d) raw.sesi[id] = d; }
    const kandidat = Object.entries(raw.sesi).flatMap(([id, d]) => sesiDariList(d).map(s => ({ id, s })))
      .filter(({ s }) => s.actions === 2 && s.is_eligible !== false && s.nomination_end_time >= now && s.nomination_end_time <= now + horizon * HARI)
      .sort((x, y) => x.s.nomination_end_time - y.s.nomination_end_time).slice(0, maksDetail);
    for (const { id, s } of kandidat) raw.detail[s.session_id] = await coba('detail_' + s.session_id, () => (s.session_type === 1
      ? post('commonscene/get_session_detail', { campaign_id: id, session_id: String(s.session_id) })
      : post('session/get_session_detail_for_sc', { session_id: String(s.session_id), campaign_scene: 'CAMPAIGN_SCENE_PRODUCT_PROMOTION_CAMPAIGN' }))) || undefined;
    const np = terbaru('nominasi-pintar', false).S; // dari rekaman halaman terakhir (path toggle/nominat tidak dibaca langsung)
    return { horizon_hari: horizon, ...ringkasKampanye(raw), detail_dibaca: Object.values(raw.detail).filter(Boolean).length,
      nominasi_pintar: np ? (np.data?.ringkas ?? k.ringkasNominasiPintar(np.data, { tanggal: np.tanggal })) : null, _error: err };
  } });
  const d = r.data, T = tenggat(d, { horizon });
  console.log(`Snapshot: ${r.file} (${r.request} request). Kampanye ${d.kampanye.length}, sesi ${d.sesi.length} (detail ${d.detail_dibaca}). Undangan nyata ${d.count.diundang_nyata ?? '?'}, menunggu konfirmasi nyata ${d.count.menunggu_nyata ?? '?'}. Tenggat ≤${horizon} hari: ${T.rows.length} (MERAH ${T.ringkas.merah}, KUNING ${T.ringkas.kuning}).`);
  const e = Object.keys(d._error); if (e.length) console.log('Gagal dibaca: ' + e.map(x => `${x} (${d._error[x]})`).join('; '));
}

function teksTenggat(T) {
  const L2 = [`# Tenggat kampanye (≤${T.horizon} hari) per ${jamWib(T.sekarang)} WIB · MERAH ${T.ringkas.merah} · KUNING ${T.ringkas.kuning}`, ''];
  L2.push(tabel(['Level', 'Batas (WIB)', 'Sisa jam', 'Jenis', 'Kampanye', 'Sesi', 'Tipe', 'Biaya', 'Stok min', 'Aksi', 'Catatan'],
    T.rows.map(r => [r.level + (r.baru ? ' (BARU)' : ''), jamWib(r.batas), r.sisa_jam, r.jenis, r.kampanye, `${r.nama} [${r.session_id}]`, r.tipe, r.biaya, r.stok_min, r.aksi, r.catatan.join('; ')])));
  if (T.tidak_layak.length) L2.push('', 'Tidak layak (toko): ' + T.tidak_layak.map(x => `${x.nama} (${x.alasan})`).join('; '));
  if (T.kampanye_baru.length) L2.push('', 'Kampanye baru sejak snapshot lalu: ' + T.kampanye_baru.map(x => `${x.nama} [${x.id}]`).join('; '));
  return L2.join('\n');
}

async function unitKerja(fn) { // tab sendiri + guard toko + jeda/batas request (lib-kolektor)
  return k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area: fn.area, maks: fn.maks || 30, fn: fn.run });
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (!a.shop) throw new Error('Wajib --shop <shop_id>.');
  if (cmd === 'kolektor') return kolektor();

  if (cmd === 'tenggat') {
    const { S, lalu } = terbaru('kampanye');
    const now = parseSekarang(a.sekarang);
    const T = tenggat(S.data, { sekarang: now, horizon: Number(a.horizon) || 14, sebelumnya: lalu?.data });
    T.snapshot = S.tanggal;
    if ((now - Date.parse(S.diambil) / 1000) > 2 * HARI) console.error(`Peringatan: snapshot ${S.tanggal} sudah >2 hari sebelum ${jamWib(now)} WIB; jalankan kolektor lagi.`);
    cetak(T, teksTenggat); process.exitCode = T.ringkas.merah ? 2 : 0; return;
  }

  if (cmd === 'guard') {
    const now = parseSekarang(a.sekarang), { S } = terbaru('kampanye'), { P, peta } = muatSku(), led = L.muat(a.shop) || {}, tgl = wibTgl(now);
    const usulan = ada(a.usulan) ? baca(path.resolve(a.usulan))
      : (ada(a.sesi) ? [a.sesi] : tenggat(S.data, { sekarang: now, horizon: Number(a.horizon) || 14 }).rows.filter(r => r.tipe === 'produk').map(r => r.session_id))
        .flatMap(sid => (ada(a.model) ? [a.model] : Object.keys(peta)).map(m => ({ session_id: String(sid), model: m, harga: num(a.harga), stok_promo: num(a['stok-promo']) })));
    const voucher = ada(a['voucher-pct']) ? { pct: Number(a['voucher-pct']), maks: num(a['voucher-maks']), min_belanja: num(a['min-belanja']) || 0 } : undefined;
    const toko = { promo_xtra: !!(P.program?.promo_xtra || P.program?.promo_xtra_plus), anggaran: num(a.anggaran) ?? null };
    const rows = usulan.map(u => {
      const s = S.data.sesi.find(x => x.session_id === String(u.session_id)), key = u.model || L.kunci(u.item_id, u.model_id), sku = peta[key];
      if (!s) return { session_id: u.session_id, model: key, keputusan: 'TANYA', alasan: ['sesi tidak ada di snapshot terbaru'] };
      if (!sku || sku.error) return { session_id: u.session_id, sesi: s.nama, model: key, keputusan: 'TANYA', alasan: [sku?.error || 'SKU tidak ada di profil.json'] };
      const o = guardSku({ sesi: s, sku, riwayat: led[key], toko, harga: u.harga, stokPromo: u.stok_promo, voucher: u.voucher || voucher, tanggal: tgl, izinBerisiko: !!a.berisiko, sekarang: now });
      if (o.keputusan === 'IKUT' && o.harga_dipakai < sku.harga && led[key] && s.tayang_mulai) { // alarm patokan untuk sesi berikutnya ≤30 hari
        const lanjut = S.data.sesi.filter(x => x.tipe === 'produk' && x.tayang_mulai > s.tayang_akhir && x.tayang_mulai < s.tayang_akhir + 30 * HARI && (x.teks.patokan.length || x.aturan.cek_harga)).sort((x, y) => x.tayang_mulai - y.tayang_mulai)[0];
        if (lanjut) { const dm = L.dampak(led[key], { harga: o.harga_dipakai, mulai: wibTgl(s.tayang_mulai), akhir: wibTgl(s.tayang_akhir), pada: wibTgl(lanjut.tayang_mulai) }); if (dm.alarm) o.tanda.push(`${dm.alarm} [${lanjut.nama}]`); }
      }
      return o;
    });
    const ringkasan = ringkasGuard(rows, peta);
    cetak({ tanggal: tgl, snapshot: S.tanggal, ringkasan, rows }, o => [`# Guard kampanye per SKU × sesi (snapshot ${o.snapshot}; keputusan akhir & klik nominasi oleh user)`, '',
      '## Ringkasan per item', tabel(['Model', 'Nama', 'IKUT', 'TANYA', 'TOLAK'], o.ringkasan.map(x => [x.model, x.nama, x.IKUT, x.TANYA, x.TOLAK])), '',
      '## Detail', tabel(['Keputusan', 'Sesi', 'Model', 'Harga normal', 'Harga maks', 'Harga dipakai', 'Bersih/pcs', 'Target', 'Alasan', 'Tanda'],
        o.rows.map(r => [r.keputusan, `${r.sesi ?? ''} [${r.session_id}]`, r.model, r.harga_normal, (r.harga_maks ?? '-') + (r.harga_maks_sementara ? ' (sementara)' : ''), r.harga_dipakai ?? '-', r.bersih ?? '-', r.target, arr(r.alasan).join('; '), arr(r.tanda).join('; ')]))].join('\n'));
    process.exitCode = exitGuard(rows); return;
  }

  if (cmd === 'pola') {
    if (ada(a.port)) {
      const { S } = terbaru('kampanye');
      const ids = S.data.kampanye.filter(x => x.scene === 'CAMPAIGN_SCENE_BIG_CAMPAIGN').map(x => x.id);
      await unitKerja({ area: 'kampanye-pola', maks: 36, run: async ({ baca: get }) => {
        const out = { sesi: [], _error: {} };
        for (const id of ids) for (let off = 0; off < 40; off += 20) {
          const j = await get('/api/mkt/cmt/commonscene/get_ended_session_list', { method: 'POST', body: { campaign_id: id, offset: off, limit: 20 } });
          if (j?.code !== 0) { out._error[id] = `code ${j?.code} ${j?.msg || ''}`; break; }
          const xs = arr(j.data?.ended_sessions); out.sesi.push(...xs.map(s => { const n = normSesi(s, S.data.kampanye.find(x => x.id === id)); delete n.deskripsi; return n; }));
          if (off + 20 >= (j.data?.page_info?.total_count ?? 0)) break;
        }
        return out;
      } });
    }
    const { S } = terbaru('kampanye-pola'), P2 = pola(S.data.sesi);
    cetak(P2, xs => [`# Pola sesi berulang (dari ${S.data.sesi.length} sesi berakhir, ${S.tanggal}) — prediksi, bukan jadwal resmi`, '',
      tabel(['Pola sesi', 'n', 'Jadwal', 'Tutup nominasi sebelum tayang', 'Lama buka', 'Prediksi berikut (tayang / perkiraan tutup)'],
        xs.map(x => [x.contoh, x.n, x.pola, x.lead_jam != null ? `${Math.round(x.lead_jam)} jam` : null, x.buka_hari != null ? `${x.buka_hari} hari` : null, x.prediksi.map(p => `${p.tayang} / ${p.nominasi_tutup_perkiraan ?? '?'}`).join('; ')]))].join('\n'));
    return;
  }

  if (cmd === 'ght') {
    if (ada(a.port)) await unitKerja({ area: 'kampanye-ght', maks: 8, run: async ({ baca: get }) => {
      const out = { _error: {} }, body = { page_info: { page_num: 1, page_size: 100 }, filter: {}, option: { with_performance: true } };
      for (const [kunci, p, b] of [['statistik', 'get_ongoing_statistics', {}], ['rekomendasi', 'get_item_match_list', body], ['dinominasikan', 'get_item_ongoing_list', body], ['dashboard', 'get_dashboard_detail', {}]]) {
        const j = await get('/api/mkt/bidding/' + p, { method: 'POST', body: b });
        if (j?.code !== 0) out._error[kunci] = `code ${j?.code} ${j?.msg || ''}`; else out[kunci] = j.data;
      }
      return { statistik: out.statistik, dashboard: out.dashboard, model: ghtModel({ rekomendasi: out.rekomendasi, dinominasikan: out.dinominasikan }), _error: out._error };
    } });
    const { S, lalu } = terbaru('kampanye-ght'), { peta } = muatSku();
    const rows = ght(S.data.model, peta, lalu?.data?.model || []);
    cetak({ tanggal: S.tanggal, statistik: S.data.statistik, rows }, o => [`# Garansi Harga Terbaik (${o.tanggal}) · menang ${o.statistik?.winning_model_count ?? '?'} · perlu ditinjau ${o.statistik?.to_be_improved_model_count ?? '?'}`, '',
      tabel(['Status', 'Model', 'Sumber', 'Bid', 'Harga kini', 'Must-win', 'Bersih kini', 'Bersih must-win', 'Target', 'Stok/saran', 'Impresi', 'Tanda'],
        o.rows.map(r => [r.status_guard, r.key, r.sumber, r.status, r.harga_kini, r.must_win, r.bersih_kini, r.bersih_must_win, r.target, `${r.stok ?? '–'}/${r.stok_saran ?? '–'}`, r.impresi, r.tanda.join('; ')])),
      '', 'Angka must-win berubah harian; perubahan harga dilakukan user di UI.'].join('\n'));
    process.exitCode = rows.some(r => ['PERINGATAN', 'TOLAK'].includes(r.status_guard)) ? 2 : 0; return;
  }

  if (cmd === 'nominasi-pintar') {
    let B, file;
    if (ada(a.port)) {
      const tab = await c.tabBaru(Number(a.port));
      try { await c.guard(tab, a.shop); } finally { await tab.close(); }
      await c.sleep(3000);
      const pg = await c.openPage(Number(a.port), c.SC + '/portal/marketing/cmt/easy-nomination', { wait: 10000, capture: /\/api\/mkt\/cmt\/commonscene\/(get_auto_nomination_(list|toggle|log)|get_seller_operation_log)/, maxChars: 500 });
      if (/signin|login/.test(pg.url)) throw Object.assign(new Error('Sesi habis: minta user login.'), { exit: 3 });
      B = nominasiBaris(pg.responses);
      file = k.simpan(a.shop, 'nominasi-pintar', { ...B, ringkas: k.ringkasNominasiPintar(B, { tanggal: hariIni() }) }, { buang: /^(operator|creator)$/i });
    } else { // offline: --file (snapshot nominasi-pintar atau rekaman [{url, json}]) atau snapshot terbaru
      const src = ada(a.file) ? path.resolve(a.file) : seri('nominasi-pintar').at(-1);
      if (!src) throw new Error('Belum ada snapshot nominasi-pintar: jalankan dengan --port, atau beri --file <snapshot/rekaman.json>.');
      const j = baca(src), d = j?.data ?? j;
      B = Array.isArray(d) ? nominasiBaris(d) : Array.isArray(d?.responses) ? nominasiBaris(d.responses) : d?.meta && Array.isArray(d.rows) ? d
        : Array.isArray(d?.baris) ? { meta: { toggle: d.toggle ?? null, total: d.total ?? null, kontrak: d.sign_contract_type ?? null, sign_contract_type: d.sign_contract_type ?? null },
          rows: d.baris.map(r => ({ ...r, floor: r.p0_floor_price, hard_check: r.p0_hard_check_price })) } : null;
      if (!B) throw new Error(`Format ${src} tidak dikenal (harap snapshot nominasi-pintar atau array rekaman {url, json}).`);
      file = src + ' (offline)';
    }
    const { peta } = muatSku(), o = nominasiPintar(B, peta);
    cetak(o, x => [`# Nominasi Pintar: toggle ${x.meta.toggle ?? '?'} · kontrak ${x.meta.sign_contract_type ?? x.meta.kontrak ?? '?'} · ${x.rows.length} baris terbaca (total ${x.meta.total ?? '?'}) · ${file}`, ...x.peringatan.map(p => '- ' + p), '',
      tabel(['Status', 'Model', 'Harga kini', 'Floor', 'Hard-check', 'Bersih @hard', 'Bersih @floor', 'Harga min target', 'Target', 'Tanda'],
        x.rows.map(r => [r.status, r.key, r.harga_kini, r.floor, r.hard_check, r.bersih_hard_check, r.bersih_floor, r.harga_min_target, r.target, r.tanda.join('; ')])),
      '', 'Urutan aman: atur Nominasi Pintar (Harga Promo Terbaik / nonaktifkan baris) DULU, baru ubah harga jual (turun harga bisa menurunkan floor & memicu nominasi otomatis). Mengubah/menonaktifkan baris & mencentang S&K = aksi user di UI.'].join('\n'));
    process.exitCode = o.rows.some(r => r.status === 'RUGI') ? 2 : 0; return;
  }

  if (cmd === 'fs-slots') {
    if (ada(a.port)) {
      const hari = Math.min(7, Number(a.hari) || 3), { peta } = muatSku();
      await unitKerja({ area: 'fs-slots', maks: 6, run: async ({ baca: get }) => {
        const now = Math.floor(Date.now() / 1000), out = { _error: {} }, g = async (kunci, p, opt) => { const j = await get('/api/marketing/v4/shop_flash_sale/' + p, opt); if (j?.code !== 0) out._error[kunci] = `code ${j?.code} ${j?.message || ''}`; else out[kunci] = j.data; };
        await g('slot', `get_time_slot_id/?start_time=${now}&end_time=${now + hari * HARI}`);
        await g('toko', 'check_shops/');
        await g('kriteria', 'get_item_criteria/');
        const ent = Object.keys(peta).slice(0, 20).map(x => { const [item_id, model_id] = x.split(':').map(Number); return { item_id, model_id }; });
        const s0 = arr(out.slot)[0];
        if (s0 && ent.length && a.saran) await g('saran', 'get_isfs_price_suggestion/', { method: 'POST', body: { start_time: s0.start_time, end_time: s0.end_time, entities: ent } });
        return out;
      } });
    }
    const { S } = terbaru('fs-slots'), { peta } = muatSku(), led = L.muat(a.shop) || {}, tgl = hariIni(), D = S.data;
    const rows = Object.values(peta).filter(s => !s.error).map(s => fsRencana({ sku: s, kriteria: fsKriteria(D.kriteria, s.kategori), riwayat: led[s.key], tanggal: tgl }));
    const K = terbaru('kampanye', false).S, slot0 = arr(D.slot)[0];
    for (const r of rows.filter(x => x.keputusan === 'IKUT' && led[x.model] && slot0 && K)) {
      const lanjut = K.data.sesi.filter(x => x.tipe === 'produk' && x.tayang_mulai > slot0.end_time && x.tayang_mulai < slot0.end_time + 30 * HARI && (x.teks.patokan.length || x.aturan.cek_harga)).sort((x, y) => x.tayang_mulai - y.tayang_mulai)[0];
      if (lanjut) { const dm = L.dampak(led[r.model], { harga: r.harga_maks, mulai: wibTgl(slot0.start_time), akhir: wibTgl(slot0.start_time), pada: wibTgl(lanjut.tayang_mulai) }); if (dm.alarm) r.alasan.push(`${dm.alarm} [${lanjut.nama}]`); }
    }
    const gagal = arr(D.toko?.failed_shops).length;
    cetak({ tanggal: S.tanggal, toko_lolos: !gagal, syarat_toko: D.toko?.shop_criteria?.[0]?.criteria ?? null, slot: arr(D.slot).map(x => ({ id: x.timeslot_id, mulai: jamWib(x.start_time), akhir: jamWib(x.end_time) })), rows }, o => [
      `# Flash Sale Toko (${o.tanggal}) · syarat toko ${o.toko_lolos ? 'LOLOS' : 'GAGAL'} · maks ${o.syarat_toko?.max_item ?? '?'} produk/sesi`, '',
      'Sesi: ' + o.slot.map(x => `${x.mulai}–${x.akhir.slice(-5)}`).join(', '), '',
      tabel(['Keputusan', 'Model', 'Kriteria', 'Harga normal', 'Low7', 'Harga maks', 'Harga min target', 'Bersih @maks', 'Target', 'Alasan'],
        o.rows.map(r => [r.keputusan, r.model, r.kriteria_id, r.harga_normal, r.low7 ?? '-', r.harga_maks ?? '-', r.harga_min_target ?? '-', r.bersih ?? '-', r.target, r.alasan.join('; ')])),
      '', 'Harga FS ikut menjadi patokan terendah 7/14/30 hari untuk kampanye berikutnya. Membuat FS = aksi user di UI.'].join('\n'));
    return;
  }
  throw new Error('Subperintah tidak dikenal: ' + cmd + '\n' + BANTUAN);
});
