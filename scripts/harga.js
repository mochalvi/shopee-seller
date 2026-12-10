#!/usr/bin/env node
// Kalkulator harga & guard promo (offline, tanpa browser). Bantuan: node harga.js --help
const fs = require('fs');
const f = require('./fees');
const { args, main } = require('./cdp');

const BANTUAN = `Kalkulator harga & guard promo Shopee (offline).

Satu produk:
  node harga.js --kategori "Makanan & Minuman > Susu UHT" --gox --promo-xtra --qty 2 --target 8000
  node harga.js --admin 9,5 --gox-grup F --gox --berat 6000 --dim 40x30x20 --target 90000 --harga 119999
  ... --harga 12999 --diskon 500 --voucher 2000          -> bersih + verdict LANJUT/TAHAN/TOLAK
Semua produk di profil toko (hasil analisa-toko.js, target diisi user):
  node harga.js --profil shopee-data/<shop_id>/profil.json [--diskon-pct 5] [--json]

Biaya: --admin <persen> | --kategori "<path>"  --gox --gox-grup A..H --ukuran biasa|khusus
       --berat <gram> --dim PxLxT (cm) -> ukuran otomatis bila --ukuran kosong
       --promo-xtra | --promo-xtra-plus  --kanal live|video  --pph22 --umk --iklan-gox --mall
Tumpukan promo (kasus terburuk, per pcs kecuali disebut):
  --diskon <Rp>  --diskon-pct <%>          diskon toko ditanggung penjual
  --paket-pct <%>                          paket diskon (dianggap syarat qty terpenuhi)
  --voucher <Rp/pesanan> | --voucher-pct <%> [--voucher-maks <Rp>]  [--min-belanja <Rp>]
  --cofund-porsi <%>                       porsi voucher yang ditanggung penjual (co-fund, mis. 50)
  --koin-pct <%> [--koin-maks <Rp>]        koin cashback ditanggung penjual (per pesanan)
  --ams <%>                                komisi affiliate AMS (+PPN 11% atas komisi)
  --ongkir-toko <Rp/pesanan>               promo ongkir toko
Mode:
  --grosir 5,10,20 (atau --tier)  harga/pcs per tingkat qty untuk --target yang sama; + kolom ShopeeVIP bila --promo-xtra
  --ruang                         diskon tambahan maksimum (% dan Rp) sebelum bersih < target
                                  (voucher dianggap selalu berlaku; --min-belanja diabaikan)
  --ams-maks                      komisi AMS maksimum yang masih >= target
  --roas [--hpp <Rp/pcs>]         ROAS impas iklan (tanpa HPP: iklan menghabiskan seluruh bersih)
  --toleransi <%> (default 5)  --json
Angka: Rupiah boleh pakai titik ribuan (12.345); persen pakai titik/koma desimal (9.5 = 9,5).
Exit: 0 semua LANJUT · 2 ada TAHAN/TOLAK · 1 error`;

const a = args();
const ada = v => v !== undefined && v !== true;
// Rupiah: titik = pemisah ribuan, koma = desimal.
const num = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
// Persen: titik atau koma = desimal; wajib 0..100.
function pct(k) {
  if (!ada(a[k])) return undefined;
  const n = Number(String(a[k]).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`--${k} harus persen 0..100, dapat "${a[k]}"`);
  return n;
}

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
  };
}

const promo = () => ({
  diskon: num(a.diskon), diskonPct: pct('diskon-pct'), paketPct: pct('paket-pct'), voucher: num(a.voucher),
  voucherPct: pct('voucher-pct'), voucherMaks: num(a['voucher-maks']), minBelanja: num(a['min-belanja']),
  cofundPorsi: pct('cofund-porsi'), koinPct: pct('koin-pct'), koinMaks: num(a['koin-maks']), amsPct: pct('ams'),
  ongkirToko: num(a['ongkir-toko']),
});

