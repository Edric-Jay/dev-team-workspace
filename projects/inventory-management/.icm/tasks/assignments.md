# Agency Agent assignments

Last updated: 2026-12-08

Mode: collaborative.

These are the shared agents named in `registry/agent-assignments.md`. This project does not keep a private copy of any persona.

| Stage | Agent | Write scope | Status | Why this agent |
|-------|-------|-------------|--------|----------------|
| Requirements | product-manager | docs/requirements/ | drafted | This stage |
| Architecture | software-architect | docs/architecture/ | drafted | After the user accepts requirements |
| Threat model | security-architect | docs/architecture/ | drafted | With architecture, before planning |
| Planning | sprint-prioritizer | .icm/tasks/plan.md | drafted | Architecture gate is approved; the sequenced board is drafted |
| Development | frontend-developer | src/frontend/ | in-progress | Next.js UI, shadcn, Framer Motion, local storage |
| Testing | test-automation-engineer | tests/ | done | Automated tests |
| Evidence | evidence-collector | .icm/reviews/ | drafted | QA evidence |
| Security review | application-security-engineer | .icm/reviews/security-report.md, .icm/approvals/security.md | drafted | After the test report, before code review |
| Code review | code-reviewer | .icm/reviews/ | pending | After security approval |
| Documentation | technical-writer | docs/ | pending | Docs |
| Release | devops-automator | deploy/ | pending | Deployment files only, no production release |

`backend-architect` and `database-optimizer` are not assigned for this version because there is no API and no database. Local storage is a frontend concern.

The architecture gate is approved. Scaffold, inventory-module, inventory-screen, and inventory-tests are done. The security review is drafted and the security gate is pending. Code review has not started.
