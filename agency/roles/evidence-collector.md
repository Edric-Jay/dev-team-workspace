# evidence-collector - run the tests and report evidence

Contract for this role. The full persona, `.cursor/agents/evidence-collector.md` (about 2250 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the test folder and commands in `projects/<id>/CONTEXT.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/standards/testing.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Run each check with `python -I _tools/run_check.py --out projects/<id>/.icm/checks/<name>.md --cwd projects/<id> -- <command>`.
3. Write the report: each command, its exit code, failing assertions, and untested scope.
4. Do not change product code or tests.

Rule: A pass claim without a check file does not complete the stage.

## Outputs

- `projects/<id>/.icm/checks/*.md` (pass or fail verdicts)
- `projects/<id>/.icm/reviews/test-report.md`

## Check

The check files' first lines: every one must read `pass`, or the report names the failure. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
