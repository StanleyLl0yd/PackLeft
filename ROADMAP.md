# ROADMAP

## M1 — Repository foundation (completed, merged to `main` in #2)

- Bootstrap repository with AGPL-3.0-only license, governance docs, protected `main` and CI.
- Deliver standalone `PackLeft.js` generated ONLY by `node scripts/build.mjs` from `reference/MTS3.js` via declared replacement arrays (`replacements`, `iconReplacements`, `layoutReplacements` in `scripts/build.mjs`): brand/cache strings, `mat-icon` unlimited-icon scan fix, balance/tariff/fee/chargeDate extraction and small/medium layouts; `reference/MTS3.js` stays byte-for-byte unchanged.
- Add automated tests (`test/packleft.test.mjs`, run via `node --test`) verifying pinned reference SHA-256 and exact `transform()` lineage, parser and DOM scanner behavior (including SVG/mat-icon infinity icons, shadow DOM, sibling header/footer scopes, non-MTS rejection and non-PII diagnostics), small/medium/app widget rendering via `vm` mocks, and deterministic packaging.
- Add reproducible packaging script (`scripts/build.mjs` -> `PackLeft.js`, `dist/PackLeft.zip` with `PackLeft.js` and `LICENSE`, `dist/SHA256SUMS`) and pinned GitHub Actions CI (`test` job).
- Add tag-driven release workflow publishing `PackLeft.js`, `PackLeft.zip` and `SHA256SUMS` on `v*` tags.

## M2 — On-device qualification and reliability (open)

- Owner-requested small 2×2 and medium 4×2 layouts plus `balance`, `tariff`, `fee` and `chargeDate` fields are implemented in `layoutReplacements` and covered by Node 24 unit tests.
- On-device confirmed so far: `MTS3` readout on a physical iPhone, and the `∞` `<mat-icon>` unlimited-icon fix on `lk.mts.ru` via the owner's screenshot.
- Import the updated `PackLeft` into Scriptable on iPhone via direct raw `PackLeft.js` or GitHub Release asset.
- Verify interactive login flow, sibling-scope balance/tariff/fee/charge-date extraction from live `lk.mts.ru`, fresh cache write to `packleft-packages-v1.json`, and rendering of BOTH small (2×2) and medium (4×2) widgets on a physical iPhone (layout fit, truncation, light/dark themes).
- Verify background refresh in widget context without re-authentication (WebView cookie persistence across runs); measure real iOS refresh cadence (iOS schedules widget reloads, `refreshAfterDate` is a hint).
- Record limitations and troubleshooting steps in `README.md` / `README.ru.md`.

## M3 — v0.1.0 release and maintenance (open)

- Publish `v0.1.0` GitHub Release after required CI passes, on-device verification of small 2×2 / medium 4×2 layouts, and install instructions are confirmed against the release assets.
- Remaining optional later scope (only if explicitly requested by owner): additional operators, large widget layout, other tariff/account extras. Do not expand scope automatically.
