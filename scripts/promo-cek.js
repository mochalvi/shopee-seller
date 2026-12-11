#!/usr/bin/env node
// Cek alat promo sebelum dipasang (offline; --port/--shop opsional untuk voucher & chat-recovery, baca-saja).
// Subperintah: voucher | paket | ongkir | free-trial | chat-recovery. Bantuan: node promo-cek.js --help
// Verdict LANJUT/TAHAN/TOLAK per baris; exit 2 bila ada TOLAK, 1 error, 3/4/5 dari cdp.js (sesi, toko salah, 429).
// Aturan & sumber: references/alat-promo.md §12. Logika = fungsi murni di bawah (diuji tests/promo-cek.test.js).
const f = require('./fees');

const URUT = ['LANJUT', 'TAHAN', 'TOLAK'];
const terburuk = vs => vs.reduce((m, v) => (URUT.indexOf(v) > URUT.indexOf(m) ? v : m), 'LANJUT');
const catat = (arr, verdict, teks) => arr.push({ verdict, teks });
const AKUISISI = new Set(['baru', 'terpilih', 'ikuti']); // 1x per pembeli (form SC 10-12-2026, edu 16176)
const TIPE = new Set(['toko', 'produk', 'terbatas', 'live', 'video', 'dinamis', ...AKUISISI]);

