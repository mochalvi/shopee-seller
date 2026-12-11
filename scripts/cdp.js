// Shopee Seller Centre access over Chrome DevTools Protocol (Edge/Chrome started with --remote-debugging-port).
// No npm deps: Node >= 22 (global fetch + WebSocket).
// Read-only by design: api() refuses paths that look like mutations. Writes are done by the user in the UI.
// Exit code: 3 sesi/captcha/browser, 4 toko salah/port terlarang, 5 rate limit (429), 6 ditolak guard baca-saja.
const fs = require('fs');
const path = require('path');

const SC = 'https://seller.shopee.co.id';
// confirm(?!ed)/bump(?!ed)/boost(?!_info): order_type=confirmed, get_bumped_product_list, get_boost_info adalah baca.
const MUTATION = /(create|update|delete|remove|submit|register|join|quit|edit|save|set_|_set|add_(?!on_)|cancel|confirm(?!ed)|top_?up|enable|disable|apply|upload|send|publish|activate|stop|pause|resume|nominat|enroll|bind|claim|accept|reject|appeal|toggle|switch|turn_o|hide|archive|unlist|boost(?!_info)|bump(?!ed)|reply|withdraw|transfer|payout)/i;
const HOSTS = new Set(['seller.shopee.co.id', 'shopee.co.id']);
const tolak = (msg, exit = 6) => { throw Object.assign(new Error(msg), { exit }); };
const READ_HINT = /(get|list|search|query|overview|metric|dashboard|detail|trend|info|count|config|check|status|summary|history|report|performance)/i;
// Pengecualian sempit: endpoint BACA yang salah ditolak MUTATION (false positive). Pathname persis (+ '/' opsional),
// metode terbatas, query tetap dicek (kecuali kunci di kolom ke-3). nominat*/toggle/gql mutation TIDAK pernah masuk sini.
// Sumber: eksplorasi 10-12-2026 (iklan, kesehatan-chat). Path ber-segmen "creator" TIDAK perlu di sini: "creator" ≠ "create".
const IZIN = [
  [['GET', 'POST'], /^\/api\/pas\/v1\/topup\/(get_setting|get_auto_topup_setting)\/?$/],      // "top_?up"; baca paket & setelan isi saldo
  [['GET', 'POST'], /^\/api\/pas\/v1\/topup\/auto_escrow\/(get_setting|get_eligibility|get_estimated_auto_ads_data)\/?$/], // "top_?up"
  [['GET', 'POST'], /^\/api\/pas\/v1\/wallet\/list_free_ads_credit\/?$/],                       // "edit" di "credit"
  [['GET', 'POST'], /^\/api\/pas\/v1\/campaign_day\/get_surge_setting\/?$/],                    // "_set" di "_setting"
  [['GET'], /^\/api\/appeal_center\/v1\/sc\/integration\/list\/?$/],                             // "appeal"; daftar modul banding
  [['GET'], /^\/api\/appeal_center\/v1\/sc\/appeal_ticket\/list\/?$/, /\bappeal_module_id=/g],  // "appeal" di path & kunci query
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

class Tab {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = []; this.putus = false;
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && this.pending.has(d.id)) { const p = this.pending.get(d.id); this.pending.delete(d.id); clearTimeout(p.t); p.r(d); }
      if (d.method) this.handlers.forEach(h => h(d));
    };
    // Agen lain di port yang sama bisa memutus WS diam-diam: tolak perintah tertunda agar proses tidak menggantung.
    ws.onclose = () => {
      this.putus = true;
      this.pending.forEach(p => { clearTimeout(p.t); p.j(Object.assign(new Error('Koneksi CDP tertutup (tab ditutup/diputus). Jalankan ulang unit kerja ini.'), { exit: 3 })); });
      this.pending.clear();
    };
  }
  static async attach(wsUrl) {
    const t = new Tab(new WebSocket(wsUrl));
    await new Promise((res, rej) => { t.ws.onopen = res; t.ws.onerror = () => rej(new Error('CDP websocket gagal: ' + wsUrl)); });
    return t;
  }
  send(method, params = {}, ms = 60000) {
    return new Promise((r, j) => {
      if (this.putus) return j(Object.assign(new Error('Koneksi CDP sudah tertutup.'), { exit: 3 }));
      const i = ++this.id;
      const t = setTimeout(() => { this.pending.delete(i); j(Object.assign(new Error(`CDP ${method} timeout ${ms / 1000} detik`), { exit: 3 })); }, ms);
      this.pending.set(i, { r, j, t });
      this.ws.send(JSON.stringify({ id: i, method, params }));
    });
  }
  async eval(expr) {
    const d = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (d.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(d.result.exceptionDetails).slice(0, 400));
    return d.result?.result?.value;
  }
  // Perintah yang belum dibalas dibuang tanpa reject: timer dibersihkan agar tidak ada rejection liar / proses tertahan.
  close() { this.pending.forEach(p => clearTimeout(p.t)); this.pending.clear(); try { this.ws.close(); } catch {} }
}

