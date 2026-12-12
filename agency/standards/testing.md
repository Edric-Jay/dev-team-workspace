# Testing standard

- A backend or database change includes a unit test or a migration test.
- A project with a UI includes a Playwright test for the journey named in the requirements.
- A test creates the data it needs and waits on a condition. It does not sleep for a fixed delay.
- `test-automation-engineer` writes tests under `projects/<id>/tests/`, or the folder the project's `CONTEXT.md` names.
- `evidence-collector` runs each command through `python -I _tools/run_check.py --out projects/<id>/.icm/checks/<name>.md --cwd projects/<id> -- <command>` and writes `.icm/reviews/test-report.md`.
- The report quotes the command, the exit code, and any failing assertion, and links the check file.
- Paths in reports are relative to the workspace root, never absolute machine paths.
- Untested scope is listed as untested.
- A pass claim without a check file whose first line is `pass` does not complete the stage.