// ---------- voucher (K4) ----------
// Kasus terburuk = pesanan TERKECIL yang lolos min. belanja (potongan nominal/persen paling besar relatif terhadap pesanan).
// o: { harga, qty (min. beli/pesanan), komp, target, nominal | persen + maks, minBelanja, kuota, perPembeli, tipe, cofundPorsi,
//      diskonPct (Promo Toko pada SKU), abs (rata-rata keranjang dari voucher/config), ambang {rendah, tinggi}, anggaran,
//      takBisaBatal, maksPerPembeli (default 5), toleransi }
function cekVoucher(o) {
  const tipe = o.tipe || 'toko', al = [];
  if (!TIPE.has(tipe)) throw new Error(`--tipe tidak dikenal: ${tipe} (${[...TIPE].join('|')})`);
  if (!(o.nominal > 0) === !(o.persen > 0)) throw new Error('Isi salah satu: --nominal <Rp> atau --persen <%> (+ --maks <Rp>)');
  const minB = o.minBelanja || 0, porsi = o.cofundPorsi ?? 100, h1 = o.harga * (1 - (o.diskonPct || 0) / 100);
  if (o.persen && !(o.maks > 0)) catat(al, 'TOLAK', 'Voucher persen WAJIB Maks. Diskon (tanpa batas: pesanan besar memakan margin; kampanye menolak voucher tanpa batas).');
  if (o.nominal && minB > 0 && minB <= o.nominal) catat(al, 'TOLAK', `Potongan ${f.rp(o.nominal)} >= min. belanja ${f.rp(minB)}: pembeli hampir gratis.`);
  if (!minB) catat(al, 'TAHAN', 'Tanpa min. belanja: SETIAP pesanan kena potongan (diizinkan, tapi muncul pop-up peringatan sistem saat dibuat; eksplorasi 10-12-2026). Margin dicek di bawah.');
  if (o.maks && o.persen && minB && o.maks < minB * o.persen / 100) catat(al, 'LANJUT', `Info: Maks. Diskon sudah membatasi sejak min. belanja (efektif ${(o.maks / minB * 100).toFixed(1)}%).`);
  const maksPP = o.maksPerPembeli ?? 5;
  let perPembeli = o.perPembeli ?? 1;
  if (AKUISISI.has(tipe)) { if (perPembeli > 1) catat(al, 'LANJUT', `Tipe ${tipe}: 1x per pembeli (field per pembeli tidak ada di form).`); perPembeli = 1; }
  else if (perPembeli > maksPP) catat(al, 'TOLAK', `Jumlah per pembeli ${perPembeli} > batas ${maksPP} (max_usage_limit_per_user).`);
  if (o.abs) {
    if (minB < o.abs) catat(al, 'TAHAN', `Min. belanja ${f.rp(minB)} < rata-rata keranjang toko ${f.rp(o.abs)}: voucher memotong pesanan yang tanpa voucher pun terjadi. Naikkan ke >= AOV kecuali memang voucher akuisisi.`);
    const { rendah = 50, tinggi = 150 } = o.ambang || {}, rasio = minB / o.abs * 100;
    if (rasio < rendah || rasio > tinggi) catat(al, 'LANJUT', `Info: min. belanja = ${rasio.toFixed(0)}% AOV (di luar ${rendah}-${tinggi}%), kemungkinan muncul peringatan sistem saat membuat voucher [cek].`);
  }
  const qtyW = Math.max(o.qty || 1, minB ? Math.ceil(minB / h1 - 1e-9) : 1);
  const t = f.tumpuk({ harga: o.harga, qty: qtyW, komp: o.komp, diskonPct: o.diskonPct, voucher: o.nominal, voucherPct: o.persen, voucherMaks: o.maks, minBelanja: minB, cofundPorsi: porsi });
  const t0 = f.tumpuk({ harga: o.harga, qty: qtyW, komp: o.komp, diskonPct: o.diskonPct });
  const potMaks = (o.nominal || o.maks || 0) * porsi / 100; // biaya penjual per pemakaian, terburuk
  const biayaMaks = o.kuota && potMaks ? Math.round(potMaks * o.kuota) : null; // persen tanpa maks = tak terbatas
  if (!o.kuota) catat(al, 'TAHAN', 'Kuota pemakaian kosong: biaya total tidak terbatas. Isi --kuota.');
  else if (o.anggaran != null && biayaMaks > o.anggaran) catat(al, 'TOLAK', `Biaya maks ${f.rp(biayaMaks)} (kuota x potongan) > anggaran ${f.rp(o.anggaran)}.`);
  if (o.takBisaBatal) catat(al, 'TAHAN', `Voucher tidak bisa dibatalkan (mis. Serbu Rabu, Shopee Games, nominasi Promo Voucher): biaya maks ${biayaMaks == null ? 'tak terbatas' : f.rp(biayaMaks)} = biaya pasti. Wajib persetujuan eksplisit user.`);
  if (tipe === 'live' || tipe === 'video') catat(al, 'LANJUT', `Info: hanya pesanan dari ${tipe}; hitung juga ${tipe === 'live' ? 'Live' : 'Video'} XTRA (--kanal ${tipe}) bila ikut.`);
  if (tipe === 'dinamis') catat(al, 'TAHAN', 'Voucher Diskon Dinamis: nilai per pembeli diatur sistem, hitungan ini hanya perkiraan; kecualikan SKU margin tipis.');
  if (o.target == null) catat(al, 'TAHAN', 'Target bersih kosong: tidak bisa memutuskan margin (isi --target).');
  else { const v = f.verdict(t.bersih, o.target, o.toleransi ?? 5); catat(al, v, `Bersih terburuk ${f.rp(t.bersih)}/pcs pada ${qtyW} pcs vs target ${f.rp(o.target)} (tanpa voucher ${f.rp(t0.bersih)}).`); }
  return { subperintah: 'voucher', tipe, qty_terburuk: qtyW, subtotal: Math.round(t.subtotal), potongan: t.voucher, potongan_penjual: t.voucher_penjual,
    bersih_pcs: t.bersih, bersih_tanpa_voucher: t0.bersih, per_pembeli: perPembeli, biaya_maks: biayaMaks, verdict: terburuk(al.map(x => x.verdict)), alasan: al };
}

