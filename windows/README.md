# Codex Crew for Windows 11 and Linux

[Download ready-to-use installers](../README.md#download-and-install) · [Linux and Windows build guide](../docs/installers.md)

The Windows host uses Electron for the transparent overlay, tray controls and file dialogs. It loads the shared Crew canvas and starts in live mode. Find **Codex Crew** in the notification area, including its overflow menu. The tray opens the inspector, wardrobe, settings, and offline demo. It also offers a launch-at-login option after installation.

## Build on Windows

Use Windows 11 x64 with Node.js 24 and npm. Keep the parent `web` and `assets` directories beside this directory. The first dependency install and package build need access to npm and the Electron and NSIS build downloads.

```powershell
cd windows
npm ci
npm run demo
```

For live mode, run `npm start`. For a per-user installer, run `npm run installer` and use `dist\Codex-Crew-Windows-x64.exe`. The built installer bundles the app for offline installation. It is unsigned unless signing is configured for distribution. Uninstall through **Settings → Apps → Installed apps**.

## Local data and placement

The feed reads recent `rollout-*.jsonl` files under `%USERPROFILE%\.codex\sessions`, or under `$env:CODEX_HOME\sessions` if that environment variable is set at launch. Crew follows recorded parent IDs and child lifecycle events. Windows uses recorded worker names where available and uses fixed tool labels. The adapter sends only selected metadata to the renderer. It ignores guardian review sessions, excludes prompts, command text, tool outputs and files referenced by Codex, and never modifies the rollout directory. Demo mode stops the watcher. Wardrobe presets, photos and settings are local.

Attached mode estimates the composer position using the visible Codex window bounds. If geometry is unavailable, the overlay uses the primary display corner. Floating and Office modes can be repositioned. Transparent gaps use cursor-based click-through while sprites and controls receive clicks. The renderer is sandboxed and loads only bundled resources. The app has no update client or telemetry.

The source and feed were checked on macOS. GitHub Actions builds the installer on Windows. Interactive setup, native geometry and login registration still need hands-on testing. The local rollout format can change. Coverage depends on Codex writing accessible rollout files under the configured location. This build command targets x64.

Implementation references. [Electron window APIs](https://www.electronjs.org/docs/latest/api/browser-window/) · [DWM window attributes](https://learn.microsoft.com/en-us/windows/desktop/api/dwmapi/nf-dwmapi-dwmgetwindowattribute) · [NSIS packaging](https://www.electron.build/v26/docs/nsis/).
