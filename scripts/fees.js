// Fee engine: net per pcs from a price, and the lowest "...99" price that reaches a net target.
// Pure functions, no I/O besides reading data/tarif.json.
const T = require('../data/tarif.json');
const P = T.program;

// Tanggal pesanan DIBUAT (tarif berjadwal mengikuti tanggal ini). Default: hari ini WIB.
function tanggalIso(t) {
  if (t == null || t === '') return new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const s = String(t).trim(), m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  const iso = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : s;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(Date.parse(iso)) || new Date(iso + 'T00:00:00Z').toISOString().slice(0, 10) !== iso) throw new Error(`Tanggal tidak valid: "${t}" (pakai YYYY-MM-DD atau DD-MM-YYYY)`);
  return iso;
}

// Build fee components (pct of price after seller discount, optional Rp cap per pcs).
// opt: { admin, kategori, goxGrup, ukuran:'biasa'|'khusus', gox, promoXtra, promoXtraPlus, freeTrial, kanal:'live'|'video',
//        pph22, umk, iklanGox, mall, tanggal, spaylater:3|6, po, umurProduk (hari) }
function komponen(opt = {}) {
  const tgl = tanggalIso(opt.tanggal), mall = !!opt.mall, sejak = d => !d || tgl >= d, k = [];
  let admin = opt.admin != null ? Number(opt.admin) : adminDariKategori(opt.kategori, { mall });
  if (admin == null || !Number.isFinite(admin)) {
    const kd = opt.admin == null && opt.kategori ? kandidatKategori(opt.kategori, { mall }) : null;
    const rentang = kd && kd.min !== kd.maks ? ` Kategori ini campuran: admin ${String(kd.min).replace('.', ',')}–${String(kd.maks).replace('.', ',')}% di ${kd.entri} subkategori; hitung batas atas & bawah (--admin) bila jalur belum pasti.` : '';
    throw new Error(`Persen admin${mall ? ' Mall' : ''} tidak diketahui: isi --admin <persen>${mall ? ' (--admin-mall di --banding-segmen)' : ''} atau jalur --kategori "L1 > L2 > L3" yang lebih lengkap.${rentang}`);
  }
  if (opt.umk && sejak(P.umk.berlaku_mulai)) admin *= P.umk.faktor_admin; // insentif UMK 50% biaya admin (SAPA UMKM)
  k.push({ nama: 'admin', pct: admin });
  if (mall) k.push({ nama: 'pembayaran mall', ...P.mall_pembayaran });
  if (opt.gox) {
    const baru = !goxLama(tgl, mall), tb = baru ? T.gox : T.gox.lama;
    const grup = String(opt.goxGrup || grupDariKategori(opt.kategori, { lama: !baru }) || '').toUpperCase();
    const ukuran = opt.ukuran === 'khusus' ? 'khusus' : 'biasa';
    if (opt.iklanGox && !baru) throw new Error('Tarif GOX pengguna iklan untuk periode tarif lama tidak tersedia [cek]; hitung tanpa --iklan-gox.');
    const tabel = tb[ukuran + (opt.iklanGox ? '_pengguna_iklan' : '')];
    if (!(grup in tabel)) throw new Error('Grup GOX tidak diketahui: isi --gox-grup A..H atau jalur --kategori yang lebih lengkap.');
    k.push({ nama: `GOX ${grup} ${ukuran}${baru ? '' : ' (tarif lama)'}`, pct: tabel[grup], cap: tb.cap[ukuran] });
  }
  const ft = opt.freeTrial ? ' (free trial)' : '';
  if (opt.promoXtraPlus) k.push({ nama: 'Promo XTRA+' + ft, pct: ft ? P.free_trial.promo_xtra_plus : P.promo_xtra_plus.pct, cap: P.promo_xtra_plus.cap });
  else if (opt.promoXtra) k.push({ nama: 'Promo XTRA' + ft, pct: ft ? P.free_trial.promo_xtra : P.promo_xtra.pct, cap: P.promo_xtra.cap });
  if (opt.kanal === 'live' || opt.kanal === 'video') {
    const p = P[opt.kanal + '_xtra'];
    k.push({ nama: opt.kanal + ' XTRA', pct: opt.promoXtra || opt.promoXtraPlus ? p.pct_jika_promo_xtra : p.pct, cap: p.cap });
  }
  if (opt.spaylater != null) {
    const pct = P.spaylater_xtra['tenor_' + opt.spaylater];
    if (pct == null) throw new Error('--spaylater harus 3 atau 6 (tenor bulan)');
    k.push({ nama: `SPayLater XTRA ${opt.spaylater} bln`, pct });
  }
  if (opt.po && sejak(P.preorder.berlaku_mulai) && !poBebas(opt)) k.push({ nama: 'Pre-Order', pct: P.preorder.pct });
  if (opt.pph22 && sejak(P.pph22.berlaku_mulai)) k.push({ nama: 'PPh 22', pct: P.pph22.pct });
  return k.map(({ nama, pct, cap }) => ({ nama, pct, cap }));
}

