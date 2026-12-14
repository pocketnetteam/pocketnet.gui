# Building Bastyon from source

This guide explains how to build and run the Bastyon desktop application (Electron) from this repository, and how to package it into an installer.

Mobile apps (Android/iOS, built with Cordova) are not covered here. See the `check:android` and `check:ios` scripts in `package.json` and the Cordova job in `.github/workflows/build.release.yml`.

## Requirements

- Git
- Node.js 22 (22.12 or newer) and npm. The release workflow uses Node.js 22. `electron-builder` 26 needs Node.js 22.12 or newer.
- About 1 GB of free disk space for the source code and `node_modules`, plus about 600 MB for each packaged build in `dist/`.
- Linux only, for packaging: `binutils` and `rpm` (on Debian/Ubuntu: `sudo apt install binutils rpm`).

Use npm. Yarn is not needed.

## 1. Get the code

```bash
git clone https://github.com/pocketnetteam/pocketnet.gui.git
cd pocketnet.gui
```

To download only the latest version without the full history (about 500 MB instead of about 1.3 GB), add `--depth 1`.

## 2. Install dependencies

```bash
npm install
```

This installs every dependency at the version recorded in `package-lock.json`. That includes Electron, `electron-builder` and the Grunt tooling for the proxy.

> **Do not install packages one by one** (for example `npm install electron-context-menu`). Some dependencies are declared without a version range in `package.json`, so a separate install pulls the newest major version, which may be an ES module. The app then fails to start with `ERR_UNSUPPORTED_ESM_URL_SCHEME ... Received protocol 'electron:'` (see [#1529](https://github.com/pocketnetteam/pocketnet.gui/issues/1529)). A plain `npm install` in the repository root avoids this.

## 3. Build

```bash
npm run build
```

This runs two steps:

- `npm run build:proxy16` builds the local proxy in `proxy16/` with Grunt.
- `npm run dev:bastyon` runs `minimize.js`, which joins the JavaScript and CSS and generates `index.html`, `main.js`, `manifest.json` and other files from the templates in `tpls/`.

Run it again after every change to the code. Generated files are overwritten on each build, so edit the `tpls/*.tpl` sources rather than the generated copies.

## 4. Run

```bash
npm start
```

This starts Electron in development mode (`electron . --development`). On the first start the app checks the list of public nodes. Lines such as `<ip>:38881 { code: 408, error: 'timeout' }` in the terminal mean that some of these nodes are unreachable. This is expected, and the feed loads once the app finds a working node.

Only one copy of the app can run at a time. If another Bastyon window is open (an installed release or a second `npm start`), the new one quits immediately without an error.

## 5. Package an installer (optional)

Installers are written to `dist/`. These are the scripts that the release workflow (`.github/workflows/build.release.yml`) runs after steps 2 and 3:

| Platform | Command | Output |
|---|---|---|
| Linux x64 | `npm run distl` | `.deb`, `.rpm`, `.AppImage` |
| macOS | `npm run distm` | universal `.dmg`, signed and notarized |
| Windows | `npm run dist` | NSIS installer (x64 and ia32) |

To get an unpacked app folder without an installer, use `npm run packl` (Linux) or `npm run pack` (Windows).

The bundled Tor binaries in `tor/linux` are x86-64 only, so the Linux build targets x64.

### macOS without an Apple Developer certificate

`npm run distm` expects a signing certificate and Apple notarization credentials. For a local, unsigned build of the app folder only:

```bash
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder -m --dir --arm64 -c.mac.notarize=false
```

On an Intel Mac, use `--x64` instead of `--arm64`. The app is written to `dist/mac-arm64/Bastyon.app`. The build log shows `Skipping notarization` and an error about missing authentication properties. This is expected. When you run a local build, an `ENOENT ... app-update.yml` message from the updater is also expected, because the build is not published.

## Troubleshooting

- **`npm ci` fails with "package.json and package-lock.json are not in sync"**: use `npm install` instead.
- **`ERR_UNSUPPORTED_ESM_URL_SCHEME` on start**: a dependency was installed separately at a newer major version. Delete `node_modules` and run `npm install` again (step 2).
- **The app closes right after start**: another copy of Bastyon is already running. Close it first.

---

Tested on macOS 15.5 (Apple M2) with Node.js 22.14 and npm 10.9.2 at commit `54d8ed2`: steps 1–4, and the unsigned macOS build in step 5. The Linux and Windows packaging commands come from the release workflow and were not run for this guide.
