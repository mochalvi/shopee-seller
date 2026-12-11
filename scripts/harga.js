#!/usr/bin/env node
// Kalkulator harga & guard promo (offline, tanpa browser). Bantuan: node harga.js --help
const fs = require('fs');
const f = require('./fees');
const { args, main } = require('./cdp');

const BANTUAN = `Kalkulator harga & guard promo Shopee (offline).

Satu produk:
  node harga.js --kategori "Makanan & Minuman > Susu & Olahan > Susu UHT" --gox --promo-xtra --qty 2 --target 8000
  node harga.js --kategori "Pakaian Wanita > Atasan > Kaos" --mall --tanggal 2026-12-20 --gox --target 50000
  node harga.js --admin 9,5 --gox-grup F --gox --berat 6000 --dim 40x30x20 --target 90000 --harga 119999
  ... --harga 12999 --diskon 500 --voucher 2000          -> bersih + verdict LANJUT/TAHAN/TOLAK
  node harga.js --kategori "..." --gox --hpp 35000 --untung 15000 --pph22   target = HPP + untung (= --target 50000)
Modal: --hpp <Rp/pcs> [--untung <Rp/pcs>]  target < HPP atau bersih < HPP -> "DI BAWAH MODAL / target-HPP tidak konsisten",
       verdict TAHAN/TOLAK, exit 2. --hpp eksplisit menang atas "hpp" baris profil; "target" baris profil menang atas --untung.
Turun harga permanen: --turun-pct <%> (0 < % < 100, butuh --harga) | --harga-baru <Rp>  -> harga baru dibulatkan ke BAWAH ke ...99
       + bersih; bersih < target = "DI BAWAH TARGET (TOLAK)" tanpa toleransi. --profil: pakai "harga_baru" per baris (--harga-baru global ditolak).
Semua produk di profil toko (hasil analisa-toko.js, target diisi user):
  node harga.js --profil shopee-data/<shop_id>/profil.json [--diskon-pct 5] [--ruang] [--json]
  Kolom tambahan otomatis: HPP & Laba/pcs (bila ada hpp), Ruang diskon (Rp/%) (--ruang), Harga/Bersih baru (--turun-pct),
  "Dengan GOX vs pasar" (bila baris punya "harga_pasar": harga rekomendasi dengan GOX vs harga pasar yang dicek user).

Biaya: --admin <persen> | --kategori "L1 > L2 > L3" (jalur lengkap dari Seller Centre; semua kategori, data/tarif.json)
       --mall (tabel admin Mall + biaya pembayaran 1,8%)   --tanggal YYYY-MM-DD (tanggal pesanan dibuat; default hari ini)
       --gox --gox-grup A..H --ukuran biasa|khusus  --berat <gram> --dim PxLxT (cm) -> ukuran otomatis bila --ukuran kosong
       --promo-xtra | --promo-xtra-plus  [--free-trial]  --kanal live|video  --spaylater 3|6
       --po [--umur-produk <hari>]  --pph22 --umk --iklan-gox
Tumpukan promo (kasus terburuk, per pcs kecuali disebut):
  --diskon <Rp>  --diskon-pct <%>          diskon toko ditanggung penjual
  --paket-pct <%>                          paket diskon (dianggap syarat qty terpenuhi)
  --voucher <Rp/pesanan> | --voucher-pct <%> [--voucher-maks <Rp>]  [--min-belanja <Rp>]
                                           subtotal qty minimum < min. belanja -> terburuk = keranjang yang memenuhi min. belanja
                                           (qty dinaikkan / + produk lain, voucher proporsional); rentang di skenario_promo
  --cofund-porsi <%>                       porsi voucher yang ditanggung penjual (co-fund, mis. 50)
  --koin-pct <%> [--koin-maks <Rp>]        voucher cashback koin penjual (per pesanan). Bersama --voucher*: TIDAK bertumpuk
                                           (sama-sama voucher penjual) -> skenario terpisah, diambil terburuk. Bukan Koin Penjual (top up).
  --ams <%> [--ams-tl <%>]                 komisi affiliate AMS (+PPN 11%); --ams-tl = porsi pesanan tidak langsung (kena 50%)
  --ongkir-toko <Rp/pesanan>               promo ongkir toko
Mode:
  --grosir 5,10,20 (atau --tier)  harga/pcs per tingkat qty untuk --target yang sama; + kolom ShopeeVIP bila --promo-xtra
  --ruang                         diskon tambahan maksimum (% dan Rp) dengan bersih >= target; dengan --min-belanja
                                  ditampilkan rentang aman (voucher hilang saat subtotal < min. belanja)
  --ams-maks                      komisi AMS maksimum yang masih >= target
  --roas [--hpp <Rp/pcs>]         ROAS impas iklan (tanpa HPP: iklan menghabiskan seluruh bersih); --profil memakai "hpp" tiap baris (--hpp eksplisit menang)
  --banding-segmen [--hpp]        Non-Mall vs Mall × kombinasi GOX/Promo XTRA/XTRA+/Live/Video untuk --harga dan/atau --target
                                  (Mall butuh --kategori atau --admin-mall <persen>). Dengan --hpp: baris "TOLAK (DI BAWAH MODAL)" /
                                  "TAHAN (TARGET < HPP)" + peringatan_hpp per baris, exit 2. --json: array baris; catatan ke stderr.
  --toleransi <%> (default 5)  --json
Keluaran: komp (+ proses Rp1.250/pesanan), rekomendasi (rincian Rp & bersih pada harga_rekomendasi), tabel (jalur kategori yang
  cocok sampai L3; "(diturunkan dari induk)" bila L1/L2 seragam), catatan (PPh 22 belum dihitung bila tanpa --pph22).
Angka: Rupiah boleh pakai titik ribuan (12.345); persen pakai titik/koma desimal (9.5 = 9,5).
Exit: 0 semua LANJUT · 2 ada TAHAN/TOLAK · 1 error`;

