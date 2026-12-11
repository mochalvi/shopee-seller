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
const TULIS = /\b(balas|banding|arsip|hapus|ubah|perbaiki|aktifkan|naikkan|isi stok|restok|nominasi|daftar|top up|jeda|pasang|kirim|cetak|buat|tambah|proses)/i;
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
// Aksi sepola (beda nama produk/angka saja, mis. 8× "Stok 0 tapi live") digabung jadi satu aksi; dampak naik ≤ +2.
function gabung(list) {
  const grup = new Map();
  for (const x of list) {
    const kk = [x.tingkat, x.level, x.sumber, x.perintah, x.judul.replace(/"[^"]*"/g, '"…"').replace(/\d[\d.,]*/g, '#')].join('|');
    grup.has(kk) ? grup.get(kk).push(x) : grup.set(kk, [x]);
  }
  return [...grup.values()].map(([x, ...lain]) => (!lain.length ? x : { ...x, dampak: x.dampak + Math.min(2, lain.length * 0.5),
    judul: `${x.judul} (+${lain.length} serupa: ${lain.slice(0, 3).map(y => (y.judul.match(/"([^"]*)"/) || [, y.judul.slice(0, 40)])[1]).join('; ')}${lain.length > 3 ? '; …' : ''})`,
    tenggat: [x, ...lain].map(y => y.tenggat).filter(Boolean).sort()[0] ?? null }));
}
// MERAH dulu (lintas tingkat), lalu urutan tingkat, lalu skor turun. Teks kembar dari dua kolektor disatukan.
function urutkan(list, sekarang) {
  const lihat = new Set(), merah = x => (x.level === 'MERAH' ? 0 : 1);
  return gabung(list).map(x => ({ ...x, skor: skor(x, sekarang) }))
    .filter(x => { const kk = x.tingkat + '|' + x.judul.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); return lihat.has(kk) ? false : lihat.add(kk); })
    .sort((a, b) => merah(a) - merah(b) || TINGKAT.indexOf(a.tingkat) - TINGKAT.indexOf(b.tingkat) || b.skor - a.skor);
}

