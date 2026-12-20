# tcg-set-roi card images (chase cards)

Crisp official card artwork for the 9 sets × Top 5 chase cards in `../data.js`
(45 images). Downloaded 2026-12-20 for the style mockups (`downloads/tcg-roi-style-*.png`)
and ready for the live-site update.

## Files

- `webp/<setId>__<cardNo>.webp` — 600 px WebP (q=84), 45 files, 6.3 MB total — **committed and used on the live site** (`/cards/webp/...`, lazy-loaded)
- `<setId>__<cardNo>.png` — 600 px PNG master (Pokémon 600×825, One Piece 600×838), 34.6 MB total — local masters only, git-ignored (`cards/*.png`)
- `manifest.json` — per-card metadata: rank, name, rarity, variant, source, source URL, dimensions, bytes

Naming: `prismatic-evolutions__161-131.png`, `op-09__OP09-118.png` (card number `/` → `-`).

## Sources & variant accuracy

| Game | Source | Notes |
|---|---|---|
| Pokémon | TCGdex assets `https://assets.tcgdex.net/{lang}/{set}/{localId}/high.png` | EN sets: `sv/sv08.5`, `sv/sv08`, `sv/sv03.5`, `sv/sv02`, `me/me05`. **Mega Symphonia (JP M1S)** has no JP images on TCGdex, so the EN Mega Evolution (`me/me01`) equivalent artwork is used: 092→187 (MHR), 087→178, 088→181, 089→182, 090→183 (SIR). |
| One Piece | onepiececardlist static CDN `https://static.onepiececardlist.com/images/cards/{id}.jpg` | Variant-accurate clean scans, **no SAMPLE watermark**. `_p2` = Manga (OP09-118/119, OP09-093, OP09-004, OP09-051, OP10-119, OP05-119, EB01-006, OP06-118, OP01-120), `_p8` = Manga (OP01-016), `_p1` = SP (ST15-002, ST14-003, ST18-001, ST12-012). |

Official Bandai preview images — Bandai's own card list, TCGplayer, optcgapi and Limitless TCG —
all carry a large "SAMPLE" watermark across the artwork, so they were rejected in favour of the
clean onepiececardlist CDN.

## Usage / rights

Card art belongs to its owners — Pokémon © Nintendo / Creatures / GAME FREAK / The Pokémon Company;
One Piece © Eiichiro Oda / Shueisha, Toei Animation, Bandai Namco. Used here for an independent
collector price-reference tool (not affiliated with or endorsed by either company). Keep the
"Independent collector tool" disclaimer in the site footer.

## Re-fetch

`python3 work/tcg-roi-mock/fetch_cards.py` re-downloads all 45 PNGs and rebuilds `manifest.json`
(it reads `../data.js`; for One Piece edit `OP_IMAGES` in that script if a variant changes).
