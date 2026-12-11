#!/usr/bin/env node
// Mesin aturan OFFLINE: snapshot terbaru semua area di shopee-data/<shop>/ + profil.json -> aksi berperingkat.
// Urutan tingkat KESEHATAN > STOK > MARGIN > GRATIS > SUBSIDI > PER-HASIL > BERBAYAR; di dalam tingkat:
// skor = dampak × keyakinan ÷ (biaya + usaha) × bobot tenggat. Aturan inti: PLAN §5.6 (rujukan references/ritme-kerja.md §0).
// Penilaian per area memakai fungsi murni skrip domain (kesehatan/insight/kampanye/iklan/affiliate/keuangan/operasional),
// jadi ambang & teks temuan tetap satu sumber. Area tanpa snapshot dilewati dan disebut "data belum dikumpulkan".
//   node next-actions.js --shop <shop_id> [--maks 5] [--sekarang <ISO>] [--json]
// Tidak membuka browser, tidak menulis file. Exit: 0 OK · 2 ada aksi MERAH · 1 error.
const fs = require('fs');
const path = require('path');

const TINGKAT = ['KESEHATAN', 'STOK', 'MARGIN', 'GRATIS', 'SUBSIDI', 'PER-HASIL', 'BERBAYAR'];
const LABEL = { KESEHATAN: 'GRATIS', STOK: 'GRATIS', MARGIN: 'GRATIS', GRATIS: 'GRATIS', SUBSIDI: 'SUBSIDI', 'PER-HASIL': 'KOMISI', BERBAYAR: 'BERBAYAR' };
const DAMPAK = { MERAH: 5, KUNING: 3, INFO: 1, HIJAU: 0 };
const JAM = 36e5;
// Kata kerja aksi tulis di SC: aksi seperti ini butuh izin user (dikerjakan user di UI, atau Claude setelah disetujui spesifik).
const TULIS = /\b(balas|banding|arsip|hapus|ubah|perbaiki|aktifkan|naikkan|isi stok|restok|nominasi|daftar|top up|jeda|pasang|kirim|cetak|buat|tambah|proses|tanggapi|kemas|serahkan|ganti|lengkapi)/i;
// Larangan/peringatan ("jangan naikkan ...") bukan aksi tulis.
const izinDari = judul => TULIS.test(judul.replace(/\b(jangan|hindari|tanpa)\s+\S+/gi, ''));
// Topik aksi KESEHATAN yang digabung jadi satu aksi (kunci dedup per metrik).
// Aksi banding Star (starGuard) dikecualikan dari topik chat: tetap aksi sendiri dengan menu Pusat Banding.
const TOPIK = [['chat', /^(?!Star\+)(?!.*banding).*(\bchat\b|percakapan|Asisten AI|FAQ AI|Balasan agen)/i], ['rating', /^Rating |Ulasan baik|ulasan buruk/i], ['retur-rate', /Tingkat Pembatalan|Tingkat Pengembalian/i]];
const topikDari = (tingkat, judul) => (tingkat === 'KESEHATAN' ? (TOPIK.find(([, re]) => re.test(judul)) || [])[0] || null : null);
// Area snapshot -> perintah pengumpul (dipakai untuk pesan "data belum dikumpulkan").
const AREA = {
  snapshots: 'analisa-toko.js --port <p> --shop <id>', kesehatan: 'kesehatan.js snapshot', chat: 'kesehatan.js chat', rating: 'kesehatan.js rating',
  alarm: 'insight.js alarm', 'tenggat-kirim': 'operasional.js tenggat-kirim', retur: 'operasional.js retur', kampanye: 'kampanye.js kolektor',
  iklan: 'iklan.js snapshot', kpi: 'insight.js kpi', diagnosis: 'insight.js diagnosis', 'promo-audit': 'insight.js promo-audit', broadcast: 'insight.js broadcast',
  affiliate: 'affiliate.js status', konten: 'affiliate.js konten', program: 'keuangan.js program', rekon: 'keuangan.js rekon', 'tarif-sync': 'keuangan.js tarif-sync',
  'nominasi-pintar': 'kampanye.js nominasi-pintar',
};
const MENU = {
  kesehatan: '/portal/accounthealth/home', chat: '/portal/chat-management', ai: '/shop-ai-assistant/home-page', rating: '/portal/settings/shop/rating',
  pesanan: '/portal/sale/order', retur: '/portal/sale/returnrefundcancel', produk: '/portal/product/list/live/all', banding: '/portal/appeal-center',
  promo: '/portal/marketing', kampanye: '/portal/marketing/cmt/campaign', nominasi: '/portal/marketing/cmt/easy-nomination', ght: '/portal/marketing/realtime-bidding/list',
  iklan: '/portal/marketing/pas/index', affiliate: '/portal/web-seller-affiliate/open_campaign', program: '/portal/seller-programmes/program-management',
  broadcast: '/portal/crm/broadcast', datacenter: '/datacenter/dashboard',
};

// ---------- muat snapshot (IO) ----------
const bacaJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function terbaru(dir) {
  const fl = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort() : [];
  return fl.length ? { S: bacaJson(path.join(dir, fl.at(-1))), lalu: fl.length > 1 ? bacaJson(path.join(dir, fl.at(-2))) : null, tanggal: fl.at(-1).slice(0, 10) } : null;
}
// D = { shop, profil, area: { <area>: { S, lalu, tanggal } } }. base default <cwd>/shopee-data (env SHOPEE_DATA_DIR).
function muat(shop, base = process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data')) {
  const root = path.join(base, String(shop)), area = {};
  // gudang (operasional.js gudang) dimuat tanpa masuk AREA: kebanyakan toko 1 gudang, jadi tidak disebut "belum dikumpulkan".
  for (const a of [...Object.keys(AREA), 'gudang']) { const t = terbaru(path.join(root, a)); if (t?.S) area[a] = t; }
  return { shop: String(shop), profil: bacaJson(path.join(root, 'profil.json')), area };
}

