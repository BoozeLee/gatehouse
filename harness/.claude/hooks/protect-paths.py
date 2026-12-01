#!/usr/bin/env python3
"""PreToolUse hook (Read|Write|Edit|MultiEdit|NotebookEdit).
Read is denied for secret paths only (reading CLAUDE.md etc. is fine).

deny  -> secrets: .env, .env.* (not .env.example), secrets/, *.pem, *.key
ask   -> CLAUDE.md, .claude/*, .mcp.json, shell scripts, build files
other -> exit 0 with no output = normal permission flow (NOT a grant)
Fails closed: malformed input is denied. Exit code 1 would NOT block, so we
always exit 0 and say deny/ask in JSON.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _policy import is_secret, needs_review  # noqa: E402


def decide(value, reason):
    print(json.dumps({"hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": value,
        "permissionDecisionReason": reason,
    }}))
    raise SystemExit(0)


try:
    payload = json.load(sys.stdin)
except (json.JSONDecodeError, UnicodeDecodeError):
    decide("deny", "Gatehouse: hook input was not valid JSON.")

if not isinstance(payload, dict) or payload.get("tool_name") not in {
        "Read", "Write", "Edit", "MultiEdit", "NotebookEdit"}:
    decide("deny", "Gatehouse: unexpected tool for protect-paths.")

ti = payload.get("tool_input")
ti = ti if isinstance(ti, dict) else {}
path = ti.get("file_path") or ti.get("notebook_path")
if not isinstance(path, str) or not path.strip():
    decide("deny", "Gatehouse: no file_path in the tool input.")

if is_secret(path):
    decide("deny", f"Gatehouse: {path} is a protected secret path.")
if payload.get("tool_name") != "Read" and needs_review(path):
    decide("ask", f"Gatehouse: {path} can change what runs later. Review the diff.")
raise SystemExit(0)
