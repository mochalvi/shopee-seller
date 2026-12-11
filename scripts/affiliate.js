#!/usr/bin/env node
// Affiliate (AMS) & konten Live/Video: kalkulator komisi (offline) + kolektor baca-saja. Bantuan: node affiliate.js --help
// Logika = fungsi murni yang diekspor (diuji di tests/affiliate.test.js). Rujukan aturan & sumber: references/iklan-affiliate-konten.md §4–5.
// Satuan (eksplorasi 10-12-2026): AMS REST uang Rp ×100.000, tarif persen ×1.000; /api/supply (Live/Video) Rp biasa, durasi ms.
// GraphQL AMS hanya `query` (guard cdp.js menolak mutation). AutoAdd/QuickCreate hanya ada sebagai mutation -> TIDAK dibaca.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');
const k = require('./lib-kolektor');
const f = require('./fees');

const BANTUAN = `Affiliate (AMS) & konten Live/Video.

  node affiliate.js komisi --harga <Rp/pcs> --tarif <%> [--tl <% pesanan tidak langsung>] [--qty 1] [--diskon <Rp/pcs>]
        [--voucher <Rp/pesanan> [--voucher-shopee]] [--hpp <Rp/pcs> | --target <Rp bersih/pcs>] [--mcn 10,15,20 (desimal pakai titik)] [--rek-min <%>]
        [--laba-min <15% | 7,5 | Rp5000 | 5.000>]  laba minimum per pcs di atas HPP (% harga jual atau Rp). Persen: "15%" atau
                                   desimal 7,5/7.5; bulat < 100 tanpa tanda = persen. Rupiah: "Rp…", ribuan 5.000, atau >= 1000.
                                   Bulat 100–999 tanpa tanda = ambigu (error, tulis "Rp500").
        Dengan --kategori: --rek-min default = patokan edu 11241 [cek]. Dengan --kategori + --hpp (tanpa --laba-min): tarif maks
                                   aman dari batas bawah margin kategori (sebelum komisi) dicetak sebagai CATATAN informasi saja,
                                   tidak mengubah keputusan. Kategori tanpa angka margin (mis. aksesoris HP "Tinggi") = tanpa patokan.
        + opsi biaya harga.js: --admin <%> | --kategori "L1 > L2 > L3"  --gox [--gox-grup A..H] [--ukuran khusus]
          --promo-xtra | --promo-xtra-plus  --mall --pph22 --umk --iklan-gox --kanal live|video
        -> komisi/pcs (+PPN 11%), bersih sebelum/sesudah, tarif maks IMPAS (laba 0 terhadap HPP/target) dan tarif maks AMAN
           (laba >= laba minimum), harga baru agar bersih tetap,
           kelayakan Promo MCN (tarif min promo <= tarif maks)
  node affiliate.js status   --port <p> --shop <shop_id> [--tarif-maks <%>]   kolektor -> shopee-data/<shop>/affiliate/<tgl>.json
  node affiliate.js konversi --port <p> --shop <shop_id> [--hari 30] [--sampai YYYY-MM-DD]   (rentang <= 30 hari; tanpa nama/username affiliate)
  node affiliate.js konten   --port <p> --shop <shop_id> [--dim 30d|7d|1d]
  node affiliate.js <status|konversi|konten> --file <snapshot.json>   ringkas ulang tanpa browser
  Semua: --json. Exit: 0 OK · 2 ada PERINGATAN/TIDAK LAYAK · 1 error · 3-6 lihat cdp.js`;

const PPN = 1.11;            // komisi AMS + PPN 11% (laporan konversi: expense = komisi × 1,11, 10/10 pesanan; edu 11241)
const CAP = 80, CAP_PERINGATAN = 30, MIN_TOKO = 0.5; // config/ams & GetShopCampaignMinCommissionRate, eksplorasi 10-12-2026
const HARI = 86400;
const arr = x => (Array.isArray(x) ? x : []);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
const rp = x => (x == null ? '–' : f.rp(x));

// ---------- K11: kalkulator komisi (offline) ----------
// Komisi per pcs dari harga dibayar pembeli (setelah diskon & voucher, tanpa ongkir). tl = % pesanan tidak langsung (dibayar 50%).
function komisiRp({ bayar, tarif, tl = 0 }) {
  const faktor = 1 - 0.5 * (tl || 0) / 100, sebelum = bayar * tarif / 100 * faktor;
  return { faktor, sebelum_ppn: sebelum, ppn: sebelum * (PPN - 1), total: Math.round(sebelum * PPN + 1e-6) };
}

// Harga ...99 terendah (>= harga awal) dengan bersih/pcs setelah komisi >= bersih awal tanpa komisi.
function hargaTetap(o, bersihAwal) {
  let h = Math.ceil(o.harga / 100) * 100 - 1;
  if (h < o.harga) h += 100;
  for (let i = 0; i < 5000; i++, h += 100) if (f.tumpuk({ ...o, harga: h, diskon: o.diskon || 0 }).bersih >= bersihAwal) return h;
  return null;
}

