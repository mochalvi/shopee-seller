// Fungsi murni untuk analisa-toko.js: migrasi & redaksi snapshot, draf profil, penilaian + laporan markdown.
// Tidak menyentuh browser dan tidak menulis file, jadi bisa diuji offline (scripts/tests/analisa.test.js). Satu pengecualian baca-saja:
// data pendamping (area chat/retur/kampanye di shopee-data/<shop>/) dibaca bila pemanggil tidak memberi opsi.chat/retur/kampanye
// (analisa-toko.js), agar "dua angka" chat, aturan sampel kecil, alasan retur dan kolom Eligible tetap jalan. opsi.muatArea=false mematikan.
const fs = require('fs');
const path = require('path');
const f = require('./fees');

const SCHEMA_VERSION = 2;
// Ambang kriteria Star (references/kesehatan-akun.md §1.1). Toko Mall dinilai dengan MALL (§1.3), bukan ambang ini.
const STAR = { pesanan: 20, penjualan: 20e6, pembeli: 10 };
// Pemantauan Mall 60 hari pertama (edu 27339): chat ≥60%, poin <2, penilaian ≥4,4, produk aktif ≥10, PO <5%.
const MALL = { chat: 60, poin: 2, rating: 4.4, produk: 10 };
const TIPE = ['Mall', 'Star+', 'Star', 'Non-Star'];
const KATA_TERLARANG = /\b(promo|ori|original|100% asli|dijamin asli|termurah|murah banget|gratis ongkir|diskon|best seller|hot item)\b/gi;
// Semua kata terlarang di judul (unik, urutan kemunculan). "Original" sebagai varian rasa ("Rasa Original") bukan klaim keaslian.
function kataTerlarang(nama) {
  const out = [];
  for (const m of String(nama || '').matchAll(KATA_TERLARANG)) {
    if (/^original$/i.test(m[1]) && /\brasa\s+$/i.test(nama.slice(0, m.index))) continue;
    if (!out.some(x => x.toLowerCase() === m[1].toLowerCase())) out.push(m[1]);
  }
  return out;
}
// Kategori yang wajib izin edar BPOM/PIRT: kecantikan, obat/suplemen, pangan olahan (references/kategori.md §2, §7, §9) [cek per produk].
// Dikecualikan: alat kesehatan (izin AKL/AKD Kemenkes, bukan BPOM), bahan segar/beras/sayur/buah/daging/telur, makanan hewan.
const KATEGORI_IZIN_EDAR = /kecantikan|perawatan wajah|perawatan tubuh|kosmetik|make ?up|obat|suplemen|vitamin|jamu|makanan|minuman|snack|camilan|bumbu|frozen/i;
const BUKAN_IZIN_EDAR = /alat kesehatan|alat medis|perlengkapan medis|makanan hewan|hewan peliharaan|\bpet\b|bahan (makanan )?segar|(sayur(an)?|buah(-buahan)?|daging|ikan|seafood) segar|\bberas\b|\btelur\b/i;
const perluIzinEdar = kat => KATEGORI_IZIN_EDAR.test(kat || '') && !BUKAN_IZIN_EDAR.test(kat || '');
// Ambang per tipe toko: satu sumber = tabel di kesehatan.js bila ada (AMBANG_TIPE), selain itu nilai references/kesehatan-akun.md §1.1
// (A Kesehatan Toko chat 70% / rating 4,5; B pertahanan Star chat 55% / rating 4,3; C Star+ chat 60% / rating 4,4).
const AMBANG_TIPE_DEFAULT = {
  'Non-Star': { chat: 70, rating: 4.5, label: 'Kesehatan Toko' },
  Star: { chat: 55, rating: 4.3, label: 'pertahanan Star' },
  'Star+': { chat: 60, rating: 4.4, label: 'syarat Star+' },
  Mall: { chat: MALL.chat, rating: MALL.rating, label: 'pemantauan Mall' },
};
function ambangTipe(tipe) {
  let K = null;
  try { K = require('./kesehatan').AMBANG_TIPE; } catch { /* kesehatan.js tidak ada: pakai default */ }
  return { ...(AMBANG_TIPE_DEFAULT[tipe] || AMBANG_TIPE_DEFAULT['Non-Star']), ...(K && K[tipe] ? K[tipe] : {}) };
}
// Backlog & chat baru berturut yang diperlukan (edu 11741): data area chat (kesehatan.js chat) atau angka analisa.
function proyeksiChat(C, targetPct = 70) {
  const P = C?.performa || {}, total = nilaiAda(Number(P.total_enquiry ?? C?.total)), rate = nilaiAda(Number(P.total_responded_rate ?? (C?.nilai != null ? C.nilai / 100 : NaN)));
  const backlog = nilaiAda(Number(C?.belum_dibalas?.total ?? C?.backlog));
  const perlu = total != null && rate != null ? require('./kesehatan').pulihChat(Math.round(rate * total), total, targetPct) : null;
  return { total, backlog, perlu, target: targetPct };
}
// Data pendamping terbaru (≤ tanggal snapshot, umur ≤7 hari) dari <SHOPEE_DATA_DIR|cwd/shopee-data>/<shop>/<area>/YYYY-MM-DD.json. Baca-saja; gagal = null.
function areaPendamping(S, area) {
  try {
    const shop = S?.toko?.shop_id; if (!shop) return null;
    const dir = path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(shop), area);
    const t = S.tanggal || '9999-12-31', t7 = Date.parse(t + 'T00:00:00Z') - 7 * 864e5;
    const fl = fs.readdirSync(dir).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x.slice(0, 10) <= t && !(Date.parse(x.slice(0, 10) + 'T00:00:00Z') < t7)).sort();
    if (!fl.length) return null;
    const j = JSON.parse(fs.readFileSync(path.join(dir, fl.at(-1)), 'utf8'));
    return j?.data ?? j;
  } catch { return null; }
}
const SIMBOL = /[{}~$^<>!*#;]|\p{Extended_Pictographic}/u;
const PENGUNJUNG_TINGGI = 100; // pengunjung 30 hari per produk

const pct = x => (x * 100).toFixed(2).replace('.', ',') + '%';
const rp = v => (v == null ? '–' : f.rp(v));
const ok = x => x && !x._error;
// Angka metrik yang sah: null/undefined, sentinel mydata -1000000 ("tidak ada data") dan negatif = tidak diketahui (bukan 0).
const nilaiAda = x => (typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null);

// Tahap toko (references/toko-baru.md §1) dari snapshot: is_new_shop (get_shop_metric), pesanan 30 hari, umur = produk live tertua.
// shortcut: umur = create_time produk tertua (detik); toko lama yang membuat ulang semua listing terbaca muda -> is_new_shop didahulukan.
function tahap(S, sekarang = Date.now()) {
  const t = (S.produk || []).map(p => Number(p.create_time)).filter(x => x > 0);
  const umur_hari = t.length ? Math.floor((sekarang / 1000 - Math.min(...t)) / 86400) : null;
  const pesanan_30 = ok(S.tren) ? S.tren.d30?.pesanan ?? null : null;
  return { ...require('./operasional').tahapToko({ is_new_shop: S.toko?.is_new_shop ?? null, pesanan_30, umur_hari }), umur_hari };
}

// Snapshot tanpa schema_version = versi 1 (sebelum 2026-12). v2 menambah `diambil` (ISO) dan `promo.berakhir`.
function migrasi(S) {
  const v = S.schema_version || 1;
  if (v > SCHEMA_VERSION) throw new Error(`Snapshot schema_version ${v} lebih baru dari skrip (${SCHEMA_VERSION}). Perbarui skill.`);
  // shortcut: v1 hanya punya tanggal, jam diambil dianggap 00:00 WIB; label basi bisa telat <24 jam.
  if (v < 2) S = { ...S, diambil: S.diambil || (S.tanggal ? `${S.tanggal}T00:00:00+07:00` : null) };
  // Snapshot tanpa `tanggal` (hasil salin/ubah manual): turunkan dari `diambil` (WIB); bila keduanya tidak ada, null = umur tidak diketahui.
  const d = Date.parse(S.diambil);
  if (!S.tanggal) S = { ...S, tanggal: Number.isFinite(d) ? new Date(d + 7 * 36e5).toISOString().slice(0, 10) : null };
  return { ...S, schema_version: SCHEMA_VERSION };
}

// Buang data pribadi pembeli dari bagian pesanan sebelum disimpan.
const PII = /buyer|recipient|pembeli|penerima|alamat|address|phone|telepon|hp$|username|user_name|email|^nama$|^name$/i;
function redaksi(S) {
  const bersih = o => Array.isArray(o) ? o.map(bersih)
    : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => !PII.test(k)).map(([k, v]) => [k, bersih(v)])) : o;
  return S.pesanan ? { ...S, pesanan: bersih(S.pesanan) } : S;
}

