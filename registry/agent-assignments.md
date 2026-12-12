# Agent assignments - the shared team

Personas in `.cursor/agents/` are verbatim copies from <https://github.com/msitarzewski/agency-agents>. Every project uses this team; no project keeps a private copy. The contract in `agency/roles/` is what a step loads.

| Role | Persona | Contract | Writes |
|------|---------|----------|--------|
| Coordination | `.cursor/agents/team-lead.md` (original) | the persona itself | Handoffs, state, task rows |
| Product | `.cursor/agents/product-manager.md` | `agency/roles/product-manager.md` | Requirements |
| Architecture | `.cursor/agents/software-architect.md` | `agency/roles/software-architect.md` | Architecture, decisions |
| Threat model | `.cursor/agents/security-architect.md` | `agency/roles/security-architect.md` | Threat-model section |
| Planning | `.cursor/agents/sprint-prioritizer.md` | `agency/roles/sprint-prioritizer.md` | `.icm/tasks/plan.md` |
| Frontend | `.cursor/agents/frontend-developer.md` | `agency/roles/frontend-developer.md` | `src/frontend/` |
| Backend | `.cursor/agents/backend-architect.md` | `agency/roles/backend-architect.md` | `src/backend/` |
| Database | `.cursor/agents/database-optimizer.md` | `agency/roles/database-optimizer.md` | `src/db/` |
| Test automation | `.cursor/agents/test-automation-engineer.md` | `agency/roles/test-automation-engineer.md` | `tests/` |
| QA evidence | `.cursor/agents/evidence-collector.md` | `agency/roles/evidence-collector.md` | `.icm/checks/`, test report |
| Security review | `.cursor/agents/application-security-engineer.md` | `agency/roles/application-security-engineer.md` | Security report |
| Code review | `.cursor/agents/code-reviewer.md` | `agency/roles/code-reviewer.md` | Code review |
| Documentation | `.cursor/agents/technical-writer.md` | `agency/roles/technical-writer.md` | `docs/`, README |
| Release | `.cursor/agents/devops-automator.md` | `agency/roles/devops-automator.md` | `deploy/`, CI |

To add a specialist: copy its persona from upstream without editing it, write its contract in `agency/roles/`, and add a row.
