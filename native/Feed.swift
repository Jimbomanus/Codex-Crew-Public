// Local, read-only Codex rollout adapter. All mutable feed state lives on one serial queue.
import Foundation


private typealias Millis = Int64
private func nowMS() -> Millis { Millis(Date().timeIntervalSince1970 * 1000) }

private enum Life: String { case active, idle, completed, failed, cancelled, closed, unknown }
private struct Action {
    let kind: String
    let tool: String?
    let inferred: Bool
    init(_ kind: String, _ tool: String? = nil, inferred: Bool = false) {
        self.kind = kind
        self.tool = tool
        self.inferred = inferred
    }
}
private enum Change {
    case session(String, String?, String?, String?)
    case started(String?, Millis?)
    case ended(String?, Life)
    case model(String)
    case usage(Int?, Int?, Int?, Double?, Double?)
    case toolBegan(String, Action)
    case toolEnded(String)
    case observed(Action)
    case child(String, Life, String?)
}
private struct Event {
    let at: Millis
    let change: Change
}

// Use metadata for exact categories first. The command fallback recognizes a small
// vocabulary at a command boundary. It neither evaluates nor returns its input.
private enum Classify {
    static func command(_ value: String) -> Action {
        let s = value.prefix(320).trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let parts = s.split(whereSeparator: { $0.isWhitespace })
        let executable = parts.first?.split(whereSeparator: { $0 == "/" || $0 == "\\" }).last.map(String.init) ?? ""
        let exe = executable.hasSuffix(".exe") || executable.hasSuffix(".cmd") ? String(executable.dropLast(4)) : executable
        let args = parts.dropFirst().prefix(3)
        let category: String
        switch exe {
        case "pytest","jest","vitest","xctest","ctest","mocha": category = "test"
        case "git","gh": category = "git"
        case "cat" where s.contains(">"): category = "write"
        case "cat","head","tail","less","ls","wc","stat","file","pwd": category = "read"
        case "find","rg","grep","ag","fd": category = "search"
        case "mkdir","touch","tee","cp","mv","install": category = "write"
        case "echo","printf","sed": category = s.contains(">") ? "write" : "terminal"
        case "apply_patch": category = "edit"
        case "lldb","gdb","debugpy": category = "debug"
        case "brew","pip","pip3","gem": category = args.contains("install") ? "install" : "terminal"
        case "swift","cargo","npm","yarn","pnpm","bun","go","make","xcodebuild","python","python3","node","deno","dotnet":
            if args.contains(where: { ["test","--test","pytest","unittest","vitest","jest"].contains($0) }) { category = "test" }
            else if args.contains("install") || args.contains("ci") { category = "install" }
            else if args.contains("build") || ["make","xcodebuild"].contains(exe) { category = "build" }
            else { category = "terminal" }
        case "swiftc","clang","clang++","gcc","tsc","cmake","ninja","rustc": category = "build"
        default: category = "terminal"
        }
        return Action(category, "exec_command", inferred: category != "terminal")
    }

