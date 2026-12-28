'use strict';

const { watch } = require('node:fs');
const fs = require('node:fs/promises');
const { createHash } = require('node:crypto');
const path = require('node:path');
const os = require('node:os');

const MAX_READ = 2 * 1024 * 1024;
const RETENTION = 24 * 60 * 60 * 1000;
const STALE = 10 * 60 * 1000;
const RECENT = 2400;

const toolActions = new Map([
  ['exec', 'terminal'], ['exec_command', 'terminal'], ['shell', 'terminal'],
  ['local_shell', 'terminal'], ['shell_command', 'terminal'],
  ['apply_patch', 'edit'], ['write_file', 'write'], ['read_file', 'read'],
  ['view_image', 'read'], ['list_dir', 'read'], ['search', 'search'],
  ['web_search', 'web'], ['web_search_call', 'web'], ['imagegen', 'paint'],
  ['spawn_agent', 'delegate'], ['followup_task', 'delegate'], ['resume_agent', 'delegate'],
  ['wait_agent', 'wait'], ['wait', 'wait'], ['write_stdin', 'wait'],
  ['send_message', 'give'], ['close_agent', 'goodbye'], ['interrupt_agent', 'cancel'], ['sleep', 'sleep'],
  ['update_plan', 'plan'], ['request_user_input', 'approval'], ['request_permissions', 'approval'],
  ['list_agents', 'review'], ['list_agent_models', 'review'],
]);
const childStates = new Map([
  ['started', 'active'], ['completed', 'completed'], ['failed', 'failed'], ['closed', 'closed'],
  ['interrupted', 'cancelled'], ['cancelled', 'cancelled'],
]);
const endStates = new Map([
  ['task_complete', 'completed'], ['turn_completed', 'completed'],
  ['turn_failed', 'failed'], ['turn_aborted', 'cancelled'], ['session_closed', 'closed'],
]);
const labels = new Map([
  ['researcher', 'Researcher'], ['worker', 'Worker'], ['reviewer', 'Reviewer'],
  ['explorer', 'Explorer'], ['architect', 'Architect'], ['default', 'Default'],
]);
const number = (value) => Number.isSafeInteger(value) && value >= 0 ? value : undefined;
const id = (value) => typeof value === 'string' && /^[a-z0-9._-]{1,72}$/i.test(value) ? value : undefined;
const agentName = (value, path = false) => typeof value === 'string' && Buffer.byteLength(value) <= 120 &&
  /\p{L}/u.test(value) && (path ? /^[\p{L}\p{M}\p{N} _.'’/-]+$/u : /^[\p{L}\p{M}\p{N} _.'’-]+$/u).test(value) ?
  value : undefined;
const key = (value) => typeof value === 'string' && value.length <= 256 ? value : undefined;
const model = (value) => typeof value === 'string' &&
  /^(?:gpt-[a-z0-9.-]+|o[1-9][a-z0-9.-]*|codex-[a-z0-9.-]+)$/i.test(value) &&
  value.length <= 72 ? value : undefined;
const seconds = (value) => typeof value === 'number' && value >= 0 && value <= 32503680000 ?
  Math.round(value * 1000) : undefined;
const action = (kind, tool, inferred = false) => ({ kind, tool, inferred });

function commandLine(command) {
  if (!Array.isArray(command) || command.some((part) => typeof part !== 'string')) return '';
  if (command.length >= 3 && ['-c', '-lc', '-cl', '/c', '-command'].includes(command.at(-2).toLowerCase())) {
    return command.at(-1);
  }
  return command.slice(0, 4).join(' ');
}

