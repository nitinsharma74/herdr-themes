#!/usr/bin/env python3
"""Claude Code SubagentStart/SubagentStop hook: shows each built-in subagent in Herdr
as a placeholder terminal under its agent. Self-check: subagents.py --check"""
import json, os, re, subprocess, sys


def row_name(event):
    # hc names: 1-32 of a-z 0-9 - _, unique among live terminals.
    kind = re.sub(r"[^a-z0-9_-]+", "-", event["agent_type"].lower())[:23].strip("-")
    return f"{kind}-{re.sub(r'[^a-z0-9]', '', event['agent_id'].lower())[-8:]}"


def command(event, parent):
    name = row_name(event)
    if event["hook_event_name"] == "SubagentStart":
        return ["hc", "run", "--bg", "--rm", "--no-notify", "--parent", parent, "--name", name,
                "--label", "recess.placeholder=1", "--", "tail", "-f", "/dev/null"]
    # shortcut: an interrupted subagent may never send its stop, so its row stays until the agent exits; sweep if that gets common.
    return ["hc", "kill", name]


def check():
    start = {"hook_event_name": "SubagentStart", "agent_type": "claude-security:Scan Researcher Long", "agent_id": "a3fa0b104d12aac06"}
    name = row_name(start)
    assert re.fullmatch(r"[a-z0-9_-]{1,32}", name) and name.endswith("-d12aac06"), name
    assert name in command(start, "t1")
    assert "recess.placeholder=1" in command(start, "t1")  # crew.js skips these
    assert command({**start, "hook_event_name": "SubagentStop"}, "t1") == ["hc", "kill", name]
    print("ok")


if __name__ == "__main__":
    if "--check" in sys.argv:
        check()
    elif parent := os.environ.get("HC_TERMINAL_ID"):
        event = json.load(sys.stdin)
        if event.get("agent_type"):  # Claude Code's internal helpers send an empty type
            subprocess.run(command(event, parent), stdin=subprocess.DEVNULL, capture_output=True, timeout=5)
