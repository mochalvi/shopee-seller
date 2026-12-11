**Language:** English · [Bahasa Indonesia](README.id.md)

# shopee-seller — Claude Code skill for Shopee Indonesia sellers

A [Claude Code](https://docs.claude.com/en/docs/claude-code) skill that turns Claude into a **growth consultant and Shopee Seller Centre operator**. The skill analyzes your shop and products, calculates selling prices from a net profit target, judges whether a promotion or campaign is still profitable, monitors account health (Star, penalty points, chat), and compares your prices with competitors.

Focus: **increase sales by using Shopee's features, promotions, programs, and subsidies, without eroding margin or putting the account at risk.**

> This skill is not affiliated with Shopee. Shopee's fees and rules change often; every figure in this skill carries a date and a source. Always verify in Seller Centre before any decision that involves money.

---

## Table of contents

1. [What it can do](#what-it-can-do)
2. [How it works & safety](#how-it-works--safety)
3. [Requirements](#requirements)
4. [Installation](#installation)
5. [Setting up the browser](#setting-up-the-browser)
6. [Getting started: first shop analysis](#getting-started-first-shop-analysis)
7. [Example prompts to Claude](#example-prompts-to-claude)
8. [Scripts](#scripts)
9. [Shop profile & price targets](#shop-profile--price-targets)
10. [Price formula](#price-formula)
11. [Knowledge base](#knowledge-base)
12. [Folder structure](#folder-structure)
13. [Updating fees](#updating-fees)
14. [Multiple shops](#multiple-shops)
15. [Common problems](#common-problems)
16. [Limitations](#limitations)
17. [Contributing](#contributing)

---

## What it can do

| Area | Examples |
|---|---|
| **Shop analysis** | Sales, orders, buyers, visitors, and conversion for 7 and 30 days; sales sources (search, live, video, affiliate, ads); every product with stock, conversion, photo/video count, and title issues |
| **Price & margin** | Minimum selling price from a net target per pcs; net per pcs from the current price; a **LANJUT / TAHAN / TOLAK** verdict (go / hold / reject) for discounts, vouchers, and campaign prices |
| **Shopee fees** | Admin fee per category, Gratis Ongkir XTRA (free-shipping program) groups A–H (regular/special size, including the Rp cap per pcs), Promo XTRA (fee-based promo program)/XTRA+, Live/Video XTRA, the Rp1.250 processing fee per order, PPh 22 (income tax withholding), the 50% UMK (micro/small business) incentive |
| **Promotions & campaigns** | Rules and stacking for vouchers, Paket Diskon (bundle discount), Kombo Hemat (combo deal), Flash Sale Toko (shop flash sale), Promo Ongkir (shipping promo), Koin (Shopee coins); big campaigns (double dates, payday), VIP, Patungan Biaya Voucher (voucher cost sharing, Co-Fund), Serbu Rabu (Wednesday sale campaign), Garansi Harga Terbaik (best price guarantee), Nominasi Pintar (smart nomination), along with their nomination deadlines |
| **Feature classification** | ~150 Seller Centre features labeled GRATIS / DISKON-PENJUAL / POTONGAN-BIAYA-LAYANAN / SUBSIDI-SHOPEE / KOMISI / BERBAYAR / INFO (free / seller discount / service-fee deduction / Shopee subsidy / commission / paid / info) |
| **Ads, affiliate, content** | Ad types, break-even ROAS, balance top-up risk, Iklan Eksternal (external ads), Affiliate (AMS), Live & Video incentives |
| **Account health** | Star/Star+/Mall requirements, penalty points, weekly evaluation schedule, chat response, handling time, appeals |
| **Listing & SEO** | Search ranking factors, title and photo rules, Standar Produk Shopee (Shopee Product Standard, SSP), Optimasi AI (AI optimization) |
| **Competitors** | Per-keyword scan: price per unit (bundles normalized), price percentiles, shop type, your listing's position |
| **Strategy** | Lever order (free → subsidy → commission → paid), diagnosis tree, 72-hour / 7 / 30 / 90-day plans, campaign checklist from D-30 to D+7, per-category playbooks |
| **Work rhythm** | Reminder and report schedule (daily, weekly, monthly, per campaign) with HIJAU/KUNING/MERAH (green/yellow/red) thresholds |
| **Reports & next actions** | `laporan.js` runs the read-only collectors and writes daily/weekly/monthly reports; `next-actions.js` ranks actions (red first, then health > stock > margin > free > subsidy > commission > paid) |
| **Operations & finance** | Ship-by / auto-cancel deadlines, returns, report exports; payout reconciliation against the fee formula, Edu Hub fee-article monitoring, program free trials |

## How it works & safety

- Scripts read Seller Centre **through a browser you have already logged in** (Edge/Chrome with the Chrome DevTools Protocol). The skill does not store passwords and does not use any paid official API.
- **Read-only.** `scripts/cdp.js` rejects endpoints that look like write actions (create/update/delete/submit/register/top up, etc.). Changes to the shop, such as prices, vouchers, campaign registration, or broadcasts, are made by you. Claude may only make them in the UI **after you approve that specific action**.
- **Never** fills in passwords, OTPs, captchas, or bank details. If a login or captcha page appears, the skill stops and asks you to complete it.
- **Matched by shop_id**, not shop name, so shops are not mixed up.
- **Shop data never goes into the skill folder.** Profiles, profit targets, snapshots, and reports are stored in `./shopee-data/` in your working folder.

## Requirements

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- Node.js **≥ 22** (uses the built-in `fetch` and `WebSocket`; no `npm install` needed)
- Microsoft Edge or Google Chrome
- A Shopee Seller Indonesia account (seller.shopee.co.id)

## Installation

Per project (recommended; data is stored in that project):

```bash
cd <folder-project-kamu>
git clone https://github.com/mochalvi/shopee-seller .claude/skills/shopee-seller
```

Or globally, for all projects:

```bash
git clone https://github.com/mochalvi/shopee-seller ~/.claude/skills/shopee-seller
```

Add to your project's `.gitignore`:

```
shopee-data/
.edge-profiles/
```

Check the installation:

```bash
node --test ".claude/skills/shopee-seller/scripts/tests/*.test.js" .claude/skills/shopee-seller/scripts/test.js
```

## Setting up the browser

Open the browser with a dedicated profile and a debugging port. One shop = one profile = one port.

Windows (PowerShell):

```powershell
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
Start-Process $edge -ArgumentList '--user-data-dir="C:\shopee\.edge-profiles\toko1"','--remote-debugging-port=9222','--disk-cache-size=104857600','--no-first-run','https://seller.shopee.co.id/'
```

macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$HOME/.shopee-profiles/toko1" --remote-debugging-port=9222 --disk-cache-size=104857600 https://seller.shopee.co.id/
```

Log in in that window (including OTP/captcha). The login is saved in the profile, so usually once is enough. Check that the browser is ready:

```bash
curl http://127.0.0.1:9222/json/version
```

> The debugging port gives full access to that browser. Use a Shopee-only profile and do not expose the port to the network.

## Getting started: first shop analysis

In Claude Code, just ask:

> *analyze my Shopee shop, browser on port 9222*

The skill always starts with a **shop analysis** (rule 0 in `SKILL.md`). Steps:

1. `analisa-toko.js` reads the shop and writes `shopee-data/<shop_id>/profil.json`, a snapshot, and a report.
2. Claude asks for the **net target per pcs** (COGS + profit), the **COGS per pcs** (`hpp`, needed for ad break-even), and the minimum purchase quantity for the main products, confirms the **shop type** (Mall / Star+ / Star / Non-Star), then saves them in `profil.json`.
3. Claude reports the shop type and **shop stage**, the shop status, MERAH (red) findings (deadlines today, penalty/Star risk, zero stock, prices below target), the 3 quickest opportunities, the position against competitors, and questions you need to answer.

Details: [references/00-onboarding.md](references/00-onboarding.md).

**No shop yet?** Just ask (for example *"I want to start selling on Shopee"*): Claude consults from [references/toko-baru.md](references/toko-baru.md) §2 without a browser or analysis. **New shop with few or no orders:** the analysis still runs; the report shows `Tahap toko: nol/awal/tumbuh` (stage: zero/early/growing) and advice follows the 0 → 10 → 100 order playbook in `toko-baru.md`. An older shop with < 10 orders per 30 days is stage `sepi` (quiet): treated as a sales drop, with all alarms on.

## Example prompts to Claude

Claude replies in the language you write in (for example English or Indonesian).

- "What selling price for 2-liter cooking oil gives me a net of Rp40.000?"
- "If I join the 5% voucher in 12.12, am I still profitable?"
- "Which features are free to use for increasing sales?"
- "Why did visitors drop this week?"
- "Check competitors for 'susu UHT 189ml' and 'mi instan goreng isi 5'."
- "What should I do before 1.1?"
- "Is my Star status safe?"
- "Make a 30-day plan with no ad budget."

## Scripts

Run from the project folder. `S=.claude/skills/shopee-seller`. Every script prints its full options with `--help`. All collectors are read-only, require `--port <p> --shop <shop_id>`, pause ≥ 3 s between requests, strip buyer data, and save to `shopee-data/<shop_id>/<area>/<date>.json`; most subcommands accept `--file <snapshot>` (re-evaluate without a browser) and `--json`.

| Script | Purpose | Subcommands |
|---|---|---|
| `laporan.js` | Recurring reports: light collectors + prioritized actions + agenda | `harian` · `mingguan` · `bulanan` · `agenda` · `--offline` |
| `next-actions.js` | Offline rule engine: latest snapshots → ranked actions | `--shop <id> [--maks 5]` |
| `analisa-toko.js` | Shop analysis (first task, then weekly) | `--port <p> --shop <id>` · `--dari-snapshot <file>` |
| `harga.js` | Price from net target, net from price, verdict, tiers, discount room, promo stacking, break-even ROAS, segment comparison | see below |
| `promo-cek.js` | Check a promo tool before setting it up | `voucher` · `paket` · `ongkir` · `free-trial` · `chat-recovery` |
| `price-ledger.js` | Daily price ledger per variation → lowest 7/14/30-day reference prices for campaigns | `bangun` · `lihat` · `dampak` |
| `kampanye.js` | Campaigns & subsidies (nomination stays with you) | `kolektor` · `tenggat` · `guard` · `pola` · `ght` · `nominasi-pintar` · `fs-slots` |
| `kesehatan.js` | Account health, Star/Star+, penalty points, chat, ratings | `snapshot` · `star` · `chat` · `rating` · `pulih` |
| `operasional.js` | Orders: ship-by/auto-cancel deadlines, returns, export history, Multi-Warehouse / Fulfilled by Shopee + stock per location | `tenggat-kirim [--multi-gudang]` · `retur` · `ekspor` · `gudang` |
| `insight.js` | KPIs, product diagnosis, keywords, promo-tool audit, broadcast, review prizes, daily alarm | `kpi` · `diagnosis` · `kata-kunci` · `promo-audit` · `broadcast` · `review-prize` · `alarm` |
| `iklan.js` | Shopee Ads: snapshot, **top-up preflight**, break-even, change guard, budget, Hemat GOX, weekly | `snapshot` · `preflight` · `bep [--shop <id>]` (break-even for all products from `hpp` in the profile) · `ubah` · `modal` · `hemat-gox` · `mingguan` |
| `affiliate.js` | Affiliate (AMS) commission math, status, conversions, Live/Video content | `komisi` · `status` · `konversi` · `konten` |
| `keuangan.js` | Payout reconciliation, fee-article monitoring, programs & free trials | `rekon` · `tarif-sync` · `program` |
| `pesaing.js` | Competitor scan per keyword | see below |
| `cdp.js`, `lib-kolektor.js`, `lib-analisa.js`, `fees.js` | Libraries: connection + read-only guard, collector framework & API units, analysis scoring, fee engine | — |

### `analisa-toko.js` — shop analysis (first and routine task)

```bash
node $S/scripts/analisa-toko.js --port 9222 [--shop <shop_id>]
```

Collects:

- shop identity
- account health (penalty points, chat response, rating, handling time, Star status)
- 30-day trend and 7 days vs the previous 7 days
- sales sources
- all products and variations, with category, stock, special size, photos/video, and 30-day performance
- active programs (GOX, Promo XTRA, etc.)
- active shop promotions
- ad balance
- orders to ship
- campaign nomination deadlines

Then writes:

| File | Contents |
|---|---|
| `shopee-data/<id>/laporan/analisa-<tanggal>.md` | Report with MERAH/KUNING (red/yellow) findings |
| `shopee-data/<id>/profil.json` | Shop profile + products. Your `target`/`qty` values are not overwritten |
| `shopee-data/<id>/snapshots/<tanggal>.json` | Raw data for comparison |

Business Insights data is only complete after about 09:00 WIB (Western Indonesia Time).

### `harga.js` — price calculator & promo verdict (offline)

```bash
# harga dari target
node $S/scripts/harga.js --kategori "Makanan & Minuman > Susu UHT" --gox --promo-xtra --qty 2 --target 10000
# bersih dari harga + diskon/voucher -> verdict
node $S/scripts/harga.js --kategori "Makanan & Minuman > Minyak" --gox --promo-xtra --qty 1 --target 40000 --harga 52999 --diskon-pct 5
# ukuran khusus, persen admin manual
node $S/scripts/harga.js --admin 9 --gox-grup F --ukuran khusus --gox --qty 1 --target 114000 --harga 149699
# semua produk di profil
node $S/scripts/harga.js --profil shopee-data/<id>/profil.json
```

(The comments in the block above say, in order: price from target; net from price + discount/voucher -> verdict; special size, manual admin percentage; all products in the profile.)

| Option | Meaning |
|---|---|
| `--kategori "A > B > C"` or `--admin <persen>` | Admin fee percentage (the category is mapped via `data/tarif.json`) |
| `--gox`, `--gox-grup A..H`, `--ukuran biasa\|khusus` | Gratis Ongkir XTRA (`biasa` = regular size, `khusus` = special size) |
| `--promo-xtra` / `--promo-xtra-plus` | Promo XTRA program |
| `--kanal live\|video` | Order from Live/Video XTRA |
| `--pph22`, `--umk`, `--iklan-gox`, `--mall` | PPh 22 0,5%; 50% admin fee for UMK; GOX rate for ad users; Mall payment fee |
| `--qty`, `--target`, `--harga` | Minimum purchase per order, net target per pcs, selling price |
| `--diskon <Rp/pcs>` / `--diskon-pct <persen>` / `--voucher <Rp/pesanan>` | Deductions paid by the seller (discount per pcs, discount percent, voucher per order) |
| `--toleransi <persen>` | TAHAN threshold (default 5%) |
| `--json` | JSON output (profile mode) |

Verdict: **LANJUT** (go) if net ≥ target · **TAHAN** (hold) if below target but still within tolerance (you decide) · **TOLAK** (reject) if worse than that.

### `pesaing.js` — competitor scan

```bash
node $S/scripts/pesaing.js --port 9222 --keywords "minyak goreng 2 liter;susu uht 189ml" [--sort sales|relevancy] [--harga-kita 52999]
```

The script opens the buyer search page in a new tab and records about 60 listings per keyword: shop, shop type (Official/Star+/Star/regular), price, package contents and price per unit, monthly units sold, rating, location, labels, and whether it is your listing. Results are appended to `shopee-data/<id>/pesaing/<tanggal>.csv`, along with a percentile summary. `--harga-kita` is your own price for comparison. Pause between runs and do not scan too many keywords at once. If a captcha appears, the script stops.

### `cdp.js` — library

Used by the other scripts and also usable for ad-hoc scripts:

```js
const c = require('./.claude/skills/shopee-seller/scripts/cdp');
c.main(async () => {
  const tab = await c.seller(9222);              // tab Seller Centre yang sudah login
  await c.guard(tab, 123456789);                 // tolak bila shop_id beda
  const j = await c.api(tab, '/api/accounthealth/v1/sc/shops/overview');
  console.log(j); tab.close();
});
```

(Code comments: `seller()` returns the logged-in Seller Centre tab; `guard()` rejects if the shop_id differs.)

`api()` adds `SPC_CDS` from the cookie, supports POST for read endpoints, and rejects write endpoints. The list of endpoints is in [references/api-endpoints.md](references/api-endpoints.md). These endpoints are internal and unofficial, so they can change at any time.

### `test.js`

```bash
node --test "$S/scripts/tests/*.test.js" $S/scripts/test.js
```

Offline tests with synthetic data only.

### Exit codes

`0` OK · `1` error · `2` there are findings/verdicts that need attention · `3` browser/session/captcha · `4` shop_id mismatch / forbidden port · `5` rate limit (429) · `6` write endpoint rejected. On 3 or 5, stop and do not retry in a loop.

## Shop profile & price targets

`shopee-data/<shop_id>/profil.json` (shortened example):

```json
{
  "shop_id": 123456789,
  "nama": "Toko Contoh",
  "port": 9222,
  "tipe_toko": "Star",
  "program": { "gox": true, "promo_xtra": true, "promo_xtra_plus": false, "pph22": false, "umk": false, "iklan_gox": false, "mall": false },
  "produk": [
    { "item_id": 111, "model_id": 222, "nama": "Minyak Goreng 2 L", "harga": 52999,
      "kategori": "Makanan & Minuman > Kebutuhan Memasak > Minyak", "ukuran": "biasa",
      "admin": null, "gox_grup": null, "qty": 1, "target": 40000, "hpp": 36000 }
  ]
}
```

- `target` = the **net amount per pcs** you want to receive (COGS + profit). You fill this in.
- `qty` = minimum purchase per order. The Rp1.250 processing fee is divided across this qty.
- `hpp` = COGS per pcs including packaging (a number or text such as `"13.000"`). Needed for ad break-even (`iklan.js bep --shop <id>`); without a valid `hpp` the top-up preflight always blocks. A row `{ "item_id": 111, "hpp": 36000 }` without `model_id` applies to every variation of that product.
- `tipe_toko` = `Mall` / `Star+` / `Star` / `Non-Star`. The API can only raise the type to Mall and never lowers what you entered; Star+ is not readable from the API, so enter it yourself. Mall shops also set `"mall_sejak": "YYYY-MM-DD"` (start of Mall status, for the 60-day Mall monitoring rubric) and get no Star advice.
- One warehouse is the default. If you ship from several warehouses, run `operasional.js gudang`; when Multi-Warehouse is active, deadlines are split per warehouse (`tenggat-kirim --multi-gudang`).
- `admin`/`gox_grup` only need to be filled in if the category is not yet mapped in `data/tarif.json`.
- Set `program.pph22` to `true` if PPh 22 is still being withheld (the Surat Pernyataan Omzet, the turnover statement letter, has not been uploaded).

## Price formula

```
Σ%        = admin% + GOX% + Promo XTRA% (+ program lain)
harga/pcs = ceil_100( (target_bersih + 1.250 / qty) / (1 − Σ%) ) − 1      → berakhiran ...99
bersih    = (harga − diskon − voucher/qty) − Σ biaya% (dengan batas Rp per pcs) − 1.250/qty
```

Glossary for the block above: `program lain` = other programs; `harga` = price; `target_bersih` / `bersih` = net target / net; `berakhiran ...99` = ends in ...99; `diskon` = discount; `biaya` = fees; `dengan batas Rp per pcs` = with the Rp cap per pcs. `ceil_100` rounds up to the next multiple of 100.

Fees are calculated on the price **after** the discount/voucher paid by the seller. GOX and Promo XTRA have an Rp cap per pcs, so the script searches for the lowest price step by step instead of relying only on the closed-form formula. Full explanation and examples are in [references/biaya.md](references/biaya.md).

## Knowledge base

The reference files are written in Indonesian.

| File | Contents |
|---|---|
| [00-onboarding.md](references/00-onboarding.md) | First analysis steps |
| [toko-baru.md](references/toko-baru.md) | Prospective sellers & new shops: stages, 0 → 10 → 100 orders, first ads |
| [klasifikasi-fitur.md](references/klasifikasi-fitur.md) | ~150 Seller Centre features: fee label, who pays, purpose |
| [biaya.md](references/biaya.md) | All fee components, price formula, examples |
| [alat-promo.md](references/alat-promo.md) | Self-serve promo tools, stacking rules, margin traps |
| [kampanye-subsidi.md](references/kampanye-subsidi.md) | Big campaigns, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, UMK, calendar |
| [iklan.md](references/iklan.md) | Shopee Ads types, budgets, learning phase, top-up preflight, change guard |
| [iklan-affiliate-konten.md](references/iklan-affiliate-konten.md) | Ads, break-even ROAS, affiliate, live & video |
| [kesehatan-akun.md](references/kesehatan-akun.md) | Star/Star+/Mall, penalties, metrics, appeals |
| [seo-listing.md](references/seo-listing.md) | Search ranking, titles, photos, SSP, Optimasi AI |
| [operasional.md](references/operasional.md) | Packing, cut-off, pickup, returns, stock |
| [edit-produk-ui.md](references/edit-produk-ui.md) | Editing price/variations/photos via the UI form (with per-item approval) |
| [strategi.md](references/strategi.md) | Consulting framework & 72-hour/7/30/90-day plans |
| [kategori.md](references/kategori.md) | Per-category playbooks |
| [analisa-pesaing.md](references/analisa-pesaing.md) | Competitor analysis method |
| [ritme-kerja.md](references/ritme-kerja.md) | Recurring reminders & reports |
| [api-endpoints.md](references/api-endpoints.md) | Seller Centre endpoint registry |
| [sumber.md](references/sumber.md) | ~120 Shopee Edukasi Penjual (seller education) articles + how to update |

Every fact lists its source (Shopee edu article number) and date. The **[cek]** (check) mark means the fact is not yet verified or its sources conflict.

## Folder structure

```
shopee-seller/
├─ SKILL.md            instruksi utama untuk Claude
├─ README.md
├─ data/tarif.json     tarif biaya yang dipakai skrip
├─ references/         basis pengetahuan (17 file)
└─ scripts/
   ├─ laporan.js        laporan harian/mingguan/bulanan + agenda
   ├─ next-actions.js   mesin aturan aksi prioritas (offline)
   ├─ analisa-toko.js   analisa toko (tugas pertama)
   ├─ harga.js          kalkulator harga & verdict
   ├─ promo-cek.js      cek alat promo
   ├─ price-ledger.js   ledger harga (patokan kampanye)
   ├─ kampanye.js  kesehatan.js  operasional.js  insight.js
   ├─ iklan.js  affiliate.js  keuangan.js  pesaing.js
   ├─ fees.js           mesin biaya (fungsi murni)
   ├─ cdp.js            akses browser baca-saja
   ├─ lib-kolektor.js   kerangka kolektor + satuan API
   ├─ lib-analisa.js    penilaian analisa (fungsi murni)
   └─ test.js + tests/  uji offline (data sintetis)
```

(Annotations above: `SKILL.md` = main instructions for Claude; `data/tarif.json` = fee rates used by the scripts; `references/` = knowledge base (17 files); `fees.js` = fee engine (pure functions); `cdp.js` = read-only browser access. `README.id.md` is the Indonesian version of this README.)

Runtime data (outside the skill):

```
<project>/shopee-data/<shop_id>/
├─ profil.json
├─ snapshots/<tanggal>.json
├─ <area>/<tanggal>.json      kesehatan, chat, rating, kampanye, iklan, affiliate, insight, keuangan, operasional, ...
├─ ledger/harga.json
├─ laporan/                   analisa-<tanggal>.md, laporan harian/mingguan/bulanan
└─ pesaing/<tanggal>.csv
```

(`<tanggal>` = date.) The location can be changed with the `SHOPEE_DATA_DIR` env variable.

## Updating fees

When Shopee changes its fees:

1. Open the articles in [references/sumber.md](references/sumber.md) (fee summary, admin fee per category, GOX, Promo XTRA).
2. Update `data/tarif.json` (percentage, `cap`, `as_of`, `sumber`) and [references/biaya.md](references/biaya.md).
3. Run the tests (see `test.js` above) and adjust them if their reference figures changed.

`keuangan.js tarif-sync` watches the fee articles and proposes changes; `keuangan.js rekon` compares real payouts with the formula. `tarif.json` maps admin fees for all Shopee categories by full category path; for a new or unmapped category, fill in `admin`/`gox_grup` in the profile or pass `--admin`.

## Multiple shops

- One browser profile and one port per shop (e.g. 9222, 9223).
- Always run with `--shop <shop_id>`; the script stops with exit 4 if a different shop is logged in.
- Each shop's data is kept separate in `shopee-data/<shop_id>/`.
- [references/strategi.md](references/strategi.md) contains anti-cannibalization rules for two shops owned by the same owner.

## Common problems

| Symptom | Cause / fix |
|---|---|
| `Browser tidak jalan di port ...` (browser not running on port ...) | The browser was not opened with `--remote-debugging-port`, or it has been closed |
| `Sesi habis` (session expired) / exit 3 | Log in again in that browser window |
| `code 60001` / empty sales data | Business Insights is not ready yet; run after about 09:00 WIB |
| `403 csrf` | The `SPC_CDS` cookie is missing (not logged in) |
| `Persen admin tidak diketahui` (admin percentage unknown) | The category path is new or misspelled; use the full path from Seller Centre, or fill in `admin` and `gox_grup` in the profile |
| Competitor scan returns 0 items | Captcha or login page on shopee.co.id; resolve it in the browser, then retry |

## Limitations

- Seller Centre endpoints are internal and unofficial; they can change without notice.
- Package contents in the competitor scan are guessed from the title (`isi N`, `xN`, `N pcs`), so check manually before deciding on a price.
- Extra packaging costs and shipping paid by the seller are not included in the price verdict (put them in your net target); ad cost is handled separately (`harga.js --roas`, `iklan.js bep`).
- Category fee data and program rules change often; dated facts older than 30 days or marked [cek] must be re-checked.
- Shopee Indonesia only.

## Contributing

Fee corrections, new category mappings, endpoints, and fact corrections are welcome. Include the source (Shopee edu article URL + date) and run the tests. **Never** include shop data, cookies, shop_id values, or COGS in a commit.