// Port yang tidak boleh disentuh (mis. browser project lain): SHOPEE_FORBIDDEN_PORTS="9333,9444".
function cekPort(port) {
  if ((process.env.SHOPEE_FORBIDDEN_PORTS || '').split(',').map(s => s.trim()).filter(Boolean).includes(String(port))) tolak(`Port ${port} terlarang (SHOPEE_FORBIDDEN_PORTS).`, 4);
}

async function targets(port) {
  cekPort(port);
  try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
  catch { throw Object.assign(new Error(`Browser tidak jalan di port ${port}. Buka Edge/Chrome dengan --remote-debugging-port=${port} (lihat references/00-onboarding.md).`), { exit: 3 }); }
}

// Tab Seller Centre yang boleh dipakai api(): origin persis (bukan seller.shopee.co.idc), bukan login, bukan Edu Hub.
const pilihTab = list => list.find(x => x.type === 'page' && x.url.startsWith(SC + '/') && !/\/account\/signin|^[^?#]*\/edu\//.test(x.url.slice(SC.length)));

// Attach to an existing Seller Centre tab (API calls only; never navigates it). Kolektor memakai tabBaru().
async function seller(port) {
  const list = await targets(port), t = pilihTab(list);
  if (!t) {
    const signin = list.some(x => x.url.includes('/account/signin'));
    throw Object.assign(new Error(signin ? 'Sesi habis: halaman login Seller Centre terbuka. Minta user login dulu.' : `Tidak ada tab ${SC} di port ${port}. Minta user membuka Seller Centre.`), { exit: 3 });
  }
  const tab = await Tab.attach(t.webSocketDebuggerUrl);
  tab.port = port;
  return tab;
}

// Guard baca-saja (fungsi murni): kembalikan path+query final yang akan di-fetch, atau throw exit 6.
function cekPath(urlPath, method = 'GET', body, query = {}) {
  // Parse once, same as the browser will, so the guard checks the exact path that gets fetched.
  const u0 = new URL(urlPath, SC);
  Object.entries(query).forEach(([k, v]) => u0.searchParams.set(k, v));
  // '%' could hide a write name from the checks below (del%65te); no read endpoint needs it.
  if (u0.origin !== SC || u0.hash || u0.pathname.includes('%')) tolak(`Ditolak: ${urlPath} bukan path Seller Centre.`);
  const p = u0.pathname;
  let qs = '';
  try { qs = decodeURIComponent(u0.search.replace(/\+/g, ' ')); } catch { tolak(`Ditolak: query ${p} tidak bisa didekode.`); }
  if (/%[0-9a-f]{2}/i.test(qs)) tolak(`Ditolak: query ${p} ter-encode ganda.`);
  const last = p.split('/').filter(Boolean).pop() || '';
  const izin = IZIN.find(([m, re]) => m.includes(method) && re.test(p));
  if (izin?.[2]) qs = qs.replace(izin[2], '');
  const isReadName = /^(get|list|search|query|check|fetch|batch_get)/i.test(last) || READ_HINT.test(last);
  const gql = typeof body?.query === 'string' ? body.query : '';
  const gqlQuery = last === 'gql' && method === 'POST' && /^\s*query\b/.test(gql) && !/\b(mutation|subscription)\b/i.test(gql);
  if (last === 'gql' && !gqlQuery) tolak(`Ditolak: gql hanya boleh POST berisi query baca.`);
  // Selalu dicek, juga untuk gql (segmen 'gql' sendiri tidak cocok MUTATION).
  if ((!izin && p.split('/').some(seg => MUTATION.test(seg))) || MUTATION.test(qs)) tolak(`Ditolak: ${p} tampak seperti aksi tulis. Lakukan lewat UI dengan persetujuan user.`);
  if (method !== 'GET' && !gqlQuery && !isReadName) tolak(`Ditolak: ${method} ${p} bukan endpoint baca.`);
  return p + u0.search;
}

// Klasifikasi respons (fungsi murni): sesi habis/captcha -> exit 3, 429 -> exit 5.
function cekRespons(p, res) {
  if (res.status === 429) tolak(`429 pada ${p}: rate limit. Hentikan run, tunggu ${res.retryAfter || 'minimal 10 menit'}${res.retryAfter ? ' detik' : ''}, jangan retry beruntun.`, 5);
  if (res.redirected && /signin|login|verify|captcha/i.test(res.url || '')) tolak(`Diarahkan ke ${res.url}: sesi habis / verifikasi / captcha. Minta user menyelesaikannya.`, 3);
  if (res.status === 401 || res.status === 403) tolak(`${res.status} pada ${p} (sesi habis / butuh verifikasi).`, 3);
  if (p.startsWith('/api/') && res.json === undefined) tolak(`${p} membalas non-JSON (status ${res.status}); kemungkinan halaman login/verifikasi.`, 3);
}

// Same-origin fetch from inside the logged-in page. SPC_CDS is read from the cookie and never returned/logged.
// Hasil = JSON respons; properti non-enumerable _http = { status, redirected, url } (url tanpa SPC_CDS).
async function api(tab, urlPath, { method = 'GET', body, query = {} } = {}) {
  const path = cekPath(urlPath, method, body, query), p = new URL(path, SC).pathname;
  const expr = `(async () => {
    const cds = (document.cookie.match(/SPC_CDS=([^;]+)/) || [])[1] || '';
    const u = new URL(${JSON.stringify(path)}, location.origin);
    if (cds && !u.searchParams.has('SPC_CDS')) { u.searchParams.set('SPC_CDS', cds); u.searchParams.set('SPC_CDS_VER', '2'); }
    const r = await fetch(u, { method: ${JSON.stringify(method)}, credentials: 'include',
      headers: { 'content-type': 'application/json' }, body: ${body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))} });
    const text = await r.text(), ru = new URL(r.url || u);
    ru.searchParams.delete('SPC_CDS'); ru.searchParams.delete('SPC_CDS_VER');
    const meta = { status: r.status, redirected: r.redirected, url: ru.href, retryAfter: r.headers.get('retry-after') };
    try { return { ...meta, json: JSON.parse(text) }; } catch { return { ...meta, text: text.slice(0, 300) }; }
  })()`;
  const res = await tab.eval(expr);
  cekRespons(p, res);
  const out = res.json ?? res;
  if (out && typeof out === 'object') Object.defineProperty(out, '_http', { value: { status: res.status, redirected: res.redirected, url: res.url }, enumerable: false });
  return out;
}

async function whoami(tab) {
  const j = await api(tab, '/api/selleraccount/shop_info/');
  if (!j?.data?.shop_id) throw Object.assign(new Error('shop_info kosong: ' + JSON.stringify(j).slice(0, 200)), { exit: 3 });
  return { shop_id: j.data.shop_id, nama: j.data.name, official_shop: j.data.official_shop, region: j.data.shop_region };
}

// Registri toko runtime: <SHOPEE_DATA_DIR|./shopee-data>/toko.json = {"<shop_id>": {"port": 9222, "label": "..."}}.
// Fungsi murni terhadap file: port tercatat milik toko lain -> exit 4; port baru + shopId cocok -> dicatat.
function cekRegistri(port, me, expectedShopId) {
  const base = process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), file = path.join(base, 'toko.json');
  const reg = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  if (expectedShopId && String(me.shop_id) !== String(expectedShopId)) tolak(`shop_id tidak cocok: login sebagai ${me.shop_id} (${me.nama}), diharapkan ${expectedShopId}.`, 4);
  if (port == null) return reg;
  const pemilik = Object.keys(reg).find(id => Number(reg[id]?.port) === Number(port));
  if (pemilik && pemilik !== String(me.shop_id)) tolak(`Port ${port} tercatat milik toko ${pemilik} di ${file}, tetapi login sebagai ${me.shop_id}. Cek profil browser atau perbaiki toko.json.`, 4);
  if (!pemilik && expectedShopId) {
    reg[String(me.shop_id)] = { ...reg[String(me.shop_id)], port: Number(port), label: String(me.nama ?? '') };
    fs.mkdirSync(base, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(reg, null, 2) + '\n');
  }
  return reg;
}

// Refuse to run against the wrong shop (two shops in two browser profiles is common).
async function guard(tab, expectedShopId) {
  const me = await whoami(tab);
  cekRegistri(tab.port, me, expectedShopId);
  return me;
}

// Hanya https ke host Shopee; selain itu throw exit 6.
function cekUrlHalaman(url) {
  let u; try { u = new URL(url); } catch { tolak(`URL tidak valid: ${url}`); }
  if (u.protocol !== 'https:' || !HOSTS.has(u.hostname) || u.username || u.password || u.port) tolak(`Ditolak: openPage hanya untuk https://seller.shopee.co.id atau https://shopee.co.id (${url}).`);
  return u.href;
}

// Tab kosong milik sendiri; tab.close() juga menutup target di browser.
async function bukaTab(port) {
  cekPort(port);
  const meta = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const tutupTarget = () => fetch(`http://127.0.0.1:${port}/json/close/${meta.id}`).catch(() => {});
  let tab;
  try { tab = await Tab.attach(meta.webSocketDebuggerUrl); } catch (e) { await tutupTarget(); throw e; }
  const tutupWs = tab.close.bind(tab);
  tab.close = () => { tutupWs(); return tutupTarget(); };
  tab.port = port;
  return tab;
}

// Unit kerja kolektor: tab Seller Centre SENDIRI (tab bersama dengan agen lain membuat POST menggantung).
// Membuka JSON shop_info (same-origin, tanpa SPA → tidak ada XHR tulis bawaan halaman). Pemanggil wajib close() di finally.
async function tabBaru(port, { timeout = 20000 } = {}) {
  const tab = await bukaTab(port);
  try {
    await tab.send('Page.navigate', { url: SC + '/api/selleraccount/shop_info/' });
    let loc = {};
    for (const t0 = Date.now(); Date.now() - t0 < timeout; await sleep(300)) {
      loc = await tab.eval('({ href: location.href, siap: document.readyState })').catch(() => ({}));
      if (loc.siap === 'complete' && loc.href?.startsWith(SC + '/')) break;
    }
    if (/signin|login|verify|captcha/i.test(loc.href || '')) tolak(`Tab baru diarahkan ke ${loc.href}: sesi habis / verifikasi. Minta user login.`, 3);
    if (!loc.href?.startsWith(SC + '/')) tolak(`Tab baru tidak memuat Seller Centre di port ${port} (${loc.href || 'timeout'}).`, 3);
    return tab;
  } catch (e) { await tab.close(); throw e; }
}

// Open a URL in a NEW tab, wait, return visible text + captured JSON responses whose URL matches `capture`. Read-only: no clicks.
async function openPage(port, url, { wait = 7000, capture = null, maxChars = 20000 } = {}) {
  cekUrlHalaman(url);
  const tab = await bukaTab(port);
  const hits = new Map(), bodies = [];
  tab.handlers.push(d => {
    if (d.method === 'Network.responseReceived' && capture && capture.test(d.params.response.url)) hits.set(d.params.requestId, d.params.response.url);
    if (d.method === 'Network.loadingFinished' && hits.has(d.params.requestId)) {
      const u = hits.get(d.params.requestId);
      tab.send('Network.getResponseBody', { requestId: d.params.requestId }).then(r => {
        try { bodies.push({ url: u, json: JSON.parse(r.result.body) }); } catch {}
      }).catch(() => {}); // tab bisa ditutup/timeout sebelum dibalas
    }
  });
  try {
    await tab.send('Network.enable'); await tab.send('Page.enable');
    await tab.send('Page.navigate', { url });
    await sleep(wait);
    const page = await tab.eval(`({ url: location.href, title: document.title, text: (document.body?.innerText || '').replace(/\\s+/g, ' ').slice(0, ${maxChars}) })`);
    if (/captcha|verify|verifikasi/i.test(page.url)) throw Object.assign(new Error('Captcha/verifikasi muncul. Berhenti; minta user menyelesaikannya.'), { exit: 3 });
    await sleep(500);
    return { ...page, responses: bodies };
  } finally { await tab.close(); }
}

// Runtime data lives OUTSIDE the skill: <cwd>/shopee-data/<shop_id>/ (override with SHOPEE_DATA_DIR).
function dataDir(shopId, ...sub) {
  const d = path.join(process.env.SHOPEE_DATA_DIR || path.join(process.cwd(), 'shopee-data'), String(shopId), ...sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function args(argv = process.argv.slice(2)) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { const k = a.slice(2); const n = argv[i + 1]; if (n === undefined || n.startsWith('--')) o[k] = true; else { o[k] = n; i++; } }
    else o._.push(a);
  }
  return o;
}

function main(fn) {
  fn().catch(e => { console.error('ERROR: ' + e.message); process.exit(e.exit || 1); });
}

module.exports = { SC, Tab, targets, pilihTab, seller, tabBaru, api, whoami, guard, openPage, dataDir, args, sleep, main, MUTATION, IZIN, cekPath, cekRespons, cekRegistri, cekUrlHalaman, cekPort };
