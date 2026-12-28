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

## Known unverified items from the chat

- Automatic background refresh inside the widget (`config.runsInWidget`) without reopening the login window was not yet confirmed on device.
- Package totals are not shown on the MTS card, so progress bars / percentages are intentionally omitted.
