**Language:** English · [Bahasa Indonesia](README.id.md)

# shopee-seller — Claude Code skill for Shopee Indonesia sellers

A [Claude Code](https://docs.claude.com/en/docs/claude-code) skill that turns Claude into a **growth consultant and Shopee Seller Centre operator**. It analyzes your shop and products, calculates selling prices from a net profit target, judges whether a promotion or campaign is still profitable, watches account health (Star, penalty points, chat, ratings), ship-by deadlines and returns, and compares your prices with competitors.

Goal: **grow sales with Shopee's own features, promotions, programs, and subsidies, without eroding margin or putting the account at risk.**

> This skill is not affiliated with Shopee. Shopee's fees and rules change often; every figure in this skill carries a date and a source. Always verify in Seller Centre before any decision that involves money.

---

## Table of contents

1. [Who it is for](#who-it-is-for)
2. [What it can do](#what-it-can-do)
3. [Two ways to run it: with or without a browser](#two-ways-to-run-it-with-or-without-a-browser)
4. [Safety](#safety)
5. [Requirements](#requirements)
6. [Installation](#installation)
7. [Setting up the browser (optional)](#setting-up-the-browser-optional)
8. [Getting started](#getting-started)
9. [Example prompts](#example-prompts)
10. [Scripts](#scripts)
11. [Shop profile & price targets](#shop-profile--price-targets)
12. [Price formula](#price-formula)
13. [Knowledge base (Indonesian)](#knowledge-base-indonesian)
14. [Folder structure & data location](#folder-structure--data-location)
15. [Updating fees](#updating-fees)
16. [Multiple shops](#multiple-shops)
17. [Running the tests](#running-the-tests)
18. [Common problems](#common-problems)
19. [Limitations & the [cek] mark](#limitations--the-cek-mark)
20. [Contributing](#contributing)

---

## Who it is for

| Seller | What the skill does differently |
|---|---|
| **Non-Star** shops | Fee math without Promo XTRA unless you joined it; path to Star (requirements, weekly evaluation) |
| **Star / Star+** shops | Star/Star+ requirement checks, penalty points, Promo XTRA / VIP-dependent advice. Star+ is not readable from the API, so you confirm it in the profile |
| **Mall** (official) shops | Mall payment fee and Mall monitoring rubric (`mall_sejak`); **no Star/Star+ advice** |
| **New shops** (0–100 orders) | The analysis reports a *shop stage* (`nol` / `awal` / `tumbuh`); advice follows the 0 → 10 → 100 orders playbook, Star-volume alarms are informational only, and paid ads wait until the prerequisites are met |
| **Prospective sellers** (no shop yet, no browser) | Pure consultation from `references/toko-baru.md`: category choice, pricing with assumptions, first listings. No scripts that need a login |
| **Multi-warehouse / Fulfilled by Shopee** | Stock per location (SKUs empty in one warehouse), ship-by deadlines split per warehouse, Fulfilled-by-Shopee orders not counted against your team |
| **Several shops, one owner** | One browser profile + port per shop, everything matched by `shop_id`, anti-cannibalization rules |

All categories are supported: `data/tarif.json` maps the admin fee for every Shopee Indonesia category path.

## What it can do

| Area | Examples |
|---|---|
| **Shop analysis** | Sales, orders, buyers, visitors, conversion for 7 and 30 days; sales sources (search, live, video, affiliate, ads); every product with stock, conversion, photo/video count, and title issues; shop type and shop stage |
| **Sales-drop diagnosis** | Diagnosis tree: health and deadlines first, then KPIs, product diagnosis, price ledger, promotions (expired vouchers), fees, ratings, competitors; zero-stock products × 30-day sales |
| **Price & margin** | Minimum price from a net target per pcs; net per pcs from the current price; **LANJUT / TAHAN / TOLAK** (go / hold / reject) verdicts for discounts, vouchers, campaign prices; tiered/wholesale prices; bulk price change (`--turun-pct`) with the SKUs that fall below target |
| **Shopee fees** | Admin fee per category, Gratis Ongkir XTRA (free-shipping program) groups A–H incl. the Rp cap per pcs and special sizes, Promo XTRA / XTRA+, Live/Video XTRA, Rp1.250 processing fee per order, PPh 22, the 50% UMK incentive, Mall payment fee |
| **Promotions & campaigns** | Vouchers (worst case per SKU, min. spend vs AOV, one seller voucher per checkout), Paket Diskon, Kombo Hemat, Flash Sale (Shopee `low14` vs shop `low7` reference prices), Promo Ongkir, Koin; big campaigns, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, Nominasi Pintar; nomination deadlines and a per-SKU campaign guard that flags **TIDAK BISA DIBATALKAN** (cannot be undone) sessions |
| **Feature classification** | ~150 Seller Centre features labeled GRATIS / DISKON-PENJUAL / POTONGAN-BIAYA-LAYANAN / SUBSIDI-SHOPEE / KOMISI / BERBAYAR / INFO (free / seller discount / service-fee deduction / Shopee subsidy / commission / paid / info) |
| **Ads, affiliate, content** | Break-even ROAS from your COGS, **top-up preflight** (a top-up can revive old "running" campaigns), learning-phase change guard, budget, Hemat GOX; Affiliate (AMS) commission after vouchers; Live & Video |
| **Account health** | Star/Star+/Mall requirements, penalty points (campaign advice frozen at ≥ 3 points), weekly evaluation, chat response and recovery, ratings, appeals |
| **Operations** | Ship-by / auto-cancel deadlines (late = MERAH, counted in LSR), Instant orders, returns grouped by exact reason/product with dominant root cause, report exports, Multi-Warehouse stock |
| **Finance** | Payout reconciliation against the fee formula, Edu Hub fee-article monitoring, program free trials |
| **Listing & SEO** | Ranking factors, title/photo rules, Standar Produk Shopee, Optimasi AI, keywords |
| **Competitors** | Per-keyword scan: price per unit (bundles normalized), percentiles, shop type, your position |
| **Reports & next actions** | `laporan.js` daily/weekly/monthly reports + agenda; `next-actions.js` ranks actions: MERAH (red) first, then health > stock > margin > free > subsidy > commission > paid, each with fee label, value, Seller Centre menu, script, and whether your approval is needed |

## Two ways to run it: with or without a browser

| Mode | When | How it reads data |
|---|---|---|
| **Browser (CDP)** | You have a shop and can log in to Seller Centre | Scripts talk to an Edge/Chrome window you logged in yourself, via the Chrome DevTools Protocol (`--port <p> --shop <shop_id>`). Collectors save snapshots to `shopee-data/<shop_id>/<area>/<date>.json` |
| **Without a browser** | No browser, you declined browser access, or you are not a seller yet | **Snapshots:** almost every subcommand accepts `--file <snapshot>`; `analisa-toko.js --dari-snapshot <file>` rebuilds the analysis from a snapshot ≤ 7 days old; `laporan.js --offline` and `next-actions.js` use only saved snapshots. **No data at all:** `harga.js` / `promo-cek.js` compute with clearly stated assumptions and conditional advice ("if your shop is Star + GOX, then …"). **Prospective seller:** consultation only |

Answers built from snapshots always state the snapshot date. Set `SHOPEE_DATA_DIR` to read data from another folder.

## Safety

- **Read-only.** `scripts/cdp.js` rejects endpoints that look like write actions (create/update/delete/submit/register/top up, …; exit 6). Every write action (vouchers, prices, campaign nomination, top-ups, broadcasts, chat replies, archiving) is done by you in the UI, or by Claude in the UI **only after you approve that specific action** (shop_id, item, old → new value). Irreversible actions are named explicitly.
- **Never** fills in passwords, OTPs, captchas, or bank details, and never changes security settings. On a login, captcha, or 429 page, the skill stops and asks you.
- **Matched by shop_id**, not shop name (exit 4 on mismatch).
- **Margin first:** no discount/voucher/nomination advice without net per pcs after every deduction.
- Collectors pause ≥ 3 s between requests and strip buyer data (names, phones, addresses).
- **Shop data never goes into the skill folder.** Profiles, targets, COGS, snapshots, and reports stay in `./shopee-data/`.
- The debugging port gives full control of that browser: use a Shopee-only profile and never expose the port to the network.

## Requirements

- [Claude Code](https://docs.claude.com/en/docs/claude-code)
- Node.js **≥ 22** (built-in `fetch` and `WebSocket`; no `npm install`)
- Browser mode only: Microsoft Edge or Google Chrome and a Shopee Seller Indonesia account (seller.shopee.co.id)

## Installation

Per project (recommended; data is stored in that project):

```bash
cd <your-project-folder>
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

Check the installation with the tests (see [Running the tests](#running-the-tests)).

## Setting up the browser (optional)

One shop = one browser profile = one debugging port.

Windows (PowerShell):

```powershell
$edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
Start-Process $edge -ArgumentList '--user-data-dir="C:\shopee\.edge-profiles\toko1"','--remote-debugging-port=9222','--disk-cache-size=104857600','--no-first-run','https://seller.shopee.co.id/'
```

macOS:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --user-data-dir="$HOME/.shopee-profiles/toko1" --remote-debugging-port=9222 --disk-cache-size=104857600 https://seller.shopee.co.id/
```

Log in in that window yourself (including OTP/captcha); the login stays in the profile. Check: `curl http://127.0.0.1:9222/json/version`.

## Getting started

Ask Claude: *"analyze my Shopee shop, browser on port 9222"*.

The skill always **analyzes first, then advises** (rule 0 in `SKILL.md`):

1. `analisa-toko.js` reads the shop and writes `shopee-data/<shop_id>/profil.json`, a snapshot, and `laporan/analisa-<date>.md`.
2. Claude asks for the **net target per pcs**, the **COGS per pcs** (`hpp`, needed for ad break-even), and the minimum purchase quantity of the main products, and confirms the **shop type** (Mall / Star+ / Star / Non-Star).
3. Claude reports the shop type and stage, MERAH findings (deadlines today, penalty/Star risk, zero stock, prices below target), the 3 quickest opportunities, the position against competitors, and open questions.

Without a browser, the same rule is met by `analisa-toko.js --dari-snapshot <snapshot ≤ 7 days>`. Prospective sellers skip the analysis entirely. Details: [references/00-onboarding.md](references/00-onboarding.md).

## Example prompts

These come from the evaluation scenarios (synthetic shops). Claude replies in the language you write in.

- "Sales dropped 45% this week and visitors are down. Why, and what should I do today?" (offline from snapshots)
- "What should I work on this morning?" → daily report + top 5 actions
- "I don't have a shop yet. I want to sell skincare on Shopee. How do I start and how should I price?"
- "My shop is 12 days old with zero orders. What first?"
- "We ship from Jakarta and Surabaya. Which orders are late, and which SKUs are empty in one warehouse?"
- "Returns for 'wrong size' keep coming in. What should I fix?"
- "We are a Mall store running GMV Max. Is ROAS above break-even, and is it safe to top up Rp500.000?"
- "Is a Rp3.000 shop voucher with Rp50.000 min. spend still profitable?"
- "The 12.12 nomination closes tonight. Which SKUs should I nominate and at what price?"
- "Shopee invited me to a Flash Sale at 15% off. Go or not?"
- "Lower all prices by 10%: which SKUs fall below my target?"
- "No browser. Star shop with Gratis Ongkir XTRA, cooking oil 2 L, I want Rp40.000 net. What price?"
- "Is my Star status safe? I have 2 penalty points."
- "Check competitors for 'kaos polos' and 'kemeja flanel'."

## Scripts

Run from the project folder (`S=.claude/skills/shopee-seller`). Every script prints its options with `--help`. Collectors are read-only and need `--port <p> --shop <shop_id>`; most subcommands accept `--file <snapshot>` and `--json`.

| Script | Purpose | Subcommands |
|---|---|---|
| `laporan.js` | Recurring reports: light collectors + prioritized actions + agenda | `harian` · `mingguan` · `bulanan` · `agenda` · `--offline` |
| `next-actions.js` | Offline rule engine: latest snapshots → ranked actions | `--shop <id> [--maks 5]` |
| `analisa-toko.js` | Shop analysis (first task, then weekly) | `--port <p> --shop <id>` · `--dari-snapshot <file> [--tulis]` |
| `harga.js` | Price from target, net from price, verdict, tiers, discount room, promo stacking, break-even ROAS, bulk price change | `--profil <profil.json>` · `--kategori "L1 > L2" --gox --promo-xtra --qty 1 --target 40000 --harga 52999` · `--turun-pct <x>` |
| `promo-cek.js` | Check a promo tool before setting it up | `voucher` · `paket` · `ongkir` · `flash-sale` · `free-trial` · `chat-recovery` |
| `price-ledger.js` | Daily price ledger per variation → lowest 7/14/30-day reference prices | `bangun` · `lihat` · `dampak` |
| `kampanye.js` | Campaigns & subsidies (nomination stays with you) | `kolektor` · `tenggat` · `guard` · `pola` · `ght` · `nominasi-pintar` · `fs-slots` |
| `kesehatan.js` | Account health, Star/Star+, penalty points, chat, ratings | `snapshot` · `star` · `chat` · `rating` · `pulih` |
| `operasional.js` | Ship-by/auto-cancel deadlines, returns, export history, Multi-Warehouse / Fulfilled by Shopee stock | `tenggat-kirim [--multi-gudang]` · `retur` · `ekspor` · `gudang` |
| `insight.js` | KPIs, product diagnosis, keywords, promo audit, broadcast, review prizes, daily alarm | `kpi` · `diagnosis` · `kata-kunci` · `promo-audit` · `broadcast` · `review-prize` · `alarm` |
| `iklan.js` | Shopee Ads: snapshot, top-up preflight, break-even, change guard, budget, Hemat GOX, weekly | `snapshot` · `preflight` · `bep` · `ubah` · `modal` · `hemat-gox` · `mingguan` |
| `affiliate.js` | Affiliate (AMS) commission, status, conversions, Live/Video content | `komisi` · `status` · `konversi` · `konten` |
| `keuangan.js` | Payout reconciliation, fee-article monitoring, programs & free trials | `rekon` · `tarif-sync` · `program` |
| `pesaing.js` | Competitor scan per keyword | `--port <p> --shop <id> --keywords "kw1;kw2" [--harga-kita <Rp>]` |
| `cdp.js`, `lib-kolektor.js`, `lib-analisa.js`, `fees.js` | Libraries: connection + read-only guard, collector framework, analysis scoring, fee engine | — |

Verdicts: **LANJUT** (go) = net ≥ target · **TAHAN** (hold) = below target but within `--toleransi` (default 5%), needs your explicit decision · **TOLAK** (reject) = worse; written as "saran: jangan ikut" (advice: don't join), the decision stays yours.

Exit codes: `0` OK · `1` error · `2` MERAH / TOLAK / BLOKIR / RUGI depending on the script (**TAHAN exits 0**, so always read the verdict) · `3` browser/session/captcha · `4` shop_id mismatch / forbidden port · `5` rate limit (429) · `6` write endpoint rejected. On 3 or 5, stop; do not retry in a loop.

## Shop profile & price targets

`shopee-data/<shop_id>/profil.json` (shortened):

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

- `target` = net amount per pcs you want to receive (COGS + profit). `qty` = minimum purchase per order (the Rp1.250 fee is divided across it). `hpp` = COGS per pcs incl. packaging; without a valid `hpp` the ad top-up preflight always blocks. A row without `model_id` applies to every variation.
- `tipe_toko` = `Mall` / `Star+` / `Star` / `Non-Star`. The API can only raise it to Mall and never lowers what you entered. Mall shops also set `"mall_sejak": "YYYY-MM-DD"`.
- `admin` / `gox_grup` only for categories not yet mapped in `data/tarif.json`. `program.pph22: true` if PPh 22 is still withheld.
- `analisa-toko.js` never overwrites your own values.

## Price formula

```
Σ%        = admin% + GOX% + Promo XTRA% (+ other programs)
price/pcs = ceil_100( (net_target + 1.250 / qty) / (1 − Σ%) ) − 1      → ends in ...99
net       = (price − discount − voucher/qty) − Σ fee% (with Rp cap per pcs) − 1.250/qty
```

Fees are charged on the price **after** seller-paid discounts/vouchers. Because GOX and Promo XTRA have an Rp cap per pcs, the script searches the lowest price step by step. Details and examples: [references/biaya.md](references/biaya.md).

## Knowledge base (Indonesian)

The 18 reference files are written in **Indonesian**. Each fact lists its source (Shopee Edukasi Penjual article) and date.

| File | Contents |
|---|---|
| [00-onboarding.md](references/00-onboarding.md) | First analysis, no-browser branches |
| [toko-baru.md](references/toko-baru.md) | Prospective sellers & new shops: stages, 0 → 10 → 100 orders, first ads |
| [strategi.md](references/strategi.md) | Consulting framework, diagnosis tree, 72-hour/7/30/90-day plans, multi-shop rules |
| [klasifikasi-fitur.md](references/klasifikasi-fitur.md) | ~150 Seller Centre features: fee label, who pays, purpose |
| [biaya.md](references/biaya.md) | All fee components, price formula, examples |
| [alat-promo.md](references/alat-promo.md) | Self-serve promo tools, stacking, margin traps |
| [kampanye-subsidi.md](references/kampanye-subsidi.md) | Campaigns, VIP, Co-Fund, Serbu Rabu, Garansi Harga Terbaik, Flash Sale, calendar |
| [iklan.md](references/iklan.md) | Shopee Ads, budgets, learning phase, top-up preflight, change guard |
| [iklan-affiliate-konten.md](references/iklan-affiliate-konten.md) | Break-even ROAS, affiliate, live & video |
| [kesehatan-akun.md](references/kesehatan-akun.md) | Star/Star+/Mall, penalties, metrics, appeals |
| [operasional.md](references/operasional.md) | Packing, deadlines, pickup, returns, stock, multi-warehouse |
| [seo-listing.md](references/seo-listing.md) | Search ranking, titles, photos, SSP, Optimasi AI |
| [kategori.md](references/kategori.md) | Per-category playbooks, Mall fees |
| [analisa-pesaing.md](references/analisa-pesaing.md) | Competitor analysis method |
| [ritme-kerja.md](references/ritme-kerja.md) | Recurring reminders & reports, HIJAU/KUNING/MERAH thresholds |
| [edit-produk-ui.md](references/edit-produk-ui.md) | Editing price/variations/photos via the UI form (per-item approval) |
| [api-endpoints.md](references/api-endpoints.md) | Seller Centre endpoint registry and unit conventions |
| [sumber.md](references/sumber.md) | Official Shopee sources by topic + how to update them |

## Folder structure & data location

```
shopee-seller/
├─ SKILL.md            main instructions for Claude
├─ README.md / README.id.md
├─ data/tarif.json     fee rates for every category
├─ references/         knowledge base (18 files, Indonesian)
└─ scripts/            scripts + libraries, test.js + tests/ (synthetic data)
```

Runtime data, outside the skill (change the location with `SHOPEE_DATA_DIR`):

```
<project>/shopee-data/
├─ toko.json                       registry: shop_id → port
└─ <shop_id>/
   ├─ profil.json
   ├─ snapshots/<date>.json
   ├─ <area>/<date>.json           kesehatan, rating, kampanye, iklan, insight, operasional, gudang, ...
   ├─ ledger/harga.json
   ├─ laporan/                     analisa-<date>.md, daily/weekly/monthly reports
   └─ pesaing/<date>.csv
```

## Updating fees

1. Open the fee articles listed in [references/sumber.md](references/sumber.md).
2. Update `data/tarif.json` (percent, `cap`, `as_of`, `sumber`) and [references/biaya.md](references/biaya.md).
3. Run the tests and adjust reference figures if they changed.

`keuangan.js tarif-sync` watches the fee articles and proposes changes; `keuangan.js rekon` compares real payouts with the formula.

## Multiple shops

One browser profile and port per shop, always `--shop <shop_id>` (exit 4 if another shop is logged in), data separated per `shopee-data/<shop_id>/`. Anti-cannibalization rules for two shops of one owner: [references/strategi.md](references/strategi.md).

## Running the tests

```bash
node --test ".claude/skills/shopee-seller/scripts/tests/*.test.js" .claude/skills/shopee-seller/scripts/test.js
```

270+ offline tests with synthetic data only; no browser or network needed.

## Common problems

| Symptom | Cause / fix |
|---|---|
| `Browser tidak jalan di port ...` | Browser not started with `--remote-debugging-port`, or closed |
| `Sesi habis` / exit 3 | Log in again in that browser window |
| `code 60001` / empty sales data | Business Insights not ready yet; run after about 09:00 WIB |
| `403 csrf` | `SPC_CDS` cookie missing (not logged in) |
| `Persen admin tidak diketahui` | New or misspelled category path; use the full path from Seller Centre or set `admin`/`gox_grup` in the profile |
| Snapshot rejected | `--dari-snapshot` only accepts snapshots ≤ 7 days old; collect again or use `--file` per script |
| Competitor scan returns 0 items | Captcha/login on shopee.co.id; resolve it in the browser, then retry |

## Limitations & the [cek] mark

- Seller Centre endpoints are internal and unofficial; they can change without notice.
- **[cek]** (check) marks a fact that is not fully verified, read only from a snippet/image, or contradicted by another source. Facts older than 30 days or marked [cek] must be re-checked in Seller Centre before a money decision.
- Some field names were only observed on single-warehouse test shops (multi-warehouse fields are marked [cek]).
- Package contents in competitor scans are guessed from titles; check before pricing on them.
- Extra packaging and seller-paid shipping are not in the price verdict (include them in your net target); ad cost is handled separately (`harga.js --roas`, `iklan.js bep`).
- Estimates (lost sales, days out of stock) are projections from snapshots, not measured figures.
- Shopee Indonesia only.

## Contributing

Fee corrections, new category mappings, endpoints, and fact corrections are welcome. Include the source (Shopee edu article URL + date) and run the tests. **Never** commit shop data, cookies, shop_id values, or COGS.
