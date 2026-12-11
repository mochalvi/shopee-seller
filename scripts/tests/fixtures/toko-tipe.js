// Tiga toko sintetis per tipe (data karangan, shop_id 1000011-1000013): (a) Mall fashion, (b) toko baru 0 pesanan,
// (c) Non-Star 2 gudang dengan hpp. Dipakai tests/toko-tipe.test.js; bisa juga ditulis ke SHOPEE_DATA_DIR sementara untuk uji CLI.
const FX = require('./snapshot-sintetis.json');
const NOW = Date.parse('2026-12-11T10:00:00+07:00'), now = NOW / 1000, TGL = '2026-12-11';
const prod = (id, nama, kat, harga, o = {}) => ({ id, nama, kategori: kat, create_time: now - 400 * 86400, harga_min: harga, harga_max: harga, ada_diskon: false, stok: 50, terjual_total: 100,
  bulky: false, grosir: true, paket: true, kombo: false, ssp: false, komisi_ams: false, min_beli: 1, kondisi: 1, foto: 9, video: 1, atribut: 5,
  models: [{ id: id * 10, nama: '', harga, harga_promo: 0, stok: 50, terjual_total: 100, bulky: false }], p30: { penjualan: harga * 10, unit: 10, pesanan: 10, pengunjung: 300, konversi: 0.03 }, ...o });
const dasar = () => ({ ...JSON.parse(JSON.stringify(FX)), tanggal: TGL, diambil: '2026-12-11T03:00:00.000Z', schema_version: 2, pesanan: { perlu_dikirim: 0 }, kampanye: [],
  promo: { berakhir: [], voucher_aktif: [], paket_aktif: ['Paket A'], kombo_aktif: 0, voucher_ikuti_toko: 1, flash_sale_toko: 0, diskon_aktif: 1 } });

function mall() {
  const S = dasar();
  S.toko = { shop_id: 1000011, nama: 'Toko Mall Busana Contoh', official_shop: true, region: 'ID' };
  S.produk = Array.from({ length: 12 }, (_, i) => prod(100 + i, `Gamis Katun Rayon Polos Wanita Model Contoh ${i + 1} Busana Muslim`, 'Fashion Muslim > Busana Muslim Wanita > Gamis', 189000));
  S.tren = { d30: { penjualan: 56700000, pesanan: 300, unit: 320, pembeli: 280, pengunjung: 20000 }, d7: { penjualan: 13000000, pesanan: 70, pembeli: 65, pengunjung: 4800 }, d7_sebelumnya: { penjualan: 13500000, pesanan: 72, pembeli: 66, pengunjung: 4900 }, hari_tanpa_pesanan_7: 0 };
  S.kesehatan = { ...S.kesehatan, status_star_ps: 2, chat_dibalas: { nilai: 55, target: 70, lulus: false }, rating: 4.7, rating_target: 4.5 };
  return { S, lama: { tipe_toko: 'Mall', mall_sejak: '2026-11-01', program: { gox: true, mall: true } } };
}
function baru() {
  const S = dasar();
  S.toko = { shop_id: 1000012, nama: 'Toko Baru Contoh', official_shop: false, region: 'ID', is_new_shop: true };
  S.produk = [1, 2, 3].map(i => prod(200 + i, `Tumbler Stainless 500ml Contoh Varian ${i} Anti Bocor`, 'Perlengkapan Rumah > Peralatan Dapur > Botol Minum', 59000,
    { create_time: now - 10 * 86400, terjual_total: 0, p30: { penjualan: 0, unit: 0, pesanan: 0, pengunjung: 40, konversi: 0 } }));
  S.tren = { d30: { penjualan: 0, pesanan: 0, unit: 0, pembeli: 0, pengunjung: 120 }, d7: { penjualan: 0, pesanan: 0, pembeli: 0, pengunjung: 50 }, d7_sebelumnya: { penjualan: 0, pesanan: 0, pembeli: 0, pengunjung: 70 }, hari_tanpa_pesanan_7: 7 };
  // Toko tanpa ulasan: API memberi rating 0 (bukan rating buruk).
  S.kesehatan = { poin_penalti: 0, metrik_gagal: 0, performa: null, chat_dibalas: null, rating: 0, rating_target: 4.5, masa_kemas: null, metrik_gagal_detail: [], status_star_ps: 0, ulasan_30: 0, tingkat_ulasan: null, ulasan_buruk_belum_dibalas: 0 };
  S.promo = { berakhir: [], voucher_aktif: [], paket_aktif: [], kombo_aktif: 0, voucher_ikuti_toko: 0, flash_sale_toko: 0, diskon_aktif: 0 };
  S.program = [];
  return { S, lama: {} };
}
function duaGudang() {
  const S = dasar();
  S.toko = { shop_id: 1000013, nama: 'Toko Dua Gudang Contoh', official_shop: false, region: 'ID', is_new_shop: false };
  S.produk = [prod(301, 'Kaos Polos Katun Combed 30s Pria Wanita Contoh Hitam', 'Pakaian Pria > Atasan > Kaos', 41999), prod(302, 'Celana Chino Panjang Pria Slim Fit Contoh Krem', 'Pakaian Pria > Celana Panjang > Chino', 99000)];
  S.tren = { d30: { penjualan: 1400000, pesanan: 25, unit: 30, pembeli: 22, pengunjung: 3000 }, d7: { penjualan: 350000, pesanan: 6, pembeli: 6, pengunjung: 700 }, d7_sebelumnya: { penjualan: 330000, pesanan: 6, pembeli: 6, pengunjung: 690 }, hari_tanpa_pesanan_7: 1 };
  S.kesehatan = { ...S.kesehatan, status_star_ps: 0 };
  const ord = (id, wh, jam) => ({ tahap: 'proses', order_id: id, ship_by_date: now + jam * 3600, auto_cancel_arrange_ship_date: now + (jam + 24) * 3600, fulfillment_channel_id: 8003, warehouse_id: wh });
  return { S, lama: { tipe_toko: 'Non-Star', program: { gox: true } },
    gudang: { data: { whitelist: true, mwh: { is_using_mwh: true }, toko: { is_new_shop: false }, produk: [], _error: {} } },
    tenggat: { data: { pesanan: [ord(9001, 'WH-A', 1), ord(9002, 'WH-B', 30), ord(9003, 'WH-B', 40)], instant: { count: 0, to_print_count: 0 } } } };
}
module.exports = { NOW, TGL, mall, baru, duaGudang };
