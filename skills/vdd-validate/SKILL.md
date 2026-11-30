---
name: vdd-validate
description: Validate a finished chain — every vision goal has a dedicated descendant path down to a task, every task traces back to a goal, and a written impact report compares the measured result against the vision's metrics and instrumentation. Use at the end of a VDD cycle, over all six artifacts at once.
---

# VDD: Validate (phase 8)

## Step 0 — Collect every artifact

You need the vision, strategy, tactics, specs, plan and tasks text. `vdd_chain_validate` takes them
together; a single-artifact judgement is `vdd_check` and answers a different question.

## Step 1 — Submit the whole chain

```json
{"artifacts": {"vision": "<vision.md>", "strategy": "<strategy.md>", "tactics": "<tactics.md>", "specs": "<spec.md>", "plan": "<plan.md>", "tasks": "<tasks.md>"}, "declaredCounts": {"goals": 2, "pillars": 3, "actions": 4, "specs": 1, "components": 2, "tasks": 5}}
```

`vdd_chain_validate` runs the phase checks in order and adds the cross-phase check: every `V-###` must
reach a `TK-###` through the serves links the artifacts declare.

`declaredCounts` is optional, and omitting it disables every declared-count comparison — the
invariants still run, and so does the tactics `action_count < pillar_count` diagnostic, which is
derived from the text. What stops is the check that a phase's artifact has the number of children the
caller intended. Send it.

## Step 2 — Read the per-phase breakdown

Every failure names its phase. Fix the earliest one first: a broken junction invalidates everything
below it, so repairing a later artifact is wasted work until the earlier one holds.

## Step 3 — Verify impact against the vision's model

Anti-Pattern 11 (`references/anti-patterns.md:127-134`) is the failure a green chain hides: every
acceptance criterion has a test, every contract matches, and nothing checked whether the product moves
the metric the vision was approved for.

Write the report the template fixes (`references/artifact-templates.md:782-867`) and fill its
`## Impact Metrics vs Targets` table (`:838-843`) with one row per `OBJ-###` in the vision's §3 — the
framework declares one objective per metric (`docs/vision-framework-v18.md:69`) — naming the objective,
its metric, its target as `baseline → target`, its instrument, the actual value where one has been
measured, and `ON TRACK` / `AT RISK` / `BELOW` / `PENDING`. The table has four columns: `OBJ-###` and
the metric in **Metric**, `baseline → target` in **Target**, the measured value in **Actual**, the state
in **Status** — the instrument beside the metric, because one `instrument` per objective is required
and leading indicators stay optional and are not a token (`docs/vision-framework-v18.md:116`; `:74`
defines the field). Where the vision labels a metric a **leading indicator**, the row names the
instrumentation the `instrument` field deploys; where it labels one a **lagging indicator**, the row
names its measurement plan and the first date a value can exist. A row with no value yet says `PENDING`
and why; an empty cell reads as on track.

**This is procedure, not a tool check.** `vdd_check` with `phase: "validate"` fails closed by design:
2.0.0 takes no commit input, so the phase has nothing to compare
(`packages/vdd-engine/src/coverage.ts:82-90`, the reason at `:89`), and `vdd_chain_validate` answers a
structural question only. A chain PASS certifies the six phase checks it runs — vision through
tasks — and that every goal reaches a task: each of those phases kept its invariants and every
declared count it consumes matched. It says nothing about impact: the report, its rows and
the instrumentation named in them are read by whoever accepts the cycle.

## Gate criteria

- Every phase present passes its own invariants (A, B, C) and its count rule.
- Every `V-###` has a dedicated descendant path to a task, and every task traces back to a goal.
- `status: "PASS"` over the whole chain — not per artifact.
- The **Impact Verification Report** exists and its `## Impact Metrics vs Targets` table has one row per
  `OBJ-###` the vision's §3 declares, each naming its metric, its `baseline → target`, its instrument,
  and a measured value or `PENDING` with its reason.

Hand the result to the human. No later phase follows this one.
