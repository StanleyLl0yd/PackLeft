# PackLeft development instructions

## Product and scope

PackLeft is a privacy-first [Scriptable](https://scriptable.app/) widget for iPhone that shows remaining mobile package allowances: data (internet), minutes and SMS. The first supported source is the MTS Russia personal account (`https://lk.mts.ru/`). PackLeft is a personal project, not affiliated with MTS or Scriptable.

Origin: verified working script `MTS3` developed in a shared ChatGPT conversation and renamed to **PackLeft** ("remaining packages"). The exact working reference is preserved verbatim in `reference/MTS3.js`; see `docs/ORIGIN.md`.

## Non-negotiable requirements

- **Single-file Scriptable deliverable.** The installable widget is a self-contained top-level `PackLeft.js` using Scriptable globals (`ListWidget`, `WebView`, `FileManager`, `Color`, `Font`, `Alert`, `Timer`, `DateFormatter`, `config`, `args`, `Script`). It must run when copied into Scriptable without external modules or network dependencies.
- **No credential handling.** Never ask for, read, log, transmit or store MTS passwords, SMS codes, cookies or tokens. Authentication happens only inside Scriptable's `WebView` on MTS domains. Page scanning is restricted to HTTPS `mts.ru` hosts.
- **Minimal local data.** Cache only non-sensitive package balances, optional days label, and timestamp (`packleft-cache-v1.json` in local `FileManager.documentsDirectory()`; read legacy `mts-packages-v1.json` only as a read-only fallback). Never log full page text, phone numbers or personal data; diagnostics may log stage names and boolean/structural flags only.
- **Honest status reporting.** Distinguish fresh data from cache (`Кэш`) and show last successful update time. Never claim percentages when package totals are unknown. Preserve graceful fallback (`—` for unknown internet, tap-to-login prompt, manual text input fallback in app mode).
- **Compatibility with proven behavior.** Preserve the parsing and DOM scanning behavior validated on device in `reference/MTS3.js` (exactly one minutes match, one SMS match, unlimited internet `∞` / icon recognition, shadow DOM / same-origin iframe traversal, disambiguation of candidates). Fix clear bugs only with regression tests.
- **License and identity.** All project-owned code and docs are `AGPL-3.0-only`. Keep minimal English code comments. Do not put personal names or personal email addresses in repository files, commits or PR bodies; use `OpenClaw <131160519+StanleyLl0yd@users.noreply.github.com>` for local git commits. Do not modify `reference/MTS3.js`.

## Verification

- Run `node --test` (Node 24, built-in `node:test`; avoid npm dependencies unless clearly justified). Tests must cover the text parser, DOM scanner logic (with lightweight DOM mocks/fixtures, including unlimited-icon SVG/aria-label cases, nested/shadow DOM, ambiguous cards, non-MTS origins), cache/migration/freshness logic, and widget building with a mocked Scriptable runtime.
- Also validate syntax of the standalone script in a Scriptable-like harness and verify `scripts/build.mjs` produces a reproducible `dist/PackLeft.zip` containing `PackLeft.js` and `LICENSE`.
- Never claim iPhone/WebView/background-refresh behavior was tested on device unless it actually ran on a physical device; state that clearly in reports and docs.

## Git and release workflow

- `main` is protected: changes land through pull requests with green required CI (`test` check), squash merge only, no force pushes.
- Releases are tagged `v*` (e.g. `v0.1.0`) and publish `PackLeft.js`, `PackLeft.zip` and `SHA256SUMS` via GitHub Actions.
- Keep `README.md`, `README.ru.md` and `ROADMAP.md` accurate about what is verified on device vs only unit-tested.