const a = args();
const ada = v => v !== undefined && v !== true;
// Rupiah: titik = pemisah ribuan, koma = desimal.
const num = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
// Persen: titik atau koma = desimal; wajib 0..100.
function persen(v, nama) {
  const n = Number(String(v).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`${nama} harus persen 0..100, dapat "${v}"`);
  return n;
}
const pct = k => (ada(a[k]) ? persen(a[k], '--' + k) : undefined);

function ukuranOtomatis() {
  if (a.ukuran || !(ada(a.berat) || ada(a.dim))) return undefined;
  const d = ada(a.dim) ? String(a.dim).split(/x/i).map(s => Number(s.replace(',', '.'))) : [];
  if (d.length && (d.length !== 3 || d.some(x => !Number.isFinite(x)))) throw new Error('--dim harus PxLxT dalam cm, mis. 40x30x20');
  return f.ukuranDariDimensi(num(a.berat) || 0, ...d);
}

function opsi(p = {}, prog = {}) {
  return {
    admin: p.admin ?? pct('admin'), kategori: p.kategori ?? a.kategori, goxGrup: p.gox_grup ?? a['gox-grup'],
    ukuran: p.ukuran ?? a.ukuran ?? ukuranOtomatis(), gox: prog.gox ?? !!a.gox, promoXtra: prog.promo_xtra ?? !!a['promo-xtra'],
    promoXtraPlus: prog.promo_xtra_plus ?? !!a['promo-xtra-plus'], kanal: a.kanal, pph22: prog.pph22 ?? !!a.pph22,
    umk: prog.umk ?? !!a.umk, iklanGox: prog.iklan_gox ?? !!a['iklan-gox'], mall: prog.mall ?? !!a.mall,
    freeTrial: prog.free_trial ?? !!a['free-trial'], tanggal: ada(a.tanggal) ? f.tanggalIso(a.tanggal) : undefined,
    spaylater: a.spaylater === undefined ? undefined : String(a.spaylater), po: p.po ?? !!a.po, umurProduk: p.umur_produk ?? num(a['umur-produk']),
  };
}

const promo = () => ({
  diskon: num(a.diskon), diskonPct: pct('diskon-pct'), paketPct: pct('paket-pct'), voucher: num(a.voucher),
  voucherPct: pct('voucher-pct'), voucherMaks: num(a['voucher-maks']), minBelanja: num(a['min-belanja']),
  cofundPorsi: pct('cofund-porsi'), koinPct: pct('koin-pct'), koinMaks: num(a['koin-maks']), amsPct: pct('ams'), amsTL: pct('ams-tl'),
  ongkirToko: num(a['ongkir-toko']),
});

