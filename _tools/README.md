# _tools - scripts the workflows call

Standard-library Python 3. Run from the workspace root. Use `python3` or `py` where that is the name. An agent without a shell skips them and says so in its report.

| Script | What it checks or writes | Who runs it |
|--------|--------------------------|-------------|
| `status.py` | Writes `registry/projects.md` from `PROJECT.md`, `.icm/workflow-state.md` and `.icm/approvals/`. `--check` fails on drift. | Team Lead after any state change |
| `check_scope.py` | Fails if a changed file is outside the handoff's write scope. Writes `.icm/checks/<handoff>-scope.md`. | The specialist before its report |
| `run_check.py` | Runs a command (tests, build, lint) and writes `pass` or `fail` with the output tail. | `evidence-collector`, lane owners |
| `links.py` | Lists markdown links and contract inputs that do not resolve. | Anyone after moving files |

Commands:

```text
python -I _tools/status.py
python -I _tools/check_scope.py projects/<id>/.icm/handoffs/<file>.md --base <commit>
python -I _tools/run_check.py --out projects/<id>/.icm/checks/tests.md --cwd projects/<id> -- npm test
python -I _tools/links.py .
```

A check file's first line is `pass` or `fail: <why>`. A `fail` stops the stage until it is fixed.

`check_scope.py` counts every uncommitted file in the repository, so start a handoff from a clean tree and pass `--base` with the commit it started from.
