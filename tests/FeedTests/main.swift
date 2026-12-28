import Foundation

// Synthetic fixtures only. The test never opens the user's Codex sessions.
let root = FileManager.default.temporaryDirectory.appendingPathComponent("crew-feed-test-" + UUID().uuidString)
try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
defer { try? FileManager.default.removeItem(at: root) }
let file = root.appendingPathComponent("rollout-parent.jsonl")
let child = root.appendingPathComponent("rollout-child.jsonl")
let date = ISO8601DateFormatter()
date.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
let base = Date().addingTimeInterval(-30)
var sequence = 0
func line(_ type: String, _ payload: [String:Any]) throws -> String {
    sequence += 1
    let record: [String:Any] = ["timestamp": date.string(from: base.addingTimeInterval(Double(sequence) * 0.1)), "type": type, "payload": payload]
    return String(decoding: try JSONSerialization.data(withJSONObject: record), as: UTF8.self) + "\n"
}
func append(_ url: URL, _ text: String) throws {
    let h = try FileHandle(forWritingTo: url)
    defer { try? h.close() }
    try h.seekToEnd()
    try h.write(contentsOf: Data(text.utf8))
}
func create(_ url: URL, _ text: String) throws { try Data(text.utf8).write(to: url) }
func require(_ condition: @autoclosure () -> Bool, _ message: String) {
    if !condition() { fatalError(message) }
}
var snapshots = [[[String:Any]]]()
let feed = Feed(directory: root) { rows in snapshots.append(rows) }
func waitFor(_ message: String, _ check: () -> Bool) {
    let deadline = Date().addingTimeInterval(6)
    while !check() && Date() < deadline {
        RunLoop.current.run(until: Date().addingTimeInterval(0.05))
    }
    require(check(), "Timed out: " + message)
}
func row(_ id: String) -> [String:Any]? { snapshots.last?.first { $0["id"] as? String == id } }
func event(_ type: String, _ fields: [String:Any] = [:]) throws -> String {
    var p = fields; p["type"] = type
    return try line("event_msg", p)
}
let secret = "PRIVATE_SENTINEL_DO_NOT_EXPORT"
try create(file, line("session_meta", ["id":"parent"]) + event("task_started", ["turn_id":"turn-1"]))
feed.start()
waitFor("initial active parent") { row("parent")?["status"] as? String == "active" }
let review = root.appendingPathComponent("rollout-review.jsonl")
try create(review, line("session_meta", ["id":"review-private", "thread_source":"guardian_review"]) +
    event("task_started", ["turn_id":"review-turn"]))
let call = try line("response_item", ["type":"custom_tool_call", "name":"exec", "call_id":"call-1",
    "input":"tools.exec_command({cmd:\"npm test\"})", "private":secret])
try append(file, call)
waitFor("test tool begins") { row("parent")?["activity"] as? String == "test" }
RunLoop.current.run(until: Date().addingTimeInterval(0.5))
require(row("review-private") == nil, "guardian review must stay excluded")
try append(file, event("token_count", ["info":["total_token_usage":["total_tokens":1234],
    "last_token_usage":["total_tokens":200], "model_context_window":1000],
    "rate_limits":["primary":["used_percent":12.5]]]))
waitFor("usage") { row("parent")?["tokens"] as? Int == 1234 }
require(abs((row("parent")?["context"] as? Double ?? 0) - 20) < 0.01, "context percentage")
try append(file, line("response_item", ["type":"custom_tool_call_output", "call_id":"call-1", "output":secret]))
waitFor("tool finished") { row("parent")?["tool"] == nil }
let spawn = try event("item_completed", ["item":["type":"SubAgentActivity", "kind":"started", "agent_thread_id":"child"]])
try append(file, spawn)
waitFor("spawn placeholder") { row("child")?["parent"] as? String == "parent" }
try create(child, line("session_meta", ["id":"child","parent_thread_id":"parent","agent_nickname":"Pip"]) +
    event("task_started", ["turn_id":"child-turn"]))
waitFor("child metadata") { row("child")?["name"] as? String == "Pip" }
let ending = try event("task_complete", ["turn_id":"child-turn", "last_agent_message":secret])
let middle = ending.index(ending.startIndex, offsetBy: ending.count / 2)
try append(child, String(ending[..<middle]))
RunLoop.current.run(until: Date().addingTimeInterval(0.5))
require(row("child")?["status"] as? String == "active", "partial line must not apply")
try append(child, String(ending[middle...]))
waitFor("completed child") { row("child")?["status"] as? String == "completed" }
try append(file, event("turn_aborted", ["turn_id":"turn-1"]))
waitFor("cancel parent") { row("parent")?["status"] as? String == "cancelled" }
let encoded = String(decoding: try JSONSerialization.data(withJSONObject: snapshots), as: UTF8.self)
require(!encoded.contains(secret) && !encoded.contains("npm test"), "private payload leaked")
// Replacement must reset the cursor and read the new inode.
let replacement = root.appendingPathComponent("replacement")
try create(replacement, line("session_meta", ["id":"replacement"]) + event("task_started", ["turn_id":"new"]))
_ = try FileManager.default.replaceItemAt(file, withItemAt: replacement)
waitFor("replacement inode") { row("replacement")?["status"] as? String == "active" }
feed.stop()
RunLoop.current.run(until: Date().addingTimeInterval(0.4))
let count = snapshots.count
try append(file, event("task_complete", ["turn_id":"new"]))
RunLoop.current.run(until: Date().addingTimeInterval(0.5))
require(snapshots.count == count, "feed published after stop")
print("PASS synthetic Feed lifecycle, partial writes, rotation and privacy")
