// node --test "scripts/tests/*.test.js" — iklan.js, data sintetis saja (ID 1001.., "Produk A").
const test = require('node:test');
const assert = require('node:assert');
const I = require('../iklan');
const f = require('../fees');
const { cekPath } = require('../cdp');

const HARI = 86400;
const SEKARANG = Date.parse('2026-12-11T05:00:00Z'); // 11-12-2026 12:00 WIB
const awal = Date.parse('2026-12-11T00:00:00+07:00') / 1000;

// Entri homepage/query sintetis (satuan mentah PAS: Rp ×100.000, ROAS ×100.000).
const entri = (o = {}) => ({
  title: o.title || 'Produk A', state: o.state || 'ongoing', type: o.type || 'product_manual', subtype: o.subtype ?? 'product_homepage__roi_two__simple',
  campaign: { campaign_id: o.id || 1001, daily_budget: o.daily ?? 0, total_budget: o.total ?? 0, start_time: o.start ?? awal - 30 * HARI, end_time: o.end ?? 0, roi_two_target: o.target ?? 0 },
  manual_product_ads: o.type === 'product_gms' ? null : { item_id: o.item ?? 2001, cps: !!o.cps },
  estimation: o.est ? { roi: { lower_bound: o.est[0], upper_bound: o.est[1] } } : null,
  report: o.report || { impression: 0, click: 0, cost: 0, broad_gmv: 0, broad_order: 0 },
  trait_data: [],
});
const rpm = rp => rp * 1e5;

test('konfig: bawaan & dari config/get', () => {
  const d = I.konfig();
  assert.equal(d.modal['gmv-max'], 100000);
  assert.equal(d.belajar.otomatis, 14);
  const k = I.konfig({ ads_config: { gms: { budget: { daily: { min: rpm(150000) } } }, roi_two: { hard_upper_bound: 4000000, cold_start_duration: 10, cps: { change_target_roi_ratio_pct: 15, change_budget_lower_ratio_pct: -10 }, upper_bound_warning_multiplier_inflated: 130000 }, live_stream_ads: { roi_two: { min_daily_budget: rpm(70000) } } } });
  assert.equal(k.modal['gmv-max'], 150000);
  assert.equal(k.modal['live-gmv-roas'], 70000);
  assert.equal(k.modal.toko, 100000); // tidak ada di config -> bawaan
  assert.equal(k.roas.maks, 40);
  assert.equal(k.roas.peringatan, 1.3);
  assert.equal(k.belajar['gmv-max'], 10);
  assert.deepEqual([k.ubah.pct, k.ubah.turunModalPct], [15, 10]);
});

test('normKampanye: mode, tak terbatas, satuan', () => {
  const a = I.normKampanye(entri({ est: [612000, 1096000] }));
  assert.equal(a.mode, 'GMV Max Auto');
  assert.ok(a.modal_tak_terbatas && a.periode_tak_terbatas);
  assert.deepEqual(a.estimasi, { bawah: 6.12, atas: 10.96 });
  assert.equal(a.roas_bawah, 6.12);
  const b = I.normKampanye(entri({ subtype: 'product_homepage__roi_two__target', target: 570000, daily: rpm(100000), end: awal + 10 * HARI }));
  assert.equal(b.mode, 'GMV Max ROAS');
  assert.equal(b.modal_harian, 100000);
  assert.equal(b.roas_bawah, 5.7);
  assert.ok(!b.modal_tak_terbatas && !b.periode_tak_terbatas);
  const c = I.normKampanye(entri({ type: 'product_gms', subtype: null, total: rpm(500000), end: 4102416000 }));
  assert.equal(c.mode, 'Iklan Produk Otomatis');
  assert.equal(c.belajar, 'otomatis');
  assert.ok(!c.modal_tak_terbatas && c.periode_tak_terbatas);
  assert.equal(c.item_id, null);
});