const rpOpt = v => (v == null || v === '' ? undefined : num(v));
const PPH_CATATAN = 'PPh 22 belum dihitung (0,5% bila tidak dikecualikan; bebas pungut bila orang pribadi omzet <= Rp500 jt/th + Surat Pernyataan diunggah, atau punya SKB). Tambah --pph22 untuk angka dengan PPh.';
const KOIN_CATATAN = 'Voucher diskon (--voucher/--voucher-pct) dan cashback koin (--koin-pct) sama-sama VOUCHER PENJUAL: satu pesanan hanya memakai satu voucher toko, jadi tidak bertumpuk. Dihitung sebagai skenario terpisah dan diambil yang terburuk. Beda dengan Koin Penjual (top up saldo koin oleh penjual), yang tidak dihitung di sini.';

function hppDari(p) {
  const hpp = num(a.hpp) ?? rpOpt(p.hpp); // --hpp eksplisit menang atas hpp baris profil
  if (hpp != null && !(hpp >= 0)) throw new Error(`hpp tidak valid untuk "${p.nama || 'harga'}" (isi angka Rp per pcs, mis. 13000)`);
  return hpp;
}
// target = HPP + untung per pcs. --untung butuh HPP; target baris profil tetap menang.
function targetDari(p, hpp) {
  let target = p.target ?? num(a.target);
  const untung = num(a.untung) ?? rpOpt(p.untung);
  if (untung == null) return target;
  if (!(untung >= 0)) throw new Error(`--untung tidak valid: "${a.untung}" (Rp per pcs)`);
  if (hpp == null) throw new Error('--untung butuh --hpp (target bersih = HPP + untung per pcs)');
  if (target == null) return hpp + untung;
  if (p.target == null && target !== hpp + untung) throw new Error(`--target ${f.rp(target)} bertentangan dengan --hpp + --untung = ${f.rp(hpp + untung)}: pakai salah satu.`);
  return target;
}

// Skenario promo kasus terburuk. (1) voucher diskon & cashback koin = sama-sama voucher penjual -> skenario terpisah, bukan dijumlah.
// (2) subtotal pada qty minimum < min. belanja -> keranjang yang memenuhi min. belanja: (a) qty SKU ini dinaikkan, (b) + produk lain
// dengan voucher dibebankan proporsional (subtotal ÷ min. belanja), sama dengan kampanye.js / promo-cek.
function tumpukTerburuk(st) {
  const catatan = [], adaVoucher = !!(st.voucher || st.voucherPct);
  let dasar = [{ nama: null, st }];
  if (adaVoucher && st.koinPct) {
    catatan.push(KOIN_CATATAN);
    dasar = [{ nama: 'voucher diskon', st: { ...st, koinPct: undefined, koinMaks: undefined } },
      { nama: 'cashback koin', st: { ...st, voucher: undefined, voucherPct: undefined, voucherMaks: undefined, minBelanja: undefined } }];
    if (st.minBelanja) catatan.push('Skenario cashback koin dihitung tanpa syarat min. belanja (koin dianggap selalu terpakai): konservatif.');
  }
  const sk = [];
  for (const d of dasar) {
    const s = d.st, h = f.tumpuk(s), qty = s.qty || 1, nm = x => [d.nama, x].filter(Boolean).join(', ');
    if (s.minBelanja && (s.voucher || s.voucherPct) && h.subtotal < s.minBelanja) {
      const per = h.subtotal / qty, qa = Math.max(qty, Math.ceil(s.minBelanja / per - 1e-9));
      const vPenuh = s.voucherPct ? Math.min(s.minBelanja * s.voucherPct / 100, s.voucherMaks ?? Infinity) : s.voucher;
      const sb = { ...s, voucher: vPenuh * h.subtotal / s.minBelanja, voucherPct: undefined, voucherMaks: undefined, minBelanja: undefined };
      sk.push({ nama: nm(`subtotal ${f.rp(h.subtotal)} < min. belanja: voucher tidak terpakai`), st: s, h, terbaik: true });
      sk.push({ nama: nm(`keranjang ${qa} pcs SKU ini memenuhi min. belanja`), st: { ...s, qty: qa }, h: f.tumpuk({ ...s, qty: qa }) });
      sk.push({ nama: nm(`qty ${qty} + produk lain memenuhi min. belanja, voucher proporsional ${f.rp(sb.voucher)}`), st: sb, h: f.tumpuk(sb) });
      catatan.push(`Subtotal pada qty ${qty} (${f.rp(h.subtotal)}) < min. belanja ${f.rp(s.minBelanja)}: kasus terburuk = keranjang yang memenuhi min. belanja (rentang di skenario_promo). Skenario "+ produk lain" membebankan biaya proses ${f.rp(f.T.biaya_proses_per_pesanan)}/pesanan dan batas GOX/pesanan penuh ke SKU ini (konservatif).`);
    } else sk.push({ nama: d.nama, st: s, h });
  }
  const buruk = sk.filter(x => !x.terbaik).reduce((m, x) => (x.h.bersih < m.h.bersih ? x : m));
  return { ...buruk, skenario: sk.length > 1 ? sk.map(x => ({ nama: x.nama, bersih: x.h.bersih })) : null, catatan };
}

