# Native smoke profile

Measured the rebuilt arm64 macOS app by launching its executable directly. Each mode used eight `ps` samples approximately one second apart after a four-second warm-up. CPU is the mean of the reported process CPU percentages, and RSS is the mean resident set size. These are brief observations on this machine, not sustained-load benchmarks.

| Mode | Mean CPU | Mean RSS | Observed on-screen window |
| --- | ---: | ---: | --- |
| Live | 1.00% | 76.6 MiB | 800 × 163, layer 3 in all eight samples |
| Idle, empty CODEX_HOME, isolated bundle ID | 1.50% | 75.6 MiB | 180 × 163, layer 3 in all eight samples |
| Demo | 0.94% | 74.8 MiB | 544 × 407, layer 3 in all eight samples |

Live used the existing local session feed. Idle used an empty synthetic home and a copy with a separate bundle identifier to isolate preferences. Demo used the app's `--demo` flag. Only window geometry was inspected. Each process was terminated after its own measurement.

The live window remained 800 × 163 throughout the sample. With the default attached layout and 2× scale, the source maps this to seven seats in one row, including the lead. Geometry alone cannot confirm how many workers were active. An earlier idle run changed window size during sampling, so the table reports a separate isolated rerun with stable geometry.

The process-tree sample found no direct or recursive children of the app, so the figures exclude WebKit processes launched independently by macOS. Their association could not be established from the process tree. Click-through and interactive menu actions were not verified in this run because synthetic clicks could reach unrelated applications. The implementation uses hit regions to switch mouse-event handling.
