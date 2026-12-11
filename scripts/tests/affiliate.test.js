// node --test "scripts/tests/*.test.js" — affiliate.js, data sintetis saja (ID 1001.., "Produk A").
const test = require('node:test');
const assert = require('node:assert');
const A = require('../affiliate');
const f = require('../fees');
const { cekPath } = require('../cdp');

const komp = f.komponen({ admin: 9, gox: true, goxGrup: 'F', promoXtra: true });
const rp = x => x * 1e5, pct = x => x * 1000; // satuan mentah AMS REST/GQL

test('komisiRp: rumus terbukti (laporan konversi) & contoh edu 11241', () => {
  // tidak langsung: 35.985 × 4% × 50% = 719,7 -> ×1,11 = 799
  assert.equal(A.komisiRp({ bayar: 35985, tarif: 4, tl: 100 }).total, 799);
  // edu: 50.000 − voucher 5.000, komisi 10% -> 4.500 + PPN 495 = 4.995
  const k = A.komisiRp({ bayar: 45000, tarif: 10 });
  assert.equal(k.total, 4995); assert.equal(Math.round(k.ppn), 495);
  assert.equal(A.komisiRp({ bayar: 10000, tarif: 10, tl: 50 }).faktor, 0.75);
});

test('kalkulator: dasar setelah voucher, tarif maks, harga tetap, MCN', () => {
  const v = A.kalkulator({ harga: 50000, voucher: 5000, tarif: 10, komp: f.komponen({ admin: 0 }) });
  assert.equal(v.bayar_per_pcs, 45000); assert.equal(v.komisi.total, 4995);
  assert.equal(v.bersih_tanpa_komisi - v.bersih_dengan_komisi, 4995);

  const o = A.kalkulator({ harga: 36000, tarif: 4, tl: 100, komp, hpp: 25000, mcn: [3, 10], rekMin: 3 });
  // tarif_maks = margin sebelum komisi ÷ (1,11 × faktor), dibulatkan ke bawah 0,1
  const harap = Math.floor((o.bersih_tanpa_komisi - 25000) / (36000 * 1.11 * 0.5) * 1000) / 10;
  assert.equal(o.tarif_maks, harap);
  assert.deepEqual(o.mcn.map(m => m.layak), [true, harap >= 10]);
  assert.equal(o.keputusan, 'LAYAK');
  // harga tetap: harga ...99 terendah yang menjaga bersih; 100 lebih murah tidak cukup
  const h = o.harga_tetap, bersih = x => f.tumpuk({ harga: x, komp, amsPct: 4, amsTL: 100 }).bersih;
  assert.equal(h % 100, 99);
  assert.ok(bersih(h) >= o.bersih_tanpa_komisi && bersih(h - 100) < o.bersih_tanpa_komisi);

  const rugi = A.kalkulator({ harga: 36000, tarif: harap + 1, tl: 100, komp, hpp: 25000 });
  assert.equal(rugi.keputusan, 'TIDAK LAYAK'); assert.ok(rugi.laba_setelah_komisi < 0);
  assert.equal(A.kalkulator({ harga: 36000, tarif: 85, komp }).keputusan, 'TIDAK LAYAK'); // > cap 80%
  const rendah = A.kalkulator({ harga: 36000, tarif: 2, komp, rekMin: 4 });
  assert.equal(rendah.keputusan, 'PERINGATAN');
});

test('guard: semua query GQL & endpoint baca lolos, mutation ditolak', () => {
  for (const n of Object.keys(A.Q)) {
    assert.match(A.Q[n], /^query /);
    assert.doesNotThrow(() => cekPath('/api/v3/affiliateplatform/gql?q=' + n.replace(/Query$/, ''), 'POST', A.gqlBody(n)), n);
  }
  assert.throws(() => cekPath('/api/v3/affiliateplatform/gql', 'POST', { query: 'mutation AutoAddProductsMutation { AutoAddProducts(checkStatus: true) { status } }' }), e => e.exit === 6);
});

