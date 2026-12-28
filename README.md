# Codex Crew

A local pixel-art companion for Codex. The lead wears a mint-trimmed hood. Smaller developers represent real child threads when the host records them. Independent project, unaffiliated with OpenAI.

![Studio animation](assets/Studio.gif)

## Download and install

Choose one download. The desktop packages include their runtime. You don't need npm, Node.js or a developer account.

| System | Download | What to do |
| --- | --- | --- |
| Windows 11 x64 | [Windows installer](https://github.com/Jimbomanus/Codex-Crew-Public/releases/latest/download/Codex-Crew-Windows-x64.exe) | Open the EXE. It installs for your account and launches Crew. Look in Start or the notification area. |
| Ubuntu / Debian x64 | [Linux package](https://github.com/Jimbomanus/Codex-Crew-Public/releases/latest/download/Codex-Crew-Linux-x64.deb) | Open the DEB with your software installer, click Install, then launch Codex Crew from Applications. |
| Other Linux x64 | [Portable AppImage](https://github.com/Jimbomanus/Codex-Crew-Public/releases/latest/download/Codex-Crew-Linux-x64.AppImage) | Save the file, enable **Allow executing file as program** in Properties → Permissions, then double-click it. |
| Apple Silicon | [Mac ZIP](https://github.com/Jimbomanus/Codex-Crew-Public/raw/refs/heads/main/releases/Codex-Crew-macOS-arm64.zip) | Unzip and drag the app into Applications. |
| Browser | [Offline demo](https://github.com/Jimbomanus/Codex-Crew-Public/raw/refs/heads/main/releases/Codex-Crew-Demo.html) | Download the HTML and open it locally. Scripted activity only. |

Windows and Linux downloads are unsigned. The Mac app is ad-hoc signed and has not been notarized. See [release files and checksums](https://github.com/Jimbomanus/Codex-Crew-Public/releases/latest). These are preview builds. Interactive installation and desktop behavior still need testing on physical Windows and Linux systems.

**First launch** — Click the status badge to open Crew, then choose **Open office**. Try **Demo lab** if no local Codex sessions are available. On Linux, Crew starts near the screen edge. Window placement, click-through, tray support and shortcuts depend on your desktop environment, especially under Wayland.

**Linux troubleshooting** — If double-clicking a DEB opens an archive manager, choose Open With → Software Install, or run `sudo apt install ./Codex-Crew-Linux-x64.deb` in the download folder. If AppImage reports a missing FUSE library, use your distribution’s FUSE 2 compatibility package or the DEB. Keep the application sandbox enabled.

**Uninstall** — On Windows use Settings → Apps → Installed apps. On Linux remove the installed package in your software manager or delete the portable AppImage after quitting.

## Shortcuts and resizing

On a Mac use **⌘ Shift C** to show or hide Crew, **⌘ Shift O** for the office, **⌘ Shift I** for the inspector and **⌘ Shift D** to switch between demo and live. Windows and Linux use Ctrl in place of Command. These are global while Crew is running. The Mac menu marks shortcuts that could not be registered. Quit any older copy before launching another build.

Drag the top-right grip on the crew or office outward to enlarge it. Drag the panel’s own grip to change its width and height independently. Settings includes Smaller, Larger and Reset sizes. The crew, compact strip and office remember separate scales. Integer scales give the sharpest results. The screen limits the final size.

## Start on Apple Silicon

1. Open **Codex Crew.app** next to this folder, or unzip **Codex-Crew-macOS-arm64.zip** and drag the app into Applications. Target macOS 13 or later. This build was exercised on macOS 27.3. It is locally ad-hoc signed. It has no Developer ID signature or Apple notarization. If your Mac blocks an externally downloaded copy, build from the reviewed source on that Mac.
2. Launch once. Look for **Crew** in the menu bar. A live window initially follows the visible Codex or ChatGPT window. Without a matching window it sits near the screen edge. No Dock icon is expected.
3. Start a Codex turn as usual. **LIVE** reports the selected local session. A tilde marks inferred activities. **NO FEED** means no compatible root is available. **STALE** means activity has gone quiet and its current status is unknown. A completed row represents a turn, which can later resume.
4. Click the badge or double-click a developer for the inspector. Use the thread selector when multiple roots are available. Automatic selection follows the latest activity across the trees. It cannot see which chat tab is selected.
5. For a tour choose **Crew → Demo & animation lab**. The amber **DEMO** label remains on screen. Select a scenario or an individual animation. Use **Back to live** to resume observation. Opening the downloaded **Codex-Crew-Demo.html** or opening [web/index.html](web/index.html) in a browser also runs the offline demo, with no native integration.

### Controls

| Gesture | Result |
| --- | --- |
| Hover / click | Status tooltip / cosmetic wave |
| Secondary click | Closet, with per-character and role defaults, JSON presets and a live preview |
| Drag | Pick up a character. A single actor moves the panel into floating mode. In groups a worker returns to their assigned seat. Drag the office floor to move the office. |
| Crew list | Select a worker, pet them, offer a snack, or edit their appearance |
| Settings | Choose layout, scale, theme, color override, privacy, reduced motion, focus, group photo or hide |
| Attached offset | Adjust the feet height above the bottom of the window, in screen points. Default 145. Different composer sizes need different offsets. |
| Badge with a page number | Advance to the next team group. Double-click a character or use the menu bar for the inspector. |
| Escape / Show or Hide | Close controls / toggle the overlay. Center on this display recovers an offscreen panel. |

The five visible modes are attached, floating, compact, office and minimal. Hide is temporary. Small teams have reserved seats. Large crews page in groups of 15 helpers with a repeated lead. Office shows up to 32 together. Finishing workers hand reports to an on-screen parent in sequence, walking over for adjacent seats and sending a sheet across longer distances, and stay available for inspection. Arrival and handoff gestures are best effort when switching sessions or pages. The animation lab supports 1–24 characters, direction, layer masks, playback rate, 16 scenarios and 60 named sequences. Choose **Follow scenario** to leave a single-action loop. Closet edits and other visual preferences can persist during demos.

## Data and permissions

The macOS adapter watches local rollout files under the app process's CODEX_HOME/sessions, defaulting to ~/.codex/sessions. Finder may not inherit shell environment variables. The format is undocumented. It can change, lag, omit events or be disabled. Crew observes files that Codex already writes. No account, additional model calls, hooks, socket access, Accessibility or screen capture permission is needed. The app uses screen geometry and its own pointer hit regions. Local file permissions and macOS policy still apply. Launch at login is opt-in via the Crew menu and macOS Login Items.

The native reader parses selected metadata and briefly examines command fields to classify tools. Only projected metadata enters the renderer. It does not evaluate commands, display hidden reasoning, retain outputs, or send session data over the network. The app stores visual settings, custom names and appearance keys (which can include thread IDs) in local defaults. Privacy hides thread IDs. Live workers display their Codex nickname when recorded, falling back to an agent path or a short ID when unavailable. Custom nicknames are user-visible. Prompt text, filenames, project names, task text and command details are excluded even when privacy is off. Exported presets may include a nickname. Photos contain the visible art, without the inspector.

Read the [integration matrix](docs/discovery.md), [event coverage and recovery bounds](docs/feed.md), [implementation notes](docs/design.md), [initial measurements](docs/performance.md) and [follow-up profile](docs/final-profile.md).

## Build and verification

Run in this directory on Apple Silicon. Install Xcode Command Line Tools if needed with `xcode-select --install`. Node 18+ is used only for the headless tests. The macOS runtime has no third-party dependencies.

```sh
make deps       # check tools
make run        # build and launch live
make demo       # launch a separate demonstration instance
make test       # Node scene and Swift adapter tests, compile the shell
make ui         # WebKit control checks in a graphical Mac session
make assets     # export icon, atlases, stills, WebKit snapshot and GIF
make package    # build the .app, verify signing and create both ZIPs and the standalone demo
```

Build products go next to the source directory. Quit an existing copy before replacing it. The generated atlases have 56 × 56 cells, feet at (28,55), 12 time samples per row, with rows in Art.actions order. Edit [art.js](web/art.js) for the layered sprite geometry and [motion.js](web/motion.js) for timing rules. The live renderer draws from source so wardrobe combinations do not require new sheets.

## Troubleshooting

- **No workers** — Check the selected thread, Focus and Minimal. The host needs to record a child ID and parent link. Sessions older than the recovery window, archived logs, unsupported clients and remote-only work may be absent.
- **Unexpected activity** — Select the intended thread. Short tools may already have finished when their animation plays. A test result is a classified command exit status. Individual test counts, exact current context, approvals, rate-limit incidents and connectivity transitions are not reliably available. The lab can preview more states than a live client emits.
- **Placement** — Adjust the offset, switch to floating or use the menu bar to center. The overlay estimates the input position from the host window. It does not inspect the text field. The badge, character rectangles, open controls and office have interactive areas. Click-through changes at pointer sampling time. Brief overlaps are possible during movement. Hide when using controls directly behind them.
- **App appears twice** — Quit the extra copy from its own Crew menu. The demo command deliberately opens a second instance.
- **Windows and Linux** — See [desktop build notes](docs/installers.md). The browser demo also works independently of the desktop hosts.

## Remove

Turn off **Launch at login**, quit Crew, then move the app to Trash. Optionally remove local preferences with `defaults delete studio.pixelcrew.companion`. Delete any presets or screenshots you exported. Codex settings and session files are left untouched.
