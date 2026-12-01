#!/usr/bin/env python3
"""PreToolUse hook (Bash).

deny -> a download piped into a shell/interpreter; commands that read, copy,
        redirect into, or stage secret paths
ask  -> git config --global/--system, git add . / -A / -u, running *.sh
Best-effort text analysis, NOT a sandbox: it cannot see inside scripts or
obfuscated commands. Treat it as a tripwire plus a prompt.
"""
import json
import os
import re
import shlex
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _policy import is_secret  # noqa: E402

READERS = {"cat", "less", "more", "head", "tail", "bat", "type", "gc", "get-content",
           "grep", "rg", "cp", "mv", "scp", "rsync", "base64", "xxd", "strings",
           "tee", "sed", "awk", "nl", "curl", "wget", "tar", "zip", "7z"}
DOWNLOADERS = r"(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)"
SHELLS = r"(sudo\s+)?(ba|z|da|k|fi)?sh|iex|invoke-expression|python3?|node|perl|ruby|pwsh|powershell"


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

ti = payload.get("tool_input") if isinstance(payload, dict) else None
cmd = ti.get("command") if isinstance(ti, dict) else None
if not isinstance(cmd, str) or not cmd.strip():
    decide("deny", "Gatehouse: no command in the tool input.")

low = cmd.lower()
if re.search(DOWNLOADERS + r"[^\n]*\|\s*(" + SHELLS + r")\b", low) or \
        re.search(r"\b(ba|z|da)?sh\s+<\(\s*" + DOWNLOADERS, low) or \
        re.search(r"\b(iex|invoke-expression)\b[^\n]*" + DOWNLOADERS, low):
    decide("deny", "Gatehouse: download piped into a shell. Download, read, then run.")

verdict, reason = None, ""
for seg in re.split(r"\n|;|&&|\|\||\|", cmd):
    try:
        toks = shlex.split(seg, posix=True)
    except ValueError:
        toks = seg.split()
    toks = [t for t in toks if t not in {"sudo", "env", "command", "time"}]
    if not toks:
        continue
    head = toks[0].lower().rsplit("/", 1)[-1]
    args = toks[1:]
    secret = [t for t in args if is_secret(t.lstrip("<>"))]
    redirected = bool(re.search(r">>?\s*\S*(\.env|secrets/|\.pem|\.key)", seg))
    if secret and (head in READERS or redirected):
        decide("deny", f"Gatehouse: '{head}' touches secret path {secret[0]}.")
    if head == "git" and args:
        sub = args[0]
        if sub in {"add", "stage"} and secret:
            decide("deny", f"Gatehouse: refusing to stage {secret[0]}.")
        if sub == "config" and any(a in {"--global", "--system"} for a in args):
            verdict, reason = verdict or "ask", "git config --global/--system changes every repo"
        if sub in {"add", "stage"} and any(a in {".", "-A", "--all", "-u", "--update", "*"} for a in args):
            verdict, reason = verdict or "ask", "broad git add may stage unwanted files"
    if head in {"bash", "sh", "zsh", "source", "."} and any(a.lower().endswith(".sh") for a in args) \
            or head.endswith(".sh"):
        verdict, reason = verdict or "ask", "runs a shell script; read it first"

if verdict:
    decide(verdict, f"Gatehouse: {reason}.")
raise SystemExit(0)
