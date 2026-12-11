#!/usr/bin/env node
// Kesehatan akun, Star/Star+, poin penalti, chat & penilaian: kolektor baca-saja + penilai MERAH/KUNING/HIJAU. Bantuan: --help
// Logika = fungsi murni yang diekspor (diuji di tests/kesehatan.test.js). Aturan & sumber: references/kesehatan-akun.md §5–8.
// Satuan (eksplorasi 10-12-2026): accounthealth nilai string apa adanya, tanggal YYYYMMDD; sellergrowth Star
// metric_numerical_value / metric_factor (data_type 3 = pecahan -> ×100 %); mydata -1000000 = tidak ada data; waktu epoch detik.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');

const BANTUAN = `Kesehatan akun, Star, chat, penilaian (baca-saja).

  node kesehatan.js snapshot --port <p> --shop <shop_id>    kolektor -> shopee-data/<shop>/kesehatan/<tgl>.json + ringkasan
  node kesehatan.js star     --shop <shop_id> [--file <snapshot>] [--profil <profil.json>]   star-guard dari snapshot terbaru (tanpa browser)
        Status efektif dari API (progres Star+ ps_plus_current_week_cnt/ps_plus_duration); profil hanya dipakai bila API tanpa progres.
        Tren vs snapshot >= 7 hari lalu (penilaian turun >= 0,1 / chat turun >= 5 pp = KUNING + proyeksi [perkiraan]).
  node kesehatan.js chat     --port <p> --shop <shop_id> [--antrean]  kolektor chat (tanpa isi chat) -> .../chat/<tgl>.json
        --antrean: buka halaman Manajemen Chat (tab baru, tanpa klik) untuk menangkap hitungan due soon / over due
  node kesehatan.js rating   --port <p> --shop <shop_id>    kolektor penilaian (hanya product_id/bintang/tanggal) -> .../rating/<tgl>.json
  node kesehatan.js pulih --dibalas <n> --total <n> [--target 70,60,55] [--shop <id>]   chat berturut yang harus dibalas (offline)
        --shop: target Chat Dibalas Star (B) dan Star+ (C) dari snapshot kesehatan terbaru ikut dihitung.
  <star|chat|rating> --file <snapshot.json> = nilai ulang tanpa browser. rating: --kesehatan <snapshot> untuk target B (default: snapshot kesehatan
        terbaru --shop; tanpa keduanya = 4,3 [cek]).  --sekarang <YYYY-MM-DD[THH:mm] WIB> = acuan waktu.  Semua: --json.
  Exit: 0 HIJAU · 2 ada MERAH · 1 error · 3-6 lihat cdp.js`;

const JAM = 3600e3, HARI = 24 * JAM, WIB = 7 * JAM;
const arr = x => (Array.isArray(x) ? x : []);
const r2 = x => (x == null ? null : Math.round(x * 100) / 100);
const URUT = ['HIJAU', 'KUNING', 'MERAH'];
const terburuk = vs => vs.reduce((m, v) => (URUT.indexOf(v) > URUT.indexOf(m) ? v : m), 'HIJAU');

// Label Indonesia untuk name_key dari /metric/configs (nama datang dari API; ini hanya terjemahan, fallback = name_key).
const LABEL = {
  LATE_SHIPMENT_RATE: 'Keterlambatan Pengiriman (LSR)', NON_FULFILLMENT_RATE: 'Pesanan Tidak Terselesaikan (NFR)',
  CANCELLATION_RATE: 'Tingkat Pembatalan', RETURN_REFUND_RATE: 'Tingkat Pengembalian', PREPARATION_TIME: 'Masa Pengemasan (hari)',
  AVG_PREPARATION_TIME_PS: 'Masa Pengemasan Star (hari)', RESPONSE_RATE: 'Persentase Chat Dibalas', CSAT_RATE: 'Kepuasan Chat',
  SHOP_RATING: 'Penilaian Toko', PRE_ORDER_LISTING_RATE: 'Produk Pre-Order', THE_AMOUNT_OF_PRE_ORDER_LISTING: 'Lama Pre-Order',
  SEVERE_LISTING_VIOLATIONS: 'Pelanggaran Produk Berat', PROHIBITED_LISTINGS: 'Produk Terlarang', COUNTERFEIT_IP_INFRINGEMENT: 'Imitasi/HAKI',
  SPAM_LISTINGS: 'Spam Produk', OTHER_LISTING_VIOLATIONS: 'Pelanggaran Produk Ringan',
};
const LABEL_STAR = { net_gmv: 'Pendapatan bersih 30 hari', crr: 'Chat Dibalas', penalty_points: 'Poin Penalti', unique_buyers: 'Pembeli berbeda 30 hari', net_orders: 'Transaksi berhasil 30 hari', shop_rating: 'Penilaian Toko' };
const SALAH_SATU = ['net_orders', 'net_gmv']; // cukup salah satu (teks UI pertahanan Star, eksplorasi 10-12-2026)
const SANKSI = { punishment_disable_marketing: 'tidak boleh ikut promosi/kampanye Shopee', punishment_disable_free_ship: 'Gratis Ongkir dinonaktifkan',
  punishment_disable_create_listing: 'tidak bisa upload produk', punishment_disable_edit_listing: 'tidak bisa ubah produk', punishment_freeze_shop: 'toko dibekukan' };
const RATING = { excellent: 'Sangat Baik', good: 'Baik', need_improvement: 'Perlu Ditingkatkan', poor: 'Buruk' }; // selain good: [cek]

// ---------- util murni ----------
// Respons -> data. accounthealth {status:200,data}, REST {code:0,data}, sellergrowth tanpa bungkus.
function isi(j) {
  if (j == null) throw new Error('respons kosong');
  if (j.code != null && j.code !== 0 && j.code !== 200) throw new Error(`code ${j.code} ${j.msg || j.message || ''}`.trim());
  if (j.error || (typeof j.status === 'number' && j.status !== 200 && j.status !== 0 && !('data' in j))) throw new Error(`status ${j.status} ${String(j.error || '').slice(0, 120)}`.trim());
  return 'data' in j && (j.code != null || j.status != null || Object.keys(j).length <= 3) ? j.data : j;
}
// Array pertama (DFS) yang elemennya objek berkunci `kunci`.
function cariDaftar(o, kunci, d = 0) {
  if (!o || typeof o !== 'object' || d > 6) return null;
  if (Array.isArray(o)) { if (o.some(x => x && typeof x === 'object' && kunci in x)) return o; for (const x of o) { const r = cariDaftar(x, kunci, d + 1); if (r) return r; } return null; }
  for (const v of Object.values(o)) { const r = cariDaftar(v, kunci, d + 1); if (r) return r; }
  return null;
}
const num = v => (v == null || v === '' || Number(v) === k.NA || !Number.isFinite(Number(v)) ? null : Number(v));
const tglDt = s => (/^\d{8}$/.test(String(s)) ? `${String(s).slice(0, 4)}-${String(s).slice(4, 6)}-${String(s).slice(6, 8)}` : null);
const msDt = (s, jam = 0) => Date.parse(`${tglDt(s)}T${String(jam).padStart(2, '0')}:00:00+07:00`);
function lolos(nilai, op, target) {
  if (nilai == null || target == null) return null;
  return { lt: nilai < target, lte: nilai <= target, gt: nilai > target, gte: nilai >= target, eq: nilai === target }[op] ?? null;
}
// Jarak aman ke target dalam satuan metrik (positif = aman).
const marginDari = (nilai, op, target) => (nilai == null || target == null ? null : r2(/^g/.test(op) ? nilai - target : target - nilai));