// Tipe toko dari data yang sudah dibaca analisa-toko: shop_info.official_shop (true = Mall [cek: belum dibuktikan pada toko
// Mall nyata, toko uji Star non-Mall = false]) dan shop_performance/index.shop_performance_ps_status (2 = Star aktif, terbukti di toko uji).
// API hanya boleh MENAIKKAN ke Mall: isian user Mall (tipe_toko "Mall" / program.mall true) tidak diturunkan oleh official_shop false/kosong.
// Star+ tidak terbaca di endpoint ini [cek]: isian user "Star+" dipertahankan selama API masih Star (atau kode ps belum dikenal).
// Kode ps 0/1 = Non-Star [cek: belum diverifikasi pada toko non-Star nyata]; kode lain / data hilang -> tipe di profil lama, atau null.
function tipeToko(S, lama = {}) {
  const lamaTipe = lama.program?.mall === true ? 'Mall' : TIPE.includes(lama.tipe_toko) ? lama.tipe_toko : null;
  if (S.toko?.official_shop === true || lamaTipe === 'Mall') return 'Mall';
  const ps = ok(S.kesehatan) ? S.kesehatan.status_star_ps : undefined;
  if (ps == null) return lamaTipe;
  if (Number(ps) === 2) return lamaTipe === 'Star+' ? 'Star+' : 'Star';
  if (Number(ps) === 0 || Number(ps) === 1) return 'Non-Star';
  return lamaTipe;
}

// Catatan [cek] bila tipe Mall hanya dari isian user (API tidak mengonfirmasi official_shop=true).
const catatanMall = (S, prof) => prof.tipe_toko === 'Mall' && S.toko?.official_shop !== true
  ? `[cek] API official_shop=${S.toko?.official_shop ?? 'kosong'}, tipe Mall dari isian user.` : '';

// Draf profil dari snapshot; isian user di profil lama (target, qty, admin, gox_grup, hpp, sku, catatan, program) tidak ditimpa.
// program.mall & tipe_toko ikut deteksi API (Mall memakai tabel admin Mall + biaya pembayaran di fees.js).
// hpp = modal per pcs (Rp) untuk BEP iklan; baris tanpa model_id di profil lama (`{item_id, hpp}`) = hpp produk, diwariskan ke semua variasinya.
function buatProfil(S, lama = {}) {
  const progAktif = Object.fromEntries((ok(S.program) ? S.program : []).filter(p => p.aktif).map(p => [p.nama, true]));
  const tipe = tipeToko(S, lama);
  const prof = {
    shop_id: S.toko.shop_id, nama: S.toko.nama, port: S.port, tipe_toko: tipe,
    program: { gox: false, promo_xtra: false, promo_xtra_plus: false, pph22: false, umk: false, iklan_gox: false, mall: false, ...lama.program, ...progAktif },
    catatan: lama.catatan || 'Isi `target` (uang bersih per pcs yang diinginkan), `qty` (min. beli per pesanan) dan `hpp` (modal per pcs, untuk BEP iklan) per baris. pph22/umk/iklan_gox diisi user.',
    produk: [],
  };
  prof.program.mall = tipe === 'Mall'; // selaras dengan tipe_toko (isian Mall sudah dipertahankan oleh tipeToko)
  if (lama.mall_sejak) prof.mall_sejak = lama.mall_sejak; // isian user: tanggal mulai status Mall (rubrik pemantauan 60 hari)
  const lamaKey = new Map((Array.isArray(lama.produk) ? lama.produk : []).map(p => [`${p.item_id}:${p.model_id ?? ''}`, p]));
  for (const p of S.produk || []) {
    const rows = p.models.length > 1 ? p.models.map(m => ({ model_id: m.id, nama: `${p.nama} [${m.nama}]`, harga: m.harga, ukuran: m.bulky || p.bulky ? 'khusus' : 'biasa' }))
      : [{ model_id: p.models[0]?.id ?? null, nama: p.nama, harga: p.harga_min, ukuran: p.bulky ? 'khusus' : 'biasa' }];
    for (const r of rows) {
      // Baris tanpa model_id (`{item_id, target, hpp, ...}`) = isian per produk, diwariskan ke variasi yang belum diisi sendiri.
      const old = lamaKey.get(`${p.id}:${r.model_id ?? ''}`) || {}, ind = lamaKey.get(`${p.id}:`) || {};
      const hpp = old.hpp ?? ind.hpp ?? null;
      prof.produk.push({ item_id: p.id, ...r, kategori: p.kategori, admin: old.admin ?? ind.admin ?? null, gox_grup: old.gox_grup ?? ind.gox_grup ?? null, qty: old.qty ?? ind.qty ?? p.min_beli ?? 1, target: old.target ?? ind.target ?? null, hpp, ...(old.bep != null ? { bep: old.bep } : {}), ...(old.sku ?? ind.sku ? { sku: old.sku ?? ind.sku } : {}) });
    }
  }
  return prof;
}

