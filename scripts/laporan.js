#!/usr/bin/env node
// Laporan berkala: jalankan kolektor baca-saja (proses anak, satu per area, jeda >= 3 dtk) lalu next-actions.js
// atas snapshot terbaru. Ritme & isi: references/ritme-kerja.md. Tidak pernah memanggil endpoint tulis.
//   node laporan.js harian   --shop <id> --port <p> [--offline] [--hanya a,b] [--lewati a,b] [--maks-request 150] [--maks 5]
//   node laporan.js mingguan --shop <id> --port <p> ...      (+ analisa, kpi 7 hari, diagnosis, promo, rating, kata kunci, pesaing, program, affiliate, retur, iklan mingguan)
//   node laporan.js bulanan  --shop <id> --port <p> ...      (+ rekon penghasilan, tarif-sync, pola kampanye, konversi affiliate, konten)
//   node laporan.js agenda   --shop <id> [--hari 7]          (offline: tenggat & ritme)
// --offline = pakai snapshot yang ada saja. Laporan ditulis ke shopee-data/<shop>/laporan/; --tanpa-tulis = cetak saja (uji/eval).
// --sekarang <ISO> = satu jam acuan untuk seluruh laporan (agenda, umur data, tenggat). --json = cetak JSON.
// Exit: 0 OK · 2 ada aksi MERAH · 3/4/5 kolektor berhenti (sesi/captcha, toko salah, rate limit) · 1 error.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const NA = require('./next-actions');

const JEDA = 3000;
// [id, perintah (relatif scripts/), opsi]. offline: tanpa browser. syarat: nama fungsi di SYARAT. id = nama area snapshot bila ada.
const HARIAN = [
  ['alarm', 'insight.js alarm'], ['tenggat-kirim', 'operasional.js tenggat-kirim'], ['kesehatan', 'kesehatan.js snapshot'], ['chat', 'kesehatan.js chat'],
  ['kampanye', 'kampanye.js kolektor'], ['iklan', 'iklan.js snapshot', { syarat: 'iklan' }], ['ledger', 'price-ledger.js bangun', { offline: true, syarat: 'snapshots', menulis: true }],
];
const MINGGUAN = [
  ['snapshots', 'analisa-toko.js'], ['kpi', 'insight.js kpi --periode past7days'], ['diagnosis', 'insight.js diagnosis'], ['promo-audit', 'insight.js promo-audit'],
  ['rating', 'kesehatan.js rating'], ['kata-kunci', 'insight.js kata-kunci'], ['pesaing', 'pesaing.js', { syarat: 'kata_kunci' }], ['program', 'keuangan.js program'],
  ['affiliate', 'affiliate.js status'], ['retur', 'operasional.js retur'], ['iklan-mingguan', 'iklan.js mingguan', { offline: true, syarat: 'iklan' }],
];
const BULANAN = [
  ['rekon', 'keuangan.js rekon'], ['tarif-sync', 'keuangan.js tarif-sync'], ['kampanye-pola', 'kampanye.js pola'],
  ['affiliate-konversi', 'affiliate.js konversi'], ['konten', 'affiliate.js konten'], ['ledger-lihat', 'price-ledger.js lihat', { offline: true, syarat: 'snapshots' }],
];
const LANGKAH = { harian: HARIAN, mingguan: [...HARIAN, ...MINGGUAN], bulanan: [...HARIAN, ...MINGGUAN, ...BULANAN] };
const MAKS_AKSI = { harian: 5, mingguan: 10, bulanan: 15 };

// Syarat langkah (murni terhadap D = next-actions.muat()).
const SYARAT = {
  // Iklan hanya bila ada tanda iklan: snapshot iklan dengan kampanye berjalan/terjadwal atau saldo, atau analisa mencatat saldo/biaya.
  iklan: D => {
    const S = D.area.iklan?.S?.data;
    if (S) { const R = require('./iklan').ringkas(S); return R.kampanye.some(k => ['ongoing', 'scheduled'].includes(k.state)) || R.saldo?.total > 0; }
    const ik = D.area.snapshots?.S?.iklan; return !!(ik && (ik.saldo > 0 || ik.biaya_hari_ini > 0 || ik.kampanye_aktif > 0));
  },
  snapshots: D => !!D.area.snapshots,
  kata_kunci: D => Array.isArray(D.profil?.kata_kunci) && D.profil.kata_kunci.length > 0,
};

