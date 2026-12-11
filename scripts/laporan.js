#!/usr/bin/env node
// Laporan berkala: jalankan kolektor baca-saja (proses anak, satu per area, jeda >= 3 dtk) lalu next-actions.js
// atas snapshot terbaru. Ritme & isi: references/ritme-kerja.md. Tidak pernah memanggil endpoint tulis.
//   node laporan.js harian   --shop <id> --port <p> [--offline] [--hanya a,b] [--lewati a,b] [--maks-request 150] [--maks 5]
//   node laporan.js mingguan --shop <id> --port <p> ...      (+ analisa, kpi 7 hari, diagnosis, promo, rating, kata kunci, pesaing, program, affiliate, retur, iklan mingguan)
//   node laporan.js bulanan  --shop <id> --port <p> ...      (+ rekon penghasilan, tarif-sync, pola kampanye, konversi affiliate, konten)
//   node laporan.js agenda   --shop <id> [--hari 7]          (offline: tenggat & ritme)
// --offline = pakai snapshot yang ada saja. Laporan ditulis ke shopee-data/<shop>/laporan/. --json = cetak JSON.
// Exit: 0 OK · 2 ada aksi MERAH · 3/4/5 kolektor berhenti (sesi/captcha, toko salah, rate limit) · 1 error.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const NA = require('./next-actions');

const JEDA = 3000;
// [id, perintah (relatif scripts/), opsi]. offline: tanpa browser. syarat: nama fungsi di SYARAT. id = nama area snapshot bila ada.
const HARIAN = [
  ['alarm', 'insight.js alarm'], ['tenggat-kirim', 'operasional.js tenggat-kirim'], ['kesehatan', 'kesehatan.js snapshot'], ['chat', 'kesehatan.js chat'],
  ['kampanye', 'kampanye.js kolektor'], ['iklan', 'iklan.js snapshot', { syarat: 'iklan' }], ['ledger', 'price-ledger.js bangun', { offline: true, syarat: 'snapshots' }],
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
function rencana(mode, D, { port, offline = false, hanya = null, lewati = [] } = {}) {
  if (!LANGKAH[mode]) throw new Error(`Mode tidak dikenal: ${mode} (harian|mingguan|bulanan|agenda).`);
  return LANGKAH[mode].map(([id, cmd, o = {}]) => {
    const [skrip, ...sub] = cmd.split(' '), argv = [skrip, ...sub, '--shop', String(D.shop)];
    if (!o.offline) argv.push('--port', String(port));
    if (id === 'pesaing') argv.push('--keywords', (D.profil?.kata_kunci || []).slice(0, 10).join(';'));
    let alasan = null;
    if (hanya && !hanya.includes(id)) alasan = 'tidak dipilih (--hanya)';
    else if (lewati.includes(id)) alasan = '--lewati';
    else if (!o.offline && offline) alasan = 'mode --offline';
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
function ritme(tgl) {
  const d = new Date(tgl + 'T00:00:00Z'), hari = d.getUTCDay(), tg = d.getUTCDate(), L = [[iso(tgl, '09:30'), 'Laporan harian: node <skill>/scripts/laporan.js harian']];
  if (hari === 1) L.push([iso(tgl, '10:00'), 'Laporan mingguan (setelah evaluasi Kesehatan/Star Senin): laporan.js mingguan']);
  if (hari === 2) L.push([iso(tgl, '23:59'), 'Nominasi Serbu Rabu tutup [cek]']);
  if (hari === 4) L.push([iso(tgl, '23:59'), 'Batas nominasi Garansi 100% Ori (edu 6840)']);
  if (hari === 5) L.push([iso(tgl, '14:00'), 'Batas banding Star / penalti minggu ini [cek]']);
  if (tg === 1) L.push([iso(tgl, '10:00'), 'Laporan bulanan + cek perubahan tarif: laporan.js bulanan']);
  if (tg >= 10 && tg <= 13) L.push([iso(tgl, '12:00'), 'Cek nominasi VIP Day 15 & double date bulan depan']);
  if (tg >= 20 && tg <= 23) L.push([iso(tgl, '12:00'), 'Cek nominasi VIP Payday 25 & Co-Fund (H-2)']);
  return L.map(([waktu, teks]) => ({ waktu, teks: `${HARI_ID[hari]}: ${teks}`, sumber: 'ritme' }));
}
function agenda(D, { sekarang = Date.now(), hari = 7 } = {}) {
  const A = D.area || {}, L = [], akhir = sekarang + hari * 864e5, k = require('./lib-kolektor');
  const masuk = w => w && Date.parse(w) >= sekarang - 36e5 && Date.parse(w) <= akhir;
  for (let i = 0; i < hari; i++) L.push(...ritme(wibTgl(sekarang + i * 864e5)));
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
    const mall = D.profil?.tipe_toko === 'Mall' || D.profil?.program?.mall === true; // toko Mall: tanpa agenda Star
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

function susun(mode, { shop, sekarang, kumpul, na, ag, port, offline, maks }) {
  const jam = new Date(sekarang + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ');
  const L = [`# Laporan ${mode} · toko #${shop} · ${jam} WIB`, '', `Mode: ${offline ? 'offline (snapshot tersimpan)' : `live, port ${port}`}. Dibuat oleh scripts/laporan.js (baca-saja). Aksi tulis dikerjakan user / setelah izin spesifik.`];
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

module.exports = { LANGKAH, SYARAT, rencana, jumlahRequest, kumpulkan, ritme, agenda, mingguIso, namaFile, susun };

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
    const L = rencana(mode, D, { port: a.port, offline, hanya: daftar(a.hanya), lewati: daftar(a.lewati) || [] });
    kumpul = await kumpulkan(L, { maksRequest: Number(a['maks-request']) || 150 });
    D = NA.muat(a.shop); // snapshot baru
  }
  const ag = agenda(D, { sekarang, hari: Number(a.hari) || (mode === 'harian' ? 3 : 7) });
  const na = NA.aturan(D, { sekarang }), maks = Number(a.maks) || MAKS_AKSI[mode] || 5;
  const md = mode === 'agenda' ? [`# Agenda ${Number(a.hari) || 7} hari · toko #${a.shop}`, '', ...ag.map(x => `- ${x.waktu.slice(0, 16).replace('T', ' ')} — ${x.teks}`)].join('\n') + '\n'
    : susun(mode, { shop: a.shop, sekarang, kumpul, na, ag, port: a.port, offline, maks });
  const file = path.join(c.dataDir(a.shop, 'laporan'), mode === 'agenda' ? `agenda-${tgl}.md` : namaFile(mode, tgl));
  fs.writeFileSync(file, md);
  if (a.json) console.log(JSON.stringify({ file, kumpul: kumpul && { ...kumpul, hasil: kumpul.hasil.map(({ keluaran, ...h }) => h) }, aksi: na.aksi.slice(0, maks), belum: na.belum, agenda: ag }, null, 2));
  else console.log(md + `\nDisimpan: ${file}`);
  if (kumpul?.berhenti) process.exitCode = Number((kumpul.berhenti.match(/exit (\d)/) || [])[1]) || 3;
  else if (na.aksi.some(x => x.level === 'MERAH')) process.exitCode = 2;
});
