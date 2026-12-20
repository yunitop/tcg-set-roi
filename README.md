# TCG Set ROI Ranking — Pokémon & One Piece PSA 10 Leaderboard

Static web app (pure HTML/CSS/JS — **0 serverless functions, 0 Fluid CPU**) by **Full Art Hunter · Goodpick Lab**.
Design: **Style 1 · Minimal White Editorial** — `#FFFFFF` paper, 1px `#E5E7EB` hairlines, Instrument Serif + Inter + JetBrains Mono, emerald badges, real chase-card artwork.

- Live: https://tcg-set-roi.vercel.app/
- Repo: https://github.com/yunitop/tcg-set-roi
- Vercel project: `yunitop-8316s-projects/tcg-set-roi` (framework preset Other, no build step)

## What it does
- **Set ROI leaderboard** for 9 Pokémon & One Piece sets: rank by **Top Chase value**, **PSA 10 multiplier** (PSA 10 ÷ raw), **Pack price** or **Chase ÷ box**; filter `All · Pokémon · One Piece`; reverse sort direction. Each row shows its #1 Top Chase card thumbnail (`/cards/webp/`).
- **Top 5 chase cards explorer** per set with real card images, raw / PSA 9 / PSA 10 and multiplier badge: on desktop (≥1180px) a sticky side panel beside the leaderboard; below 1180px (mobile) an inline accordion drawer under the selected row. Links to the **PSA EV Calculator** (https://tcg-profit-calc.vercel.app/) and the Goodpick Lab Gumroad templates (Master Set Checklist & Binder Tracker, Profit & Inventory Tracker).
- **5 languages** (`EN · 한국어 · 日本語 · 中文 · Tiếng Việt`) and **5 currencies** (`USD $ · KRW ₩ · JPY ¥ · CNY ¥ · VND ₫`) in header dropdowns; language → default currency auto-sync, editable reference FX.
- **Guide + 5 FAQ** and a `/privacy` page (5 languages) for AdSense readiness.
- **Google AdSense** (`ca-pub-8178038610908076`, `adsbygoogle.js`, `/ads.txt`).

## Price snapshot (checked Dec 20, 2026)
- Raw / PSA 9 / PSA 10: PriceCharting set pages (ungraded / Grade 9 / PSA 10). For OP-10 SP cards and PRB-01 manga cards: raw = TCGplayer market via greedyTCG, PSA 9/10 = PriceCharting.
- Sealed: PriceCharting (booster box, booster pack, bundle/display); Mega Symphonia JP box ¥6,950 (RUVO / SNKRDUNK, Dec 19, 2026) converted at USD/JPY 161.71.
- Set & card index: Goodpick Lab 9-set dataset (TCGdex 2026-12-19; OP Box Index CC BY 4.0).
- FX: exchangerate-api 2026-12-20 — USD/KRW 1,342.84 · JPY 161.71 · CNY 6.7135 · VND 26,020.27 (editable in the UI).

All values live in `data.js` (`window.TCG_ROI_DATA`). Nothing is generated at runtime beyond formatting/conversion.

## Files
- `index.html` — page shell, data-i18n labels, FAQ, JSON-LD
- `styles.css` — Style 1 Minimal White Editorial, responsive (1440px desktop split · ≤1179px accordion · 375px mobile)
- `data.js` — 9 sets × top 5 chase cards + sealed prices + FX snapshot
- `i18n.js` — 5-language strings
- `app.js` — rendering, leaderboard rows, sticky / accordion Top 5 panel, filters, sort, currency/FX, language, accessibility
- `cards/webp/` — 45 chase-card images (600px WebP, 6.3 MB) + `cards/manifest.json`
- `fonts/` — self-hosted Inter, Instrument Serif, JetBrains Mono (Latin subset; Noto Sans KR/JP/SC via Google Fonts)
- `privacy.html` — `/privacy` (5 languages)
- `brand/` — official Full Art Hunter FA symbol for the header: `fa-symbol.png` (FA symbol, transparent); the wordmark beside it is live HTML text in `styles.css` (`.brand-name` + `.brand-sub`)
- `ads.txt`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, `favicon.svg`, `vercel.json`

## Deploy
Vercel static project imported from GitHub `yunitop/tcg-set-roi`, framework preset **Other**, no build step. Pushing to `main` redeploys automatically.

## Disclaimer
Independent collector tool — not affiliated with PSA, The Pokémon Company, Bandai, TCGplayer, PriceCharting, eBay or Gumroad. Prices are dated market snapshots, estimates only — not financial advice.