// "≥ 55.00%" | "≤ 2" | "≥ Rp 19000000" -> { op, nilai }
function parseTarget(t) {
  const s = String(t ?? '').replace(/\s+/g, '');
  const op = /^(≥|>=|＞=)/.test(s) ? 'gte' : /^(≤|<=|≦|＜=)/.test(s) ? 'lte' : /^(<|＜|&lt;)/.test(s) ? 'lt' : /^(>|＞|&gt;)/.test(s) ? 'gt' : 'gte';
  const m = s.replace(/Rp/i, '').replace(/&[lg]t;/g, '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return { op, nilai: m ? Number(m[0]) : null };
}
// Nilai metrik Star (landing_page / ps_plus) dalam satuan tampilan: % untuk data_type 3, Rp/angka lain apa adanya.
function nilaiStar(m) {
  const v = k.metrik(m);
  if (v != null) return r2(Number(m.metric_data_type) === 3 ? v * 100 : v);
  const t = String(m?.metric_value ?? '').replace(/Rp|%|\s/gi, '').replace(/,/g, '');
  return t && Number.isFinite(Number(t)) ? Number(t) : null;
}

// Musim penalti berjalan dari penalty/seasons (Sen–Min, 13 minggu). Musim berikut belum terbit -> perkiraan [cek].
function musim(seasons, sekarang = Date.now()) {
  const L = arr(seasons).map(s => ({ ...s, mulai: msDt(s.start_dt), akhir: msDt(s.end_dt) + HARI })).filter(s => s.mulai && s.akhir).sort((x, y) => y.mulai - x.mulai);
  const kini = L.find(s => s.mulai <= sekarang && sekarang < s.akhir);
  const s = kini || (L[0] && sekarang >= L[0].akhir ? { year: null, quarter: null, mulai: L[0].akhir, akhir: L[0].akhir + 91 * HARI, perkiraan: true } : null);
  if (!s) return null;
  const tgl = ms => new Date(ms + WIB).toISOString().slice(0, 10);
  return { tahun: s.year, kuartal: s.quarter, mulai: tgl(s.mulai), akhir: tgl(s.akhir - HARI), reset: tgl(s.akhir), sisa_hari: Math.ceil((s.akhir - sekarang) / HARI), perkiraan: !!s.perkiraan };
}

// Tier poin -> sanksi berlaku + jarak ke tier berikut (penalty/tiers × kamus penalty/punishments).
function tierPoin(poin, tiers, kamus = []) {
  const nama = id => { const n = arr(kamus).find(x => Number(x.punishment_id) === Number(id))?.name_key; return n ? SANKSI[n] || n : `sanksi ${id}`; };
  const T = arr(tiers).map(t => ({ tier: t.tier, ambang: Number(t.point_threshold), sanksi: arr(t.punishment_list).map(p => p.punishment_id) })).sort((x, y) => x.ambang - y.ambang);
  const p = Number(poin) || 0, kini = [...T].reverse().find(t => p >= t.ambang) || { tier: 0, ambang: 0, sanksi: [] }, berikut = T.find(t => t.ambang > p);
  return { poin: p, tier: kini.tier, sanksi: kini.sanksi.map(nama),
    berikut: berikut ? { ambang: berikut.ambang, jarak: berikut.ambang - p, sanksi_baru: berikut.sanksi.filter(x => !kini.sanksi.includes(x)).map(nama) } : null };
}

// Batas banding Star: Jumat 14.00 WIB berikutnya (appeal/tip, eksplorasi 10-12-2026); ajukan ulang Senin 09.00, keputusan Senin 14.00.
// lewat_minggu_ini: sekarang di antara Jumat 14.00 dan keputusan Senin 14.00 -> banding untuk evaluasi Senin ini sudah tutup.
function jadwalBanding(sekarang = Date.now(), tip = null) {
  if (tip?.appeal_cutoff_time) return { batas: k.wib(tip.appeal_cutoff_time), ajukan_ulang: k.wib(tip.appeal_resubmit_time), keputusan: k.wib(tip.next_take_board_time), sumber: 'api',
    lewat_minggu_ini: Number(tip.appeal_cutoff_time) <= sekarang };
  const w = new Date(sekarang + WIB), hari = w.getUTCDay();
  let batas = Date.UTC(w.getUTCFullYear(), w.getUTCMonth(), w.getUTCDate() + ((5 - hari + 7) % 7), 14) - WIB;
  const jumatLalu = batas <= sekarang ? batas : batas - 7 * HARI;
  if (batas <= sekarang) batas += 7 * HARI;
  return { batas: k.wib(batas), ajukan_ulang: k.wib(batas + 3 * HARI - 5 * JAM), keputusan: k.wib(batas + 3 * HARI), sumber: 'aturan', sisa_jam: Math.floor((batas - sekarang) / JAM),
    lewat_minggu_ini: sekarang < jumatLalu + 3 * HARI };
}

// Chat berturut yang harus dibalas: x = ceil((t·total − dibalas)/(1 − t)) (edu 11741).
function pulihChat(dibalas, total, targetPct) {
  const t = targetPct / 100;
  if (!(total >= 0) || !(t > 0 && t < 1)) throw new Error('total >= 0 dan target 0–100 (eksklusif)');
  return Math.max(0, Math.ceil((t * total - dibalas) / (1 - t) - 1e-9));
}

// ---------- metrik Kesehatan Toko ----------
// configs × metric_list -> baris bernama (nama dari kamus API).
function metrikToko(configs, list) {
  const C = new Map(arr(cariDaftar(configs, 'metric_id') || configs).map(x => [Number(x.metric_id), x.metric_config || x]));
  const out = [];
  const tambah = (m, induk = null) => {
    const cf = C.get(Number(m.metric_id)) || {}, op = cf.cmp_op || 'gte', nilai = num(m.display_value), target = num(m.target_value);
    out.push({ id: Number(m.metric_id), kunci: cf.name_key || null, nama: LABEL[cf.name_key] || cf.name_key || `metrik ${m.metric_id}`, nilai, target, op,
      satuan: cf.metric_unit || null, jendela: cf.calculation_range || null, update: cf.update_period || null, lolos: m.compare_result ?? lolos(nilai, op, target),
      tag: arr(m.metric_tag), induk });
    arr(m.children).forEach(ch => tambah(ch, Number(m.metric_id)));
  };
  arr(list?.metric_list || list).forEach(m => tambah(m));
  return out;
}

// Ringkasan snapshot kesehatan (C14): alarm per metrik, LSR/NFR mingguan + prediksi, poin, sanksi, musim, banding.
function ringkasKesehatan(D = {}, { sekarang = Date.now() } = {}) {
  const al = [], tambah = (level, teks) => al.push({ level, teks });
  const M = metrikToko(D.configs, D.metric_list);
  for (const m of M.filter(x => x.lolos === false)) {
    // Target metric_list = set A (alarm dini). Hanya tag 'point' MERAH; 'ps' gagal A = KUNING (Star baru terancam bila gagal B, lihat star-guard).
    const lv = m.tag.includes('point') ? 'MERAH' : 'KUNING';
    tambah(lv, `${m.nama} ${m.nilai ?? '–'} vs target ${m.op} ${m.target}${m.tag.length ? ` (berdampak: ${m.tag.join(', ')})` : ''}.`);
  }
  const mingguan = Object.entries(D.mingguan || {}).map(([id, w]) => {
    const m = M.find(x => x.id === Number(id)) || { nama: `metrik ${id}`, op: 'lt' }, o = w?.overview || {};
    const target = num(o.target_value) ?? m.target, nilai = num(o.display_value), prediksi = num(o.predicted_value);
    const tren = arr(w?.trends?.metric_trend_list).map(t => ({ minggu: tglDt(t.item_period?.start_dt), nilai: num(t.value) }));
    if (nilai != null && lolos(nilai, m.op, target) === false) tambah('MERAH', `${m.nama} minggu ${tglDt(o.item_period?.start_dt)} = ${nilai}% (batas ${target}%): poin penalti dicatat Senin.`);
    if (prediksi != null && lolos(prediksi, m.op, target) === false) tambah('KUNING', `${m.nama} diperkirakan ${prediksi}% minggu depan (batas ${target}%).`);
    return { id: Number(id), nama: m.nama, minggu: tglDt(o.item_period?.start_dt), nilai, prediksi, target, tren };
  });
  const poin = num(D.poin?.total_point) ?? num(D.overview?.penalty_point) ?? 0;
  const tier = tierPoin(poin, D.tiers?.tier_config_list, cariDaftar(D.kamus_sanksi, 'punishment_id'));
  const kasus = arr(D.poin_kasus?.shop_point_list).map(x => ({ tanggal: tglDt(x.issue_dt), pelanggaran: namaPelanggaran(D.pelanggaran, x.violation_id), poin: num(x.point), banding: x.appeal_status || null, sisa_hari_banding: num(x.appeal_remaining_days) }));
  const aktif = arr(D.sanksi_aktif?.shop_punishment_list);
  if (aktif.length) tambah('MERAH', `Sanksi aktif: ${aktif.length} (${tier.sanksi.join(', ') || 'lihat Penalti Saya'}).`);
  aturanPoin(poin, tambah);
  arr(D.poin?.this_week_point_list).length && tambah('MERAH', `Poin baru minggu ini: ${arr(D.poin.this_week_point_list).length} kasus.`);
  kasus.filter(x => x.sisa_hari_banding > 0).forEach(x => tambah('KUNING', `Kasus ${x.tanggal} (${x.pelanggaran}) masih bisa dibanding ${x.sisa_hari_banding} hari lagi (Penalti Saya).`));
  const ms = musim(D.musim?.penalty_season_list, sekarang);
  return { rating: RATING[D.overview?.performance_rating] || D.overview?.performance_rating || null, metrik_gagal: num(D.overview?.failed_metric_count),
    banding_berjalan: num(D.overview?.appeal_count), metrik: M, mingguan, poin: tier, kasus, musim: ms, level: terburuk(al.map(x => x.level)), alasan: al, error: D._error || {} };
}
function namaPelanggaran(V, id) {
  const v = arr(V?.violation_list).find(x => Number(x.violation_id) === Number(id));
  return v ? arr(v.translation_list).find(t => t.language === 'ID')?.text || `pelanggaran ${id}` : `pelanggaran ${id}`;
}
// Aturan poin (L5): >=3 bekukan saran kampanye, >=6 Gratis Ongkir mati, >=12 larang rencana upload/edit.
function aturanPoin(poin, tambah, { ringan = true } = {}) {
  // ritme-kerja §2.1: poin 0 HIJAU, 1 KUNING, >= 2 MERAH (>= 3 = bekukan kampanye, baris sendiri di bawah). ringan=false: lewati baris poin 1/2.
  if (!ringan) { /* baris poin 1/2 dari ringkasKesehatan */ }
  else if (poin >= 2 && poin < 3) tambah('MERAH', `Poin ${poin} >= 2: mode hati-hati (ritme-kerja §2.1): 1 poin lagi = dilarang ikut promosi/kampanye; tolak rencana yang berisiko batal/telat kirim.`);
  else if (poin >= 1 && poin < 2) tambah('KUNING', `Poin ${poin}: jaga LSR/NFR minggu ini (poin >= 2 = MERAH, >= 3 = dilarang ikut kampanye).`);
  if (poin >= 12) tambah('MERAH', `Poin ${poin} >= 12: upload/ubah produk diblokir. Jangan rencanakan upload/edit produk.`);
  if (poin >= 6) tambah('MERAH', `Poin ${poin} >= 6: Gratis Ongkir dinonaktifkan (sanksi 108). Hitung ulang harga tanpa program ongkir.`);
  if (poin >= 3) tambah('MERAH', `Poin ${poin} >= 3: dilarang ikut promosi/kampanye Shopee. Bekukan semua saran kampanye.`);
}

// ---------- star-guard (L5) ----------
const BULAT = ['penalty_points', 'unique_buyers', 'net_orders']; // metrik bilangan bulat: '< 2' dengan nilai 1 = margin 0 (tambah 1 = gagal)
function barisStar(m, jenis) {
  const t = parseTarget(m.target_value), nilai = nilaiStar(m);
  let margin = marginDari(nilai, t.op, t.nilai);
  if (margin != null && /^(lt|gt)$/.test(t.op) && BULAT.includes(m.metric_key)) margin = r2(margin - 1);
  const st = Number(m.status);
  const status = jenis === 'B' ? ({ 1: 'Gagal', 2: 'Baik', 3: 'Hati-hati' }[st] || null) : ({ 4: 'Terpenuhi', 5: 'Belum Terpenuhi', 6: 'Perlu Ditingkatkan' }[st] || null);
  return { kunci: m.metric_key, nama: LABEL_STAR[m.metric_key] || m.metric_name || m.metric_key, nilai, target: t.nilai, op: t.op, target_teks: m.target_value, margin, status_api: st || null, status };
}
function levelStar(b, poinBatas) {
  const gagal = b.status_api === 1 || b.status_api === 5 || (b.margin != null && b.margin < 0) || lolos(b.nilai, b.op, b.target) === false;
  if (gagal) return 'MERAH';
  if (b.status_api === 3 || b.status_api === 6) return 'KUNING';
  if (b.kunci === 'penalty_points' && b.margin === 0) return 'KUNING'; // tambah 1 poin = gagal
  if (b.kunci === 'penalty_points' && b.nilai != null && b.nilai >= poinBatas && b.op === 'lte') return 'KUNING';
  if (b.kunci === 'crr' && b.margin != null && b.margin < 5) return 'KUNING';
  return 'HIJAU';
}
// Status efektif: kode API (ps_status_type 2 = Star) + progres Star+ (ps_plus_current_week_cnt < ps_plus_duration = Star menuju Star+).
// Profil (isian user) hanya dipakai bila API tidak memuat progres; bila bertentangan dengan API -> peringatan, API yang dipakai.
// Kode non-Star yang dianggap pasti: 0/1 [cek] (kesehatan-akun.md §1.3a). Kode lain (mis. kode Star+ yang belum terverifikasi) atau
// profil Star/Star+ yang bertentangan dengan kode bukan 2 = RAGU: pertahanan B tetap dinilai (kegagalan B tidak dibuang) + [cek].
// Profil Star+ vs progres API < durasi = RAGU juga: konsekuensi gagal C ditulis dua-duanya [cek] (penghitung bisa direset setelah naik ke Star+).
const KODE_NON_STAR = [0, 1];
const AKIBAT_C = { star: 'progres kembali ke 0, Star tetap', plus: 'Star+ dan Star dicabut (edu 7008) [cek]' };
function statusStar(S = {}, profil = null) {
  const kodeAda = S.ps_status_type != null || S.ps_type != null, kode = Number(S.ps_status_type ?? S.ps_type);
  const pf = profil?.tipe_toko ?? null, pfStar = pf === 'Star' || pf === 'Star+', cw = num(S.ps_plus_current_week_cnt), dur = num(S.ps_plus_duration) ?? 24, peringatan = [];
  const kodeStar = kodeAda && kode === 2, kodeTakDikenal = kodeAda && !kodeStar && !KODE_NON_STAR.includes(kode);
  const ragu = kodeAda && !kodeStar && (pfStar || kodeTakDikenal);
  const isStar = kodeAda ? kodeStar || ragu : pfStar;
  let status, starPlus = false, sumber = kodeAda ? 'api' : pf ? 'profil (API Star tidak terbaca) [cek]' : 'tidak diketahui', akibat = AKIBAT_C.star;
  if (!isStar) status = kodeAda ? `Non-Star (ps_status_type ${kode})` : 'Non-Star / tidak diketahui';
  else if (cw != null && cw < dur) {
    status = 'Star (menuju Star+)';
    if (pf === 'Star+') { status = 'Star (menuju Star+) / Star+ menurut profil [cek]'; akibat = `bila API benar (Star menuju Star+): ${AKIBAT_C.star}; bila profil benar (Star+, penghitung progres direset setelah naik): ${AKIBAT_C.plus}`; }
  } else if (cw != null && cw >= dur) { status = 'Star+'; starPlus = true; akibat = AKIBAT_C.plus; }
  else if (pf === 'Star+') { status = 'Star+'; starPlus = true; akibat = AKIBAT_C.plus; sumber = 'profil (API tanpa progres Star+) [cek]'; }
  else status = 'Star';
  if (ragu) { status += ` [cek: API ps_status_type ${kode}]`; sumber = `api ps_status_type ${kode} ${kodeTakDikenal ? 'tidak dikenal' : 'bukan Star'}${pfStar ? `, profil ${pf}` : ''} [cek]`; }
  if (pf === 'Star+' && isStar && cw != null && cw < dur) peringatan.push(`Profil menyebut Star+, tetapi API menunjukkan progres Star+ ${cw}/${dur} minggu [cek di halaman Program Star]. Bila API benar (Star menuju Star+): gagal kriteria C = ${AKIBAT_C.star}. Bila profil benar (Star+; penghitung mungkin direset setelah naik): gagal C = ${AKIBAT_C.plus}. Perbarui tipe_toko di profil.json setelah dicek.`);
  if (ragu) peringatan.push(`API ps_status_type ${kode} (${kodeTakDikenal ? 'kode tidak dikenal' : 'bukan kode Star 2'})${pfStar ? `, profil menyebut ${pf}` : ''}: pertahanan Star (kriteria B) tetap dinilai agar kegagalan tidak terlewat [cek status di halaman Program Star].`);
  else if (pfStar && kodeAda && !isStar) peringatan.push(`Profil menyebut ${pf}, tetapi API ps_status_type ${kode} (bukan Star): dinilai Non-Star [cek di halaman Program Star].`);
  if (pf === 'Non-Star' && kodeAda && kodeStar) peringatan.push('Profil menyebut Non-Star, tetapi API ps_status_type 2 (Star): dinilai Star; perbarui profil.json.');
  return { star: isStar, star_plus: starPlus, ragu, status, sumber, akibat_gagal_c: isStar ? akibat : null, progres_star_plus: cw != null ? { minggu: cw, durasi: dur } : null, peringatan };
}
// poinLengkap: true = cetak juga baris poin 1/2 (CLI `star` berdiri sendiri). Bawaan false: baris poin 1/2 sudah dari ringkasKesehatan,
// sehingga next-actions/laporan yang menggabungkan keduanya tidak mendapat baris ganda.
function starGuard(D = {}, { sekarang = Date.now(), profil = null, poinLengkap = false } = {}) {
  const S = D.star || {}, al = [], tambah = (level, teks) => al.push({ level, teks });
  const st = statusStar(S, profil), isStar = st.star;
  st.peringatan.forEach(t => tambah('KUNING', t));
  const B = arr(S.metrics).map(m => barisStar(m, 'B'));
  const poinB = B.find(x => x.kunci === 'penalty_points')?.target ?? 2;
  B.forEach(b => { b.level = levelStar(b, poinB); });
  // Transaksi ATAU pendapatan: satu lolos -> pasangan yang gagal bukan MERAH.
  const pas = B.filter(b => SALAH_SATU.includes(b.kunci));
  if (pas.some(b => b.level !== 'MERAH')) pas.filter(b => b.level === 'MERAH').forEach(b => { b.level = 'HIJAU'; b.catatan = 'cukup salah satu (transaksi atau pendapatan)'; });
  const C = isStar ? arr(cariDaftar(D.star_plus, 'metric_key')).map(m => barisStar(m, 'C')) : [];
  C.forEach(b => { b.level = levelStar(b, poinB); b.belum = b.level === 'MERAH' || b.status_api === 5 || b.status_api === 6; if (b.level === 'MERAH') b.level = 'KUNING'; }); // C = progres Star+, bukan pencabutan Star
  const pasC = C.filter(b => SALAH_SATU.includes(b.kunci));
  if (pasC.some(b => b.level === 'HIJAU')) pasC.forEach(b => { if (b.level !== 'HIJAU') { b.level = 'HIJAU'; b.belum = false; b.catatan = 'cukup salah satu'; } });
  let bnd = null, progres = null;
  if (isStar) {
    const gagalB = B.filter(b => b.level === 'MERAH');
    gagalB.forEach(b => tambah('MERAH', `${b.nama} ${b.nilai ?? '–'} gagal target ${b.target_teks} (margin ${b.margin}).`));
    B.filter(b => b.level === 'KUNING').forEach(b => tambah('KUNING', `${b.nama} ${b.nilai ?? '–'} tipis terhadap ${b.target_teks} (margin ${b.margin})${b.kunci === 'penalty_points' && b.margin === 0 ? ': 1 poin lagi = Star dicabut' : ''}.`));
    bnd = jadwalBanding(sekarang, D.banding_tip);
    if (gagalB.length && gagalB.every(b => b.kunci === 'crr')) {
      tambah('MERAH', !bnd.lewat_minggu_ini ? `Hanya Chat Dibalas yang gagal: sarankan USER mengajukan banding Star sebelum ${bnd.batas.slice(0, 16).replace('T', ' ')} WIB (Pengelolaan Banding > Banding Penjual Star, lampirkan bukti).`
        : 'Hanya Chat Dibalas yang gagal, tetapi batas banding minggu ini (Jumat 14.00 WIB) sudah lewat: Star kemungkinan dicabut pada evaluasi Senin. Fokus naikkan Chat Dibalas untuk evaluasi berikutnya.');
    }
  } else {
    // Non-Star: tidak ada pertahanan/banding; kriteria B (bila API mengirim) = ringkasan progres menuju Star, tanpa alarm pencabutan.
    const lolosB = B.filter(b => b.level !== 'MERAH');
    progres = { terpenuhi: lolosB.length, total: B.length, kurang: B.filter(b => b.level === 'MERAH').map(b => `${b.nama} ${b.nilai ?? '–'} (target ${b.target_teks})`) };
    tambah('HIJAU', B.length ? `Non-Star: ${progres.terpenuhi}/${progres.total} kriteria Star minggu ini terpenuhi${progres.kurang.length ? `; kurang: ${progres.kurang.join(', ')}` : ''} (syarat diundang Star: kesehatan-akun.md §1.1 D).`
      : 'Non-Star: data kriteria Star tidak tersedia di snapshot; progres menuju Star dibaca dari analisa-toko.js (volume 30 hari, chat, penilaian, poin).');
  }
  const poin = num(D.poin?.total_point) ?? B.find(b => b.kunci === 'penalty_points')?.nilai ?? 0;
  aturanPoin(poin, tambah, { ringan: poinLengkap });
  if (isStar && S.is_pause) tambah('HIJAU', 'Periode jeda Star: tidak ada evaluasi/pemberhentian minggu ini.');
  if (S.is_in_blacklist) tambah('MERAH', `Toko masuk daftar hitam Star (alasan ${S.blacklist_reason}).`);
  const listing = arr(D.star_listing?.listing_metrics_list).reduce((n, x) => n + (Number(x.to_do_cnt) || 0), 0);
  if (listing) tambah(isStar ? 'MERAH' : 'KUNING', `${listing} produk melanggar (Star/S&K) perlu dihapus/diperbaiki.`);
  const akibat = st.akibat_gagal_c ?? AKIBAT_C.star;
  const prog = st.progres_star_plus ? `${st.progres_star_plus.minggu}/${st.progres_star_plus.durasi}` : `?/${S.ps_plus_duration ?? 24}`;
  const belumC = C.filter(b => b.belum), tipisC = C.filter(b => !b.belum && b.level !== 'HIJAU');
  if (belumC.length) tambah('KUNING', `Star+: ${belumC.map(b => `${b.nama} ${b.nilai ?? '–'} (target ${b.target_teks})`).join(', ')} belum memenuhi minggu ini (progres ${prog}): ${akibat}.`);
  tipisC.forEach(b => tambah('KUNING', `Star+: ${b.nama} ${b.nilai ?? '–'} vs target ${b.target_teks} (margin ${b.margin})${b.kunci === 'penalty_points' && b.margin === 0 ? ': tambah 1 poin = gagal' : ' tipis'} (progres ${prog}; bila gagal: ${akibat}).`));
  const ms = musim(D.musim?.penalty_season_list, sekarang);
  return { star: isStar, is_star_plus: st.star_plus, status_star: st.status, status_sumber: st.sumber, progres_star_plus: st.progres_star_plus, konsekuensi_gagal_c: isStar ? akibat : null,
    evaluasi_terakhir: k.wib(S.last_update_time), evaluasi_berikut: k.wib(S.next_suggest_time), // non-Star: evaluasi undangan Star mingguan
   
    pertahanan: isStar ? B : [], progres_star: progres, star_plus: C, banding: bnd, poin: tierPoin(poin, D.tiers?.tier_config_list, cariDaftar(D.kamus_sanksi, 'punishment_id')), musim: ms,
    banding_star_berjalan: num(D.banding_star?.count), level: terburuk(al.map(x => x.level)), alasan: al };
}

// ---------- tren (snapshot kini vs >= 7 hari lalu) ----------
// Nilai penilaian & Chat Dibalas: kriteria B Star bila ada, selain itu metrik Kesehatan Toko (SHOP_RATING / RESPONSE_RATE).
// Dua sumber disimpan terpisah (star = kriteria B mingguan, toko = Kesehatan Toko); trenKesehatan hanya membandingkan sumber yang sama (§1.1: jangan dicampur).
function angkaTren(D = {}) {
  const m = arr(D.star?.metrics), g = key => { const x = m.find(y => y.metric_key === key); return x ? nilaiStar(x) : null; };
  const M = metrikToko(D.configs, D.metric_list), t = kunci => M.find(x => x.kunci === kunci)?.nilai ?? null;
  const star = { rating: g('shop_rating'), chat: g('crr') }, toko = { rating: t('SHOP_RATING'), chat: t('RESPONSE_RATE') };
  const tB = key => { const x = m.find(y => y.metric_key === key); return x ? parseTarget(x.target_value).nilai : null; };
  return { rating: star.rating ?? toko.rating, chat: star.chat ?? toko.chat, star, toko, batas_rating: tB('shop_rating'), batas_chat: tB('crr') };
}
// Pilih sumber yang ada di kedua snapshot (Star B dulu, lalu Kesehatan Toko); null bila tidak ada sumber bersama.
const sumberSama = (A, P, k) => (A.star[k] != null && P.star[k] != null ? { x: A.star[k], x0: P.star[k], sumber: 'Star B' } : A.toko[k] != null && P.toko[k] != null ? { x: A.toko[k], x0: P.toko[k], sumber: 'Kesehatan Toko' } : null);
// kini/lalu = { data, waktu (epoch ms) }. KUNING bila penilaian turun >= 0,1 atau chat turun >= 5 poin persen; proyeksi linear [perkiraan].
function trenKesehatan(kini, lalu) {
  if (!kini?.data || !lalu?.data || !(kini.waktu > lalu.waktu)) return null;
  const hari = (kini.waktu - lalu.waktu) / HARI;
  if (hari < 7 - 1e-9) return null;
  const A = angkaTren(kini.data), P = angkaTren(lalu.data), al = [];
  const baris = (nama, x, x0, ambang, batas, satuan, desimal) => {
    if (x == null || x0 == null) return null;
    const d = r2(x - x0), laju = d / hari, proy = r2(x + laju * 7);
    const keBatas = laju < 0 && batas != null && x > batas ? Math.ceil((x - batas) / -laju) : null;
    const f = v => String(desimal ? Number(v).toFixed(desimal) : v).replace('.', ',');
    if (d <= -ambang + 1e-9) al.push({ level: 'KUNING', teks: `${nama} turun ${f(x0)}${satuan} → ${f(x)}${satuan} (${f(d)}${satuan === '%' ? ' pp' : satuan} dalam ${Math.round(hari)} hari). [perkiraan] linear: ±${f(proy)}${satuan} 7 hari lagi${keBatas != null ? `; menyentuh batas ${f(batas)}${satuan} dalam ±${keBatas} hari` : ''}.` });
    return { lalu: x0, kini: x, delta: d, proyeksi_7_hari: proy, hari_ke_batas: keBatas };
  };
  const sR = sumberSama(A, P, 'rating'), sC = sumberSama(A, P, 'chat'), catatan = [];
  [['Penilaian toko', sR, 'rating'], ['Chat Dibalas', sC, 'chat']].forEach(([n, s, kk]) => { if (!s && A[kk] != null && P[kk] != null) catatan.push(`${n}: snapshot kini dan lalu memakai sumber berbeda (kriteria Star B vs Kesehatan Toko, jendela berbeda): tidak dibandingkan [cek].`); });
  const rating = sR ? baris('Penilaian toko', sR.x, sR.x0, 0.1, (sR.sumber === 'Star B' ? A.batas_rating : null) ?? 4.3, '', 2) : null;
  const chat = sC ? baris('Chat Dibalas', sC.x, sC.x0, 5, (sC.sumber === 'Star B' ? A.batas_chat : null) ?? 55, '%', 0) : null;
  if (rating) rating.sumber = sR.sumber; if (chat) chat.sumber = sC.sumber;
  return { hari: r2(hari), rating, chat, catatan, level: terburuk(al.map(x => x.level)), alasan: al };
}

// ---------- chat-watch (C15) ----------
// D: { performa (chat_performance_v2), funnel (angka saja), belum_dibalas {total, waktu[] epoch}, ai {status, performa, faq_pending, info_kurang}, antrean }
// tambahanPulih: target Chat Dibalas lain (mis. B pertahanan Star & C Star+ dari snapshot kesehatan) yang ikut dihitung di `pulih` (tidak mengubah alarm).
function nilaiChat(D = {}, { sekarang = Date.now(), target = [70, 60, 55], tambahanPulih = [] } = {}) {
  const al = [], tambah = (level, teks) => al.push({ level, teks }), P = D.performa || {};
  const total = num(P.total_enquiry), rate = num(P.total_responded_rate), agen = num(P.chat_responded_rate);
  const dibalas = total != null && rate != null ? Math.round(rate * total) : null;
  const semuaT = [...new Set([...target, ...arr(tambahanPulih)].map(Number).filter(t => t > 0 && t < 100))].sort((x, y) => y - x);
  const pulih = dibalas != null ? Object.fromEntries(semuaT.map(t => [t, pulihChat(dibalas, total, t)])) : null;
  if (rate != null) {
    const pct = r2(rate * 100);
    if (pct < target.at(-1)) tambah('MERAH', `Chat Dibalas ${pct}% < ${target.at(-1)}% (batas pertahanan Star): balas ${pulih[target.at(-1)]} chat berikut tanpa terlewat.`);
    else if (pct < target[0]) tambah('KUNING', `Chat Dibalas ${pct}% < ${target[0]}% (target Kesehatan Toko): perlu ${pulih[target[0]]} chat berturut dibalas.`);
  }
  if (agen != null && agen < 0.7) tambah('KUNING', `Balasan agen ${r2(agen * 100)}% (AI menjawab ${r2((num(P.chatbot_responded_rate) ?? 0) * 100)}%): aktifkan Asisten AI Chat + isi FAQ/Template (dihitung sebagai balasan, edu 11741).`);
  const rt = num(P.chat_response_time);
  if (rt != null && rt > 12 * 3600) tambah('KUNING', `Rata-rata waktu balas agen ${r2(rt / 3600)} jam (> 12 jam = tidak dihitung dibalas).`);
  const A = D.antrean || {};
  if (num(A.total_over_due_conv_count) > 0) tambah('MERAH', `${A.total_over_due_conv_count} percakapan lewat batas balas.`);
  if (num(A.total_due_soon_conv_count) > 0) tambah('MERAH', `${A.total_due_soon_conv_count} percakapan hampir lewat batas 12 jam: balas sekarang.`);
  const umur = arr(D.belum_dibalas?.waktu).map(t => (sekarang - (t > 1e12 ? t : t * 1000)) / JAM).filter(h => h >= 0);
  const selamat = umur.filter(h => h < 12), lama = selamat.filter(h => h > 6);
  if (lama.length) tambah('MERAH', `${lama.length} chat belum dibalas > 6 jam (masih < 12 jam): balas sekarang.`);
  else if (selamat.length) tambah('KUNING', `${selamat.length} chat belum dibalas < 6 jam.`);
  const ai = D.ai || {};
  if (ai.status != null && Number(ai.status) !== 1) tambah('KUNING', 'Asisten AI Chat tidak aktif [cek kode status]: aktifkan (gratis, dihitung sebagai balasan).');
  if (num(ai.faq_pending) > 0) tambah('KUNING', `${ai.faq_pending} pertanyaan pembeli belum punya jawaban FAQ AI.`);
  return { total_chat: total, dibalas, dibalas_pct: rate != null ? r2(rate * 100) : null, agen_pct: agen != null ? r2(agen * 100) : null, ai_pct: num(P.chatbot_responded_rate) != null ? r2(P.chatbot_responded_rate * 100) : null,
    waktu_balas_agen_jam: rt != null ? r2(rt / 3600) : null, pulih, belum_dibalas_30h: num(D.belum_dibalas?.total), belum_dibalas_bisa_diselamatkan: selamat.length,
    csat: num(D.funnel?.customer_satisfaction), antrean: Object.keys(A).length ? A : null, level: terburuk(al.map(x => x.level)), alasan: al, error: D._error || {} };
}

// ---------- rating-watch (C16) ----------
// D: { dasbor (get_rating_dashboard.data), bintang (get_shop_info.rating_star), counts, buruk [{product_id, bintang, tanggal, dibalas}] }
function nilaiRating(D = {}, { targetB = 4.3, namaProduk = {} } = {}) {
  const al = [], tambah = (level, teks) => al.push({ level, teks }), M = D.dasbor?.metric || {};
  const bintang = num(D.bintang) > 0 ? num(D.bintang) : null, unrep = num(D.dasbor?.unreplied_bad_ratings) ?? 0;
  if (bintang != null && bintang < targetB) tambah('MERAH', `Penilaian toko ${bintang} < ${targetB} (batas pertahanan Star).`);
  else if (bintang != null && bintang < targetB + 0.1) tambah('KUNING', `Penilaian toko ${bintang} tipis di atas ${targetB}.`);
  const perProduk = {};
  arr(D.buruk).filter(x => !x.dibalas).forEach(x => { perProduk[x.product_id] = (perProduk[x.product_id] || 0) + 1; });
  if (unrep > 0 || Object.keys(perProduk).length) tambah('KUNING', `${unrep || Object.values(perProduk).reduce((a, b) => a + b, 0)} ulasan buruk belum dibalas: balas hari ini (sopan, tanpa data pembeli).`);
  const rr = num(M.order_review_rate), rr0 = num(M.order_review_rate_previous);
  if (rr != null && rr0 != null && rr < rr0 * 0.7) tambah('KUNING', `Tingkat ulasan turun ${r2(rr0 * 100)}% -> ${r2(rr * 100)}%: pertimbangkan Hadiah Penilaian (berbayar koin).`);
  const gr = num(M.good_rating_rate);
  if (gr != null && gr < 0.9) tambah('KUNING', `Ulasan baik ${r2(gr * 100)}% (< 90%): cek produk dengan ulasan buruk terbanyak.`);
  return { bintang, target_b: targetB, ulasan_30h: num(M.ratings_received), ulasan_30h_lalu: num(M.ratings_received_previous), tingkat_ulasan_pct: rr != null ? r2(rr * 100) : null,
    baik_pct: gr != null ? r2(gr * 100) : null, buruk_belum_dibalas: unrep, per_produk: Object.entries(perProduk).map(([id, n]) => ({ product_id: id, ...(namaProduk[id] ? { nama: namaProduk[id] } : {}), belum_dibalas: n })).sort((a, b) => b.belum_dibalas - a.belum_dibalas),
    counts: D.counts || null, level: terburuk(al.map(x => x.level)), alasan: al, error: D._error || {} };
}

// ---------- kolektor (get = baca() dari jalankanKolektor; hanya endpoint baca) ----------
function pembaca(get, err) {
  const coba = async (kunci, p, opt, fn = x => x) => { try { return fn(isi(await get(p, opt))); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  return coba;
}
const AH = p => '/api/accounthealth/v1/sc/' + p;
async function kumpulKesehatan(get) {
  const err = {}, coba = pembaca(get, err), D = {};
  D.overview = await coba('overview', AH('shops/overview'));
  D.configs = await coba('configs', AH('metric/configs'));
  D.metric_list = await coba('metric_list', AH('shops/metric_list'));
  D.poin = await coba('poin', AH('shops/penalty/point_overview'));
  D.sanksi_aktif = await coba('sanksi_aktif', AH('shops/penalty/punishments'));
  D.tiers = await coba('tiers', AH('penalty/tiers'));
  D.kamus_sanksi = await coba('kamus_sanksi', AH('penalty/punishments'));
  D.musim = await coba('musim', AH('penalty/seasons'), undefined, x => ({ penalty_season_list: arr(x?.penalty_season_list).slice(0, 4) }));
  // Riwayat poin wajib start_dt & end_dt musim (tanpa itu status -1900000; capture halaman Penalti Saya, uji live 11-12-2026).
  const ms = musim(D.musim?.penalty_season_list);
  D.poin_kasus = ms ? await coba('poin_kasus', AH(`shops/penalty/points?start_dt=${ms.mulai.replace(/-/g, '')}&end_dt=${ms.akhir.replace(/-/g, '')}&page_num=1&page_size=50`)) : null;
  D.pelanggaran = await coba('pelanggaran', AH('shops/violations'), undefined, x => ({ violation_list: arr(x?.violation_list).map(v => ({ violation_id: v.violation_id, translation_list: arr(v.translation_list).filter(t => t.language === 'ID') })) }));
  const rentang = await coba('rentang', AH('shops/metric/available_time_range?metric_id=1'));
  D.mingguan = {};
  for (const id of [1, 3]) { // LSR & NFR: minggu final terakhir + prediksi + tren (id dari kamus configs, eksplorasi 10-12-2026)
    const dt = rentang?.available_end_time_dt;
    D.mingguan[id] = {
      overview: dt ? await coba('overview_' + id, AH(`shops/metric/overview?metric_id=${id}&dt=${dt}`)) : null,
      trends: await coba('trends_' + id, AH(`shops/metric/trends?metric_id=${id}&is_numerator=false`)),
    };
  }
  D.star = await coba('star', '/api/sellergrowth/v2/ps/landing_page/');
  const minggu = await coba('star_plus_minggu', '/api/sellergrowth/v1/ps/ps_plus/checking_page/time_list/');
  const w = (function cari(o, d = 0) { if (!o || d > 4) return null; if (Array.isArray(o) && Array.isArray(o[0]) && typeof o[0][0] === 'string') return o[0]; if (typeof o === 'object') for (const v of Object.values(o)) { const r = cari(v, d + 1); if (r) return r; } return null; })(minggu);
  if (w) D.star_plus = await coba('star_plus', `/api/sellergrowth/v1/ps/ps_plus/checking_page/metric_list/?start_time=${w[0]}&end_time=${w[1]}`), D.star_plus_periode = w;
  D.star_listing = await coba('star_listing', '/api/sellergrowth/v1/ps/listing/metrics/list/');
  D.banding_star = await coba('banding_star', '/api/appeal_center/v1/sc/appeal_ticket/list?page=1&page_size=10&appeal_module_id=101', undefined, x => ({ count: num(x?.count) }));
  return { ...D, _error: err };
}
// Hanya angka/boolean (rekursif): funnel & antrean chat tidak boleh membawa teks.
function hanyaAngka(o) {
  if (Array.isArray(o)) return o.map(hanyaAngka);
  if (!o || typeof o !== 'object') return typeof o === 'number' || typeof o === 'boolean' ? o : undefined;
  const r = {};
  for (const [kk, v] of Object.entries(o)) { const x = hanyaAngka(v); if (x !== undefined && !(typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length)) r[kk] = x; }
  return r;
}
async function kumpulChat(get, { shopId }) {
  const err = {}, coba = pembaca(get, err), D = {}, q = 'period=past30days&start_time=0&end_time=0';
  D.performa = await coba('performa', `/webchat/api/workbenchapi/v1.2/sc/chat_performance_v2?shop_id=${shopId}`, undefined, hanyaAngka);
  D.funnel = await coba('funnel', `/api/mydata/v2/chat/dashboard/funnel/?${q}`, undefined, hanyaAngka);
  // non-responded memuat username & isi chat: simpan hanya total + waktu kirim.
  D.belum_dibalas = await coba('belum_dibalas', `/api/mydata/v1/chat/dashboard/details/non-responded/?${q}&page_num=1&page_size=50`, undefined,
    x => ({ total: num(x?.total), waktu: arr(x?.non_responded_item).map(i => num(i.sent_timestamp)).filter(Boolean) }));
  D.ai = {
    status: await coba('ai_status', AH('chatbot/get_status'), undefined, x => num(x?.status)),
    performa: await coba('ai_performa', '/api/chatbot/console/v1/chatbot_performance', undefined, hanyaAngka),
    faq_pending: await coba('ai_faq', '/api/chatbot/console/v1/kb/questions/overview', undefined, x => num(x?.pending_count)),
    info_kurang: await coba('ai_info', '/api/chatbot/console/v1/kb/enrich_tasks_overview', undefined, hanyaAngka),
  };
  return { ...D, _error: err };
}
// Ulasan: list[] memuat user_name/comment/order_sn/gambar -> hanya product_id, bintang, tanggal, status balas.
function ulasanBuruk(list) {
  return arr(list).map(x => ({ product_id: String(x.product_id ?? x.item_id ?? x.itemid ?? '?'), bintang: num(x.rating_star), tanggal: k.wib(x.ctime ?? x.create_time ?? x.submit_time)?.slice(0, 10) ?? null,
    dibalas: !!(x.reply && (typeof x.reply !== 'object' || Object.keys(x.reply).length)) || !!x.reply_time || !!x.is_replied })).filter(x => x.bintang != null && x.bintang <= 3);
}
async function kumpulRating(get) {
  const err = {}, coba = pembaca(get, err), D = {}, base = '/api/v3/settings/search_shop_rating_comments_new/?page_number=1&cursor=0&from_page_number=1&language=id';
  D.dasbor = await coba('dasbor', '/api/v3/settings/get_rating_dashboard/', undefined, hanyaAngka);
  D.bintang = await coba('bintang', '/api/v3/general/get_shop_info', undefined, x => num(x?.rating_star));
  D.counts = await coba('counts', `${base}&rating_star=5,4,3,2,1&page_size=1`, undefined, x => hanyaAngka(x?.counts || {}));
  D.buruk = await coba('buruk', `${base}&rating_star=1,2,3&page_size=50`, undefined, x => ulasanBuruk(x?.list));
  return { ...D, _error: err };
}

module.exports = { LABEL, isi, cariDaftar, parseTarget, nilaiStar, lolos, marginDari, musim, tierPoin, jadwalBanding, pulihChat, metrikToko, ringkasKesehatan, starGuard, statusStar, angkaTren, trenKesehatan,
  nilaiChat, nilaiRating, hanyaAngka, ulasanBuruk, kumpulKesehatan, kumpulChat, kumpulRating };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const ada = v => v !== undefined && v !== true;
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const cetak = (o, teks) => { console.log(a.json ? JSON.stringify(o, null, 2) : teks(o)); if (o.level === 'MERAH') process.exitCode = 2; };
const daftar = o => o.alasan.map(x => `- ${x.level}: ${x.teks}`);
const galat = o => (Object.keys(o.error || {}).length ? ['', 'Gagal dibaca: ' + Object.entries(o.error).map(([x, m]) => `${x} (${m})`).join('; ')] : []);
const tabel = (kol, rows) => ['| ' + kol.join(' | ') + ' |', '|' + kol.map(() => '---').join('|') + '|', ...rows.map(r => '| ' + r.map(v => (v == null ? '–' : v)).join(' | ') + ' |')].join('\n');

function terbaru(shop, area, pakaiFile = true) {
  if (pakaiFile && ada(a.file)) return baca(a.file);
  if (!shop) throw new Error('Wajib --shop <shop_id> (atau --file <snapshot.json>).');
  const dir = c.dataDir(shop, area), f = fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort().at(-1);
  if (!f) throw new Error(`Belum ada snapshot ${area} untuk toko ${shop}. Jalankan: node kesehatan.js ${area === 'kesehatan' ? 'snapshot' : area} --port <p> --shop ${shop}`);
  return baca(path.join(dir, f));
}
async function kolektor(area, fn) {
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return r.data;
}
function teksKesehatan(o) {
  return [`# Kesehatan toko: ${o.level} (peringkat ${o.rating ?? '?'}, metrik gagal ${o.metrik_gagal ?? '?'})`, '',
    tabel(['Metrik', 'Nilai', 'Target', 'Jendela', 'Lolos', 'Berdampak'], o.metrik.map(m => [(m.induk ? '  ↳ ' : '') + m.nama, m.nilai, `${m.op} ${m.target}`, m.jendela, m.lolos === false ? 'GAGAL' : 'ya', m.tag.join(',')])), '',
    ...o.mingguan.map(w => `${w.nama}: minggu ${w.minggu ?? '–'} = ${w.nilai ?? 'tanpa data'}, prediksi ${w.prediksi ?? '–'} (batas ${w.target}); tren ${w.tren.slice(-6).map(t => t.nilai ?? '–').join(' → ')}`),
    `Poin musim ini ${o.poin.poin} (tier ${o.poin.tier}${o.poin.sanksi.length ? `: ${o.poin.sanksi.join(', ')}` : ''})${o.poin.berikut ? `; ${o.poin.berikut.jarak} poin lagi -> ${o.poin.berikut.sanksi_baru.join(', ')}` : ''}.`,
    o.musim ? `Musim ${o.musim.kuartal ? `Q${o.musim.kuartal}-${o.musim.tahun}` : '(perkiraan [cek])'} ${o.musim.mulai} s.d. ${o.musim.akhir}; reset ${o.musim.reset} (${o.musim.sisa_hari} hari lagi).` : '',
    ...o.kasus.map(x => `- Kasus ${x.tanggal}: ${x.pelanggaran}, ${x.poin} poin, banding ${x.banding ?? '–'}`), '', ...daftar(o), ...galat(o)].filter(x => x !== '').join('\n');
}
function teksStar(o) {
  const t = rows => tabel(['Kriteria', 'Nilai', 'Target', 'Margin', 'Status API', 'Level'], rows.map(b => [b.nama, b.nilai, b.target_teks, b.margin, b.status, b.level + (b.catatan ? ` (${b.catatan})` : '')]));
  const L = [`# Star-guard: ${o.level} (${o.status_star}; sumber ${o.status_sumber})`];
  if (o.star) {
    L.push(`Evaluasi terakhir ${o.evaluasi_terakhir ?? '–'}, berikut ${o.evaluasi_berikut ?? '–'}.${o.progres_star_plus ? ` Progres Star+ ${o.progres_star_plus.minggu}/${o.progres_star_plus.durasi} minggu; gagal kriteria C: ${o.konsekuensi_gagal_c}.` : ''}`, '', '## Pertahanan Star (mingguan)', t(o.pertahanan),
      ...(o.star_plus.length ? ['', '## Star+ (minggu terakhir; ambang dibaca dari target_value API)', t(o.star_plus)] : []), '',
      `Banding Star (hanya Chat Dibalas): batas ${o.banding.batas} (${o.banding.sumber === 'api' ? 'API' : 'dari aturan Jumat 14.00 [cek]'}), ajukan ulang ${o.banding.ajukan_ulang}, keputusan ${o.banding.keputusan}.`);
  } else L.push('', `## Progres menuju Star`, o.progres_star?.total ? `${o.progres_star.terpenuhi}/${o.progres_star.total} kriteria terpenuhi.` : 'Data kriteria Star tidak tersedia (toko belum Star).');
  if (o.tren) L.push('', `## Tren vs ${o.tren.hari} hari lalu`, `Penilaian ${o.tren.rating ? `${o.tren.rating.lalu} → ${o.tren.rating.kini}` : '–'} · Chat Dibalas ${o.tren.chat ? `${o.tren.chat.lalu}% → ${o.tren.chat.kini}%` : '–'}.`, ...arr(o.tren.catatan).map(c => '- ' + c));
  L.push(`Poin ${o.poin.poin} (tier ${o.poin.tier})${o.poin.berikut ? `; ${o.poin.berikut.jarak} poin lagi -> ${o.poin.berikut.sanksi_baru.join(', ')}` : ''}.${o.musim ? ` Reset musim ${o.musim.reset}.` : ''}`, '', ...daftar(o));
  return L.join('\n');
}
const sekarangCli = () => require('./operasional').parseSekarang(a.sekarang);
const shopDari = S => (ada(a.shop) ? String(a.shop) : S?.shop_id != null ? String(S.shop_id) : null);
function profilToko(shop) {
  const pf = ada(a.profil) ? path.resolve(a.profil) : shop ? path.join(c.dataDir(shop), 'profil.json') : null;
  return pf && fs.existsSync(pf) ? baca(pf) : null;
}
// Snapshot kesehatan pembanding: terbaru dengan tanggal <= tanggal kini − 7 hari.
function snapshotLalu(shop, kini) {
  try {
    const dir = c.dataDir(shop, 'kesehatan'), tgl = String(kini.tanggal || '').slice(0, 10);
    if (!tgl) return null;
    const batas = new Date(Date.parse(tgl) - 7 * HARI).toISOString().slice(0, 10) + '.json';
    const f = fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x <= batas).sort().at(-1);
    return f ? baca(path.join(dir, f)) : null;
  } catch { return null; }
}
const waktuSnap = S => Date.parse(S?.diambil || '') || Date.parse(`${S?.tanggal}T09:00:00+07:00`) || null;
function gabungTren(o, kini, shop) {
  const lalu = shop ? snapshotLalu(shop, kini) : null, tr = lalu ? trenKesehatan({ data: kini.data, waktu: waktuSnap(kini) }, { data: lalu.data, waktu: waktuSnap(lalu) }) : null;
  if (!tr) return o;
  return { ...o, tren: tr, alasan: [...o.alasan, ...tr.alasan], level: terburuk([o.level, tr.level]) };
}
function nama(shop) {
  const P = profilToko(shop);
  return Object.fromEntries(arr(P?.produk).map(p => [String(p.item_id), String(p.nama || '').replace(/\s*\[[^\]]*\]\s*$/, '').slice(0, 60)]));
}
// Target Chat Dibalas B (pertahanan Star) & C (Star+) dari snapshot kesehatan terbaru, untuk daftar pulih.
function targetChatStar(shop) {
  try {
    const S = terbaru(shop, 'kesehatan', false).data, out = {};
    const b = arr(S.star?.metrics).find(m => m.metric_key === 'crr'), cc = arr(cariDaftar(S.star_plus, 'metric_key')).find(m => m.metric_key === 'crr');
    if (b) out[parseTarget(b.target_value).nilai] = 'pertahanan Star (B)';
    if (cc) out[parseTarget(cc.target_value).nilai] = 'Star+ (C)';
    return out;
  } catch { return {}; }
}

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'pulih') {
    const dibalas = Number(a.dibalas), total = Number(a.total), T = (ada(a.target) ? String(a.target) : '70,60,55').split(',').map(Number);
    if (!(total >= 0) || !(dibalas >= 0)) throw new Error('Wajib --dibalas <n> --total <n>.');
    const lbl = ada(a.shop) ? targetChatStar(a.shop) : {}, semua = [...new Set([...T, ...Object.keys(lbl).map(Number)])].filter(t => t > 0 && t < 100).sort((x, y) => y - x);
    const o = { dibalas, total, pct: total ? r2(dibalas / total * 100) : null, perlu: Object.fromEntries(semua.map(t => [t, pulihChat(dibalas, total, t)])), label: lbl };
    return console.log(a.json ? JSON.stringify(o, null, 2) : [`Chat Dibalas sekarang ${o.pct}% (${dibalas}/${total}).`, ...semua.map(t => `- target ${t}%${lbl[t] ? ` (${lbl[t]})` : ''}: balas ${o.perlu[t]} chat berikut berturut-turut`)].join('\n'));
  }
  if (cmd === 'snapshot') {
    const S = ada(a.file) ? baca(a.file) : null, D = S ? S.data : await kolektor('kesehatan', ({ baca: g }) => kumpulKesehatan(g));
    const o = ringkasKesehatan(D, { sekarang: sekarangCli() }), shop = shopDari(S);
    return cetak(S ? gabungTren(o, S, shop) : o, teksKesehatan);
  }
  if (cmd === 'star') {
    // Toko Mall tidak memakai Star/Star+ (SKILL.md): tolak, arahkan ke rubrik Mall. Profil = isian user / hasil analisa-toko.
    const S = terbaru(a.shop, 'kesehatan'), shop = shopDari(S), P = profilToko(shop);
    if (P?.tipe_toko === 'Mall' || P?.program?.mall === true) return console.log('Toko Mall: star-guard tidak berlaku. Pakai rubrik Mall (references/kesehatan-akun.md §1.3) lewat analisa-toko.js / next-actions.js.');
    return cetak(gabungTren(starGuard(S.data, { sekarang: sekarangCli(), profil: P, poinLengkap: true }), S, shop), teksStar);
  }
  if (cmd === 'chat') {
    const S = ada(a.file) ? baca(a.file) : null, D = S ? S.data : await kolektor('chat', async ({ baca: g, me, port }) => {
      const out = await kumpulChat(g, { shopId: me.shop_id });
      if (a.antrean) { // conversation/attr butuh token widget chat -> tangkap dari halaman, simpan angka saja
        await k.jeda();
        const p = await c.openPage(port, c.SC + '/portal/chat-management', { capture: /conversation\/attr/, wait: 9000, maxChars: 0 });
        const j = p.responses.at(-1)?.json; out.antrean = j ? hanyaAngka(j.data ?? j) : null;
        if (!j) out._error.antrean = 'conversation/attr tidak tertangkap';
      }
      return out;
    });
    const shop = shopDari(S), lbl = shop ? targetChatStar(shop) : {};
    return cetak({ ...nilaiChat(D, { sekarang: sekarangCli(), tambahanPulih: Object.keys(lbl).map(Number) }), label_pulih: lbl }, o => [`# Chat: ${o.level}`, `30 hari: ${o.total_chat ?? '–'} chat, dibalas ${o.dibalas_pct ?? '–'}% (agen ${o.agen_pct ?? '–'}%, AI ${o.ai_pct ?? '–'}%), waktu balas agen ${o.waktu_balas_agen_jam ?? '–'} jam, CSAT ${o.csat ?? '–'}.`,
      o.pulih ? `Pemulihan: ${Object.entries(o.pulih).sort((x, y) => y[0] - x[0]).map(([t, x]) => `${t}%${o.label_pulih[t] ? ` (${o.label_pulih[t]})` : ''} -> ${x} chat`).join(', ')}.` : '', `Belum dibalas (30 hari): ${o.belum_dibalas_30h ?? '–'}; masih < 12 jam: ${o.belum_dibalas_bisa_diselamatkan}.`, '', ...daftar(o), ...galat(o)].filter(Boolean).join('\n'));
  }
  if (cmd === 'rating') {
    const S = ada(a.file) ? baca(a.file) : null, D = S ? S.data : await kolektor('rating', ({ baca: g }) => kumpulRating(g));
    // Target B dari snapshot kesehatan (--kesehatan, atau terbaru untuk --shop). Tanpa keduanya: default 4,3 [cek]; galat baca tidak masuk label.
    let targetB = 4.3, asal = 'default 4,3 [cek]', catatan = null;
    if (ada(a.kesehatan) || ada(a.shop)) {
      try {
        const K = (ada(a.kesehatan) ? baca(a.kesehatan) : terbaru(a.shop, 'kesehatan', false)).data;
        const t = arr(K.star?.metrics).find(m => m.metric_key === 'shop_rating'), v = t && parseTarget(t.target_value).nilai;
        if (v != null) { targetB = v; asal = 'snapshot kesehatan'; } else catatan = 'snapshot kesehatan tanpa target penilaian Star (toko non-Star?)';
      } catch (e) { catatan = `target B tidak terbaca: ${e.message}`; }
    }
    const shop = shopDari(S);
    return cetak({ ...nilaiRating(D, { targetB, namaProduk: shop ? nama(shop) : {} }), target_b_asal: asal, catatan_target: catatan }, o => [`# Penilaian: ${o.level}`, `Bintang ${o.bintang ?? '–'} (batas ${o.target_b}, ${o.target_b_asal}); 30 hari ${o.ulasan_30h ?? '–'} ulasan (lalu ${o.ulasan_30h_lalu ?? '–'}), tingkat ulasan ${o.tingkat_ulasan_pct ?? '–'}%, baik ${o.baik_pct ?? '–'}%.`,
      o.catatan_target ? `Catatan: ${o.catatan_target}` : '',
      ...o.per_produk.map(x => `- ${x.nama ? `${x.nama} (product_id ${x.product_id})` : `product_id ${x.product_id}`}: ${x.belum_dibalas} ulasan buruk belum dibalas`), '', ...daftar(o), ...galat(o)].filter((x, i) => x !== '' || i > 1).join('\n'));
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
