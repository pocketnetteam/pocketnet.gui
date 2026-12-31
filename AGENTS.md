# PocketNet / Bastyon Agent Guide

This file is the project-specific operating guide for AI coding agents working in this repository. Keep changes small, evidence-based, and aligned with the existing PocketNet/Bastyon code style.

## Project Map

- This repository is the Bastyon/PocketNet GUI: a web, Electron, and Cordova/mobile application for the PocketNet blockchain social network.
- The frontend uses a custom legacy JavaScript module system. Most UI features live under `components/<module>/` with `index.js`, `index.less`, compiled `index.css`, and `templates/*.html`.
- `js/_map.js` is the module registry and build map. New or newly exposed modules usually need entries there.
- Core client behavior lives in `js/lib/client/`, `js/satolist.js`, `js/kit.js`, `js/app.js`, and `js/user.js`.
- Localization strings live in `localization/*.js`. User-facing text should be localized instead of hardcoded in templates or modules.
- `proxy16/` is a separate Node proxy/backend layer. RPC allowlists, signatures, node management, notifications, cache, and server behavior are maintained there.
- Build and packaging are driven by `package.json`, `minimize.js`, `tpls/`, `config/*.json`, Electron Builder config, and Cordova templates/resources.

## Before Changing Behavior

- Inspect the local implementation before editing. For UI work, read the module's `index.js`, templates, styles, related localization, and call sites.
- For navigation or page exposure, check `js/_map.js`, `js/app.js`, menu modules, and the relevant container such as `components/userpage`.
- For feed, post, wallet, transaction, or account behavior, inspect `components/lenta`, `components/post`, `components/pkoin`, `components/wallet`, `components/transactionslist`, and `components/transactionview` as applicable.
- For blockchain/RPC-facing work, inspect `js/lib/client/sdk.js`, `js/lib/client/api.js`, `js/satolist.js`, `proxy16/node/rpc.js`, `proxy16/node/manager.js`, and relevant proxy cache/server files.
- Prefer `rg` and targeted reads. Avoid broad searches through `node_modules`, generated bundles, build output, or release artifacts unless there is a specific reason.

## Coding Rules

- Follow the existing ES5/legacy JavaScript style in the touched area: `var`, function expressions, underscore helpers, `deep(...)`, `self`, `essenses`, `renders`, `actions`, and `events` patterns are common.
- Keep module changes scoped. Do not introduce broad refactors, new frameworks, or new architectural patterns for narrow fixes.
- Avoid mutating shared objects and arrays when a small copy is reasonable. Be especially careful with SDK state, cached objects, user info, shares, comments, wallet data, and transaction objects.
- Do not edit generated or minified bundles such as `js/join.min.js`, `chat/matrix-element*`, `dist/`, or compiled release artifacts unless the task explicitly requires generated output.
- Styles: when a `.css` file has a sibling `.less` file with the same base name (for example `components/<module>/index.less` and `index.css`), the `.less` file is the only source of truth. Edit only the `.less` file and never edit that `.css` by hand.
- After changing any `.less` file, recompile it into the `.css` file with the same name in the same directory, e.g. `npx lessc components/<module>/index.less components/<module>/index.css`, and include both files in the change. If compilation fails, fix the LESS; do not patch the CSS instead.
- Edit a `.css` file directly only when no `.less` file with the same base name exists next to it.
- Keep functions small when adding new code. Use early returns to avoid deep nesting.
- Preserve existing public names and URL shapes unless the task explicitly changes them.

## Frontend Rules

- UI modules should update behavior, templates, localization, and styles together when the visible interface changes.
- Preserve desktop, mobile, Electron, Cordova, and web behavior. Check `self.app.mobileview`, `window.cordova`, `_Electron`, `inWnd`, `inTooltip`, and anonymous/authenticated states before changing flow.
- For `userpage` changes, keep left-menu reports, mobile report behavior, history parameters, and embedded module loading consistent with existing reports.
- Do not hardcode English labels in templates. Add localization keys to the relevant `localization/*.js` files.
- Treat user-generated content as untrusted. Preserve existing XSS/sanitization helpers and escaped template output.
- For interactive UI, verify that loading, empty, error, and permission states are handled.

## Data, RPC, And Blockchain Rules