// ---------- paket diskon (K5) ----------
// tingkat: [{qty, nilai}] dengan jenis 'persen' (nilai %), 'nominal' (potongan Rp per paket), 'harga' (harga paket total Rp).
// Promo Toko BERTUMPUK dengan paket (edu 16374). ongkirPaket = Rp/pesanan bila ada produk "Menanggung Ongkos Kirim".
function pctPaket(jenis, nilai, harga, qty) {
  if (jenis === 'persen') return nilai;
  if (jenis === 'nominal') return nilai / (harga * qty) * 100;
  if (jenis === 'harga') return (1 - nilai / (harga * qty)) * 100;
  throw new Error(`--jenis harus persen|nominal|harga, dapat ${jenis}`);
}
function cekPaket(o) {
  const jenis = o.jenis || 'persen', al = [], rows = [];
  if (!o.tingkat?.length) throw new Error('Isi --tingkat qty:nilai[,qty:nilai] (mis. 2:5,3:8)');
  if (o.tingkat.some((x, i) => !(Number.isInteger(x.qty) && x.qty >= 1) || (i && x.qty <= o.tingkat[i - 1].qty))) throw new Error('Qty tingkat harus bilangan bulat >= 1 dan naik');
  if (o.tingkat.length > 3) catat(al, 'TOLAK', `Paket Diskon maks 3 tingkat (dapat ${o.tingkat.length}).`);
  if (o.diskonPct) catat(al, 'LANJUT', `Info: Promo Toko ${o.diskonPct}% BERTUMPUK dengan paket (dihitung).`);
  if (o.ongkirPaket) catat(al, 'LANJUT', `Info: ongkir seluruh paket ${f.rp(o.ongkirPaket)}/pesanan ditanggung penjual (produk "Menanggung Ongkos Kirim").`);
  let prev = 0;
  for (const { qty, nilai } of o.tingkat) {
    const pct = pctPaket(jenis, nilai, o.harga, qty), row = { qty, diskon_pct: Math.round(pct * 100) / 100 };
    const st = { harga: o.harga, qty, komp: o.komp, diskonPct: o.diskonPct, ongkirToko: o.ongkirPaket };
    const t = f.tumpuk({ ...st, paketPct: Math.min(Math.max(pct, 0), 100) });
    Object.assign(row, { harga_akhir_pcs: Math.round(o.harga - t.diskon), bersih_pcs: t.bersih });
    const vs = [];
    if (!(pct > 0 && pct < 100)) vs.push(['TOLAK', 'diskon harus 0-100%']);
    else if (pct <= prev) vs.push(['TOLAK', 'diskon tidak naik dari tingkat sebelumnya']);
    if (o.target != null) {
      const ruang = f.ruangDiskon({ ...st, target: o.target });
      row.diskon_maks_pct = ruang.kurang ? 0 : Math.floor(ruang.rp / (o.harga * (1 - (o.diskonPct || 0) / 100)) * 1000) / 10;
      const v = f.verdict(t.bersih, o.target, o.toleransi ?? 5);
      if (v !== 'LANJUT') vs.push([v, `bersih ${f.rp(t.bersih)} < target ${f.rp(o.target)}`]);
    } else vs.push(['TAHAN', 'isi --target']);
    row.verdict = terburuk(vs.map(x => x[0]));
    row.catatan = vs.map(x => x[1]).join('; ') || 'OK';
    if (pct > prev) prev = pct;
    rows.push(row);
  }
  return { subperintah: 'paket', jenis, tingkat: rows, verdict: terburuk([...al, ...rows].map(x => x.verdict)), alasan: al };
}

