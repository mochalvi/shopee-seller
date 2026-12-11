// node --test "scripts/tests/*.test.js" — kampanye.js, data sintetis saja (ID 1001.., "Produk A", "Kampanye A").
const test = require('node:test');
const assert = require('node:assert');
const K = require('../kampanye');
const f = require('../fees');

const JAM = 3600, HARI = 86400;
const NOW = Date.parse('2026-12-11T12:00:00+07:00') / 1000;
const komp = f.komponen({ admin: 10 }); // bersih = harga setelah diskon × 0,9 − 1.250 (qty 1)
const riwayat = [{ t: '2026-10-01', h: 12000 }]; // 30+ hari stabil -> semua patokan 12.000

// Sesi mentah ala get_session_list (satuan mentah: detik UTC, Rp ×100.000).
const mentah = (o = {}) => ({
  session_id: o.id || '5001', session_name: o.nama || 'Kampanye A / Produk Nominasi', campaign_id: '3001', big_campaign_id: '2001', session_type: o.tipe ?? 2,
  nomination_start_time: NOW - 10 * HARI, nomination_end_time: o.tutup ?? NOW + 48 * JAM, session_start_time: o.mulai ?? NOW + 3 * HARI, session_end_time: o.akhir ?? NOW + 4 * HARI,
  status: o.status ?? 1, actions: o.actions ?? 2, is_eligible: o.eligible ?? true, ineligible_reason: o.alasan ?? '', statistics: o.stat || {}, mechanic_label: { id: 1, name: o.label || 'Produk Nominasi' },
  absorbed_by: o.absorbed, description: o.desc ?? 'Harga promosi lebih baik dari harga rata-rata 30 hari terakhir. Wajib aktif di program Promo XTRA.',
  ...(o.extra || {}),
});
const rsk = rules => ({ groups: [{ name: 'Product Limit', rules }] });

test('aturanMesin: stok, diskon, rating, penalti, cek harga, rule tanpa prediksi', () => {
  const a = K.aturanMesin(rsk([
    { name: 'item_promo_stock', prediction: '>=', right: '10' }, { name: 'discount_limit', prediction: '>=', right: 'original_price*10%' },
    { name: 'discount_limit', prediction: '<=', right: 'original_price*99%' }, { name: 'shop_rating', prediction: '>=', right: '4' },
    { name: 'shop_penalty', prediction: '<=', right: '2' }, { name: 'pricing_application__', prediction: '>=', right: 'teks' },
    { name: 'shop_on_vacation', prediction: '==', right: 'No' }, { name: 'discount_percentage' },
  ]));
  assert.deepEqual([a.stok_min, a.diskon_min, a.diskon_max, a.rating_min, a.penalti_max, a.cek_harga, a.libur_dilarang], [10, 10, 99, 4, 2, true, true]);
  assert.deepEqual(a.lain, ['discount_percentage']);
});

test('teksAturan: Promo XTRA wajib, patokan, selisih, stok, batal, tanggal nominasi', () => {
  const t = K.teksAturan('Waktu menominasikan produk mulai dari tanggal 2 - 12 Nov 2026. Aktif di program Promo XTRA. Harga 5% di bawah rata-rata 30 hari dan lebih rendah dari harga terendah 14 hari. Stok minimum: 25 pcs. Voucher tidak dapat dibatalkan.');
  assert.deepEqual([t.wajib_px, t.patokan, t.selisih_pct, t.stok_min, t.bisa_batal, t.nominasi_akhir], [true, ['low14', 'avg30'], 5, 25, false, '2026-11-12']);
  assert.equal(K.teksAturan('Penjual dapat membatalkan keikutsertaan Voucher Toko').bisa_batal, true);
  assert.equal(K.teksAturan('Diskon ditanggung penjual.').wajib_px, false);
});

