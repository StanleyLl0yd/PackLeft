# ROADMAP

## M1 — Repository foundation (in progress)

- Bootstrap repository with AGPL-3.0-only license, governance docs, protected `main` and CI.
- Deliver standalone `PackLeft.js` based on the device-verified `reference/MTS3.js` with `PackLeft` log branding and read-only cache migration from `mts-packages-v1.json`.
- Add automated tests for parser, DOM scanner, cache/freshness and widget UI rendering using mocked Scriptable APIs.
- Add reproducible packaging script (`scripts/build.mjs` -> `dist/PackLeft.zip`) and pinned GitHub Actions CI.
- Add tag-driven release workflow publishing `PackLeft.js`, `PackLeft.zip` and `SHA256SUMS` on `v*` tags.

## M2 — On-device qualification and reliability

- Import `PackLeft` into Scriptable on iPhone via GitHub Release asset (no ChatGPT sandbox links).
- Verify interactive login flow and widget addition on a physical iPhone.
- Verify background refresh in widget context without re-authentication (WebView cookie persistence across runs); measure real iOS refresh cadence (iOS schedules widget reloads, `refreshAfterDate` is a hint).
- Record limitations and troubleshooting steps in `README.md` / `README.ru.md`.

## M3 — v0.1.0 release and maintenance

- Publish `v0.1.0` GitHub Release after required CI passes and install instructions are confirmed against the release assets.
- Optional later scope (only if requested by owner): balance display, additional operators, small/large widget layouts. Do not expand scope automatically.