// Rencana langkah (murni): [{id, argv, offline, lewati: alasan|null}].
function rencana(mode, D, { port, offline = false, hanya = null, lewati = [], tanpaTulis = false } = {}) {
  if (!LANGKAH[mode]) throw new Error(`Mode tidak dikenal: ${mode} (harian|mingguan|bulanan|agenda).`);
  return LANGKAH[mode].map(([id, cmd, o = {}]) => {
    const [skrip, ...sub] = cmd.split(' '), argv = [skrip, ...sub, '--shop', String(D.shop)];
    if (!o.offline) argv.push('--port', String(port));
    if (id === 'pesaing') argv.push('--keywords', (D.profil?.kata_kunci || []).slice(0, 10).join(';'));
    let alasan = null;
    if (hanya && !hanya.includes(id)) alasan = 'tidak dipilih (--hanya)';
    else if (lewati.includes(id)) alasan = '--lewati';
    else if (!o.offline && offline) alasan = 'mode --offline';
    else if (o.menulis && tanpaTulis) alasan = '--tanpa-tulis (langkah ini menulis file)';
    else if (o.syarat && !SYARAT[o.syarat](D)) alasan = { iklan: 'tidak ada tanda iklan aktif', snapshots: 'belum ada snapshot analisa', kata_kunci: 'profil.json belum punya "kata_kunci"' }[o.syarat];
    return { id, argv, offline: !!o.offline, lewati: alasan };
  });
}

const jumlahRequest = s => [...String(s).matchAll(/\((\d+) request\)/g)].reduce((n, m) => n + Number(m[1]), 0);
const STOP = { 3: 'sesi habis / captcha / browser', 4: 'toko salah / port terlarang', 5: 'rate limit (429) / batas request' };

function jalankan(argv, { cwd, timeout = 600000 } = {}) {
  return new Promise(res => {
    const p = spawn(process.execPath, [path.join(__dirname, argv[0]), ...argv.slice(1)], { cwd, env: process.env });
    let out = '', err = '';
    const t = setTimeout(() => p.kill(), timeout);
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { err += d; });
    p.on('close', code => { clearTimeout(t); res({ code: code ?? 1, out, err }); });
  });
}