// PO bebas biaya: kategori pengecualian, produk < 30 hari sejak upload, atau dibeli via Live (edu 26517).
function poBebas({ kategori, umurProduk, kanal }) {
  if (kanal === 'live' || (umurProduk != null && umurProduk < P.preorder.bebas_umur_hari)) return true;
  const lv = String(kategori || '').split('>').map(s => s.trim().toLowerCase());
  return P.preorder.bebas_kategori.some(x => { const [ind, jenis] = x.toLowerCase().split(' > '); return lv[0] === ind && lv.slice(1).includes(jenis); });
}

// Category path "L1 > L2 > L3" (wajib mulai dari L1): deepest level first. Entri ber-induk hanya cocok bila induk = L1
// (nama sama di L1 lain bisa beda tarif, mis. "Minyak", "Atasan"); jalur L1 saja yang tarifnya campuran sengaja null.
const RX = new Map(), rx = p => RX.get(p) || RX.set(p, new RegExp(p, 'i')).get(p);
function cariLevel(kat, daftar, ganda = []) {
  if (!kat) return null;
  const lv = String(kat).split('>').map(s => s.trim()).filter(Boolean), l1 = (lv[0] || '').toLowerCase();
  // entri tanpa induk = nama L1, jadi hanya boleh cocok di level pertama (bukan sub bernama sama di L1 lain)
  const cocok = (l, i) => a => (a.induk ? a.induk.toLowerCase() === l1 : i === 0) && rx(a.pola).test(l), low = lv.map(s => s.toLowerCase());
  for (let i = lv.length - 1; i >= 0; i--) {
    const l = lv[i];
    const kand = ganda.filter(cocok(l, i)).concat(daftar.filter(cocok(l, i))); // jenis sama di 2 sub satu L1: utamakan sub yang ada di jalur
    const hit = kand.find(a => a.sub && low.includes(a.sub.toLowerCase())) || kand[0];
    if (hit) return { ...hit, cocok: l };
  }
  return null;
}

// Jalur L1 atau L1 > L2 (atau L3 yang tidak dikenal di bawah L2 yang dikenal): diterima bila SEMUA turunannya punya nilai `kunci` sama
// (admin atau grup GOX) -> { [kunci], label: '... (diturunkan dari induk)' }. Turunan bertarif campuran -> null (tetap ditolak).
function turunan(kat, daftar, ganda = [], kunci) {
  const lv = String(kat || '').split('>').map(s => s.trim()).filter(Boolean);
  if (!lv.length) return null;
  const l1 = lv[0].toLowerCase(), l2 = lv[1]?.toLowerCase();
  const semua = daftar.concat(ganda);
  const anak = semua.filter(e => {
    if (e.induk?.toLowerCase() !== l1) return !e.induk && !l2 && rx(e.pola).test(lv[0]); // entri L1 utuh
    if (!l2) return true;
    return e.sub ? e.sub.toLowerCase() === l2 : rx(e.pola).test(lv[1]);
  });
  const nilai = [...new Set(anak.map(e => e[kunci]))];
  if (!anak.length || nilai.length !== 1) return null;
  const jalur = lv.slice(0, l2 ? 2 : 1).join(' > ');
  return { [kunci]: nilai[0], label: `${jalur} (diturunkan dari induk: ${anak.length} entri turunan sama)`, turunan: true };
}
// Rentang nilai di bawah jalur L1/L2 yang campuran (untuk pesan error & aturan offline "hitung semua kandidat").
function kandidatKategori(kat, { mall } = {}) {
  const lv = String(kat || '').split('>').map(s => s.trim()).filter(Boolean);
  if (!lv.length) return null;
  const l1 = lv[0].toLowerCase(), l2 = lv[1]?.toLowerCase(), t = tabelAdmin(mall);
  const anak = t.admin_kategori.concat(t.admin_kategori_ganda || []).filter(e => e.induk?.toLowerCase() === l1 && (!l2 || (e.sub ? e.sub.toLowerCase() === l2 : rx(e.pola).test(lv[1]))));
  if (!anak.length) return null;
  const v = anak.map(e => e.admin);
  return { min: Math.min(...v), maks: Math.max(...v), entri: anak.length };
}
const tabelAdmin = mall => (mall ? T.mall : T);
const tabelGrup = lama => (lama ? T.gox.lama : T.gox);
const cariAdmin = (kat, mall) => { const t = tabelAdmin(mall); return cariLevel(kat, t.admin_kategori, t.admin_kategori_ganda) || turunan(kat, t.admin_kategori, t.admin_kategori_ganda, 'admin'); };
const cariGrup = (kat, lama) => { const t = tabelGrup(lama); return cariLevel(kat, t.grup_kategori, t.grup_kategori_ganda) || turunan(kat, t.grup_kategori, t.grup_kategori_ganda, 'grup'); };
const adminDariKategori = (kat, { mall } = {}) => cariAdmin(kat, mall)?.admin ?? null;
const grupDariKategori = (kat, { lama } = {}) => cariGrup(kat, lama)?.grup ?? null;
// Label baris tabel + level jalur user yang cocok (path L3), mis. "Pakaian Wanita > Atasan > Kaos".
function jalurLabel(hit) {
  if (!hit) return null;
  if (hit.turunan) return hit.label;
  const base = String(hit.label).replace(/^(sub|kategori):\s*/, '');
  return hit.cocok && base.split('>').pop().trim().toLowerCase() !== hit.cocok.toLowerCase() ? `${base} > ${hit.cocok}` : base;
}
// Baris tabel yang cocok (untuk ditampilkan ke user sebagai bukti).
const goxLama = (tanggal, mall) => tanggalIso(tanggal) < (mall ? T.gox.berlaku_mulai_mall : T.gox.berlaku_mulai);
function labelKategori(kat, { mall, tanggal } = {}) {
  const lama = goxLama(tanggal, mall);
  const g = jalurLabel(cariGrup(kat, lama));
  return { admin: jalurLabel(cariAdmin(kat, mall)), gox: g ? g + (lama ? ' (pemetaan lama)' : '') : null };
}

