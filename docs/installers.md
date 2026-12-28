# Building desktop installers

The [download table](../README.md#download-and-install) is the easiest way to install Crew. These steps are for contributors.

The Electron host in `windows/` serves both x64 platforms. On Windows 11 or Ubuntu 24.04 with Node 24, run the following from the source root.

```sh
cd windows
npm ci
npm run demo
```

Quit the demo before running `npm start` to test the local feed. Use `npm run installer` on Windows for the per-user NSIS installer. On Linux, run `npm run linux` for the DEB and AppImage. Output goes to `windows/dist/`. Building requires internet access to fetch dependencies and packaging tools.

The GitHub workflow builds on separate Windows and Linux runners. It publishes only when both builders succeed and all three assets exist. SHA256SUMS.txt records the files produced by that run. Use `Get-FileHash .\\Codex-Crew-Windows-x64.exe` in PowerShell, or `sha256sum Codex-Crew-Linux-x64.deb` in a Linux terminal, to compare your download against that manifest.

The Windows host uses native geometry for the estimated composer position. Linux uses the primary display corner as a starting point. Switch to Floating to reposition it. Linux does not register launch-at-login automatically. The local feed uses `$CODEX_HOME/sessions` or `~/.codex/sessions`. Remote-only work may be absent.
