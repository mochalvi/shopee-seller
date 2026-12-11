#!/usr/bin/env node
// Ledger harga per model (item:model) dari snapshot produk harian analisa-toko (+ harga pesanan bila ada).
// Patokan kampanye dihitung SENDIRI karena server hanya memberi teks "Sesi ini memiliki pengecekan harga"
// (rule `pricing_application__`, eksplorasi 10-12-2026): low7/low14/low30 = harga terendah N hari terakhir,
// avg30 = rata-rata harian 30 hari (harga dibawa maju sampai berubah). Rujukan: references/kampanye-subsidi.md §2.
//   node price-ledger.js bangun --shop <id> [--pesanan <file.json>]    -> shopee-data/<shop>/ledger/harga.json
//   node price-ledger.js lihat  --shop <id> [--item <item_id>] [--tanggal YYYY-MM-DD] [--json]
//   node price-ledger.js dampak --shop <id> --model <item:model> --harga <Rp> --mulai <tgl> --akhir <tgl> --pada <tgl kampanye>
// File pesanan (opsional, dibuat user/kolektor lain): [{ "tanggal": "YYYY-MM-DD", "item_id": 1, "model_id": 2, "harga": 9999 }]
// (harga satuan setelah diskon penjual; data pembeli tidak dibutuhkan dan tidak disimpan).
const fs = require('fs');
const path = require('path');

const HARI = 864e5;
const JENDELA = { low7: 7, low14: 14, low30: 30, avg30: 30 };
const tglTambah = (t, n) => new Date(Date.parse(t + 'T00:00:00Z') + n * HARI).toISOString().slice(0, 10);
const kunci = (item, model) => `${item}:${model ?? ''}`;

// Snapshot analisa-toko -> observasi harga efektif (harga promo bila aktif & lebih rendah).
function dariSnapshot(S) {
  const out = [];
  for (const p of S?.produk || []) for (const m of p.models || []) {
    const normal = Number(m.harga) || 0, promo = Number(m.harga_promo) || 0;
    if (normal > 0) out.push({ tanggal: S.tanggal, key: kunci(p.id, m.id), harga: promo > 0 && promo < normal ? promo : normal, normal, sumber: 'snapshot' });
  }
  return out;
}
const dariPesanan = list => (list || []).filter(o => o.tanggal && Number(o.harga) > 0)
  .map(o => ({ tanggal: String(o.tanggal).slice(0, 10), key: kunci(o.item_id, o.model_id), harga: Number(o.harga), sumber: 'pesanan' }));

// Gabung observasi (+ ledger lama) -> { key: [{t, h, n}] } urut tanggal; per hari ambil harga TERENDAH (konservatif).
function bangun(obs, lama = {}) {
  const m = new Map();
  const put = (key, t, h, n) => {
    const per = m.get(key) || m.set(key, new Map()).get(key), x = per.get(t);
    per.set(t, { t, h: x ? Math.min(x.h, h) : h, n: n ?? x?.n ?? null });
  };
  for (const [key, rows] of Object.entries(lama)) for (const r of rows) put(key, r.t, r.h, r.n);
  for (const o of obs) put(o.key, o.tanggal, o.harga, o.normal);
  return Object.fromEntries([...m].map(([key, per]) => [key, [...per.values()].sort((a, b) => (a.t < b.t ? -1 : 1))]));
}

// Harga harian [dari..sampai] dengan harga dibawa maju; null sebelum observasi pertama.
function harian(riwayat, dari, sampai) {
  const out = [];
  let i = 0, kini = null;
  for (let t = dari; t <= sampai; t = tglTambah(t, 1)) {
    while (i < riwayat.length && riwayat[i].t <= t) kini = riwayat[i++].h;
    out.push({ t, h: kini });
  }
  return out;
}

// Patokan pada `tanggal` (jendela N hari berakhir di tanggal itu). lengkap = semua hari jendela punya harga.
function patokan(riwayat, tanggal) {
  const o = { tanggal, mulai_data: riwayat?.[0]?.t ?? null };
  if (!riwayat?.length) return { ...o, low7: null, low14: null, low30: null, avg30: null, hari_data: 0, lengkap: {} };
  const d30 = harian(riwayat, tglTambah(tanggal, -29), tanggal), ada = d => d.filter(x => x.h != null);
  const lengkap = {};
  for (const [nama, n] of Object.entries(JENDELA)) {
    const w = ada(d30.slice(-n));
    o[nama] = !w.length ? null : nama === 'avg30' ? Math.round(w.reduce((s, x) => s + x.h, 0) / w.length) : Math.min(...w.map(x => x.h));
    lengkap[nama] = w.length === n;
  }
  return { ...o, hari_data: ada(d30).length, lengkap };
}