// ---------- promo ongkir toko (K6) ----------
// Ongkir 100% penjual. tingkat: [{min, potongan}] Rp. Margin kontribusi pada pesanan min. belanja = bersih - HPP (atau target) x qty.
function cekOngkir(o) {
  const al = [], rows = [];
  if (!o.tingkat?.length) throw new Error('Isi --tingkat minBelanja:potongan[,..] (Rp, mis. 60000:10000,120000:20000)');
  if (o.hpp == null && o.target == null) throw new Error('Isi --hpp <Rp/pcs> (modal) atau --target <Rp/pcs> untuk margin kontribusi');
  if (o.tingkat.length > 3) catat(al, 'TOLAK', `Promo Ongkir Toko maks 3 tingkat (dapat ${o.tingkat.length}).`);
  if (!o.modal) catat(al, 'TAHAN', 'Tanpa Batas Modal: biaya ongkir tidak terbatas. Pakai Batas Modal (modal hanya bisa ditambah).');
  if (o.berat >= 5000) catat(al, 'TAHAN', `Berat ${o.berat} g (>= 5 kg): ongkir mahal & GOX ukuran khusus; hindari promo ongkir untuk SKU ini.`);
  let prev = null;
  for (const { min, potongan } of o.tingkat) {
    const qty = Math.max(o.qty || 1, Math.ceil(min / o.harga - 1e-9));
    const t = f.tumpuk({ harga: o.harga, qty, komp: o.komp });
    const lantai = (o.hpp ?? o.target) * qty, margin = Math.round(t.bersih_pesanan - lantai);
    const bersih = Math.round((t.bersih_pesanan - potongan) / qty);
    const row = { min_belanja: min, potongan, qty, margin_kontribusi: margin, bersih_pcs: bersih }, vs = [];
    if (min <= potongan) vs.push(['TOLAK', 'min. belanja wajib > potongan (aturan sejak 17-01-2024)']);
    if (potongan >= margin) vs.push(['TOLAK', `potongan >= margin ${o.hpp != null ? 'kontribusi' : 'di atas target'} ${f.rp(margin)}`]);
    if (prev && !(min > prev.min && potongan > prev.potongan)) vs.push(['TOLAK', 'tingkat berikut wajib min. belanja & potongan lebih besar']);
    if (o.abs && min < o.abs) vs.push(['TAHAN', `min. belanja < AOV ${f.rp(o.abs)} (edu 6853: jangan di bawah AOV)`]);
    if (o.target != null && o.hpp != null) { const v = f.verdict(bersih, o.target, o.toleransi ?? 5); if (v !== 'LANJUT') vs.push([v, `bersih ${f.rp(bersih)} < target ${f.rp(o.target)}`]); }
    row.verdict = terburuk(vs.map(x => x[0]));
    row.catatan = vs.map(x => x[1]).join('; ') || 'OK';
    rows.push(row); prev = { min, potongan };
  }
  const potMaks = Math.max(...o.tingkat.map(x => x.potongan));
  const saran = o.pesananHari ? Math.round(potMaks * o.pesananHari * (o.hari || 7)) : null;
  if (o.modal && saran && o.modal > saran * 1.5) catat(al, 'TAHAN', `Batas Modal ${f.rp(o.modal)} jauh di atas perkiraan ${f.rp(saran)}; turunkan (bisa ditambah nanti, tidak bisa dikurangi).`);
  return { subperintah: 'ongkir', tingkat: rows, saran_modal: saran, verdict: terburuk([...al, ...rows].map(x => x.verdict)), alasan: al };
}

