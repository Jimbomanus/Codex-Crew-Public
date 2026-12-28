# Performance and verification

## Measurements

On the development Mac, a release app launched directly with `--demo` was sampled eight times at one-second intervals after a four-second warmup. The app averaged 1.65% CPU and 68.8 MiB RSS. Newly launched WebKit processes averaged 4.53% CPU / 23.9 MiB for GPU, 3.41% / 45.9 MiB for WebContent, and 0% / 10.4 MiB for Networking. The sum was approximately 9.6% CPU and 149 MiB RSS.

A separate launch using a temporary `CODEX_HOME` with a synthetic parent and child averaged 3.33% CPU and 76.2 MiB RSS for the native process over six one-second samples after five seconds of warmup. Core Graphics reported an on-screen 288 × 163 pt window at layer 3.

These are observations from the build available during QA. They depend on display configuration, activity, macOS scheduling, and WebKit process reuse. The `ps` CPU values are its reported averages, and summed RSS can count shared pages more than once. New WebKit PIDs are identified by comparison with the initial process list, so attribution is approximate. No session contents or window titles were collected.

## Repeat the checks

From the Crew source directory, build the app with `make build`. Run `make test` for the Node drawing checks, synthetic Feed lifecycle checks, and native compilation. Run `bash tests/ui.sh` in a macOS GUI session for the WebKit interface tests. These cover the inspector, wardrobe, settings, nested workers, office, and animation viewer. Run `bash tests/overlay.sh` in a macOS GUI session for native hit testing, transparent corner passthrough, visibility, and inspector layout. The standard test also checks Windows CommonJS syntax. Windows behavior requires testing on Windows.

Run `python3 tests/measure.py demo` or `python3 tests/measure.py live` to sample a temporary app instance. The live measurement uses only generated fixtures in a temporary directory. Add `--seconds 12 --warmup 5` to adjust the sampling period. The script closes only the instance it launches.

To include window dimensions, compile the probe with `swiftc tests/window-probe.swift -o /tmp/crew-window-probe` and pass `--probe /tmp/crew-window-probe`. The probe prints dimensions and layer for the supplied PID.

## Release checks

The WebKit suite passed 13 checks including rendered canvas pixels, nested indentation, worker selection, large office and animation controls. The native overlay check ran with a temporary empty home and local test coordinates. It confirmed the panel was clear, accepted a character hit, ignored a transparent corner, hid and reopened, and resized for the inspector. It did not send clicks to any other application. Physical multi-monitor dragging, full-screen switching and login registration still require hands-on validation.

Targets were under 1% at idle, under 5% during ordinary animation, and under 150 MB where practical. The initial six-person demo exceeded the CPU target across the observed processes. The follow-up profile reports the native process separately and cannot establish that the total application met those targets.
