#!/usr/bin/env python3
"""Sample a temporary app instance using synthetic data on macOS."""
import argparse
import datetime
import json
import os
from pathlib import Path
import statistics
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("mode", choices=["demo", "live"])
parser.add_argument("--seconds", type=int, default=8)
parser.add_argument("--warmup", type=int, default=5)
parser.add_argument("--probe", type=Path, help="Optional compiled window-probe executable")
args = parser.parse_args()
if args.seconds < 1 or args.warmup < 0:
    parser.error("seconds must be positive and warmup nonnegative")
app = Path(__file__).resolve().parents[2] / "Codex Crew.app/Contents/MacOS/Crew"

def processes():
    lines = subprocess.check_output(
        ["/bin/ps", "-axo", "pid=,ppid=,pcpu=,rss=,comm="], text=True
    ).splitlines()
    result = {}
    for line in lines:
        fields = line.strip().split(None, 4)
        if len(fields) == 5:
            try:
                result[int(fields[0])] = (float(fields[2]), int(fields[3]), fields[4])
            except ValueError:
                pass
    return result

with tempfile.TemporaryDirectory(prefix="crew-perf-") as directory:
    home = Path(directory).resolve()
    sessions = home / "sessions"
    sessions.mkdir()
    now = datetime.datetime.now(datetime.timezone.utc)
    def event(kind, payload, seconds):
        stamp = (now - datetime.timedelta(seconds=seconds)).isoformat(timespec="milliseconds").replace("+00:00", "Z")
        return json.dumps(dict(timestamp=stamp, type=kind, payload=payload)) + "\n"
    for id in ["parent", "child"]:
        metadata = dict(id=id)
        if id == "child":
            metadata.update(parent_thread_id="parent", agent_nickname="Pip")
        (sessions / ("rollout-" + id + ".jsonl")).write_text(
            event("session_meta", metadata, 20) +
            event("event_msg", dict(type="task_started", turn_id="turn-" + id), 10)
        )
    baseline = processes()
    env = dict(os.environ, CODEX_HOME=str(home))
    proc = subprocess.Popen([str(app)] + (["--demo"] if args.mode == "demo" else []),
                            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(args.warmup)
        if args.probe:
            subprocess.run([str(args.probe.resolve()), str(proc.pid)], check=True)
        samples = {}
        for _ in range(args.seconds):
            if proc.poll() is not None:
                raise RuntimeError("Demo process exited with status " + str(proc.returncode))
            for pid, (cpu, rss, command) in processes().items():
                if pid == proc.pid or (pid not in baseline and "WebKit" in command):
                    samples.setdefault((pid, Path(command).name), []).append((cpu, rss / 1024))
            time.sleep(1)
        print("Mode:", args.mode, "| samples:", args.seconds, "| PID:", proc.pid)
        for (pid, name), values in sorted(samples.items()):
            print(f"{pid:>7} {name:36} {statistics.mean(v[0] for v in values):6.2f}% CPU  "
                  f"{statistics.mean(v[1] for v in values):7.1f} MiB RSS ({len(values)} samples)")
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=3)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