// ---------- free trial Promo XTRA / XTRA+ (K3) ----------
// Setelah trial, biaya program dipotong dari SELURUH omzet; layak bila laba tambahan dari kenaikan omzet >= biaya itu.
// Cap per qty (Rp60rb/80rb) diabaikan = kasus terburuk. margin = % laba kontribusi dari omzet SEBELUM biaya program apa pun.
// dasar = program yang SUDAH diikuti sebelum trial ('none' | 'xtra'); XTRA+ menggantikan Promo XTRA (edu 3489), jadi default
// xtra-plus → dasar xtra. Biaya tambahan = T·p − B·p_dasar; uplift_bep = (p − p_dasar)/(m − p).
function cekFreeTrial(o) {
  const P = f.T.program, plus = o.program === 'xtra-plus', al = [];
  const p = plus ? P.promo_xtra_plus.pct : P.promo_xtra.pct, pTrial = plus ? P.free_trial.promo_xtra_plus : P.free_trial.promo_xtra;
  const dasar = o.dasar || (plus ? 'xtra' : 'none');
  if (!['none', 'xtra'].includes(dasar) || (dasar === 'xtra' && !plus)) throw new Error(`--dasar harus none|xtra (xtra hanya untuk --program xtra-plus), dapat ${dasar}`);
  const pd = dasar === 'xtra' ? P.promo_xtra.pct : 0;
  const B = o.omzetHarian, T = o.omzetTrial ?? (o.uplift != null ? B * (1 + o.uplift / 100) : null), m = o.margin;
  if (!(B > 0) || T == null || m == null) throw new Error('Isi --omzet-harian (sebelum trial), --omzet-trial atau --uplift <%>, dan --margin <%> (atau --harga + --hpp + biaya)');
  const laba = (T - B) * m / 100, biayaProg = T * p / 100, biayaDasar = B * pd / 100, biaya = biayaProg - biayaDasar, netto = laba - biaya;
  const upliftBep = m > p ? Math.round((p - pd) / (m - p) * 1000) / 10 : null;
  if (pd) catat(al, 'LANJUT', `Info: dianggap sudah ikut Promo XTRA ${pd}% sebelum trial (biaya dasar ${f.rp(biayaDasar)}/hari); bila belum, pakai --dasar none.`);
  if (upliftBep == null) catat(al, 'TOLAK', `Margin ${m}% <= biaya program ${p}%: tiap penjualan tambahan pun rugi setelah trial.`);
  else if (netto >= 0) catat(al, 'LANJUT', `Laba tambahan ${f.rp(laba)}/hari >= tambahan biaya setelah trial ${f.rp(biaya)}/hari.`);
  else catat(al, netto >= -Math.abs(biaya) * (o.toleransi ?? 10) / 100 ? 'TAHAN' : 'TOLAK', `Laba tambahan ${f.rp(laba)}/hari < tambahan biaya setelah trial ${f.rp(biaya)}/hari; butuh kenaikan omzet >= ${upliftBep}%.`);
  if ((o.hariData ?? 14) < 7) catat(al, 'TAHAN', `Data baru ${o.hariData} hari: uplift belum stabil (minimal 7 hari, bandingkan hari yang sama dalam minggu).`);
  const r = { subperintah: 'free-trial', program: plus ? 'Promo XTRA+' : 'Promo XTRA', pct_trial: pTrial, pct_normal: p, dasar, pct_dasar: pd, margin_pct: m, omzet_sebelum: B, omzet_trial: Math.round(T),
    uplift_pct: Math.round((T / B - 1) * 1000) / 10, uplift_bep_pct: upliftBep, laba_tambahan_hari: Math.round(laba), biaya_setelah_trial_hari: Math.round(biayaProg), biaya_dasar_hari: Math.round(biayaDasar), biaya_tambahan_hari: Math.round(biaya), netto_hari: Math.round(netto) };
  if (o.mulai) {
    const d = new Date(f.tanggalIso(o.mulai) + 'T00:00:00Z'), tgl = n => new Date(d.getTime() + n * 864e5).toISOString().slice(0, 10);
    Object.assign(r, { hari_terakhir_trial: tgl(P.free_trial.hari - 1), ingatkan: tgl(P.free_trial.hari - 4), batas_berhenti: tgl(P.free_trial.hari - 1) + ' sebelum 17.00 WIB [cek]' });
  }
  r.verdict = terburuk(al.map(x => x.verdict));
  if (r.verdict !== 'LANJUT') catat(al, r.verdict, 'Berhenti HANYA lewat halaman khusus free trial sebelum batch berakhir; tanpa opt-out otomatis lanjut tarif normal (edu 28568). Aksi oleh user.');
  return { ...r, alasan: al };
}

// ---------- chat recovery (K12) ----------
// x = ceil((t·N − R)/(1 − t)) chat baru berturut-turut yang semuanya dibalas.
function chatPerlu(dibalas, total, t) {
  if (total <= 0 || dibalas / total >= t - 1e-12) return 0;
  if (t >= 1) return Infinity;
  return Math.max(0, Math.ceil((t * total - dibalas) / (1 - t) - 1e-9));
}
// harian: [{tanggal, total, dibalas}] terlama dulu (jendela 30 hari bergulir). Hari ke-k: k hari terlama keluar,
// ditambah k × baruPerHari chat baru yang semua dibalas. Kembalikan hari pertama rasio >= t (jendela kosong tidak dihitung), atau null.
function chatJendela(harian, t, baruPerHari = 0) {
  for (let k = 1; k <= harian.length; k++) {
    const sisa = harian.slice(k), N = sisa.reduce((s, x) => s + x.total, 0) + k * baruPerHari, R = sisa.reduce((s, x) => s + x.dibalas, 0) + k * baruPerHari;
    if (N > 0 && R / N >= t - 1e-12) return { hari: k, keluar_s_d: harian[k - 1].tanggal, rasio: Math.round(R / N * 1000) / 10 };
  }
  return null;
}
function cekChat(o) {
  const target = o.target?.length ? o.target : [70, 60, 55];
  if (!(o.total >= 0) || !(o.dibalas >= 0) || o.dibalas > o.total) throw new Error('Isi --dibalas dan --total (dibalas <= total), atau --port/--shop');
  const rasio = o.total ? Math.round(o.dibalas / o.total * 1000) / 10 : null;
  const rows = target.map(tp => {
    const t = tp / 100, x = chatPerlu(o.dibalas, o.total, t), row = { target_pct: tp, perlu_dibalas_berturut: x === Infinity ? null : x };
    row.verdict = x === 0 ? 'LANJUT' : x === Infinity ? 'TOLAK' : 'TAHAN';
    if (o.harian?.length && x > 0) row.jendela = chatJendela(o.harian, t, o.baruPerHari || 0);
    return row;
  });
  return { subperintah: 'chat-recovery', dibalas: o.dibalas, total: o.total, rasio_pct: rasio, target: rows, verdict: terburuk(rows.map(r => r.verdict)), alasan: [] };
}

