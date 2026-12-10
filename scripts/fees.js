// Fee engine: net per pcs from a price, and the lowest "...99" price that reaches a net target.
// Pure functions, no I/O besides reading data/tarif.json.
const T = require('../data/tarif.json');

// Build fee components (pct of price after seller discount, optional Rp cap per pcs).
// opt: { admin, kategori, goxGrup, ukuran:'biasa'|'khusus', gox:true, promoXtra, promoXtraPlus, kanal:'live'|'video', pph22, umk, iklanGox, mall }
function komponen(opt = {}) {
  const k = [];
  let admin = opt.admin != null ? Number(opt.admin) : adminDariKategori(opt.kategori);
  if (admin == null) throw new Error('Persen admin tidak diketahui: isi --admin <persen> atau --kategori "<path kategori>".');
  if (opt.umk) admin = admin / 2; // insentif UMK 50% biaya admin (SAPA UMKM)
  k.push({ nama: 'admin', pct: admin });
  if (opt.mall) k.push({ nama: 'pembayaran mall', ...T.program.mall_pembayaran });
  if (opt.gox) {
    const grup = (opt.goxGrup || grupDariKategori(opt.kategori) || '').toUpperCase();
    const ukuran = opt.ukuran === 'khusus' ? 'khusus' : 'biasa';
    const tabel = T.gox[ukuran + (opt.iklanGox ? '_pengguna_iklan' : '')];
    if (!(grup in tabel)) throw new Error('Grup GOX tidak diketahui: isi --gox-grup A..H.');
    k.push({ nama: `GOX ${grup} ${ukuran}`, pct: tabel[grup], cap: T.gox.cap[ukuran] });
  }
  if (opt.promoXtraPlus) k.push({ nama: 'Promo XTRA+', ...T.program.promo_xtra_plus });
  else if (opt.promoXtra) k.push({ nama: 'Promo XTRA', ...T.program.promo_xtra });
  if (opt.kanal === 'live' || opt.kanal === 'video') {
    const p = T.program[opt.kanal + '_xtra'];
    k.push({ nama: opt.kanal + ' XTRA', pct: opt.promoXtra || opt.promoXtraPlus ? p.pct_jika_promo_xtra : p.pct, cap: p.cap });
  }
  if (opt.pph22) k.push({ nama: 'PPh 22', pct: T.program.pph22.pct });
  return k.map(({ nama, pct, cap }) => ({ nama, pct, cap }));
}

// Category path "Top > Sub > Leaf": match the deepest level first ("Makanan & Minuman" would otherwise hit "Minuman").
function cariLevel(kat, daftar) {
  if (!kat) return null;
  for (const lvl of String(kat).split('>').map(s => s.trim()).reverse()) {
    const hit = daftar.find(a => new RegExp(a.pola, 'i').test(lvl));
    if (hit) return hit;
  }
  return null;
}
const adminDariKategori = kat => cariLevel(kat, T.admin_kategori)?.admin ?? null;
const grupDariKategori = kat => cariLevel(kat, T.gox.grup_kategori)?.grup ?? null;

// Net per pcs. diskon = Rp per pcs ditanggung penjual; voucher = Rp per pesanan ditanggung penjual.
function hitung({ harga, qty = 1, diskon = 0, voucher = 0, komp, proses = T.biaya_proses_per_pesanan }) {
  const base = harga - diskon - voucher / qty;
  const biaya = komp.map(c => ({ nama: c.nama, pct: c.pct, rp: Math.min(base * c.pct / 100, c.cap ?? Infinity) }));
  const total = biaya.reduce((s, b) => s + b.rp, 0) + proses / qty;
  return { harga, base: r(base), biaya: biaya.map(b => ({ ...b, rp: r(b.rp) })), proses: r(proses / qty), bersih: r(base - total) };
}

// Lowest price ending in ...99 (ceil to 100, minus 1) whose net >= target. Caps make it nonlinear, so walk from the closed form.
function hargaUntuk({ target, qty = 1, komp, proses = T.biaya_proses_per_pesanan }) {
  const pct = komp.reduce((s, c) => s + c.pct, 0) / 100;
  let h = Math.ceil((target + proses / qty) / (1 - pct) / 100) * 100 - 1;
  const ok = x => hitung({ harga: x, qty, komp, proses }).bersih >= target - 0.5;
  while (!ok(h)) h += 100;
  while (h - 100 > 0 && ok(h - 100)) h -= 100;
  return h;
}

// LANJUT: net >= target. TAHAN: within toleransi% below target (user decides). TOLAK: worse.
function verdict(bersih, target, toleransi = 5) {
  if (bersih >= target - 0.5) return 'LANJUT';
  if (bersih >= target * (1 - toleransi / 100)) return 'TAHAN';
  return 'TOLAK';
}

const r = x => Math.round(x);
const rp = x => 'Rp' + Math.round(x).toLocaleString('id-ID');

module.exports = { T, komponen, hitung, hargaUntuk, verdict, adminDariKategori, grupDariKategori, rp };
