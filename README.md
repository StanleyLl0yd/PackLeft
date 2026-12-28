# PackLeft

**Remaining packages, at a glance.** PackLeft is a small, privacy-first [Scriptable](https://scriptable.app/) widget for iPhone that shows what is left on your mobile plan — **data, minutes and SMS** — for MTS Russia (`lk.mts.ru`).

| Data | Minutes | SMS |
|:---:|:---:|:---:|
| **∞** | **2 839** | **996** |

- **No password storage.** You sign in to MTS directly inside a Scriptable `WebView`. PackLeft never asks for or saves passwords, SMS codes, cookies or tokens.
- **Local cache only.** Last known balances and update time are stored on your device (`packleft-packages-v1.json`). If MTS does not respond or login expires, the widget shows the cached values marked `Кэш` and invites you to tap to log in.
- **Honest numbers.** MTS does not show package totals on the card, so PackLeft does not invent percentages or progress bars.
- **Light and dark themes.** Medium (4×2) Home Screen widget, 30-minute refresh hint (`refreshAfterDate`), actual refresh timing is controlled by iOS.
- **Alternative input.** Can also parse a string passed via Shortcuts (`args.shortcutParameter`), or manual card text inside Scriptable if automatic recognition fails.

## Status

`PackLeft.js` is generated from `reference/MTS3.js` (verified on a physical iPhone) with the exact declared replacements in `scripts/build.mjs` (verified by tests):
1. top comment line with license and name,
2. cache file name `'mts-packages-v1.json'` → `'packleft-packages-v1.json'` (no legacy migration: first run simply fetches fresh data after checking `fileExists`),
3. log prefix `'МТС 3 • '` → `'PackLeft • '`,
4. widget header brand `'МТС'` → `'PackLeft'` (same 17pt bold red styling and layout),
5. unlimited-icon detection in `scan` also matches `<mat-icon>` elements and the `data-mat-icon-name` / `svgicon` attributes (fixes `—` for Internet when MTS renders `<mat-icon svgicon="unlimited" data-mat-icon-name="unlimited">` without `aria-label` or SVG `<title>`).

`reference/MTS3.js` itself is kept unchanged. Parsing rules, WebView lifecycle, caching and widget layout are unchanged from MTS3. Automated parser, scanner and packaging tests run in CI on Node 24 (using mocks, not iOS). Running the renamed `PackLeft.js` itself and automatic background refresh without reopening the login window still require on-device verification (see [ROADMAP.md](ROADMAP.md)).

## Installation

Standalone `PackLeft.js` can be downloaded directly from this repository (`PackLeft.js` at the top level) or from the [latest GitHub Release](https://github.com/StanleyLl0yd/PackLeft/releases/latest) (as `PackLeft.js` or inside `PackLeft.zip` with `LICENSE`).

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store and open it once.
2. On your iPhone, download `PackLeft.js` (or `PackLeft.zip`) from the repository or the [latest GitHub Release](https://github.com/StanleyLl0yd/PackLeft/releases/latest).
3. Open the **Files** app → **Downloads**. If you downloaded `PackLeft.zip`, tap it to extract `PackLeft.js`. Long-press `PackLeft.js` → **Move** → **iCloud Drive → Scriptable** → **Move**.
   - Alternatively, open raw `PackLeft.js` on GitHub, copy its contents, open Scriptable, tap **+**, paste the code and name the script `PackLeft`.
4. In Scriptable, tap **PackLeft** to run it.
5. Tap **«Открыть МТС»**, log in on `lk.mts.ru`, wait until balances are visible, then close the window with **«Готово» (Done)**. PackLeft shows a preview widget.
6. On the Home Screen, long-press an empty area → **Edit** → **Add Widget** → search **Scriptable** → choose the **medium** widget.
7. Long-press the new widget → **Edit Widget** → under **Script** select **PackLeft**.

## Privacy & security

- Only runs its page scanner on HTTPS pages under `mts.ru`.
- Logs only short stage messages and structural page-feature flags, never page text or phone numbers.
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