    static func tool(_ name: String, input: String?, arguments: String?) -> Action {
        switch name {
        case "exec":
            let source = String((input ?? "").prefix(640))
            guard let start = source.range(
                of: #"\A\s*(?:// @exec:[^\r\n]*[\r\n]+\s*)?(?:text\(\s*)?(?:await\s+)?tools\."#,
                options: .regularExpression) else { return Action("tap", "exec") }
            let prefix = source[start.upperBound...]
            if prefix.hasPrefix("apply_patch(") { return Action("edit", "exec", inferred: true) }
            if prefix.hasPrefix("web__run(") { return Action("web","exec", inferred: true) }
            if prefix.hasPrefix("image_gen__imagegen(") { return Action("paint","exec", inferred: true) }
            if prefix.hasPrefix("view_image(") { return Action("read","exec", inferred: true) }
            if let mark = prefix.range(of: #"\Aexec_command\(\s*\{\s*["']?cmd["']?\s*:\s*["'`]"#, options: .regularExpression) {
                let text = prefix[mark.upperBound...].prefix { ![34,39,96,59,124,38].contains($0.asciiValue ?? 0) }
                return Action(command(String(text)).kind, "exec", inferred: true)
            }
            return Action("tap", "exec")
        case "exec_command","shell","shell_command","local_shell":
            if let arguments, let a = try? JSONDecoder().decode(CommandArgs.self, from: Data(arguments.utf8)),
               let commandText = a.cmd ?? a.command.map(commandLine) { return command(commandText) }
            return Action("terminal", name)
        case "apply_patch","edit_file": return Action("edit",name)
        case "write_file": return Action("write",name)
        case "read_file","view_image","list_dir": return Action("read",name)
        case "search","grep_files": return Action("search",name)
        case "web_search","web_search_call","web.run": return Action("web",name)
        case "imagegen","image_generation_call": return Action("paint",name)
        case "spawn_agent","followup_task","resume_agent": return Action("delegate",name)
        case "wait_agent","wait","write_stdin": return Action("wait",name)
        case "send_message": return Action("give",name)
        case "close_agent": return Action("goodbye",name)
        case "interrupt_agent": return Action("cancel",name)
        case "sleep": return Action("sleep",name)
        case "update_plan": return Action("plan",name)
        case "request_user_input","request_permissions": return Action("approval",name)
        case "list_agents","list_agent_models": return Action("review",name)
        default: return Action("tap", "tool")
        }
    }
    static func commandLine(_ command: [String]) -> String {
        let shellFlags = ["-c", "-lc", "-cl", "/c", "-command"]
        if command.count >= 3, shellFlags.contains(command[command.count - 2].lowercased()) {
            return command[command.count - 1]
        }
        return command.prefix(4).joined(separator: " ")
    }
    private struct CommandArgs: Decodable { let cmd: String?; let command: [String]? }
}

// Decodable intentionally projects only these fields. No body, reasoning, output,
// file changes, task descriptions, account information or arbitrary tool names cross the boundary.
private struct Record: Decodable {
    let timestamp: String
    let type: String
    let payload: Payload
    struct Payload: Decodable {
        let type, id, parent_thread_id, agent_nickname, agent_path, agent_role, thread_source, model: String?
        let turn_id, name, call_id: String?
        let started_at: Double?
        let info: Usage?
        let rate_limits: Limits?
        let item: Item?
        // The source is either a string or an object. Read only the spawn relationship.
        struct Source: Decodable {
            let subagent: Child?
            let internalSource: String?
            enum CodingKeys: String, CodingKey { case subagent; case internalSource = "internal" }
            struct Child: Decodable {
                let thread_spawn: Spawn?
                let internalKind: String?
                struct Spawn: Decodable { let parent_thread_id, agent_nickname, agent_path, agent_role: String? }

                init(from decoder: Decoder) throws {
                    if let kind = try? decoder.singleValueContainer().decode(String.self) {
                        thread_spawn = nil; internalKind = kind
                    } else {
                        let source = try decoder.container(keyedBy: CodingKeys.self)
                        thread_spawn = try source.decodeIfPresent(Spawn.self, forKey: .thread_spawn)
                        internalKind = nil
                    }
                }
                enum CodingKeys: String, CodingKey { case thread_spawn }
            }
        }
        struct Usage: Decodable {
            let total_token_usage, last_token_usage: Tokens?
            let model_context_window: Int?
            struct Tokens: Decodable { let total_tokens: Int? }
        }
        struct Limits: Decodable {
            let primary: Window?
            struct Window: Decodable { let used_percent, resets_at: Double? }
        }
        struct Item: Decodable {
            let type, kind, status, agent_thread_id, agent_path: String?
            let command: [String]?
            let parsed_cmd: [Parsed]?
            let exit_code: Int?
            struct Parsed: Decodable { let type: String? }
        }
    }
    struct Identity: Decodable { let source: Payload.Source? }
    struct Wrapper: Decodable { let input, arguments: String? }
    struct Extra<T: Decodable>: Decodable { let payload: T }