// Skor kualitas listing 0–100 + daftar masalah (references/seo-listing.md).
function kualitasListing(p) {
  const m = [];
  const kurang = (n, teks) => m.push({ n, teks });
  const nama = p.nama || '';
  if (p.foto != null && p.foto < 5) kurang(20, `foto ${p.foto} (<5, target 9)`);
  if (!p.video) kurang(10, 'tanpa video');
  if (nama.length < 25) kurang(10, `nama pendek (${nama.length} karakter)`);
  else if (nama.length > 120) kurang(10, `nama panjang (${nama.length} karakter, terpotong di kartu)`);
  const hitungKata = {};
  for (const w of nama.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []) hitungKata[w] = (hitungKata[w] || 0) + 1;
  const ulang = Object.entries(hitungKata).filter(([, n]) => n > 3).map(([w]) => w);
  if (ulang.length) kurang(15, `kata diulang >3×: ${ulang.join(', ')}`);
  const terlarang = kataTerlarang(nama);
  if (terlarang.length) kurang(20, `kata terlarang/berisiko ${terlarang.map(x => `"${x}"`).join(', ')}`);
  if (SIMBOL.test(nama)) kurang(20, 'emoji/simbol di judul');
  if (p.atribut != null && p.atribut < 3) kurang(10, `atribut ${p.atribut} (<3)`);
  if (!p.grosir && !p.paket) kurang(5, 'tanpa grosir/paket');
  return { skor: Math.max(0, 100 - m.reduce((s, x) => s + x.n, 0)), masalah: m.map(x => x.teks), judul_berisiko: terlarang.length > 0 || SIMBOL.test(nama) || ulang.length > 0 };
}

// Teks temuan metrik 42/43 + alasan retur teratas (dipakai juga next-actions).
const NAMA_RETUR = { 42: 'Tingkat Pembatalan', 43: 'Tingkat Pengembalian' };
const alasanSah = a => a != null && !/^\s*[-–]?\s*$/.test(String(a));
function alasanReturTeratas(R) {
  if (!R) return null;
  if (Array.isArray(R.per_alasan)) return R.per_alasan.find(x => Array.isArray(x) && alasanSah(x[0])) || null;
  const n = {};
  for (const k of Array.isArray(R.kasus) ? R.kasus : []) if (alasanSah(k.alasan)) n[k.alasan] = (n[k.alasan] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0] || null;
}
// 42 (pembatalan): sumber umumnya stok kosong / telat atur kirim, bukan alasan retur. 43 (pengembalian): alasan retur teratas.
function metrikRetur(m, retur) {
  const kepala = `${NAMA_RETUR[Number(m.id)] || `metrik ${m.id}`} ${String(m.nilai).replace('.', ',')}% melewati batas ${m.target}% (anak NFR, metrik ${m.id})`;
  if (Number(m.id) === 42) return `${kepala}: pembatalan umumnya dari stok kosong atau telat atur kirim — cek SKU stok 0 (isi/arsipkan) dan operasional.js tenggat-kirim; alasan batal per pesanan di menu Pembatalan [cek].`;
  const top = alasanReturTeratas(retur);
  return `${kepala}: ${top ? `alasan retur teratas "${top[0]}" ${top[1]}× — perbaiki sumbernya (foto/deskripsi/size chart/QC)` : 'jalankan operasional.js retur untuk alasan teratas'}.`;
}

const hariJual = p => (p.p30?.unit > 0 ? p.stok / (p.p30.unit / 30) : null);

