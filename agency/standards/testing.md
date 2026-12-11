# Testing standard

Last updated: 2026-12-08

- A backend or database change includes a unit test or a migration test.
- A project with a UI includes a Playwright test for the journey named in the requirements.
- A test creates the data it needs and waits on a condition. It does not sleep for a fixed delay.
- `test-automation-engineer` writes tests under `projects/<id>/tests/`.
- `evidence-collector` runs them and writes `.icm/reviews/test-report.md`.
- The report quotes the command, the exit code, and any failing assertion.
- Untested scope is listed as untested.
- A pass claim without command output does not complete the stage.
