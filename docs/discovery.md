# Feasibility at build time
Observed on Apple Silicon, macOS 27.3, Swift 6.4.4. ChatGPT.app uses com.openai.codex and ships codex-cli 0.180.0-alpha.5.1. No standalone Codex.app, npm or cargo on PATH. The active rollout contained session_meta, turn_context, task_started, custom_tool_call, function_call and token_count. We inspected field names, excluding message content. These files are a local implementation detail subject to change.

| Interface | Evidence | Fit |
|---|---|---|
| [Busy Clawd](https://github.com/samyin999/busy-clawd) | Claude-specific plugin with registration, activity dispatch, wardrobe and time-based animation | Conceptual reference only. All art and code created independently. |
| [Codex hooks](https://developers.openai.com/codex/hooks/) | Pre/PostToolUse, PermissionRequest, SubagentStart/Stop, compaction, session and turn boundaries | Supported option for future opt-in integration, requires trusted command hooks, no automatic changes here |
| [App server](https://developers.openai.com/codex/app-server/) | Installed generate-ts ServerNotification includes thread/status/changed, turn/started, item/started and completed, thread/tokenUsage/updated. Collab tool items carry lifecycle metadata. | Suitable for a client controlling its own connection. No verified passive subscription to all existing Desktop activity. No connection to private sockets. |
| [CLI](https://developers.openai.com/codex/noninteractive/) and [SDK](https://developers.openai.com/codex/sdk/) | exec --json confirmed locally. SDK can launch tasks. | Requires owning execution. Crew never starts inference. |
| Desktop plugin / embedded pet | No verified public API for injecting arbitrary UI into the composer and observing existing threads | External overlay |
| Local rollouts | Already produced by this installation. No hook or alternate launcher needed | Preferred for passive use. Latency and coverage depend on what the host flushes. |
| AppKit and Core Graphics | NSPanel, NSScreen, CGWindowListCopyWindowInfo | Native tracking from window geometry without reading screen pixels. Composer position estimated. |

AppKit and WebKit avoid a bundled browser runtime or an additional Rust toolchain on macOS. Local Canvas code doubles as an offline, portable standalone demo. The integration boundary is a sanitized snapshot, never a command channel.
