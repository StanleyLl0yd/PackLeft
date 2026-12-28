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

- 2026-12-28: after the user confirmed the `∞` fix on iPhone, they reported `Кэш` from the old build (PR #5) at 18:21 MSK with data cached at 17:24. Refresh reliability and cache-reason reporting were added via a new `refreshReplacements` array in `scripts/build.mjs` (applied after `replacements`, `iconReplacements` and `layoutReplacements`, each `from` asserted unique at application time; `reference/MTS3.js` unchanged):
  - `scan` returns `login` (boolean) on MTS HTTPS origins only (visible password/tel/one-time-code input or non-`lk.mts.ru` MTS host); non-MTS return remains `{msg:'Открыта страница вне МТС'}`.
  - Runtime-only `failReason` takes values only from the closed set `'нужен вход'`, `'нет карточки'`, `'время вышло'`, `'сбой чтения'` and is shown on stale `Кэш` labels (small 2×2 and medium 4×2). It is never written to the cache JSON and never contains page text, phone numbers, URLs, cookies/tokens or exception strings.
  - App mode loads `https://lk.mts.ru/` directly (`loadURL` instead of a `loadHTML` start screen), presents `WebView` with prompt `Войдите при необходимости и закройте окно МТС`, and after closing polls up to 14 times (~800 ms pause via `evaluateJavaScript` Promise) inside `limited(..., 17000)` (~17 s), keeping manual `Alert` input fallback.
  - Background widget refresh polls up to 18 times (~900 ms pause) under an increased `limited(update(), 23000)` budget (~23 s vs previous ~8 s) and keeps last non-null partial result.
  - Unit-tested on Node 24 (24 tests total); on-device run of the new polling logic and small/medium layouts is still pending.

## Known unverified items from the chat

- New small 2×2 and medium 4×2 layouts (and balance/tariff/fee/charge-date extraction on live `lk.mts.ru` inside Scriptable `WebView`) are verified in unit tests only, not yet on a physical iPhone.
- Automatic background refresh inside the widget (`config.runsInWidget`) without reopening the login window is not yet confirmed on device for the new polling logic. Background session longevity depends on MTS session-cookie/token lifetime and iOS refresh scheduling (`refreshAfterDate` is only a hint).
- Package totals are not shown on the MTS card, so progress bars / percentages are intentionally omitted.