    static func label(_ value: String?, allowSpaces: Bool = false) -> String? {
        guard let value, (1...72).contains(value.utf8.count),
              value.utf8.allSatisfy({ (65...90).contains($0) || (97...122).contains($0)
                || (48...57).contains($0) || [45,46,95].contains($0) || (allowSpaces && $0 == 32) })
        else { return nil }
        return value
    }

    static func agentName(_ value: String?, path: Bool = false) -> String? {
        let punctuation = CharacterSet(charactersIn: path ? " -_.'’/" : " -_.'’")
        let allowed = CharacterSet.alphanumerics.union(.nonBaseCharacters).union(punctuation)
        guard let value, (1...120).contains(value.utf8.count),
              value.unicodeScalars.allSatisfy(allowed.contains),
              value.unicodeScalars.contains(where: CharacterSet.letters.contains) else { return nil }
        return value
    }

    func normalize(_ data: Data, _ decoder: JSONDecoder) -> Change? {
        let p = payload
        switch type {
        case "session_meta":
            // Internal approval reviews can carry a parent ID but are not delegated workers.
            guard !["guardian_review", "guardian", "memory_consolidation"].contains(p.thread_source ?? ""),
                  let id = Self.label(p.id) else { return nil }
            let source = (try? decoder.decode(Extra<Identity>.self, from: data))?.payload.source
            guard source?.internalSource == nil, source?.subagent?.internalKind == nil else { return nil }
            let spawn = source?.subagent?.thread_spawn
            let parent = Self.label(p.parent_thread_id) ?? Self.label(spawn?.parent_thread_id)
            guard parent != id, (p.thread_source != "subagent" && spawn == nil) || parent != nil else { return nil }
            let name = Self.agentName(p.agent_nickname) ?? Self.agentName(spawn?.agent_nickname)
                ?? Self.agentName(p.agent_path, path: true) ?? Self.agentName(spawn?.agent_path, path: true)
            return .session(id, parent, name,
                            Self.label(p.agent_role ?? spawn?.agent_role, allowSpaces: true))
        case "turn_context", "token_usage_record":
            return Self.label(p.model).map(Change.model)
        case "compacted":
            return .observed(Action("compact"))
        case "response_item":
            switch p.type {
            case "function_call","custom_tool_call":
                guard let name = p.name, let call = p.call_id, call.utf8.count <= 256 else { return nil }
                let wrapper = ["exec","exec_command","shell","shell_command","local_shell"].contains(name)
                    ? try? decoder.decode(Extra<Wrapper>.self, from: data).payload : nil
                return .toolBegan(call, Classify.tool(name, input: wrapper?.input, arguments: wrapper?.arguments))
            case "function_call_output","custom_tool_call_output":
                guard let call = p.call_id, call.utf8.count <= 256 else { return nil }
                return .toolEnded(call)
            case "web_search_call": return .observed(Action("web","web_search"))
            case "image_generation_call": return .observed(Action("paint","imagegen"))
            case "context_compaction": return .observed(Action("compact"))
            default: return nil
            }
        case "event_msg":
            switch p.type {
            case "task_started","turn_started":
                let ms = p.started_at.flatMap { (0...32_503_680_000).contains($0) ? Millis($0 * 1_000) : nil }
                return .started(p.turn_id, ms)
            case "task_complete","turn_completed": return .ended(p.turn_id, .completed)
            case "turn_aborted": return .ended(p.turn_id, .cancelled)
            case "turn_failed": return .ended(p.turn_id, .failed)
            case "session_closed": return .ended(nil, .closed)
            case "error": return .observed(Action("error"))
            case "token_count":
                let w = p.rate_limits?.primary
                return .usage(p.info?.total_token_usage?.total_tokens, p.info?.last_token_usage?.total_tokens,
                              p.info?.model_context_window, w?.used_percent, w?.resets_at)
            case "item_completed":
                guard let i = p.item else { return nil }
                switch i.type {
                case "SubAgentActivity":
                    guard let id = Self.label(i.agent_thread_id) else { return nil }
                    let name = Self.agentName(i.agent_path, path: true)
                    switch i.kind {
                    case "started": return .child(id, .active, name)
                    case "completed": return .child(id, .completed, name)
                    case "failed": return .child(id, .failed, name)
                    case "closed": return .child(id, .closed, name)
                    case "interrupted","cancelled": return .child(id, .cancelled, name)
                    case "interacted": return .observed(Action("give","send_message"))
                    default: return nil
                    }
                case "ContextCompaction": return .observed(Action("compact"))
                case "ImageView": return .observed(Action("read","view_image"))
                case "Sleep": return .observed(Action("sleep","sleep"))
                case "FileChange": return .observed(Action(i.status == "failed" ? "error" : "edit","apply_patch"))
                case "CommandExecution":
                    let parsed = i.parsed_cmd?.compactMap(\.type) ?? []
                    if parsed.contains("search") { return .observed(Action("search","exec_command")) }
                    if parsed.contains("read") || parsed.contains("list_files") { return .observed(Action("read","exec_command")) }
                    let activity = Classify.command(Classify.commandLine(i.command ?? []))
                    if activity.kind == "test", let code = i.exit_code {
                        return .observed(Action(code == 0 ? "pass" : "fail","exec_command", inferred: true))
                    }
                    return .observed(activity)
                case "Extension":
                    if i.kind == "web.search" { return .observed(Action("web","web_search")) }
                    if i.kind == "image_gen.generation" { return .observed(Action("paint","imagegen")) }
                    return nil
                case "McpToolCall": return .observed(Action("tap","MCP"))
                default: return nil
                }
            default: return nil
            }
        default: return nil
        }
    }
}

