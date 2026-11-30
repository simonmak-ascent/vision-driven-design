---
name: vdd-tactics
description: Turn a validated strategy into tactics.md — first a codebase audit in which every claim carries a locator, and its gap analysis, then action items that each serve one strategic pillar, with one dedicated action per pillar. Use for VDD phase 3, after the strategy passes vdd_check.
---

# VDD: Tactics (phase 3)

Discovery precedes analysis. An action written before the codebase has been read is a guess, and the
failure it usually produces is the one `references/anti-patterns.md:31-39` records: "build user
authentication" over a working auth module, "add a dashboard" over a pipeline that no action item
mentions. The audit is the part of this phase that decides which actions are real.

## Step 0 — Deep discovery, before any analysis

Read `priorArtifacts.strategy` once, only to learn which pillars the audit has to cover. That reading is
scope, not analysis — what you conclude about the situation is written after the audit exists.

The template fixes the shape the audit takes: `references/artifact-templates.md:299-327` carries
**Codebase Audit** (*What Exists*, *Technical Debt Assessment*, *Reusable Assets*) and **Gap Analysis**.
Fill those tables from the repository. The strategy supplies the question, never the answer.

- **One line of evidence per claim, with a locator** — `src/auth/session.ts:41`, a command and its
  output, a query and its row count. Not acceptable: "reviewed", "looks consistent", "nothing similar
  exists". A tool call is not evidence; the conclusion you record from it is.
- **Run the dimensions the pillars actually touch**, cheapest first: `dependencies` (what imports or
  calls the module, across every package) · `code` (prior art, searched by the capability's own noun and
  not your feature's name — a module that already does it is a reusable asset, not a gap) · `schema` and
  `data` (the tables the pillar reads or writes, with real row counts and null density) · `env` (which
  keys the settings module reads, or the key names in a committed env template — never a file that
  carries values, never a secret) · `docs` (the library's current API from its own documentation or a
  code search, never from memory) · `blast`
  (the node, cron or deploy step that runs the path, and how the change is undone) · `standards` (the
  repository's `AGENTS.md` and any `deploy/check-*.sh`, which name gates the change will hit).
- **`unknown` is a finding.** Record it in that row's text with what would settle it; never fill a gap
  with a plausible row. An invented asset is worse than a recorded hole.
- **A pillar the codebase contradicts is recorded, not written around.** The Gap Analysis row says what
  is missing; the action list does not assume it holds.

## Step 1 — Declare counts

List every `S-###` in `priorArtifacts.strategy`. Set `declaredCounts.actions` to the number of action
items you will write, and `declaredCounts.pillars` to the number of pillars you read.

## Step 2 — Generate one action per pillar, in ascending order

1. Open the item with its id on its own line: `- A-001 **name**` or a table row beginning `| A-001 |`.
2. Give it exactly one parent: `serves_pillar: S-001`.
3. Give it a priority (`MUST` / `SHOULD` / `COULD`). The specs phase binds to MUST actions only, so the
   priority has to be in a form the engine parses: the line `priority: MUST`, a whole `| MUST |` cell on
   the row that opens the item, or `[MUST]` on that row. `**Priority:** MUST` parses as none of them —
   the item is then not a MUST parent; a spec serving it is reported as
   `SP-### serves no known parent`, and an action left without a spec is not reported at all.
4. The **first** action written for a pillar must serve only that pillar.
5. Every action answers a row of the audit — the asset it reuses, the gap it closes, or the debt item it
   clears. Name it inside the Action Item cell, never in a new column: `Implement SSO login for staff
   to achieve faster sign-in (asset: src/auth/session.ts:41)`, `Export orders to CSV for analysts to
   reconcile revenue (gap: "no analytics pipeline")`, `Reject malformed payloads for API clients to
   avoid silent data loss (debt: "no input validation")`. An action with no row behind it is a guess:
   delete it rather than write it.
6. Write it in the form Anti-Pattern 6 fixes (`references/anti-patterns.md:66-73`):
   `<verb> <object> for <audience> to achieve <outcome>` — "Implement responsive checkout flow for
   mobile users to reduce cart abandonment", not "Improve UX". The specs phase reads this cell with
   nothing else in hand, so an item naming no audience and no outcome is the one Anti-Pattern 20
   (`:263-276`) records the AI inventing a spec around.

## Step 3 — Self-verify before submitting

Rows are `S-###`, columns are `A-###`.

- No pillar without an action (A).
- No action whose `serves_pillar` names a pillar the strategy does not declare (B).
- Every pillar has an action that serves only it (C).
- Actions ≥ pillars, and the declared count matches the items you wrote.

`vdd_check` does not validate the audit, so check it yourself:

- Every *What Exists* and *Technical Debt Assessment* row fills its **Location** cell; a *Reusable
  Assets* row carries its location in the **Asset** cell, because that table has no Location column.
  Every `unknown` names what would settle it.
- Every action names its audit row in the **Action Item** cell, not in a new column. A gap no action
  closes is stated under **Warnings** in *S&T Assumptions (Tactics → Specs)* — that is what the line is
  for.
- Every Action Item cell is `<verb> <object> for <audience> to achieve <outcome>`, with the audit row
  appended.

## Step 4 — Submit

Call `vdd_check` once. It is the only tool this phase needs:

```json
{"phase": "tactics", "content": "<tactics.md>", "declaredCounts": { "actions": 4, "pillars": 3 }, "priorArtifacts": { "strategy": "<strategy.md>" }}
```

## Step 5 — Handle the result

- `status: "PASS"` — the artifact satisfies A, B and C, and the tool says nothing about the audit or
  about whether an action item is concrete enough to spec from. Move on to `vdd-specs`.
- `status: "FAIL"` — read `coverage.matrix`. An empty row is a parent with no child; a child missing
  from every row is an orphan; `reasons` names each one in the order to fix them. Regenerate and
  resubmit, at most three times. After the third failure, show `reasons` to the human and stop.

## Gate criteria

- **A** every `S-###` has at least one `A-###`.
- **B** every `A-###`'s `serves_pillar` names a pillar the strategy declares.
- **C** every `S-###` has an action no other pillar shares.
- Actions ≥ pillars; the tool reports `action_count=<n> < pillar_count=<m>` when they are not.
- The audit, its locators and the gaps no action closes are read by whoever accepts the artifact.
  `vdd_check` certifies A, B, C and the counts — not the audit.
