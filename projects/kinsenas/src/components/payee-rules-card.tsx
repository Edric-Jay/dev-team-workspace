"use client";

import { Pencil, Plus, Trash2, Wand2 } from "lucide-react";
import { useId, useState } from "react";
import { Badge, Button, Card, Field, Input, SectionTitle, Select, usePending } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { PAYEE_RULES_UNAVAILABLE, RULE_PATTERN_MAX } from "@/lib/domain/payee-rules";
import type { CategoryKind, PayeeRule, WorkspaceData } from "@/lib/domain/types";

type Draft = { id?: string; pattern: string; kind: CategoryKind; categoryId: string; bucketId: string };

const EMPTY: Draft = { pattern: "", kind: "expense", categoryId: "", bucketId: "" };

/** Settings card: payee rules fill the category and bucket for new expenses, imports and scanned receipts. */
export function PayeeRulesCard({ data }: { data: WorkspaceData }) {
  const workspace = useWorkspace();
  const formId = useId();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [message, setMessage] = useState<string | null>(null);
  const rules = data.payeeRules ?? [];
  const nameOf = (list: { id: string; name: string }[], id: string | null) => list.find((item) => item.id === id)?.name ?? null;
  const categories = data.categories.filter((category) => category.kind === draft.kind && (!category.archived || category.id === draft.categoryId));
  const buckets = data.buckets.filter((bucket) => !bucket.archived || bucket.id === draft.bucketId);

  const [saving, runSave] = usePending();
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = await workspace.savePayeeRule({
      id: draft.id,
      pattern: draft.pattern,
      kind: draft.kind,
      categoryId: draft.categoryId || null,
      bucketId: draft.kind === "expense" ? draft.bucketId || null : null,
    });
    if (result.ok) {
      setDraft(EMPTY);
      setMessage(null);
    } else setMessage(result.error);
  }

  function edit(rule: PayeeRule) {
    setDraft({ id: rule.id, pattern: rule.pattern, kind: rule.kind, categoryId: rule.categoryId ?? "", bucketId: rule.bucketId ?? "" });
    setMessage(null);
  }

  const describe = (rule: PayeeRule) =>
    [nameOf(data.categories, rule.categoryId), rule.kind === "expense" ? nameOf(data.buckets, rule.bucketId) : null].filter(Boolean).join(" · ") ||
    "Nothing to fill (its category or bucket was removed)";

  return (
    <Card aria-labelledby={`${formId}-title`}>
      <SectionTitle id={`${formId}-title`}>Payee rules</SectionTitle>
      <p className="mt-0.5 text-xs text-muted-foreground">
        When a payee contains this text, the category and bucket are filled in for you: in the Add form, scanned receipts and imports. A choice you make on a row always wins.
      </p>
      {data.payeeRulesUnavailable ? (
        <p role="status" className="mt-3 rounded-xl bg-warning-soft px-3 py-2 text-sm text-warning">{PAYEE_RULES_UNAVAILABLE}</p>
      ) : (
        <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={(event) => { event.preventDefault(); void runSave(() => submit(event)); }}>
          <Field label="Type" htmlFor={`${formId}-kind`}>
            <Select
              id={`${formId}-kind`}
              value={draft.kind}
              onChange={(event) => setDraft({ ...draft, kind: event.target.value as CategoryKind, categoryId: "", bucketId: "" })}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </Select>
          </Field>
          <Field label="Payee contains" htmlFor={`${formId}-pattern`}>
            <Input
              id={`${formId}-pattern`}
              value={draft.pattern}
              maxLength={RULE_PATTERN_MAX}
              placeholder={draft.kind === "expense" ? "e.g. Grab" : "e.g. Employer"}
              autoComplete="off"
              onChange={(event) => setDraft({ ...draft, pattern: event.target.value })}
            />
          </Field>
          <Field label={draft.kind === "income" ? "Income category" : "Expense category"} htmlFor={`${formId}-category`}>
            <Select id={`${formId}-category`} value={draft.categoryId} onChange={(event) => setDraft({ ...draft, categoryId: event.target.value })}>
              <option value="">{draft.kind === "expense" ? "Leave as usual" : "Choose a category"}</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
          </Field>
          {draft.kind === "expense" ? (
            <Field label="Budget bucket" htmlFor={`${formId}-bucket`}>
              <Select id={`${formId}-bucket`} value={draft.bucketId} onChange={(event) => setDraft({ ...draft, bucketId: event.target.value })}>
                <option value="">Leave as usual</option>
                {buckets.map((bucket) => <option key={bucket.id} value={bucket.id}>{bucket.name}</option>)}
              </Select>
            </Field>
          ) : null}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button type="submit" pending={saving}>{draft.id ? <><Pencil aria-hidden="true" /> Save rule</> : <><Plus aria-hidden="true" /> Add rule</>}</Button>
            {draft.id ? <Button type="button" variant="ghost" onClick={() => { setDraft(EMPTY); setMessage(null); }}>Cancel</Button> : null}
          </div>
        </form>
      )}
      {message ? <p role="alert" className="mt-2 text-sm text-negative">{message}</p> : null}
      {rules.length === 0 ? (
        data.payeeRulesUnavailable ? null : <p className="mt-3 text-sm text-muted-foreground">No rules yet.</p>
      ) : (
        <ul className="mt-3" aria-label="Payee rules">
          {rules.map((rule) => (
            <li key={rule.id} className="flex min-h-14 items-center gap-3 border-b border-border last:border-b-0">
              <Wand2 aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
              <div className="grid min-w-0 flex-1 gap-0.5">
                <p className="truncate text-sm font-medium">
                  Payee contains “{rule.pattern}” <Badge className="ml-1 align-middle">{rule.kind === "income" ? "Income" : "Expense"}</Badge>
                </p>
                <p className="truncate text-xs text-muted-foreground">{describe(rule)}</p>
              </div>
              <Button type="button" variant="ghost" size="icon" className="text-muted-foreground" aria-label={`Edit rule ${rule.pattern}`} title="Edit" onClick={() => edit(rule)}>
                <Pencil aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="text-muted-foreground"
                aria-label={`Delete rule ${rule.pattern}`}
                title="Delete"
                onClick={() => workspace.deletePayeeRule(rule.id).then((result) => {
                  setMessage(result.ok ? null : result.error);
                  if (result.ok && draft.id === rule.id) setDraft(EMPTY);
                })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