// Pengganti baca(): cek guard, catat path, balas data sintetis.
function palsu(balas) {
  const panggil = [];
  const get = async (p, opt = {}) => { cekPath(p, opt.method || 'GET', opt.body); panggil.push(opt.body?.operationName || p.split('?')[0]); return balas(p, opt); };
  return { get, panggil };
}

test('kumpulStatus: paging cursor, error per bagian, <= 40 request', async () => {
  const item = i => ({ itemId: String(1001 + i), itemName: 'Produk A', commissionStatus: 'CommissionStatusOngoing', commissionRate: pct(4), pendingTerminatedTime: '0', periodEndTime: '32503651199' });
  const { get, panggil } = palsu((p, opt) => {
    const op = opt.body?.operationName;
    if (op === 'GetOpenCampaignProductsQuery') {
      const mulai = opt.body.variables.cursor ? 50 : 0;
      return { data: { GetOpenCampaignProducts: { itemList: Array.from({ length: mulai ? 20 : 50 }, (_, i) => item(mulai + i)), totalCount: 70, cursor: mulai ? 'c2' : 'c1' } } };
    }
    if (op === 'GetShopMainCategoryQuery') return { data: { GetShopMainCategory: { lv1GlobalBeCategoryId: '2001', lv2GlobalBeCategoryId: '2002' } } };
    if (op === 'GetMCNCampaignList') return { errors: [{ message: 'tidak ada izin' }] };
    if (op) return { data: { [op.replace(/Query$/, '')]: {} } };
    if (p.includes('latest_report_date')) return { code: 0, data: { latest_report_date: '2026-12-09' } };
    if (p.includes('payment_info')) return { code: 9, msg: 'gagal' };
    return { code: 0, data: {} };
  });
  const D = await A.kumpulStatus(get, { shopId: 1001, sampai: '2026-12-10' });
  assert.equal(D.produk.itemList.length, 70); assert.equal(D.produk.terpotong, false);
  assert.equal(D.periode.akhir, Date.parse('2026-12-09T23:59:59+07:00') / 1000); // ikut latest_report_date (D-1)
  assert.equal(D.periode.akhir - D.periode.mulai + 1, 30 * 86400);
  assert.match(D._error.mcn, /izin/); assert.match(D._error.tagihan, /code 9/);
  assert.ok(panggil.includes('GetRcmdCommissionRateByCategoryQuery'));
  assert.ok(panggil.length <= 40, String(panggil.length));
  assert.ok(!panggil.some(x => /Mutation|creator/.test(x)));
});

