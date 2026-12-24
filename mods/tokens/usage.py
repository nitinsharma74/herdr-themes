#!/usr/bin/env python3
"""Claude Code token usage for the Tokens mod.

Prints JSON: today's tokens across every Claude Code session on this computer, and
each Herdr terminal's running Claude session with its sub-agents. Reads transcripts under
~/.claude/projects incrementally (byte offsets cached in ~/.cache/herdr-tokens), so a
refresh only parses what was appended since the last one. Nothing is sent anywhere.
Self-check: usage.py --check
"""
import contextlib, glob, io, json, os, subprocess, sys, tempfile, time
from datetime import datetime, timedelta

HOME = os.path.expanduser("~")
CLAUDE = os.path.join(HOME, ".claude")
CACHE = os.path.join(HOME, ".cache", "herdr-tokens", "cache.json")
KEYS = ("i", "o", "cw", "cr")  # input, output, cache write, cache read
SEEN = 400                     # recent message ids kept per file, to skip repeated blocks
QUIET = 15 * 60                # s without output before an unfinished sub-agent counts as stopped,
QUIET_IDLE = 5 * 60            # and when its session isn't busy (it was interrupted)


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


def sub_status(meta, mtime, session_start, busy, now):
    """An interrupted sub-agent never gets its `finished` mark, so its age decides."""
    if meta.get("finished"):
        return "done"
    # shortcut: one tool call that is silent for longer than QUIET reads as stopped; raise QUIET if that happens.
    return "working" if mtime >= session_start and now - mtime < (QUIET if busy else QUIET_IDLE) else "stopped"


def subagent(path, entry, session):
    """One running built-in sub-agent, from its transcript and the .meta.json beside it, or None."""
    try:
        with open(path[:-6] + ".meta.json") as f:
            meta = json.load(f)
        st = os.stat(path)
    except (OSError, ValueError):
        return None
    tokens = zero()
    for day in entry["days"].values():
        add(tokens, day)
    status = sub_status(meta, st.st_mtime, (session.get("startedAt") or 0) / 1000, session.get("status") != "idle", time.time())
    if status != "working":
        return None
    began = getattr(st, "st_birthtime", st.st_ctime)
    return {
        "id": os.path.basename(path)[6:-6],
        "name": meta.get("description") or meta.get("agentType") or "sub-agent",
        "type": meta.get("agentType"),
        "model": meta.get("model"),
        "depth": meta.get("spawnDepth") or 1,
        "status": status,
        "since": int(began * 1000),
        "tokens": tokens,
    }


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
    """Herdr terminal address for each foreground pid on this computer, or None if hc can't say."""
    out = {}
    listing = hc_json("ls")
    if listing is None:
        return None
    if isinstance(listing, dict):
        listing = listing.get("terminals", [])
    for t in listing:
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
    by_id = {s.get("sessionId"): s for s in sessions.values()}

    def owner(path):
        """The session id a transcript belongs to (its own name, or its parent folder's)."""
        parts = path.split(os.sep)
        return parts[-3] if parts[-2] == "subagents" else os.path.basename(path)[:-6]

    fresh = {}
    total = zero()
    per_session = {}
    subs = {}
    for path in files:
        try:
            mtime = os.path.getmtime(path)
        except OSError:
            continue
        sid = owner(path)
        if mtime < midnight and sid not in live_ids:
            continue
        entry = scan(path, cache.get(path))
        if entry is None:  # deleted since the listing
            continue
        fresh[path] = entry
        add(total, entry["days"].get(today, {}))
        if sid in live_ids:
            s = per_session.setdefault(sid, zero())
            for day in entry["days"].values():
                add(s, day)
            if os.sep + "subagents" + os.sep in path:
                sub = subagent(path, entry, by_id[sid])
                if sub:
                    subs.setdefault(sid, []).append(sub)

    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    os.chmod(os.path.dirname(CACHE), 0o700)  # its transcript paths name your projects
    tmp = f"{CACHE}.{os.getpid()}.tmp"  # two windows can refresh at once
    with open(tmp, "w") as f:
        json.dump(fresh, f)
    os.replace(tmp, CACHE)

    by_terminal = {}
    pids = terminal_pids()
    for pid, address in (pids or {}).items():
        s = sessions.get(pid)
        if s and s.get("sessionId") in per_session:
            by_terminal[address] = {"session": per_session[s["sessionId"]], "name": s.get("name"),
                                    "subagents": sorted(subs.get(s["sessionId"], []), key=lambda a: a["since"])}

    out = {"at": int(time.time() * 1000), "today": total, "by_terminal": by_terminal}
    if pids is None:
        out["error"] = "hc ls failed, so sessions can't be matched to terminals"
    json.dump(out, sys.stdout)