// ---------- aksi & skor (murni) ----------
const umurHari = (tgl, sekarang) => (tgl ? Math.max(0, Math.floor((sekarang - Date.parse(tgl + 'T00:00:00+07:00')) / 864e5)) : null);
const yakinUmur = u => (u == null ? 0.5 : u <= 1 ? 1 : u <= 7 ? 0.7 : 0.4);
function bobotTenggat(tenggat, sekarang) {
  if (!tenggat) return 1;
  const jam = (Date.parse(tenggat) - sekarang) / JAM;
  return Number.isNaN(jam) ? 1 : jam <= 24 ? 3 : jam <= 72 ? 2 : jam <= 168 ? 1.5 : 1;
}
function skor(x, sekarang) {
  return Math.round((x.dampak * x.yakin) / ((x.ongkos || 0) + (x.usaha || 1)) * bobotTenggat(x.tenggat, sekarang) * 100) / 100;
}
const URUT_LV = ['MERAH', 'KUNING', 'INFO', 'HIJAU'];
const lvTerburuk = L => L.map(x => x.level).sort((a, b) => URUT_LV.indexOf(a) - URUT_LV.indexOf(b))[0];
const tenggatAwal = L => L.map(y => y.tenggat).filter(Boolean).sort()[0] ?? null;
// Satu aksi per item_id: variasi harga di bawah target digabung; stok 0 / variasi stok 0 / hampir habis per produk digabung.
function gabungItem(list) {
  const grup = new Map(), sisa = [];
  for (const x of list) {
    const j = x.jenis === 'harga' ? 'harga' : /^(stok0|stok0-variasi|habis)$/.test(x.jenis || '') ? 'stok' : null;
    if (!j || x.item_id == null) { sisa.push(x); continue; }
    const kk = [x.tingkat, j, x.item_id].join('|');
    grup.has(kk) ? grup.get(kk).push(x) : grup.set(kk, [x]);
  }
  for (const L of grup.values()) {
    if (L.length === 1) { sisa.push(L[0]); continue; }
    const urut = [...L].sort((a, b) => URUT_LV.indexOf(a.level) - URUT_LV.indexOf(b.level) || b.dampak - a.dampak), x = urut[0];
    let judul;
    if (x.jenis === 'harga') {
      const baris = L.map(y => ({ nama: (y.judul.match(/"([^"]*)"/) || [])[1] || '', rek: y.rek }));
      const produk = baris[0].nama.replace(/\s*\[[^\]]*\]$/, ''), v = baris.map(b => `${(b.nama.match(/\[([^\]]*)\]$/) || [])[1] || b.nama}${b.rek ? ' → ' + rpId(b.rek) : ''}`);
      const sama = baris.every(b => b.rek === baris[0].rek) && baris[0].rek;
      const lbl = baris.map(b => (b.nama.match(/\[([^\]]*)\]$/) || [])[1] || b.nama);
      judul = `Harga di bawah target: "${produk}" ${L.length} variasi bersih < target → ${sama ? `naikkan semua variasi (${lbl.join(', ')}) ke ${rpId(sama)}` : `naikkan per variasi: ${v.join('; ')}`}.${/Promo Toko/.test(x.judul) ? ' (sedang ikut Promo Toko: cek harga promo juga)' : ''}`;
    } else judul = `${x.judul} Juga: ${urut.slice(1).map(y => y.variasi ? `variasi [${y.variasi}] stok 0` : y.judul.replace(/^[^:]*"[^"]*"\s*/, '').slice(0, 80)).join('; ')}.`;
    sisa.push({ ...x, judul, level: lvTerburuk(L), dampak: Math.max(...L.map(y => y.dampak)), tenggat: tenggatAwal(L), izin: L.some(y => y.izin) });
  }
  return sisa;
}
// Satu aksi per topik (metrik), mis. semua aksi chat dari analisa/kesehatan/chat -> satu aksi, utama = level/dampak tertinggi.
function gabungTopik(list) {
  const grup = new Map(), sisa = [];
  for (const x of list) {
    if (!x.topik) { sisa.push(x); continue; }
    const kk = x.tingkat + '|' + x.topik;
    grup.has(kk) ? grup.get(kk).push(x) : grup.set(kk, [x]);
  }
  for (const L of grup.values()) {
    // Utama: level tertinggi, lalu dampak, lalu aksi dari kolektor khusus topik (mis. chat) yang punya perintah, baru ringkasan generik.
    const khusus = y => (y.sumber === y.topik || y.sumber === 'analisa' ? 0 : 1) + (y.perintah ? 0 : 1);
    const urut = [...L].sort((a, b) => URUT_LV.indexOf(a.level) - URUT_LV.indexOf(b.level) || b.dampak - a.dampak || khusus(a) - khusus(b)), [x, ...lain] = urut;
    const unik = [...new Set(lain.map(y => y.judul))].filter(j => j !== x.judul);
    sisa.push(!unik.length ? x : { ...x, judul: `${x.judul} Terkait: ${unik.slice(0, 3).join(' · ')}${unik.length > 3 ? ` (+${unik.length - 3} lagi)` : ''}`,
      dampak: x.dampak + Math.min(1, unik.length * 0.5), tenggat: tenggatAwal(L), izin: L.some(y => y.izin), perintah: x.perintah || lain.find(y => y.perintah)?.perintah || null, menu: x.menu || lain.find(y => y.menu)?.menu || null });
  }
  return sisa;
}
// Aksi sepola (beda nama produk/angka saja, mis. 8× "Stok 0 tapi live") digabung jadi satu aksi; dampak naik ≤ +2.
function gabung(list) {
  const grup = new Map();
  for (const x of list) {
    const kk = [x.tingkat, x.level, x.sumber, x.perintah, x.judul.replace(/"[^"]*"/g, '"…"').replace(/\d[\d.,]*/g, '#')].join('|');
    grup.has(kk) ? grup.get(kk).push(x) : grup.set(kk, [x]);
  }
  return [...grup.values()].map(([x, ...lain]) => (!lain.length ? x : { ...x, dampak: x.dampak + Math.min(2, lain.length * 0.5),
    judul: `${x.judul} (+${lain.length} serupa: ${lain.slice(0, 3).map(y => (y.judul.match(/"([^"]*)"/) || [, y.judul.slice(0, 40)])[1]).join('; ')}${lain.length > 3 ? '; …' : ''})`,
    tenggat: tenggatAwal([x, ...lain]) }));
}
// Disematkan (tahap nol) dulu, lalu MERAH (lintas tingkat), urutan tingkat, skor turun. Teks kembar dari dua kolektor disatukan.
function urutkan(list, sekarang) {
  const lihat = new Set(), merah = x => (x.level === 'MERAH' ? 0 : 1);
  const tanya = x => (!x.bentrok_kampanye ? x : { ...x, judul: `Tanya dulu: ikut kampanye ≤30 hari (${x.bentrok_kampanye} sesi)? ${x.judul} Bila SKU ini akan dinominasikan, JANGAN naikkan dulu (patokan harga rata-rata/terendah 30 hari, edu 17516/28075; cek: kampanye.js guard); bila tidak ikut, naikkan.` });
  return gabung(gabungTopik(gabungItem(list).map(tanya))).map(x => ({ ...x, skor: skor(x, sekarang) }))
    .filter(x => { const kk = x.tingkat + '|' + x.judul.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return lihat.has(kk) ? false : lihat.add(kk); })
    .sort((a, b) => (b.sematkan || 0) - (a.sematkan || 0) || merah(a) - merah(b) || TINGKAT.indexOf(a.tingkat) - TINGKAT.indexOf(b.tingkat) || b.skor - a.skor);
}

// ---------- pasca-aturan (murni): aturan lintas area ----------
const rpId = x => 'Rp' + Math.round(x || 0).toLocaleString('id-ID');
// Hari stok kosong per item: dari snapshot analisa sebelumnya (stok lama ÷ laju harian 30 hari = kapan habis). null = tidak diketahui.
function hariKosong(id, { lalu, sekarang }) {
  const o = (lalu?.produk || []).find(p => String(p.id) === String(id));
  const t0 = Date.parse(lalu?.diambil || (lalu?.tanggal ? lalu.tanggal + 'T00:00:00+07:00' : ''));
  if (!o || !Number.isFinite(t0)) return null;
  const jarak = (sekarang - t0) / 864e5;
  if (o.stok === 0) return Math.max(1, Math.floor(jarak));
  const laju = o.p30?.unit > 0 ? o.p30.unit / 30 : null;
  return laju ? Math.max(1, Math.floor(jarak - o.stok / laju)) : null;
}
function pascaAturan(out, ctx) {
  const { sekarang, kampanye30, poin, nfr, pesanan7, produk, sesi30 = [], nominasiItem = new Set() } = ctx;
  const ganti = (lama, baru) => { for (const x of lama) out.splice(out.indexOf(x), 1); if (baru) out.push(baru); };
  // 1) Stok 0 + NFR/poin aktif: bobot naik + risiko N pembatalan -> poin (references/kesehatan-akun.md §3.3: NFR >=10% = 1 poin;
  // "NFR >=10% dan >=30 pesanan" = 2 poin — ditafsirkan >=30 pesanan TIDAK terselesaikan [cek], jadi 2 poin hanya bila 10% pesanan >= 30).
  const stok0 = out.filter(x => x.jenis === 'stok0');
  if (stok0.length && ((nfr ?? 0) > 0 || (poin ?? 0) > 0)) for (const x of stok0) {
    const sudah = nfr != null && nfr >= 10;
    const n = !sudah && pesanan7 > 0 && nfr != null ? Math.max(1, Math.ceil(0.10 * pesanan7 - (nfr / 100) * pesanan7)) : null;
    const nGagal = pesanan7 > 0 ? Math.ceil(Math.max(0.10, (nfr ?? 0) / 100) * pesanan7) : null; // pesanan tak terselesaikan saat NFR menyentuh/di atas 10%
    const lbl = nGagal != null && nGagal >= 30 ? '2 poin [cek: ≥30 pesanan tak terselesaikan]' : '1 poin';
    x.dampak = 7;
    x.judul += ` Risiko: ${nfr != null ? `NFR ${String(nfr).replace('.', ',')}%` : ''}${nfr != null && poin ? ', ' : ''}${poin ? `poin aktif ${poin}` : ''} — pembatalan karena stok kosong dihitung NFR${sudah ? `; NFR sudah ≥10% → ${lbl} pada evaluasi Senin` : n != null ? `; ±${n} pembatalan lagi minggu ini → NFR ≥10% = ${lbl}` : ''}.`;
  }
  // 2) KPI penjualan turun MERAH + SKU stok 0 dengan porsi omzet 30 hari besar -> satu aksi akar masalah.
  const kpi = out.find(x => x.sumber === 'kpi' && x.level === 'MERAH' && /^Penjualan turun/.test(x.judul));
  const total30 = (produk || []).reduce((sum, p) => sum + (p.p30?.penjualan > 0 ? p.p30.penjualan : 0), 0);
  const omzet0 = stok0.reduce((sum, x) => sum + (x.penjualan_30 || 0), 0);
  if (kpi && total30 > 0 && omzet0 / total30 >= 0.2) {
    const hari = stok0.map(x => hariKosong(x.item_id, ctx)), hilang = stok0.reduce((sum, x, i) => sum + (x.penjualan_30 || 0) / 30 * (hari[i] ?? 1), 0);
    const nama = stok0.map(x => (x.judul.match(/"([^"]*)"/) || [])[1]).filter(Boolean);
    const risiko = stok0.map(x => x.judul.split(' Risiko:')[1]).find(Boolean) || '';
    const turun = kpi.turun != null ? Math.round(-kpi.turun * 100) : (kpi.judul.match(/turun (\d+)/) || [])[1];
    ganti([kpi, ...stok0], { ...stok0[0], level: 'MERAH', dampak: 8, item_id: null, jenis: 'stok0-kpi', sumber: 'kpi+analisa',
      judul: `Penjualan turun ${turun}%: ${Math.round(omzet0 / total30 * 100)}% omzet 30 hari dari SKU stok 0 (${nama.slice(0, 3).map(x => `"${x}"`).join(', ')}${nama.length > 3 ? ', …' : ''}) — tidak bisa dipesan, kehilangan penjualan ±${rpId(hilang)} (penjualan 30 hari ÷ 30 × ${hari.every(h => h != null) ? hari.join('/') : `≥${hari.map(h => h ?? 1).join('/')}`} hari kosong). Isi stok (atau arsipkan) dulu sebelum diagnosa lain.${risiko ? ' Risiko:' + risiko : ''}` });
  }
  // 3) Naik harga vs kampanye ≤30 hari (patokan harga terendah 30 hari): hanya SKU yang bentrok = ada di Nominasi Pintar aktif,
  // atau eligible untuk minimal satu sesi (stok >= stok_min sesi; stok/syarat tidak diketahui = dianggap eligible).
  // Verdict TOLAK (bersih jauh di bawah target, MERAH) tetap MERAH; hanya diberi catatan "tanya dulu". SKU lain tidak diubah.
  const stokItem = new Map((produk || []).map(p => [String(p.id), p.stok]));
  const bentrok = id => {
    if (nominasiItem.has(String(id))) return true;
    const st = stokItem.get(String(id));
    return sesi30.some(r => r.stok_min == null || st == null || st >= r.stok_min);
  };
  if (kampanye30 > 0) for (const x of out.filter(y => y.jenis === 'harga' && bentrok(y.item_id))) {
    if (x.level !== 'MERAH') { x.level = 'KUNING'; x.dampak = Math.min(x.dampak, 3); }
    x.bentrok_kampanye = kampanye30; // teks diterapkan setelah gabungItem
  }
}

// ---------- aturan (murni) ----------
// opsi.sekarang (ms). Hasil: { aksi, belum, ringkas, bekukan_kampanye }.
function aturan(D, { sekarang = Date.now() } = {}) {
  const out = [], ringkas = [], A = D.area || {}, shop = D.shop || '<id>';
  const tambah = (tingkat, lvl, judul, o = {}) => out.push({ tingkat, level: lvl, judul, biaya: o.biaya || LABEL[tingkat], nilai: o.nilai ?? null, menu: o.menu ?? null,
    perintah: o.perintah ? `node <skill>/scripts/${o.perintah.replace(/<id>/g, shop)}` : null, izin: o.izin ?? izinDari(judul), tenggat: o.tenggat ?? null,
    dampak: o.dampak ?? DAMPAK[lvl] ?? 1, yakin: (o.yakin ?? 0.9) * yakinUmur(o.umur), ongkos: o.ongkos ?? 0, usaha: o.usaha ?? 1, sumber: o.sumber ?? null, umur_hari: o.umur ?? null,
    topik: o.topik ?? topikDari(tingkat, judul), item_id: o.item_id ?? null, jenis: o.jenis ?? null, sematkan: o.sematkan ?? 0, ...(o.ekstra || {}) });
  const umur = a => umurHari(A[a]?.tanggal, sekarang);
  const coba = (a, fn) => { if (!A[a]) return; try { fn(A[a].S.data ?? A[a].S, umur(a)); } catch (e) { ringkas.push(`${a}: gagal dinilai (${e.message})`); } };
  const dariAlasan = (tingkat, al, o) => (al || []).filter(x => (x.level || x.lvl) === 'MERAH' || (x.level || x.lvl) === 'KUNING').forEach(x => tambah(tingkat, x.level || x.lvl, x.teks, o(x)));

  // KESEHATAN: poin, Star, metrik (rule 1, 10, 11). Toko Mall: seluruh alasan starGuard dibuang (rubrik Mall dinilai lib-analisa).
  const mall = !!(D.profil?.program?.mall || D.profil?.tipe_toko === 'Mall' || A.snapshots?.S?.toko?.official_shop);
  const tipe = mall ? 'Mall' : D.profil?.tipe_toko || null; // satu sumber: profil.tipe_toko (diisi analisa-toko dari API + isian user)
  let poin = null, nfr = null;
  const An = require('./lib-analisa');
  const dataArea = a => A[a] ? (A[a].S.data ?? A[a].S) : null;
  coba('kesehatan', (S, u) => {
    const K = require('./kesehatan'), r = K.ringkasKesehatan(S, { sekarang }), st = K.starGuard(S, { sekarang });
    if (mall) st.alasan = []; // starGuard = pertahanan/banding/daftar hitam Star; poin & sanksi sudah dari ringkasKesehatan
    poin = r.poin?.poin ?? null;
    nfr = r.metrik.find(m => m.kunci === 'NON_FULFILLMENT_RATE' || m.id === 3)?.nilai ?? null;
    const banding = st.alasan.some(x => /banding/i.test(x.teks)) ? st.banding?.batas : null;
    // Level ringkasan = terburuk dari Kesehatan Toko (ringkasKesehatan) dan pertahanan Star (starGuard; dibuang untuk Mall).
    const U = ['HIJAU', 'KUNING', 'MERAH'], lv = [r.level || 'HIJAU', mall ? 'HIJAU' : st.level || 'HIJAU'].sort((a, b) => U.indexOf(b) - U.indexOf(a))[0];
    ringkas.push(`Kesehatan: ${lv}, poin ${poin ?? '?'}, ${mall ? 'Mall' : st.status_star}${banding ? `, batas banding ${banding.slice(0, 16).replace('T', ' ')}` : ''}`);
    // Metrik 42/43 gagal: aksi sendiri (ganti baris generik ringkasKesehatan): 42 -> stok kosong/telat atur kirim, 43 -> alasan retur teratas.
    const gagalRetur = r.metrik.filter(m => [42, 43].includes(m.id) && m.lolos === false);
    const generik = new Set(gagalRetur.map(m => m.nama));
    dariAlasan('KESEHATAN', [...r.alasan.filter(x => ![...generik].some(n => x.teks.startsWith(n + ' '))), ...st.alasan], x => ({ menu: /banding/i.test(x.teks) ? MENU.banding : MENU.kesehatan, perintah: 'kesehatan.js star --shop <id>', sumber: 'kesehatan', umur: u,
      tenggat: /banding/i.test(x.teks) ? banding : null, usaha: 2 }));
    const R = dataArea('retur') ? require('./operasional').ringkasRetur(dataArea('retur').kasus, { sekarang }) : null;
    for (const m of gagalRetur) tambah('KESEHATAN', 'KUNING', An.metrikRetur(m, R), { menu: MENU.retur, perintah: m.id === 42 ? 'operasional.js tenggat-kirim --port <p> --shop <id>' : R ? null : 'operasional.js retur --port <p> --shop <id>', sumber: 'kesehatan', umur: u, izin: true, dampak: 4, usaha: 2, topik: 'retur-rate' });
  });
  const bekukan = poin != null && poin >= 3;
  let kampanye30 = 0, sesi30 = [];
  coba('chat', (S, u) => {
    const r = require('./kesehatan').nilaiChat(S, { sekarang });
    const pc = An.proyeksiChat(S, 70);
    ringkas.push(`Chat: dibalas ${r.dibalas_pct ?? '–'}% (agen ${r.agen_pct ?? '–'}%), belum dibalas < 12 jam ${r.belum_dibalas_bisa_diselamatkan}${pc.backlog != null ? `, backlog ${pc.backlog}` : ''}`);
    // Proyeksi dua angka: backlog (belum_dibalas.total) + chat baru berturut yang diperlukan untuk 70%.
    const proyeksi = (pc.backlog != null || pc.perlu != null) ? ` Proyeksi: backlog ${pc.backlog ?? '?'} chat belum dibalas + ${pc.perlu ?? '?'} chat baru berturut dibalas untuk 70%.` : '';
    dariAlasan('KESEHATAN', r.alasan.map(x => (/berturut/.test(x.teks) ? { ...x, teks: x.teks + proyeksi } : x)), x => ({ menu: /AI|FAQ/.test(x.teks) ? MENU.ai : MENU.chat, sumber: 'chat', umur: u, izin: true,
      perintah: r.dibalas != null ? `kesehatan.js pulih --dibalas ${r.dibalas} --total ${r.total_chat} --target ${tipe === 'Star' || tipe === 'Star+' || mall ? `70,${An.ambangTipe(mall ? 'Mall' : tipe).chat}` : '70'}` : 'kesehatan.js chat --port <p> --shop <id> --antrean' }));
  });
  coba('rating', (S, u) => {
    const r = require('./kesehatan').nilaiRating(S);
    ringkas.push(`Penilaian: ${r.bintang ?? '–'}★, buruk belum dibalas ${r.buruk_belum_dibalas}`);
    dariAlasan('KESEHATAN', r.alasan, () => ({ menu: MENU.rating, sumber: 'rating', umur: u, izin: true }));
  });
  coba('alarm', (S, u) => {
    const r = require('./insight').ringkasAlarm(S, sekarang), x = r.angka;
    ringkas.push(`Alarm: perlu dikirim ${x.perlu_dikirim ?? '–'}, Instant belum dicetak ${x.belum_dicetak ?? '–'}, retur ${x.retur ?? '–'}, produk diblokir ${x.produk_diblokir ?? '–'}`);
    dariAlasan('KESEHATAN', r.temuan, t => ({ menu: /retur|pengembalian/i.test(t.teks) ? MENU.retur : /produk/i.test(t.teks) ? '/portal/product/list/violation/banned' : MENU.pesanan, sumber: 'alarm', umur: u, yakin: 0.8 }));
    if (x.ght_tertunda > 0) tambah('SUBSIDI', 'KUNING', `${x.ght_tertunda} model menunggu keputusan Garansi Harga Terbaik: buka & baca, cek bersih vs target sebelum menerima.`,
      { menu: MENU.ght, perintah: 'kampanye.js ght --shop <id>', sumber: 'alarm', umur: u, dampak: 2 });
  });
  coba('tenggat-kirim', (S, u) => {
    const G = A.gudang?.S?.data ?? A.gudang?.S, multiGudang = G?.mwh?.is_using_mwh === true || G?.whitelist === true;
    const r = require('./operasional').nilaiTenggat(S.pesanan, { sekarang, instantBelumCetak: S.instant?.to_print_count || 0, multiGudang });
    // Tenggat aksi agregat = batas paling awal dari pesanan yang dimaksud aksi: kirim (ship_by_date) untuk terlambat/<6 jam,
    // batal otomatis untuk "< 2 jam sebelum batal", Instant = waktu pesanan + 1 jam (create_time; tanpa itu tidak ditebak).
    const minW = L => L.filter(Boolean).sort()[0] || null, k = require('./lib-kolektor');
    const idInstant = new Set(r.pesanan.filter(p => p.instant).map(p => p.order_id));
    const mulaiInstant = (Array.isArray(S.pesanan) ? S.pesanan : []).filter(p => idInstant.has(String(p.order_id)))
      .map(p => Number(p.create_time ?? p.order_create_time ?? p.waktu_pesanan)).filter(x => x > 0).map(x => (x > 1e12 ? x / 1000 : x));
    const tenggatDari = teks => /Instant/.test(teks) ? (mulaiInstant.length ? k.wib(Math.min(...mulaiInstant) + 3600) : null)
      : /batal otomatis/.test(teks) ? minW(r.pesanan.filter(p => p.level === 'MERAH').map(p => p.batas_batal))
      : /lewat batas kirim/.test(teks) ? minW(r.pesanan.filter(p => p.kategori === 'TERLAMBAT').map(p => p.batas_kirim))
      : /< 6 jam/.test(teks) ? minW(r.pesanan.filter(p => p.kategori === '<6 jam').map(p => p.batas_kirim))
      : minW(r.pesanan.map(p => p.batas_kirim ?? p.batas_batal));
    ringkas.push(`Tenggat kirim: ${r.jumlah} pesanan (${Object.entries(r.per_kategori).map(([kk, n]) => `${kk} ${n}`).join(', ') || 'kosong'})${r.per_gudang ? '; per gudang: ' + Object.entries(r.per_gudang).map(([g, v]) => `${g} ${v.level} (${v.jumlah})`).join(', ') : ''}`);
    // Pesanan TERLAMBAT (sudah dihitung LSR) = MERAH agar di atas aksi harga/margin.
    dariAlasan('KESEHATAN', r.alasan.map(x => (/lewat batas kirim/.test(x.teks) ? { ...x, level: 'MERAH' } : x)), x => ({ menu: MENU.pesanan, perintah: 'operasional.js tenggat-kirim --port <p> --shop <id>', sumber: 'tenggat-kirim', umur: u,
      tenggat: tenggatDari(x.teks), izin: true }));
  });
  coba('gudang', (G, u) => { // stok per gudang (operasional.js gudang): hanya KUNING/MERAH yang jadi aksi
    const r = require('./operasional').nilaiStokGudang(G.produk, { multi_gudang: G.mwh?.is_using_mwh === true || G.whitelist === true, alamat: G.alamat });
    if (r.multi_gudang) ringkas.push(`Gudang: Multi-Gudang aktif, ${r.jumlah_sku} SKU${r.per_gudang ? ' (' + Object.entries(r.per_gudang).map(([g, v]) => `${g}: ${v.kosong} kosong`).join(', ') + ')' : ''}`);
    dariAlasan('STOK', r.alasan, () => ({ menu: '/portal/product/list/all', perintah: 'operasional.js gudang --port <p> --shop <id>', sumber: 'gudang', umur: u, dampak: 3 }));
  });
  coba('retur', (S, u) => {
    const r = require('./operasional').ringkasRetur(S.kasus, { sekarang, aksi: S.aksi });
    dariAlasan('KESEHATAN', r.alasan, () => ({ menu: MENU.retur, sumber: 'retur', umur: u, izin: true }));
  });

  // STOK & MARGIN & listing dasar dari snapshot analisa (rule 3, 4, 9)
  let tahapToko = null, snapProduk = [];
  coba('snapshots', (S, u) => {
    const n = An.nilai(S, D.profil || null, { sekarang, chat: dataArea('chat'), kampanye: dataArea('kampanye'), retur: dataArea('retur') && require('./operasional').ringkasRetur(dataArea('retur').kasus, { sekarang }) });
    snapProduk = S.produk || [];
    const PU = require('./insight').PROMO_URL;
    for (const t of n.temuan) {
      if (t.lvl === 'INFO') continue; // alarm toko muda yang ditekan: diwakili aksi "Toko tahap …" di bawah
      const kes = /Poin penalti|Chat dibalas|Rating|pengemasan|ulasan buruk|perlu dikirim|Volume 30 hari|laju 7 hari|pemantauan Mall|syarat Mall|Tingkat Pembatalan|Tingkat Pengembalian/.test(t.teks);
      if (kes && (A.kesehatan || A.alarm || A['tenggat-kirim']) && !/Volume 30 hari|laju 7 hari|pemantauan Mall|syarat Mall/.test(t.teks)) continue; // sudah dinilai kolektor khusus (kecuali rubrik Mall)
      const ting = kes ? 'KESEHATAN' : /Stok|stok/.test(t.teks) ? 'STOK' : /Harga di bawah target/.test(t.teks) ? 'MARGIN' : 'GRATIS';
      const star = /Volume 30 hari|laju 7 hari/.test(t.teks); // rule 11: dorong pesanan lewat alat gratis dulu
      // Stok 0: tidak bisa dipesan (kehilangan penjualan) -> bobot dinaikkan agar masuk 5 besar; lebih tinggi lagi bila NFR/poin aktif.
      const stok0 = t.jenis === 'stok0';
      tambah(ting, t.lvl, star ? `${t.teks} Prioritaskan alat gratis penambah pesanan (Paket Diskon, Grosir, Broadcast) sebelum saran lain.` : t.teks, {
        menu: ting === 'STOK' || ting === 'MARGIN' ? MENU.produk : star ? PU.paket : ting === 'KESEHATAN' ? MENU.kesehatan : MENU.produk,
        perintah: ting === 'MARGIN' ? 'harga.js --profil shopee-data/<id>/profil.json' : star ? 'insight.js promo-audit --port <p> --shop <id>' : null,
        izin: ting === 'STOK' || ting === 'MARGIN' || ting === 'GRATIS', sumber: 'analisa', umur: u, dampak: stok0 ? 6 : ting === 'GRATIS' && t.lvl === 'KUNING' ? 2 : undefined, usaha: ting === 'GRATIS' ? 2 : 1,
        topik: t.topik ?? null, item_id: t.item_id ?? null, jenis: t.jenis ?? null, ekstra: { penjualan_30: t.penjualan_30 ?? null, rek: t.rek ?? null, variasi: t.variasi ?? null } });
    }
    const tanpaTarget = (D.profil?.produk || []).filter(p => p.target == null && p.harga != null).length; // baris {item_id, hpp} tambahan user bukan SKU
    if (tanpaTarget) tambah('MARGIN', 'KUNING', `${tanpaTarget} SKU belum punya target bersih di profil.json: verdict harga/promo/kampanye jadi TANYA. Minta user mengisi target & qty.`, { sumber: 'profil', dampak: 3, usaha: 2, izin: false });
    if ((S.produk || []).some(p => /susu formula/i.test(p.kategori || ''))) tambah('KESEHATAN', 'KUNING', 'Ada produk kategori susu formula: jangan ikut promo/diskon/iklan, hapus kata "PROMO" dari judul (aturan kategori).', { menu: MENU.produk, sumber: 'analisa', umur: u, izin: true });
    const th = n.tahap; tahapToko = th?.tahap ?? null;
    // Tahap nol: dua aksi toko-baru disematkan di #1-2 (di atas MERAH lain); awal/tumbuh tetap berperingkat biasa. Calon: lihat di bawah.
    const nol = th?.muda && th.tahap === 'nol';
    if (th?.muda && ['nol', 'awal', 'tumbuh'].includes(th.tahap)) tambah('GRATIS', 'KUNING', `Toko tahap ${th.tahap}: ikuti langkah ${th.rujukan} (alat gratis dulu; iklan berbayar tunggu syarat toko-baru.md §5).`, { sumber: 'analisa', umur: u, dampak: 3, usaha: 2, izin: false, sematkan: nol ? 2 : 0 });
    if (nol) tambah('GRATIS', 'KUNING', 'Pesanan pertama (toko-baru.md §3.2): Voucher Pembeli Baru/Ikuti Toko nilai kecil, Naikkan Produk 5 SKU tiap 4 jam, bagikan link toko ke kanal sendiri (tanpa spam). Cek bersih voucher dengan harga.js --voucher.', { menu: PU.ikuti_toko, sumber: 'analisa', umur: u, dampak: 3, usaha: 2, izin: true, sematkan: 1 });
    ringkas.push(`Analisa: ${(S.produk || []).length} produk, temuan ${n.temuan.length} (snapshot ${A.snapshots.tanggal})${th ? `; tahap toko ${th.tahap}` : ''}`);
  });
  // Tahap calon (profil.tahap, belum ada toko/snapshot): satu aksi konsultasi disematkan di #1.
  if (D.profil?.tahap === 'calon' && !tahapToko) {
    tahapToko = 'calon';
    tambah('GRATIS', 'KUNING', 'Calon penjual: konsultasi toko-baru.md §2 dulu (pilih kategori, hitung harga dengan harga.js, program GOX/Promo XTRA) sebelum membuka toko; belum ada data toko untuk dianalisa.', { sumber: 'profil', dampak: 3, usaha: 2, izin: false, sematkan: 2 });
  }
  coba('nominasi-pintar', (S, u) => {
    const Kp = require('./kampanye'), peta = Kp.petaSku(D.profil || { produk: [], program: {} }, A.snapshots?.S || null), r = Kp.nominasiPintar(S, peta);
    for (const b of (r.hasil || []).filter(x => x.status === 'RUGI' || x.status === 'PERIKSA'))
      tambah('MARGIN', b.status === 'RUGI' ? 'MERAH' : 'KUNING', `Nominasi Pintar ${b.key}: ${b.tanda.join('; ')}.`, { menu: MENU.nominasi, sumber: 'nominasi-pintar', umur: u, izin: true });
  });
  coba('tarif-sync', (S, u) => {
    const lama = A['tarif-sync'].lalu; const r = require('./keuangan').analisaTarif(S, lama ? { ...lama.data, tanggal: lama.tanggal } : null);
    dariAlasan('MARGIN', r.temuan.filter(t => t.lvl === 'MERAH'), () => ({ perintah: 'keuangan.js tarif-sync --port <p> --shop <id>', sumber: 'tarif-sync', umur: u, usaha: 2 }));
  });
  coba('rekon', (S, u) => {
    const r = require('./keuangan').ringkasRekon(S);
    if (r.cek) tambah('MARGIN', 'KUNING', `${r.cek} dari ${r.jumlah} pesanan selisih dengan rumus: kemungkinan tarif/komponen baru. Bekukan saran harga sampai direkonsiliasi.`, { perintah: 'keuangan.js rekon --port <p> --shop <id>', sumber: 'rekon', umur: u, usaha: 2 });
  });

  // GRATIS: alat promo kosong, KPI, diagnosis, broadcast, konten (rule 5)
  coba('promo-audit', (S, u) => {
    const I = require('./insight'), SN = A.snapshots?.S;
    const r = I.auditPromo(S, sekarang, { pesanan_30: SN?.tren?.d30?.pesanan ?? null, tahap: SN ? An.tahap(An.migrasi(SN), sekarang).tahap : D.profil?.tahap ?? null });
    r.quick_win.filter(q => q.layak !== false).forEach((q, i) => tambah('GRATIS', i < 2 ? 'KUNING' : 'INFO', `${q.alat}: ${q.alasan}.`, {
      nilai: /Paket|Promo Toko/.test(q.alat) ? 'hitung tingkat: promo-cek.js paket' : /Voucher/.test(q.alat) ? 'hitung nominal & min. belanja: promo-cek.js voucher' : null,
      menu: q.url || I.PROMO_URL.pusat, perintah: /Paket|Promo Toko/.test(q.alat) ? 'promo-cek.js paket --harga <Rp> --target <Rp> --tingkat 2:3,3:5' : /Voucher/.test(q.alat) ? 'promo-cek.js voucher --harga <Rp> --target <Rp> --nominal <Rp> --min-belanja <Rp> --port <p> --shop <id>' : null,
      izin: true, sumber: 'promo-audit', umur: u, dampak: i < 2 ? 3 : 2, usaha: 2 }));
    // Voucher/diskon yang berakhir tanpa pengganti (promo-audit) -> siapkan lanjutan.
    r.temuan.filter(t => /berakhir sejak/.test(t.teks)).forEach(t => tambah('GRATIS', t.lvl, t.teks, { menu: I.PROMO_URL.pusat, sumber: 'promo-audit', umur: u, dampak: 3, usaha: 2, izin: true }));
  });
  coba('kpi', (S, u) => {
    const r = require('./insight').analisaKpi(S, A.kpi.lalu ? (A.kpi.lalu.data ?? A.kpi.lalu) : null), x = r.kpi;
    ringkas.push(`KPI ${r.periode}: pengunjung ${x.uv ?? '–'}, pesanan ${x.pesanan ?? '–'}, penjualan Rp${Math.round(x.gmv || 0).toLocaleString('id-ID')}, konversi ${x.cr != null ? (x.cr * 100).toFixed(2) + '%' : '–'}`);
    dariAlasan('GRATIS', r.temuan, t => ({ menu: MENU.datacenter, perintah: 'insight.js diagnosis --port <p> --shop <id>', sumber: 'kpi', umur: u, usaha: 2, izin: false,
      ekstra: /^Penjualan turun/.test(t.teks) ? { turun: x.gmv_berubah } : {} }));
  });
  coba('diagnosis', (S, u) => {
    require('./insight').diagnosaProduk(S).temuan.slice(0, 3).forEach(t => tambah('GRATIS', 'KUNING', t.teks, { menu: MENU.produk, izin: true, sumber: 'diagnosis', umur: u, dampak: 2, usaha: 2 }));
  });
  coba('broadcast', (S, u) => {
    const r = require('./insight').rencanaBroadcast(S, sekarang);
    if (r.keputusan === 'SIAP') tambah('GRATIS', 'KUNING', `Chat Broadcast siap: sisa ${r.sisa_kali}×, ${r.penerima ?? '?'} penerima, konten ${r.konten.join(', ')}.`, { nilai: `jadwal ${r.jadwal_saran}`, menu: MENU.broadcast, izin: true, sumber: 'broadcast', umur: u, dampak: 3, usaha: 1 });
  });
  coba('konten', (S, u) => {
    require('./affiliate').analisaKonten(S).saran.forEach(s => tambah('GRATIS', 'INFO', s, { sumber: 'konten', umur: u, dampak: 1, usaha: 2 }));
  });

  // SUBSIDI / kampanye: tenggat ≤72 jam (rule 6, 8, 10, 13), program & free trial
  coba('kampanye', (S, u) => {
    const Kp = require('./kampanye'), lalu = A.kampanye.lalu?.data, r = Kp.tenggat(S, { sekarang: sekarang / 1000, horizon: 3, sebelumnya: lalu });
    const r30 = Kp.tenggat(S, { sekarang: sekarang / 1000, horizon: 30 });
    sesi30 = r30.rows.filter(x => x.level !== 'LEWAT'); kampanye30 = sesi30.length;
    ringkas.push(`Kampanye: tenggat ≤72 jam ${r.rows.length} (MERAH ${r.ringkas.merah}), ≤30 hari ${r30.rows.length}; undangan ${S.count?.diundang_nyata ?? '?'}, menunggu konfirmasi ${S.count?.menunggu_nyata ?? '?'}`);
    if (bekukan) return tambah('KESEHATAN', 'MERAH', `Poin penalti ${poin} ≥ 3: semua saran kampanye Shopee dibekukan (${r.rows.length} sesi ≤72 jam dilewati). Fokus perbaikan kesehatan.`, { menu: MENU.kesehatan, sumber: 'kampanye', umur: u });
    // Satu aksi per (jenis biaya × level × berisiko); sesi berisiko (Pasti Diskon/voucher puncak) default TOLAK -> dampak kecil.
    const grup = new Map();
    for (const s of r.rows.filter(x => x.level !== 'LEWAT')) {
      const jenis = s.biaya === 'BERBAYAR' ? 'BERBAYAR' : /co-fund/.test(s.biaya) ? 'SUBSIDI' : 'GRATIS', risk = /TOLAK/.test(s.aksi), kk = [jenis, s.level, risk].join('|');
      grup.has(kk) ? grup.get(kk).push(s) : grup.set(kk, [s]);
    }
    for (const [kk, L] of grup) {
      const [jenis, lv, risk] = kk.split('|'), s = L[0], berisiko = risk === 'true';
      tambah(jenis, berisiko ? 'KUNING' : lv === 'INFO' ? 'KUNING' : lv, `${L.length} sesi kampanye ${berisiko ? 'berisiko (default TOLAK) ' : ''}tutup ≤${Math.max(...L.map(x => x.sisa_jam))} jam, paling awal "${s.nama}" (${s.jenis}, ${s.sisa_jam} jam): ${berisiko ? 'ikut hanya bila guard --berisiko lolos' : 'jalankan guard per SKU, nominasikan hanya SKU IKUT'}.`, {
        biaya: jenis, nilai: [s.biaya, s.stok_min ? `stok min ${s.stok_min}` : null, ...s.catatan, L.length > 1 ? `lainnya: ${L.slice(1, 4).map(x => x.nama).join('; ')}${L.length > 4 ? '; …' : ''}` : null].filter(Boolean).join(' · '),
        menu: MENU.kampanye, perintah: `kampanye.js guard --shop <id> --sesi ${s.session_id}${berisiko ? ' --berisiko' : ''}`, izin: true, tenggat: require('./lib-kolektor').wib(s.batas),
        sumber: 'kampanye', umur: u, usaha: 2, dampak: berisiko ? 1 : undefined });
    }
    const menunggu = Number(S.count?.menunggu_nyata) || 0;
    if (menunggu) tambah('SUBSIDI', 'KUNING', `${menunggu} kampanye "Menunggu Konfirmasi": user membuka & membaca S&K sebelum batas (tanpa klik setuju dari skrip).`, { menu: MENU.kampanye, sumber: 'kampanye', umur: u, dampak: 3 });
    if (r30.rows.length) tambah('MARGIN', 'INFO', `Ada ${r30.rows.length} sesi kampanye ≤30 hari: jangan naikkan harga SKU yang akan diikutkan (patokan harga terendah 7/14/30 hari); ≤14 hari: hindari FS Toko/diskon dalam pada SKU itu.`, { perintah: 'price-ledger.js lihat --shop <id>', sumber: 'kampanye', umur: u, dampak: 2, izin: false });
  });
  coba('program', (S, u) => {
    const lama = A.program.lalu; const r = require('./keuangan').analisaProgram(S, lama ? { ...lama.data, tanggal: lama.tanggal } : null, { sekarang });
    r.temuan.filter(t => t.lvl !== 'INFO').forEach(t => tambah(/ALERT TARIF/.test(t.teks) ? 'MARGIN' : 'SUBSIDI', t.lvl, t.teks, { biaya: /ALERT TARIF/.test(t.teks) ? 'GRATIS' : 'KOMISI', menu: MENU.program, perintah: 'keuangan.js program --port <p> --shop <id>', izin: /Berhenti/.test(t.teks), sumber: 'program', umur: u }));
  });

  // PER-HASIL: affiliate
  coba('affiliate', (S, u) => {
    const r = require('./affiliate').analisaStatus(S, { sekarang }), kn = r.kinerja_30_hari;
    ringkas.push(`Affiliate 30 hari: ${kn.pesanan ?? 0} pesanan, penjualan Rp${Math.round(kn.penjualan || 0).toLocaleString('id-ID')}, komisi+PPN Rp${Math.round(kn.dipotong_est || 0).toLocaleString('id-ID')}`);
    r.peringatan.forEach(p => tambah('PER-HASIL', /Tagihan/.test(p) ? 'MERAH' : 'KUNING', p, { menu: MENU.affiliate, perintah: 'affiliate.js komisi --harga <Rp> --tarif <%> --target <Rp>', izin: true, sumber: 'affiliate', umur: u }));
    r.info.filter(i => /Belum ada produk berkomisi/.test(i)).forEach(i => tambah('PER-HASIL', 'INFO', i, { menu: MENU.affiliate, perintah: 'affiliate.js komisi --harga <Rp> --tarif <%> --target <Rp>', izin: true, sumber: 'affiliate', umur: u, dampak: 2, usaha: 2 }));
  });

  // BERBAYAR: iklan (rule 7, 12)
  coba('iklan', (S, u) => {
    const I = require('./iklan'), R = I.ringkas(S, A.iklan.tanggal), jalan = R.kampanye.filter(k => ['ongoing', 'scheduled'].includes(k.state));
    const pf = I.preflight(R, I.petaBep(D.profil, null), { hariIni: A.iklan.tanggal });
    ringkas.push(`Iklan: saldo tersedia Rp${Math.round(R.saldo?.tersedia || 0).toLocaleString('id-ID')}, kampanye berjalan/terjadwal ${jalan.length}, preflight ${pf.status}`);
    if (jalan.length && !(R.saldo?.tersedia > 0)) tambah('BERBAYAR', pf.status === 'BLOKIR' ? 'MERAH' : 'KUNING', `${jalan.length} kampanye iklan berstatus berjalan dengan saldo 0: top up akan langsung menghidupkannya. Saran top up WAJIB lewat preflight + persetujuan per kampanye.`, {
      nilai: pf.blok.length ? `${pf.blok.length} kampanye harus diubah/jeda dulu` : null, menu: MENU.iklan, perintah: 'iklan.js preflight --shop <id>', izin: true, sumber: 'iklan', umur: u, usaha: 2 });
    else if (pf.status === 'BLOKIR' && jalan.length) tambah('BERBAYAR', 'MERAH', `Iklan berjalan bermasalah: ${pf.blok.slice(0, 2).join(' ')}`, { menu: MENU.iklan, perintah: 'iklan.js preflight --shop <id>', izin: true, sumber: 'iklan', umur: u });
    const hg = R.hemat_gox;
    if (hg?.tarif_iklan != null && hg.target != null && hg.tarif_iklan < hg.target && jalan.length) tambah('BERBAYAR', 'INFO', `Tarif iklan ${hg.tarif_iklan}% < ${hg.target}% (syarat potongan GOX): iklan hanya layak sebagai kunci subsidi bila ROAS ≥ BEP; keputusan user.`, { perintah: 'iklan.js hemat-gox --shop <id>', sumber: 'iklan', umur: u, dampak: 1 });
    for (const b of R.bonus_saldo.filter(b => b.kedaluwarsa && Date.parse(b.kedaluwarsa) - sekarang < 7 * 864e5 && Date.parse(b.kedaluwarsa) > sekarang))
      tambah('SUBSIDI', 'KUNING', `Bonus saldo iklan Rp${Math.round(b.jumlah).toLocaleString('id-ID')} kedaluwarsa ${b.kedaluwarsa.slice(0, 10)}: pakai hanya pada kampanye yang lolos preflight.`, { menu: MENU.iklan, tenggat: b.kedaluwarsa, sumber: 'iklan', umur: u, dampak: 2 });
  });

  // SKU di Nominasi Pintar (aktif/tidak diketahui) = akan ikut kampanye otomatis.
  const NP = dataArea('nominasi-pintar'), npMati = NP?.toggle === false || NP?.meta?.toggle === false;
  const nominasiItem = new Set((npMati ? [] : NP?.baris || NP?.rows || []).filter(r => r.aktif !== false && r.item_id != null).map(r => String(r.item_id)));
  pascaAturan(out, { sekarang, kampanye30, sesi30, nominasiItem, poin, nfr, pesanan7: A.snapshots?.S?.tren?.d7?.pesanan ?? null, produk: snapProduk, lalu: A.snapshots?.lalu || null, tanggal: A.snapshots?.tanggal || null });
  const belum = Object.keys(AREA).filter(a => !A[a]).map(a => ({ area: a, perintah: AREA[a] }));
  return { aksi: urutkan(out, sekarang), belum, ringkas, bekukan_kampanye: bekukan, tahap: tahapToko };
}

// ---------- teks ----------
function teks(o, { maks = 5 } = {}) {
  const pilih = o.aksi.slice(0, maks);
  // Label tingkat · biaya tanpa dobel (GRATIS · GRATIS -> GRATIS).
  const label = x => [...new Set([x.tingkat, x.biaya])].join(' · ') + (x.level === 'MERAH' ? ' · MERAH' : '');
  const L = pilih.map((x, i) => [`${i + 1}. **[${label(x)}]**${x.sematkan ? ' (tahap toko: kerjakan dulu)' : ''} ${x.judul}`,
    x.nilai ? `   - Nilai: ${x.nilai}` : null, x.menu ? `   - Menu SC: https://seller.shopee.co.id${x.menu.startsWith('/') ? x.menu : '/' + x.menu}` : null,
    x.perintah ? `   - Skrip: \`${x.perintah}\`` : null, x.tenggat ? `   - Tenggat: ${String(x.tenggat).slice(0, 16).replace('T', ' ')} WIB` : null,
    `   - ${x.izin ? 'Butuh izin user (aksi tulis dikerjakan user di UI, atau Claude setelah disetujui spesifik)' : 'Baca/cek saja (tanpa izin; tidak mengubah apa pun di SC)'} · skor ${x.skor}${x.umur_hari > 1 ? ` · data ${x.umur_hari} hari` : ''}`].filter(Boolean).join('\n'));
  return [...(L.length ? L : ['Tidak ada aksi dari aturan untuk data yang ada.']),
    o.aksi.length > maks ? `\n(+${o.aksi.length - maks} aksi lain: \`--maks ${o.aksi.length}\`)` : '',
    o.belum.length ? `\nData belum dikumpulkan: ${o.belum.map(b => `${b.area} (\`${b.perintah}\`)`).join(', ')}.` : ''].filter(Boolean).join('\n');
}

module.exports = { TINGKAT, LABEL, AREA, MENU, topikDari, muat, umurHari, bobotTenggat, skor, urutkan, aturan, teks, izinDari, hariKosong, pascaAturan };

if (require.main !== module) return;
const c = require('./cdp');
const a = c.args();
c.main(async () => {
  if (a.help || !a.shop || a.shop === true) return console.log('Pakai: node next-actions.js --shop <shop_id> [--maks 5] [--sekarang <ISO>] [--json]   (offline, membaca shopee-data/<shop>/)');
  const sekarang = a.sekarang && a.sekarang !== true ? Date.parse(a.sekarang) : Date.now();
  const o = aturan(muat(a.shop), { sekarang });
  console.log(a.json ? JSON.stringify(o, null, 2) : [`# Aksi berikutnya (toko #${a.shop})`, '', ...o.ringkas.map(s => '- ' + s), '', teks(o, { maks: Number(a.maks) || 5 })].join('\n'));
  if (o.aksi.some(x => x.level === 'MERAH')) process.exitCode = 2;
});