test('lap: metrik dari hitungan mentah', () => {
  const l = I.lap({ impression: 10000, click: 200, cost: rpm(50000), broad_gmv: rpm(400000), broad_order: 10 });
  assert.deepEqual([l.biaya, l.penjualan, l.ctr, l.cpc, l.roas, l.acos, l.cr], [50000, 400000, 2, 250, 8, 12.5, 5]);
  assert.equal(I.lap({ impression: 0, click: 0, cost: 0, broad_gmv: 0 }).roas, null);
});

test('ringkas: rekomendasi {value} & angka, saldo, program', () => {
  const R = I.ringkas({
    mulai: awal - 7 * HARI, akhir: awal - 1,
    wallet: { ads_credit: { total: rpm(30000), available: rpm(25000), top_up: rpm(20000), free: rpm(10000) }, ads_expense_today: { total: rpm(5000), product_ads: rpm(5000), product_ads_auto_bidding: rpm(3000), product_ads_manual_bidding: rpm(2000) } },
    rek_toko: { exact: { value: 600000 }, lower_bound: { value: 450000 }, upper_bound: { value: 800000 }, hard_lower_bound: 100000, hard_upper_bound: 5000000 },
    rek_item: { 2001: { exact: 1000000, lower_bound: 700000, upper_bound: 1200000, hard_lower_bound: 100000, hard_upper_bound: 3000000 } },
    fss: { progress: { current_take_rate: 1500, target_take_rate: 4000, expense: rpm(30000), gmv: rpm(2000000) } },
    surge: { toggle_on: true }, meta: { campaign_day: { is_campaign_day: true } },
    misi: { incentive_list: [{ incentive_type: 'sustained_abi', state: 'ongoing', end_time: awal + HARI, extinfo: { sustained_abi: { target_spending_amount: rpm(80000), fixed_reward_amount: rpm(80000) } } }, { state: 'expired', incentive_type: 'x' }] },
    kampanye: { new_cpc_homepage: { entry_list: [entri()] }, live_stream_homepage: { entry_list: [] } },
  }, '2026-12-11');
  assert.deepEqual(R.rek_toko, { p80: 4.5, p50: 6, p20: 8, min: 1, maks: 50 });
  assert.equal(R.rek_item[2001].p50, 10);
  assert.equal(R.saldo.tersedia, 25000);
  assert.equal(R.biaya_hari_ini, 5000); // total saja, tidak dijumlah dengan komponen/sub-bidding
  assert.equal(I.ringkas({ wallet: { ads_expense_today: { product_ads: rpm(4000), shop_ads: rpm(1000), product_ads_auto_bidding: rpm(4000) } } }).biaya_hari_ini, 5000);
  assert.deepEqual(R.hemat_gox, { tarif_iklan: 1.5, target: 4, biaya: 30000, penjualan: 2000000 });
  assert.ok(R.surge.aktif && R.surge.hari_kampanye);
  assert.equal(R.modal_dinamis, null); // smart_booster tidak dibaca -> tidak diketahui
  assert.equal(R.misi.length, 1);
  assert.equal(R.misi[0].target_belanja, 80000);
  assert.equal(R.kampanye.length, 1);
});

test('bep: margin tipis tidak layak, margin sehat layak', () => {
  const sembako = I.bep({ harga: 20000, hpp: 13000, komp: f.komponen({ admin: 9, gox: true, goxGrup: 'F', promoXtra: true }), rekomendasi: 6.7 });
  assert.equal(sembako.bersih, 14150);
  assert.equal(sembako.margin_pct, 5.75);
  assert.equal(sembako.bep, 17.39);
  assert.equal(sembako.efektif, 19.3);
  assert.equal(sembako.keputusan, 'TIDAK LAYAK');
  const fashion = I.bep({ harga: 100000, hpp: 45000, komp: f.komponen({ admin: 10 }), rekomendasi: 6.7 });
  assert.equal(fashion.bersih, 88750);
  assert.equal(fashion.efektif, 2.54);
  assert.equal(fashion.target_saran, 6.7);
  assert.equal(fashion.keputusan, 'LAYAK');
  const rugi = I.bep({ harga: 10000, hpp: 9500, komp: f.komponen({ admin: 10 }) });
  assert.equal(rugi.efektif, Infinity);
  assert.equal(rugi.keputusan, 'TIDAK LAYAK');
  // target di atas 1,25x rekomendasi tapi < 2x -> layak terbatas
  assert.equal(I.putusan(9, { p50: 6 }).keputusan, 'LAYAK TERBATAS');
  assert.equal(I.putusan(9, { p50: 6 }).target_saran, 9);
  assert.equal(I.putusan(35, null, 30).keputusan, 'TIDAK LAYAK'); // di atas batas per produk
});

