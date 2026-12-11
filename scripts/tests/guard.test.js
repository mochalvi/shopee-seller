// node --test "scripts/tests/*.test.js"  (Node 24 tidak menerima folder sebagai argumen --test)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const c = require('../cdp');

const tolak = (p, m, b, q, exit = 6) => assert.throws(() => c.cekPath(p, m, b, q), e => e.exit === exit, `${m || 'GET'} ${p}`);
const lolos = (p, m, b, q) => assert.doesNotThrow(() => c.cekPath(p, m, b, q), `${m || 'GET'} ${p}`);

test('cekPath menolak tulis/bypass', () => {
  tolak('/api/x/get_list/../delete_item');                 // dot-segment
  tolak('/api/x/delete_item#/get_list');                   // fragment
  tolak('https://evil.example/api/get_list');              // origin lain
  tolak('//evil.example/api/get_list');                    // origin lain (protocol-relative)
  tolak('/api/x/del%65te_item');                           // percent-encoding di path
  tolak('/api/x/get_list?action=delete');                  // kata tulis di query
  tolak('/api/x/get_list?a=del%65te');                     // percent-encoding di query
  tolak('/api/x/get_list?a=del%2565te');                   // encode ganda
  tolak('/api/x/get_list?a=%E0%A4%A');                     // encoding rusak
  tolak('/api/x/get_list', 'GET', undefined, { op: 'hide_item' }); // opsi query ikut dicek
  tolak('/api/v3/product/hide_item', 'POST');
  tolak('/api/v3/product/get_unlist_info');
  tolak('/api/x/archive_item');
  tolak('/api/x/boost_item', 'POST');
  tolak('/api/x/bump_product');
  tolak('/api/x/reply_comment', 'POST');
  tolak('/api/x/get_withdrawal_list?x=1&do=withdraw');
  tolak('/api/x/unbind_bank');
  tolak('/api/x/transfer_balance');
  tolak('/api/x/get_payout');
  tolak('/api/v3/affiliateplatform/gql', 'POST', { query: 'mutation { setCommission }' });
  tolak('/api/v3/affiliateplatform/gql', 'POST', { query: 'query{a} mutation{b}' });
  tolak('/api/v3/affiliateplatform/gql', 'POST', { query: 'subscription { a }' });
  tolak('/api/v3/affiliateplatform/gql', 'GET', { query: 'query { a }' }); // gql GET
  tolak('/api/v3/affiliateplatform/gql?query=query%7Ba%7D');
  tolak('/api/x/toggle_status', 'POST');
  tolak('/api/marketing/v3/voucher/delete/gql', 'POST', { query: 'query{a}' }); // kata tulis di path gql
  tolak('/api/x/gql?action=delete', 'POST', { query: 'query{a}' });               // kata tulis di query gql
});

test('Tab.close membuang perintah tertunda tanpa rejection liar', async () => {
  const tab = new c.Tab({ send() {}, close() {} });
  let hasil = 'menggantung';
  tab.send('Network.getResponseBody', {}, 30).then(() => { hasil = 'resolve'; }, () => { hasil = 'reject'; });
  tab.close();
  await c.sleep(80);
  assert.equal(hasil, 'menggantung');
  assert.equal(tab.pending.size, 0);
});

test('cekPath meloloskan baca', () => {
  lolos('/api/marketing/v3/add_on_deal/list/?count=50&offset=0&status=0&sub_type=2');
  lolos('/api/marketing/v3/add_on_deal/metrics/', 'POST', {});
  lolos('/api/v3/opt/mpsku/list/v2/get_product_list?page_number=1&page_size=48&list_type=delisted');
  lolos('/api/v3/opt/mpsku/list/get_bumped_product_list');
  lolos('/api/v3/opt/mpsku/list/get_boost_info?ids=1');
  lolos('/api/mydata/v1/dashboard/traffic-sources/?start_time=0&end_time=0&period=past30days&order_type=confirmed&need_paid_ads=true');
  lolos('/api/mydata/v4/product/performance/?keyword=&order_by=confirmed_sales.desc');
  lolos('/api/marketing/v3/public/discount/list/', 'POST', { offset: 0, limit: 10 });
  lolos('/api/v3/affiliateplatform/gql', 'POST', { query: 'query { a }' });
  lolos('/api/x/search_items?keyword=diskon%2050%25');
  assert.equal(c.cekPath('/api/x/get_list', 'GET', undefined, { a: 1 }), '/api/x/get_list?a=1');
});