// Harga baru (turun harga): bulatkan ke BAWAH ke ...99 (tidak pernah di atas angka user / harga hasil --turun-pct).
const ke99Bawah = x => Math.floor((Math.round(x) + 1) / 100) * 100 - 1;

function nilai(p, prog) {
  const op = opsi(p, prog), komp = f.komponen(op);
  const qty = p.qty ?? num(a.qty) ?? 1, hpp = hppDari(p), target = targetDari(p, hpp), catatan = [];
  const o = { nama: p.nama, qty, target, segmen: op.mall ? 'Mall' : 'Non-Mall', tanggal: f.tanggalIso(op.tanggal), ukuran: op.ukuran || 'biasa',
    komp: komp.map(c => `${c.nama} ${c.pct}%${c.cap ? ` (maks ${f.rp(c.cap)})` : ''}`).join(' + ') + ` + proses ${f.rp(f.T.biaya_proses_per_pesanan)}/pesanan` };
  if (op.admin == null && op.kategori) o.tabel = f.labelKategori(op.kategori, op);
  if (!op.pph22) catatan.push(PPH_CATATAN);
  if (target != null) {
    o.harga_rekomendasi = f.hargaUntuk({ target, qty, komp });
    const hr = f.hitung({ harga: o.harga_rekomendasi, qty, komp });
    o.rekomendasi = { harga: hr.harga, rincian: hr.biaya, proses: hr.proses, bersih: hr.bersih, catatan: 'harga ...99 terendah dengan bersih >= target, tanpa promo' };
  }
  if (p.harga_pasar != null && p.harga_pasar !== '') {
    o.harga_pasar = num(p.harga_pasar);
    if (target != null) {
      try {
        o.harga_dengan_gox = op.gox ? o.harga_rekomendasi : f.hargaUntuk({ target, qty, komp: f.komponen({ ...op, gox: true }) });
        o.vs_pasar_pct = Math.round((o.harga_dengan_gox - o.harga_pasar) / o.harga_pasar * 1000) / 10;
      } catch (e) { o.harga_dengan_gox = null; catatan.push('Harga dengan GOX tidak bisa dihitung: ' + e.message); }
    }
  }
  const mode = a.ruang || a['ams-maks'] || a.roas;
  const harga = p.harga ?? num(a.harga) ?? (mode ? o.harga_rekomendasi : undefined);
  if (harga == null) {
    if (mode) throw new Error('--ruang/--ams-maks/--roas butuh --harga atau --target');
    if (a['turun-pct'] != null && a['harga-baru'] == null) throw new Error('--turun-pct butuh --harga (harga sekarang)');
  }
  if (harga != null) {
    const st0 = { harga, qty, komp, ...promo() };
    const w = tumpukTerburuk(st0), h = w.h, st = w.st;
    catatan.push(...w.catatan);
    Object.assign(o, { harga, diskon: h.diskon, voucher: h.voucher, voucher_penjual: h.voucher_penjual, bersih: h.bersih, rincian: h.biaya, proses: h.proses });
    if (h.potongan_lain.length) o.potongan_lain = h.potongan_lain;
    if (w.skenario) { o.skenario_promo = w.skenario; o.skenario_terburuk = w.nama; }
    if (target != null) { o.selisih = h.bersih - target; o.verdict = f.verdict(h.bersih, target, pct('toleransi') ?? 5); }
    if ((a.ruang || a['ams-maks']) && target == null) throw new Error('--ruang/--ams-maks butuh --target');
    if (a.ruang) o.ruang_diskon = f.ruangDiskon({ ...st, target });
    if (a['ams-maks']) o.ams_maks_pct = f.amsMaks({ ...st, target });
    if (a.roas) {
      const gmv = harga - h.diskon; // ROAS dari harga setelah diskon toko
      const x = v => (v === Infinity ? 'tidak ada (bersih <= HPP/target, iklan pasti rugi)' : v);
      o.roas = { bep: x(f.roasBep(gmv, h.bersih, hpp ?? 0)), hpp: hpp ?? null };
      if (target != null) o.roas.jaga_target = x(f.roasBep(gmv, h.bersih, target));
      o.roas.catatan = hpp == null
        ? 'Tanpa --hpp: ROAS di atas = iklan menghabiskan SELURUH bersih (modal barang tidak tertutup, pasti rugi). Isi --hpp untuk ROAS impas sebenarnya. Target bersih != laba.'
        : 'ROAS impas = harga / (bersih - HPP). Di bawah angka ini iklan rugi. jaga_target = harga / (bersih - target).';
    }
  }
  // Penurunan harga permanen: harga baru ...99, tanpa toleransi (bersih < target = DI BAWAH TARGET).
  const turun = pct('turun-pct'), hBaruRaw = num(a['harga-baru']) ?? rpOpt(p.harga_baru);
  if (turun != null || hBaruRaw != null) {
    if (target == null) throw new Error('--turun-pct/--harga-baru butuh --target (atau --hpp + --untung)');
    if (turun != null && hBaruRaw == null && !(turun > 0 && turun < 100)) throw new Error(`--turun-pct harus > 0 dan < 100 (penurunan), dapat "${a['turun-pct']}"`);
    if (hBaruRaw != null && !(hBaruRaw >= 99)) throw new Error(`harga baru tidak valid: "${a['harga-baru'] ?? p.harga_baru}" (Rp >= 99)`);
    const hb = ke99Bawah(hBaruRaw ?? harga * (1 - turun / 100));
    const wb = tumpukTerburuk({ harga: hb, qty, komp, ...promo() });
    o.harga_baru = { harga: hb, bersih: wb.h.bersih, selisih: wb.h.bersih - target,
      verdict: wb.h.bersih >= target - 0.5 ? 'LANJUT' : 'DI BAWAH TARGET (TOLAK)',
      catatan: 'Penurunan permanen: harga dibulatkan ke BAWAH ke ...99, tanpa toleransi. Bersih < target = TOLAK.' };
    if (harga != null && hb >= harga) o.harga_baru.catatan += ` Harga baru ${f.rp(hb)} >= harga sekarang ${f.rp(harga)}: bukan penurunan.`;
    if (hpp != null && wb.h.bersih < hpp) o.harga_baru.verdict = 'DI BAWAH MODAL (TOLAK)';
  }
  if (hpp != null) {
    o.hpp = hpp;
    const cek = [], b = o.bersih ?? o.rekomendasi?.bersih;
    if (target != null && target < hpp) cek.push(`target-HPP tidak konsisten: target bersih ${f.rp(target)} < HPP ${f.rp(hpp)}. Target = HPP + untung per pcs (mis. --hpp ${hpp} --untung 5000).`);
    if (b != null) { o.laba_per_pcs = b - hpp; if (b < hpp) cek.push(`DI BAWAH MODAL: bersih ${f.rp(b)} < HPP ${f.rp(hpp)} (rugi ${f.rp(hpp - b)}/pcs)${o.bersih == null ? ' pada harga rekomendasi' : ''}.`); }
    if (cek.length) { o.peringatan_hpp = cek; o.verdict = (b != null && b < hpp) || o.verdict === 'TOLAK' ? 'TOLAK' : 'TAHAN'; }
  }
  if (catatan.length) o.catatan = catatan;
  return o;
}
const gagal = o => (o.verdict && o.verdict !== 'LANJUT') || /TOLAK/.test(o.harga_baru?.verdict || '');

