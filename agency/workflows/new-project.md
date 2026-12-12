# new-project - create a project and carry it to an approved architecture

Responsible: `team-lead`. Specialists: `product-manager`, then `software-architect` and `security-architect`.

## Inputs

- Working (this run): the user's name, id, stack, project type and job to be done. Ask for any that is missing before creating folders.
- Reference (every run): `agency/templates/project-template/`
- Reference (every run): `agency/templates/requirements.md`
- Reference (every run): `agency/templates/architecture.md`

Do NOT load: other projects, `.cursor/agents/` personas (use `agency/roles/`).

## Process

1. Slug the id: lowercase letters, numbers, hyphens. Stop if `projects/<id>/` exists.
2. Copy `agency/templates/project-template/` to `projects/<id>/`. Fill `PROJECT.md` frontmatter and `CONTEXT.md`.
3. Set `active_project:` in `agency/orchestration/workflow-state.md`. Run `python -I _tools/status.py`.
4. Hand off requirements to `product-manager`. It writes `docs/requirements/requirements.md` and a pending `.icm/approvals/requirements.md`.
5. Stop. **Gate: requirements.** The user edits the requirements and sets the gate.
6. After `requirements` is `approved`, hand off architecture to `software-architect`, then the threat model to `security-architect`.
7. Stop. **Gate: architecture.** No planning or source code before it is `approved`.

## Outputs

- `projects/<id>/` from the template, with `PROJECT.md` and `CONTEXT.md` filled
- `docs/requirements/requirements.md` and `.icm/approvals/requirements.md`
- `docs/architecture/architecture.md`, `.icm/decisions/`, and `.icm/approvals/architecture.md`

## Check

`python -I _tools/status.py` exits 0 and lists the new project; then the user sets each gate.
