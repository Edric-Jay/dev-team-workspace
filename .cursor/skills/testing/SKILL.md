---
name: testing
description: Adds tests and writes an evidence report for the active project. Use when the user asks to test, verify, or collect QA evidence.
---

# Testing

Follow `agency/standards/testing.md`. `test-automation-engineer` writes the tests; `evidence-collector` runs every command through `python -I _tools/run_check.py` and writes `.icm/reviews/test-report.md`. A report without check files does not complete the stage.
