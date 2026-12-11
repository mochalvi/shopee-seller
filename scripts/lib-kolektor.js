// Kerangka kolektor baca-saja: konversi satuan API, saring PII, simpan snapshot, jeda, jalankanKolektor().
// Konvensi satuan: references/api-endpoints.md §1.7 (eksplorasi 10-12-2026). Fungsi murni diuji di tests/kolektor.test.js.
const fs = require('fs');
const path = require('path');
const c = require('./cdp');

const SCHEMA_VERSION = 1;
const JEDA_MIN = 3000;
const NA = -1000000; // sentinel mydata/kesehatan: "tidak ada data"
const TANPA_BATAS = 4102416000; // 1-1-2100 = permanen di API marketing/kampanye

// Angka API -> number / faktor; null untuk kosong, non-angka, dan sentinel -1000000.
function angka(v, faktor = 1) {
  if (v == null || v === '' || Number(v) === NA) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round((n / faktor) * 1e6) / 1e6 : null;
}
const rp100k = v => angka(v, 1e5);      // Rp ×100.000: order, accounting, marketing, mkt, pas, AMS REST, seller-coach harga
const x100k = v => angka(v, 1e5);       // ROAS PAS ×100.000 (670000 -> 6,7)
const pct1k = v => angka(v, 1e3);       // persen ×1.000: AMS tarif, program PAS (4000 -> 4%)
const pct100k = v => angka(v, 1e5);     // persen ×100.000: co-fund mkt, pajak PAS (5000000 -> 50%)
const x100 = v => angka(v, 100);        // field *_x100 (4550 -> 45,5)
const pecahan = v => angka(v, 0.01);    // mydata rasio pecahan -> persen (0,0117 -> 1,17%)
const metrik = m => (m ? angka(m.metric_numerical_value, m.metric_factor || 1) : null); // sellergrowth Star

// Epoch (detik UTC, atau milidetik bila > 1e12) -> 'YYYY-MM-DDTHH:mm:ss+07:00'. 0/null -> null, >= 2100 -> 'tanpa_batas'.
function wib(v) {
  const n = Number(v);
  if (!v || !Number.isFinite(n) || n <= 0) return null;
  const ms = n > 1e12 ? n : n * 1000;
  if (ms >= TANPA_BATAS * 1000) return 'tanpa_batas';
  return new Date(ms + 7 * 3600e3).toISOString().slice(0, 19) + '+07:00';
}
const tanggalWIB = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10);

// Kunci PII dibuang rekursif. Sengaja sempit: metrik agregat (buyers, buyer_inquire_count, repeat_buyer_rate, address_count)
// dan nama objek bisnis (name/display_name voucher/kampanye) tetap. Objek buyer/user utuh dibuang. *_name dibuang kecuali AMAN.
// order_sn, user_id, images (ulasan) ikut dibuang bawaan (eksplorasi 10-12-2026, kesehatan-chat.md list ulasan).
const PII = /^(buyer|user)(_info)?$|^buyer_(user|user_id|id|name|username|info|address|phone|portrait|avatar)|^user_?name$|username|_name$|phone|(^|_)address(es|_detail|_line\d?)?$|alamat|tracking|(^|_)comments?$|email|recipient|^nickname$|^order_sn$|^user_id$|^images$|^(latest_message_content|last_message|message_content|chat_content)$/i;
const AMAN = new Set(['item_name', 'product_name', 'model_name', 'metric_name', 'campaign_name', 'session_name', 'category_name', 'cat_name', 'channel_name', 'program_name', 'tool_name', 'voucher_name', 'promotion_name', 'rule_name', 'display_name']);
function saringPII(o, { buang = null } = {}) {
  if (Array.isArray(o)) return o.map(x => saringPII(x, { buang }));
  if (!o || typeof o !== 'object') return o;
  return Object.fromEntries(Object.entries(o)
    .filter(([k]) => AMAN.has(k) || !(PII.test(k) || buang?.test(k)))
    .map(([k, v]) => [k, saringPII(v, { buang })]));
}

// Tulis <dataDir>/<shop>/<area>/<YYYY-MM-DD WIB>.json (menimpa snapshot hari yang sama). Kembalikan path file.
function simpan(shopId, area, data, { sekarang = new Date(), buang } = {}) {
  if (!/^[a-z0-9-]+$/.test(area)) throw new Error(`area tidak valid: ${area}`);
  const tanggal = tanggalWIB(sekarang);
  const file = path.join(c.dataDir(shopId, area), `${tanggal}.json`);
  const isi = { schema_version: SCHEMA_VERSION, area, shop_id: String(shopId), tanggal, diambil: wib(sekarang.getTime()), data: saringPII(data, { buang }) };
  fs.writeFileSync(file, JSON.stringify(isi, null, 1) + '\n');
  return file;
}

const jeda = (ms = JEDA_MIN) => c.sleep(Math.max(JEDA_MIN, ms));

// Unit kerja: tab sendiri -> guard(shop) -> fn(ctx) -> simpan. ctx.baca() = api() dengan jeda >= 3 dtk & batas request.
// `_c` hanya untuk uji offline (pengganti modul cdp).
async function jalankanKolektor({ port, shop, area, fn, maks = 40, jedaMs = JEDA_MIN, _c = c }) {
  if (!port || !shop) throw Object.assign(new Error('Wajib --port dan --shop <shop_id> (guard toko).'), { exit: 1 });
  const tab = await _c.tabBaru(port);
  try {
    const me = await _c.guard(tab, shop);
    let n = 0, terakhir = Date.now(); // tabBaru + guard sudah 2 request ke Shopee: request pertama pun wajib jeda
    const baca = async (p, opt) => {
      if (++n > maks) throw Object.assign(new Error(`Batas ${maks} request per run tercapai.`), { exit: 5 });
      const tunggu = terakhir + Math.max(JEDA_MIN, jedaMs) - Date.now();
      if (tunggu > 0) await _c.sleep(tunggu);
      try { return await _c.api(tab, p, opt); } finally { terakhir = Date.now(); }
    };
    const data = await fn({ tab, me, baca, port });
    return { file: simpan(me.shop_id, area, data), data, request: n };
  } finally { await tab.close(); }
}

module.exports = { SCHEMA_VERSION, NA, angka, rp100k, x100k, pct1k, pct100k, x100, pecahan, metrik, wib, tanggalWIB, PII, AMAN, saringPII, simpan, jeda, jalankanKolektor };