def check_main():
    """A whole refresh: one running session with a sub-agent, one that has ended, and yesterday's tokens."""
    global CLAUDE, CACHE, hc_json
    was = CLAUDE, CACHE, hc_json
    now = datetime.now().astimezone()

    def write(path, *messages):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as f:
            for n, at in messages:
                f.write(json.dumps({"type": "assistant", "timestamp": at.isoformat(), "requestId": "r",
                                    "message": {"id": f"m{n}", "usage": {"input_tokens": n}}}) + "\n")
    with tempfile.TemporaryDirectory() as d:
        CLAUDE, CACHE = os.path.join(d, "claude"), os.path.join(d, "cache", "cache.json")
        hc_json = lambda *args: [{"address": "t1", "state": "live"}] if args == ("ls",) else {"foreground": {"pid": os.getpid()}}
        project = os.path.join(CLAUDE, "projects", "p")
        write(os.path.join(project, "live.jsonl"), (1, now), (10, now - timedelta(days=2)))
        write(os.path.join(project, "live", "subagents", "agent-a1.jsonl"), (100, now))
        write(os.path.join(project, "ended.jsonl"), (1000, now))
        with open(os.path.join(project, "live", "subagents", "agent-a1.meta.json"), "w") as f:
            json.dump({"description": "Look around"}, f)
        os.makedirs(os.path.join(CLAUDE, "sessions"))
        with open(os.path.join(CLAUDE, "sessions", "1.json"), "w") as f:
            json.dump({"pid": os.getpid(), "sessionId": "live", "name": "S", "status": "busy"}, f)
        try:
            for _ in range(2):  # the second time from the cache
                printed = io.StringIO()
                with contextlib.redirect_stdout(printed):
                    main()
                out = json.loads(printed.getvalue())
                assert out["today"]["i"] == 1101, out
                t1 = out["by_terminal"]["t1"]
                assert (t1["name"], t1["session"]["i"]) == ("S", 111), t1
                assert [(s["name"], s["tokens"]["i"]) for s in t1["subagents"]] == [("Look around", 100)], t1
        finally:
            CLAUDE, CACHE, hc_json = was


def check():
    check_main()
    assert sub_status({"finished": True}, 190, 100, True, 200) == "done"
    assert sub_status({}, 150, 100, True, 200 + QUIET_IDLE) == "working"
    assert sub_status({}, 150, 100, False, 200 + QUIET_IDLE) == "stopped"  # interrupted
    assert sub_status({}, 50, 100, True, 200) == "stopped"                 # left over from before a resume
    assert sub_status({}, 150, 100, True, 151 + QUIET) == "stopped"

    def line(n):
        return json.dumps({"type": "assistant", "timestamp": "2026-01-02T12:00:00Z", "requestId": "r",
                           "message": {"id": f"m{n}", "usage": {"input_tokens": n, "output_tokens": 1}}}) + "\n"
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "t.jsonl")
        with open(path, "w") as f:
            f.write(line(10) + line(10) + line(20)[:-9])  # a repeat, and a line still being written
        entry = scan(path, None)
        assert sum(day["i"] for day in entry["days"].values()) == 10
        with open(path, "a") as f:
            f.write(line(20)[-9:] + line(10))
        entry = scan(path, entry)
        assert sum(day["i"] for day in entry["days"].values()) == 30
        assert scan(path, entry) == entry
    print("ok")


if __name__ == "__main__":
    check() if "--check" in sys.argv else main()
