# Handoff

| Field | Value |
|-------|-------|
| Project | inventory-management |
| From | team-lead |
| To | software-architect |
| Stage | architecture |
| Timestamp | 2026-12-08T05:59:00Z |

Mode: collaborative. This handoff is the architecture stage only. Write the architecture document and the decision records. Stop there.

The user accepted `docs/requirements/requirements.md` as it stands. That acceptance does not answer the open questions. Leave those questions unresolved.

## Read

- `projects/inventory-management/docs/requirements/requirements.md`
- `projects/inventory-management/PROJECT.md`
- `projects/inventory-management/CONTEXT.md`
- `agency/templates/architecture-template.md`

## Write scope

- `projects/inventory-management/docs/architecture/architecture.md`
- `projects/inventory-management/.icm/decisions/` (one markdown decision record per decision)

Do not write `plan.md`. Do not write an approval file. Do not write feature source code. Do not fill in the threat model. The threat-model handoff and the pending architecture gate come after this handoff, from the team lead.

## Task

Write `docs/architecture/architecture.md` from `agency/templates/architecture-template.md`. Design only the accepted in-scope behavior.

In scope:

- Record an item name and a quantity.
- Show the list of items and on-hand quantities.
- Update a quantity.
- Persist those values in that browser's Local Storage so the same browser shows them again after a reload.
- Next.js, TypeScript, Tailwind CSS, shadcn/ui, and Framer Motion.

Out of scope:

- A server, an API, or a database.
- Accounts, sign-in, and more than one person sharing data.
- Sync across browsers or devices.
- Purchasing, suppliers, and sales orders.

Do not add the open-question features. Do not decide these questions:

- Whether an item has fields besides a name and a quantity, such as SKU, category, location, unit, notes, or a reorder point.
- Whether this version shows low-stock warnings.
- Whether quantity changes keep an adjustment history.
- Whether an item can be deleted or archived.
- Whether the list can be searched, filtered, or sorted.
- Whether stock is kept in more than one location.
- Whether more than one person, accounts, or roles are part of the product.
- Whether import, export, barcode, purchasing, suppliers, or sales are part of the product.

Record one decision that v1 stores only a name and a quantity, and that the other open questions remain product questions. Put that record in `.icm/decisions/` as its own markdown file, and link it from the Decisions section. Any other architectural decision you make also gets its own record at `.icm/decisions/YYYY-MM-DD-title.md`.

Boundaries:

- No backend module and no database module.
- The frontend owns the UI and Local Storage.
- Lanes `backend` and `database` stay idle.

Interfaces are in-browser module operations, not HTTP routes. Describe the module, the operation, the inputs, the outputs, and the errors. Do not specify paths such as `/api`.

Stack responsibilities must match `PROJECT.md`: Next.js, TypeScript, Tailwind CSS, browser Local Storage, Framer Motion, and shadcn/ui. Name what each piece is responsible for. Do not add a server, an API, or a database to the stack.

Threat model: keep the template headings in `architecture.md` and do not write section content under them. Leave this section exactly as follows. The security-architect fills it in a later handoff.

```markdown
## Threat model

- Trust boundaries:
- Assets:
- Abuse cases:
- Mitigations:

Pending security-architect.
```

Name the trade-offs in the Trade-offs section. The shape gives up a server, shared data, and every open-question feature.

## Acceptance

- [x] The design matches the accepted requirements and does not add the open-question features
- [x] Trade-offs are named
- [x] Each decision has a record under .icm/decisions/
- [x] Threat model section is present and left for security-architect
- [x] No feature source code
- [x] No plan.md and no approval file in this handoff

## Report

- Completed work: Architecture document and four decision records for the accepted in-scope inventory behavior.
- Files modified: `docs/architecture/architecture.md` and the four 2026-12-08 decision files `.icm/decisions/2026-12-08-v1-item-shape.md`, `.icm/decisions/2026-12-08-client-only-nextjs.md`, `.icm/decisions/2026-12-08-single-local-storage-key.md`, and `.icm/decisions/2026-12-08-in-browser-module-operations.md`.
- Tests executed: None. This handoff is documentation only.
- Issues encountered: None.
- Next recommended action: security-architect fills the threat model.