test('api() menolak sebelum menyentuh tab', async () => {
  await assert.rejects(c.api(null, '/api/x/get_list?action=delete'), e => e.exit === 6);
});

test('cekRespons: sesi, captcha, non-JSON, 429', () => {
  const t = (res, exit) => assert.throws(() => c.cekRespons('/api/x/get_list', res), e => e.exit === exit, JSON.stringify(res));
  t({ status: 200, redirected: true, url: 'https://seller.shopee.co.id/account/signin?next=x', json: {} }, 3);
  t({ status: 200, redirected: true, url: 'https://shopee.co.id/verify/captcha', json: {} }, 3);
  t({ status: 200, redirected: false, text: '<html>login</html>' }, 3);
  t({ status: 403, json: {} }, 3);
  t({ status: 429, retryAfter: '120', json: {} }, 5);
  assert.doesNotThrow(() => c.cekRespons('/api/x/get_list', { status: 200, redirected: false, json: { code: 0 } }));
});

test('openPage hanya host Shopee https', () => {
  const t = u => assert.throws(() => c.cekUrlHalaman(u), e => e.exit === 6, u);
  t('http://shopee.co.id/search?keyword=a');
  t('https://evil.example/');
  t('https://shopee.co.id.evil.example/');
  t('https://user@shopee.co.id/');
  t('javascript:alert(1)');
  assert.doesNotThrow(() => c.cekUrlHalaman('https://shopee.co.id/search?keyword=a'));
  assert.doesNotThrow(() => c.cekUrlHalaman('https://seller.shopee.co.id/portal/product/list/all'));
});

test('registri toko + port terlarang', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopee-reg-'));
  const old = { d: process.env.SHOPEE_DATA_DIR, f: process.env.SHOPEE_FORBIDDEN_PORTS };
  t.after(() => { process.env.SHOPEE_DATA_DIR = old.d ?? ''; if (old.d === undefined) delete process.env.SHOPEE_DATA_DIR; if (old.f === undefined) delete process.env.SHOPEE_FORBIDDEN_PORTS; else process.env.SHOPEE_FORBIDDEN_PORTS = old.f; fs.rmSync(dir, { recursive: true, force: true }); });
  process.env.SHOPEE_DATA_DIR = dir;
  const file = path.join(dir, 'toko.json');
  const A = { shop_id: 111, nama: 'Toko A' }, B = { shop_id: 222, nama: 'Toko B' };

  c.cekRegistri(9222, A);                                     // tanpa shopId: tidak dicatat
  assert.ok(!fs.existsSync(file));
  c.cekRegistri(9222, A, '111');                              // port baru + cocok: dicatat
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { 111: { port: 9222, label: 'Toko A' } });
  assert.throws(() => c.cekRegistri(9222, B), e => e.exit === 4);        // port milik toko lain
  assert.throws(() => c.cekRegistri(9222, B, '222'), e => e.exit === 4); // walau shopId cocok
  assert.throws(() => c.cekRegistri(9223, B, '111'), e => e.exit === 4); // shopId tidak cocok
  c.cekRegistri(9222, A);                                     // pemilik sah lolos
  c.cekRegistri(9223, B, '222');
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8'))[222].port, 9223);

  process.env.SHOPEE_FORBIDDEN_PORTS = '9333, 9444';
  assert.throws(() => c.cekPort(9333), e => e.exit === 4);
  await assert.rejects(c.targets(9444), e => e.exit === 4);
  assert.doesNotThrow(() => c.cekPort(9222));
});