// Eksekusi rencana berurutan. Exit 3/4/5 -> langkah browser sisanya dihentikan. _jalankan/_tidur untuk uji offline.
async function kumpulkan(langkah, { maksRequest = 150, cwd = process.cwd(), _jalankan = jalankan, _tidur = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  const hasil = []; let total = 0, berhenti = null, pertama = true;
  for (const L of langkah) {
    if (L.lewati) { hasil.push({ id: L.id, status: 'dilewati', catatan: L.lewati }); continue; }
    if (!L.offline && berhenti) { hasil.push({ id: L.id, status: 'dilewati', catatan: `berhenti: ${berhenti}` }); continue; }
    if (!L.offline && total >= maksRequest) { hasil.push({ id: L.id, status: 'dilewati', catatan: `batas ${maksRequest} request tercapai` }); continue; }
    if (!L.offline && !pertama) await _tidur(JEDA);
    // + 2 request tab baru & guard shop_info per kolektor (tidak ikut dihitung di "(N request)" kolektor).
    const r = await _jalankan(L.argv, { cwd }), n = jumlahRequest(r.out + r.err) + (L.offline ? 0 : 2);
    if (!L.offline) { total += n; pertama = false; }
    const galat = (r.err.match(/^ERROR: .*$/m) || [])[0];
    const ringkas = (r.out.split('\n').find(s => s.trim()) || '').replace(/^#+\s*/, '').slice(0, 160);
    if (STOP[r.code] && !L.offline) berhenti = `${L.id} exit ${r.code} (${STOP[r.code]})`;
    hasil.push({ id: L.id, status: r.code === 0 || r.code === 2 ? 'OK' : 'GAGAL', exit: r.code, request: n, catatan: galat ? galat.slice(0, 200) : ringkas, keluaran: r.out });
  }
  return { hasil, total_request: total, berhenti };
}

// ---------- agenda (murni) ----------
const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const wibTgl = ms => new Date(ms + 7 * 36e5).toISOString().slice(0, 10);
const iso = (tgl, jam) => `${tgl}T${jam}:00+07:00`;
// Ritme tetap (references/ritme-kerja.md §1). [cek] = jadwal belum terverifikasi resmi.
// ctx (dari konteksAgenda): tipe toko, vip (program.promo_xtra; VIP hanya untuk toko Promo XTRA), rating toko, tahap.
// Nilai null = tidak diketahui -> butir tetap ditampilkan (lebih aman daripada hilang diam-diam).
const TAHAP_BARU = ['calon', 'nol', 'awal'];
function ritme(tgl, ctx = {}) {
  const d = new Date(tgl + 'T00:00:00Z'), hari = d.getUTCDay(), tg = d.getUTCDate(), L = [];
  const keluar = () => L.map(([waktu, teks]) => ({ waktu, teks: `${HARI_ID[hari]}: ${teks}`, sumber: 'ritme' }));
  // Toko calon/nol/awal: ritme toko baru §1.6 (tanpa baseline, tanpa jadwal kampanye/Star/VIP).
  if (TAHAP_BARU.includes(ctx.tahap)) {
    if (ctx.tahap === 'calon') return keluar();
    L.push([iso(tgl, '09:30'), 'Ritme toko baru (ritme-kerja.md §1.6): operasional.js tenggat-kirim + kesehatan.js chat (≤12 jam) + 1–3 aksi toko-baru.md §3']);
    if (hari === 1) L.push([iso(tgl, '10:00'), 'analisa-toko.js (Aturan 0) → tentukan ulang tahap · audit listing (seo-listing.md §9) · voucher Pembeli Baru/Ikuti Toko masih wajar (promo-cek.js)']);
    return keluar();
  }
  L.push([iso(tgl, '09:30'), 'Laporan harian: node <skill>/scripts/laporan.js harian']);
  if (hari === 1) L.push([iso(tgl, '10:00'), 'Laporan mingguan (setelah evaluasi Kesehatan/Star Senin): laporan.js mingguan']);
  if (hari === 2) L.push([iso(tgl, '23:59'), 'Nominasi Serbu Rabu tutup [cek]']);
  // Garansi 100% Ori: syarat rating toko >4,5 (references/kategori.md §0, edu 6840).
  if (hari === 4 && !(ctx.rating != null && ctx.rating <= 4.5)) L.push([iso(tgl, '23:59'), `Batas nominasi Garansi 100% Ori (edu 6840; syarat rating >4,5${ctx.rating == null ? ' [cek rating]' : ''})`]);
  // Banding Star hanya relevan untuk toko Star/Star+ (Non-Star & Mall tidak punya status Star untuk dipertahankan).
  if (hari === 5 && !['Non-Star', 'Mall'].includes(ctx.tipe)) L.push([iso(tgl, '14:00'), 'Batas banding Star / penalti minggu ini [cek]']);
  if (tg === 1) L.push([iso(tgl, '10:00'), 'Laporan bulanan + cek perubahan tarif: laporan.js bulanan']);
  // VIP hanya untuk toko yang ikut Promo XTRA.
  if (ctx.vip !== false && tg >= 10 && tg <= 13) L.push([iso(tgl, '12:00'), 'Cek nominasi VIP Day 15 & double date bulan depan']);
  if (tg >= 20 && tg <= 23) L.push([iso(tgl, '12:00'), ctx.vip !== false ? 'Cek nominasi VIP Payday 25 & Co-Fund (H-2)' : 'Cek nominasi Payday 25 & Co-Fund (H-2)']);
  return keluar();
}
// Konteks agenda dari profil + snapshot terbaru (murni).
function konteksAgenda(D, sekarang = Date.now()) {
  const A = D.area || {}, P = D.profil || {}, SN = A.snapshots?.S;
  const tipe = P.program?.mall === true ? 'Mall' : P.tipe_toko || null;
  const vip = typeof P.program?.promo_xtra === 'boolean' ? P.program.promo_xtra : null;
  const rtSnap = SN?.kesehatan && !SN.kesehatan._error && SN.kesehatan.rating > 0 ? SN.kesehatan.rating : null;
  const rtArea = Number((A.rating?.S?.data ?? A.rating?.S)?.bintang) || null;
  let tahap = P.tahap === 'calon' ? 'calon' : null;
  if (!tahap && SN) { try { const An = require('./lib-analisa'); tahap = An.tahap(An.migrasi(SN), sekarang).tahap; } catch { tahap = null; } }
  return { tipe, vip, rating: rtSnap ?? rtArea, tahap };
}
function agenda(D, { sekarang = Date.now(), hari = 7 } = {}) {
  const A = D.area || {}, L = [], akhir = sekarang + hari * 864e5, k = require('./lib-kolektor');
  const masuk = w => w && Date.parse(w) >= sekarang - 36e5 && Date.parse(w) <= akhir;
  const ctx = konteksAgenda(D, sekarang);
  for (let i = 0; i < hari; i++) L.push(...ritme(wibTgl(sekarang + i * 864e5), ctx));
  if (A.kampanye) {
    const T = require('./kampanye').tenggat(A.kampanye.S.data, { sekarang: sekarang / 1000, horizon: hari }), perHari = {};
    for (const r of T.rows.filter(x => x.level !== 'LEWAT')) (perHari[wibTgl(r.batas * 1000)] ||= []).push(r);
    for (const [tgl, rows] of Object.entries(perHari)) {
      const awal = rows.reduce((a, b) => (b.batas < a.batas ? b : a));
      L.push({ waktu: k.wib(awal.batas), teks: `${rows.length} sesi kampanye tutup (paling awal "${awal.nama}", ${awal.jenis}${rows.some(r => /co-fund/.test(r.biaya)) ? '; ada Co-Fund' : ''}): kampanye.js guard`, sumber: 'kampanye' });
    }
  }
  if (A.kesehatan) {
    const K = require('./kesehatan'), st = K.starGuard(A.kesehatan.S.data, { sekarang }), r = K.ringkasKesehatan(A.kesehatan.S.data, { sekarang });
    // Toko Mall & toko baru (calon/nol/awal, ritme §1.6): tanpa agenda Star.
    const mall = D.profil?.tipe_toko === 'Mall' || D.profil?.program?.mall === true || TAHAP_BARU.includes(ctx.tahap);
    if (!mall && masuk(st.evaluasi_berikut)) L.push({ waktu: st.evaluasi_berikut, teks: 'Evaluasi Star berikutnya', sumber: 'kesehatan' });
    if (!mall && st.alasan.some(x => /banding/i.test(x.teks)) && masuk(st.banding?.batas)) L.push({ waktu: st.banding.batas, teks: 'Batas banding Star (hanya Chat Dibalas gagal)', sumber: 'kesehatan' });
    if (r.musim?.reset && masuk(iso(r.musim.reset, '00:00'))) L.push({ waktu: iso(r.musim.reset, '00:00'), teks: `Reset poin penalti musim (poin kini ${r.poin?.poin ?? '?'})`, sumber: 'kesehatan' });
  }
  if (A.iklan) {
    const R = require('./iklan').ringkas(A.iklan.S.data, A.iklan.tanggal);
    R.bonus_saldo.filter(b => masuk(b.kedaluwarsa)).forEach(b => L.push({ waktu: b.kedaluwarsa, teks: `Bonus saldo iklan Rp${Math.round(b.jumlah).toLocaleString('id-ID')} kedaluwarsa`, sumber: 'iklan' }));
    R.misi.filter(m => masuk(m.batas_aktivasi)).forEach(m => L.push({ waktu: m.batas_aktivasi, teks: `Batas aktivasi misi iklan ${m.jenis}`, sumber: 'iklan' }));
  }
  if (A.program) {
    const r = require('./keuangan').analisaProgram(A.program.S.data, null, { sekarang });
    r.temuan.filter(t => /\(H-\d+\)/.test(t.teks)).forEach(t => L.push({ waktu: (t.teks.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/) || [])[0]?.replace(' ', 'T') + ':00+07:00', teks: t.teks, sumber: 'program' }));
  }
  return L.filter(x => x.waktu).sort((a, b) => Date.parse(a.waktu) - Date.parse(b.waktu));
}

// ---------- nama file & laporan (murni) ----------
function mingguIso(tgl) {
  const d = new Date(tgl + 'T00:00:00Z'), h = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - h + 3);
  const th = d.getUTCFullYear(), w1 = new Date(Date.UTC(th, 0, 4));
  return `${th}-W${String(1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getUTCDay() + 6) % 7)) / 7)).padStart(2, '0')}`;
}
const namaFile = (mode, tgl) => `${mode}-${mode === 'mingguan' ? mingguIso(tgl) : mode === 'bulanan' ? tgl.slice(0, 7) : tgl}.md`;