private struct Worker {
    var id = "", parent: String?, name: String?, role: String?, model: String?
    var state = Life.idle, updated: Millis = 0, started: Millis?, turn: String?
    var tokens: Int?, used: Int?, capacity: Int?, limit: Double?, reset: Double?
    var children = [String:(Life, Millis, String?)]()
    var recent: Action?, recentAt: Millis = 0
    var pending = [(String,Action)]()
    var ended = [String]()

    mutating func apply(_ event: Event) {
        let t = event.at
        if case let .session(identity, owner, nickname, job) = event.change {
            id = identity; parent = owner; name = nickname; role = job
            updated = max(updated, t)
            return
        }
        guard t >= updated else { return }
        switch event.change {
        case .session: return
        case let .model(value): model = value; return
        case let .started(key, start):
            if let key, turn == key || key.utf8.count > 256 { return }
            turn = key; state = .active; started = start ?? t
            pending.removeAll(); recent = nil
        case let .ended(key, status):
            if let key, let turn, key != turn { return }
            state = status; pending.removeAll(); recent = nil
        case let .usage(total, last, window, percent, resets):
            if let total { tokens = total }
            if let last { used = last; capacity = window }
            if let percent, (0...100).contains(percent) {
                limit = percent
                reset = resets.flatMap { (0...32_503_680_000).contains($0) ? $0 * 1000 : nil }
            }
            if state != .active { return }
        case let .toolBegan(call, action):
            guard !ended.contains(call), !pending.contains(where: { $0.0 == call }) else { return }
            if pending.count >= 32 { pending.removeFirst() }
            pending.append((call, action)); state = .active; recent = nil
        case let .toolEnded(call):
            if ended.contains(call) { return }
            if ended.count >= 128 { ended.removeFirst() }
            ended.append(call)
            guard let idx = pending.firstIndex(where: { $0.0 == call }) else { return }
            let last = pending.remove(at: idx)
            if recent == nil { recent = last.1 }
            recentAt = t
        case let .observed(action):
            guard state == .active || state == .idle else { return }
            state = .active; recent = action; recentAt = t
        case let .child(child, life, name):
            guard child != id else { return }
            if children.count < 128 || children[child] != nil {
                children[child] = (life, t, name ?? children[child]?.2)
            }
            if life == .active { recent = Action("delegate","spawn_agent"); recentAt = t }
            else if state == .active { recent = Action("receive"); recentAt = t }
        }
        updated = t
    }

