---
name: testing
description: Adds tests and writes an evidence report for the active project. Use when the user asks to test, verify, or collect QA evidence.
---

# Testing

Follow `agency/standards/testing.md`.

1. Delegate `test-automation-engineer` to write tests under `projects/<id>/tests/`.
2. Delegate `evidence-collector` to run them. That agent writes `.icm/reviews/test-report.md` and does not change product code.
3. Quote the command, the exit code, and any failing assertion.
4. List untested scope as untested.
5. Stop. A report without command output does not complete the stage.
