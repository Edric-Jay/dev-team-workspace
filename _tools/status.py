#!/usr/bin/env python3
"""Generate registry/projects.md from the files that own each fact. Exit 1 on drift or errors.

    python -I _tools/status.py           rewrite registry/projects.md
    python -I _tools/status.py --check   write nothing; exit 1 if the registry is stale or a project is malformed

Sources, one home per fact:
  - projects/<id>/PROJECT.md frontmatter        id, name, type, stack, remote
  - projects/<id>/.icm/workflow-state.md        stage, status, handoff
  - projects/<id>/.icm/approvals/<gate>.md      status of each gate (missing file = not-started)
  - agency/orchestration/workflow-state.md      mode, active_project
Standard library only. Never hand-edit the file this writes.
"""
import re
import sys
from pathlib import Path

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

ROOT = Path(__file__).resolve().parent.parent
GATES = ["requirements", "architecture", "security", "merge", "production"]
GATE_VALUES = {"pending", "approved", "rejected"}
OUT = ROOT / "registry" / "projects.md"


def front(path):
    """Return the YAML frontmatter of a file as a flat dict, or None if the file is missing."""
    if not path.is_file():
        return None
    text = path.read_text(encoding="utf-8-sig")
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    data = {}
    for line in text[3:end if end != -1 else len(text)].splitlines():
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*?)\s*$", line)
        if m:
            v = m.group(2)
            if len(v) > 1 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            data[m.group(1)] = v
    return data


def cell(v):
    return (v or "").replace("|", "\\|") or "-"


def main():
    check = "--check" in sys.argv[1:]
    errors, rows, gate_rows = [], [], []

    state = front(ROOT / "agency" / "orchestration" / "workflow-state.md") or {}
    active = state.get("active_project", "")
    mode = state.get("mode", "")

    projects = sorted(p for p in (ROOT / "projects").iterdir() if p.is_dir())
    ids = {p.name for p in projects}
    if active and active not in ids:
        errors.append(f"agency/orchestration/workflow-state.md: active_project `{active}` has no folder in projects/")

    for p in projects:
        rel = f"projects/{p.name}"
        meta = front(p / "PROJECT.md")
        if meta is None:
            errors.append(f"{rel}: no PROJECT.md (copy agency/templates/project-template/)")
            continue
        if meta.get("id") != p.name:
            errors.append(f"{rel}/PROJECT.md: id `{meta.get('id', '')}` does not match the folder name")
        ws = front(p / ".icm" / "workflow-state.md")
        if ws is None:
            errors.append(f"{rel}: no .icm/workflow-state.md")
            ws = {}
        gates = []
        for g in GATES:
            a = front(p / ".icm" / "approvals" / f"{g}.md")
            if a is None:
                gates.append("not-started")
                continue
            s = a.get("status", "")
            if s not in GATE_VALUES:
                errors.append(f"{rel}/.icm/approvals/{g}.md: status `{s}` is not one of {sorted(GATE_VALUES)}")
            gates.append(s or "?")
        marker = " (active)" if p.name == active else ""
        rows.append(f"| {p.name}{marker} | {cell(meta.get('name'))} | {cell(meta.get('type'))} | "
                    f"{cell(meta.get('stack'))} | `{rel}` | {cell(meta.get('remote'))} | "
                    f"{cell(ws.get('stage'))} | {cell(ws.get('status'))} |")
        gate_rows.append(f"| {p.name} | " + " | ".join(gates) + " |")

    out = "\n".join([
        "# Project registry - generated, do not edit",
        "",
        "Written by `python -I _tools/status.py` from each project's `PROJECT.md`, `.icm/workflow-state.md` and",
        "`.icm/approvals/`. Edit those files, then run the script again. Paths are relative to the workspace root.",
        "",
        f"Mode: {mode or '-'}. Active project: {active or 'none selected'}.",
        "",
        "| Id | Name | Type | Stack | Path | Git remote | Stage | Status |",
        "|----|------|------|-------|------|------------|-------|--------|",
        *rows,
        "",
        "## Gates",
        "",
        "The approval file is the only home of a gate. A gate with no file is `not-started`.",
        "",
        "| Project | " + " | ".join(g.capitalize() for g in GATES) + " |",
        "|---------|" + "|".join("-" * (len(g) + 2) for g in GATES) + "|",
        *gate_rows,
        "",
    ])

    current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
    for e in errors:
        print(f"error: {e}")
    if check:
        if current != out:
            print("registry/projects.md is stale: run python -I _tools/status.py")
            sys.exit(1)
    elif current != out:
        OUT.write_text(out, encoding="utf-8", newline="\n")
        print("wrote registry/projects.md")
    print(f"{len(rows)} projects, {len(errors)} errors")
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
