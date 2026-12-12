# Prompt library - copy-paste prompts for the agency

Fifteen reusable prompts for this workspace. They run in any agent that reads `AGENTS.md` (Cursor, Claude Code and others). Prompts written for one project live in that project, under `projects/<id>/.icm/prompts/`.

## How to use

1. Open this workspace in your agent.
2. Open the matching file below and copy only the text inside the `text` fence.
3. Replace placeholders such as `[ACTIVE PROJECT]`, `[FEATURE NAME]` and `[REQUIREMENTS]`.
4. Submit it as one prompt.

These files are a reference library, not rule files. Using them changes no workspace configuration.

## Modes

- **Autonomous one-pass:** runs analysis, implementation, tests and review without stopping between stages for review.
- **Read-only audit:** writes one report and changes nothing else.
- **Multi-agent delivery:** delegates only when the agent supports it and the subagent actually runs.

One-pass skips review pauses, not gates. A gate in `projects/<id>/.icm/approvals/` that is not `approved` still stops the run, and only the user sets a gate. One-pass still leaves the same record a staged run does: a handoff, reports under `.icm/reviews/`, and the check files from `_tools/`. A project built without that record cannot be resumed, reviewed or released through the workflows.

One-pass does not override tool permissions, missing credentials or higher-priority instructions. No prompt guarantees a production-ready result without validation.

## Index

- [Build a production-ready application](01-build-production-app.md)
- [Redesign an existing UI](02-redesign-ui.md)
- [Add a feature](03-add-feature.md)
- [Investigate and fix a bug](04-debug-fix.md)
- [Refactor a codebase](05-refactor.md)
- [Read-only project audit](06-readonly-audit.md)
- [Optimize performance](07-performance.md)
- [Security hardening](08-security.md)
- [Add automated tests](09-tests.md)
- [Complete an unfinished application](10-finish-project.md)
- [Implement from a specification](11-from-spec.md)
- [Modernize an existing project](12-modernize.md)
- [Multi-agent feature delivery](13-multi-agent.md)
- [Production readiness and remediation](14-production-readiness.md)
- [Reusable one-pass prefix](15-one-pass-prefix.md)