// Waktu data terbaru di antara snapshot area (diambil, atau tanggal 00:00 WIB) -> 'YYYY-MM-DD HH:MM'.
function dataPer(D) {
  const t = Object.values(D?.area || {}).map(x => Date.parse(x.S?.diambil || (x.tanggal ? x.tanggal + 'T00:00:00+07:00' : ''))).filter(Number.isFinite);
  return t.length ? new Date(Math.max(...t) + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : null;
}
function susun(mode, { shop, sekarang, kumpul, na, ag, port, offline, maks, nama = null, per = null }) {
  const jam = new Date(sekarang + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
  const L = [`# Laporan ${mode} · toko #${shop} · ${jam} WIB`, '', `Toko: ${nama || '(nama belum ada di profil.json)'} (#${shop}) · data per ${per ? per + ' WIB' : 'belum ada snapshot'} · jam acuan ${jam} WIB (--sekarang)`, '', `Mode: ${offline ? 'offline (snapshot tersimpan)' : `live, port ${port}`}. Dibuat oleh scripts/laporan.js (baca-saja). Aksi tulis dikerjakan user / setelah izin spesifik.`];
  if (!offline && new Date(sekarang + 7 * 36e5).getUTCHours() < 9) L.push('', '> Data Business Insights kemarin baru lengkap ±09:00 WIB: KPI/tren bisa belum siap.');
  if (kumpul) {
    L.push('', `## Status pengumpulan (${kumpul.total_request} request${kumpul.berhenti ? ` · BERHENTI: ${kumpul.berhenti}` : ''})`, '', '| Langkah | Status | Exit | Request | Catatan |', '|---|---|---|---|---|');
    for (const h of kumpul.hasil) L.push(`| ${h.id} | ${h.status} | ${h.exit ?? '–'} | ${h.request ?? '–'} | ${String(h.catatan || '').replace(/\|/g, '/')} |`);
  }
  L.push('', '## Ringkasan', '', ...(na.ringkas.length ? na.ringkas.map(s => '- ' + s) : ['- Belum ada snapshot area mana pun.']));
  if (na.bekukan_kampanye) L.push('- **Poin penalti ≥ 3: saran kampanye dibekukan.**');
  L.push('', `## Aksi prioritas (maks ${maks}; MERAH dulu, lalu KESEHATAN > STOK > MARGIN > GRATIS > SUBSIDI > PER-HASIL > BERBAYAR)`, '', NA.teks(na, { maks }));
  const ag7 = ag.filter(x => x.sumber !== 'ritme' || mode !== 'harian');
  L.push('', `## Agenda ${mode === 'harian' ? '3' : '7'} hari`, '', ...(ag7.length ? ag7.map(x => `- ${x.waktu.slice(0, 16).replace('T', ' ')} — ${x.teks}`) : ['- Tidak ada tenggat tercatat.']));
  if (mode !== 'harian' && kumpul) for (const h of kumpul.hasil.filter(x => x.keluaran?.trim()))
    L.push('', `## Lampiran: ${h.id}`, '', ...h.keluaran.trim().split('\n').slice(0, 30), ...(h.keluaran.trim().split('\n').length > 30 ? ['(dipotong; jalankan skripnya untuk versi lengkap)'] : []));
  return L.join('\n') + '\n';
}

module.exports = { LANGKAH, SYARAT, rencana, jumlahRequest, kumpulkan, ritme, konteksAgenda, agenda, dataPer, mingguIso, namaFile, susun };

if (require.main !== module) return;
const c = require('./cdp');
const a = c.args();
const daftar = v => (v && v !== true ? String(v).split(',').map(s => s.trim()).filter(Boolean) : null);
c.main(async () => {
  const mode = a._[0];
  if (!mode || a.help) return console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).map(s => s.replace(/^\/\/ ?/, '')).join('\n'));
  if (!a.shop || a.shop === true) throw new Error('Wajib --shop <shop_id>.');
  const sekarang = a.sekarang && a.sekarang !== true ? Date.parse(a.sekarang) : Date.now(), tgl = wibTgl(sekarang);
  const offline = !!a.offline || mode === 'agenda';
  if (!offline && (!a.port || a.port === true)) throw new Error('Wajib --port <p> (atau --offline untuk snapshot tersimpan saja).');
  let D = NA.muat(a.shop), kumpul = null;
  if (mode !== 'agenda') {
    const L = rencana(mode, D, { port: a.port, offline, hanya: daftar(a.hanya), lewati: daftar(a.lewati) || [], tanpaTulis: !!a['tanpa-tulis'] });
    kumpul = await kumpulkan(L, { maksRequest: Number(a['maks-request']) || 150 });
    D = NA.muat(a.shop); // snapshot baru
  }
  const ag = agenda(D, { sekarang, hari: Number(a.hari) || (mode === 'harian' ? 3 : 7) });
  const na = NA.aturan(D, { sekarang }), maks = Number(a.maks) || MAKS_AKSI[mode] || 5;
  const nama = D.profil?.nama || D.area.snapshots?.S?.toko?.nama || null, per = dataPer(D);
  const md = mode === 'agenda' ? [`# Agenda ${Number(a.hari) || 7} hari · toko #${a.shop}`, '', `Toko: ${nama || '(nama belum ada di profil.json)'} (#${a.shop}) · data per ${per ? per + ' WIB' : 'belum ada snapshot'}`, '', ...ag.map(x => `- ${x.waktu.slice(0, 16).replace('T', ' ')} — ${x.teks}`)].join('\n') + '\n'
    : susun(mode, { shop: a.shop, sekarang, kumpul, na, ag, port: a.port, offline, maks, nama, per });
  // --tanpa-tulis: tidak menyentuh shopee-data (mis. eval/uji atas data orang lain); default tetap menulis laporan.
  const file = a['tanpa-tulis'] ? null : path.join(c.dataDir(a.shop, 'laporan'), mode === 'agenda' ? `agenda-${tgl}.md` : namaFile(mode, tgl));
  if (file) fs.writeFileSync(file, md);
  if (a.json) console.log(JSON.stringify({ file, kumpul: kumpul && { ...kumpul, hasil: kumpul.hasil.map(({ keluaran, ...h }) => h) }, aksi: na.aksi.slice(0, maks), belum: na.belum, agenda: ag }, null, 2));
  else console.log(md + (file ? `\nDisimpan: ${file}` : '\n(tidak disimpan: --tanpa-tulis)'));
  if (kumpul?.berhenti) process.exitCode = Number((kumpul.berhenti.match(/exit (\d)/) || [])[1]) || 3;
  else if (na.aksi.some(x => x.level === 'MERAH')) process.exitCode = 2;
});