// Perbedaan dua snapshot: harga, stok, terjual, produk baru/hilang, program, pesanan 30 hari, rating & ulasan baik,
// promo/voucher yang berakhir tanpa pengganti. product_id tanpa nama dipetakan ke nama dari snapshot mana pun.
function beda(lama, baru, sekarang = Date.parse(baru?.diambil) || Date.now()) {
  const out = [];
  const arr = x => (Array.isArray(x) ? x : []); // snapshot lama bisa berbentuk lain: jangan crash
  const namaId = new Map([...arr(lama.produk), ...arr(baru.produk)].filter(p => p?.nama).map(p => [String(p.id), p.nama]));
  const nm = p => p?.nama || namaId.get(String(p?.id ?? p?.product_id ?? p?.item_id)) || `produk #${p?.id ?? p?.product_id ?? p?.item_id ?? '?'}`;
  const lp = new Map(arr(lama.produk).map(p => [String(p.id), p]));
  for (const p of arr(baru.produk)) {
    const o = lp.get(String(p.id));
    if (!o) { out.push(`Produk baru: "${nm(p)}"`); continue; }
    lp.delete(String(p.id));
    const d = [];
    if (o.harga_min !== p.harga_min) d.push(`harga ${rp(o.harga_min)} → ${rp(p.harga_min)}`);
    if (o.stok !== p.stok) d.push(`stok ${o.stok} → ${p.stok}`);
    if (o.terjual_total !== p.terjual_total) d.push(`terjual +${p.terjual_total - o.terjual_total}`);
    if (d.length) out.push(`"${nm(p)}": ${d.join(', ')}`);
  }
  for (const o of lp.values()) out.push(`Produk hilang/arsip: "${nm(o)}"`);
  const aktif = S => new Set(arr(S.program).filter(p => p.aktif).map(p => p.nama));
  const pa = aktif(lama), pb = aktif(baru);
  for (const n of pb) if (!pa.has(n)) out.push(`Program aktif baru: ${n}`);
  for (const n of pa) if (!pb.has(n)) out.push(`Program tidak aktif lagi: ${n}`);
  if (ok(lama.tren) && ok(baru.tren) && lama.tren.d30?.pesanan !== baru.tren.d30?.pesanan) out.push(`Pesanan 30 hari ${lama.tren.d30?.pesanan} → ${baru.tren.d30?.pesanan}`);
  const KL = ok(lama.kesehatan) ? lama.kesehatan : {}, KB = ok(baru.kesehatan) ? baru.kesehatan : {};
  const rtL = KL.rating > 0 ? KL.rating : null, rtB = KB.rating > 0 ? KB.rating : null;
  if (rtL != null && rtB != null && Math.abs(rtL - rtB) >= 0.005) out.push(`Rating toko ${rtL.toFixed(2)} → ${rtB.toFixed(2)}${rtB < rtL ? ' (turun)' : ''}`);
  const gr = K => nilaiAda(K.good_rating_rate ?? K.ulasan_baik);
  if (gr(KL) != null && gr(KB) != null && gr(KL) !== gr(KB)) { const f = x => (x <= 1 ? pct(x) : `${x}%`); out.push(`Ulasan baik ${f(gr(KL))} → ${f(gr(KB))}`); }
  // Promo yang aktif di snapshot lama, end_time <= sekarang, tanpa promo sejenis yang masih aktif di snapshot baru.
  const now = sekarang / 1000, PB = ok(baru.promo) ? arr(baru.promo.berakhir) : [];
  const tgl = d => new Date((d + 7 * 3600) * 1000).toISOString().slice(0, 10);
  // Flash Sale Toko dikecualikan: slotnya berakhir tiap beberapa jam (bukan promo yang perlu pengganti).
  for (const x of (ok(lama.promo) ? arr(lama.promo.berakhir) : []).filter(y => !/^flash_sale/.test(y.jenis || ''))) {
    if (!(x.selesai <= now) || (x.mulai != null && x.mulai > Date.parse(lama.diambil) / 1000)) continue;
    if (PB.some(y => y.jenis === x.jenis && y.selesai > now && (y.mulai ?? 0) <= now)) continue;
    out.push(`${x.jenis} "${x.nama || '-'}" berakhir sejak ${tgl(x.selesai)} tanpa pengganti`);
  }
  return out;
}