function commandAction(command, tool) {
  const text = command.slice(0, 320).trim().toLowerCase();
  const [program, ...arguments_] = text.split(/\s+/, 4);
  const executable = program.split(/[/\\]/).at(-1).replace(/\.(exe|cmd)$/, '');
  const includes = (...values) => values.includes(executable);
  let kind = 'terminal';
  if (includes('pytest', 'jest', 'vitest', 'xctest', 'ctest', 'mocha')) kind = 'test';
  else if (includes('git', 'gh')) kind = 'git';
  else if (includes('cat', 'echo', 'printf', 'sed') && text.includes('>')) kind = 'write';
  else if (includes('cat', 'head', 'tail', 'less', 'ls', 'wc', 'stat', 'file', 'pwd', 'type', 'dir', 'get-content', 'get-childitem')) kind = 'read';
  else if (includes('find', 'rg', 'grep', 'ag', 'fd', 'findstr', 'select-string')) kind = 'search';
  else if (includes('mkdir', 'touch', 'tee', 'cp', 'mv', 'install', 'copy-item', 'move-item', 'set-content', 'out-file')) kind = 'write';
  else if (includes('apply_patch')) kind = 'edit';
  else if (includes('lldb', 'gdb', 'debugpy')) kind = 'debug';
  else if (includes('brew', 'pip', 'pip3', 'gem', 'winget') && arguments_.includes('install')) kind = 'install';
  else if (includes('swift', 'cargo', 'npm', 'yarn', 'pnpm', 'bun', 'go', 'make', 'xcodebuild', 'python', 'python3', 'node', 'deno', 'dotnet')) {
    if (arguments_.some((argument) => ['test', '--test', 'pytest', 'unittest', 'vitest', 'jest'].includes(argument))) kind = 'test';
    else if (arguments_.includes('install') || arguments_.includes('ci')) kind = 'install';
    else if (arguments_.includes('build') || includes('make', 'xcodebuild')) kind = 'build';
  } else if (includes('swiftc', 'clang', 'clang++', 'gcc', 'tsc', 'cmake', 'ninja', 'rustc', 'msbuild')) kind = 'build';
  return action(kind, tool, kind !== 'terminal');
}

const wrapperTools = new Map([
  ['apply_patch', 'edit'], ['web__run', 'web'], ['image_gen__imagegen', 'paint'], ['view_image', 'read'],
]);