// Patokan bila --kategori diberikan (keyakinan rendah, [cek]). laba = batas bawah "Margin tipikal" references/kategori.md §1
// (laba SEBELUM iklan/komisi, % harga jual) -> hanya PATOKAN INFORMATIF (catatan), tidak mengubah keputusan; null bila dokumen
// tidak memberi angka ("Tinggi"/"Sedang"/"Bervariasi"). "Tipis" = 5% [cek]. rek = batas bawah patokan tarif edu 11241
// (FMCG/kebutuhan harian 8–10% · fashion 8–10% · lifestyle 6–8% · elektronik 2–4%, aksesoris 4–6%).
const PATOKAN_KATEGORI = [
  { l1: /^(Pakaian Wanita|Pakaian Pria|Fashion Muslim|Fashion Bayi & Anak|Sepatu Pria|Sepatu Wanita|Tas Pria|Tas Wanita|Aksesoris Fashion|Jam Tangan|Koper & Tas Travel)$/i, grup: 'fashion', laba: 18, rek: 8 },
  { l1: /^(Makanan & Minuman|Ibu & Bayi|Kesehatan)$/i, grup: 'FMCG/kebutuhan harian', laba: 5, rek: 8 },
  { l1: /^Perawatan & Kecantikan$/i, grup: 'kecantikan (lifestyle)', laba: 15, rek: 6 },
  { l1: /^Perlengkapan Rumah$/i, l2: /^(Perlengkapan Dapur|Peralatan Makan)$/i, grup: 'rumah tangga – dapur & makan (lifestyle)', laba: 12, rek: 6 },
  { l1: /^Perlengkapan Rumah$/i, l2: /^Perawatan Rumah$/i, grup: 'rumah tangga – perawatan rumah (lifestyle)', laba: 5, rek: 6 },
  { l1: /^Perlengkapan Rumah$/i, grup: 'rumah tangga (lifestyle)', laba: null, rek: 6 },
  { l1: /^Handphone & Aksesoris$/i, l2: /^Aksesoris/i, grup: 'aksesoris elektronik', laba: null, rek: 4 },
  { l1: /^(Handphone & Aksesoris|Elektronik|Komputer & Aksesoris|Kamera & Drone|Audio|Gaming & Konsol)$/i, grup: 'elektronik', laba: 5, rek: 2 },
];
const PATOKAN_LAIN = { grup: 'lifestyle/lainnya', laba: null, rek: 6 };
function patokanKategori(kat) {
  const [l1 = '', l2 = ''] = String(kat || '').split('>').map(x => x.trim());
  if (!l1) return null;
  const p = PATOKAN_KATEGORI.find(x => x.l1.test(l1) && (!x.l2 || x.l2.test(l2))) || PATOKAN_LAIN;
  return { grup: p.grup, laba_min_pct: p.laba, rek_min: p.rek, sumber: 'kategori.md §1 (margin sebelum komisi, sekunder) & edu 11241 (tarif) — patokan [cek]' };
}
// Persen: "15%", atau desimal "7.5"/"7,5" (titik/koma desimal, sama dengan harga.js). Rupiah: "Rp5000", "5.000"/"5,000" (ribuan),
// atau bulat >= 1000. Bulat < 100 tanpa tanda = persen. Bulat 100–999 tanpa tanda = ambigu -> error (tulis "Rp500").
function bacaLabaMin(v) {
  if (v == null || v === true || v === '') return undefined;
  const s = String(v).trim().replace(/\s/g, '');
  const pctOk = n => { if (!(n >= 0 && n < 100)) throw new Error(`--laba-min persen tidak valid: "${v}" (0 sampai < 100)`); return { pct: n }; };
  if (/%$/.test(s)) return pctOk(Number(s.slice(0, -1).replace(',', '.')));
  if (/^rp/i.test(s)) { const n = Number(s.slice(2).replace(/[.,]/g, '')); if (!(n >= 0)) throw new Error(`--laba-min tidak valid: "${v}"`); return { rp: n }; }
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return { rp: Number(s.replace(/[.,]/g, '')) };
  if (/^\d+[.,]\d+$/.test(s)) return pctOk(Number(s.replace(',', '.')));
  if (!/^\d+$/.test(s)) throw new Error(`--laba-min tidak valid: "${v}" (pakai 15%, 7,5 atau Rp5000)`);
  const n = Number(s);
  if (n < 100) return { pct: n };
  if (n < 1000) throw new Error(`--laba-min "${v}" ambigu: persen harus < 100; tulis "Rp${n}" bila maksudnya Rupiah.`);
  return { rp: n };
}

// o: { harga, qty, komp, diskon, voucher, cofundPorsi, tarif, tl, hpp | target, mcn:[%], rekMin, labaMin: {pct}|{rp} }
function kalkulator(o) {
  const { tarif, tl = 0 } = o, dasar = { harga: o.harga, qty: o.qty || 1, komp: o.komp, diskon: o.diskon || 0, voucher: o.voucher || 0, cofundPorsi: o.cofundPorsi };
  const t0 = f.tumpuk({ ...dasar, amsPct: 0 }), t1 = f.tumpuk({ ...dasar, amsPct: tarif, amsTL: tl });
  const km = komisiRp({ bayar: t0.bayar_per_pcs, tarif, tl });
  const patokan = o.hpp ?? o.target ?? null, alasan = [], peringatan = [], catatan = [];
  // f.amsMaks dijepit ke 0: bila bersih tanpa komisi pun < patokan, tidak ada tarif yang layak (null, bukan 0%).
  const maks = tgt => (t0.bersih < tgt ? null : f.amsMaks({ ...dasar, amsTL: tl, target: tgt }));
  const tarifMaks = patokan != null ? maks(patokan) : null;
  if (patokan != null && tarifMaks == null) alasan.push(`Bersih tanpa komisi ${f.rp(t0.bersih)} sudah < ${o.hpp != null ? 'HPP' : 'target'} ${f.rp(patokan)}: tidak ada tarif yang impas (tarif maks: tidak ada).`);
  const out = { harga: o.harga, bayar_per_pcs: r2(t0.bayar_per_pcs), tarif, tl, faktor: km.faktor,
    komisi: { sebelum_ppn: r2(km.sebelum_ppn), ppn: r2(km.ppn), total: km.total, pct_harga: r2(km.total / o.harga * 100) },
    bersih_tanpa_komisi: t0.bersih, bersih_dengan_komisi: t1.bersih, patokan, patokan_jenis: o.hpp != null ? 'hpp' : o.target != null ? 'target' : null,
    laba_setelah_komisi: patokan != null ? t1.bersih - patokan : null, tarif_maks: tarifMaks, harga_tetap: hargaTetap({ ...dasar, amsPct: tarif, amsTL: tl }, t0.bersih) };
  // Tarif maks AMAN: sisakan laba minimum di atas HPP (impas != aman). Dengan --target saja, target dianggap sudah memuat laba.
  // Laba min dari user -> peringatan (memengaruhi keputusan). Dari patokan kategori -> catatan saja (informasi, keputusan tetap).
  if (o.labaMin) {
    const dariUser = !o.labaMinSumber || o.labaMinSumber === 'user', warn = dariUser ? peringatan : catatan;
    const labaRp = o.labaMin.pct != null ? Math.round(o.harga * o.labaMin.pct / 100) : o.labaMin.rp;
    const dasarAman = o.hpp != null ? o.hpp + labaRp : o.target ?? null;
    out.laba_min = { ...o.labaMin, rp: labaRp, sumber: o.labaMinSumber || 'user' };
    out.tarif_maks_aman = dasarAman != null ? maks(dasarAman) : null;
    if (dasarAman == null) catatan.push('--laba-min butuh --hpp (atau --target) untuk tarif maks aman.');
    else if (o.hpp == null) catatan.push('Tanpa --hpp, tarif maks aman = tarif maks terhadap target (target dianggap sudah memuat laba).');
    if (dasarAman != null && out.tarif_maks_aman == null && tarifMaks != null)
      warn.push(`Tarif maks aman: tidak ada. Bersih tanpa komisi ${f.rp(t0.bersih)} < ${o.hpp != null ? 'HPP + laba minimum' : 'target'} ${f.rp(dasarAman)}: laba minimum tidak tercapai bahkan di tarif 0%.`);
    if (out.tarif_maks_aman != null && tarif > out.tarif_maks_aman && !(tarifMaks != null && tarif > tarifMaks))
      warn.push(`Tarif ${tarif}% > tarif maks aman ${out.tarif_maks_aman}%: laba per pesanan affiliate < laba minimum ${f.rp(labaRp)}/pcs (masih di atas impas ${tarifMaks}%).`);
    if (o.rekMin != null && out.tarif_maks_aman != null && out.tarif_maks_aman < o.rekMin && !(tarifMaks != null && tarifMaks < o.rekMin))
      warn.push(`Tarif maks aman ${out.tarif_maks_aman}% < rekomendasi minimum ${o.rekMin}%: AMS hanya kompetitif dengan mengorbankan laba minimum.`);
  }
  if (tarif > CAP) alasan.push(`Tarif ${tarif}% di atas batas sistem ${CAP}% (config/ams).`);
  if (tarif > CAP_PERINGATAN) peringatan.push(`Tarif > ${CAP_PERINGATAN}%: Seller Centre menampilkan peringatan; pastikan memang disengaja.`);
  if (tarif < MIN_TOKO) peringatan.push(`Tarif < ${MIN_TOKO}%: di bawah minimum komisi level toko.`);
  if (tarifMaks != null && tarif > tarifMaks) alasan.push(`Tarif ${tarif}% > tarif maks ${tarifMaks}%: setiap pesanan affiliate membuat bersih < ${o.hpp != null ? 'HPP' : 'target'}.`);
  if (o.rekMin != null && tarif < o.rekMin) peringatan.push(`Tarif ${tarif}% < rekomendasi minimum kategori ${o.rekMin}%: affiliate cenderung tidak tertarik.`);
  if (o.rekMin != null && tarifMaks != null && tarifMaks < o.rekMin) peringatan.push(`Tarif maks ${tarifMaks}% < rekomendasi minimum ${o.rekMin}%: AMS sulit kompetitif di harga ini; pertimbangkan harga kanal affiliate (harga_tetap) atau paket bernilai lebih tinggi.`);
  out.mcn = arr(o.mcn).map(t => ({ tarif_min: t, layak: tarifMaks != null ? t <= tarifMaks : patokan != null ? false : null }));
  out.keputusan = alasan.length ? 'TIDAK LAYAK' : peringatan.length ? 'PERINGATAN' : 'LAYAK';
  return { ...out, alasan, peringatan, catatan };
}

