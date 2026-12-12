#!/usr/bin/env python3
"""Run a check command and write its verdict to a check file. Exit with the command's exit code.

    python -I _tools/run_check.py --out projects/<id>/.icm/checks/<name>.md [--cwd DIR] -- <command ...>

Example:
    python -I _tools/run_check.py --out projects/payday-budget/.icm/checks/tests.md \
        --cwd projects/payday-budget -- npm test

The file's first line is `pass` (exit code 0) or `fail: exit code N`. Below it: the command, the folder it
ran in, the exit code and the last 80 lines of output, so a report can quote real evidence. A stage whose
check file starts with `fail` does not move on. Standard library only.
"""
import shutil
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
TAIL = 80


def main():
    args = sys.argv[1:]
    if "--" not in args:
        sys.exit(__doc__)
    split = args.index("--")
    opts, cmd = args[:split], args[split + 1:]
    out = cwd = None
    while opts:
        flag = opts.pop(0)
        if flag == "--out" and opts:
            out = opts.pop(0)
        elif flag == "--cwd" and opts:
            cwd = opts.pop(0)
        else:
            sys.exit(f"unknown option {flag}\n{__doc__}")
    if not out or not cmd:
        sys.exit(__doc__)

    workdir = (ROOT / cwd).resolve() if cwd else ROOT
    exe = shutil.which(cmd[0]) or cmd[0]  # finds npm.cmd and similar on Windows
    started = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    try:
        r = subprocess.run([exe, *cmd[1:]], cwd=workdir, capture_output=True)
        code, output = r.returncode, (r.stdout + r.stderr).decode("utf-8", errors="replace")
    except OSError as e:
        code, output = 127, f"could not start the command: {e}"

    tail = output.rstrip().splitlines()[-TAIL:]
    verdict = "pass" if code == 0 else f"fail: exit code {code}"
    shown_dir = workdir.relative_to(ROOT).as_posix() if workdir.is_relative_to(ROOT) else str(workdir)
    lines = [verdict, "", "# Check run", "",
             f"- Command: `{subprocess.list2cmdline(cmd)}`", f"- Folder: `{shown_dir or '.'}`",
             f"- Started: {started}", f"- Exit code: {code}", "",
             f"## Output (last {TAIL} lines)", "", "```text", *tail, "```", ""]
    target = (ROOT / out) if not Path(out).is_absolute() else Path(out)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text("\n".join(lines), encoding="utf-8", newline="\n")
    print(verdict)
    sys.exit(code)


if __name__ == "__main__":
    main()
