#!/usr/bin/env node
// TUGAS PERTAMA skill: analisa toko + semua produk (read-only). Wajib dijalankan sebelum saran apa pun.
//   node analisa-toko.js --port 9222 [--shop <shop_id>] [--detail]
//   node analisa-toko.js --dari-snapshot <file.json> [--profil <profil.json>] [--tulis] [--sekarang <ISO>]
//     offline, tanpa browser. Tanpa --tulis: laporan ke stdout saja (tidak menulis file).
//     --tulis: juga simpan <SHOPEE_DATA_DIR|./shopee-data>/<shop_id>/laporan/analisa-<tgl>.md (tgl = hari ini WIB / --sekarang);
//              ditolak (exit 1) bila umur snapshot > 7 hari atau tidak diketahui (Aturan 0).
//     --sekarang <ISO>: waktu acuan untuk umur snapshot, promo/kampanye aktif, dan tanggal laporan (uji/replay).
// Menulis ke <cwd>/shopee-data/<shop_id>/ (mode browser):
//   snapshots/<YYYY-MM-DD>.json   data mentah ringkas (schema_version, data pembeli diredaksi)
//   profil.json                   draf profil toko + produk (`tipe_toko`/`program.mall` dari API; `target`, `qty`, `hpp` diisi user, tidak ditimpa)
//   laporan/analisa-<YYYY-MM-DD>.md
// Penilaian & laporan ada di lib-analisa.js (fungsi murni).
// Exit: 0 OK · 2 ada temuan MERAH · 3 sesi/browser · 4 shop_id salah
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const A = require('./lib-analisa');

const a = c.args();
const port = Number(a.port || 9222);
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // WIB
const nowSec = Date.now() / 1000;
const sum = arr => (arr || []).reduce((s, p) => s + (p.value || 0), 0);
const lastN = (arr, n, skip = 0) => (arr || []).slice(-(n + skip), skip ? -skip : undefined);
const aktif = (s, e) => s <= nowSec && nowSec <= e;

// Snapshot terbaru di folder yang sama dengan nama (tanggal) lebih awal dari `sebelum`.
function snapshotSebelumnya(dir, sebelum) {
  const f = fs.existsSync(dir) ? fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x < sebelum).sort().pop() : null;
  try { return f ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : null; } catch { return null; } // snapshot lama rusak: abaikan, jangan gagalkan analisa
}

function lapor({ temuan, laporan_md }, simpan) {
  if (simpan) { fs.mkdirSync(path.dirname(simpan), { recursive: true }); fs.writeFileSync(simpan, laporan_md); }
  console.log(laporan_md);
  process.exit(temuan.some(t => t.lvl === 'MERAH') ? 2 : 0);
}

function offline() {
  if (a['dari-snapshot'] === true) throw new Error('Pakai: --dari-snapshot <file.json> [--profil <profil.json>] [--tulis] [--sekarang <ISO>]');
  const sekarang = a.sekarang ? Date.parse(a.sekarang) : Date.now();
  if (a.sekarang && !Number.isFinite(sekarang)) throw new Error('--sekarang bukan tanggal ISO yang sah: ' + a.sekarang);
  const file = path.resolve(a['dari-snapshot']);
  const S = A.migrasi(JSON.parse(fs.readFileSync(file, 'utf8')));
  const profPath = a.profil ? path.resolve(a.profil) : path.join(path.dirname(file), '..', 'profil.json');
  const lama = fs.existsSync(profPath) ? JSON.parse(fs.readFileSync(profPath, 'utf8')) : {};
  if (a.profil && !fs.existsSync(profPath)) throw new Error('Profil tidak ditemukan: ' + profPath);
  const prof = A.buatProfil(S, lama);
  let simpan = null;
  if (a.tulis) {
    if (!S.toko?.shop_id) throw new Error('--tulis: snapshot tanpa toko.shop_id');
    const umurHari = (sekarang - Date.parse(S.diambil)) / 864e5;
    if (!(umurHari >= 0)) throw new Error('--tulis ditolak: umur snapshot tidak diketahui / di masa depan. Ambil ulang data toko.');
    if (umurHari > 7) throw new Error(`--tulis ditolak: snapshot ${S.tanggal} berumur ${Math.floor(umurHari)} hari (> 7, Aturan 0). Ambil ulang data toko.`);
    const tgl = new Date(sekarang + 7 * 3600e3).toISOString().slice(0, 10); // WIB
    simpan = path.join(c.dataDir(S.toko.shop_id, 'laporan'), `analisa-${tgl}.md`);
    console.error(`Tersimpan: ${simpan} (sumber: snapshot ${S.tanggal})`);
  }
  lapor(A.nilai(S, prof, { sebelumnya: snapshotSebelumnya(path.dirname(file), path.basename(file)), profPath, sekarang }), simpan);
}