// Simulasi promo harga `harga` pada [mulai..akhir]: patokan pada `pada` sebelum vs sesudah. Alarm bila ada yang turun.
function dampak(riwayat, { harga, mulai, akhir, pada }) {
  const sebelum = patokan(riwayat, pada);
  const tambah = [];
  for (let t = mulai; t <= akhir; t = tglTambah(t, 1)) tambah.push({ t, h: harga });
  // Setelah promo, harga kembali ke harga terakhir sebelum promo (dibawa maju), jadi sisipkan titik balik.
  const balik = harian(riwayat, tglTambah(akhir, 1), tglTambah(akhir, 1))[0];
  const sim = bangun([], { x: [...riwayat, ...tambah, ...(balik.h != null ? [balik] : [])].map(r => ({ ...r })) }).x;
  const sesudah = patokan(sim, pada);
  const turun = Object.keys(JENDELA).filter(k => sebelum[k] != null && sesudah[k] != null && sesudah[k] < sebelum[k])
    .map(k => ({ patokan: k, sebelum: sebelum[k], sesudah: sesudah[k] }));
  return { sebelum, sesudah, turun, alarm: turun.length ? `Promo ini menurunkan patokan kampanye berikutnya (${pada}): ` + turun.map(x => `${x.patokan} ${x.sebelum} -> ${x.sesudah}`).join(', ') : null };
}

// I/O ringan untuk pemakai lain (kampanye.js).
const fileLedger = shop => path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(shop), 'ledger', 'harga.json');
function muat(shop) {
  const f = fileLedger(shop);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).model || {} : null;
}

module.exports = { JENDELA, tglTambah, kunci, dariSnapshot, dariPesanan, bangun, harian, patokan, dampak, fileLedger, muat };

// ================= CLI =================
if (require.main !== module) return;
const c = require('./cdp');
const a = c.args();
const tglWib = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const tgl = v => (v && v !== true ? require('./fees').tanggalIso(v) : null);

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help || !a.shop) { const L = fs.readFileSync(__filename, "utf8").split("\n"); return console.log(L.slice(1, L.findIndex((l, i) => i && !l.startsWith("//"))).map(l => l.slice(3)).join("\n")); }
  if (cmd === 'bangun') {
    const dir = path.join(c.dataDir(a.shop), 'snapshots');
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x)).sort() : [];
    const obs = files.flatMap(x => { try { return dariSnapshot(JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8'))); } catch { return []; } });
    if (a.pesanan && a.pesanan !== true) obs.push(...dariPesanan(JSON.parse(fs.readFileSync(path.resolve(a.pesanan), 'utf8'))));
    const model = bangun(obs, muat(a.shop) || {}), f = fileLedger(a.shop);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify({ schema_version: 1, diperbarui: tglWib(), sumber: `${files.length} snapshot${a.pesanan ? ' + pesanan' : ''}`, model }, null, 1) + '\n');
    const hari = new Set(obs.map(o => o.tanggal)).size;
    console.log(`Ledger: ${f} · ${Object.keys(model).length} model · ${hari} hari ber-snapshot.${hari < 30 ? ` Patokan 30 hari belum lengkap (${hari}/30 hari): guard kampanye memakai batas atas sementara harga − 1 (rugi = TOLAK, selain itu TANYA) [cek].` : ''}`);
    return;
  }
  const L = muat(a.shop);
  if (!L) throw new Error(`Ledger belum ada. Jalankan: node price-ledger.js bangun --shop ${a.shop}`);
  if (cmd === 'lihat') {
    const t = tgl(a.tanggal) || tglWib();
    const rows = Object.entries(L).filter(([k]) => !a.item || k.startsWith(a.item + ':')).map(([k, r]) => ({ model: k, ...patokan(r, t) }));
    if (a.json) return console.log(JSON.stringify(rows, null, 2));
    console.log(`Patokan per ${t} (* = jendela belum lengkap)\n| model | low7 | low14 | low30 | avg30 | hari data |\n|---|---|---|---|---|---|`);
    for (const r of rows) console.log(`| ${r.model} | ${['low7', 'low14', 'low30', 'avg30'].map(k => (r[k] ?? '–') + (r.lengkap[k] ? '' : '*')).join(' | ')} | ${r.hari_data} |`);
    return;
  }
  if (cmd === 'dampak') {
    const kurang = ['model', 'harga', 'mulai', 'pada'].filter(k => !a[k] || a[k] === true);
    if (kurang.length) {
      const contoh = Object.keys(L).slice(0, 3).join(', ');
      throw new Error(`dampak butuh --${kurang.join(', --')}.\n  Pakai: node price-ledger.js dampak --shop ${a.shop} --model <item:model> --harga <Rp promo> --mulai <tgl> [--akhir <tgl>] --pada <tgl kampanye>` +
        (contoh ? `\n  Model di ledger (contoh): ${contoh} · daftar lengkap: node price-ledger.js lihat --shop ${a.shop}` : ''));
    }
    const r = L[a.model];
    if (!r) throw new Error(`Model ${a.model} tidak ada di ledger (format item:model; lihat: node price-ledger.js lihat --shop ${a.shop}).`);
    if (!(Number(a.harga) > 0)) throw new Error(`--harga harus angka Rp > 0, dapat "${a.harga}"`);
    const o = dampak(r, { harga: Number(a.harga), mulai: tgl(a.mulai), akhir: tgl(a.akhir || a.mulai), pada: tgl(a.pada) });
    if (a.json) return console.log(JSON.stringify(o, null, 2));
    console.log(o.alarm || `Aman: promo Rp${a.harga} tidak menurunkan patokan pada ${a.pada}.`);
    process.exitCode = o.alarm ? 2 : 0; return;
  }
  throw new Error('Subperintah tidak dikenal: ' + cmd);
});
