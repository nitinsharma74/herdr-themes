#!/usr/bin/env python3
"""Claude Code token usage for the Tokens mod.

Prints JSON: today's tokens across every Claude Code session on this computer, and
each Herdr terminal's running Claude session. Reads transcripts under
~/.claude/projects incrementally (byte offsets cached in ~/.cache/herdr-tokens), so a
refresh only parses what was appended since the last one. Nothing is sent anywhere.
"""
import glob, json, os, subprocess, sys, time
from datetime import datetime

HOME = os.path.expanduser("~")
CLAUDE = os.path.join(HOME, ".claude")
CACHE = os.path.join(HOME, ".cache", "herdr-tokens", "cache.json")
KEYS = ("i", "o", "cw", "cr")  # input, output, cache write, cache read
SEEN = 400                     # recent message ids kept per file, to skip repeated blocks


def zero():
    return dict.fromkeys(KEYS, 0)


def add(a, b):
    for k in KEYS:
        a[k] += b.get(k, 0)
    return a


def local_day(ts):
    try:
        return datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone().strftime("%Y-%m-%d")
    except (ValueError, AttributeError):
        return None


def scan(path, entry):
    """Parse lines appended since entry['off'] into entry['days']."""
    try:
        size = os.path.getsize(path)
    except OSError:
        return entry
    if entry is None or size < entry["off"]:
        entry = {"off": 0, "days": {}, "seen": []}
    if size == entry["off"]:
        return entry
    seen = set(entry["seen"])
    order = list(entry["seen"])
    with open(path, "rb") as f:
        f.seek(entry["off"])
        data = f.read()
    end = data.rfind(b"\n")
    if end < 0:
        return entry
    for line in data[: end + 1].splitlines():
        if b'"usage"' not in line:
            continue
        try:
            d = json.loads(line)
        except ValueError:
            continue
        msg = d.get("message")
        u = msg.get("usage") if isinstance(msg, dict) else None
        if not isinstance(u, dict) or d.get("type") != "assistant":
            continue
        key = f'{msg.get("id")}:{d.get("requestId")}'
        if key in seen:
            continue
        seen.add(key)
        order.append(key)
        day = local_day(d.get("timestamp"))
        if not day:
            continue
        add(entry["days"].setdefault(day, zero()), {
            "i": u.get("input_tokens") or 0,
            "o": u.get("output_tokens") or 0,
            "cw": u.get("cache_creation_input_tokens") or 0,
            "cr": u.get("cache_read_input_tokens") or 0,
        })
    entry["off"] += end + 1
    entry["seen"] = order[-SEEN:]
    return entry


def alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True


def hc_json(*args):
    try:
        r = subprocess.run(["hc", *args, "--json"], capture_output=True, text=True, timeout=10)
        return json.loads(r.stdout) if r.returncode == 0 else None
    except (OSError, ValueError, subprocess.TimeoutExpired):
        return None


def terminal_pids():
    """Herdr terminal address for each foreground pid on this computer."""
    out = {}
    listing = hc_json("ls")
    if isinstance(listing, dict):
        listing = listing.get("terminals", [])
    for t in listing or []:
        if t.get("state") != "live":
            continue
        got = hc_json("get", t["address"])
        pid = ((got or {}).get("foreground") or {}).get("pid")
        if pid:
            out[pid] = t["address"]
    return out


def main():
    try:
        with open(CACHE) as f:
            cache = json.load(f)
    except (OSError, ValueError):
        cache = {}

    today = datetime.now().strftime("%Y-%m-%d")
    midnight = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
    projects = os.path.join(CLAUDE, "projects")
    files = glob.glob(os.path.join(projects, "*", "*.jsonl")) + \
        glob.glob(os.path.join(projects, "*", "*", "subagents", "*.jsonl"))

    # Live Claude sessions: ~/.claude/sessions/<pid>.json names the current session id.
    sessions = {}
    for p in glob.glob(os.path.join(CLAUDE, "sessions", "*.json")):
        try:
            with open(p) as f:
                s = json.load(f)
            if alive(int(s["pid"])):
                sessions[int(s["pid"])] = s
        except (OSError, ValueError, KeyError, TypeError):
            continue
    live_ids = {s.get("sessionId") for s in sessions.values()}

    def owner(path):
        """The session id a transcript belongs to (its own name, or its parent folder's)."""
        parts = path.split(os.sep)
        return parts[-3] if parts[-2] == "subagents" else os.path.basename(path)[:-6]

    fresh = {}
    total = zero()
    per_session = {}
    for path in files:
        try:
            mtime = os.path.getmtime(path)
        except OSError:
            continue
        sid = owner(path)
        if mtime < midnight and sid not in live_ids:
            continue
        entry = scan(path, cache.get(path))
        fresh[path] = entry
        add(total, entry["days"].get(today, {}))
        if sid in live_ids:
            s = per_session.setdefault(sid, zero())
            for day in entry["days"].values():
                add(s, day)

    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    tmp = CACHE + ".tmp"
    with open(tmp, "w") as f:
        json.dump(fresh, f)
    os.replace(tmp, CACHE)

    by_terminal = {}
    for pid, address in terminal_pids().items():
        s = sessions.get(pid)
        if s and s.get("sessionId") in per_session:
            by_terminal[address] = {"session": per_session[s["sessionId"]], "name": s.get("name")}

    out = {"at": int(time.time() * 1000), "today": total, "by_terminal": by_terminal}
    with open(os.path.join(os.path.dirname(CACHE), "last.json"), "w") as f:
        json.dump(out, f)  # the last answer, for debugging
    json.dump(out, sys.stdout)


if __name__ == "__main__":
    main()
