---
name: root-cause-gate-guide
description: >
  Use before running fix-queue on a bug bash, a batch of bugs, or one bug whose
  fix might be narrower than its defect: when a lead asks to find the root
  cause first, to scope a fix to the whole defect class, to check whether an
  old issue still reproduces, or to produce a scope fence for fix-queue. Also
  use after a fix closed only the sentences an issue named while the same
  defect stayed in other files. Explains when to run the
  integral-productivity-engineering:root-cause-gate workflow, what it costs,
  and how to pass its output to fix-queue.
status: draft
version: 0.1.0
---

# Root-cause gate

The root-cause gate is a saved Workflow,
`integral-productivity-engineering:root-cause-gate`
(`workflows/root-cause-gate.js`). A lead runs it before fix-queue. It never
runs on its own. It edits nothing in the target repo.

It answers one question per issue: what is the whole defect class, and what
test proves it is fixed? fix-queue's admission agent guesses a fix's files from
the issue text. The gate replaces that guess with an inventory (ADR 0007).

## When to run it

- Before fix-queue on a bug bash or a batch of `ready-for-agent` bugs.
- Before fix-queue on one bug whose text names a symptom, not a cause.
- When an issue is old and may no longer reproduce.

Skip it for a typo, a one-line config change, or an issue that already names
its defect class, its sites and its failing test.

## What it does

1. **Reproduce.** One agent per issue reproduces it on current main. An issue
   that no longer reproduces goes to `notReproduced` with re-baselined
   acceptance criteria. It gets no lens reviewers and no scope fence. A test
   that fails only sometimes has its own rule, below.
2. **Review.** Independent lens reviewers name root causes and a defect class
   with file:line evidence. Each reviewer gets only the issue numbers, the repo
   path and its own lens.
3. **Inventory.** One agent merges the reviewers' classes and lists every site
   of each class, every claim that cites the issues, and any matrix the repo
   declares.
4. **Plan.** One agent writes one plan file per defect class under
   `<scratch>/root-cause-gate/`. Each plan names the test tier, the test file
   and the failing test to write first.
5. **Fence.** Code, not an agent, builds each issue's scope fence: every file
   of its class's sites, every doc the inventory names as describing the
   behavior the fix changes (ADRs, guides, references; issue #232), the test
   file and the plan file. A doc entry that is not a plain repo-relative path
   is left out. The fence holds only
   paths and issue numbers, never agent-written prose. Issues in one class
   share one fence and one plan file, and are one fix: fix-queue gets the
   class's first issue, and `coveredBy` maps each other issue to it.

Test tiers and matrices come from the target repo (its `CLAUDE.md`, then
`docs/agents/`), never from this plugin.

## A test that fails only sometimes

One passing run is not proof that the defect is gone. The reproduce agent does
not re-run CI until the test fails. It works in this order:

1. It compares the test with main. Main may have changed the test, or the code
   it covers, since the failing run.
2. It slows the requests, or the step the test waits on, a little until the
   test fails every time. It does this from a copy under `scratch`, and it puts
   the delay in its evidence.
3. It reports the issue as gone only when it can name the change on main that
   removed the cause. When no delay forces the failure, a recorded failing run
   of the same code counts, and the evidence says so.

The plan agent gets that evidence. The failing test it specifies uses the
delay, so the old code fails every time and the fix passes.

## Lens selection rule

- **Seven lenses** when the reproduce agent reports that the issue touches a
  contract, an ADR, a hook, or unattended use: requirements, architecture,
  design, quality, business, engineering and process.
- **Three lenses** otherwise: requirements, design and quality.
- Pass `lenses: 'all'` to force seven for every issue.

## Cost

Subagents per issue: 1 reproduce agent, plus 3 or 7 lens reviewers when the
issue reproduces. That is 1 for an issue that does not reproduce, 4 for a
plain issue, and 8 for an issue that touches a contract, an ADR, a hook or
unattended use.

Subagents per run: 1 inventory agent and 1 plan agent, whatever the number of
issues. A run where no issue reproduces stops after the reproduce agents.

Example: 5 issues, 1 gone, 3 plain, 1 touching a hook: 5 + 3×3 + 7 + 2 = 23
subagents.

## Running it

```js
Workflow({ name: 'integral-productivity-engineering:root-cause-gate', args: {
  repo: 'Owner/name',
  repoPath: '/abs/path/to/main/checkout',
  scratch: '/abs/scratch/dir',
  issues: [123, 124],
  // lenses: 'all',
} })
```

The report holds `reproduced`, `notReproduced`, `unclassified`, `failed`,
`scopeFence`, `planFiles`, `coveredBy` and `fixQueueArgs`. Each `failed` entry
names the stage that failed for it: `reproduce`, `review`, `inventory` or
`plan`. A failed issue gets no fence.

## Passing the result to fix-queue

`fixQueueArgs` holds `repo`, `repoPath`, `scratch`, `issues`, `scopeFence` and `plans`
(each issue fix-queue gets, mapped to its class's plan file). Add any
other fix-queue args and run fix-queue with them. Keep the gate's `scratch`:
fix-queue rejects a plan path outside `scratch`. Its
`scopeFence` wins over the admission agent's guess. When `fixQueueArgs.issues` is
empty, no issue reproduced and was classified: do not run fix-queue, because
it rejects an empty `issues` list. See
[`fix-queue-workflow.md`](../writing-dispatch-prompts/reference/fix-queue-workflow.md).

fix-queue passes each `plans` entry to that issue's fixer, which runs ce-work
on it instead of writing its own plan. Keep `scratch` the same in both runs:
fix-queue accepts only plan files under its `scratch`, and the gate writes
them under `<scratch>/root-cause-gate/`.

Before running fix-queue, act on the rest of the report:

- `notReproduced`: update or close each issue with its re-baselined criteria.
- `unclassified` and `failed`: rerun the gate for them, or triage by hand.
- `coveredBy`: when the class's fix merges, close each covered issue with a
  link to it.

## Residuals

Gaps the gate, the fixer and the verifier find outside the defect class are
sorted by
[`residual-rule.md`](../writing-dispatch-prompts/reference/residual-rule.md):
fix now, ask the maintainer, or file an issue.