test('normSesi + ringkasKampanye: dedupe sesi, konflik teks vs API, undangan nyata tanpa kartu Nominasi Pintar', () => {
  const s = mentah({ desc: 'Waktu menominasikan produk tanggal 1 - 5 Nov 2026', tutup: NOW + 2 * HARI });
  const raw = {
    count: { available_campaign_count: 3, invited_campaign_count: 1, pending_campaign_count: 1 },
    lists: { 1: [{ id: '2001', name: 'Kampanye A', status: 11, campaign_action: 2, campaign_scene_str: 'CAMPAIGN_SCENE_BIG_CAMPAIGN', has_co_fund_voucher_session: true, co_fund_rule: { co_fund_rule_name: 'X', shopee_percent: 5000000, seller_percent: 5000000 } }],
      3: [{ id: '0', is_easy_nomination_campaign: true, campaign_scene_str: 'CAMPAIGN_SCENE_EASY_NOMINATION' }], 4: [{ id: '0', is_easy_nomination_campaign: true, campaign_scene_str: 'CAMPAIGN_SCENE_EASY_NOMINATION' }] },
    sesi: { 2001: { general: { product_session: [s], voucher_session: [] }, list: [{ product_session: [s] }] } },
    detail: { 5001: { session_id: '5001', rule_set_kv_display_info: rsk([{ name: 'item_promo_stock', prediction: '>=', right: '10' }]), reverse_nomination_end_time: NOW + HARI } },
  };
  const d = K.ringkasKampanye(raw);
  assert.equal(d.sesi.length, 1);
  assert.deepEqual([d.count.diundang, d.count.diundang_nyata, d.count.menunggu_nyata], [1, 0, 0]);
  assert.deepEqual(d.kampanye[0].co_fund, { aturan: 'X', shopee_pct: 50, seller_pct: 50 });
  const x = d.sesi[0];
  assert.deepEqual([x.aturan.stok_min, x.rev_tutup, x.detail, x.kampanye], [10, NOW + HARI, true, 'Kampanye A']);
  assert.match(x.konflik[0], /teks S&K: nominasi s.d. 2026-11-05/);
});

test('tenggat: MERAH/KUNING/INFO, actions 1 diabaikan, Co-Fund H-1, rekomendasi, sesi baru, tidak layak', () => {
  const n = o => K.normSesi(mentah(o));
  const data = { sesi: [
    n({ id: '1', tutup: NOW + 10 * JAM }), n({ id: '2', tutup: NOW + 60 * JAM }), n({ id: '3', tutup: NOW + 5 * HARI }),
    n({ id: '4', tutup: NOW + 10 * JAM, actions: 1 }), n({ id: '5', tutup: NOW + 30 * HARI }),
    n({ id: '6', tipe: 1, tutup: NOW + 40 * JAM, absorbed: 2, label: 'Co-Fund Voucher' }),
    n({ id: '7', tutup: NOW + 5 * HARI, stat: { pending_seller_count: 2 }, extra: { reverse_nomination_end_time: NOW + 20 * JAM } }),
    n({ id: '8', tutup: NOW + 30 * JAM, eligible: false, alasan: JSON.stringify({ err_code: 1, err_msg: 'Rating kurang' }) }),
  ] };
  const T = K.tenggat(data, { sekarang: NOW, horizon: 14, sebelumnya: { sesi: [{ session_id: '1' }] } });
  const by = id => T.rows.find(r => r.session_id === id);
  assert.deepEqual(T.rows.map(r => r.session_id), ['1', '6', '7', '2', '3']);
  assert.deepEqual([by('1').level, by('2').level, by('3').level], ['MERAH', 'KUNING', 'INFO']);
  assert.equal(by('6').sisa_jam, 16); assert.match(by('6').catatan[0], /H-1/);
  assert.deepEqual([by('7').level, by('7').jenis], ['MERAH', 'konfirmasi rekomendasi']);
  assert.deepEqual([by('1').baru, by('2').baru], [false, true]);
  assert.deepEqual(T.tidak_layak.map(x => x.alasan), ['Rating kurang']);
  assert.equal(T.ringkas.merah, 3);
});

