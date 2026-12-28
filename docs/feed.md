# Local activity feed

Crew reads rollout-*.jsonl in ~/.codex/sessions, or the sessions directory under CODEX_HOME if set in the app environment. See [discovery](discovery.md) for the interface decision. This format is private to the installed Codex version and may change. The app has no privileged connection to Codex, and cannot determine the frontmost conversation. Choose a root in the inspector when several threads are active.

## What was observed

A live smoke run on the build Mac saw two recent conversation roots. The current conversation had three real child IDs pointing at its root. Two were working and one had finished. A fourth appeared during observation. The adapter merged the spawn and child log by ID. The live smoke run used the initial reader with a reconciliation timer. The final implementation uses native DispatchSource file and directory notifications, tested separately with synthetic logs.

| Source | Interpretation |
| --- | --- |
| session_meta | Stable thread ID, parent_thread_id or source.subagent.thread_spawn, nickname and optional role. Each child may itself be a parent. |
| task_started, task_complete, turn_aborted | Active, completed or cancelled turn. A later turn can resume the same identity. Completion does not imply the thread was closed. |
| item_completed with SubAgentActivity | A started or completed child can appear before its own log. Interaction signals communication only. Crew never treats an arbitrary message recipient as a new worker. |
| function_call and custom_tool_call, matching output IDs | Observed tool interval. Completion does not establish success. Short actions linger visually for 2.4 seconds after completion, with no running tool label. |
| CommandExecution.parsed_cmd, FileChange, ImageView, ContextCompaction, Extension | Read, search, edit, view, compaction, web search and image generation where emitted. Some items are available only after completion. |
| turn_context, token_usage_record, token_count | Model, cumulative total tokens, last reported total divided by model context window rounded to 0.1%, primary usage percentage and reset timestamp. The last request ratio is not an exact measurement of current memory. Unavailable fields are omitted. |

Command categories such as test, build and Git are inferred from recognizable command prefixes. A pass or fail indicates the exit code of a command classified as a test, never individual test counts. Wrapped exec calls may contain several operations. The inference can miss or misclassify these. Thinking during an otherwise silent active turn is a visual inference. No private reasoning is accessed. Explicit failure, closure and permission events depend on producer support and were not confirmed in this live run.

## Boundaries and recovery

The native decoder selects metadata fields. Command arguments, wrapper input and command arrays are examined transiently for classification and never evaluated or sent to the web view. Messages, reasoning, patches, filenames, outputs and credentials are excluded from the projection. No prompts, task descriptions, command strings, raw logs or activity history are written by this adapter. No login, accessibility, screen capture, network or extra model access is required.

A serial queue handles changes, reads new complete records by offset and rechecks file identity and an in-memory boundary fingerprint. Partial lines wait for the next write. Batches are ordered by timestamp. Older state transitions, duplicate call IDs and unchanged snapshots are suppressed. Pending calls are capped at 32 and recent completion IDs at 128 per worker. Quiet active sessions become unknown after ten minutes. A long legitimate tool can also go quiet.

Startup and reconciliation consider the newest 128 files modified within 24 hours. Large files recover the first line within 1 MiB and the latest 2 MiB. Older history, oversized records, unflushed tools, missing or archived parents and logs outside this window may be unavailable. A missing parent can prevent a child from appearing in the selected tree. File notifications cover tracked files and a bounded set of directories. Reconciliation runs every three minutes, on wake via recover(), and every three seconds if a necessary watch cannot be installed. Resuming an old untracked log may take until reconciliation. No writes to Codex are needed.

## Test interface

Run make test from the project directory. The native fixture constructs Feed(directory: scratchURL) with a snapshot closure on the main queue. Retain the instance, call start(), run the main loop, then call stop(). The optional directory is the sessions directory itself. Feed.recover() requests an immediate scan. Snapshots are complete arrays keyed by thread ID, with null parent for roots and epoch milliseconds for timestamps. Demo mode is a separate data source.

Internal approval review logs tagged guardian_review can also carry a parent ID on this host. Crew explicitly excludes those session identities. They are not user-delegated developers.