// ---------- adaptor respons API (baca-saja) ----------
// /api/marketing/v3/voucher/config/: abs = rata-rata keranjang toko dalam Rp APA ADANYA (bukan ×100.000; uji live 11-12-2026).
function voucherDariConfig(d) {
  const th = d?.direct_voucher_config?.threshold || {}, n = v => (Number.isFinite(Number(v)) && v !== null ? Number(v) : undefined);
  return { abs: n(d?.abs), maksPerPembeli: n(d?.max_usage_limit_per_user),
    ambang: { rendah: n(th.discount_to_min_spend_basket__fixed_value_ratio_low) ?? 50, tinggi: n(th.discount_to_min_spend_basket__fixed_value_ratio_high) ?? 150 } };
}
// /api/mydata/v2/chat/dashboard/funnel|trends (period=past30days): {value} per metrik; trends = deret {timestamp, value} harian WIB.
function chatDariApi(funnel, trends) {
  const v = x => (x && typeof x === 'object' ? x.value : x), ok = x => (Number.isFinite(Number(x)) && Number(x) !== -1000000 ? Number(x) : null);
  const total = ok(v(funnel?.chats_enquired)), dibalas = ok(v(funnel?.responded_chats));
  const T = trends?.chats_enquired || [], R = new Map((trends?.responded_chats || []).map(x => [x.timestamp, ok(x.value) ?? 0]));
  const tgl = ts => new Date((ts + 7 * 3600) * 1000).toISOString().slice(0, 10);
  const harian = T.map(x => ({ tanggal: tgl(x.timestamp), total: ok(x.value) ?? 0, dibalas: R.get(x.timestamp) ?? 0 })).sort((a, b) => (a.tanggal < b.tanggal ? -1 : 1));
  return { total, dibalas, harian };
}

module.exports = { cekVoucher, cekPaket, cekOngkir, cekFreeTrial, cekChat, chatPerlu, chatJendela, pctPaket, voucherDariConfig, chatDariApi, terburuk };

// ======================= CLI =======================
const BANTUAN = `Cek alat promo Shopee sebelum dipasang (verdict LANJUT/TAHAN/TOLAK, exit 2 bila TOLAK).

Biaya (sama dengan harga.js): --admin <%> | --kategori "L1 > L2 > L3"  --gox [--gox-grup A..H --ukuran biasa|khusus]
  --promo-xtra | --promo-xtra-plus  --mall  --tanggal YYYY-MM-DD  --kanal live|video  --pph22 --umk

node promo-cek.js voucher --harga 25999 --qty 1 --target 18000 --nominal 5000 --min-belanja 60000 --kuota 100 [--anggaran 500000]
     [--persen 10 --maks 15000] [--tipe toko|produk|baru|terpilih|ikuti|terbatas|live|video|dinamis] [--per-pembeli 1]
     [--cofund-porsi 50] [--diskon-pct 5 (Promo Toko)] [--abs <AOV Rp> | --port 9222 --shop <id>] [--tak-bisa-batal]
node promo-cek.js paket --harga 25999 --target 18000 --tingkat 2:3,3:5 [--jenis persen|nominal|harga] [--diskon-pct 5] [--ongkir-paket <Rp>]
     nominal = potongan Rp per paket; harga = harga paket total Rp
node promo-cek.js ongkir --harga 25999 --hpp 15000 [--target 18000] --tingkat 60000:10000,120000:20000 --modal 300000
     [--berat <gram>] [--abs <AOV>] [--pesanan-hari 5 --hari 7]
node promo-cek.js free-trial --omzet-harian 1.000.000 (--omzet-trial 1.150.000 | --uplift 15) (--margin 12 | --harga .. --hpp .. +biaya)
     [--program xtra|xtra-plus] [--dasar none|xtra] [--hari-data 7] [--mulai 2026-12-01]
node promo-cek.js chat-recovery --dibalas 7 --total 12 [--target 70,60,55] | --port 9222 --shop <id> [--baru-per-hari 1]

Angka: Rupiah boleh titik ribuan (12.345); persen titik/koma desimal. --tingkat dipisah koma, persen desimal pakai titik.
--json = keluaran JSON. Exit: 0 tanpa TOLAK · 2 ada TOLAK · 1 error · 3 sesi/browser · 4 toko salah · 5 rate limit`;

