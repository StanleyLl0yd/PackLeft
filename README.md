# PackLeft

**Remaining packages, at a glance.** PackLeft is a small, privacy-first [Scriptable](https://scriptable.app/) widget for iPhone that shows what is left on your mobile plan — **data, minutes and SMS** — for MTS Russia (`lk.mts.ru`).

| Data | Minutes | SMS |
|:---:|:---:|:---:|
| **∞** | **2 839** | **996** |

- **No password storage.** You sign in to MTS directly inside a Scriptable `WebView`. PackLeft never asks for or saves passwords, SMS codes, cookies or tokens.
- **Local cache only.** Last known balances and update time are stored on your device (`packleft-cache-v1.json`). If MTS does not respond or login expires, the widget shows the cached values marked `Кэш` and invites you to tap to log in.
- **Honest numbers.** MTS does not show package totals on the card, so PackLeft does not invent percentages or progress bars.
- **Light and dark themes.** Medium (4×2) Home Screen widget, 30-minute refresh hint (`refreshAfterDate`), actual refresh timing is controlled by iOS.
- **Alternative input.** Can also parse a string passed via Shortcuts (`args.shortcutParameter`), or manual card text inside Scriptable if automatic recognition fails.

## Status

`PackLeft` is based on the `MTS3` script that **successfully read live balances on a physical iPhone**. Automated parser, scanner and UI tests run in CI. Automatic background refresh without reopening the login window still requires on-device verification (see [ROADMAP.md](ROADMAP.md)).

## Installation (once a release is available)

1. Install [Scriptable](https://apps.apple.com/app/scriptable/id1405459188) from the App Store and open it once.
2. On your iPhone, download `PackLeft.zip` (or `PackLeft.js`) from the [latest GitHub Release](https://github.com/StanleyLl0yd/PackLeft/releases/latest).
3. Open the **Files** app → **Downloads**, tap `PackLeft.zip` to extract it, long-press `PackLeft.js` → **Move** → **iCloud Drive → Scriptable** → **Move**.
   - Alternatively, copy the contents of `PackLeft.js`, open Scriptable, tap **+**, paste the code and name the script `PackLeft`.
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
node --test              # run unit and widget tests
node scripts/build.mjs   # produce dist/PackLeft.zip and SHA256SUMS
```

See [AGENTS.md](AGENTS.md), [ROADMAP.md](ROADMAP.md) and [docs/ORIGIN.md](docs/ORIGIN.md).

Русская версия: [README.ru.md](README.ru.md).

## License

Licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`).
