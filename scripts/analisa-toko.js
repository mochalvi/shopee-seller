#!/usr/bin/env node
// TUGAS PERTAMA skill: analisa toko + semua produk (read-only). Wajib dijalankan sebelum saran apa pun.
//   node analisa-toko.js --port 9222 [--shop <shop_id>] [--detail]
// Menulis ke <cwd>/shopee-data/<shop_id>/ :
//   snapshots/<YYYY-MM-DD>.json   data mentah ringkas
//   profil.json                   draf profil toko + produk (field `target`, `qty` diisi user; tidak ditimpa)
//   laporan/analisa-<YYYY-MM-DD>.md
// Exit: 0 OK · 2 ada temuan MERAH · 3 sesi/browser · 4 shop_id salah
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const f = require('./fees');

const a = c.args();
const port = Number(a.port || 9222);
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // WIB
const nowSec = Date.now() / 1000;
const sum = arr => (arr || []).reduce((s, p) => s + (p.value || 0), 0);
const lastN = (arr, n, skip = 0) => (arr || []).slice(-(n + skip), skip ? -skip : undefined);
const pct = x => (x * 100).toFixed(2).replace('.', ',') + '%';
const aktif = (s, e) => s <= nowSec && nowSec <= e;

async function safe(label, fn) {
  try { return await fn(); } catch (e) { if (e.exit === 3 || e.exit === 4) throw e; return { _error: `${label}: ${e.message}` }; }
}