test('IZIN: endpoint baca false-positive lolos, tulis tetap ditolak', () => {
  lolos('/api/pas/v1/topup/get_setting/', 'POST', {});
  lolos('/api/pas/v1/topup/get_auto_topup_setting/', 'POST', {});
  lolos('/api/pas/v1/topup/auto_escrow/get_setting/', 'POST', {});
  lolos('/api/pas/v1/topup/auto_escrow/get_eligibility/');
  lolos('/api/pas/v1/topup/auto_escrow/get_estimated_auto_ads_data/', 'POST', { roi_two_target: 1000000 });
  lolos('/api/pas/v1/wallet/list_free_ads_credit/', 'POST', {});
  lolos('/api/pas/v1/campaign_day/get_surge_setting/', 'POST', {});
  lolos('/api/appeal_center/v1/sc/integration/list');
  lolos('/api/appeal_center/v1/sc/appeal_ticket/list?page=1&page_size=10&appeal_module_id=101');
  // "creator" bukan "create": lolos tanpa IZIN (catatan eksplorasi keliru menganggapnya ditolak).
  lolos('/api/supply/creator/promotion/sellerCenter/taskList?reqTimestamp=1&liveAdsRefresh=0');
  lolos('/api/v3/affiliateplatform/creator/list', 'POST', {});
  lolos('/api/supply/creator/promotion/sellerCenter/rewardOverview?t=1');

  tolak('/api/pas/v1/topup/edit_auto_topup_setting/', 'POST', {});
  tolak('/api/pas/v1/topup/claim_voucher/', 'POST', {});
  tolak('/api/pas/v1/topup/auto_escrow/set_setting/', 'POST', {});
  tolak('/api/pas/v1/topup/get_setting/x/', 'POST', {});                       // bukan path persis
  tolak('/api/pas/v1/topup/get_setting/../create/', 'POST', {});               // dot-segment dinormalisasi
  tolak('/api/pas/v1/campaign_day/set_surge_setting/', 'POST', {});
  tolak('/api/pas/v1/topup/get_setting/?action=delete', 'POST', {});           // query tetap dicek
  tolak('/api/appeal_center/v1/sc/appeal_ticket/action', 'POST', {});
  tolak('/api/appeal_center/v1/sc/appeal_ticket/list', 'POST', {});            // hanya GET
  tolak('/api/appeal_center/v1/sc/appeal_ticket/list?appeal_module_id=appeal'); // nilai query tetap dicek
  tolak('/api/appeal_center/v1/sc/integration/list?x=appeal');
  tolak('/api/supply/creator/promotion/sellerCenter/createTask');
  tolak('/api/mkt/cmt/commonscene/get_auto_nomination_list', 'POST', {});      // nominat* tetap ditolak
  tolak('/api/mkt/cmt/commonscene/get_auto_nomination_toggle', 'POST', {});
  tolak('/api/v3/affiliateplatform/gql', 'POST', { query: 'mutation { a }' });
});

test('pilihTab: origin persis, bukan login/edu', () => {
  const t = url => ({ type: 'page', url });
  assert.equal(c.pilihTab([t('https://seller.shopee.co.idc/portal'), t('https://seller.shopee.co.id.evil.example/')]), undefined);
  assert.equal(c.pilihTab([t('https://seller.shopee.co.id/edu/article/1'), t('https://seller.shopee.co.id/account/signin?next=x')]), undefined);
  assert.equal(c.pilihTab([t('https://seller.shopee.co.id/edu/article/1'), t('https://seller.shopee.co.id/portal/sale?from=/edu/')]).url, 'https://seller.shopee.co.id/portal/sale?from=/edu/');
  assert.equal(c.pilihTab([{ type: 'service_worker', url: 'https://seller.shopee.co.id/sw.js' }]), undefined);
});

test('Tab: WS tertutup menolak perintah tertunda & berikutnya (exit 3)', async () => {
  const ws = { send() {}, close() {} };
  const tab = new c.Tab(ws);
  const p = tab.send('Runtime.evaluate', {}, 5000);
  ws.onclose();
  await assert.rejects(p, e => e.exit === 3);
  await assert.rejects(tab.send('Page.enable'), e => e.exit === 3);
  assert.equal(tab.pending.size, 0);
});