// nilai(snapshot, profil, { sebelumnya, sekarang(ms), profPath }) -> { temuan, laporan_md, cekHarga, listing }
function nilai(S0, profil, opsi = {}) {
  const S = migrasi(S0);
  const sekarang = opsi.sekarang ?? Date.now();
  const nowSec = sekarang / 1000;
  const aktif = (s, e) => s <= nowSec && nowSec <= e;
  const prof = profil || buatProfil(S);
  // Data pendamping: dari opsi (next-actions) atau dibaca dari shopee-data (analisa-toko.js tidak mengirimnya).
  const muat = opsi.muatArea !== false;
  const chatData = 'chat' in opsi ? opsi.chat : muat ? areaPendamping(S, 'chat') : null;
  const kampData = 'kampanye' in opsi ? opsi.kampanye : muat ? areaPendamping(S, 'kampanye') : null;
  let returData = 'retur' in opsi ? opsi.retur : null;
  if (!('retur' in opsi) && muat) { const R = areaPendamping(S, 'retur'); try { returData = R?.kasus ? require('./operasional').ringkasRetur(R.kasus, { sekarang }) : null; } catch { returData = null; } }
  const T = [];
  const add = (lvl, teks, x = {}) => T.push({ lvl, teks, ...x });
  const th = tahap(S, sekarang);
  // Toko muda tahap nol/awal: alarm volume & hari tanpa pesanan wajar -> INFO (bukan KUNING). Toko lama sepi tetap KUNING.
  const lvVol = th.tekan_alarm ? 'INFO' : 'KUNING';

  const mall = !!(S.toko?.official_shop || prof.program?.mall || prof.tipe_toko === 'Mall');
  // Rubrik Mall (edu 27339) = pemantauan 60 hari PERTAMA setelah masuk Mall: MERAH bila mall_sejak (isian user) <= 60 hari;
  // selain itu KUNING [cek] (belum ada sumber bahwa ambang tetap berlaku setelah 60 hari).
  const mallBaru = !!prof.mall_sejak && (sekarang - Date.parse(prof.mall_sejak)) / 864e5 <= 60;
  const lvM = mallBaru ? 'MERAH' : 'KUNING';
  const tagM = `pemantauan Mall 60 hari pertama, edu 27339${mallBaru ? '' : '; umur status Mall tidak diketahui/lewat 60 hari, isi mall_sejak di profil [cek]'}`;
  const K = S.kesehatan;
  if (ok(K)) {
    const rt = K.rating > 0 ? K.rating : null; // 0/null = belum ada penilaian (toko baru), bukan rating buruk
    if (K.poin_penalti >= 3) add('MERAH', `Poin penalti ${K.poin_penalti} (tier sanksi mulai 3).`);
    else if (mall && K.poin_penalti >= MALL.poin) add(lvM, `Poin penalti ${K.poin_penalti}: Mall wajib <${MALL.poin} (${tagM}).`);
    else if (K.poin_penalti >= 2) add('KUNING', `Poin penalti ${K.poin_penalti}: satu pelanggaran lagi = sanksi; Star+ butuh <2.`);
    const cd = K.chat_dibalas;
    // Star/Star+: MERAH hanya di bawah batas pertahanan (satu sumber: ambangTipe). Non-Star, tahap nol/awal, atau chat < 20:
    // KUNING "Kesehatan Toko (target 70%)" — bukan syarat Star (toko belum Star / sampel kecil).
    const tipe = prof.tipe_toko || tipeToko(S) || null, starLike = tipe === 'Star' || tipe === 'Star+', amb = ambangTipe(tipe);
    const pc = proyeksiChat(chatData || cd, cd?.target || 70), kecil = pc.total != null && pc.total < 20;
    const lunak = !starLike || th.tekan_alarm || kecil;
    const proyeksi = `${pc.backlog != null ? `backlog ${pc.backlog} chat belum dibalas (balas semua); ` : ''}${pc.perlu != null ? `lalu ${pc.perlu} chat baru berturut dibalas untuk ${pc.target}%` : 'balas semua chat <12 jam; jumlah chat tidak diketahui (jalankan kesehatan.js chat untuk backlog & chat berturut yang diperlukan; <20 chat = sampel kecil, KUNING)'}`;
    // Di bawah batas Mall: teks memuat "pemantauan Mall" agar tidak dibuang dedup next-actions.
    if (mall && cd && cd.nilai < MALL.chat) add(lvM, `Chat dibalas ${cd.nilai}% < ${MALL.chat}% (${tagM})${!cd.lulus ? `; juga < target Kesehatan Toko ${cd.target}%` : ''}. Proyeksi: ${proyeksi}.`, { topik: 'chat' });
    else if (cd && !cd.lulus) {
      const lv = mall || lunak ? 'KUNING' : cd.nilai < amb.chat ? 'MERAH' : 'KUNING';
      const ket = mall ? `Kesehatan Toko; batas Mall ${MALL.chat}%` : `Kesehatan Toko; ${amb.label} ${amb.chat}%${cd.nilai < amb.chat ? ' TERLEWATI' : ''}`;
      add(lv, lunak && !mall ? `Chat dibalas ${cd.nilai}% < Kesehatan Toko (target ${cd.target}%)${kecil ? `; baru ${pc.total} chat` : ''}. Proyeksi: ${proyeksi}.`
        : `Chat dibalas ${cd.nilai}% < target ${cd.target}% (${ket}). Proyeksi: ${proyeksi}.`, { topik: 'chat' });
    }
    if (mall && rt != null && rt < MALL.rating) add(lvM, `Rating ${rt.toFixed(2)} < ${MALL.rating} (${tagM})${K.rating_target && rt < K.rating_target ? `; juga < target ${K.rating_target}` : ''}.`);
    else if (rt != null && K.rating_target && rt < K.rating_target) {
      const lv = mall || !starLike || th.tekan_alarm ? 'KUNING' : rt < amb.rating ? 'MERAH' : 'KUNING';
      add(lv, `Rating ${rt.toFixed(2)} < ${K.rating_target} (${mall ? `Kesehatan Toko; batas Mall ${MALL.rating}` : starLike ? `Kesehatan Toko; ${amb.label} ${amb.rating}` : 'Kesehatan Toko'}).`);
    }
    if (K.masa_kemas && !K.masa_kemas.lulus) add('MERAH', `Masa pengemasan ${K.masa_kemas.nilai} > target ${K.masa_kemas.target} hari.`);
    if (K.ulasan_buruk_belum_dibalas) add('KUNING', `${K.ulasan_buruk_belum_dibalas} ulasan buruk belum dibalas.`);
    // Metrik 42/43 (Tingkat Pembatalan / Pengembalian, anak NFR, batas <5%): rujuk alasan retur teratas (opsi.retur = data operasional.js retur).
    for (const m of (Array.isArray(K.metrik_gagal_detail) ? K.metrik_gagal_detail : []).filter(x => [42, 43].includes(Number(x.id))))
      add('KUNING', metrikRetur(m, returData), { topik: `metrik-${m.id}` });
  }
  if (S.pesanan?.perlu_dikirim) add('MERAH', `${S.pesanan.perlu_dikirim} pesanan perlu dikirim: cek batas kirim hari ini.`);

  // ---------- Tren, proyeksi Star, AOV ----------
  const tr = S.tren;
  let star = null, aov = null;
  if (ok(tr)) {
    if (tr.d7_sebelumnya.pengunjung && tr.d7.pengunjung / tr.d7_sebelumnya.pengunjung < 0.7) add('KUNING', `Pengunjung 7 hari turun ${Math.round((1 - tr.d7.pengunjung / tr.d7_sebelumnya.pengunjung) * 100)}% vs 7 hari sebelumnya.`);
    if (tr.hari_tanpa_pesanan_7 >= 3) add(lvVol, `${tr.hari_tanpa_pesanan_7} dari 7 hari terakhir tanpa pesanan.`);
    if (!mall) {
      const laju = x => Math.round((x || 0) * 30 / 7);
      const lulus = (pes, jual, beli) => (pes >= STAR.pesanan || jual >= STAR.penjualan) && beli >= STAR.pembeli;
      star = { kini: { pesanan: tr.d30.pesanan, penjualan: tr.d30.penjualan, pembeli: tr.d30.pembeli }, laju: { pesanan: laju(tr.d7.pesanan), penjualan: laju(tr.d7.penjualan), pembeli: laju(tr.d7.pembeli) } };
      star.lulus_kini = lulus(star.kini.pesanan, star.kini.penjualan, star.kini.pembeli);
      star.lulus_laju = lulus(star.laju.pesanan, star.laju.penjualan, star.laju.pembeli);
      if (!star.lulus_kini) add(lvVol, `Volume 30 hari belum memenuhi Star: ${tr.d30.pesanan} pesanan / ${rp(tr.d30.penjualan)}, ${tr.d30.pembeli} pembeli (butuh ≥${STAR.pesanan} pesanan atau ≥${rp(STAR.penjualan)}, dan ≥${STAR.pembeli} pembeli).`);
      else if (!star.lulus_laju) add('KUNING', `Volume 30 hari lulus Star, tapi laju 7 hari terakhir (≈${star.laju.pesanan} pesanan, ${star.laju.pembeli} pembeli per 30 hari) menuju gagal.`);
    }
    if (tr.d30.pesanan) aov = tr.d30.penjualan / tr.d30.pesanan;
  }

  // Rubrik Mall: produk aktif ≥10 (produk PO <5% dan Instant wajib tidak terbaca di snapshot ini [cek]).
  if (mall && Array.isArray(S.produk) && S.produk.length < MALL.produk) add(lvM, `Produk aktif ${S.produk.length} < ${MALL.produk} (syarat Mall, ${tagM}).`);

  // ---------- Produk ----------
  const listing = new Map();
  for (const p of S.produk || []) {
    const id = { item_id: p.id };
    const perHari = nilaiAda(p.p30?.penjualan) ? p.p30.penjualan / 30 : null;
    if (p.stok === 0) add('MERAH', `Stok 0 tapi live: "${p.nama}" — tidak bisa dipesan, kehilangan penjualan${perHari ? ` ±${rp(perHari)}/hari (rata-rata 30 hari)` : ''}. Isi stok atau arsipkan.`, { ...id, jenis: 'stok0', penjualan_30: nilaiAda(p.p30?.penjualan) });
    for (const m of p.models.length > 1 ? p.models : []) if (m.stok === 0 && p.stok > 0) add('KUNING', `Variasi stok 0: "${p.nama}" [${m.nama}] — tidak bisa dipesan.`, { ...id, jenis: 'stok0-variasi', variasi: m.nama });
    // shortcut: unit terjual 30 hari hanya ada per produk, jadi hari jual dihitung per produk (bukan per variasi).
    const hj = hariJual(p);
    if (p.stok > 0 && hj != null && hj < 14) add(hj < 7 ? 'MERAH' : 'KUNING', `Stok "${p.nama}" habis ±${Math.floor(hj)} hari lagi (stok ${p.stok}, terjual ${p.p30.unit}/30 hari). Restok.`, { ...id, jenis: 'habis' });
    const uv = nilaiAda(p.p30?.pengunjung) || 0, pes = nilaiAda(p.p30?.pesanan), konv = nilaiAda(p.p30?.konversi);
    if (uv >= PENGUNJUNG_TINGGI && (pes === 0 || (konv != null && konv < 0.005)))
      add('KUNING', `Pengunjung tinggi tapi tidak membeli: "${p.nama}" (${uv} pengunjung, ${pes ?? '–'} pesanan, konversi ${konv != null ? pct(konv) : '–'}). Cek harga per unit vs pesaing, foto pertama, ulasan, isi paket di judul.`, id);
    const q = kualitasListing(p);
    listing.set(p.id, q);
    if (p.foto != null && p.foto < 3) add('KUNING', `Foto "${p.nama}" hanya ${p.foto} (<3): tambah foto, target 9.`, id);
    if (q.judul_berisiko || q.skor < 60) add('KUNING', `Listing "${p.nama}" skor ${q.skor}/100: ${q.masalah.join('; ')}.`, id);
    if (p.kondisi === 2) add('KUNING', `Produk bekas: "${p.nama}" — wajib keterangan kondisi jelas (aturan Star).`, id);
  }
  // Izin edar: satu butir per toko (deskripsi/atribut BPOM tidak terbaca di snapshot) [cek].
  const izin = (S.produk || []).filter(p => perluIzinEdar(p.kategori));
  if (izin.length) add('KUNING', `${izin.length} produk di kategori wajib izin edar (kecantikan/obat/pangan olahan, mis. "${izin[0].nama}"): pastikan nomor BPOM/PIRT tercantum & sesuai; tanpa izin edar tidak bisa 100% Ori dan berisiko diturunkan (references/kategori.md §2/§7/§9) [cek per produk].`, { topik: 'bpom' });

  // ---------- Promo ----------
  const P = S.promo;
  if (ok(P)) {
    if (!P.voucher_aktif.length && !P.paket_aktif.length && !P.kombo_aktif && !P.diskon_aktif && !P.voucher_ikuti_toko)
      add('KUNING', 'Tidak ada alat promo toko yang aktif (voucher, paket, kombo, diskon, voucher ikuti toko).');
    // shortcut: promo terjadwal (belum mulai) tidak dikumpulkan; pengganti = promo sejenis yang aktif lebih lama.
    const batas = nowSec + 3 * 86400;
    for (const b of (P.berakhir || []).filter(x => x.jenis !== 'flash_sale' && aktif(x.mulai ?? 0, x.selesai) && x.selesai <= batas))
      if (!P.berakhir.some(x => x.jenis === b.jenis && x.selesai > batas))
        add('KUNING', `${b.jenis} "${b.nama || '-'}" berakhir ${Math.max(0, Math.ceil((b.selesai - nowSec) / 86400))} hari lagi tanpa pengganti. Siapkan promo lanjutan.`);
    // Satuan min_price API voucher belum pasti (rupiah atau ×100.000). Nilai mentah < AOV berarti di bawah AOV
    // di kedua satuan, jadi aman ditandai. shortcut: bila satuannya ×1e5, voucher di bawah AOV lolos tanpa temuan;
    // ganti dengan konversi pasti setelah satuan dicek di respons asli.
    if (aov) for (const v of P.voucher_aktif.filter(v => v.min_belanja != null && v.min_belanja < aov))
      add('KUNING', `Voucher "${v.nama}" min. belanja ${rp(v.min_belanja)} < rata-rata pesanan ${rp(aov)}: diskon tanpa menaikkan keranjang. Naikkan ke ≥${rp(Math.ceil(aov / 5000) * 5000)} [cek satuan].`);
  }

  // ---------- Harga vs target ----------
  // Item yang sedang ikut Promo Toko (promo.aktif[].item_ids dari lib-kolektor; dibaca defensif): harga jual efektif = harga promo.
  const idPromo = new Set((ok(P) && Array.isArray(P.aktif) ? P.aktif : []).flatMap(x => (Array.isArray(x?.item_ids) ? x.item_ids : [])).map(String));
  const cekHarga = (prof.produk || []).map(r => {
    try {
      const komp = f.komponen({ admin: r.admin, kategori: r.kategori, goxGrup: r.gox_grup, ukuran: r.ukuran, mall: !!prof.program.mall, gox: prof.program.gox, promoXtra: prof.program.promo_xtra, promoXtraPlus: prof.program.promo_xtra_plus, pph22: prof.program.pph22, umk: prof.program.umk, iklanGox: prof.program.iklan_gox });
      const h = f.hitung({ harga: r.harga, qty: r.qty, komp });
      const o = { nama: r.nama, qty: r.qty, harga: r.harga, bersih: h.bersih, target: r.target, pct: komp.reduce((s, k) => s + k.pct, 0) };
      if (r.target != null) { o.rek = f.hargaUntuk({ target: r.target, qty: r.qty, komp }); o.verdict = f.verdict(h.bersih, r.target); if (o.verdict !== 'LANJUT') add(o.verdict === 'TOLAK' ? 'MERAH' : 'KUNING', `Harga di bawah target: "${r.nama}" bersih ${f.rp(h.bersih)} < ${f.rp(r.target)} → naikkan ke ${f.rp(o.rek)}${idPromo.has(String(r.item_id)) ? ' (sedang ikut Promo Toko: cek harga promo juga)' : ''}.`, { item_id: r.item_id, jenis: 'harga', rek: o.rek }); }
      if (idPromo.has(String(r.item_id))) o.promo_toko = true;
      return o;
    } catch (e) { return { nama: r.nama, error: e.message }; }
  });

  // ---------- Laporan ----------
  const L = [];
  const umurJam = (sekarang - Date.parse(S.diambil)) / 36e5;
  L.push(`# Analisa toko: ${S.toko.nama} (#${S.toko.shop_id})`, '', `Data per ${S.tanggal || 'tanggal tidak diketahui'} (port ${S.port}). Dibuat oleh scripts/analisa-toko.js — read-only.`, '');
  if (!(umurJam >= 0)) L.push('> **BASI?**: umur data tidak diketahui (snapshot tanpa tanggal). Ambil ulang sebelum mengambil keputusan.', '');
  else if (umurJam > 24) L.push(`> **BASI**: data diambil ${Math.floor(umurJam)} jam lalu. Ambil ulang sebelum mengambil keputusan.`, '');
  L.push(`Tipe toko: ${prof.tipe_toko || (mall ? 'Mall' : 'tidak diketahui [cek]')}${mall ? ' — dinilai dengan rubrik Mall (references/kesehatan-akun.md §1.3), harga memakai admin Mall + biaya pembayaran.' : ''}${catatanMall(S, prof) ? ' ' + catatanMall(S, prof) : ''}`, '');
  L.push(`Tahap toko: ${th.tahap}${th.umur_hari != null ? ` (produk tertua ${th.umur_hari} hari)` : ''}${S.toko?.is_new_shop != null ? `, is_new_shop ${S.toko.is_new_shop}` : ''} → ${th.rujukan}.`, '');
  L.push('## Temuan (urut prioritas)', '');
  for (const lvl of ['MERAH', 'KUNING', 'INFO']) for (const t of T.filter(x => x.lvl === lvl)) L.push(`- **${lvl}** ${t.teks}`);
  if (!T.length) L.push('- Tidak ada temuan otomatis.');
  if (opsi.sebelumnya) {
    const d = beda(migrasi(opsi.sebelumnya), S, sekarang);
    L.push('', `## Perubahan sejak snapshot sebelumnya (${opsi.sebelumnya.tanggal || 'tanpa tanggal'})`, '', ...(d.length ? d.map(x => '- ' + x) : ['- Tidak ada perubahan.']));
  }
  L.push('', '## Ringkasan', '');
  if (ok(tr)) {
    const d = tr.d30;
    L.push('| Metrik | 30 hari | 7 hari | 7 hari sebelumnya |', '|---|---|---|---|',
      `| Penjualan | ${rp(d.penjualan)} | ${rp(tr.d7.penjualan)} | ${rp(tr.d7_sebelumnya.penjualan)} |`,
      `| Pesanan | ${d.pesanan} | ${tr.d7.pesanan} | ${tr.d7_sebelumnya.pesanan} |`,
      `| Pembeli | ${d.pembeli} | ${tr.d7.pembeli} | ${tr.d7_sebelumnya.pembeli} |`,
      `| Pengunjung | ${d.pengunjung} | ${tr.d7.pengunjung} | ${tr.d7_sebelumnya.pengunjung} |`,
      `| Konversi (pembeli/pengunjung) | ${d.pengunjung ? pct(d.pembeli / d.pengunjung) : '–'} | | |`,
      `| Rata-rata per pesanan (AOV) | ${rp(aov)} | | |`, '');
    if (aov) L.push(`Saran: min. belanja voucher toko ≥ AOV, mis. ${rp(Math.ceil(aov / 5000) * 5000)}, agar voucher menaikkan nilai keranjang.`, '');
  } else L.push(`- Tren: ${tr?._error}`, '');
  const st = S.sumber_trafik;
  if (ok(st)) L.push(`Sumber penjualan 30 hari: kartu produk ${pct(st.product_card_ratio || 0)}, live ${pct(st.live_ratio || 0)}, video ${pct(st.video_ratio || 0)}, affiliate ${pct(st.affiliate_ratio || 0)}, iklan ${pct(st.paid_ads_ratio || 0)}.`, '');
  if (ok(K)) L.push(`Kesehatan: poin penalti ${K.poin_penalti}, chat dibalas ${K.chat_dibalas?.nilai ?? '–'}% (target ${K.chat_dibalas?.target ?? '–'}%), rating ${K.rating > 0 ? K.rating.toFixed(2) : "belum ada"}, masa kemas ${K.masa_kemas?.nilai ?? '–'} hari, ulasan 30 hari ${K.ulasan_30} (tingkat ulasan ${K.tingkat_ulasan != null ? pct(K.tingkat_ulasan) : '–'}).`, '');
  L.push(`Program aktif: ${S.program?._error || (S.program || []).filter(p => p.aktif).map(p => `${p.nama} (sejak ${p.sejak})`).join(', ') || 'tidak ada'}.`);
  L.push(`Promo toko aktif: ${!P ? '–' : P._error || `voucher ${P.voucher_aktif.length}, paket ${P.paket_aktif.length}, kombo ${P.kombo_aktif}, diskon ${P.diskon_aktif}, voucher ikuti toko ${P.voucher_ikuti_toko}, flash sale toko ${P.flash_sale_toko}`}.`);
  L.push(`Iklan: saldo ${rp(S.iklan?.saldo)}. Pesanan perlu dikirim: ${S.pesanan?.perlu_dikirim ?? '–'}.`, '');
  if (star) {
    const cel = (a, b) => `${a} / ${b}`;
    L.push('## Proyeksi syarat Star (30 hari)', '', 'Ambang dari references/kesehatan-akun.md; penjualan di sini kotor, syarat resmi pendapatan bersih [cek].', '',
      '| Kriteria | Ambang | Saat ini | Laju 7 hari ×30/7 |', '|---|---|---|---|',
      `| Pesanan berhasil | ≥${STAR.pesanan} (atau penjualan ≥${rp(STAR.penjualan)}) | ${cel(star.kini.pesanan, rp(star.kini.penjualan))} | ${cel(star.laju.pesanan, rp(star.laju.penjualan))} |`,
      `| Pembeli unik | ≥${STAR.pembeli} | ${star.kini.pembeli} | ${star.laju.pembeli} |`,
      `| Status volume | | ${star.lulus_kini ? 'lulus' : 'GAGAL'} | ${star.lulus_laju ? 'lulus' : 'GAGAL'} |`, '');
  }
  L.push('## Produk (30 hari)', '', '| Produk | Kategori | Harga | Stok | Terjual 30h | Hari jual | Pengunjung | Konversi | Foto/Video | Skor listing | Catatan |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const p of [...(S.produk || [])].sort((x, y) => (y.p30?.penjualan || 0) - (x.p30?.penjualan || 0))) {
    const cat = [idPromo.has(String(p.id)) && 'ikut Promo Toko', p.bulky && 'ukuran khusus', p.paket && 'paket', p.grosir && 'grosir', p.ada_diskon && 'diskon', p.ssp && 'SSP', p.kondisi === 2 && 'bekas', p.min_beli > 1 && `min beli ${p.min_beli}`].filter(Boolean).join(', ');
    const hj = hariJual(p);
    L.push(`| ${p.nama} | ${(p.kategori || '').split(' > ').pop() || '–'} | ${p.harga_min === p.harga_max ? rp(p.harga_min) : rp(p.harga_min) + '–' + rp(p.harga_max)} | ${p.stok} | ${p.p30?.unit ?? '–'} | ${hj == null ? '–' : Math.floor(hj)} | ${p.p30?.pengunjung ?? '–'} | ${nilaiAda(p.p30?.konversi) != null ? pct(p.p30.konversi) : '–'} | ${p.foto ?? '–'}/${p.video} | ${listing.get(p.id).skor} | ${cat} |`);
  }
  L.push('', '## Harga vs target bersih', '', `Program dipakai hitung: ${Object.entries(prof.program).filter(([k, v]) => v && !/live|video/.test(k)).map(([k]) => k).join(', ') || 'tidak ada'}.${cekHarga.some(r => !r.error && r.target == null) ? ` Isi \`target\` di ${opsi.profPath || 'profil.json'} untuk verdict.` : ''}`, '', '| Produk | Qty | Harga | Potongan % | Bersih/pcs | Target | Harga rekomendasi | Verdict |', '|---|---|---|---|---|---|---|---|');
  for (const r of cekHarga) L.push(r.error ? `| ${r.nama} | – | – | – | – | – | – | ${r.error} |` : `| ${r.nama} | ${r.qty} | ${rp(r.harga)} | ${r.pct.toFixed(2)}% | ${rp(r.bersih)} | ${rp(r.target)} | ${rp(r.rek)} | ${r.verdict || 'isi target'}${r.promo_toko ? ' (Promo Toko)' : ''} |`);
  if (ok(S.kampanye)) {
    // Kolom Eligible selaras dengan kampanye.js: field di baris snapshot (bila ada), selain itu sesi kampanye.js kolektor
    // (sesi[].kampanye = nama kampanye, eligible/alasan dari is_eligible/ineligible_reason). Daftar kampanye analisa-toko tidak memuatnya.
    const sesi = Array.isArray(kampData?.sesi) ? kampData.sesi : [];
    const elig = k => {
      if (k.eligible === false || k.is_eligible === false) return `tidak: ${k.alasan || k.ineligible_reason || 'syarat toko'}`;
      if (k.eligible === true || k.is_eligible === true) return 'ya';
      const ss = sesi.filter(x => x.kampanye && x.kampanye === k.nama);
      if (!ss.length) return null;
      return ss.some(x => x.eligible !== false) ? 'ya' : `tidak: ${ss.map(x => x.alasan).find(Boolean) || 'syarat toko'}`;
    };
    const wib = s => new Date((s + 7 * 3600) * 1000).toISOString().replace('T', ' ').slice(0, 16);
    const rows = S.kampanye.filter(k => k.tutup_terakhir > nowSec || k.tutup_nominasi > nowSec).sort((x, y) => x.tutup_nominasi - y.tutup_nominasi).map(k => ({ k, e: elig(k) }));
    const adaE = rows.some(r => r.e != null);
    L.push('', '## Kampanye & tenggat nominasi', '', ...(adaE ? [] : ['Status eligible tidak ada di daftar ini: jalankan `kampanye.js kolektor` (eligible & alasan per sesi).', '']),
      `| Kampanye | Tutup nominasi (WIB) | Periode |${adaE ? ' Eligible |' : ''}`, `|---|---|---|${adaE ? '---|' : ''}`);
    for (const { k, e } of rows)
      L.push(`| ${k.nama} | ${wib(k.tutup_nominasi)}${k.tutup_terakhir && k.tutup_terakhir !== k.tutup_nominasi ? ' s.d. ' + wib(k.tutup_terakhir) : ''} | ${wib(k.mulai).slice(0, 10)} – ${wib(k.selesai).slice(0, 10)} |${adaE ? ` ${e ?? '–'} |` : ''}`);
  }
  const errs = [S.tren, S.sumber_trafik, S.kesehatan, S.program, S.promo, S.iklan, S.pesanan, S.kampanye, S.performa_error && { _error: S.performa_error }].filter(x => x?._error).map(x => x._error);
  if (errs.length) L.push('', '## Data yang gagal diambil', '', ...errs.map(e => '- ' + e));
  return { temuan: T, laporan_md: L.join('\n') + '\n', cekHarga, listing: Object.fromEntries(listing), tahap: th };
}

// Snapshot pembanding: hanya nama file YYYY-MM-DD.json yang lebih awal dari `sebelum` (juga YYYY-MM-DD[.json]).
// `sebelum` tanpa tanggal (mis. fixture/salinan manual) -> null: urutan waktunya tidak bisa diketahui.
function pilihSnapshotSebelumnya(namaFile, sebelum) {
  const tgl = String(sebelum || '').match(/^(\d{4}-\d{2}-\d{2})(\.json)?$/)?.[1];
  if (!tgl) return null;
  return (namaFile || []).filter(x => /^\d{4}-\d{2}-\d{2}\.json$/.test(x) && x.slice(0, 10) < tgl).sort().pop() || null;
}

module.exports = { areaPendamping, perluIzinEdar, kataTerlarang, ambangTipe, proyeksiChat, metrikRetur, alasanReturTeratas, KATEGORI_IZIN_EDAR, SCHEMA_VERSION, STAR, MALL, TIPE, tipeToko, catatanMall, tahap, nilaiAda, pilihSnapshotSebelumnya, migrasi, redaksi, buatProfil, kualitasListing, beda, nilai };