function grosir() {
  const target = num(a.target);
  if (target == null) throw new Error('--grosir butuh --target (bersih per pcs)');
  const raw = a.grosir ?? a.tier;
  if (!ada(raw)) throw new Error('--grosir butuh daftar qty, mis. --grosir 5,10,20');
  const list = String(raw).split(',').map(s => Number(s.trim()));
  const op = opsi();
  // qty dasar (--qty, default 1) selalu jadi tingkat pertama; tingkat yang sama dibuang (--grosir 1,5,10 sah)
  const rows = f.grosir({ target, tingkat: [...new Set([num(a.qty) ?? 1, ...list])], komp: f.komponen(op), promoVip: op.promoXtra || op.promoXtraPlus });
  if (a.json) console.log(JSON.stringify(rows, null, 1));
  else {
    const vip = 'vip' in rows[0];
    console.log(`Target bersih ${f.rp(target)}/pcs` + (vip ? ` · ShopeeVIP: ${f.T.vip_pembeli.syarat}, sumber ${f.T.vip_pembeli.sumber}` : ''));
    console.log(`| Min. qty | Harga/pcs | Bersih/pcs | Total pesanan |${vip ? ' Potongan VIP | Harga efektif/pcs |' : ''} Status |`);
    console.log(`|---|---|---|---|${vip ? '---|---|' : ''}---|`);
    for (const r of rows) console.log(`| ${r.qty} | ${f.rp(r.harga)} | ${f.rp(r.bersih)} | ${f.rp(r.total)} |${vip ? ` ${f.rp(r.vip)} | ${f.rp(r.harga_efektif)} |` : ''} ${r.status} |`);
  }
  process.exit(rows.some(r => r.status !== 'OK') ? 2 : 0);
}

function banding() {
  const hpp = hppDari({}), target = targetDari({}, hpp), harga = num(a.harga);
  if (target == null && harga == null) throw new Error('--banding-segmen butuh --target dan/atau --harga');
  const { mall, gox, promoXtra, promoXtraPlus, kanal, ...op } = opsi();
  const rows = f.bandingSegmen({ ...op, adminMall: pct('admin-mall'), qty: num(a.qty) ?? 1, harga, target });
  const tidakKonsisten = hpp != null && target != null && target < hpp;
  if (hpp != null) for (const r of rows) {
    if (r.error) continue;
    r.hpp = hpp;
    const w = [];
    if (tidakKonsisten) { w.push(`target-HPP tidak konsisten: target ${f.rp(target)} < HPP ${f.rp(hpp)} (target = HPP + untung per pcs).`); r.verdict = 'TAHAN (TARGET < HPP)'; }
    if (r.bersih != null) { r.laba_vs_hpp = r.bersih - hpp; if (r.bersih < hpp) { w.push(`DI BAWAH MODAL: bersih ${f.rp(r.bersih)} < HPP ${f.rp(hpp)}.`); r.verdict = 'TOLAK (DI BAWAH MODAL)'; } }
    if (w.length) r.peringatan_hpp = w;
  }
  const catatan = [];
  if (tidakKonsisten) catatan.push(`target-HPP tidak konsisten: target ${f.rp(target)} < HPP ${f.rp(hpp)} (target = HPP + untung per pcs).`);
  if (!op.pph22) catatan.push(PPH_CATATAN);
  catatan.push(`Biaya proses ${f.rp(f.T.biaya_proses_per_pesanan)}/pesanan sudah dihitung di bersih.`);
  // Exit 2 bila ada baris bermasalah terhadap HPP (TOLAK di bawah modal / TAHAN target < HPP); verdict vs target saja tetap exit 0.
  process.exitCode = rows.some(r => r.peringatan_hpp) ? 2 : 0;
  if (a.json) { console.log(JSON.stringify(rows, null, 1)); for (const c of catatan) console.error('Catatan: ' + c); return; }
  console.log(`Banding segmen · ${a.kategori || 'admin ' + op.admin + '%'} · qty ${num(a.qty) ?? 1} · tanggal pesanan ${f.tanggalIso(op.tanggal)}` + (harga != null ? ` · harga ${f.rp(harga)}` : '') + (target != null ? ` · target ${f.rp(target)}/pcs` : '') + (hpp != null ? ` · HPP ${f.rp(hpp)}/pcs` : ''));
  console.log('Non-Mall = Non-Star = Star = Star+ (admin sama, edu 15965). Live/Video XTRA hanya memotong pesanan dari kanal itu.');
  const H = hpp != null;
  console.log(`| Segmen | Kombinasi | Potongan % | Bersih/pcs |${H ? ' Laba vs HPP |' : ''} Harga minimal | Verdict |`);
  console.log(`|---|---|---|---|${H ? '---|' : ''}---|---|`);
  const x = v => (v == null ? '–' : f.rp(v));
  for (const r of rows) console.log(r.error ? `| ${r.segmen} | ${r.kombinasi} | ERROR: ${r.error} | |${H ? ' |' : ''} | |` : `| ${r.segmen} | ${r.kombinasi} | ${String(r.potongan_pct).replace('.', ',')}% | ${x(r.bersih)} |${H ? ` ${x(r.laba_vs_hpp)} |` : ''} ${x(r.harga_min)} | ${r.verdict || '–'} |`);
  for (const c of catatan) console.log('- ' + c);
}

