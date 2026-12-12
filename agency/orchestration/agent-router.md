# Agent router - which specialist does which request

The Team Lead uses this table to name the next agent. Each agent's contract is `agency/roles/<agent>.md`; the list of agents is `registry/agent-assignments.md`.

| Request | Workflow | Next agent |
|---------|----------|------------|
| New product | [new-project](../workflows/new-project.md) | `product-manager`; `software-architect` after the requirements gate |
| Threat model during architecture | [new-project](../workflows/new-project.md) | `security-architect` |
| Sequence approved architecture | [new-project](../workflows/new-project.md) | `sprint-prioritizer` |
| Feature | [new-feature](../workflows/new-feature.md) | Lane owner: `frontend-developer`, `backend-architect` or `database-optimizer` |
| Bug | [bug-fix](../workflows/bug-fix.md) | Lane owner for the failing layer |
| Refactor | [refactoring](../workflows/refactoring.md) | Lane owner |
| Tests | [testing standard](../standards/testing.md) | `test-automation-engineer`, then `evidence-collector` |
| Security review | [security standard](../standards/security.md) | `application-security-engineer` |
| Code review | [new-feature](../workflows/new-feature.md), step 7 | `code-reviewer` |
| Docs | closeout of a feature or release | `technical-writer` |
| Release | [deployment](../workflows/deployment.md) | `devops-automator` |

If the active project is empty, or a request could match more than one project, ask the user before routing.