// ---------- aturan (murni) ----------
// opsi.sekarang (ms). Hasil: { aksi, belum, ringkas, bekukan_kampanye }.
function aturan(D, { sekarang = Date.now() } = {}) {
  const out = [], ringkas = [], A = D.area || {}, shop = D.shop || '<id>';
  const tambah = (tingkat, lvl, judul, o = {}) => out.push({ tingkat, level: lvl, judul, biaya: o.biaya || LABEL[tingkat], nilai: o.nilai ?? null, menu: o.menu ?? null,
    perintah: o.perintah ? `node <skill>/scripts/${o.perintah.replace(/<id>/g, shop)}` : null, izin: o.izin ?? TULIS.test(judul), tenggat: o.tenggat ?? null,
    dampak: o.dampak ?? DAMPAK[lvl] ?? 1, yakin: (o.yakin ?? 0.9) * yakinUmur(o.umur), ongkos: o.ongkos ?? 0, usaha: o.usaha ?? 1, sumber: o.sumber ?? null, umur_hari: o.umur ?? null });
  const umur = a => umurHari(A[a]?.tanggal, sekarang);
  const coba = (a, fn) => { if (!A[a]) return; try { fn(A[a].S.data ?? A[a].S, umur(a)); } catch (e) { ringkas.push(`${a}: gagal dinilai (${e.message})`); } };
  const dariAlasan = (tingkat, al, o) => (al || []).filter(x => (x.level || x.lvl) === 'MERAH' || (x.level || x.lvl) === 'KUNING').forEach(x => tambah(tingkat, x.level || x.lvl, x.teks, o(x)));

  // KESEHATAN: poin, Star, metrik (rule 1, 10, 11). Toko Mall: seluruh alasan starGuard dibuang (rubrik Mall dinilai lib-analisa).
  const mall = !!(D.profil?.program?.mall || D.profil?.tipe_toko === 'Mall' || A.snapshots?.S?.toko?.official_shop);
  let poin = null;
  coba('kesehatan', (S, u) => {
    const K = require('./kesehatan'), r = K.ringkasKesehatan(S, { sekarang }), st = K.starGuard(S, { sekarang });
    if (mall) st.alasan = []; // starGuard = pertahanan/banding/daftar hitam Star; poin & sanksi sudah dari ringkasKesehatan
    poin = r.poin?.poin ?? null;
    const banding = st.alasan.some(x => /banding/i.test(x.teks)) ? st.banding?.batas : null;
    ringkas.push(`Kesehatan: ${r.level || 'HIJAU'}, poin ${poin ?? '?'}, ${mall ? 'Mall' : st.status_star}${banding ? `, batas banding ${banding.slice(0, 16).replace('T', ' ')}` : ''}`);
    dariAlasan('KESEHATAN', [...r.alasan, ...st.alasan], x => ({ menu: /banding/i.test(x.teks) ? MENU.banding : MENU.kesehatan, perintah: 'kesehatan.js star --shop <id>', sumber: 'kesehatan', umur: u,
      tenggat: /banding/i.test(x.teks) ? banding : null, usaha: 2 }));
  });
  const bekukan = poin != null && poin >= 3;
  coba('chat', (S, u) => {
    const r = require('./kesehatan').nilaiChat(S, { sekarang });
    ringkas.push(`Chat: dibalas ${r.dibalas_pct ?? '–'}% (agen ${r.agen_pct ?? '–'}%), belum dibalas < 12 jam ${r.belum_dibalas_bisa_diselamatkan}`);
    dariAlasan('KESEHATAN', r.alasan, x => ({ menu: /AI|FAQ/.test(x.teks) ? MENU.ai : MENU.chat, sumber: 'chat', umur: u, izin: true,
      perintah: r.dibalas != null ? `kesehatan.js pulih --dibalas ${r.dibalas} --total ${r.total_chat}` : 'kesehatan.js chat --port <p> --shop <id> --antrean' }));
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
    const awal = r.pesanan.map(p => p.batas_batal).filter(Boolean).sort()[0] || null;
    ringkas.push(`Tenggat kirim: ${r.jumlah} pesanan (${Object.entries(r.per_kategori).map(([kk, n]) => `${kk} ${n}`).join(', ') || 'kosong'})${r.per_gudang ? '; per gudang: ' + Object.entries(r.per_gudang).map(([g, v]) => `${g} ${v.level} (${v.jumlah})`).join(', ') : ''}`);
    dariAlasan('KESEHATAN', r.alasan, () => ({ menu: MENU.pesanan, perintah: 'operasional.js tenggat-kirim --port <p> --shop <id>', sumber: 'tenggat-kirim', umur: u, tenggat: awal }));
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
  coba('snapshots', (S, u) => {
    const An = require('./lib-analisa'), n = An.nilai(S, D.profil || null, { sekarang });
    for (const t of n.temuan) {
      if (t.lvl === 'INFO') continue; // alarm toko muda yang ditekan: diwakili aksi "Toko tahap …" di bawah
      const kes = /Poin penalti|Chat dibalas|Rating|pengemasan|ulasan buruk|perlu dikirim|Volume 30 hari|laju 7 hari|pemantauan Mall|syarat Mall/.test(t.teks);
      if (kes && (A.kesehatan || A.alarm || A['tenggat-kirim']) && !/Volume 30 hari|laju 7 hari|pemantauan Mall|syarat Mall/.test(t.teks)) continue; // sudah dinilai kolektor khusus (kecuali rubrik Mall)
      const ting = kes ? 'KESEHATAN' : /Stok|stok/.test(t.teks) ? 'STOK' : /Harga di bawah target/.test(t.teks) ? 'MARGIN' : 'GRATIS';
      const star = /Volume 30 hari|laju 7 hari/.test(t.teks); // rule 11: dorong pesanan lewat alat gratis dulu
      tambah(ting, t.lvl, star ? `${t.teks} Prioritaskan alat gratis penambah pesanan (Paket Diskon, Grosir, Broadcast) sebelum saran lain.` : t.teks, {
        menu: ting === 'STOK' || ting === 'MARGIN' ? MENU.produk : star ? MENU.promo : ting === 'KESEHATAN' ? MENU.kesehatan : MENU.produk,
        perintah: ting === 'MARGIN' ? 'harga.js --profil shopee-data/<id>/profil.json' : star ? 'insight.js promo-audit --port <p> --shop <id>' : null,
        izin: ting === 'STOK' || ting === 'MARGIN' || ting === 'GRATIS', sumber: 'analisa', umur: u, dampak: ting === 'GRATIS' && t.lvl === 'KUNING' ? 2 : undefined, usaha: ting === 'GRATIS' ? 2 : 1 });
    }
    const tanpaTarget = (D.profil?.produk || []).filter(p => p.target == null && p.harga != null).length; // baris {item_id, hpp} tambahan user bukan SKU
    if (tanpaTarget) tambah('MARGIN', 'KUNING', `${tanpaTarget} SKU belum punya target bersih di profil.json: verdict harga/promo/kampanye jadi TANYA. Minta user mengisi target & qty.`, { sumber: 'profil', dampak: 3, usaha: 2 });
    if ((S.produk || []).some(p => /susu formula/i.test(p.kategori || ''))) tambah('KESEHATAN', 'KUNING', 'Ada produk kategori susu formula: jangan ikut promo/diskon/iklan, hapus kata "PROMO" dari judul (aturan kategori).', { menu: MENU.produk, sumber: 'analisa', umur: u, izin: true });
    const th = n.tahap;
    if (th?.muda && ['nol', 'awal', 'tumbuh'].includes(th.tahap)) tambah('GRATIS', 'KUNING', `Toko tahap ${th.tahap}: ikuti langkah ${th.rujukan} (alat gratis dulu; iklan berbayar tunggu syarat toko-baru.md §5).`, { sumber: 'analisa', umur: u, dampak: 3, usaha: 2, izin: false });
    ringkas.push(`Analisa: ${(S.produk || []).length} produk, temuan ${n.temuan.length} (snapshot ${A.snapshots.tanggal})${th ? `; tahap toko ${th.tahap}` : ''}`);
  });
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
    const r = require('./insight').auditPromo(S, sekarang);
    r.quick_win.filter(q => q.layak !== false).forEach((q, i) => tambah('GRATIS', i < 2 ? 'KUNING' : 'INFO', `${q.alat}: ${q.alasan}.`, {
      nilai: /Paket|Promo Toko/.test(q.alat) ? 'hitung tingkat: promo-cek.js paket' : /Voucher/.test(q.alat) ? 'hitung nominal & min. belanja: promo-cek.js voucher' : null,
      menu: q.url, perintah: /Paket|Promo Toko/.test(q.alat) ? 'promo-cek.js paket --harga <Rp> --target <Rp> --tingkat 2:3,3:5' : /Voucher/.test(q.alat) ? 'promo-cek.js voucher --harga <Rp> --target <Rp> --nominal <Rp> --min-belanja <Rp> --port <p> --shop <id>' : null,
      izin: true, sumber: 'promo-audit', umur: u, dampak: i < 2 ? 3 : 2, usaha: 2 }));
  });
  coba('kpi', (S, u) => {
    const r = require('./insight').analisaKpi(S), x = r.kpi;
    ringkas.push(`KPI ${r.periode}: pengunjung ${x.uv ?? '–'}, pesanan ${x.pesanan ?? '–'}, penjualan Rp${Math.round(x.gmv || 0).toLocaleString('id-ID')}, konversi ${x.cr != null ? (x.cr * 100).toFixed(2) + '%' : '–'}`);
    dariAlasan('GRATIS', r.temuan, () => ({ menu: MENU.datacenter, perintah: 'insight.js diagnosis --port <p> --shop <id>', sumber: 'kpi', umur: u, usaha: 2 }));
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
    if (r30.rows.length) tambah('MARGIN', 'INFO', `Ada ${r30.rows.length} sesi kampanye ≤30 hari: jangan naikkan harga SKU yang akan diikutkan (patokan harga terendah 7/14/30 hari); ≤14 hari: hindari FS Toko/diskon dalam pada SKU itu.`, { perintah: 'price-ledger.js lihat --shop <id>', sumber: 'kampanye', umur: u, dampak: 2 });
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

  const belum = Object.keys(AREA).filter(a => !A[a]).map(a => ({ area: a, perintah: AREA[a] }));
  return { aksi: urutkan(out, sekarang), belum, ringkas, bekukan_kampanye: bekukan };
}

// ---------- teks ----------
function teks(o, { maks = 5 } = {}) {
  const pilih = o.aksi.slice(0, maks);
  const L = pilih.map((x, i) => [`${i + 1}. **[${x.tingkat} · ${x.biaya}${x.level === 'MERAH' ? ' · MERAH' : ''}]** ${x.judul}`,
    x.nilai ? `   - Nilai: ${x.nilai}` : null, x.menu ? `   - Menu SC: https://seller.shopee.co.id${x.menu.startsWith('/') ? x.menu : '/' + x.menu}` : null,
    x.perintah ? `   - Skrip: \`${x.perintah}\`` : null, x.tenggat ? `   - Tenggat: ${String(x.tenggat).slice(0, 16).replace('T', ' ')} WIB` : null,
    `   - ${x.izin ? 'Butuh izin user (aksi tulis dikerjakan user di UI, atau Claude setelah disetujui spesifik)' : 'Tanpa izin (baca/cek saja)'} · skor ${x.skor}${x.umur_hari > 1 ? ` · data ${x.umur_hari} hari` : ''}`].filter(Boolean).join('\n'));
  return [...(L.length ? L : ['Tidak ada aksi dari aturan untuk data yang ada.']),
    o.aksi.length > maks ? `\n(+${o.aksi.length - maks} aksi lain: \`--maks ${o.aksi.length}\`)` : '',
    o.belum.length ? `\nData belum dikumpulkan: ${o.belum.map(b => `${b.area} (\`${b.perintah}\`)`).join(', ')}.` : ''].filter(Boolean).join('\n');
}

module.exports = { TINGKAT, LABEL, AREA, MENU, muat, umurHari, bobotTenggat, skor, urutkan, aturan, teks };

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