test('guardSku produk: IKUT di harga maks, TOLAK stok/PX/harga/bersih, TANYA ledger & target', () => {
  const s = K.normSesi(mentah({ extra: { rule_set_kv_display_info: rsk([{ name: 'item_promo_stock', prediction: '>=', right: '10' }, { name: 'discount_limit', prediction: '>=', right: 'original_price*1%' }]) } }));
  const sku = { key: '1001:2001', harga: 12000, stok: 50, target: 8000, qty: 1, komp };
  const g = o => K.guardSku({ sesi: s, sku, riwayat, toko: { promo_xtra: true }, tanggal: '2026-12-11', sekarang: NOW, ...o });
  const ok = g();
  assert.deepEqual([ok.keputusan, ok.harga_maks, ok.bersih], ['IKUT', 11880, Math.round(11880 * 0.9 - 1250)]);
  assert.ok(ok.tanda.includes('stok promo tidak boleh dikurangi setelah disetujui'));
  assert.equal(g({ sku: { ...sku, stok: 5 } }).keputusan, 'TOLAK');
  assert.match(g({ toko: { promo_xtra: false } }).alasan[0], /Promo XTRA/);
  assert.match(g({ harga: 11999 }).alasan[0], /harga usulan 11999 > harga maks 11880/);
  assert.equal(g({ sku: { ...sku, target: 11000 } }).keputusan, 'TOLAK');
  assert.match(g({ riwayat: [{ t: '2026-12-05', h: 12000 }] }).alasan[0], /patokan avg30 tidak bisa dihitung/);
  assert.equal(g({ sku: { ...sku, target: null } }).keputusan, 'TANYA');
  assert.equal(K.guardSku({ sesi: { ...s, bisa_nominasi: false }, sku, riwayat, tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'TOLAK');
});

test('guardSku: label Pasti Diskon default TOLAK, --berisiko membuka; co-fund produk porsi penjual', () => {
  const sku = { key: '1001:2001', harga: 12000, stok: 50, target: 5000, qty: 1, komp };
  const s = K.normSesi(mentah({ label: 'Pasti Diskon 50%', desc: 'harga terendah 30 hari' }));
  assert.match(K.guardSku({ sesi: s, sku, riwayat, tanggal: '2026-12-11', sekarang: NOW }).alasan[0], /default TOLAK/);
  assert.equal(K.guardSku({ sesi: s, sku, riwayat, tanggal: '2026-12-11', sekarang: NOW, izinBerisiko: true }).keputusan, 'IKUT');
  const cf = K.normSesi(mentah({ desc: 'harga terendah 30 hari', absorbed: 2, extra: { co_fund_rule: { shopee_percent: 5000000, seller_percent: 5000000 } } }));
  const o = K.guardSku({ sesi: cf, sku, riwayat, tanggal: '2026-12-11', sekarang: NOW, harga: 10000 });
  assert.equal(o.bersih, f.hitung({ harga: 12000, diskon: 1000, komp }).bersih);
});

test('guardSku voucher: skema co-fund kasus terburuk, anggaran min, voucher tak bisa batal = TANYA', () => {
  const sku = { key: '1001:2001', harga: 30000, stok: 50, target: 20000, qty: 1, komp };
  const cf = K.normSesi(mentah({ tipe: 1, absorbed: 2, label: 'Co-Fund Voucher', desc: '', extra: { co_fund_rule: { shopee_percent: 5000000, seller_percent: 5000000 }, min_seller_budget: 25000000000,
    voucher_scheme_list: [{ discount_percentage: 5, max_discount_cap: 2000000000, min_spend_amount: 5000000000 }] } }));
  assert.deepEqual(cf.co_fund.skema, [{ pct: 5, maks: 20000, min_belanja: 50000 }]);
  const o = K.guardSku({ sesi: cf, sku, tanggal: '2026-12-11', sekarang: NOW });
  // terburuk = 1 pcs + produk lain memenuhi min. belanja (biaya proses tak terbagi), maks pro-rata 20.000 × 30.000/50.000
  assert.equal(o.keputusan, 'IKUT'); assert.match(o.alasan.join(';'), /keranjang 1 pcs \(\+produk lain\), porsi penjual 50%/);
  assert.equal(o.bersih, f.tumpuk({ harga: 30000, qty: 1, komp, voucherPct: 5, voucherMaks: 12000, minBelanja: 0, cofundPorsi: 50 }).bersih);
  assert.equal(K.guardSku({ sesi: cf, sku, toko: { anggaran: 100000 }, tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'TOLAK');
  const sr = K.normSesi(mentah({ tipe: 1, label: 'Voucher Serbu Rabu', desc: 'Voucher tidak dapat dibatalkan.' }));
  assert.match(K.guardSku({ sesi: sr, sku, tanggal: '2026-12-11', sekarang: NOW }).alasan[0], /isi --voucher-pct/);
  const v = { pct: 10, maks: 5000, min_belanja: 20000 };
  assert.match(K.guardSku({ sesi: sr, sku, voucher: v, tanggal: '2026-12-11', sekarang: NOW }).alasan.at(-1), /default TOLAK/);
  const t = K.guardSku({ sesi: sr, sku, voucher: v, tanggal: '2026-12-11', sekarang: NOW, izinBerisiko: true });
  assert.deepEqual([t.keputusan, t.tanda[0]], ['TANYA', 'TIDAK BISA DIBATALKAN']);
});

test('teksAturan + guard: S&K nyata "lebih rendah minimum N% dari rata-rata" (5% & 50%), angka tak terbaca = TANYA', () => {
  const kal = n => `Produk yang dinominasikan memiliki harga lebih rendah minimum ${n}% dari rata-rata harga produk yang sama selama 30 hari terakhir.`;
  assert.deepEqual([K.teksAturan(kal(50)).selisih_pct, K.teksAturan(kal(5)).selisih_pct, K.teksAturan(kal(50)).patokan], [50, 5, ['avg30']]);
  const sku = { key: '1001:2001', harga: 10000, stok: 50, target: 7000, qty: 1, komp }, rw = [{ t: '2026-10-01', h: 10000 }];
  const o = K.guardSku({ sesi: K.normSesi(mentah({ nama: 'Koleksi Cuci Gudang 50%', desc: kal(50) })), sku, riwayat: rw, tanggal: '2026-12-11', sekarang: NOW });
  assert.deepEqual([o.keputusan, o.harga_maks], ['TOLAK', 4999]);
  const r = K.normSesi(mentah({ desc: 'Harga lebih rendah sedikitnya 20% dari rata-rata harga 30 hari terakhir.' }));
  assert.equal(r.teks.selisih_ragu, true);
  assert.equal(K.guardSku({ sesi: r, sku, riwayat: rw, tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'TANYA');
});

test('berisiko: label "Ingatkan Diskon" diabaikan bila nama sesi biasa; nama/Pasti Diskon tetap berisiko', () => {
  const sesi = (label, nama) => K.normSesi(mentah({ label, nama }));
  assert.equal(K.berisiko(sesi('Ingatkan Diskon', 'Kampanye A | Produk Nominasi')), false);
  assert.equal(K.berisiko(sesi('Ingatkan Diskon', 'Kampanye A | Koleksi Cuci Gudang')), false);
  assert.equal(K.berisiko(sesi('Produk Nominasi', 'Kampanye A | Ingatkan Diskon')), true);
  assert.equal(K.berisiko(sesi('Pasti Diskon 50%', 'Kampanye A | Koleksi')), true);
  const sku = { key: '1001:2001', harga: 12000, stok: 50, target: 5000, qty: 1, komp };
  assert.equal(K.guardSku({ sesi: sesi('Ingatkan Diskon', 'Kampanye A | Produk Nominasi'), sku, riwayat, toko: { promo_xtra: true }, tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'IKUT');
});

test('Co-Fund lewat batas aman H-1: guard TOLAK, tenggat LEWAT = terlambat', () => {
  const extra = { co_fund_rule: { shopee_percent: 5000000, seller_percent: 5000000 }, voucher_scheme_list: [{ discount_percentage: 5, max_discount_cap: 2000000000, min_spend_amount: 5000000000 }] };
  const cf = K.normSesi(mentah({ tipe: 1, absorbed: 2, label: 'Co-Fund Voucher', desc: '', tutup: NOW + 12 * JAM, extra }));
  const sku = { key: '1001:2001', harga: 30000, stok: 50, target: 1000, qty: 1, komp };
  const o = K.guardSku({ sesi: cf, sku, tanggal: '2026-12-11', sekarang: NOW });
  assert.equal(o.keputusan, 'TOLAK'); assert.match(o.alasan[0], /H-1 Co-Fund/);
  const row = K.tenggat({ sesi: [cf] }, { sekarang: NOW }).rows[0];
  assert.deepEqual([row.level, row.aksi], ['LEWAT', 'terlambat: jangan daftar']);
});

test('guard voucher co-fund: qty minimum + produk lain lebih buruk dari keranjang SKU saja -> TOLAK', () => {
  const extra = { co_fund_rule: { shopee_percent: 5000000, seller_percent: 5000000 }, voucher_scheme_list: [{ discount_percentage: 8, max_discount_cap: 2000000000, min_spend_amount: 5000000000 }] };
  const cf = K.normSesi(mentah({ tipe: 1, absorbed: 2, label: 'Co-Fund Voucher', desc: '', tutup: NOW + 5 * HARI, extra }));
  const base = { harga: 5600, qty: 5, komp, voucherPct: 8, cofundPorsi: 50 };
  const campur = f.tumpuk({ ...base, voucherMaks: 20000 * 28000 / 50000, minBelanja: 0 }).bersih;
  const sendiri = f.tumpuk({ ...base, qty: 9, voucherMaks: 20000, minBelanja: 50000 }).bersih;
  assert.ok(campur < sendiri);
  const target = Math.round((campur + sendiri) / 2);
  const o = K.guardSku({ sesi: cf, sku: { key: '1001:2001', harga: 5600, stok: 50, target, qty: 5, komp }, tanggal: '2026-12-11', sekarang: NOW });
  assert.deepEqual([o.keputusan, o.bersih], ['TOLAK', campur]);
});

test('pola: mingguan (Rabu) & bulanan (tgl 15) + prediksi', () => {
  const rabu = [2, 9, 16, 23].map(d => ({ big_id: '2001', nama: `Produk Serbu Rabu | ${d} Des`, tayang_mulai: Date.parse(`2026-12-${String(d).padStart(2, '0')}T00:00:00+07:00`) / 1000,
    nom_tutup: Date.parse(`2026-12-${String(d - 1).padStart(2, '0')}T23:59:00+07:00`) / 1000, nom_buka: Date.parse(`2026-12-${String(d).padStart(2, '0')}T00:00:00+07:00`) / 1000 - 6 * HARI }));
  const vip = ['2026-10-15', '2026-11-15', '2026-12-15'].map(t => ({ big_id: '2002', nama: `Program Promosi VIP Day ${t.slice(8)} ${t.slice(5, 7) === '10' ? 'Okt' : 'Nov'}`, tayang_mulai: Date.parse(t + 'T00:00:00+07:00') / 1000, nom_tutup: Date.parse(t + 'T00:00:00+07:00') / 1000 - 2 * HARI }));
  const P = K.pola([...rabu, ...vip]);
  const r = P.find(x => x.big_id === '2001'), v = P.find(x => x.big_id === '2002');
  assert.deepEqual([r.pola, r.prediksi[0].tayang, r.lead_jam, r.buka_hari], ['mingguan tiap Rabu', '2026-12-30', 0, 6]);
  assert.deepEqual([v.pola, v.prediksi[0].tayang, v.lead_jam], ['bulanan tgl 15', '2027-01-15', 48]);
  assert.equal(K.kunciPola('Program Promosi VIP 26 - 30 Nov'), 'program promosi vip');
});

test('GHT: menang tapi rugi, must-win turun >10%, stok <= saran', () => {
  const raw = { rekomendasi: { list: [{ item_id: 1001, model_list: [{ product_info: { item_id: '1001', model_id: '2001', current_price: '1000000000', original_price: '1000000000', normal_stock: 5 },
    bidding_info: { bid_status: 30, must_win_floor_price: '800000000' }, cspu_info: { suggested_price: '900000000', suggested_stock: 10 } }] }] } };
  const m = K.ghtModel(raw);
  assert.deepEqual([m[0].key, m[0].harga_kini, m[0].must_win, m[0].status], ['1001:2001', 10000, 8000, 'menang']);
  const peta = { '1001:2001': { harga: 10000, qty: 1, target: 9000, komp } };
  const g = K.ght(m, peta, [{ key: '1001:2001', must_win: 10000 }])[0];
  assert.equal(g.status_guard, 'PERINGATAN');
  assert.ok(g.tanda.some(t => /MENANG TAPI RUGI/.test(t)) && g.tanda.some(t => /turun 20%/.test(t)) && g.tanda.some(t => /stok 5 <= saran 10/.test(t)));
});

test('Nominasi Pintar: parsing rekaman XHR, RUGI di hard-check, PERIKSA di floor, peringatan halaman', () => {
  const resp = [
    { url: '/api/mkt/cmt/commonscene/get_auto_nomination_toggle', json: { data: { toggle: 1 } } },
    { url: '/api/mkt/cmt/commonscene/get_auto_nomination_list', json: { data: { sign_contract_type: 2, page_info: { total_count: 12 }, list: [
      { item_id: 1001, item_name: 'Produk A', models: [{ model_id: 2001, current_price: '1200000000', p0_floor_price: '900000000', p0_hard_check_price: '1100000000' }] },
      { item_id: 1002, models: [{ model_id: 2002, current_price: '1200000000', p0_floor_price: '600000000', p0_hard_check_price: '700000000' }] }] } } },
  ];
  const B = K.nominasiBaris(resp);
  assert.deepEqual([B.meta.toggle, B.meta.total, B.rows.length, B.rows[0].hard_check, B.rows[0].nama], [1, 12, 2, 11000, 'Produk A']);
  const peta = { '1001:2001': { harga: 12000, qty: 1, target: 8000, komp }, '1002:2002': { harga: 12000, qty: 1, target: 8000, komp } };
  const o = K.nominasiPintar(B, peta);
  assert.deepEqual(o.rows.map(r => r.status), ['PERIKSA', 'RUGI']);
  assert.equal(o.rows[0].harga_min_target, f.hargaUntuk({ target: 8000, komp }));
  assert.match(o.peringatan[0], /2 dari 12/);
});

test('Flash Sale Toko: kriteria per kategori, harga maks < low7, TANYA tanpa ledger', () => {
  const crit = { criteria: [{ criteria_id: 21, min_promo_stock: 1, min_discount: 1, max_discount: 99, need_lowest_price: false }, { criteria_id: 16, min_promo_stock: 1, min_discount: 5, max_discount: 99, need_lowest_price: true }],
    pair_ids: [{ criteria_id: 21, cat_id: [] }, { criteria_id: 16, cat_id: [1], category_name_list: ['Makanan Instan'] }] };
  assert.equal(K.fsKriteria(crit, 'Makanan & Minuman > Makanan Instan > Mi').criteria_id, 16);
  assert.equal(K.fsKriteria(crit, 'Pakaian > Kaos').criteria_id, 21);
  const sku = { key: '1001:2001', harga: 12000, stok: 50, target: 8000, qty: 1, komp };
  const r = K.fsRencana({ sku, kriteria: K.fsKriteria(crit, 'Makanan Instan'), riwayat: [{ t: '2026-12-01', h: 11000 }], tanggal: '2026-12-11', sekarang: NOW });
  assert.deepEqual([r.keputusan, r.harga_maks, r.low7], ['IKUT', 10999, 11000]);
  assert.equal(K.fsRencana({ sku, kriteria: crit.criteria[1], riwayat: [], tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'TANYA');
  assert.equal(K.fsRencana({ sku: { ...sku, target: 10000 }, kriteria: crit.criteria[0], tanggal: '2026-12-11', sekarang: NOW }).keputusan, 'TOLAK');
});

test('petaSku: gabung profil + stok/harga snapshot, error komponen tidak menggagalkan', () => {
  const prof = { program: { gox: false }, produk: [{ item_id: 1001, model_id: 2001, harga: 1, admin: 10, target: 8000, qty: 2 }, { item_id: 1002, model_id: 2002, kategori: 'Tidak Ada' }] };
  const snap = { produk: [{ id: 1001, models: [{ id: 2001, harga: 12000, stok: 7 }] }] };
  const p = K.petaSku(prof, snap);
  assert.deepEqual([p['1001:2001'].harga, p['1001:2001'].stok, p['1001:2001'].qty], [12000, 7, 2]);
  assert.ok(p['1002:2002'].error);
});
