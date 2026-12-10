#!/usr/bin/env node
// Kalkulator harga & guard promo (offline, tanpa browser).
//
// Satu produk:
//   node harga.js --kategori "Makanan & Minuman > Susu UHT" --gox --promo-xtra --qty 2 --target 10300
//   node harga.js --admin 9 --gox-grup F --ukuran khusus --gox --qty 1 --target 114000 --harga 149699
//   ... --harga 14099 --diskon 500 --voucher 2000          -> bersih + verdict LANJUT/TAHAN/TOLAK
// Semua produk di profil toko (hasil analisa-toko.js, target diisi user):
//   node harga.js --profil shopee-data/<shop_id>/profil.json [--diskon-pct 5] [--json]
// Opsi program: --gox --promo-xtra | --promo-xtra-plus --kanal live|video --pph22 --umk --iklan-gox --mall
// Exit: 0 semua LANJUT · 2 ada TAHAN/TOLAK · 1 error
const fs = require('fs');
const f = require('./fees');
const { args, main } = require('./cdp');

const a = args();
const num = v => (v === undefined || v === true ? undefined : Number(String(v).replace(/[.\s]/g, '').replace(',', '.')));

function opsi(p = {}, prog = {}) {
  return {
    admin: p.admin ?? num(a.admin), kategori: p.kategori ?? a.kategori, goxGrup: p.gox_grup ?? a['gox-grup'],
    ukuran: p.ukuran ?? a.ukuran, gox: prog.gox ?? !!a.gox, promoXtra: prog.promo_xtra ?? !!a['promo-xtra'],
    promoXtraPlus: prog.promo_xtra_plus ?? !!a['promo-xtra-plus'], kanal: a.kanal, pph22: prog.pph22 ?? !!a.pph22,
    umk: prog.umk ?? !!a.umk, iklanGox: prog.iklan_gox ?? !!a['iklan-gox'], mall: prog.mall ?? !!a.mall,
  };
}

function nilai(p, prog) {
  const komp = f.komponen(opsi(p, prog));
  const qty = p.qty ?? num(a.qty) ?? 1, target = p.target ?? num(a.target);
  const harga = p.harga ?? num(a.harga);
  const diskon = num(a.diskon) ?? (a['diskon-pct'] && harga ? harga * num(a['diskon-pct']) / 100 : 0);
  const voucher = num(a.voucher) ?? 0;
  const o = { nama: p.nama, qty, target, komp: komp.map(c => `${c.nama} ${c.pct}%${c.cap ? ` (maks ${f.rp(c.cap)})` : ''}`).join(' + ') };
  if (target != null) o.harga_rekomendasi = f.hargaUntuk({ target, qty, komp });
  if (harga != null) {
    const h = f.hitung({ harga, qty, diskon, voucher, komp });
    Object.assign(o, { harga, diskon, voucher, bersih: h.bersih, rincian: h.biaya, proses: h.proses });
    if (target != null) { o.selisih = h.bersih - target; o.verdict = f.verdict(h.bersih, target, num(a.toleransi) ?? 5); }
  }
  return o;
}

main(async () => {
  if (a.profil) {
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