test('petaBep & bepKampanye: profil, file hpp, Otomatis pakai BEP tertinggi', () => {
  const profil = { program: { gox: true }, produk: [
    { item_id: 2001, harga: 100000, admin: 10, gox_grup: 'B', qty: 1, hpp: 45000 },
    { item_id: 2002, harga: 50000, admin: 10, gox_grup: 'B', qty: 1 },
  ] };
  const peta = I.petaBep(profil, { 2002: { hpp: 30000 }, 2003: 12 });
  assert.equal(peta[2001].sumber, 'hpp');
  assert.equal(peta[2002].sumber, 'hpp');
  assert.equal(peta[2003].efektif, 13.32);
  const otomatis = I.bepKampanye({ item_id: null }, peta);
  assert.equal(otomatis.efektif, Math.max(peta[2001].efektif, peta[2002].efektif, 13.32));
  assert.equal(I.bepKampanye({ item_id: '9999' }, peta), null);
  assert.equal(I.bepKampanye({ item_id: null }, { ...peta, _toko: { efektif: 5 } }).efektif, 5);
});

test('petaBep: harga dari rumus target tanpa hpp -> BEP tidak diketahui (bukan BEP palsu)', () => {
  const harga = f.hargaUntuk({ target: 10000, qty: 1, komp: f.komponen({ admin: 9, gox: true, goxGrup: 'F' }) });
  const peta2 = I.petaBep({ program: { gox: true }, produk: [{ item_id: 2001, harga, admin: 9, gox_grup: 'F', target: 10000 }] }, null);
  assert.equal(peta2[2001], undefined);
  assert.equal(I.bepKampanye({ item_id: '2001' }, peta2), null);
  const o = I.preflight(snap([entri({ id: 1001, item: 2001, subtype: 'product_homepage__roi_two__target', target: 600000, daily: rpm(100000), end: awal + 9 * HARI })]), peta2, { hariIni: '2026-12-11' });
  assert.match(o.blok.join(), /BEP tidak diketahui \(isi hpp/);
  assert.ok(!/JEDA \(BEP di atas/.test(JSON.stringify(o)));
});

const snap = (kampanye, extra = {}) => I.ringkas({ mulai: awal - 7 * HARI, akhir: awal - 1, wallet: { ads_credit: { available: 0 } }, kampanye: { new_cpc_homepage: { entry_list: kampanye } }, ...extra }, '2026-12-11');
const peta = { 2001: { bep: 4.5, efektif: 5 }, 2002: { bep: 9, efektif: 10 } };

test('preflight: BLOKIR modal/periode tak terbatas & ROAS bawah < BEP', () => {
  const R = snap([
    entri({ id: 1001, item: 2001, est: [612000, 1096000] }),                                                       // auto tak terbatas
    entri({ id: 1002, item: 2002, subtype: 'product_homepage__roi_two__target', target: 800000, daily: rpm(100000), end: awal + 9 * HARI }), // 8 < BEP 10
    entri({ id: 1003, item: 2001, state: 'paused' }),
  ], { surge: { toggle_on: true } });
  const o = I.preflight(R, peta, { hariIni: '2026-12-11' });
  assert.equal(o.status, 'BLOKIR');
  assert.equal(o.persetujuan.length, 2);
  assert.match(o.blok.join('\n'), /1001.*modal Tak Terbatas; periode tanpa tanggal akhir/);
  assert.match(o.blok.join('\n'), /1002.*ROAS bawah 8 < BEP efektif 10/);
  assert.ok(o.persetujuan.every(p => p.status === 'UBAH/JEDA DULU'));
  assert.match(o.peringatan.join('\n'), /Campaign Surge/);
  assert.match(o.peringatan.join('\n'), /1 kampanye dijeda/);
  assert.equal(o.rencana_top_up, null);
});

test('preflight: BOLEH dengan persetujuan bila semua aman; snapshot basi & BEP kosong memblokir', () => {
  const aman = [entri({ id: 1004, item: 2001, subtype: 'product_homepage__roi_two__target', target: 600000, daily: rpm(100000), end: awal + 9 * HARI })];
  const o = I.preflight(snap(aman), peta, { hariIni: '2026-12-11' });
  assert.equal(o.status, 'BOLEH_DENGAN_PERSETUJUAN');
  assert.equal(o.persetujuan[0].status, 'boleh jalan bila disetujui');
  assert.deepEqual(o.rencana_top_up, { modal_harian: 100000, modal_total: 0, hari: 7, saldo_dibutuhkan: 700000, bayar_termasuk_ppn: 777000 });
  // modal total & Iklan Produk Otomatis (fase belajar 14 hari)
  const campur = [entri({ id: 1006, item: 2001, subtype: 'product_homepage__roi_two__target', target: 600000, total: rpm(1000000), end: awal + 9 * HARI }),
    entri({ id: 1007, type: 'product_gms', subtype: null, daily: rpm(100000), end: awal + 30 * HARI, est: [1100000, 1500000] })];
  const o2 = I.preflight(snap(campur), peta, { hariIni: '2026-12-11' });
  assert.equal(o2.status, 'BOLEH_DENGAN_PERSETUJUAN');
  assert.equal(o2.persetujuan[0].modal, 'total Rp1.000.000');
  assert.deepEqual(o2.rencana_top_up, { modal_harian: 100000, modal_total: 1000000, hari: 14, saldo_dibutuhkan: 2400000, bayar_termasuk_ppn: 2664000 });
  assert.equal(I.preflight(snap(aman), peta, { hariIni: '2026-12-12' }).status, 'BLOKIR');
  const tanpaBep = I.preflight(snap([entri({ id: 1005, item: 2999, subtype: 'product_homepage__roi_two__target', target: 600000, daily: rpm(100000), end: awal + 9 * HARI })]), peta, { hariIni: '2026-12-11' });
  assert.equal(tanpaBep.status, 'BLOKIR');
  assert.match(tanpaBep.blok[0], /BEP tidak diketahui/);
});

test('ubah: fase belajar, sekali sehari, ±20%, 1,25x rekomendasi, modal minimum', () => {
  const kp = { mulai: awal - 30 * HARI, belajar: 'gmv-max', jenis: 'gmv-max', target_roas: 6, modal_harian: 200000, item_id: '2001' };
  assert.equal(I.ubah({ kampanye: kp, roas: 7 }, undefined, SEKARANG).keputusan, 'BOLEH');
  assert.match(I.ubah({ kampanye: { ...kp, mulai: awal - 3 * HARI }, roas: 6.5 }, undefined, SEKARANG).alasan[0], /Fase belajar/);
  assert.match(I.ubah({ kampanye: { ...kp, belajar: 'otomatis', mulai: awal - 10 * HARI }, roas: 6.5 }, undefined, SEKARANG).alasan[0], /< 14 hari/);
  assert.match(I.ubah({ kampanye: kp, roas: 6.5, terakhirUbah: '2026-12-11' }, undefined, SEKARANG).alasan[0], /Sudah ada perubahan hari ini/);
  assert.match(I.ubah({ kampanye: kp, roas: 7.5 }, undefined, SEKARANG).alasan[0], /25% .*4\.8 – 7\.2/);
  assert.match(I.ubah({ kampanye: kp, roas: 7, rekomendasi: 5 }, undefined, SEKARANG).alasan[0], /1\.25x rekomendasi/);
  assert.match(I.ubah({ kampanye: kp, roas: 31 }, undefined, SEKARANG).alasan.join(), /di luar batas 1–30/);
  assert.match(I.ubah({ kampanye: kp, modal: 150000 }, undefined, SEKARANG).alasan[0], /Modal berubah -25%/);
  assert.equal(I.ubah({ kampanye: kp, modal: 240000 }, undefined, SEKARANG).boleh, true);
  assert.match(I.ubah({ kampanye: { ...kp, modal_harian: 110000 }, modal: 90000 }, undefined, SEKARANG).alasan[0], /< minimum Rp100\.000/);
  assert.match(I.ubah({ kampanye: kp, roas: 7 }, undefined, SEKARANG).aturan, /default konservatif/);
  assert.match(I.ubah({ kampanye: kp, roas: 7, resmi: true }, undefined, SEKARANG).aturan, /resmi/);
});

test('riwayatUbah dari deretan snapshot', () => {
  const s = (tgl, target) => ({ tanggal: tgl, kampanye: [I.normKampanye(entri({ id: 1001, target, daily: rpm(100000) }))] });
  assert.equal(I.riwayatUbah([s('2026-12-08', 600000), s('2026-12-09', 600000), s('2026-12-10', 650000), s('2026-12-11', 650000)], 1001), '2026-12-10');
  assert.equal(I.riwayatUbah([s('2026-12-10', 600000), s('2026-12-11', 600000)], 1001), null);
});

test('modal: minimum × hari × PPN', () => {
  assert.deepEqual(I.modal({ jenis: 'gmv-max' }), { jenis: 'gmv-max', min_harian: 100000, modal_harian: 100000, hari: 7, saldo_dibutuhkan: 700000, bayar_termasuk_ppn: 777000, batas_bawah_top_up: 777000, aturan: 'Jangan sarankan top up < Rp777.000 (modal min × 7 hari fase belajar × PPN 11%).' });
  // --hari hanya simulasi; batas bawah tetap fase belajar jenisnya
  const lv = I.modal({ jenis: 'live-view', hari: 3 });
  assert.equal(lv.saldo_dibutuhkan, 75000);
  assert.match(lv.aturan, /Rp194\.250 .*× 7 hari/);
  const ot = I.modal({ jenis: 'otomatis' });
  assert.equal(ot.hari, 14);
  assert.equal(ot.batas_bawah_top_up, 1554000);
  assert.match(I.modal({ jenis: 'live-gmv-roas', rencana: 50000 }).catatan, /di bawah minimum Rp60\.000/);
  assert.equal(I.modal({ jenis: 'toko', rencana: 150000, hari: 3 }).saldo_dibutuhkan, 450000);
  assert.equal(I.modal({ jenis: 'brand-max-total' }).min_total, 5000000);
  assert.throws(() => I.modal({ jenis: 'xyz' }), /tidak dikenal/);
});

test('hematGox: kekurangan belanja, hemat GOX, keputusan', () => {
  const o = I.hematGox({ penjualan: 10000000, biaya: 250000, bonus: 50000, grup: 'F', roas: 9, bepEfektif: 7 });
  assert.equal(o.biaya_bersih, 200000);
  assert.equal(o.tarif_iklan_pct, 2);
  assert.equal(o.kurang_belanja, 200000);
  assert.equal(o.kurang_bayar_ppn, 222000);
  assert.equal(o.hemat_gox, 150000); // 9,5% -> 8% = 1,5 poin
  assert.equal(o.biaya_netto_tambahan, 72000);
  assert.equal(o.keputusan, 'LAYAK DIKEJAR');
  assert.equal(I.hematGox({ penjualan: 10000000, biaya: 250000, roas: 5, bepEfektif: 7 }).keputusan, 'TIDAK LAYAK');
  assert.equal(I.hematGox({ penjualan: 10000000, biaya: 500000 }).keputusan, 'SUDAH TERCAPAI');
  assert.equal(I.hematGox({ penjualan: 10000000, biaya: 100000 }).keputusan, 'CEK ROAS DULU');
});

test('mingguan: ROAS < BEP 2 minggu berturut -> saran jeda', () => {
  const rep = (cost, gmv) => ({ impression: 1000, click: 50, cost: rpm(cost), broad_gmv: rpm(gmv), broad_order: 2 });
  const R = I.ringkas({ mulai: awal - 7 * HARI, akhir: awal - 1,
    kampanye: { new_cpc_homepage: { entry_list: [entri({ id: 1001, item: 2001, report: rep(10000, 40000) }), entri({ id: 1002, item: 2002, report: rep(10000, 120000) }), entri({ id: 1003, item: 2001, report: rep(0, 0) })] } },
    kampanye_lalu: { new_cpc_homepage: { entry_list: [entri({ id: 1001, item: 2001, report: rep(10000, 30000) }), entri({ id: 1002, item: 2002, report: rep(10000, 80000) })] } },
  }, '2026-12-11');
  const o = I.mingguan(R, peta);
  const b = Object.fromEntries(o.baris.map(x => [x.id, x]));
  assert.match(b[1001].tanda, /SARAN JEDA/);          // 4 dan 3 < BEP 5
  assert.equal(b[1001].tren_roas, 1);
  assert.equal(b[1002].tanda, 'OK');                  // 12 >= 10
  assert.equal(b[1003].tanda, 'tanpa belanja');
  assert.deepEqual(o.jeda, ['1001']);
  assert.equal(o.total.roas, 8);
});

test('pembanding: snapshot terbaru <= 7 hari sebelum yang terakhir', () => {
  const fl = ['2026-11-20', '2026-11-27', '2026-12-03', '2026-12-04', '2026-12-08', '2026-12-11'].map(t => `/x/${t}.json`);
  assert.equal(I.pembanding(fl), '/x/2026-12-04.json');
  assert.equal(I.pembanding(['/x/2026-12-10.json', '/x/2026-12-11.json']), '/x/2026-12-10.json'); // tak ada yang cukup lama -> tertua
  assert.equal(I.pembanding(['/x/2026-12-11.json']), null);
});

test('kumpul: hanya endpoint baca lolos guard, paging, error per bagian, live boleh gagal', async () => {
  const panggil = [];
  const get = async (p, opt) => {
    cekPath(p, opt.method, opt.body); // throw bila ditolak guard baca-saja
    panggil.push(p.replace('/api/pas/v1/', ''));
    const b = opt.body || {};
    if (p.endsWith('homepage/query/')) {
      if (b.filter.campaign_type === 'live_stream_homepage') return { code: 3, msg: 'no permission' };
      const semua = Array.from({ length: 60 }, (_, i) => entri({ id: 1001 + i, item: 2001 + i, state: i < 2 ? 'ongoing' : 'ended' }));
      return { code: 0, data: { total: 60, entry_list: semua.slice(b.offset, b.offset + b.limit) } };
    }
    if (p.endsWith('fss_program/get/')) return { code: 1, msg: 'gagal' };
    return { code: 0, data: { ok: true } };
  };
  const out = await I.kumpul(get, { awal, maksRek: 3, ref: () => 'ref' });
  assert.equal(out.kampanye.new_cpc_homepage.entry_list.length, 60);
  assert.equal(Object.keys(out.rek_item).length, 2);   // hanya kampanye ongoing/paused/scheduled
  assert.match(out._error.fss, /code 1/);
  assert.match(out._error.kampanye_live, /no permission/);
  assert.ok(!panggil.some(p => /smart_booster|edit|set\b|mass|trigger|claim/.test(p)));
  assert.equal(out.mulai, awal - 7 * HARI);
  assert.ok(panggil.length <= 40, String(panggil.length));
  // smart_booster/get memang ditolak guard -> kolektor tidak memanggilnya
  assert.throws(() => cekPath('/api/pas/v1/smart_booster/get/', 'POST', {}), e => e.exit === 6);
});