// ---------- Kolektor (C21–C23) ----------
const AMS = '/api/v3/affiliateplatform/';
// Query GraphQL baca (dipangkas dari katalog eksplorasi 10-12-2026; field identitas affiliate/editor tidak diminta).
const Q = {
  GetShopMainCategoryQuery: 'query GetShopMainCategoryQuery { GetShopMainCategory { lv1GlobalBeCategoryId lv2GlobalBeCategoryId } }',
  GetRcmdCommissionRateByCategoryQuery: 'query GetRcmdCommissionRateByCategoryQuery($categoryIds: [Long!]) { GetRcmdCommissionRateByCategory(categoryIds: $categoryIds) { list { lv1GlobalBeCategoryId minRate maxRate categoryId } } }',
  GetShopCampaignMinCommissionRate: 'query GetShopCampaignMinCommissionRate { GetShopCampaignMinCommissionRate { minCommissionRate } }',
  QueryAmsOrderBillingRateForSellerWithCacheQuery: 'query QueryAmsOrderBillingRateForSellerWithCacheQuery { QueryAmsOrderBillingRateForSellerWithCache { config { validStartTime validEndTime status tagConfigs { tagId billingRate orderCap isSetOrderCap attributionModel } } } }',
  GetOpenCampaignProductsQuery: 'query GetOpenCampaignProductsQuery($cursor: String, $limit: Int) { GetOpenCampaignProducts(cursor: $cursor, limit: $limit) { itemList { itemId itemName commissionStatus commissionRate periodStartTime periodEndTime pendingTerminatedTime maxCommissionRateCurrentDay commissionProtectionList { commissionRate protectionPeriodEndTime } } totalCount cursor } }',
  SearchTargetCampaignQuery: 'query SearchTargetCampaignQuery($pageNum: Int, $pageSize: Int) { SearchTargetCampaign(pageNum: $pageNum, pageSize: $pageSize) { pagination { totalCount } list { commissionId periodStartTime periodEndTime status minRate maxRate } } }',
  GetFreeSampleConfigQuery: 'query GetFreeSampleConfigQuery { GetFreeSampleConfig { toPostExpiredDays refundableSampleTimeWindowDays refundableSampleOrderTargetMin refundableSampleOrderTargetMax refundableSampleOrderTargetDefault } }',
  GetSellerSamplesStatisticsQuery: 'query GetSellerSamplesStatisticsQuery { GetSellerSamplesStatistics { activeRefundableSampleRequestCnt activeFreeSampleRequestCnt } }',
  GetAmsMaxCommissionOptStatusQuery: 'query GetAmsMaxCommissionOptStatusQuery { GetAmsMaxCommissionOptStatus { status amsMaxConsentMode } }',
  GetMCNCampaignList: 'query GetMCNCampaignList($pageNum: Int, $pageSize: Int, $filter: AMSIMCNCampaignFilterInput, $sortRule: AMSMcnCampaignSortRule) { GetMCNCampaignList(pageNum: $pageNum, pageSize: $pageSize, filter: $filter, sortRule: $sortRule) { totalCount list { campaignId campaignStatus categoryIds totalCommissionRate registrationTime { start end } campaignPeriodTime { start end } sellerRegisteredProductsCount sellerApprovedProductsCount } } }',
};
const gqlBody = (nama, variables = {}) => ({ operationName: nama, query: Q[nama], variables });

// Awal/akhir periode WIB (epoch detik) untuk `hari` hari penuh s.d. tanggal `sampai` (YYYY-MM-DD, inklusif).
function rentang(sampai, hari = 30) {
  const akhir = Date.parse(sampai + 'T23:59:59+07:00') / 1000;
  return { mulai: akhir - hari * HARI + 1, akhir };
}
const kemarin = (now = new Date()) => k.tanggalWIB(new Date(now.getTime() - HARI * 1000));