function nilai(p, prog) {
  const op = opsi(p, prog), komp = f.komponen(op);
  const qty = p.qty ?? num(a.qty) ?? 1, target = p.target ?? num(a.target);
  const o = { nama: p.nama, qty, target, ukuran: op.ukuran || 'biasa', komp: komp.map(c => `${c.nama} ${c.pct}%${c.cap ? ` (maks ${f.rp(c.cap)})` : ''}`).join(' + ') };
  if (target != null) o.harga_rekomendasi = f.hargaUntuk({ target, qty, komp });
  const mode = a.ruang || a['ams-maks'] || a.roas;
  const harga = p.harga ?? num(a.harga) ?? (mode ? o.harga_rekomendasi : undefined);
  if (harga == null) { if (mode) throw new Error('--ruang/--ams-maks/--roas butuh --harga atau --target'); return o; }
  const st = { harga, qty, komp, ...promo() };
  const h = f.tumpuk(st);
  Object.assign(o, { harga, diskon: h.diskon, voucher: h.voucher, voucher_penjual: h.voucher_penjual, bersih: h.bersih, rincian: h.biaya, proses: h.proses });
  if (h.potongan_lain.length) o.potongan_lain = h.potongan_lain;
  if (target != null) { o.selisih = h.bersih - target; o.verdict = f.verdict(h.bersih, target, pct('toleransi') ?? 5); }
  if ((a.ruang || a['ams-maks']) && target == null) throw new Error('--ruang/--ams-maks butuh --target');
  if (a.ruang) o.ruang_diskon = f.ruangDiskon({ ...st, target });
  if (a['ams-maks']) o.ams_maks_pct = f.amsMaks({ ...st, target });
  if (a.roas) {
    const hpp = num(a.hpp), gmv = harga - h.diskon; // ROAS dihitung dari harga setelah diskon toko
    const x = v => (v === Infinity ? 'tidak ada (bersih <= HPP/target, iklan pasti rugi)' : v);
    o.roas = { bep: x(f.roasBep(gmv, h.bersih, hpp ?? 0)), hpp: hpp ?? null };
    if (target != null) o.roas.jaga_target = x(f.roasBep(gmv, h.bersih, target));
    o.roas.catatan = hpp == null
      ? 'Tanpa --hpp: ROAS di atas = iklan menghabiskan SELURUH bersih (modal barang tidak tertutup, pasti rugi). Isi --hpp untuk ROAS impas sebenarnya. Target bersih != laba.'
      : 'ROAS impas = harga / (bersih - HPP). Di bawah angka ini iklan rugi. jaga_target = harga / (bersih - target).';
  }
  return o;
}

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

main(async () => {
  if (a.help) { console.log(BANTUAN); return; }
  const umur = f.umurTarif();
  if (umur > 30) console.error(`PERINGATAN: TARIF STALE (${umur} hari) — data/tarif.json as_of ${f.T.as_of}; cek ulang artikel edu sebelum memakai angka ini.`);
  if (a.grosir || a.tier) return grosir();
  if (a.profil) {
    promo(); pct('toleransi'); pct('admin'); // flag global salah = exit 1, bukan ERROR per baris
    const prof = JSON.parse(fs.readFileSync(a.profil, 'utf8'));
    const rows = prof.produk.map(p => {
      try { return nilai(p, prof.program); } catch (e) { return { nama: p.nama, error: e.message }; }
    });
    if (a.json) console.log(JSON.stringify(rows, null, 1));
    else {
      console.log(`Toko: ${prof.nama} (#${prof.shop_id})  program: ${Object.entries(prof.program).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
      console.log('| Produk | Qty | Target bersih/pcs | Harga sekarang | Bersih/pcs | Selisih | Harga rekomendasi | Verdict |');
      console.log('|---|---|---|---|---|---|---|---|');
      for (const r of rows) {
        if (r.error) { console.log(`| ${r.nama} | – | – | – | – | – | – | ERROR: ${r.error} |`); continue; }
        const x = v => (v == null ? '–' : f.rp(v));
        console.log(`| ${r.nama} | ${r.qty} | ${x(r.target)} | ${x(r.harga)} | ${x(r.bersih)} | ${r.selisih == null ? '–' : (r.selisih >= 0 ? '+' : '') + f.rp(r.selisih)} | ${x(r.harga_rekomendasi)} | ${r.verdict || (r.target == null ? 'isi target' : '–')} |`);
      }
    }
    process.exit(rows.some(r => r.error || (r.verdict && r.verdict !== 'LANJUT')) ? 2 : 0);
  }
  const o = nilai({});
  console.log(JSON.stringify(o, null, 1));
  process.exit(o.verdict && o.verdict !== 'LANJUT' ? 2 : 0);
});