async function safe(label, fn) {
  try { return await fn(); } catch (e) { if (e.exit === 3 || e.exit === 4) throw e; return { _error: `${label}: ${e.message}` }; }
}

c.main(async () => {
  if (a.help) { const L = fs.readFileSync(__filename, "utf8").split("\n"); return console.log(L.slice(1, L.findIndex((l, i) => i && !l.startsWith("//"))).map(l => l.slice(3)).join("\n")); }
  if (a['dari-snapshot']) return offline();
  const tab = await c.seller(port);
  const toko = await c.guard(tab, a.shop);
  const api = (p, o) => c.api(tab, p, o);
  const S = { schema_version: A.SCHEMA_VERSION, tanggal: today, diambil: new Date().toISOString(), toko, port };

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
      id: p.id, nama: p.name, kategori: kat || null, create_time: p.create_time ?? null,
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

  // Sinyal toko baru (toko-baru.md §1). Endpoint POST baca-saja yang sama dengan operasional.js gudang.
  const metrik = await safe('toko baru', async () => (await api('/api/mkt/cmt/commonscene/get_shop_metric', { method: 'POST', body: {} }))?.data || {});
  S.toko = { ...S.toko, is_new_shop: metrik?._error ? null : metrik.is_new_shop ?? null };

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
    const akhir = (jenis, arr, nama) => arr.filter(x => aktif(x.start_time, x.end_time)).map(x => ({ jenis, nama: nama(x) ?? null, mulai: x.start_time, selesai: x.end_time }));
    return {
      berakhir: [...akhir('voucher', v, x => x.name), ...akhir('paket', b, x => x.extinfo?.name), ...akhir('kombo', ad, x => x.add_on_deal_name ?? x.name), ...akhir('voucher_ikuti_toko', fp, x => x.name), ...akhir('flash_sale', fs_, () => null), ...akhir('diskon', dl, x => x.name ?? x.title)],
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

  if (perf?._error) S.performa_error = perf._error;

  // ---------- Simpan (profil merge, snapshot diredaksi) + nilai ----------
  const dir = c.dataDir(toko.shop_id);
  const profPath = path.join(dir, 'profil.json');
  const lama = fs.existsSync(profPath) ? JSON.parse(fs.readFileSync(profPath, 'utf8')) : {};
  const prof = A.buatProfil(S, lama);
  fs.writeFileSync(profPath, JSON.stringify(prof, null, 1));
  const snapDir = path.join(dir, 'snapshots');
  fs.mkdirSync(snapDir, { recursive: true });
  const sebelumnya = snapshotSebelumnya(snapDir, today + '.json');
  const SR = A.redaksi(S);
  fs.writeFileSync(path.join(snapDir, today + '.json'), JSON.stringify(SR, null, 1));
  const lap = path.join(dir, 'laporan', `analisa-${today}.md`);
  console.error(`Tersimpan: ${lap}\nProfil: ${profPath}\nTipe toko: ${prof.tipe_toko || 'tidak diketahui (isi tipe_toko di profil) [cek]'}${prof.program.mall ? ' (biaya Mall dipakai)' : ''}${A.catatanMall(S, prof) ? ' ' + A.catatanMall(S, prof) : ''}\n`);
  lapor(A.nilai(SR, prof, { sebelumnya, profPath }), lap);
});
