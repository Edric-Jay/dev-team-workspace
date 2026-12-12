---
project: [id]
from: team-lead
to: [agent]
stage: [stage]
created: [YYYY-MM-DDTHH:MM:SSZ]
base: [commit the work starts from, or "none"]
status: open
---
# Handoff: [agent] - [one-line task]

Mode: [collaborative | manual | autonomous]. [What this handoff does and does not authorize.]

## Inputs

- Working (this run): `projects/<id>/<path>`
- Reference (every run): `agency/roles/<agent>.md`
- Reference (every run): `projects/<id>/PROJECT.md`

Do NOT load: other projects, other handoffs, other role files, the whole `docs/` folder.

## Write scope

`projects/[id]/[path]/`

## Task

[The one task, named as in `.icm/tasks/plan.md`.]

## Check

[Exactly one: the script, or what the user does.] Before the report, run
`python -I _tools/check_scope.py projects/[id]/.icm/handoffs/[this-file].md --base [base]`.

## Report

- Completed work:
- Files modified:
- Tests executed:
- Issues encountered:
- Next recommended action:
