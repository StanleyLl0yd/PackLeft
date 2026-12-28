# Origin and provenance

PackLeft originated in the shared ChatGPT conversation [«Создание виджетов с ИИ»](https://chatgpt.com/share/6b3231ec-189c-83eb-809e-5d44dd9a08cb) on 2026-12-28.

## Timeline from the conversation

1. Goal: the official «Мой МТС» iOS widget shows only account balance; the user wanted remaining **data (internet), minutes and SMS** on the Home Screen.
2. Approach chosen: a [Scriptable](https://scriptable.app/) script reading `https://lk.mts.ru/` in a `WebView` after user login, with no password storage and a local JSON cache.
3. Iterations:
   - `MTS` (v1): failed to appear / first-run cache warning and WebView lifecycle hang.
   - `MTS2`: fixed cache existence check, presented WebView before loading `lk.mts.ru`, added timeouts and stage logging. Login succeeded, but parser missed the card (`Нет подходящей карточки на lk.mts.ru`).
   - `MTS3` (`reference/MTS3.js`): relaxed exact-title matching, added SVG/icon infinity detection, shadow DOM / iframe traversal and non-PII diagnostics. **Confirmed by the owner on a physical iPhone: "все прочиталось".**
4. Naming: owner requested a short name tied to "остаток пакетов (минут, смс, интернет)" and chose **PackLeft**.
5. License: **AGPL-3.0-only** (owner decision, 2026-12-28).

## Post-bootstrap fixes

- 2026-12-28: ZIP entries now carry the actual build timestamp (DOS date/time + UT extra field) instead of `1980-01-01` (#4).
- 2026-12-28: on `lk.mts.ru` the Internet unlimited icon is rendered as `<mat-icon svgicon="unlimited" class="...widget-mobile-counter__unlimited-icon..." aria-hidden="true" data-mat-icon-type="svg" data-mat-icon-name="unlimited"><svg ...><path .../></svg></mat-icon>` (confirmed via on-device `PackLeftDiag`). Because `<mat-icon>` has no `aria-label` and inner `<svg>` has no matching attributes, MTS3 left `net` as `—`. Fixed in `PackLeft.js` via `iconReplacements` in `scripts/build.mjs` (adds `mat-icon` to the selector and `data-mat-icon-name`/`svgicon` to checked attributes); `reference/MTS3.js` remains byte-for-byte unchanged.

- 2026-12-28: owner confirmed the `∞` fix on `lk.mts.ru` via screenshot 3 (`УМНЫЙ БИЗНЕС М 200,50 ₽ Пополнить ∞ Интернет 2 839 мин. На 27 дней 996 SMS На 27 дней 150 ₽/мес 600 ₽ спишется 24 января`) and requested balance, tariff, fee, charge date plus a small 2×2 layout alongside medium 4×2. Implemented via `layoutReplacements` in `scripts/build.mjs` (`parse` extra fields, `scan` ancestor-scope metadata merge, small/medium `ListWidget` layouts); unit-tested on Node 24, on-device run of the new layouts still pending.

## Known unverified items from the chat

- New small 2×2 and medium 4×2 layouts (and balance/tariff/fee/charge-date extraction on live `lk.mts.ru` inside Scriptable `WebView`) are verified in unit tests only, not yet on a physical iPhone.
- Automatic background refresh inside the widget (`config.runsInWidget`) without reopening the login window was not yet confirmed on device.
- Package totals are not shown on the MTS card, so progress bars / percentages are intentionally omitted.