- Blockchain actions and RPC calls are sensitive. Confirm method availability, parameter order, auth requirements, caching, and response shape before wiring UI.
- Public node RPC exposure is controlled in `proxy16/node/rpc.js` and related manager/cache code. Keep allowlists and method signatures in sync.
- Client RPC wrappers often pass through `js/lib/client/sdk.js`, `js/lib/client/api.js`, and `js/satolist.js`. Reuse existing wrappers and cache patterns when possible.
- Wallet, private key, account, transaction, and signing flows require extra care. Never log secrets, private keys, mnemonics, auth tokens, or raw credentials.
- When displaying blockchain data, prefer explicit empty and pagination states. Do not assume every node response field is present.

## Security Rules

- Never expose or persist private keys, mnemonics, passwords, tokens, or signing material outside existing secure flows.
- Validate and sanitize external inputs, URL parameters, miniapp messages, RPC payloads, and user-generated text.
- Keep error messages user-safe. Avoid leaking implementation details, secrets, request headers, or private node data.
- For miniapps and iframe communication, preserve origin checks, sandbox assumptions, and postMessage boundaries.
- For moderation, auth, payments, donations, boosts, staking, and wallet flows, review surrounding code and similar call sites before editing.

## Verification

- Run `npm test` after code or test changes and before reporting completion. Keep unit tests passing in the CI environment, which installs only `proxy16` dependencies before running them. If tests fail, investigate and fix the cause, then rerun the suite. Report any checks that could not be run.
- For docs-only changes, run `git diff --check` and read the final Markdown.
- For frontend module changes, run a targeted build such as `npm run dev:bastyon` or the relevant `minimize.js` command, then manually verify the affected route in browser/Electron when practical.
- For full GUI build verification, use `npm run build`.
- For proxy changes, run `npm run build:proxy16` from the repository root or `npm run build` inside `proxy16`.
- For Electron runtime checks, use `npm start` or `npm run start:test` when the task needs the desktop shell.
- For any Android change (Cordova plugins, npm packages, `cordova-android` or SDK/Gradle versions, `tpls/package.cordova.json.tpl`, `tpls/config.xml.tpl`, local plugins in `cordova/<plugin>/`, or Android CI steps), run `npm run check:android` from the repository root. It regenerates the Cordova files from the templates, clears the `cordova/plugins` cache (gitignored and not changed by branch switches, so it can keep a stale copy of a local plugin), recreates the Android platform from scratch, and builds/runs the app. Run it in the background and report the result. If `cordova platform rm android` fails with `EBUSY` (files locked), stop the Gradle/Kotlin daemons first (`cordova/platforms/android/tools/gradlew.bat --stop`) and retry.
- If a command is unavailable or too expensive for the current task, state exactly what was not run and why.

## Git And Generated State

- The working tree may contain user changes. Do not revert unrelated files.
- Before summarizing work, inspect `git diff --check` and the relevant diff.
- Do not commit, push, publish, deploy, or change third-party services unless explicitly asked.
- Avoid changing lockfiles, generated assets, or platform packaging files unless dependency/build work requires it.

## Templates Generated By minimize.js

- Several files are gitignored and regenerated by `minimize.js` from `tpls/<name>.tpl` (see the `tpls` array in `minimize.js`). Edits to the generated copies are lost on the next build and never reach CI. Always edit the `tpls/*.tpl` source.
- Template → generated file:
  - `tpls/package.cordova.json.tpl` → `package.cordova.json` → copied to `cordova/package.json`.
  - `tpls/config.xml.tpl` → `config.xml` → copied to `cordova/config.xml`.
  - `tpls/indexcordova.html.tpl` → `indexcordova.html` → copied to `cordova/www/`.
  - Also: `index.html`, `index_el.html`, `index.php`, `embedVideo.php`, `external.js`, `openapi.html`, `service-worker.js`, `manifest.json`, `main.js`, `examples.html`, and `dcs/privacy_a.html`, `dcs/privacy_p.html`, `dcs/terms.html`.
- Cordova dependency and plugin versions are changed in `tpls/package.cordova.json.tpl`. Updating the generated `package.cordova.json` and `cordova/package.json` too is fine for local testing, but only the template counts.
- Pin Cordova dependencies to published npm versions. Do not use `git+https://...` or `github:...` master refs: upstream master moves without notice (for example, `cordova-plugin-file` master moved to 9.0.0-dev and broke `cordova-plugin-media`, which requires `^8.0.0`). `cordova-plugin-file` must stay `^8.1.3`.
- Local plugins in `cordova/<plugin>/` (for example, `cordova-plugin-deeplinks`) are tracked in git. Their hooks run `npm install` against their own `package.json`, so keep those dependency ranges capped as well (for example, `plist@5` is ESM-only and breaks `require('plist')`).