    func row(_ time: Millis, next: inout Millis) -> [String:Any] {
        let staleAt = updated + 600_000
        let stale = state == .active && time >= staleAt
        let life: Life = stale ? .unknown : state
        let activity: Action
        switch life {
        case .completed: activity = Action("done")
        case .closed: activity = Action("goodbye")
        case .failed: activity = Action("error")
        case .cancelled: activity = Action("cancel")
        case .active:
            next = min(next, staleAt)
            if let last = pending.last { activity = last.1 }
            else if let recent, time < recentAt + 2400 {
                activity = recent; next = min(next, recentAt + 2400)
            } else { activity = Action("think", inferred: true) }
        default: activity = Action("idle",inferred: stale)
        }
        var result: [String:Any] = ["id": id, "parent": parent as Any? ?? NSNull(),
            "name": name ?? (parent == nil ? "Codex" : "Agent " + String(id.suffix(4))),
            "activity":activity.kind, "inferred":activity.inferred, "status":life.rawValue, "updated":updated]
        result["tool"] = life == .active ? pending.last?.1.tool : nil
        result["model"] = model; result["role"] = role; result["started"] = started
        result["tokens"] = tokens; result["limit"] = limit; result["reset"] = reset
        if let capacity, capacity > 0, let used {
            result["context"] = (1000.0 * Double(used) / Double(capacity)).rounded() / 10.0
            result["contextTokens"] = used; result["contextWindow"] = capacity
        }
        return result
    }
}

private final class Rollout {
    var worker = Worker()
    var inode: UInt64 = 0, offset: UInt64 = 0
    var modified: TimeInterval = 0
    var skipping = false
    private var boundary: Int?
    private let decoder = JSONDecoder()
    // An in-place truncate followed by a rewrite can produce an equal or larger file.
    // Keep an ephemeral hash of the old line boundary, never the bytes themselves.
    private func fingerprint(_ handle: FileHandle) throws -> Int? {
        guard offset > 0 else { return nil }
        let count = min(offset, 192)
        try handle.seek(toOffset: offset - count)
        return try handle.read(upToCount: Int(count))?.hashValue
    }
    private static let fractional: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        return f
    }()
    private static let seconds = ISO8601DateFormatter()

    // Decode complete lines only. A torn last line is reread from its on-disk
    // offset on the next change, never cached in the session state.
    private func consume(_ data: Data, firstOnly: Bool = false) {
        var start = data.startIndex
        var batch = [Event]()
        while let end = data[start...].firstIndex(of: 10) {
            let line = data[start..<end]
            if !skipping, line.count <= 2_097_152, let record = try? decoder.decode(Record.self, from: line),
               let change = record.normalize(line, decoder),
               let stamp = Self.fractional.date(from: record.timestamp) ?? Self.seconds.date(from: record.timestamp) {
                batch.append(Event(at: Millis((stamp.timeIntervalSince1970 * 1000).rounded()), change: change))
            }
            skipping = false
            start = end + 1
            if firstOnly { break }
        }
        for e in batch.sorted(by: { $0.at < $1.at }) { worker.apply(e) }
        if !firstOnly { offset += UInt64(start - data.startIndex) }
    }

    func read(_ url: URL) throws {
        let fd = open(url.path, O_RDONLY | O_NOFOLLOW_ANY | O_NONBLOCK | O_CLOEXEC)
        guard fd >= 0 else { throw CocoaError(.fileReadNoPermission) }
        let handle = FileHandle(fileDescriptor: fd, closeOnDealloc: true)
        defer { try? handle.close() }
        var info = stat()
        guard fstat(fd, &info) == 0, info.st_mode & S_IFMT == S_IFREG else { throw CocoaError(.fileReadUnknown) }
        let length = UInt64(info.st_size)
        let matches = inode == info.st_ino && length >= offset
        let actual = matches ? try fingerprint(handle) : nil
        if !matches || boundary != actual {
            worker = Worker(); inode = info.st_ino; offset = 0; skipping = false; boundary = nil
        }
        modified = Double(info.st_mtimespec.tv_sec)
        // Recover identity plus recent history without replaying multi-GB sessions.
        if length - offset > 2_097_152 {
            if offset == 0 {
                try handle.seek(toOffset: 0)
                consume(try handle.read(upToCount: 1_048_576) ?? Data(), firstOnly: true)
            }
            offset = length - 2_097_152; skipping = true
        }
        guard length > offset else { return }
        try handle.seek(toOffset: offset)
        consume(try handle.read(upToCount: Int(length - offset)) ?? Data())
        boundary = try fingerprint(handle)
    }
}