// Rupiah per komponen dibulatkan terpisah ke rupiah terdekat, 0,5 naik (cocok dengan rincian penghasilan nyata).
const bulat = x => Math.round(x + 1e-6);

// Net per pcs. diskon = Rp per pcs ditanggung penjual; voucher = Rp per pesanan ditanggung penjual.
// Biaya dihitung per PESANAN (cap × qty) lalu dibagi qty; `pesanan` memuat angka seperti di rincian penghasilan.
function hitung({ harga, qty = 1, diskon = 0, voucher = 0, komp, proses = T.biaya_proses_per_pesanan }) {
  const sub = (harga - diskon) * qty - voucher;
  const biaya = komp.map(c => ({ nama: c.nama, pct: c.pct, rp: bulat(Math.min(sub * c.pct / 100, (c.cap ?? Infinity) * qty)) }));
  const bersih = sub - biaya.reduce((s, b) => s + b.rp, 0) - proses;
  return { harga, base: r(sub / qty), biaya: biaya.map(b => ({ ...b, rp: r(b.rp / qty) })), proses: r(proses / qty), bersih: r(bersih / qty),
    pesanan: { subtotal: sub, biaya, proses, bersih } };
}

// Lowest price ending in ...99 (ceil to 100, minus 1) whose net >= target. Caps make it nonlinear, so walk from the closed form.
function hargaUntuk({ target, qty = 1, komp, proses = T.biaya_proses_per_pesanan }) {
  const pct = komp.reduce((s, c) => s + c.pct, 0) / 100;
  let h = Math.ceil((target + proses / qty) / (1 - pct) / 100) * 100 - 1;
  const ok = x => hitung({ harga: x, qty, komp, proses }).pesanan.bersih >= (target - 0.5) * qty;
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
//      minBelanja, cofundPorsi (% voucher yang ditanggung penjual, default 100), koinPct + koinMaks, amsPct, amsTL (% porsi pesanan
//      affiliate tidak langsung, dihitung 50%), ongkirToko (Rp/pesanan) }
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
  const faktorAms = 1 - 0.5 * (o.amsTL || 0) / 100; // pesanan tidak langsung dikenai 50% komisi
  const lain = [
    { nama: 'koin cashback penjual', rp: bulat(Math.min(bayar * (o.koinPct || 0) / 100, o.koinMaks ?? Infinity)) },
    { nama: 'komisi AMS (+PPN 11%)', rp: bulat(bayar * (o.amsPct || 0) / 100 * faktorAms * 1.11) },
    { nama: 'promo ongkir toko', rp: o.ongkirToko || 0 },
  ].filter(x => x.rp > 0);
  const bersih = h.pesanan.bersih - lain.reduce((s, x) => s + x.rp, 0);
  return { ...h, diskon: r(harga - h2), voucher: r(v), voucher_penjual: r(vPenjual), subtotal: sub, bayar_per_pcs: bayar / qty,
    potongan_lain: lain.map(x => ({ ...x, rp: r(x.rp / qty) })), bersih: r(bersih / qty), bersih_pesanan: bersih };
}