function tabelProfil(prof, rows) {
  const x = v => (v == null ? '–' : f.rp(v));
  const ada = k => rows.some(r => r[k] != null);
  const kol = [
    ['Produk', r => r.nama], ['Qty', r => r.qty], ['Target bersih/pcs', r => x(r.target)], ['Harga sekarang', r => x(r.harga)],
    ['Bersih/pcs', r => x(r.bersih)], ['Selisih', r => (r.selisih == null ? '–' : (r.selisih >= 0 ? '+' : '') + f.rp(r.selisih))],
    ['Harga rekomendasi', r => x(r.harga_rekomendasi)],
  ];
  if (ada('hpp')) kol.push(['HPP', r => x(r.hpp)], ['Laba/pcs', r => x(r.laba_per_pcs)]);
  if (a.ruang) kol.push(['Ruang diskon (Rp/%)', r => (r.ruang_diskon ? `${f.rp(r.ruang_diskon.rp)} / ${String(r.ruang_diskon.pct).replace('.', ',')}%${r.ruang_diskon.segmen ? ' (berlubang, lihat --json)' : ''}` : '–')]);
  if (ada('harga_baru')) kol.push(['Harga baru', r => x(r.harga_baru?.harga)], ['Bersih baru', r => (r.harga_baru ? `${f.rp(r.harga_baru.bersih)} ${r.harga_baru.verdict}` : '–')]);
  if (ada('harga_pasar')) kol.push(['Dengan GOX vs pasar', r => (r.harga_pasar == null ? '–' : `${x(r.harga_dengan_gox)} vs ${f.rp(r.harga_pasar)}${r.vs_pasar_pct != null ? ` (${r.vs_pasar_pct > 0 ? '+' : ''}${String(r.vs_pasar_pct).replace('.', ',')}%)` : ''}`)]);
  kol.push(['Verdict', r => r.verdict || (r.target == null ? 'isi target' : '–')]);
  console.log(`Toko: ${prof.nama} (#${prof.shop_id})  program: ${Object.entries(prof.program).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
  console.log('| ' + kol.map(k => k[0]).join(' | ') + ' |');
  console.log('|' + kol.map(() => '---|').join(''));
  for (const r of rows) {
    if (r.error) { console.log(`| ${r.nama} | ${kol.slice(1, -1).map(() => '–').join(' | ')} | ERROR: ${r.error} |`); continue; }
    console.log('| ' + kol.map(k => k[1](r)).join(' | ') + ' |');
  }
  for (const r of rows) for (const w of r.peringatan_hpp || []) console.log(`- ${r.nama}: ${w}`);
  const cat = [...new Set(rows.flatMap(r => r.catatan || []))];
  for (const c of cat) console.log('- ' + c);
}

main(async () => {
  if (a.help) { console.log(BANTUAN); return; }
  const umur = f.umurTarif();
  if (umur > 30) console.error(`PERINGATAN: TARIF STALE (${umur} hari) — data/tarif.json as_of ${f.T.as_of}; cek ulang artikel edu sebelum memakai angka ini.`);
  if (a.grosir || a.tier) return grosir();
  if (a['banding-segmen']) return banding();
  if (a.profil) {
    promo(); pct('toleransi'); pct('admin'); pct('turun-pct'); // flag global salah = exit 1, bukan ERROR per baris
    if (a['harga-baru'] != null) throw new Error('--harga-baru tidak dipakai dengan --profil (satu harga untuk semua SKU). Isi "harga_baru" per baris profil, atau pakai --turun-pct.');
    const prof = JSON.parse(fs.readFileSync(a.profil, 'utf8'));
    for (const p of prof.produk || []) if (p.admin != null) p.admin = persen(p.admin, `admin produk "${p.nama}"`); // persen salah di profil = exit 1
    const rows = prof.produk.map(p => {
      try { return nilai(p, prof.program); } catch (e) { return { nama: p.nama, error: e.message }; }
    });
    if (a.json) console.log(JSON.stringify(rows, null, 1));
    else tabelProfil(prof, rows);
    process.exit(rows.some(r => r.error || gagal(r)) ? 2 : 0);
  }
  const o = nilai({});
  console.log(JSON.stringify(o, null, 1));
  process.exit(gagal(o) ? 2 : 0);
});
