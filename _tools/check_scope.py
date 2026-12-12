#!/usr/bin/env python3
"""Check that every changed file sits inside a handoff's write scope. Writes a check file; exit 1 on fail.

    python -I _tools/check_scope.py projects/<id>/.icm/handoffs/<file>.md [--base REF] [--allow PATH ...]
    python -I _tools/check_scope.py --project <id> --scope PATH [--scope PATH ...] [--base REF] [--out FILE]

Write scope: every backticked path under the handoff's `## Write scope` heading. A path that does not start
with `projects/` is read relative to the project folder. A path ending in `/` covers everything below it.

Changed files: uncommitted and untracked files from `git status`, plus with --base everything that differs
from REF (use the commit the handoff started from). Files anywhere in the repository count, so a write to
another project or to the agency fails the check.

Always allowed: the project's `.icm/handoffs/` and `.icm/checks/` (the record of this step).

Output: `projects/<id>/.icm/checks/<handoff-name>-scope.md` (or --out). First line `pass` or `fail: <why>`.
Standard library only.
"""
import re
import subprocess
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True)
    if r.returncode != 0:
        sys.exit(f"git {' '.join(args)} failed: {r.stderr.decode(errors='replace').strip()}")
    return r.stdout.decode("utf-8", errors="replace")


def changed_files(base):
    files = set()
    entries = git("status", "--porcelain=v1", "-z", "--untracked-files=all").split("\0")
    i = 0
    while i < len(entries):
        e = entries[i]
        i += 1
        if len(e) < 4:
            continue
        files.add(e[3:])
        if e[0] in "RC":  # a rename carries its old path next
            files.add(entries[i])
            i += 1
    if base:
        files.update(f for f in git("diff", "--name-only", "-z", base).split("\0") if f)
    prefix = git("rev-parse", "--show-prefix").strip()  # the workspace may sit inside a larger repository
    return sorted(f[len(prefix):] if f.startswith(prefix) else "../" + f for f in files)


def scope_from_handoff(text):
    paths, inside = [], False
    for line in text.splitlines():
        h = re.match(r"^#{1,6}\s+(.*)$", line)
        if h:
            inside = h.group(1).strip().lower() == "write scope"
            continue
        if inside:
            paths += re.findall(r"`([^`\s]+)`", line)
    return paths


def normalize(path, project):
    path = path.replace("\\", "/")
    if path.startswith("./"):
        path = path[2:]
    return path if path.startswith("projects/") else f"projects/{project}/{path}"


def inside(f, allowed):
    for a in allowed:
        if a.endswith("/") and f.startswith(a):
            return True
        if f == a or f.startswith(a.rstrip("/") + "/"):
            return True
    return False


def take(args, flag, many=False):
    vals = []
    while flag in args:
        i = args.index(flag)
        vals.append(args[i + 1])
        del args[i:i + 2]
    return vals if many else (vals[0] if vals else None)


def main():
    args = sys.argv[1:]
    base, out = take(args, "--base"), take(args, "--out")
    extra, scope, project = take(args, "--allow", True), take(args, "--scope", True), take(args, "--project")

    if args:
        handoff = (ROOT / args[0]).resolve() if not Path(args[0]).is_absolute() else Path(args[0])
        rel = handoff.relative_to(ROOT).as_posix()
        m = re.match(r"^projects/([^/]+)/\.icm/handoffs/(.+)\.md$", rel)
        if not m:
            sys.exit("the handoff must be projects/<id>/.icm/handoffs/<name>.md")
        project, name = m.group(1), m.group(2)
        scope = scope_from_handoff(handoff.read_text(encoding="utf-8-sig")) + scope
        if not scope:
            sys.exit(f"{rel} has no backticked paths under '## Write scope'")
    elif project and scope:
        name = "manual"
    else:
        sys.exit(__doc__)

    allowed = list(dict.fromkeys(normalize(p, project) for p in scope + extra))
    allowed += [f"projects/{project}/.icm/handoffs/", f"projects/{project}/.icm/checks/"]
    files = changed_files(base)
    outside = [f for f in files if not inside(f, allowed)]

    verdict = "pass" if not outside else f"fail: {len(outside)} changed file(s) outside the write scope"
    lines = [verdict, "", f"# Write-scope check: {name}", "", "## Allowed", *[f"- `{a}`" for a in allowed],
             "", f"## Changed ({len(files)})" + (f", compared with `{base}`" if base else ", uncommitted only"),
             *[f"- `{f}`" + ("  <- outside" if f in outside else "") for f in files], ""]
    target = Path(out) if out else ROOT / "projects" / project / ".icm" / "checks" / f"{name}-scope.md"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(verdict)
    for f in outside:
        print(f"  outside: {f}")
    print(f"wrote {target.relative_to(ROOT).as_posix() if target.is_relative_to(ROOT) else target}")
    sys.exit(1 if outside else 0)


if __name__ == "__main__":
    main()
