# ROADMAP

## M1 — Repository foundation (implemented on `feat/initial-packleft`, pending PR merge)

- Bootstrap repository with AGPL-3.0-only license, governance docs, protected `main` and CI.
- Deliver standalone `PackLeft.js` generated directly from the device-verified `reference/MTS3.js` with only exact branding/cache-name replacements (`PackLeft • ` log prefix, `PackLeft` header, `packleft-packages-v1.json` cache file, top license comment) and no logic or layout rewrite.
- Add automated tests (`test/packleft.test.mjs`, run via `node --test`) verifying exact diff against MTS3, parser and DOM scanner behavior (including SVG infinity icons, shadow DOM and non-MTS rejection), and deterministic packaging.
- Add reproducible packaging script (`scripts/build.mjs` -> `PackLeft.js`, `dist/PackLeft.zip` with `PackLeft.js` and `LICENSE`, `dist/SHA256SUMS`) and pinned GitHub Actions CI (`test` job).
- Add tag-driven release workflow publishing `PackLeft.js`, `PackLeft.zip` and `SHA256SUMS` on `v*` tags.

## M2 — On-device qualification and reliability (open)

- Import `PackLeft` into Scriptable on iPhone via direct raw `PackLeft.js` or GitHub Release asset.
- Verify interactive login flow, header rendering (`PackLeft`), fresh cache write to `packleft-packages-v1.json` and widget addition on a physical iPhone.
- Verify background refresh in widget context without re-authentication (WebView cookie persistence across runs); measure real iOS refresh cadence (iOS schedules widget reloads, `refreshAfterDate` is a hint).
- Record limitations and troubleshooting steps in `README.md` / `README.ru.md`.

## M3 — v0.1.0 release and maintenance (open)

- Publish `v0.1.0` GitHub Release after required CI passes and install instructions are confirmed against the release assets.
- Optional later scope (only if requested by owner): balance display, additional operators, small/large widget layouts. Do not expand scope automatically.
