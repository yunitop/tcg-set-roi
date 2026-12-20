# Card & Slab ROI Leaderboard card images (chase cards)

Crisp official card artwork for the 19 sets × Top 5 chase cards in `../data.js`
(**95 images**: 45 from the original 9 sets + 50 for the 10 new sets). Downloaded 2026-12-20.

## Files

- `webp/<setId>__<key>.webp` — 600 px WebP (q=84), 95 files — **committed and used on the live site** (`/cards/webp/...`, lazy-loaded)
- `<setId>__<key>.png` — PNG master — local masters only, git-ignored (`cards/*.png`)
- `manifest.json` — per-card metadata: rank, no, name, rarity, variant, source, source URL, dimensions, bytes

Naming: `prismatic-evolutions__161-131.png` (card number `/` → `-`), `op-09__OP09-118.png`.
When a set has several cards with the same number (sports parallels, OP manga/wanted/SP printings),
`data.js` carries a `img` key used in the file name: e.g. `nba-2023-24-prizm__136-silver.webp`,
`op-05__OP05-119-manga.webp`, `tennis-2024-chrome__50-gold-refractor.webp`.

## Sources & variant accuracy

| Game | Source | Notes |
|---|---|---|
| Pokémon (original 6 sets) | TCGdex assets `https://assets.tcgdex.net/{lang}/{set}/{localId}/high.png` | EN sets: `sv/sv08.5`, `sv/sv08`, `sv/sv03.5`, `sv/sv02`, `me/me05`. Mega Symphonia (JP M1S) → EN me01 equivalent art. |
| Pokémon Evolving Skies / Terastal Festival ex | TCGdex `en/swsh/swsh7/{215,218,192,189,194}`, `ja/SV/SV8a/{217,212,236,200,211}` | Alt Art secrets / SARs, clean official scans. |
| Pokémon Crown Zenith (Galarian Gallery) | Pokémon TCG API `https://images.pokemontcg.io/swsh12pt5gg/{GG10,GG69,GG30,GG44,GG70}_hires.png` | TCGdex has no images for the GG subset; these are clean official scans. |
| One Piece (original 3 sets) | onepiececardlist static CDN `https://static.onepiececardlist.com/images/cards/{id}.jpg` | `_p2` = Manga (OP09-118/119, OP09-093, OP09-004, OP09-051, OP10-119, OP05-119, EB01-006, OP06-118, OP01-120), `_p8` = Manga (OP01-016), `_p1` = SP (ST15-002, ST14-003, ST18-001, ST12-012). |
| One Piece OP-05 / OP-13 / OP-01 | same onepiececardlist CDN | Variant printings verified against PriceCharting product photos: OP05-119-manga `_p2`, OP05-069-manga `_p2`, OP05-074-manga `_p2`, OP05-119-wanted `_p6`, OP05-067-sp `_p4`; OP13-118/119/120-red-manga `_p3`, OP13-118/119-manga `_p2`; OP01-003-alt `_p1`, OP01-120-manga `_p2`, OP01-016-manga `_p8`, OP01-078-sp `_p2`, OP01-016-alt `_p1`. |
| Sports (NBA, Soccer, NFL, Tennis) | PriceCharting / SportsCardsPro product photos `https://storage.googleapis.com/images.pricecharting.com/{hash}/1600.jpg` | Taken from each card's own product page; clean scans, no watermark. Resized to 600 px wide WebP. |

Official Bandai preview images — Bandai's own card list, TCGplayer, optcgapi and Limitless TCG —
all carry a large "SAMPLE" watermark across the artwork, and PriceCharting's One Piece/Pokémon product photos do too;
the clean onepiececardlist CDN, TCGdex, Pokémon TCG API and the SportsCardsPro sports photos (no watermark) were used instead.

## Usage / rights

Card art belongs to its owners — Pokémon © Nintendo / Creatures / GAME FREAK / The Pokémon Company;
One Piece © Eiichiro Oda / Shueisha, Toei Animation, Bandai Namco;
sports cards © Panini America / Topps, and the respective leagues, teams and players.
Used here for an independent collector price-reference tool. Keep the
"Independent collector tool" disclaimer in the site footer.

## Re-fetch

`python3 work/tcg-set-roi-build/fetch_new_cards.py` re-downloads the 50 new-set images and updates `manifest.json`
(it reads `../data.js`). The original 45 came from `work/tcg-roi-mock/fetch_cards.py`.