## Build Failures Without Code Changes

When a Cordova (Android/iOS) or Electron (macOS/Windows/Linux) build suddenly fails and nothing relevant changed in this repository, assume an external cause first and search the internet early, before rewriting code or secrets.

- Common external causes seen here:
  - A new major version of a dependency pulled through an open range (`>=`, `*`, `latest`, git master refs). Example: `plist@5` (ESM-only) broke the `cordova-plugin-deeplinks` hooks.
  - Upstream master moving under a `git+https://` or `github:` dependency. Example: `cordova-plugin-file` 9.0.0-dev.
  - GitHub Actions runner image updates (`macos-latest`, `ubuntu-latest`, `windows-latest`). Example: the macOS image of 2026-08-31 started rejecting electron-builder ≤ 26.15's keychain password in `security set-key-partition-list` with "The user name or passphrase you entered is not correct". Fixed by upgrading to electron-builder 26.17.0.
  - Toolchain mismatches: system Gradle vs JDK (Gradle 6.x on JDK 17 fails with "Unsupported class file major version 61"), Node version required by build tooling (electron-builder 26 needs Node ≥ 22.12 via `@electron/rebuild`).
  - Expired or changed credentials, agreements, or certificates on Apple/Google/GitHub.
- How to investigate:
  1. Read the full error and find the exact failing step (hook, plugin, tool, command).
  2. Search the web for the exact error message together with the tool name and the current year (for example, `electron-builder "<error text>" github actions macos`). Check GitHub issues and PRs from the last few weeks: other projects usually hit the same breakage at the same time.
  3. Compare what changed outside the repo: release dates of dependencies on npm (`npm view <pkg> time`), runner image version in the CI log (`Set up job` → `Image`), tool versions (`gradle --version`, `java -version`, `node -v`).
  4. Confirm the cause in local code or `node_modules` before changing anything, then prefer the smallest fix: pin or upgrade a version, or update the template/config.
- Cite the sources you used when reporting the cause to the user.


## Related docs

- Local Node Proxy (client-side truncated node manager for Cordova/browser, Electron-parity `direct` proxy): see [`docs/local-node-proxy/README.md`](docs/local-node-proxy/README.md), roadmap in [`docs/local-node-proxy/ROADMAP.md`](docs/local-node-proxy/ROADMAP.md). Agents implementing it should follow [`docs/local-node-proxy/AGENT_CHECKLIST.md`](docs/local-node-proxy/AGENT_CHECKLIST.md). Preferred driver skill: [`.cursor/skills/next-step-local-node-proxy/SKILL.md`](.cursor/skills/next-step-local-node-proxy/SKILL.md) (`next-step-local-node-proxy` — plan phase if missing, else execute next plan step and run `tests/localnode` gates; see [`docs/local-node-proxy/TESTING.md`](docs/local-node-proxy/TESTING.md)).
- Tor Asset Transport (frontend raw HTTP for miniapp icons/manifests/HTML and Tor-aware host fetches; keep RPC JSON-only): see [`docs/tor-asset-transport/README.md`](docs/tor-asset-transport/README.md), roadmap in [`docs/tor-asset-transport/ROADMAP.md`](docs/tor-asset-transport/ROADMAP.md). Agents should follow [`docs/tor-asset-transport/AGENT_CHECKLIST.md`](docs/tor-asset-transport/AGENT_CHECKLIST.md) and [`docs/tor-asset-transport/TESTING.md`](docs/tor-asset-transport/TESTING.md).

## Current Boost Context

- Boost is a content advertising action, not just a generic wallet transaction.
- The boost action is represented by `ContentBoost` in `js/kit.js`, triggered from post/feed flows as `liftUpThePost`, and sent through action handling in `js/lib/client/actions.js`.
- Boosted content is injected into feeds through `getboostfeed` and related client/proxy RPC paths.
- Existing advertising and monetization UI lives in `components/advertising`, `components/earnings`, `components/monetization`, and `components/userpage`.
- For future boost history work, treat sent and received boosts as public content/advertising history tied to an address, with wallet implications but a primary home in advertising/profile context.