private func physicalPath(_ url: URL) -> String {
    guard let ptr = realpath(url.path, nil) else { return url.path }
    defer { free(ptr) }
    return String(cString: ptr)
}

final class Feed: @unchecked Sendable {
    private let send: ([[String:Any]]) -> Void
    private let queue = DispatchQueue(label: "crew.rollouts", qos: .utility)
    private let directory: URL
    private var running = false
    private var watchers = [URL:DispatchSourceFileSystemObject]()
    private var refresh: DispatchSourceTimer?, transition: DispatchSourceTimer?
    private var files = [URL:Rollout]()
    private var previous: Data?
    private let retention: TimeInterval = 86_400

    init(directory: URL? = nil, _ send: @escaping ([[String:Any]]) -> Void) {
        let home = ProcessInfo.processInfo.environment["CODEX_HOME"].map { URL(fileURLWithPath:$0) }
            ?? FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".codex")
        self.directory = URL(fileURLWithPath: physicalPath(directory ?? home.appendingPathComponent("sessions")), isDirectory: true)
        self.send = send
    }
    func start() {
        queue.async { [self] in
            guard !running else { return }
            running = true
            let timer = DispatchSource.makeTimerSource(queue: queue)
            timer.setEventHandler { [weak self] in self?.scan() }
            refresh = timer; timer.resume()
            let expiry = DispatchSource.makeTimerSource(queue: queue)
            expiry.setEventHandler { [weak self] in self?.publish() }
            transition = expiry; expiry.resume()
            scan()
        }
    }
    func recover() { queue.async { [weak self] in self?.scan() } }
    func stop() {
        queue.async { [self] in
            running = false; shutdown()
            files.removeAll(); previous = nil
        }
    }
    deinit { shutdown() }
    private func shutdown() {
        refresh?.cancel(); refresh = nil; transition?.cancel(); transition = nil
        for source in watchers.values { source.cancel() }
        watchers.removeAll()
    }
    private func watch(_ url: URL, folder: Bool) {
        guard watchers[url] == nil else { return }
        let fd = open(url.path, O_EVTONLY | O_NOFOLLOW_ANY | O_CLOEXEC)
        guard fd >= 0 else { return }
        let source = DispatchSource.makeFileSystemObjectSource(fileDescriptor: fd,
            eventMask: [.write,.extend,.rename,.delete,.revoke], queue: queue)
        source.setCancelHandler { close(fd) }
        source.setEventHandler { [weak self] in
            guard let self, self.running, let current = self.watchers[url],
                  current.handle == fd else { return }
            if folder || !current.data.intersection([.rename,.delete,.revoke]).isEmpty {
                current.cancel(); self.watchers[url] = nil
                self.refresh?.schedule(deadline: .now() + .milliseconds(90))
            } else {
                autoreleasepool { self.update(url) }
                self.publish()
            }
        }
        watchers[url] = source
        source.resume()
    }

    private func accepts(_ file: URL) -> Bool {
        file.pathExtension == "jsonl" && file.lastPathComponent.hasPrefix("rollout-")
            && file.path.hasPrefix(directory.path + "/") && physicalPath(file) == file.path
    }
    private func update(_ file: URL) {
        guard (try? file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else {
            files[file] = nil; return
        }
        let cursor = files[file] ?? Rollout()
        do { try cursor.read(file); files[file] = cursor }
        catch { files[file] = nil }
    }
    private func scan() {
        guard running else { return }
        watch(directory, folder: true)
        let keys: [URLResourceKey] = [.contentModificationDateKey,.isRegularFileKey,.isDirectoryKey]
        var folders = Set([directory])
        var candidates = [(URL, Date)]()
        let threshold = Date().addingTimeInterval(-retention)
        if let iter = FileManager.default.enumerator(at: directory, includingPropertiesForKeys: keys, options: [.skipsHiddenFiles]) {
            for case let file as URL in iter {
                if file.hasDirectoryPath, folders.count < 40, physicalPath(file) == file.path {
                    folders.insert(file)
                    watch(file, folder: true)
                    continue
                }
                guard file.pathExtension == "jsonl" else { continue }
                guard let r = try? file.resourceValues(forKeys: Set(keys)), r.isRegularFile == true,
                      let changed = r.contentModificationDate, changed > threshold, accepts(file) else { continue }
                candidates.append((file, changed))
            }
        }
        let newest = candidates.sorted { $0.1 > $1.1 }.prefix(128).map { $0.0 }
        let retained = Set(newest)
        files = files.filter { retained.contains($0.key) }
        for key in Array(watchers.keys) where !retained.contains(key) && !folders.contains(key) {
            watchers.removeValue(forKey: key)?.cancel()
        }
        for file in newest {
            watch(file, folder: false)
            autoreleasepool { update(file) }
            var parent = file.deletingLastPathComponent()
            while parent.path.hasPrefix(directory.path + "/") && !folders.contains(parent) && folders.count < 64 {
                folders.insert(parent)
                watch(parent, folder: true)
                parent.deleteLastPathComponent()
            }
        }
        let recovery = watchers[directory] == nil || newest.contains { watchers[$0] == nil }
        refresh?.schedule(deadline: .now() + (recovery ? 3 : 180), leeway: .milliseconds(500))
        publish()
    }
    private func publish() {
        guard running else { return }
        let time = nowMS()
        var next = time + 180_000
        if files.count > 128 {
            files = Dictionary(uniqueKeysWithValues: files.sorted { $0.value.modified > $1.value.modified }.prefix(128)
                .map { ($0.key,$0.value) })
        }
        var workers = [String:Worker]()
        for cursor in files.values {
            let w = cursor.worker
            if !w.id.isEmpty, (workers[w.id]?.updated ?? -1) < w.updated { workers[w.id] = w }
        }
        // A genuine spawn can precede the child log. Merge by ID when it appears.
        for worker in Array(workers.values) {
            for (id, (state, at, name)) in worker.children {
                if let existing = workers[id], existing.parent != worker.id { continue }
                var w = workers[id] ?? Worker(id: id, parent: worker.id)
                w.name = w.name ?? name
                if w.state == .idle || w.updated < at {
                    let effectiveAt = max(w.updated, at)
                    if state == .active { w.apply(Event(at: effectiveAt, change: .started(nil, at))) }
                    else { w.apply(Event(at: effectiveAt, change: .ended(nil, state))) }
                }
                workers[id] = w
            }
        }
        let rows = workers.values.sorted { $0.id < $1.id }.map { $0.row(time, next: &next) }
        transition?.schedule(deadline: .now() + .milliseconds(Int(max(1, next - time))),leeway: .milliseconds(50))
        guard let encoded = try? JSONSerialization.data(withJSONObject: rows, options: [.sortedKeys]),
              encoded != previous else { return }
        previous = encoded
        DispatchQueue.main.async { [weak self] in self?.send(rows) }
    }
}