test('analisaStatus: satuan, Terminating, rekomendasi, tagihan, klik tanpa pesanan, MCN', () => {
  const D = {
    config: { commission_rate_cap: 80, commission_warning_rate_cap: 30 }, beku: { op_frozen_status: 1 },
    tagihan: { svs_bill_count: 2, have_than_seven_day_svs: true }, periode: { mulai: 1000, akhir: 2000 },
    kategori: { lv1GlobalBeCategoryId: '2001', lv2GlobalBeCategoryId: '2002' },
    rekomendasi: { list: [{ categoryId: '2001', minRate: 4000, maxRate: 9000 }, { categoryId: '2002', minRate: 3800, maxRate: 8800 }] },
    min_toko: { minCommissionRate: 500 },
    tagih_tl: { config: { tagConfigs: [{ billingRate: '50000' }] } },
    produk: { totalCount: 3, itemList: [
      { itemId: '1001', itemName: 'Produk A', commissionStatus: 'CommissionStatusOngoing', commissionRate: pct(2) },
      { itemId: '1002', itemName: 'Produk B', commissionStatus: 'CommissionStatusTerminating', commissionRate: pct(4), pendingTerminatedTime: '1797440400' },
      { itemId: '1003', itemName: 'Produk C', commissionStatus: 'CommissionStatusTerminating', commissionRate: pct(4), pendingTerminatedTime: '1797440400' }] },
    harian: { list: [{ ymd: '2026-12-01', actual_amount: rp(100000), order_count: 2, seller_gross_commission: rp(2000), clicks: 10 }, { ymd: '2026-12-02', actual_amount: 0, order_count: 0, clicks: 3 }],
      total_actual_amount: rp(100000), total_order_count: 2, total_seller_commission: rp(2000), clicks: 13, seller_attribution_breakdown: { indirect_orders: '2' } },
    mcn: { totalCount: 3, list: [{ campaignId: '5001', categoryIds: ['2001'], totalCommissionRate: 10000 }, { campaignId: '5002', categoryIds: ['2001'], totalCommissionRate: 5000 }, { campaignId: '5003', categoryIds: ['9999'], totalCommissionRate: 3000 }] },
  };
  const o = A.analisaStatus(D, { tarifMaks: 7 });
  assert.deepEqual(o.rekomendasi, { kategori: '2002', min: 3.8, maks: 8.8 }); // L2 lebih spesifik menang
  assert.equal(o.tidak_langsung_pct, 50); assert.equal(o.batas.min_toko, 0.5);
  assert.deepEqual(o.produk.di_bawah_rek, ['1001']);
  assert.equal(o.produk.terminating.length, 2);
  assert.equal(o.info.filter(s => /dihentikan/.test(s)).length, 1); // dikelompokkan per tanggal
  assert.match(o.info.find(s => /dihentikan/.test(s)), /2026-12-17T00:00:00\+07:00/);
  assert.ok(o.peringatan.some(s => /Tagihan AMS/.test(s)));
  assert.deepEqual(o.kinerja_30_hari.hari_klik_tanpa_pesanan, ['2026-12-02']);
  assert.equal(o.kinerja_30_hari.penjualan, 100000); assert.equal(o.kinerja_30_hari.roi_dashboard, 50);
  assert.equal(o.kinerja_30_hari.dipotong_est, 2220); assert.equal(o.kinerja_30_hari.roi, r2(100000 / 2220)); // sama dgn definisi konversi
  assert.equal(o.mcn.di_kategori_toko, 2);
  assert.deepEqual(o.mcn.layak.map(m => m.id), ['5002']);
  assert.ok(o.info.some(s => /tidak langsung/.test(s)));
});

const pesanan = (o = {}) => ({
  order_sn: 'RAHASIA', affiliate_id: 777, display_name: 'Nama Affiliate', shopee_username: 'user_x', purchase_time: 1796000000, order_status: 'COMPLETED',
  fraud_status: 1, last_external_source: o.src || 'Facebook', buyer_status: o.baru ? 1 : 2,
  items: [{ item_id: 1001, model_id: 3001, qty: 1, actual_amount: rp(o.bayar || 35985), refunded_amount: 0, brand_origin_commission_rate: pct(4), brand_commission_rate: pct(o.tl === false ? 4 : 2),
    order_attribution_type: o.tl === false ? 0 : 1, capped_brand_commission: rp(o.komisi ?? 719.7), expense: rp(o.dipotong ?? 799), ams_deduction_status: 3, ams_deduction_method: 2 }],
});

