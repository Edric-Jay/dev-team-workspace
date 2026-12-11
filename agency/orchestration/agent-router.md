# Agent router

Last updated: 2026-12-08

1. Read the active project from `workflow-state.md`.
2. If the id is empty or could match more than one registry row, ask the user to select a project.
3. Match the request to one workflow.
4. The Team Lead writes the execution plan and the next handoff.
5. The user, or a same-chat delegation, runs the named specialist.
6. The specialist writes the output and the five-line report.
7. The Team Lead updates `.icm/workflow-state.md`.

| Request | Workflow | Next agent |
|---------|----------|------------|
| New product | `../workflows/new-project.md` | `product-manager`, then `software-architect` after requirements are accepted |
| Sequence approved architecture | `../workflows/new-project.md` | `sprint-prioritizer` |
| Feature | `../workflows/new-feature.md` | Lane owner: `frontend-developer`, `backend-architect`, or `database-optimizer` |
| Bug | `../workflows/bug-fix.md` | Lane owner for the failing layer |
| Refactor | `../workflows/refactoring.md` | Lane owner |
| Tests | `../skills` testing skill | `test-automation-engineer`, then `evidence-collector` |
| Security review | `../standards/security.md` | `application-security-engineer` |
| Threat model during architecture | `../workflows/new-project.md` | `security-architect` |
| Code review | code-review skill | `code-reviewer` |
| Docs | maintenance inside deployment or feature closeout | `technical-writer` |
| Release | `../workflows/deployment.md` | `devops-automator` |

Role files are listed in `../../registry/agent-assignments.md`.
