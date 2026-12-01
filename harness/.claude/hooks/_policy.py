"""Shared path policy for the Gatehouse hooks. Pure functions, no I/O."""
import re
from pathlib import PurePosixPath

DENY_SUFFIXES = {".pem", ".key"}
ASK_NAMES = {
    "claude.md", "claude.local.md", "agents.md", ".mcp.json",
    "makefile", "justfile", "dockerfile", "package.json", "build.gradle",
    "pom.xml", "cargo.toml", "pyproject.toml", "setup.py", "cmakelists.txt",
}
ASK_SUFFIXES = {".sh", ".bash", ".zsh", ".ps1", ".bat", ".cmd"}


def norm(path: str) -> PurePosixPath:
    return PurePosixPath(path.strip().strip("'\"").replace("\\", "/"))


def is_secret(path: str) -> bool:
    """True for .env, .env.* (except .env.example), secrets/, *.pem, *.key."""
    p = norm(path)
    name = p.name.lower()
    if name == ".env.example":
        return False
    if name == ".env" or name.startswith(".env."):
        return True
    if "secrets" in [x.lower() for x in p.parts]:
        return True
    return p.suffix.lower() in DENY_SUFFIXES or name in {"id_rsa", "id_ed25519"}


def needs_review(path: str) -> bool:
    """Files that can change what Claude or your machine will execute later."""
    p = norm(path)
    name = p.name.lower()
    parts = [x.lower() for x in p.parts]
    if name in ASK_NAMES or p.suffix.lower() in ASK_SUFFIXES:
        return True
    if ".claude" in parts or ".github" in parts and "workflows" in parts:
        return True
    return bool(re.fullmatch(r"requirements.*\.txt", name))