test('konversi: whitelist tanpa identitas affiliate, agregat & tarif efektif riil', async () => {
  const b = A.barisKonversi(pesanan());
  const teks = JSON.stringify(b);
  for (const x of ['RAHASIA', 'Nama Affiliate', 'user_x', '777', 'order_sn', 'display_name', 'username', 'affiliate_id']) assert.ok(!teks.includes(x), x);
  const g = A.agregatKonversi([b, A.barisKonversi(pesanan({ tl: false, bayar: 20000, komisi: 800, dipotong: 888, baru: true, src: 'Instagram' }))]);
  assert.equal(g.pesanan, 2); assert.equal(g.penjualan, 55985); assert.equal(g.dipotong, 1687); assert.equal(g.ppn, r2(1687 - 1519.7));
  assert.equal(g.tidak_langsung_pct, 50); assert.equal(g.roi, r2(55985 / 1687)); assert.equal(g.tarif_efektif_riil, r2(1687 / 55985 * 100));
  assert.deepEqual(g.sumber, { Facebook: 1, Instagram: 1 }); assert.deepEqual(g.pembeli, { lama: 1, baru: 1 }); assert.deepEqual(g.tarif_set, [4]);

  const { get, panggil } = palsu(p => {
    const hal = Number(new URL(p, 'https://x').searchParams.get('page_num'));
    return { code: 0, data: { total_count: 60, list: Array.from({ length: hal === 1 ? 50 : 10 }, () => pesanan()) } };
  });
  const { mulai, akhir } = A.rentang('2026-12-09', 30);
  const K = await A.kumpulKonversi(get, { mulai, akhir });
  assert.equal(K.baris.length, 60); assert.equal(panggil.length, 2); assert.equal(K.terpotong, false);
  await assert.rejects(A.kumpulKonversi(get, { mulai: mulai - 86400, akhir }), /30 hari/);
});
const r2 = x => Math.round(x * 100) / 100;

test('konten: liveAuth false -> jangan usulkan live; video tanpa tag produk', async () => {
  let urlVideo = '';
  const { get, panggil } = palsu(p => {
    if (p.includes('video/')) urlVideo = p;
    if (p.includes('account/info')) return { code: 0, data: { liveAuth: false } };
    if (p.includes('video/v3/overview')) return { code: 0, data: { performance: { totalViewer: 30, totalViews: 100, effectiveViews: 20, avgViewDuration: 4900, videosWithProducts: 0 },
      myShopTransaction: { confirmedGmv: 20000, confirmedOrder: 1 }, othersTransaction: { confirmedGmv: 0 }, engagement: { completionRate: 0.2 } } };
    if (p.includes('get_active_counts')) return { code: 0, data: { active_promotion_counts: [{ streaming_promotion_type: 1, active_count: 9, max_active_count: 5 }, { streaming_promotion_type: 2, active_count: 3, max_active_count: 1000 }] } };
    if (p.includes('business_metrics')) return { code: 0, data: { date_range: { start_time: 1, end_time: 2 }, data: { units: 4, orders: 2, buyers: 2, sales: 50000 } } };
    if (p.includes('overview/v3')) return { code: 0, data: { myShopTransaction: null, othersTransaction: null } };
    return { code: 1, msg: 'x' };
  });
  const D = await A.kumpulKonten(get, { dim: '7d', sampai: '2026-12-09' });
  assert.equal(panggil.length, 5); assert.deepEqual(D._error, {});
  assert.match(urlVideo, /timeDim=30d/); // video tidak punya 7d
  const o = A.analisaKonten(D);
  assert.equal(o.live.boleh_live, false); assert.equal(o.live.ada_data, false);
  assert.ok(o.saran.some(s => /JANGAN usulkan Live/.test(s)));
  assert.ok(!o.saran.some(s => /uji 1 sesi/.test(s)));
  assert.ok(o.saran.some(s => /tag produk/.test(s)));
  assert.ok(o.saran.some(s => /hook/.test(s))); // efektif 20% < 30%
  assert.equal(o.video.durasi_rata_dtk, 4.9); assert.equal(o.video.completion_pct, 20);
  assert.deepEqual(o.promo_livestream, { aktif: 3, maks: 1000, pesanan_7_hari: 2, penjualan_7_hari: 50000 }); // tipe 2, data bersarang
  assert.equal(o.dim, '7d'); assert.equal(o.dim_video, '30d');
  const gagal = await A.kumpulKonten(palsu(() => ({ code: 1, msg: 'x' })).get, { dim: '30d', sampai: '2026-12-09' });
  assert.match(gagal._error.promo_live_kinerja, /code 1/);
  assert.ok(A.analisaKonten({ akun: { liveAuth: true }, live: {} }).saran.some(s => /uji 1 sesi/.test(s)));
});
