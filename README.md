# PackLeft

**Remaining packages, at a glance.** PackLeft is a small, privacy-first [Scriptable](https://scriptable.app/) widget for iPhone that shows what is left on your mobile plan — **data, minutes and SMS** — plus **balance, tariff name, monthly fee and charge date** when available, for MTS Russia (`lk.mts.ru`).

| Balance | Data | Minutes | SMS |
|:---:|:---:|:---:|:---:|
| **200,50 ₽** | **∞** | **2 839** | **996** |

*УМНЫЙ БИЗНЕС М · 150 ₽/мес · спишется 24 января*

- **No password storage.** You sign in to MTS directly inside a Scriptable `WebView`. PackLeft never asks for or saves passwords, SMS codes, cookies or tokens.
- **Local cache only.** Last known balances and update time are stored on your device (`packleft-packages-v1.json`). If MTS does not respond or login expires, the widget shows the cached values marked `Кэш` together with a short non-PII reason from a fixed closed set (`нужен вход`, `нет карточки`, `время вышло`, `сбой чтения`), or the usual tap-to-login hint when no specific reason was recorded.
- **Honest numbers.** MTS does not show package totals on the card, so PackLeft does not invent percentages or progress bars.
- **Two Home Screen sizes, light and dark themes.** Choose either **small (2×2)** or **medium (4×2)**. Both show packages; medium also lays out the brand and tariff side by side with a larger balance block. Both use a 30-minute refresh hint (`refreshAfterDate`); actual refresh timing is controlled by iOS.
- **Alternative input.** Can also parse a string passed via Shortcuts (`args.shortcutParameter`), or manual card text inside Scriptable if automatic recognition fails.

## Fields and widget sizes

`parse` keeps the MTS3 rules for `net` (`∞`, `12,5 ГБ`, … or `—`), `min`, `sms` and `days`, and adds four optional fields (each `''` when not found):
- `balance` — account balance like `200,50 ₽` (also accepts `баланс: 200 ₽` fallback, never mistakes `150 ₽/мес` or a standalone `600 ₽` struck price for the balance),
- `fee` — monthly fee like `150 ₽/мес`,
- `chargeDate` — normalized charge date like `спишется 24 января`,
- `tariff` — tariff name like `УМНЫЙ БИЗНЕС М` (from an explicit `Тариф:` label or the header text right before the balance).

`scan` collects package candidates as before, then climbs a few visible ancestor containers (up to 6 levels, text ≤ 1200 chars, mentioning internet/traffic) to merge missing `tariff`, `balance`, `fee`, `chargeDate` and `days` from sibling header/footer blocks on `lk.mts.ru`. Old cache files without the new fields still render cleanly (balance `—`, other lines omitted or replaced by defaults).

Widget sizes (chosen when adding the widget on the Home Screen — add **small (2×2)** or **medium (4×2)** Scriptable widget and select `PackLeft`):
- **Small 2×2**: red tariff header (or `МТС · PackLeft`), 22pt bold balance, 3 columns (`Интернет` / `Минуты` / `SMS`), fee line, charge-date line, and short `Обновлено HH:mm` or `Кэш HH:mm · нужен вход` (or `· нет карточки` / `· время вышло` / `· сбой чтения`, falling back to `· нажмите` when reason is empty) status.
- **Medium 4×2**: `PackLeft` + tariff header row, left column with balance, fee and charge date, right 3-column package block, bottom row with days label and `Обновлено dd.MM HH:mm` or `Кэш dd.MM HH:mm · <reason>` (or `· Нажмите для входа` when reason is empty) status.

## Status

`PackLeft.js` is generated ONLY by `node scripts/build.mjs` from `reference/MTS3.js` via four declared replacement arrays in `scripts/build.mjs` (applied in the exact order below; each `from` is asserted to occur exactly once at the moment it is applied, and tests verify uniqueness across all arrays):
1. top comment line with license and name,
2. `replacements` (3 strings): cache file `'mts-packages-v1.json'` → `'packleft-packages-v1.json'` (no legacy migration), log prefix `'МТС 3 • '` → `'PackLeft • '`, and widget header brand `'МТС'` → `'PackLeft'`,
3. `iconReplacements` (2 strings): `<mat-icon>` selector and `data-mat-icon-name` / `svgicon` attributes for unlimited internet icon detection,
4. `layoutReplacements`: `parse` extra fields (`balance`, `tariff`, `fee`, `chargeDate`), `scan` ancestor-scope metadata merge, and small (2×2) + medium (4×2) widget layouts,
5. `refreshReplacements`: refresh reliability and cache-reason logic (applied after `layoutReplacements`):
   - `scan` returns an extra boolean `login` on MTS HTTPS origins only (visible `password`/`tel` input or `autocomplete="one-time-code"` inside `document.body`, or hostname other than `lk.mts.ru`); non-MTS/non-HTTPS return stays strictly `{msg:'Открыта страница вне МТС'}`,
   - runtime-only `failReason` variable with a closed set of non-PII phrases (`'нужен вход'`, `'нет карточки'`, `'время вышло'`, `'сбой чтения'`) — never persisted into `packleft-packages-v1.json` and never taken from page text or exception messages,
   - `pause(view, ms)` helper that awaits an in-page `setTimeout` Promise via `evaluateJavaScript`, letting SSO/Angular timers run between polls,
   - **App mode**: loads `https://lk.mts.ru/` directly (`loadURL`, no intermediate `loadHTML` start page), prompts `Войдите при необходимости и закройте окно МТС`, `present(false)`, then after the window closes polls up to 14 times with ~800 ms pauses inside a `limited(..., 17000)` budget (~17 s). Manual text-input `Alert` fallback is preserved if no card is found,
   - **Background (widget) mode**: loads `https://lk.mts.ru/` and polls up to 18 times with ~900 ms pauses, keeping the last non-null partial result and returning early once internet is known (`net !== '—'`), all inside an increased `limited(update(), 23000)` budget (~23 s, up from ~8 s with 6 fixed 500 ms sleeps),
   - `Кэш` bottom label suffix showing `failReason` when set (otherwise the previous tap-to-login text).

`reference/MTS3.js` itself is byte-for-byte unchanged (pinned SHA-256 in tests). **Honest verification status:** the `∞` unlimited-icon fix on `lk.mts.ru` was confirmed on-device via the owner's iPhone screenshot. The user later reported `Кэш` from the old build (PR #5) at 18:21 MSK with data cached at 17:24. The new fields, sibling-scope merge, small/medium layouts and new refresh polling logic are verified by automated unit tests on Node 24 (parser strings, mocked DOM, mocked `WebView`/`ListWidget` in `vm`, reproducible zip). **On-device run of the new small/medium layouts and new polling logic on a physical iPhone is still pending.** Background session longevity depends on MTS session-cookie/token lifetime and iOS refresh scheduling and is **not yet verified on device** for the new polling logic (see [ROADMAP.md](ROADMAP.md)).

## Installation

Standalone `PackLeft.js` can be downloaded directly from this repository (`PackLeft.js` at the top level) or from the [latest GitHub Release](https://github.com/StanleyLl0yd/PackLeft/releases/latest) (as `PackLeft.js` or inside `PackLeft.zip` with `LICENSE`).

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store and open it once.
2. On your iPhone, download `PackLeft.js` (or `PackLeft.zip`) from the repository or the [latest GitHub Release](https://github.com/StanleyLl0yd/PackLeft/releases/latest).
3. Open the **Files** app → **Downloads**. If you downloaded `PackLeft.zip`, tap it to extract `PackLeft.js`. Long-press `PackLeft.js` → **Move** → **iCloud Drive → Scriptable** → **Move**.
   - Alternatively, open raw `PackLeft.js` on GitHub, copy its contents, open Scriptable, tap **+**, paste the code and name the script `PackLeft`.
4. In Scriptable, tap **PackLeft** to run it.
5. PackLeft opens `https://lk.mts.ru/` directly in a `WebView`. Log in if prompted, wait until packages and balance are visible, then close the window with **«Готово» (Done)**. After closing, PackLeft polls for up to ~17 s for the card to render and shows a preview widget (or a manual text-input prompt if the card is still not recognized).
6. On the Home Screen, long-press an empty area → **Edit** → **Add Widget** → search **Scriptable** → choose either the **small (2×2)** or **medium (4×2)** widget size.
7. Long-press the new widget → **Edit Widget** → under **Script** select **PackLeft**. To switch size later, remove the widget and add the other Scriptable size.

## Privacy & security

- Only runs its page scanner on HTTPS pages under `mts.ru`.
- Logs only short stage messages and structural page-feature flags, never page text, tariff, balance, phone numbers or exception strings.
- Cache reasons shown on the widget come from a fixed closed set of Russian phrases (`нужен вход`, `нет карточки`, `время вышло`, `сбой чтения`) and are kept only in memory during a run, never written to the cache file.
- Unofficial personal tool; not affiliated with MTS. Changing MTS page markup may break parsing until updated.

## Development

Requires Node.js 24+ (no npm dependencies).

```bash
node scripts/build.mjs   # generate PackLeft.js from reference/MTS3.js and build dist/PackLeft.zip + dist/SHA256SUMS
node --test              # run tests (sync diff, parse/scan, deterministic zip)
```

`scripts/build.mjs` uses only Node built-ins and produces a deterministic zip. `PackLeft.js` keeps top-level `await` as expected by Scriptable's async script runner, so syntax-check it as an async function body (also covered by `node --test` and CI):

```bash
node -e "new (require('node:vm').Script)('(async()=>{' + require('node:fs').readFileSync('PackLeft.js', 'utf8') + '\n})')"
```

See [AGENTS.md](AGENTS.md), [ROADMAP.md](ROADMAP.md) and [docs/ORIGIN.md](docs/ORIGIN.md).

Русская версия: [README.ru.md](README.ru.md).

## License

Licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`).
