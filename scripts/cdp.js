// Shopee Seller Centre access over Chrome DevTools Protocol (Edge/Chrome started with --remote-debugging-port).
// No npm deps: Node >= 22 (global fetch + WebSocket).
// Read-only by design: api() refuses paths that look like mutations. Writes are done by the user in the UI.
const fs = require('fs');
const path = require('path');

const SC = 'https://seller.shopee.co.id';
const MUTATION = /(create|update|delete|remove|submit|register|join|quit|edit|save|set_|_set|add_(?!on_)|cancel|confirm|top_?up|enable|disable|apply|upload|send|publish|activate|stop|pause|resume|nominat|enroll|bind|claim|accept|reject|appeal|toggle|switch|turn_o)/i;
const READ_HINT = /(get|list|search|query|overview|metric|dashboard|detail|trend|info|count|config|check|status|summary|history|report|performance)/i;

const sleep = ms => new Promise(r => setTimeout(r, ms));

class Tab {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = []; }
  static async attach(wsUrl) {
    const ws = new WebSocket(wsUrl);
    const t = new Tab(ws);
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && t.pending.has(d.id)) { t.pending.get(d.id)(d); t.pending.delete(d.id); }
      if (d.method) t.handlers.forEach(h => h(d));
    };
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP websocket gagal: ' + wsUrl)); });
    return t;
  }
  send(method, params = {}) {
    return new Promise(r => { const i = ++this.id; this.pending.set(i, r); this.ws.send(JSON.stringify({ id: i, method, params })); });
  }
  async eval(expr) {
    const d = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (d.result?.exceptionDetails) throw new Error('eval: ' + JSON.stringify(d.result.exceptionDetails).slice(0, 400));
    return d.result?.result?.value;
  }
  close() { try { this.ws.close(); } catch {} }
}

async function targets(port) {
  try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
  catch { throw Object.assign(new Error(`Browser tidak jalan di port ${port}. Buka Edge/Chrome dengan --remote-debugging-port=${port} (lihat references/00-onboarding.md).`), { exit: 3 }); }
}

// Attach to an existing Seller Centre tab (API calls only; never navigates it).
async function seller(port) {
  const t = (await targets(port)).find(x => x.type === 'page' && x.url.startsWith(SC) && !x.url.includes('/account/signin'));
  if (!t) {
    const signin = (await targets(port)).some(x => x.url.includes('/account/signin'));
    throw Object.assign(new Error(signin ? 'Sesi habis: halaman login Seller Centre terbuka. Minta user login dulu.' : `Tidak ada tab ${SC} di port ${port}. Minta user membuka Seller Centre.`), { exit: 3 });
  }
  return Tab.attach(t.webSocketDebuggerUrl);
}

// Same-origin fetch from inside the logged-in page. SPC_CDS is read from the cookie and never returned/logged.
async function api(tab, urlPath, { method = 'GET', body, query = {} } = {}) {
  // Parse once, same as the browser will, so the guard checks the exact path that gets fetched.
  const u0 = new URL(urlPath, SC);
  // '%' could hide a write name from the checks below (del%65te); no read endpoint needs it.
  if (u0.origin !== SC || u0.hash || u0.pathname.includes('%')) throw Object.assign(new Error(`Ditolak: ${urlPath} bukan path Seller Centre.`), { exit: 6 });
  const p = u0.pathname, path = u0.pathname + u0.search;
  const last = p.split('/').filter(Boolean).pop() || '';
  const isReadName = /^(get|list|search|query|check|fetch|batch_get)/i.test(last) || READ_HINT.test(last);
  const gql = typeof body?.query === 'string' ? body.query : '';
  const gqlQuery = last === 'gql' && /^\s*query\b/.test(gql) && !/\b(mutation|subscription)\b/i.test(gql);
  if (!gqlQuery && p.split('/').some(seg => MUTATION.test(seg))) throw Object.assign(new Error(`Ditolak: ${p} tampak seperti aksi tulis. Lakukan lewat UI dengan persetujuan user.`), { exit: 6 });
  if (method !== 'GET' && !gqlQuery && !isReadName) throw Object.assign(new Error(`Ditolak: ${method} ${p} bukan endpoint baca.`), { exit: 6 });
  const expr = `(async () => {
    const cds = (document.cookie.match(/SPC_CDS=([^;]+)/) || [])[1] || '';
    const u = new URL(${JSON.stringify(path)}, location.origin);
    Object.entries(${JSON.stringify(query)}).forEach(([k, v]) => u.searchParams.set(k, v));
    if (cds && !u.searchParams.has('SPC_CDS')) { u.searchParams.set('SPC_CDS', cds); u.searchParams.set('SPC_CDS_VER', '2'); }
    const r = await fetch(u, { method: ${JSON.stringify(method)}, credentials: 'include',
      headers: { 'content-type': 'application/json' }, body: ${body === undefined ? 'undefined' : JSON.stringify(JSON.stringify(body))} });
    const text = await r.text();
    try { return { status: r.status, json: JSON.parse(text) }; } catch { return { status: r.status, text: text.slice(0, 300) }; }
  })()`;
  const res = await tab.eval(expr);
  if (res.status === 401 || res.status === 403) throw Object.assign(new Error(`${res.status} pada ${p} (sesi habis / butuh verifikasi).`), { exit: 3 });
  return res.json ?? res;
}

async function whoami(tab) {
  const j = await api(tab, '/api/selleraccount/shop_info/');
  if (!j?.data?.shop_id) throw Object.assign(new Error('shop_info kosong: ' + JSON.stringify(j).slice(0, 200)), { exit: 3 });
  return { shop_id: j.data.shop_id, nama: j.data.name, official_shop: j.data.official_shop, region: j.data.shop_region };
}

// Refuse to run against the wrong shop (two shops in two browser profiles is common).
async function guard(tab, expectedShopId) {
  const me = await whoami(tab);
  if (expectedShopId && String(me.shop_id) !== String(expectedShopId))
    throw Object.assign(new Error(`shop_id tidak cocok: login sebagai ${me.shop_id} (${me.nama}), diharapkan ${expectedShopId}.`), { exit: 4 });
  return me;
}

// Open a URL in a NEW tab, wait, return visible text + captured JSON responses whose URL matches `capture`. Read-only: no clicks.
async function openPage(port, url, { wait = 7000, capture = null, maxChars = 20000 } = {}) {
  const meta = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const tab = await Tab.attach(meta.webSocketDebuggerUrl);
  const hits = new Map(), bodies = [];
  tab.handlers.push(d => {
    if (d.method === 'Network.responseReceived' && capture && capture.test(d.params.response.url)) hits.set(d.params.requestId, d.params.response.url);
    if (d.method === 'Network.loadingFinished' && hits.has(d.params.requestId)) {
      const u = hits.get(d.params.requestId);
      tab.send('Network.getResponseBody', { requestId: d.params.requestId }).then(r => {
        try { bodies.push({ url: u, json: JSON.parse(r.result.body) }); } catch {}
      });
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
  } finally { tab.close(); await fetch(`http://127.0.0.1:${port}/json/close/${meta.id}`).catch(() => {}); }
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

module.exports = { SC, Tab, targets, seller, api, whoami, guard, openPage, dataDir, args, sleep, main, MUTATION };