const ada = v => v !== undefined && v !== true;
const num = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
function persen(v, nama) {
  if (!ada(v)) return undefined;
  const n = Number(String(v).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`${nama} harus persen 0..100, dapat "${v}"`);
  return n;
}
function tingkat(v, nilaiRp) {
  if (!ada(v)) return undefined;
  return String(v).split(/[,;]/).map(s => {
    const [x, y] = s.split(':');
    const out = nilaiRp ? [num(x), num(y)] : [Number(x), Number(String(y).trim())];
    if (out.some(n => !Number.isFinite(n))) throw new Error(`--tingkat tidak valid: "${s}" (format a:b)`);
    return out;
  });
}

function biaya(a, tanpaProgram = false) {
  return f.komponen({
    admin: persen(a.admin, '--admin'), kategori: a.kategori, goxGrup: a['gox-grup'], ukuran: a.ukuran, gox: !!a.gox,
    promoXtra: !tanpaProgram && !!a['promo-xtra'], promoXtraPlus: !tanpaProgram && !!a['promo-xtra-plus'], mall: !!a.mall,
    tanggal: ada(a.tanggal) ? a.tanggal : undefined, kanal: a.kanal, pph22: !!a.pph22, umk: !!a.umk,
  });
}

async function bacaLive(a, area, fn) {
  if (!a.port && !a.shop) return null;
  const k = require('./lib-kolektor');
  return (await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, maks: 5, fn })).data;
}

const UANG = /harga|bersih|potongan|biaya|omzet|laba|netto|subtotal|modal|margin_kontribusi|min_belanja|^abs$/;
function cetak(r, a) {
  if (a.json) return console.log(JSON.stringify(r, null, 1));
  const x = (v, k) => (v == null ? '–' : typeof v !== 'number' ? String(v) : UANG.test(k) ? f.rp(v) : v.toLocaleString('id-ID'));
  console.log(`## promo-cek ${r.subperintah} — verdict: **${r.verdict}**`);
  const baris = r.tingkat || r.target;
  if (baris) {
    const kol = [...new Set(baris.flatMap(Object.keys))];
    console.log('| ' + kol.join(' | ') + ' |\n|' + kol.map(() => '---').join('|') + '|');
    for (const b of baris) console.log('| ' + kol.map(k => (k === 'jendela' ? (b.jendela ? `${b.jendela.hari} hari (s.d. ${b.jendela.keluar_s_d} keluar)` : '–') : x(b[k], k))).join(' | ') + ' |');
  }
  const ringkas = Object.entries(r).filter(([k, v]) => !['subperintah', 'verdict', 'alasan', 'tingkat', 'target'].includes(k) && typeof v !== 'object');
  if (ringkas.length) console.log('\n| Ukuran | Nilai |\n|---|---|\n' + ringkas.map(([k, v]) => `| ${k} | ${x(v, k)} |`).join('\n'));
  if (r.alasan.length) console.log('\n' + r.alasan.map(z => `- **${z.verdict}** ${z.teks}`).join('\n'));
}