function toolAction(payload) {
  const name = payload.name;
  const known = toolActions.get(name);
  if (name === 'exec') {
    const firstCall = typeof payload.input === 'string' && payload.input.slice(0, 640).match(
      /^\s*(?:\/\/ @exec:[^\r\n]*[\r\n]+\s*)?(?:text\(\s*)?(?:await\s+)?tools\.([a-z_]+)\(/,
    );
    if (!firstCall) return action('tap', name);
    if (wrapperTools.has(firstCall[1])) return action(wrapperTools.get(firstCall[1]), name, true);
    if (firstCall[1] === 'exec_command') {
      const command = payload.input.slice(firstCall[0].length, 640).match(/^\s*\{\s*["']?cmd["']?\s*:\s*["'`]([^"'`;&|]*)/);
      if (command) return { ...commandAction(command[1], name), inferred: true };
    }
    return action('tap', name);
  }
  if (known === 'terminal' && typeof payload.arguments === 'string') {
    try {
      const args = JSON.parse(payload.arguments);
      return commandAction(typeof args?.cmd === 'string' ? args.cmd : commandLine(args?.command), name);
    } catch { /* malformed arguments leave the activity at terminal */ }
  }
  return action(known ?? 'tap', known ? name : 'tool');
}

function normalize(record) {
  const p = record?.payload;
  const at = typeof record?.timestamp === 'string' ? Date.parse(record.timestamp) : NaN;
  if (!p || !Number.isFinite(at)) return;
  const change = (type, fields) => ({ type, at, ...fields });
  const observed = (kind, tool) => change('observed', { action: action(kind, tool) });
  switch (record.type) {
    case 'session_meta': {
      if (['guardian_review', 'guardian', 'memory_consolidation'].includes(p.thread_source) ||
          typeof p.source?.internal === 'string' || typeof p.source?.subagent === 'string') return;
      const session = id(p.id);
      const spawn = p.source?.subagent?.thread_spawn;
      const parent = id(p.parent_thread_id) ?? id(spawn?.parent_thread_id);
      if (!session || session === parent || ((p.thread_source === 'subagent' || spawn) && !parent)) return;
      const name = agentName(p.agent_nickname) ?? agentName(spawn?.agent_nickname) ??
        agentName(p.agent_path, true) ?? agentName(spawn?.agent_path, true);
      return change('session', { id: session, parent: parent ?? null, name, role: labels.get(p.agent_role ?? spawn?.agent_role) });
    }
    case 'turn_context':
    case 'token_usage_record':
      if (model(p.model)) return change('model', { model: model(p.model) });
      return;
    case 'compacted':
      return observed('compact');
    case 'response_item':
      switch (p.type) {
        case 'function_call':
        case 'custom_tool_call':
          if (key(p.call_id)) {
            return change('began', { call: key(p.call_id), action: toolAction(p) });
          }
          return;
        case 'function_call_output':
        case 'custom_tool_call_output':
          if (key(p.call_id)) return change('ended', { call: key(p.call_id) });
          return;
        case 'web_search_call': return observed('web', 'web_search');
        case 'image_generation_call': return observed('paint', 'imagegen');
        case 'context_compaction': return observed('compact');
        default: return;
      }
    case 'event_msg': {
      const turn = key(p.turn_id);
      if (endStates.has(p.type)) return change('finish', { turn, state: endStates.get(p.type) });
      switch (p.type) {
        case 'task_started':
        case 'turn_started':
          return change('start', { turn, started: seconds(p.started_at) ?? at });
        case 'error': return observed('error');
        case 'token_count': {
          const info = p.info;
          const primary = p.rate_limits?.primary;
          return change('usage', {
            total: number(info?.total_token_usage?.total_tokens),
            last: number(info?.last_token_usage?.total_tokens),
            capacity: number(info?.model_context_window),
            limit: typeof primary?.used_percent === 'number' &&
              primary.used_percent >= 0 && primary.used_percent <= 100 ? primary.used_percent : undefined,
            reset: seconds(primary?.resets_at),
          });
        }
        case 'item_completed': {
          const item = p.item;
          switch (item?.type) {
            case 'SubAgentActivity': {
              const child = id(item.agent_thread_id);
              if (child && childStates.has(item.kind)) {
                return change('child', { child, state: childStates.get(item.kind), name: agentName(item.agent_path, true) });
              }
              if (item.kind === 'interacted') return observed('give', 'send_message');
              return;
            }
            case 'ContextCompaction': return observed('compact');
            case 'ImageView': return observed('read', 'view_image');
            case 'Sleep': return observed('sleep', 'sleep');
            case 'FileChange': return observed(item.status === 'failed' ? 'error' : 'edit', 'apply_patch');
            case 'CommandExecution': {
              const parsed = Array.isArray(item.parsed_cmd) ? item.parsed_cmd : [];
              if (parsed.some((entry) => entry?.type === 'search')) return observed('search', 'exec_command');
              if (parsed.some((entry) => ['read', 'list_files'].includes(entry?.type))) return observed('read', 'exec_command');
              const activity = commandAction(commandLine(item.command), 'exec_command');
              if (activity.kind === 'test' && Number.isSafeInteger(item.exit_code)) {
                return change('observed', { action: action(item.exit_code === 0 ? 'pass' : 'fail', 'exec_command', true) });
              }
              return change('observed', { action: activity });
            }
            case 'Extension':
              if (item.kind === 'web.search') return observed('web', 'web_search');
              if (item.kind === 'image_gen.generation') return observed('paint', 'imagegen');
              return;
            case 'McpToolCall': return observed('tap', 'MCP');
            default: return;
          }
        }
        default: return;
      }
    }
    default: return;
  }
}

class Worker {
  constructor() {
    this.state = 'idle';
    this.updated = 0;
    this.pending = new Map();
    this.finished = new Set();
    this.children = new Map();
  }

  apply(event) {
    const { at } = event;
    if (event.type === 'session') {
      this.id = event.id;
      this.parent = event.parent;
      this.name = event.name;
      this.role = event.role;
      this.updated = Math.max(at, this.updated);
      return;
    }
    if (at < this.updated) return;
    switch (event.type) {
      case 'model':
        this.model = event.model;
        return;
      case 'start':
        if (event.turn && event.turn === this.turn) return;
        this.turn = event.turn;
        this.started = event.started;
        this.state = 'active';
        this.pending.clear();
        this.recent = undefined;
        break;
      case 'finish':
        if (event.turn && this.turn && event.turn !== this.turn) return;
        this.state = event.state;
        this.pending.clear();
        this.recent = undefined;
        break;
      case 'usage':
        if (event.total !== undefined) this.tokens = event.total;
        if (event.last !== undefined) {
          this.used = event.last;
          this.capacity = event.capacity;
        }
        if (event.limit !== undefined) {
          this.limit = event.limit;
          this.reset = event.reset;
        }
        if (this.state !== 'active') return;
        break;
      case 'began':
        if (this.pending.has(event.call) || this.finished.has(event.call)) return;
        if (this.pending.size >= 32) this.pending.delete(this.pending.keys().next().value);
        this.pending.set(event.call, event.action);
        this.state = 'active';
        this.recent = undefined;
        break;
      case 'ended':
        if (this.finished.has(event.call)) return;
        if (this.finished.size >= 128) this.finished.delete(this.finished.values().next().value);
        this.finished.add(event.call);
        if (!this.pending.has(event.call)) return;
        this.recent ??= this.pending.get(event.call);
        this.pending.delete(event.call);
        this.recentAt = at;
        break;
      case 'observed':
        if (this.state !== 'active' && this.state !== 'idle') return;
        this.state = 'active';
        this.recent = event.action;
        this.recentAt = at;
        break;
      case 'child':
        if (event.child !== this.id && (this.children.has(event.child) || this.children.size < 128)) {
          const name = event.name ?? this.children.get(event.child)?.name;
          this.children.set(event.child, { state: event.state, at, name });
          this.recent = event.state === 'active' ? action('delegate', 'spawn_agent') : action('receive');
          this.recentAt = at;
        }
        break;
    }
    this.updated = at;
  }

  row(now) {
    const stale = this.state === 'active' && now >= this.updated + STALE;
    const status = stale ? 'unknown' : this.state;
    const terminal = { completed: 'done', failed: 'error', cancelled: 'cancel', closed: 'goodbye' };
    let activity = terminal[status] ?? 'idle';
    let tool;
    let inferred = stale;
    if (status === 'active') {
      const pending = Array.from(this.pending.values()).at(-1);
      const current = pending ?? (now < this.recentAt + RECENT ? this.recent : undefined);
      activity = current?.kind ?? 'think';
      tool = pending?.tool;
      inferred = current?.inferred ?? true;
    }
    return {
      id: this.id, parent: this.parent,
      name: this.name ?? (this.parent ? 'Agent ' + this.id.slice(-4) : 'Codex'),
      status, activity, tool, inferred, updated: this.updated, started: this.started,
      model: this.model, role: this.role, tokens: this.tokens, limit: this.limit, reset: this.reset,
      context: this.capacity && this.used !== undefined ? Math.round(1000 * this.used / this.capacity) / 10 : undefined,
    };
  }
}

function samePath(a, b) {
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

async function bytes(handle, position, size) {
  const buffer = Buffer.allocUnsafe(size);
  let length = 0;
  while (length < size) {
    const result = await handle.read(buffer, length, size - length, position + length);
    if (!result.bytesRead) break;
    length += result.bytesRead;
  }
  return buffer.subarray(0, length);
}

async function fingerprint(handle, offset) {
  const count = Math.min(192, offset);
  if (!count) return;
  return createHash('sha256').update(await bytes(handle, offset - count, count)).digest('hex');
}

class Rollout {
  constructor() {
    this.worker = new Worker();
    this.offset = 0;
    this.skipping = false;
  }

  consume(data, first = false) {
    const events = [];
    let start = 0;
    for (let end = data.indexOf(10); end !== -1; end = data.indexOf(10, start)) {
      if (!this.skipping) {
        try {
          const change = normalize(JSON.parse(data.toString('utf8', start, end)));
          if (change) events.push(change);
        } catch { /* malformed lines do not poison a rollout */ }
      }
      this.skipping = false;
      start = end + 1;
      if (first) break;
    }
    events.sort((a, b) => a.at - b.at).forEach((event) => this.worker.apply(event));
    if (!first) this.offset += start;
  }

  async read(file, expected) {
    if (!samePath(file, await fs.realpath(file))) return false;
    const handle = await fs.open(file, 'r');
    try {
      const stat = await handle.stat();
      const current = await fs.lstat(file);
      if (!stat.isFile() || !current.isFile() || !samePath(file, await fs.realpath(file)) ||
          stat.ino !== current.ino || stat.dev !== current.dev ||
          stat.ino !== expected.ino || stat.dev !== expected.dev) return false;
      const identity = stat.dev + ':' + stat.ino + ':' + stat.birthtimeMs;
      if (identity === this.identity && stat.mtimeMs === this.modified && stat.size === this.size) return true;
      if (identity !== this.identity || stat.size < this.offset ||
          await fingerprint(handle, this.offset) !== this.boundary) {
        this.worker = new Worker();
        this.offset = 0;
        this.skipping = false;
      }
      if (stat.size - this.offset > MAX_READ) {
        if (!this.worker.id) this.consume(await bytes(handle, 0, MAX_READ), true);
        this.offset = stat.size - MAX_READ;
        const before = await bytes(handle, this.offset - 1, 1);
        this.skipping = before[0] !== 10;
      }
      this.consume(await bytes(handle, this.offset, stat.size - this.offset));
      this.boundary = await fingerprint(handle, this.offset);
      this.identity = identity;
      this.modified = stat.mtimeMs;
      this.size = stat.size;
      return true;
    } finally {
      await handle.close();
    }
  }
}

async function candidates(root) {
  const latest = [];
  const folders = [{ dir: root, depth: 0 }];
  const threshold = Date.now() - RETENTION;
  while (folders.length) {
    const { dir, depth } = folders.pop();
    if (!samePath(dir, await fs.realpath(dir).catch(() => ''))) continue;
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const name = entry.name;
      if (name.startsWith('.') || entry.isSymbolicLink()) continue;
      const file = path.join(dir, name);
      if (entry.isDirectory() && depth < 8) folders.push({ dir: file, depth: depth + 1 });
      if (entry.isFile() && name.startsWith('rollout-') && name.endsWith('.jsonl')) {
        const stat = await fs.lstat(file).catch(() => null);
        if (stat?.isFile() && stat.mtimeMs >= threshold) latest.push({ file, stat });
      }
    }
  }
  return latest.sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs).slice(0, 128);
}

class Feed {
  constructor(send, directory = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions')) {
    this.send = send;
    this.directory = path.resolve(directory);
    this.rollouts = new Map();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.poll = setInterval(() => {
      if (!this.watcher || Date.now() - this.lastScan > 45_000) this.schedule();
    }, 3000);
    this.expire = setInterval(() => this.publish(), 500);
    this.schedule();
  }

  stop() {
    this.running = false;
    clearTimeout(this.timer);
    clearInterval(this.poll);
    clearInterval(this.expire);
    this.watcher?.close();
    this.watcher = undefined;
    this.rollouts.clear();
    this.previous = undefined;
  }

  recover() {
    this.watcher?.close();
    this.watcher = undefined;
    this.schedule();
  }

  schedule() {
    if (!this.running || this.timer) return;
    this.timer = setTimeout(async () => {
      this.timer = undefined;
      if (this.scanning) { this.rescan = true; return; }
      this.scanning = true;
      try { await this.scan(); } finally {
        this.scanning = false;
        if (this.rescan) { this.rescan = false; this.schedule(); }
      }
    }, 100);
  }

  async scan() {
    this.lastScan = Date.now();
    const mayRead = process.platform !== 'win32' || /^[a-z]:\\/i.test(this.directory);
    const root = mayRead ? await fs.realpath(this.directory).catch(() => null) : null;
    if (!this.running) return;
    if (!root || (process.platform === 'win32' && !/^[a-z]:\\/i.test(root))) {
      this.rollouts.clear();
      this.publish();
      return;
    }
    if (this.watchRoot !== root) {
      this.watcher?.close();
      this.watcher = undefined;
      this.rollouts.clear();
      this.watchRoot = root;
    }
    if (!this.watcher) {
      try {
        this.watcher = watch(root, { recursive: true }, () => this.schedule());
        this.watcher.on('error', () => this.recover());
      } catch { /* the periodic scan also covers missing watches */ }
    }
    const next = new Map();
    const found = await candidates(root);
    for (const { file, stat } of found) {
      if (!this.running) return;
      try {
        const cursor = this.rollouts.get(file) ?? new Rollout();
        if (await cursor.read(file, stat)) next.set(file, cursor);
      } catch { /* a rollout can be replaced while scanning */ }
    }
    if (!this.running) return;
    this.rollouts = next;
    this.publish();
  }

  publish() {
    if (!this.running) return;
    const workers = new Map();
    for (const { worker } of this.rollouts.values()) {
      if (worker.id && (workers.get(worker.id)?.updated ?? -1) < worker.updated) workers.set(worker.id, worker);
    }
    for (const worker of Array.from(workers.values())) {
      for (const [id, { state, at, name }] of worker.children) {
        const existing = workers.get(id);
        if (existing && existing.parent !== worker.id) continue;
        const shadow = Object.assign(new Worker(), existing, { id, parent: worker.id, name: existing?.name ?? name });
        if (shadow.state === 'idle' || shadow.updated < at) {
          shadow.state = state;
          shadow.updated = Math.max(shadow.updated, at);
          if (state === 'active') shadow.started ??= at;
          else shadow.pending = new Map();
        }
        workers.set(id, shadow);
      }
    }
    const now = Date.now();
    const rows = Array.from(workers.values()).sort((a, b) => a.id.localeCompare(b.id)).map((row) => row.row(now));
    const serialized = JSON.stringify(rows);
    if (this.previous !== serialized) {
      this.previous = serialized;
      this.send(rows);
    }
  }
}

module.exports = { Feed, normalize };