// Diskon tambahan maksimum (Rp/pcs & %) dengan bersih >= target. Bersih turun monoton terhadap diskon, KECUALI saat subtotal
// jatuh di bawah min. belanja: voucher hilang dan bersih melompat naik. Jadi dua segmen ([voucher berlaku], [voucher hilang]),
// bisection per segmen; `segmen` = rentang diskon yang aman (bisa berlubang).
function ruangDiskon({ target, ...o }) {
  const qty = o.qty || 1, at = d => tumpuk({ ...o, diskon: (o.diskon || 0) + d });
  const ok = d => at(d).bersih_pesanan >= (target - 0.5) * qty;
  const akhir = (pred, a, b) => { while (b - a > 1) { const m = Math.floor((a + b) / 2); pred(m) ? (a = m) : (b = m); } return a; }; // pred(a) benar
  const segmen = [];
  let batas = [[0, o.harga]];
  if (o.minBelanja && at(0).subtotal >= o.minBelanja) {
    const t = at(o.harga).subtotal >= o.minBelanja ? o.harga : akhir(d => at(d).subtotal >= o.minBelanja, 0, o.harga);
    batas = t < o.harga ? [[0, t], [t + 1, o.harga]] : [[0, t]];
  }
  for (const [a, b] of batas) if (ok(a)) segmen.push([a, ok(b) ? b : akhir(ok, a, b)]);
  const gabung = segmen.reduce((s, x) => (s.length && s.at(-1)[1] + 1 === x[0] ? (s.at(-1)[1] = x[1], s) : [...s, x]), []);
  if (!gabung.length) return { rp: 0, pct: 0, kurang: true };
  const rp = gabung.at(-1)[1], hasil = { rp, pct: Math.floor(rp / o.harga * 1000) / 10 };
  if (gabung.length > 1 || gabung[0][0] > 0) Object.assign(hasil, { segmen: gabung, catatan: 'Hanya rentang diskon di `segmen` yang aman: di luar itu voucher (min. belanja) membuat bersih < target.' });
  return hasil;
}

// Komisi AMS % maksimum yang masih menjaga bersih >= target (linear: tiap 1% = 1,11% x faktor tak langsung dari total bayar/pcs).
function amsMaks({ target, ...o }) {
  const t = tumpuk({ ...o, amsPct: 0 }), f = 1 - 0.5 * (o.amsTL || 0) / 100;
  return Math.max(0, Math.floor((t.bersih - target) / (t.bayar_per_pcs * 1.11 * f) * 1000) / 10);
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

// Banding segmen (K2): bersih Non-Mall (Non-Star = Star = Star+) vs Mall × kombinasi program, pada harga dan/atau target yang sama.
const KOMBINASI = [
  ['tanpa program', {}],
  ['GOX', { gox: true }],
  ['GOX + Promo XTRA', { gox: true, promoXtra: true }],
  ['GOX + Promo XTRA+', { gox: true, promoXtraPlus: true }],
  ['GOX + Live XTRA (pesanan Live)', { gox: true, kanal: 'live' }],
  ['GOX + Promo XTRA + Live XTRA (pesanan Live)', { gox: true, promoXtra: true, kanal: 'live' }],
  ['GOX + Promo XTRA + Video XTRA (pesanan Video)', { gox: true, promoXtra: true, kanal: 'video' }],
];
function bandingSegmen({ harga, target, qty = 1, adminMall, ...o }) {
  const rows = [];
  for (const mall of [false, true]) for (const [kombinasi, p] of KOMBINASI) {
    const row = { segmen: mall ? 'Mall' : 'Non-Mall', kombinasi };
    try {
      const komp = komponen({ ...o, admin: mall ? adminMall : o.admin, mall, ...p });
      row.potongan_pct = Math.round(komp.reduce((s, c) => s + c.pct, 0) * 100) / 100;
      if (harga != null) row.bersih = hitung({ harga, qty, komp }).bersih;
      if (target != null) { row.harga_min = hargaUntuk({ target, qty, komp }); if (harga != null) row.verdict = verdict(row.bersih, target); }
    } catch (e) { row.error = e.message; }
    rows.push(row);
  }
  return rows;
}

const r = x => Math.round(x);
const rp = x => 'Rp' + Math.round(x).toLocaleString('id-ID');

module.exports = { T, komponen, hitung, hargaUntuk, verdict, adminDariKategori, grupDariKategori, labelKategori, cariLevel, turunan, kandidatKategori, tanggalIso, poBebas, rp,
  tumpuk, ruangDiskon, amsMaks, roasBep, ukuranDariDimensi, umurTarif, vip, grosir, bandingSegmen, KOMBINASI };