async function jalankan(a) {
  const sub = a._[0];
  const tol = persen(a.toleransi, '--toleransi');
  if (sub === 'voucher') {
    const o = { ...wajibHarga(a), harga: num(a.harga), qty: num(a.qty), komp: biaya(a), target: num(a.target), nominal: num(a.nominal), persen: persen(a.persen, '--persen'),
      maks: num(a.maks), minBelanja: num(a['min-belanja']), kuota: num(a.kuota), perPembeli: num(a['per-pembeli']), tipe: a.tipe, cofundPorsi: persen(a['cofund-porsi'], '--cofund-porsi'),
      diskonPct: persen(a['diskon-pct'], '--diskon-pct'), abs: num(a.abs), anggaran: num(a.anggaran), takBisaBatal: !!a['tak-bisa-batal'], toleransi: tol };
    cekVoucher(o); // validasi input (melempar error) SEBELUM menyentuh Seller Centre
    const live = await bacaLive(a, 'promo-cek-voucher', async ({ baca }) => voucherDariConfig((await baca('/api/marketing/v3/voucher/config/')).data));
    return cekVoucher({ ...o, abs: o.abs ?? live?.abs, ambang: live?.ambang, maksPerPembeli: live?.maksPerPembeli });
  }
  if (sub === 'paket') return cekPaket({ harga: num(a.harga), komp: biaya(a), target: num(a.target), jenis: a.jenis, diskonPct: persen(a['diskon-pct'], '--diskon-pct'),
    ongkirPaket: num(a['ongkir-paket']), toleransi: tol, tingkat: tingkat(a.tingkat, a.jenis === 'nominal' || a.jenis === 'harga')?.map(([qty, nilai]) => ({ qty, nilai })), ...wajibHarga(a) });
  if (sub === 'ongkir') return cekOngkir({ harga: num(a.harga), qty: num(a.qty), komp: biaya(a), hpp: num(a.hpp), target: num(a.target), modal: num(a.modal), berat: num(a.berat),
    abs: num(a.abs), pesananHari: num(a['pesanan-hari']), hari: num(a.hari), toleransi: tol, tingkat: tingkat(a.tingkat, true)?.map(([min, potongan]) => ({ min, potongan })), ...wajibHarga(a) });
  if (sub === 'free-trial') {
    let margin = persen(a.margin, '--margin');
    if (margin == null && ada(a.harga) && ada(a.hpp)) { const h = f.hitung({ harga: num(a.harga), qty: num(a.qty) || 1, komp: biaya(a, true) }); margin = Math.round((h.bersih - num(a.hpp)) / num(a.harga) * 1000) / 10; }
    return cekFreeTrial({ omzetHarian: num(a['omzet-harian']), omzetTrial: num(a['omzet-trial']), uplift: ada(a.uplift) ? Number(String(a.uplift).replace(',', '.')) : undefined,
      margin, program: a.program, dasar: ada(a.dasar) ? a.dasar : undefined, hariData: num(a['hari-data']), mulai: ada(a.mulai) ? a.mulai : undefined, toleransi: tol });
  }
  if (sub === 'chat-recovery') {
    const target = ada(a.target) ? String(a.target).split(',').map(s => persen(s, '--target')) : undefined; // validasi sebelum live
    const live = await bacaLive(a, 'promo-cek-chat', async ({ baca }) => {
      const q = '?period=past30days&start_time=0&end_time=0';
      const funnel = (await baca('/api/mydata/v2/chat/dashboard/funnel/' + q)).result, trends = (await baca('/api/mydata/v2/chat/dashboard/trends/' + q)).result;
      return chatDariApi(funnel, trends);
    });
    return cekChat({ dibalas: num(a.dibalas) ?? live?.dibalas, total: num(a.total) ?? live?.total, harian: live?.harian, target, baruPerHari: num(a['baru-per-hari']) });
  }
  throw new Error(`Subperintah tidak dikenal: ${sub || '(kosong)'}. Pakai voucher|paket|ongkir|free-trial|chat-recovery (--help).`);
}
function wajibHarga(a) { if (!(num(a.harga) > 0)) throw new Error('Isi --harga <Rp/pcs> (> 0)'); return {}; }

if (require.main === module) {
  const c = require('./cdp');
  const a = c.args();
  c.main(async () => {
    if (a.help || !a._.length) { console.log(BANTUAN); return; }
    const r = await jalankan(a);
    cetak(r, a);
    process.exit(r.verdict === 'TOLAK' ? 2 : 0);
  });
}
