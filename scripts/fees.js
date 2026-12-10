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

// Tumpukan promo kasus terburuk, semua per pcs kecuali disebut per pesanan.
// o: { harga, qty, komp, proses, diskon (Rp/pcs), diskonPct, paketPct, voucher (Rp/pesanan) | voucherPct + voucherMaks,
//      minBelanja, cofundPorsi (% voucher yang ditanggung penjual, default 100), koinPct + koinMaks, amsPct, ongkirToko (Rp/pesanan) }
// Diskon/paket/voucher porsi penjual mengurangi basis biaya %; koin, komisi AMS, ongkir toko TIDAK (kasus terburuk).
function tumpuk(o) {
  const { harga, qty = 1, komp, proses = T.biaya_proses_per_pesanan } = o;
  const h2 = (harga * (1 - (o.diskonPct || 0) / 100) - (o.diskon || 0)) * (1 - (o.paketPct || 0) / 100);
  const sub = h2 * qty;
  let v = sub >= (o.minBelanja || 0) ? (o.voucherPct ? Math.min(sub * o.voucherPct / 100, o.voucherMaks ?? Infinity) : o.voucher || 0) : 0;
  v = Math.min(v, sub);
  const vPenjual = v * (o.cofundPorsi ?? 100) / 100;
  const h = hitung({ harga, qty, diskon: harga - h2, voucher: vPenjual, komp, proses });
  const bayar = sub - v; // dasar koin & komisi AMS: total bayar pembeli setelah voucher, tanpa ongkir
  const lain = [
    { nama: 'koin cashback penjual', rp: Math.min(bayar * (o.koinPct || 0) / 100, o.koinMaks ?? Infinity) / qty },
    { nama: 'komisi AMS (+PPN 11%)', rp: bayar * (o.amsPct || 0) / 100 * 1.11 / qty },
    { nama: 'promo ongkir toko', rp: (o.ongkirToko || 0) / qty },
  ].filter(x => x.rp > 0);
  const bersih = h.bersih - lain.reduce((s, x) => s + x.rp, 0);
  return { ...h, diskon: r(harga - h2), voucher: r(v), voucher_penjual: r(vPenjual), bayar_per_pcs: bayar / qty,
    potongan_lain: lain.map(x => ({ ...x, rp: r(x.rp) })), bersih: r(bersih) };
}

// Diskon tambahan maksimum (Rp/pcs & %) sebelum bersih < target. Bersih turun monoton terhadap diskon -> bisection.
// Syarat min. belanja diabaikan (voucher dianggap tetap berlaku, kasus terburuk): kalau tidak, voucher yang hilang membuat bersih naik dan bisection salah.
function ruangDiskon({ target, ...o }) {
  const ok = d => tumpuk({ ...o, minBelanja: 0, diskon: (o.diskon || 0) + d }).bersih >= target - 0.5;
  const cat = o.minBelanja ? { catatan: 'min. belanja diabaikan: voucher dianggap tetap berlaku (kasus terburuk)' } : {};
  if (!ok(0)) return { rp: 0, pct: 0, kurang: true, ...cat };
  let lo = 0, hi = o.harga;
  while (hi - lo > 1) { const m = Math.floor((lo + hi) / 2); ok(m) ? (lo = m) : (hi = m); }
  return { rp: lo, pct: Math.floor(lo / o.harga * 1000) / 10, ...cat };
}

// Komisi AMS % maksimum yang masih menjaga bersih >= target (linear: tiap 1% = 1,11% dari total bayar/pcs).
function amsMaks({ target, ...o }) {
  const t = tumpuk({ ...o, amsPct: 0 });
  return Math.max(0, Math.floor((t.bersih - target) / (t.bayar_per_pcs * 1.11) * 1000) / 10);
}

// ROAS impas = harga ÷ uang yang boleh habis untuk iklan per pcs. Tanpa HPP = iklan memakan seluruh bersih (laba < 0!).
function roasBep(harga, bersih, hpp = 0) {
  const ruang = bersih - hpp;
  return ruang > 0 ? Math.round(harga / ruang * 100) / 100 : Infinity;
}

// Ukuran GOX dari berat (gram) & dimensi (cm): khusus bila >= 5 kg, sisi >= 60 cm, atau volume >= 20.000 cm3.
const ukuranDariDimensi = (berat = 0, p = 0, l = 0, t = 0) =>
  berat >= 5000 || Math.max(p, l, t) >= 60 || p * l * t >= 20000 ? 'khusus' : 'biasa';

// Umur data tarif (hari) dihitung dari as_of.
const umurTarif = (now = new Date()) => Math.floor((now - Date.parse(T.as_of)) / 864e5);

// Potongan voucher ShopeeVIP pembeli untuk total belanja (hanya toko Promo XTRA; tidak mengurangi bersih penjual).
function vip(total) {
  const t = T.vip_pembeli.tingkat.find(x => total >= x.min_belanja);
  return !t ? 0 : t.pct ? Math.min(total * t.pct / 100, t.maks ?? Infinity) : t.rp;
}

// Harga grosir per tingkat qty untuk target bersih/pcs yang sama. Tingkat qty harus naik; harga yang tidak turun = TOLAK.
function grosir({ target, tingkat, komp, promoVip = false, proses = T.biaya_proses_per_pesanan }) {
  if (tingkat.some((q, i) => !(q >= 1 && Number.isInteger(q)) || (i && q <= tingkat[i - 1]))) throw new Error('Tingkat grosir harus bilangan bulat >= 1 dan naik: ' + tingkat.join(','));
  let prev = Infinity;
  return tingkat.map(qty => {
    const harga = hargaUntuk({ target, qty, komp, proses });
    const o = { qty, harga, bersih: hitung({ harga, qty, komp, proses }).bersih, total: harga * qty, status: harga < prev ? 'OK' : 'TOLAK: harga tidak turun' };
    if (o.status === 'OK') prev = harga;
    if (promoVip) { o.vip = r(vip(o.total)); o.harga_efektif = r((o.total - o.vip) / qty); }
    return o;
  });
}

const r = x => Math.round(x);
const rp = x => 'Rp' + Math.round(x).toLocaleString('id-ID');

module.exports = { T, komponen, hitung, hargaUntuk, verdict, adminDariKategori, grupDariKategori, rp,
  tumpuk, ruangDiskon, amsMaks, roasBep, ukuranDariDimensi, umurTarif, vip, grosir };