c.main(async () => {
  const tab = await c.seller(port);
  const toko = await c.guard(tab, a.shop);
  const api = (p, o) => c.api(tab, p, o);
  const S = { tanggal: today, toko, port };

  // ---------- Produk ----------
  const produk = [];
  for (let page = 1; page < 50; page++) {
    const j = await api(`/api/v3/opt/mpsku/list/v2/search_product_list?page_number=${page}&page_size=48&list_type=live_all`);
    const list = j?.data?.products || [];
    produk.push(...list);
    if (produk.length >= (j?.data?.page_info?.total || 0) || !list.length) break;
  }
  const perf = await safe('performa produk', async () => {
    const j = await api('/api/mydata/v4/product/performance/?period=past30days&start_time=0&end_time=0&keyword=&category_type=shopee&category_id=-1&page_num=1&page_size=100&order_by=confirmed_sales.desc');
    if (j.code && j.code !== 0) return { _error: `performa produk: code ${j.code} ${j.msg || ''} (data siap setelah ±09:00 WIB)` };
    return Object.fromEntries((j.result?.items || []).map(i => [i.id, i]));
  });
  S.produk = [];
  for (const p of produk) {
    const info = await safe('info', async () => { const j = await api(`/api/v3/product/get_product_info?product_id=${p.id}&is_draft=false`); return j.data?.product_info || j.data; });
    const pf = perf?._error ? null : perf[p.id];
    const kat = (info.category_path_name_list || []).map(x => x.display_name || x.name || x).join(' > ');
    const models = (p.model_list || []).map(m => ({ id: m.id, nama: m.name, harga: Number(m.price_detail?.origin_price || 0), harga_promo: Number(m.price_detail?.promotion_price || 0), stok: m.stock_detail?.total_available_stock ?? 0, terjual_total: m.statistics?.sold_count ?? 0, bulky: !!m.tag?.is_bulky_model }));
    S.produk.push({
      id: p.id, nama: p.name, kategori: kat || null,
      harga_min: Number(p.price_detail?.price_min), harga_max: Number(p.price_detail?.price_max), ada_diskon: !!p.tag?.has_discount,
      stok: p.stock_detail?.total_available_stock ?? 0, terjual_total: p.statistics?.sold_count ?? 0,
      bulky: !!p.tag?.is_bulky_item, grosir: !!p.tag?.wholesale, paket: !!p.tag?.has_bundle_deal, kombo: !!p.tag?.has_add_on_deal, ssp: !!p.tag?.ssp, komisi_ams: !!p.tag?.has_ams_commission,
      min_beli: info.min_purchase_limit ?? null, kondisi: info.condition ?? null, foto: info.images?.length ?? null, video: info.video_list?.length ?? 0, atribut: info.attributes?.length ?? null,
      berat: info.weight || null, dimensi: info.dimension || null,
      models,
      p30: pf ? { penjualan: pf.confirmed_sales, unit: pf.confirmed_units, pesanan: pf.confirmed_orders, pengunjung: pf.uv, ctr: pf.ctr, konversi: pf.uv_to_confirmed_buyers_rate, keranjang: pf.add_to_cart_units, bounce: pf.bounce_rate, repeat: pf.repeat_confirmed_order_rate, impresi: pf.product_card_impressions } : null,
    });
    await c.sleep(150);
  }

  // ---------- Penjualan & trafik ----------
  S.tren = await safe('tren', async () => {
    const r = (await api('/api/mydata/v3/sales/overview/trends/?period=past30days&start_time=0&end_time=0')).result || {};
    const blok = n => ({ penjualan: sum(lastN(r.confirmed_sales, 7, n)), pesanan: sum(lastN(r.confirmed_orders, 7, n)), pembeli: sum(lastN(r.confirmed_buyers, 7, n)), pengunjung: sum(lastN(r.shop_uv, 7, n)) });
    return {
      d30: { penjualan: sum(r.confirmed_sales), pesanan: sum(r.confirmed_orders), unit: sum(r.confirmed_units), pembeli: sum(r.confirmed_buyers), pengunjung: sum(r.shop_uv) },
      d7: blok(0), d7_sebelumnya: blok(7),
      hari_tanpa_pesanan_7: lastN(r.confirmed_orders, 7).filter(p => !p.value).length,
    };
  });
  S.sumber_trafik = await safe('sumber trafik', async () => (await api('/api/mydata/v1/dashboard/traffic-sources/?start_time=0&end_time=0&period=past30days&order_type=confirmed&need_paid_ads=true')).result?.overview);

  // ---------- Kesehatan ----------
  S.kesehatan = await safe('kesehatan', async () => {
    const ov = (await api('/api/accounthealth/v1/sc/shops/overview')).data;
    const ml = (await api('/api/accounthealth/v1/sc/shops/metric_list')).data?.metric_list || [];
    const m = id => ml.find(x => x.metric_id === id);
    const star = await api('/api/sellergrowth/v1/shop_performance/index/');
    const rating = (await api('/api/v3/settings/get_rating_dashboard/')).data;
    const info = (await api('/api/v3/general/get_shop_info')).data;
    return {
      poin_penalti: ov?.penalty_point, metrik_gagal: ov?.failed_metric_count, performa: ov?.performance_rating,
      chat_dibalas: m(11) && { nilai: Number(m(11).display_value), target: Number(m(11).target_value), lulus: m(11).compare_result },
      rating: info?.rating_star, rating_target: m(22) && Number(m(22).target_value),
      masa_kemas: m(4) && { nilai: Number(m(4).display_value), target: Number(m(4).target_value), lulus: m(4).compare_result },
      metrik_gagal_detail: ml.filter(x => x.compare_result === false).map(x => ({ id: x.metric_id, nilai: x.display_value, target: x.target_value })),
      status_star_ps: star?.shop_performance_ps_status, star_metrik_tidak_lulus: star?.not_meet_metric_count,
      ulasan_30: rating?.metric?.ratings_received, tingkat_ulasan: rating?.metric?.order_review_rate, ulasan_buruk_belum_dibalas: rating?.unreplied_bad_ratings,
    };
  });

  // ---------- Program, promo, iklan, pesanan, kampanye ----------
  const KODE = { FSS: 'gox', CCB: 'promo_xtra', CCBP: 'promo_xtra_plus', LXT: 'live_xtra', VXT: 'video_xtra' };
  S.program = await safe('program', async () => (await api('/api/sellergrowth/v1/sellerprogram/program/shop/cpp_list/')).data.items.map(i => ({ id: i.program_id, kode: i.cpp_category, nama: KODE[i.cpp_category] || i.cpp_category, aktif: i.shop_program_status === 1, sejak: i.onboarding_time })));
  S.promo = await safe('promo', async () => {
    const v = (await api('/api/marketing/v3/voucher/list/?offset=0&limit=50&promotion_type=0')).data?.voucher_list || [];
    const b = (await api('/api/marketing/v3/bundle_deal/list/?offset=0&limit=50&time_status=1')).data?.bundle_deal_list || [];
    const ad = (await api('/api/marketing/v3/add_on_deal/list/?count=50&offset=0&status=0&sub_type=2')).data?.add_on_deal_list || [];
    const fp = (await api('/api/marketing/v4/follow_prize/list/?offset=0&limit=10')).data?.follow_prize_list || [];
    const fs_ = (await api('/api/marketing/v4/shop_flash_sale/get_shop_flash_sale_list/?offset=0&limit=10&type=0')).data?.flash_sale_list || [];
    const d = await api('/api/marketing/v3/public/discount/list/', { method: 'POST', body: { offset: 0, limit: 10 } });
    const dl = d?.data?.discount_list || d?.data?.list || [];
    return {
      voucher_aktif: v.filter(x => aktif(x.start_time, x.end_time)).map(x => ({ nama: x.name, nilai: x.value, persen: x.discount, min_belanja: x.min_price, kuota: x.usage_limit, terpakai: x.current_usage })),
      paket_aktif: b.filter(x => aktif(x.start_time, x.end_time)).map(x => x.extinfo?.name),
      kombo_aktif: ad.filter(x => aktif(x.start_time, x.end_time)).length,
      voucher_ikuti_toko: fp.filter(x => aktif(x.start_time, x.end_time)).length,
      flash_sale_toko: fs_.filter(x => aktif(x.start_time, x.end_time)).length,
      diskon_aktif: dl.filter(x => aktif(x.start_time, x.end_time)).length,
    };
  });
  S.iklan = await safe('iklan', async () => { const w = (await api('/api/pas/v1/wallet/get/')).data; return { saldo: w?.ads_credit?.total, biaya_hari_ini: w?.ads_expense_today?.total }; });
  S.pesanan = await safe('pesanan', async () => { const j = await api('/api/v3/order/get_order_list_to_ship_meta', { method: 'POST', body: {} }); return { perlu_dikirim: j.data?.order_status?.['100'] ?? null }; });
  S.kampanye = await safe('kampanye', async () => (await api('/api/marketing/v4/public/get_marketing_center_campaign_list/?language=id')).data.campaign_list
    .map(k => ({ nama: k.campaign_name, url: k.url, mulai: k.campaign_start_time, selesai: k.campaign_end_time, tutup_nominasi: k.earliest_nomination_end_time, tutup_terakhir: k.latest_nomination_end_time, jenis: k.campaign_scene }))
    .filter(k => k.tutup_nominasi && k.tutup_nominasi < 4e9));
  tab.close();

  // ---------- Profil (merge, jangan timpa isian user) ----------
  const dir = c.dataDir(toko.shop_id);
  const profPath = path.join(dir, 'profil.json');
  const lama = fs.existsSync(profPath) ? JSON.parse(fs.readFileSync(profPath, 'utf8')) : {};
  const progAktif = Object.fromEntries((S.program._error ? [] : S.program).filter(p => p.aktif).map(p => [p.nama, true]));
  const prof = {
    shop_id: toko.shop_id, nama: toko.nama, port,
    program: { gox: false, promo_xtra: false, promo_xtra_plus: false, pph22: false, umk: false, iklan_gox: false, ...lama.program, ...progAktif },
    catatan: lama.catatan || 'Isi `target` (uang bersih per pcs yang diinginkan) dan `qty` (min. beli per pesanan) per baris. pph22/umk/iklan_gox diisi user.',
    produk: [],
  };
  const lamaKey = new Map((lama.produk || []).map(p => [`${p.item_id}:${p.model_id ?? ''}`, p]));
  for (const p of S.produk) {
    const rows = p.models.length > 1 ? p.models.map(m => ({ model_id: m.id, nama: `${p.nama} [${m.nama}]`, harga: m.harga, ukuran: m.bulky || p.bulky ? 'khusus' : 'biasa' }))
      : [{ model_id: p.models[0]?.id ?? null, nama: p.nama, harga: p.harga_min, ukuran: p.bulky ? 'khusus' : 'biasa' }];
    for (const r of rows) {
      const old = lamaKey.get(`${p.id}:${r.model_id ?? ''}`) || {};
      prof.produk.push({ item_id: p.id, ...r, kategori: p.kategori, admin: old.admin ?? null, gox_grup: old.gox_grup ?? null, qty: old.qty ?? p.min_beli ?? 1, target: old.target ?? null, ...(old.sku ? { sku: old.sku } : {}) });
    }
  }
  fs.writeFileSync(profPath, JSON.stringify(prof, null, 1));
  fs.mkdirSync(path.join(dir, 'snapshots'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'snapshots', today + '.json'), JSON.stringify(S, null, 1));

  // ---------- Temuan ----------
  const T = [];
  const add = (lvl, teks) => T.push({ lvl, teks });
  const K = S.kesehatan;
  if (!K._error) {
    if (K.poin_penalti >= 3) add('MERAH', `Poin penalti ${K.poin_penalti} (tier sanksi mulai 3).`); else if (K.poin_penalti >= 2) add('KUNING', `Poin penalti ${K.poin_penalti}: satu pelanggaran lagi = sanksi; Star+ butuh <2.`);
    if (K.chat_dibalas && !K.chat_dibalas.lulus) add('MERAH', `Chat dibalas ${K.chat_dibalas.nilai}% < target ${K.chat_dibalas.target}% (syarat Star). Balas semua chat <12 jam.`);
    if (K.rating_target && K.rating < K.rating_target) add('MERAH', `Rating ${K.rating?.toFixed(2)} < ${K.rating_target}.`);
    if (K.masa_kemas && !K.masa_kemas.lulus) add('MERAH', `Masa pengemasan ${K.masa_kemas.nilai} > target ${K.masa_kemas.target} hari.`);
    if (K.ulasan_buruk_belum_dibalas) add('KUNING', `${K.ulasan_buruk_belum_dibalas} ulasan buruk belum dibalas.`);
  }
  if (S.pesanan?.perlu_dikirim) add('MERAH', `${S.pesanan.perlu_dikirim} pesanan perlu dikirim: cek batas kirim hari ini.`);
  const tr = S.tren;
  if (tr && !tr._error) {
    if (tr.d30.pesanan < 20) add('KUNING', `Pesanan 30 hari ${tr.d30.pesanan} (<20): syarat volume Star bisa gagal (≥20 transaksi atau Rp20 jt, ≥10 pembeli).`);
    if (tr.d7_sebelumnya.pengunjung && tr.d7.pengunjung / tr.d7_sebelumnya.pengunjung < 0.7) add('KUNING', `Pengunjung 7 hari turun ${Math.round((1 - tr.d7.pengunjung / tr.d7_sebelumnya.pengunjung) * 100)}% vs 7 hari sebelumnya.`);
    if (tr.hari_tanpa_pesanan_7 >= 3) add('KUNING', `${tr.hari_tanpa_pesanan_7} dari 7 hari terakhir tanpa pesanan.`);
  }
  for (const p of S.produk) {
    if (p.stok === 0) add('MERAH', `Stok 0 tapi live: "${p.nama}" (risiko pembatalan = poin). Arsipkan atau isi stok.`);
    for (const m of p.models.length > 1 ? p.models : []) if (m.stok === 0 && p.stok > 0) add('KUNING', `Variasi stok 0: "${p.nama}" [${m.nama}].`);
    if (/\b(promo|ori|original|100% asli|termurah)\b/i.test(p.nama)) add('KUNING', `Judul berisi kata promosi/klaim ("${p.nama}"): rawan pelanggaran nama produk.`);
    if (p.foto != null && p.foto < 3) add('KUNING', `Foto hanya ${p.foto}: "${p.nama}" (ideal 6–9 + video).`);
    if (p.kondisi === 2) add('KUNING', `Produk bekas: "${p.nama}" — wajib keterangan kondisi jelas (aturan Star).`);
  }
  const P = S.promo;
  if (P && !P._error && !P.voucher_aktif.length && !P.paket_aktif.length && !P.kombo_aktif && !P.diskon_aktif && !P.voucher_ikuti_toko)
    add('KUNING', 'Tidak ada alat promo toko yang aktif (voucher, paket, kombo, diskon, voucher ikuti toko).');

  // ---------- Cek harga vs target ----------
  const cekHarga = prof.produk.map(r => {
    try {
      const komp = f.komponen({ admin: r.admin, kategori: r.kategori, goxGrup: r.gox_grup, ukuran: r.ukuran, gox: prof.program.gox, promoXtra: prof.program.promo_xtra, promoXtraPlus: prof.program.promo_xtra_plus, pph22: prof.program.pph22, umk: prof.program.umk, iklanGox: prof.program.iklan_gox });
      const h = f.hitung({ harga: r.harga, qty: r.qty, komp });
      const o = { nama: r.nama, qty: r.qty, harga: r.harga, bersih: h.bersih, target: r.target, pct: komp.reduce((s, k) => s + k.pct, 0) };
      if (r.target != null) { o.rek = f.hargaUntuk({ target: r.target, qty: r.qty, komp }); o.verdict = f.verdict(h.bersih, r.target); if (o.verdict !== 'LANJUT') add(o.verdict === 'TOLAK' ? 'MERAH' : 'KUNING', `Harga di bawah target: "${r.nama}" bersih ${f.rp(h.bersih)} < ${f.rp(r.target)} → naikkan ke ${f.rp(o.rek)}.`); }
      return o;
    } catch (e) { return { nama: r.nama, error: e.message }; }
  });

  // ---------- Laporan ----------
  const L = [];
  const rp = v => (v == null ? '–' : f.rp(v));
  L.push(`# Analisa toko: ${toko.nama} (#${toko.shop_id})`, '', `Data per ${today} (port ${port}). Dibuat oleh scripts/analisa-toko.js — read-only.`, '');
  L.push('## Temuan (urut prioritas)', '');
  for (const lvl of ['MERAH', 'KUNING']) for (const t of T.filter(x => x.lvl === lvl)) L.push(`- **${lvl}** ${t.teks}`);
  if (!T.length) L.push('- Tidak ada temuan otomatis.');
  L.push('', '## Ringkasan', '');
  if (tr && !tr._error) {
    const d = tr.d30;
    L.push('| Metrik | 30 hari | 7 hari | 7 hari sebelumnya |', '|---|---|---|---|',
      `| Penjualan | ${rp(d.penjualan)} | ${rp(tr.d7.penjualan)} | ${rp(tr.d7_sebelumnya.penjualan)} |`,
      `| Pesanan | ${d.pesanan} | ${tr.d7.pesanan} | ${tr.d7_sebelumnya.pesanan} |`,
      `| Pembeli | ${d.pembeli} | ${tr.d7.pembeli} | ${tr.d7_sebelumnya.pembeli} |`,
      `| Pengunjung | ${d.pengunjung} | ${tr.d7.pengunjung} | ${tr.d7_sebelumnya.pengunjung} |`,
      `| Konversi (pembeli/pengunjung) | ${d.pengunjung ? pct(d.pembeli / d.pengunjung) : '–'} | | |`,
      `| Rata-rata per pesanan | ${d.pesanan ? rp(d.penjualan / d.pesanan) : '–'} | | |`, '');
  } else L.push(`- Tren: ${tr?._error}`, '');
  const st = S.sumber_trafik;
  if (st && !st._error) L.push(`Sumber penjualan 30 hari: kartu produk ${pct(st.product_card_ratio || 0)}, live ${pct(st.live_ratio || 0)}, video ${pct(st.video_ratio || 0)}, affiliate ${pct(st.affiliate_ratio || 0)}, iklan ${pct(st.paid_ads_ratio || 0)}.`, '');
  if (!K._error) L.push(`Kesehatan: poin penalti ${K.poin_penalti}, chat dibalas ${K.chat_dibalas?.nilai ?? '–'}% (target ${K.chat_dibalas?.target ?? '–'}%), rating ${K.rating?.toFixed(2)}, masa kemas ${K.masa_kemas?.nilai ?? '–'} hari, ulasan 30 hari ${K.ulasan_30} (tingkat ulasan ${K.tingkat_ulasan != null ? pct(K.tingkat_ulasan) : '–'}).`, '');
  L.push(`Program aktif: ${S.program._error || S.program.filter(p => p.aktif).map(p => `${p.nama} (sejak ${p.sejak})`).join(', ') || 'tidak ada'}.`);
  L.push(`Promo toko aktif: ${P._error || `voucher ${P.voucher_aktif.length}, paket ${P.paket_aktif.length}, kombo ${P.kombo_aktif}, diskon ${P.diskon_aktif}, voucher ikuti toko ${P.voucher_ikuti_toko}, flash sale toko ${P.flash_sale_toko}`}.`);
  L.push(`Iklan: saldo ${rp(S.iklan?.saldo)}. Pesanan perlu dikirim: ${S.pesanan?.perlu_dikirim ?? '–'}.`, '');
  L.push('## Produk (30 hari)', '', '| Produk | Kategori | Harga | Stok | Terjual 30h | Pengunjung | Konversi | Foto/Video | Catatan |', '|---|---|---|---|---|---|---|---|---|');
  for (const p of [...S.produk].sort((x, y) => (y.p30?.penjualan || 0) - (x.p30?.penjualan || 0))) {
    const cat = [p.bulky && 'ukuran khusus', p.paket && 'paket', p.grosir && 'grosir', p.ada_diskon && 'diskon', p.ssp && 'SSP', p.kondisi === 2 && 'bekas', p.min_beli > 1 && `min beli ${p.min_beli}`].filter(Boolean).join(', ');
    L.push(`| ${p.nama} | ${(p.kategori || '').split(' > ').pop() || '–'} | ${p.harga_min === p.harga_max ? rp(p.harga_min) : rp(p.harga_min) + '–' + rp(p.harga_max)} | ${p.stok} | ${p.p30?.unit ?? '–'} | ${p.p30?.pengunjung ?? '–'} | ${p.p30?.konversi != null ? pct(p.p30.konversi) : '–'} | ${p.foto ?? '–'}/${p.video} | ${cat} |`);
  }
  L.push('', '## Harga vs target bersih', '', `Program dipakai hitung: ${Object.entries(prof.program).filter(([k, v]) => v && !/live|video/.test(k)).map(([k]) => k).join(', ') || 'tidak ada'}. Isi \`target\` di ${profPath} untuk verdict.`, '', '| Produk | Qty | Harga | Potongan % | Bersih/pcs | Target | Harga rekomendasi | Verdict |', '|---|---|---|---|---|---|---|---|');
  for (const r of cekHarga) L.push(r.error ? `| ${r.nama} | – | – | – | – | – | – | ${r.error} |` : `| ${r.nama} | ${r.qty} | ${rp(r.harga)} | ${r.pct.toFixed(2)}% | ${rp(r.bersih)} | ${rp(r.target)} | ${rp(r.rek)} | ${r.verdict || 'isi target'} |`);
  if (S.kampanye && !S.kampanye._error) {
    L.push('', '## Kampanye & tenggat nominasi', '', '| Kampanye | Tutup nominasi (WIB) | Periode |', '|---|---|---|');
    const wib = s => new Date((s + 7 * 3600) * 1000).toISOString().replace('T', ' ').slice(0, 16);
    for (const k of S.kampanye.filter(k => k.tutup_terakhir > nowSec || k.tutup_nominasi > nowSec).sort((x, y) => x.tutup_nominasi - y.tutup_nominasi))
      L.push(`| ${k.nama} | ${wib(k.tutup_nominasi)}${k.tutup_terakhir && k.tutup_terakhir !== k.tutup_nominasi ? ' s.d. ' + wib(k.tutup_terakhir) : ''} | ${wib(k.mulai).slice(0, 10)} – ${wib(k.selesai).slice(0, 10)} |`);
  }
  const errs = [S.tren, S.sumber_trafik, S.kesehatan, S.program, S.promo, S.iklan, S.pesanan, S.kampanye, perf].filter(x => x?._error).map(x => x._error);
  if (errs.length) L.push('', '## Data yang gagal diambil', '', ...errs.map(e => '- ' + e));
  const lapDir = path.join(dir, 'laporan'); fs.mkdirSync(lapDir, { recursive: true });
  const lap = path.join(lapDir, `analisa-${today}.md`);
  fs.writeFileSync(lap, L.join('\n') + '\n');
  console.log(L.join('\n'));
  console.error(`\nTersimpan: ${lap}\nProfil: ${profPath}`);
  process.exit(T.some(t => t.lvl === 'MERAH') ? 2 : 0);
});