// get(path, {method, body}) = baca() dari jalankanKolektor. Error per bagian dicatat, exit 3/5/6 dilempar.
function pembaca(get, err) {
  const rest = async p => { const j = await get(AMS + p); if (j?.code && j.code !== 0) throw new Error(`${p.split('?')[0]}: code ${j.code} ${j.msg || ''}`.trim()); return j?.data ?? j; };
  const gql = async (nama, v) => {
    const j = await get(AMS + 'gql?q=' + nama.replace(/Query$/, ''), { method: 'POST', body: gqlBody(nama, v) });
    if (j?.errors?.length) throw new Error(`${nama}: ${j.errors[0].message || 'error'}`);
    return j?.data?.[nama.replace(/Query$/, '')] ?? j?.data ?? null;
  };
  const coba = async (kunci, fn) => { try { return await fn(); } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  return { rest, gql, coba };
}

async function kumpulStatus(get, { shopId, sampai, maksHalaman = 4 }) {
  const err = {}, { rest, gql, coba } = pembaca(get, err), D = {};
  D.config = await coba('config', () => rest('config/ams'));
  D.izin = await coba('izin', () => rest('permission/initial'));
  D.beku = await coba('beku', () => get('/api/v1/affiliateplatform/commissions/frozen-status').then(j => j?.data ?? j));
  D.tagihan = await coba('tagihan', () => rest('validation/payment_info'));
  D.data_terakhir = await coba('data_terakhir', () => rest('dashboard/latest_report_date'));
  const tgl = (typeof D.data_terakhir === 'string' ? D.data_terakhir : D.data_terakhir?.date || D.data_terakhir?.latest_report_date) || sampai;
  const { mulai, akhir } = rentang(/^\d{4}-\d{2}-\d{2}$/.test(tgl) ? tgl : sampai, 30);
  D.periode = { mulai, akhir };
  D.harian = await coba('harian', () => rest(`dashboard/seller_daily?start_time=${mulai}&end_time=${akhir}&is_real_time=0&order_type=2&channel=0`));
  D.kategori = await coba('kategori', () => gql('GetShopMainCategoryQuery'));
  const ids = [D.kategori?.lv2GlobalBeCategoryId, D.kategori?.lv1GlobalBeCategoryId].filter(x => x != null && x !== '' && Number(x) !== 0).map(String);
  if (ids.length) D.rekomendasi = await coba('rekomendasi', () => gql('GetRcmdCommissionRateByCategoryQuery', { categoryIds: ids }));
  D.min_toko = await coba('min_toko', () => gql('GetShopCampaignMinCommissionRate'));
  D.tagih_tl = await coba('tagih_tl', () => gql('QueryAmsOrderBillingRateForSellerWithCacheQuery'));
  D.produk = await coba('produk', async () => {
    const item = []; let cursor = '', total = 0;
    for (let i = 0; i < maksHalaman; i++) {
      const d = await gql('GetOpenCampaignProductsQuery', { cursor, limit: 50 });
      item.push(...arr(d?.itemList)); total = Number(d?.totalCount) || item.length;
      if (!d?.cursor || d.cursor === cursor || item.length >= total || !arr(d?.itemList).length) break;
      cursor = d.cursor;
    }
    return { itemList: item, totalCount: total, terpotong: item.length < total };
  });
  D.khusus = await coba('khusus', () => gql('SearchTargetCampaignQuery', { pageNum: 1, pageSize: 50 }));
  D.sampel_config = await coba('sampel_config', () => gql('GetFreeSampleConfigQuery'));
  D.sampel = await coba('sampel', () => gql('GetSellerSamplesStatisticsQuery'));
  D.ams_max = await coba('ams_max', () => gql('GetAmsMaxCommissionOptStatusQuery'));
  D.mcn = await coba('mcn', () => gql('GetMCNCampaignList', { pageNum: 1, pageSize: 50, sortRule: 'CampaignPublishTimeDesc', filter: { sourceCaller: 'SourceCallerAMS', targetShopId: String(shopId) } }));
  return { ...D, _error: err };
}

// Snapshot status (data mentah) -> ringkasan + peringatan. tarifMaks (opsional, dari `komisi`) menilai Promo MCN.
function analisaStatus(D = {}, { tarifMaks = null, sekarang = Date.now() } = {}) {
  const cfg = D.config || {}, items = arr(D.produk?.itemList), rek = arr(D.rekomendasi?.list);
  const lv1 = D.kategori?.lv1GlobalBeCategoryId != null ? String(D.kategori.lv1GlobalBeCategoryId) : null;
  const rekToko = rek.find(x => String(x.categoryId) === String(D.kategori?.lv2GlobalBeCategoryId)) || rek.find(x => String(x.categoryId) === lv1) || rek[0] || null;
  const rekMin = rekToko ? k.pct1k(rekToko.minRate) : null, rekMax = rekToko ? k.pct1k(rekToko.maxRate) : null;
  const status = s => String(s || '').replace(/^CommissionStatus/, '');
  const produk = items.map(i => ({ item_id: String(i.itemId), nama: i.itemName ?? null, status: status(i.commissionStatus), tarif: k.pct1k(i.commissionRate),
    berakhir: k.wib(i.pendingTerminatedTime) ?? (Number(i.periodEndTime) ? k.wib(i.periodEndTime) : null),
    proteksi: arr(i.commissionProtectionList).map(p => ({ tarif: k.pct1k(p.commissionRate), sampai: k.wib(p.protectionPeriodEndTime) })) }));
  const perStatus = {};
  for (const p of produk) { const kk = `${p.status} ${p.tarif}%`; perStatus[kk] = (perStatus[kk] || 0) + 1; }
  const peringatan = [], info = [];
  const jalan = produk.filter(p => /Ongoing|Upcoming/i.test(p.status));
  const rendah = rekMin != null ? jalan.filter(p => p.tarif != null && p.tarif < rekMin) : [];
  if (rendah.length) peringatan.push(`${rendah.length} produk bertarif di bawah rekomendasi minimum kategori toko (${rekMin}%).`);
  const henti = produk.filter(p => /Terminat/i.test(p.status));
  const perTgl = henti.reduce((m, p) => ((m[p.berakhir || '?'] = (m[p.berakhir || '?'] || 0) + 1), m), {});
  for (const [t, n] of Object.entries(perTgl)) info.push(`${n} produk sedang dihentikan komisinya: tetap berlaku s.d. ${t} (aturan 7 hari), lalu berhenti.`);
  const tg = D.tagihan || {};
  if (tg.have_than_seven_day_svs) peringatan.push(`Tagihan AMS belum dibayar > 7 hari (${tg.svs_bill_count ?? '?'} tagihan): Saldo Penjual bisa dibekukan. Bayar lewat Validasi Tagihan.`);
  if (D.beku && D.beku.op_frozen_status != null && Number(D.beku.op_frozen_status) !== 1) peringatan.push(`Status komisi tidak normal (op_frozen_status ${D.beku.op_frozen_status}) [cek arti di UI].`);
  const tl = [D.tagih_tl?.config].flat().filter(Boolean).flatMap(x => arr(x.tagConfigs)).map(x => k.pct1k(x.billingRate)).filter(x => x != null);
  // Harian: uang Rp ×100.000 (konvensi AMS REST).
  // seller_daily (uji live 11-12-2026): per hari {ymd, actual_amount, order_count, seller_gross_commission, clicks}; total_* di akar.
  const H = D.harian || {}, hari = arr(H.list).map(x => ({ tanggal: x.ymd ?? x.date ?? null, penjualan: k.rp100k(x.actual_amount) || 0,
    pesanan: Number(x.order_count) || 0, klik: Number(x.clicks) || 0, komisi: k.rp100k(x.seller_gross_commission) || 0 }));
  const klikTanpaPesanan = hari.filter(x => x.klik > 0 && x.pesanan === 0);
  const sum = kk => r2(hari.reduce((s, x) => s + (x[kk] || 0), 0));
  const ab = H.seller_attribution_breakdown || {};
  const total = { penjualan: k.rp100k(H.total_actual_amount) ?? sum('penjualan'), pesanan: H.total_order_count != null ? Number(H.total_order_count) : sum('pesanan'),
    klik: H.clicks != null ? Number(H.clicks) : sum('klik'), komisi: k.rp100k(H.total_seller_commission) ?? sum('komisi'),
    pembeli: H.sum_total_buyers ?? null, pembeli_baru: H.total_new_buyers ?? null,
    pesanan_tidak_langsung: ab.indirect_orders != null ? Number(ab.indirect_orders) : null };
  // total_seller_commission = komisi SEBELUM PPN (snapshot uji: tepat tarif × penjualan). Biaya riil dipotong = × 1,11 (sama dgn `konversi`).
  total.dipotong_est = total.komisi != null ? r2(total.komisi * PPN) : null;
  total.roi_dashboard = total.komisi ? r2(total.penjualan / total.komisi) : null;
  total.roi = total.dipotong_est ? r2(total.penjualan / total.dipotong_est) : null; // GMV ÷ (komisi + PPN)
  if (total.pesanan && total.pesanan_tidak_langsung === total.pesanan) info.push('Semua pesanan affiliate 30 hari tidak langsung (komisi 50%): affiliate belum mendorong produk yang diberi komisi secara langsung.');
  if (!items.length) info.push('Belum ada produk berkomisi (KomisiXTRA Produk). AMS = bayar per hasil; mulai dari SKU bermargin dengan tarif <= tarif maks (affiliate.js komisi).');
  const mcnList = arr(D.mcn?.list).map(m => ({ id: String(m.campaignId), tarif_min: k.pct1k(m.totalCommissionRate), kategori: arr(m.categoryIds).map(String),
    daftar_sampai: k.wib(m.registrationTime?.end) }));
  const mcnKat = lv1 ? mcnList.filter(m => !m.kategori.length || m.kategori.includes(lv1)) : mcnList;
  const mcnLayak = tarifMaks != null ? mcnKat.filter(m => m.tarif_min != null && m.tarif_min <= tarifMaks) : null;
  const sampelAktif = D.sampel ? (Number(D.sampel.activeRefundableSampleRequestCnt) || 0) + (Number(D.sampel.activeFreeSampleRequestCnt) || 0) : null;
  if (sampelAktif) info.push(`${sampelAktif} pengajuan sampel aktif: proses di Sampel Affiliate (persetujuan hanya di web).`);
  const tarifMcn = mcnKat.map(m => m.tarif_min).filter(x => x != null);
  return {
    periode: D.periode ? { mulai: k.wib(D.periode.mulai), akhir: k.wib(D.periode.akhir) } : null,
    batas: { cap: Number(cfg.commission_rate_cap) || null, peringatan_di_atas: Number(cfg.commission_warning_rate_cap) || null, min_toko: k.pct1k(D.min_toko?.minCommissionRate) },
    izin: D.izin ? Object.fromEntries(Object.entries(D.izin).filter(([, v]) => typeof v === 'boolean')) : null,
    rekomendasi: rekToko ? { kategori: String(rekToko.categoryId), min: rekMin, maks: rekMax } : null,
    tidak_langsung_pct: tl.length ? tl[0] : null,
    produk: { total: Number(D.produk?.totalCount) || produk.length, terbaca: produk.length, terpotong: !!D.produk?.terpotong, per_status: perStatus, terminating: henti, di_bawah_rek: rendah.map(p => p.item_id) },
    khusus: D.khusus ? Number(D.khusus.pagination?.totalCount ?? arr(D.khusus.list).length) : null,
    sampel: { aktif: sampelAktif, wajib_posting_hari: D.sampel_config?.toPostExpiredDays ?? null, dana_kembali_jendela_hari: D.sampel_config?.refundableSampleTimeWindowDays ?? null },
    ams_max: D.ams_max ? { status: D.ams_max.status ?? null } : null,
    tagihan: { jumlah: tg.svs_bill_count ?? null, menunggak_7_hari: !!tg.have_than_seven_day_svs },
    kinerja_30_hari: { ...total, hari_klik_tanpa_pesanan: klikTanpaPesanan.map(x => x.tanggal) },
    mcn: { total: Number(D.mcn?.totalCount) || mcnList.length, di_kategori_toko: mcnKat.length, tarif_min_rentang: tarifMcn.length ? [Math.min(...tarifMcn), Math.max(...tarifMcn)] : null,
      layak: mcnLayak ? mcnLayak.map(m => ({ id: m.id, tarif_min: m.tarif_min, daftar_sampai: m.daftar_sampai })) : null },
    peringatan, info, error: D._error || {}, diambil: k.wib(sekarang),
  };
}

// Laporan Konversi: hanya field non-pribadi yang disimpan (whitelist). Identitas affiliate & order_sn dibuang.
function barisKonversi(o) {
  return { waktu: k.wib(o.purchase_time), selesai: k.wib(o.order_complete_time), status: o.order_status ?? null, sah: o.fraud_status == null ? null : Number(o.fraud_status) === 1,
    bulan_validasi: o.estimated_validation_month ?? null, sumber: o.last_external_source || null, pembeli_baru: o.buyer_status == null ? null : Number(o.buyer_status) === 1,
    item: arr(o.items).map(i => ({ item_id: i.item_id != null ? String(i.item_id) : null, qty: Number(i.qty) || 0, bayar: k.rp100k(i.actual_amount), refund: k.rp100k(i.refunded_amount),
      tarif_set: k.pct1k(i.brand_origin_commission_rate), tarif_efektif: k.pct1k(i.brand_commission_rate), tidak_langsung: Number(i.order_attribution_type) === 1,
      komisi: k.rp100k(i.capped_brand_commission), dipotong: k.rp100k(i.expense), status_potong: i.ams_deduction_status ?? null, cara_potong: i.ams_deduction_method ?? null })) };
}

function agregatKonversi(baris) {
  const it = baris.flatMap(b => b.item.map(i => ({ ...i, sumber: b.sumber, baru: b.pembeli_baru })));
  const sum = kk => r2(it.reduce((s, i) => s + (i[kk] || 0), 0));
  const bayar = sum('bayar'), komisi = sum('komisi'), dipotong = sum('dipotong');
  const hitung = (xs, fn) => xs.reduce((m, x) => { const kk = fn(x); m[kk] = (m[kk] || 0) + 1; return m; }, {});
  const tl = it.filter(i => i.tidak_langsung).length;
  return { pesanan: baris.length, item: it.length, penjualan: bayar, komisi, ppn: r2(dipotong - komisi), dipotong, refund: sum('refund'),
    tidak_langsung_pct: it.length ? r1(tl / it.length * 100) : null, langsung_pct: it.length ? r1((it.length - tl) / it.length * 100) : null,
    sumber: hitung(baris, b => b.sumber || 'Tidak diketahui'), pembeli: hitung(baris, b => (b.pembeli_baru == null ? '?' : b.pembeli_baru ? 'baru' : 'lama')),
    status: hitung(baris, b => b.status || '?'), roi: dipotong ? r2(bayar / dipotong) : null, tarif_efektif_riil: bayar ? r2(dipotong / bayar * 100) : null,
    tarif_set: [...new Set(it.map(i => i.tarif_set).filter(x => x != null))].sort((a, b) => a - b) };
}

async function kumpulKonversi(get, { mulai, akhir, maksHalaman = 10 }) {
  if (akhir - mulai + 1 > 30 * HARI) throw new Error('Rentang konversi maksimal 30 hari.');
  const baris = []; let total = 0, terpotong = false;
  for (let p = 1; p <= maksHalaman; p++) {
    const j = await get(`${AMS}conversion/report/list?page_num=${p}&page_size=50&purchase_time_s=${mulai}&purchase_time_e=${akhir}`);
    if (j?.code && j.code !== 0) throw new Error(`conversion/report/list: code ${j.code} ${j.msg || ''}`.trim());
    const list = arr(j?.data?.list); total = Number(j?.data?.total_count) || total;
    baris.push(...list.map(barisKonversi));
    if (!list.length || baris.length >= total) break;
    if (p === maksHalaman) terpotong = true;
  }
  return { periode: { mulai, akhir }, total, terpotong, baris };
}

async function kumpulKonten(get, { dim = '30d', sampai }) {
  const err = {}, coba = async (kunci, fn) => { try { const j = await fn(); const kode = j?.code ?? j?.err_code ?? 0; if (kode !== 0) throw new Error(`code ${kode} ${j.msg || j.message || j.err_msg || ''}`.trim()); return j?.data ?? j; } catch (e) { if (e.exit) throw e; err[kunci] = e.message; return null; } };
  const D = { dim, dim_video: dim === '7d' ? '30d' : dim, sampai }; // video hanya 1d|30d
  D.akun = await coba('akun', () => get('/api/supply/lm/sellercenter/account/info'));
  D.live = await coba('live', () => get(`/api/supply/lm/sellercenter/overview/v3?endDate=${sampai}&timeDim=${dim}`));
  D.video = await coba('video', () => get(`/api/supply/sellercenter/video/v3/overview?endDate=${sampai}&timeDim=${D.dim_video}`));
  D.promo_live_jumlah = await coba('promo_live_jumlah', () => get('/api/v4/streaming_promotion/get_active_counts/', { method: 'POST', body: {} }));
  D.promo_live_kinerja = await coba('promo_live_kinerja', () => get('/api/v4/streaming_promotion/business_metrics/', { method: 'POST', body: { streaming_promotion_type: 2 } }));
  return { ...D, _error: err };
}

// Live/Video (Rp biasa, durasi ms) -> ringkasan + saran. liveAuth false -> live TIDAK diusulkan.
function analisaKonten(D = {}) {
  const v = D.video || {}, pf = v.performance || {}, my = v.myShopTransaction || {}, ot = v.othersTransaction || {}, fn = v.conversionFunnel || {}, en = v.engagement || {};
  const L = D.live || {}, liveAuth = D.akun?.liveAuth ?? null, saran = [];
  const n = x => (x == null || x === '' ? null : Number(x));
  const video = { penonton: n(pf.totalViewer), tayangan: n(pf.totalViews), efektif: n(pf.effectiveViews), durasi_rata_dtk: pf.avgViewDuration != null ? r1(pf.avgViewDuration / 1000) : null,
    video_berproduk: n(pf.videosWithProducts), gmv_toko: n(my.confirmedGmv ?? my.placedGmv), pesanan_toko: n(my.confirmedOrder ?? my.placedOrder),
    gmv_kreator_lain: n(ot.confirmedGmv ?? ot.placedGmv), completion_pct: en.completionRate != null ? r2(Number(en.completionRate) * (Number(en.completionRate) <= 1 ? 100 : 1)) : null,
    impresi_produk: n(fn.productImpressionUv), klik_produk: n(fn.productClickUv) };
  const adaLive = Object.values(L || {}).some(x => x != null);
  const live = { boleh_live: liveAuth, ada_data: adaLive, gmv_toko: n(L.myShopTransaction?.confirmedGmv ?? L.myShopTransaction?.placedGmv), gmv_kreator_lain: n(L.othersTransaction?.confirmedGmv ?? L.othersTransaction?.placedGmv) };
  if (liveAuth === false) saran.push('Akun belum boleh Live (liveAuth false): JANGAN usulkan Live/Live XTRA/Iklan Live; fokus Video & affiliate.');
  else if (liveAuth && !adaLive) saran.push('Boleh Live tapi belum ada data Live: uji 1 sesi pendek (gratis) sebelum ikut Live XTRA (fee 2–3% per pesanan kanal Live).');
  if (video.video_berproduk === 0) saran.push('Belum ada video yang ditandai produk: tambah tag produk pada video (gratis) agar tayangan bisa jadi pesanan.');
  if (video.tayangan && video.efektif != null && video.efektif / video.tayangan < 0.3) saran.push('Tayangan efektif (>3 dtk) < 30%: perbaiki hook 3 detik pertama.');
  if (video.gmv_kreator_lain > 0) saran.push('Ada penjualan lewat video kreator lain: kanal ini ikut kena fee Video XTRA bila aktif; pantau komisi & fee bersama.');
  // Uji live 11-12-2026: get_active_counts -> {active_promotion_counts:[{streaming_promotion_type:2, active_count, max_active_count}]};
  // business_metrics -> {date_range:{start_time,end_time}, data:{units, orders, buyers, sales, *_pct_diff}}. Satuan `sales` [cek] (nilai uji 0).
  const pj = D.promo_live_jumlah || {}, pkA = D.promo_live_kinerja || {}, pk = pkA.data || pkA;
  const tipe2 = arr(pj.active_promotion_counts).find(x => Number(x.streaming_promotion_type) === 2) || pj;
  return { dim: D.dim, dim_video: D.dim_video ?? D.dim, sampai: D.sampai, live, video,
    promo_livestream: { aktif: n(tipe2.active_count), maks: n(tipe2.max_active_count), pesanan_7_hari: n(pk.orders), penjualan_7_hari: n(pk.sales) },
    saran, error: D._error || {} };
}

module.exports = { PPN, CAP, Q, gqlBody, komisiRp, kalkulator, patokanKategori, bacaLabaMin, hargaTetap, rentang, kumpulStatus, analisaStatus, barisKonversi, agregatKonversi, kumpulKonversi, kumpulKonten, analisaKonten };

// ================= CLI =================
if (require.main !== module) return;
const a = c.args();
const ada = v => v !== undefined && v !== true;
const rpNum = v => (ada(v) ? Number(String(v).replace(/[.\s]/g, '').replace(',', '.')) : undefined);
const des = v => (ada(v) ? Number(String(v).replace(',', '.')) : undefined);
const cetak = (o, teks) => console.log(a.json ? JSON.stringify(o, null, 2) : teks(o));
const opsiBiaya = () => ({ admin: des(a.admin), kategori: ada(a.kategori) ? a.kategori : undefined, goxGrup: ada(a['gox-grup']) ? a['gox-grup'] : undefined, ukuran: a.ukuran, mall: !!a.mall,
  gox: !!a.gox, promoXtra: !!a['promo-xtra'], promoXtraPlus: !!a['promo-xtra-plus'], pph22: !!a.pph22, umk: !!a.umk, iklanGox: !!a['iklan-gox'], kanal: ada(a.kanal) ? a.kanal : undefined });
const baca = p => JSON.parse(fs.readFileSync(path.resolve(p), 'utf8'));
const daftar = o => [...o.alasan.map(s => '- TIDAK LAYAK: ' + s), ...o.peringatan.map(s => '- ' + s)];

function teksStatus(o) {
  const L = [`# Status Affiliate (AMS) ${o.periode ? `${o.periode.mulai?.slice(0, 10)} s.d. ${o.periode.akhir?.slice(0, 10)}` : ''}`, ''];
  L.push(`Batas tarif: maks ${o.batas.cap ?? '?'}% (peringatan > ${o.batas.peringatan_di_atas ?? '?'}%), minimum komisi toko ${o.batas.min_toko ?? '?'}%. Pesanan tidak langsung dibayar ${o.tidak_langsung_pct ?? '?'}% tarif.`);
  if (o.rekomendasi) L.push(`Rekomendasi tarif kategori toko: ${o.rekomendasi.min}–${o.rekomendasi.maks}%.`);
  L.push(`Produk berkomisi: ${o.produk.total}${o.produk.terpotong ? ` (terbaca ${o.produk.terbaca})` : ''} · ${Object.entries(o.produk.per_status).map(([s, n]) => `${s}: ${n}`).join(', ') || '–'}. KomisiXTRA Khusus: ${o.khusus ?? '?'}.`);
  const kj = o.kinerja_30_hari;
  L.push(`30 hari: penjualan ${rp(kj.penjualan)}, pesanan ${kj.pesanan}, klik ${kj.klik}, komisi (sebelum PPN) ${rp(kj.komisi)} ≈ dipotong ${rp(kj.dipotong_est)}, ROI ${kj.roi ?? '–'} (dashboard tanpa PPN ${kj.roi_dashboard ?? '–'}). Hari klik tanpa pesanan: ${kj.hari_klik_tanpa_pesanan.length}.`);
  L.push(`Promo MCN: ${o.mcn.total} (di kategori toko ${o.mcn.di_kategori_toko}${o.mcn.tarif_min_rentang ? `, tarif min ${o.mcn.tarif_min_rentang.join('–')}%` : ''})${o.mcn.layak ? `; layak (<= tarif maks): ${o.mcn.layak.length}` : ' (beri --tarif-maks untuk menilai)'}.`);
  if (o.peringatan.length) L.push('', 'Peringatan:', ...o.peringatan.map(s => '- ' + s));
  if (o.info.length) L.push('', 'Info:', ...o.info.map(s => '- ' + s));
  const e = Object.keys(o.error); if (e.length) L.push('', 'Gagal dibaca: ' + e.map(x => `${x} (${o.error[x]})`).join('; '));
  return L.join('\n');
}

const sampai = () => (ada(a.sampai) ? f.tanggalIso(a.sampai) : kemarin());
// GraphQL AMS (dan POST streaming_promotion [cek]) membalas 403 dari tab JSON tabBaru(): butuh konteks halaman SPA Seller Centre
// (header keamanan disisipkan skrip halaman; uji live 11-12-2026). Tab kolektor dipindah ke beranda SC (navigasi saja, tanpa klik).
async function keSpa(tab, timeout = 20000) {
  await tab.send('Page.navigate', { url: c.SC + '/' });
  let loc = {};
  for (const t0 = Date.now(); Date.now() - t0 < timeout; await c.sleep(500)) {
    loc = await tab.eval('({ href: location.href, siap: document.readyState })').catch(() => ({}));
    if (loc.siap === 'complete' && loc.href?.startsWith(c.SC + '/')) break;
  }
  if (/signin|login|verify|captcha/i.test(loc.href || '') || !loc.href?.startsWith(c.SC + '/')) throw Object.assign(new Error(`Beranda Seller Centre tidak termuat (${loc.href || 'timeout'}): sesi habis / verifikasi.`), { exit: 3 });
  await c.sleep(4000); // skrip keamanan halaman selesai dimuat
}
async function kolektor(area, fn, { spa = false } = {}) {
  const r = await k.jalankanKolektor({ port: Number(a.port), shop: a.shop, area, fn: async ctx => { if (spa) await keSpa(ctx.tab); return fn(ctx); } });
  console.error(`Snapshot: ${r.file} (${r.request} request).`);
  return r.data;
}
const dariFile = () => (ada(a.file) ? baca(a.file).data : null);

c.main(async () => {
  const cmd = a._[0];
  if (!cmd || a.help) return console.log(BANTUAN);
  if (cmd === 'komisi') {
    const harga = rpNum(a.harga), tarif = des(a.tarif);
    if (!(harga > 0) || !(tarif >= 0)) throw new Error('Wajib --harga <Rp/pcs> dan --tarif <%>.');
    const pk = ada(a.kategori) ? patokanKategori(a.kategori) : null;
    // Default laba min kategori hanya dengan --hpp (tanpa HPP tidak ada dasar laba) dan hanya sebagai patokan informatif.
    const pkLaba = pk && pk.laba_min_pct != null && rpNum(a.hpp) != null ? { pct: pk.laba_min_pct } : undefined;
    const labaMin = bacaLabaMin(a['laba-min']) ?? pkLaba;
    const o = kalkulator({ labaMin, labaMinSumber: ada(a['laba-min']) ? 'user' : pkLaba ? `patokan kategori ${pk.grup} (informasi, tidak memengaruhi keputusan): ${pk.sumber}` : undefined,
      rekMin: des(a['rek-min']) ?? pk?.rek_min, harga, tarif, tl: des(a.tl) ?? 0, qty: Number(a.qty) || 1, diskon: rpNum(a.diskon) ?? 0, voucher: rpNum(a.voucher) ?? 0, cofundPorsi: a['voucher-shopee'] ? 0 : undefined,
      komp: f.komponen(opsiBiaya()), hpp: rpNum(a.hpp), target: rpNum(a.target), mcn: ada(a.mcn) ? String(a.mcn).split(/[,;\s]+/).map(Number).filter(x => x >= 0) : [] });
    cetak(o, x => [`Harga ${rp(x.harga)} · dibayar pembeli/pcs ${rp(x.bayar_per_pcs)} · tarif ${x.tarif}% (tidak langsung ${x.tl}%, faktor ${x.faktor})`,
      `Komisi/pcs ${rp(x.komisi.sebelum_ppn)} + PPN ${rp(x.komisi.ppn)} = ${rp(x.komisi.total)} (${x.komisi.pct_harga}% harga)`,
      `Bersih/pcs: tanpa komisi ${rp(x.bersih_tanpa_komisi)} -> dengan komisi ${rp(x.bersih_dengan_komisi)}${x.patokan != null ? ` · laba vs ${x.patokan_jenis} ${rp(x.laba_setelah_komisi)}` : ''}`,
      x.patokan != null ? `Tarif maks impas (laba 0 terhadap ${x.patokan_jenis}): ${x.tarif_maks ?? 'tidak ada'}${x.tarif_maks != null ? '%' : ''}${x.laba_min ? ` · tarif maks AMAN (laba >= ${rp(x.laba_min.rp)}/pcs${x.laba_min.pct != null ? ` = ${x.laba_min.pct}% harga` : ''}): ${x.tarif_maks_aman != null ? x.tarif_maks_aman + '%' : 'tidak ada'}` : ''}` : 'Beri --hpp atau --target untuk tarif maks.',
      ...(x.laba_min ? [`Laba minimum: ${x.laba_min.sumber}`] : []),
      `Harga agar bersih tetap: ${rp(x.harga_tetap)}`, ...x.mcn.map(m => `Promo MCN tarif min ${m.tarif_min}%: ${m.layak == null ? '?' : m.layak ? 'layak' : 'TIDAK layak'}`),
      `Keputusan: ${x.keputusan}`, ...daftar(x), ...(x.catatan || []).map(s => '- Catatan: ' + s)].join('\n'));
    process.exitCode = o.keputusan === 'LAYAK' ? 0 : 2; return;
  }
  if (cmd === 'status') {
    const D = dariFile() || await kolektor('affiliate', ({ baca: get, me }) => kumpulStatus(get, { shopId: me.shop_id, sampai: kemarin() }), { spa: true });
    const o = analisaStatus(D, { tarifMaks: des(a['tarif-maks']) ?? null });
    cetak(o, teksStatus); process.exitCode = o.peringatan.length ? 2 : 0; return;
  }
  if (cmd === 'konversi') {
    const hari = Math.min(30, Math.max(1, Number(a.hari) || 30)), { mulai, akhir } = rentang(sampai(), hari);
    const D = dariFile() || await kolektor('affiliate-konversi', ({ baca: get }) => kumpulKonversi(get, { mulai, akhir }));
    const o = { periode: { mulai: k.wib(D.periode.mulai), akhir: k.wib(D.periode.akhir) }, total: D.total, terpotong: D.terpotong, ...agregatKonversi(D.baris) };
    cetak(o, x => [`# Konversi affiliate ${x.periode.mulai.slice(0, 10)} s.d. ${x.periode.akhir.slice(0, 10)}${x.terpotong ? ' (terpotong)' : ''}`,
      `Pesanan ${x.pesanan} · penjualan ${rp(x.penjualan)} · komisi ${rp(x.komisi)} + PPN ${rp(x.ppn)} = dipotong ${rp(x.dipotong)} · ROI ${x.roi ?? '–'}`,
      `Tarif diset ${x.tarif_set.join('/') || '–'}% · tarif efektif riil ${x.tarif_efektif_riil ?? '–'}% · langsung ${x.langsung_pct ?? '–'}% / tidak langsung ${x.tidak_langsung_pct ?? '–'}%`,
      `Sumber: ${Object.entries(x.sumber).map(([s, n]) => `${s} ${n}`).join(', ') || '–'} · Pembeli: ${Object.entries(x.pembeli).map(([s, n]) => `${s} ${n}`).join(', ') || '–'}`].join('\n'));
    return;
  }
  if (cmd === 'konten') {
    const dim = ['1d', '7d', '30d'].includes(a.dim) ? a.dim : '30d';
    const D = dariFile() || await kolektor('konten', ({ baca: get }) => kumpulKonten(get, { dim, sampai: sampai() }), { spa: true });
    const o = analisaKonten(D);
    cetak(o, x => [`# Konten s.d. ${x.sampai} (Live ${x.dim}, Video ${x.dim_video})`, `Live: boleh ${x.live.boleh_live ?? '?'}, ada data ${x.live.ada_data}${x.live.gmv_toko != null ? `, GMV ${rp(x.live.gmv_toko)}` : ''}`,
      `Video: penonton ${x.video.penonton ?? '–'}, tayangan ${x.video.tayangan ?? '–'} (efektif ${x.video.efektif ?? '–'}), berproduk ${x.video.video_berproduk ?? '–'}, GMV toko ${rp(x.video.gmv_toko)}, via kreator lain ${rp(x.video.gmv_kreator_lain)}, completion ${x.video.completion_pct ?? '–'}%`,
      `Promo Livestream Affiliate aktif ${x.promo_livestream.aktif ?? '–'}/${x.promo_livestream.maks ?? '–'} · 7 hari: pesanan ${x.promo_livestream.pesanan_7_hari ?? '–'}, penjualan ${x.promo_livestream.penjualan_7_hari ?? '–'} [cek satuan]`, ...x.saran.map(s => '- ' + s),
      ...(Object.keys(x.error).length ? ['Gagal dibaca: ' + Object.entries(x.error).map(([kk, v]) => `${kk} (${v})`).join('; ')] : [])].join('\n'));
    return;
  }
  throw new Error(`Subperintah tidak dikenal: ${cmd}. Lihat --help.`);
});
