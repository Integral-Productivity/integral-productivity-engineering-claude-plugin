---
title: fix-queue plans arg and blocked-by skip - Plan
type: feat
date: 2026-11-30
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# fix-queue plans arg and blocked-by skip - Plan

## Goal Capsule

- Objective: a lead who ran the root-cause gate hands its plan files to fix-queue, so each fixer implements the gate's plan instead of re-planning from issue text; and fix-queue never claims an issue that another open issue blocks.
- Means: an optional, validated `plans` arg on `workflows/fix-queue.js` that reaches the fixer's dispatch; a blocked-by check in the admission step with a structured blocker list in `skipped`; `root-cause-gate` emits `plans` in its `fixQueueArgs`.
- Authority: issue #209 acceptance criteria, then this plan's R-IDs, then KTDs.
- Stop conditions: stop if a test cannot be made to fail first.
- Execution profile: one PR, branch `claude/project-thread-04v4hl`, test-first.

---

## Product Contract

### Summary

Add `plans: { "<issue>": "<absolute plan path>" }` to fix-queue. A malformed value stops the workflow before any agent runs. A valid entry is named in that issue's fixer dispatch, and the fixer runs `ce-work mode:return-to-caller <path>` on it. Admission skips an issue that an open issue blocks and reports the blocker numbers.

### Problem Frame

The fixer profile runs ce-work on "the plan path when the dispatch supplies one", but fix-queue never supplies one, so a fixer re-plans from the issue even when the root-cause gate (#208) already wrote a plan for the whole defect class. Separately, admission claims an issue that another open issue blocks; a sibling plugin's bug bash skips these by hand on every run.

### Requirements

- R1. `plans` is optional. When present it is an object whose keys are issue numbers, whose values are absolute safe paths under `<scratch>/`, and whose keys are in `issues` when `issues` is given. Anything else throws before any agent runs.
- R2. A valid `plans` entry reaches only that issue's fixer dispatch, outside any untrusted-data fence, with the instruction to run `ce-work mode:return-to-caller <path>` and not write a minimal plan.
- R3. The plan file must exist. The workflow script has no file-system access, so the admission agent checks it before claiming the issue and skips the issue when the file is missing; the fixer returns blocked if the file is missing when it starts.
- R4. Admission skips an issue that is blocked by an open issue, read from GitHub's issue dependencies (`blocked_by`) and from the body convention `blocked by #N` / `depends on #N`. It is skipped before it is claimed.
- R5. A skipped blocked issue is reported under `skipped` with a `blockedBy` list of the open blocker numbers and a reason naming them.
- R6. `mode: 'reverify'` rejects `plans`, as it rejects the other admission args.
- R7. `root-cause-gate`'s `fixQueueArgs` carries `plans` for the issues it passes, so its output can be passed straight through.
- R8. `reference/fix-queue-workflow.md` documents both behaviours and the mutation results; `agents/fixer.md` states the plan-path dispatch.

### Acceptance Examples

- AE1. Covers R1. Given `plans: { "7": "relative.md" }` (or a path outside scratch, a non-number key, a key outside `issues`), when the workflow starts, then it throws and no agent runs.
- AE2. Covers R2. Given `issues: [7]` and `plans: { "7": "/scratch/root-cause-gate/c.md" }`, when #7 is fixed, then fixer #7's prompt names that path with `ce-work mode:return-to-caller`, and no other issue's prompt does.
- AE3. Covers R4, R5. Given admission returns #8 skipped with `blocked_by: [5]`, when the report is built, then `skipped` holds #8 with `blockedBy: [5]` and a reason naming #5.

### Scope Boundaries

- Not built: reading the plan's content in the workflow. Paths are validated; the content is the lead's.
- Not built: a blocked-by check the workflow performs itself. Only agents can call `gh`; the admission output is checked for shape.
- Not changed: the scheduled bug-bash prompt in the sibling plugin (it consumes this after release).

## Assumptions

- The gate's plan file for a class is the plan for each issue it fences; passing one class plan to the class's leader issue is correct.
- GitHub's issue dependencies REST endpoint `repos/{o}/{r}/issues/{n}/dependencies/blocked_by` is available to `gh api`; when it errors, the body convention still applies and the agent says so in its ground truth.

---

## Planning Contract

### Key Technical Decisions

- KTD1. Validate `plans` in the script with the same shape rules as `scopeFence`, plus `SAFE_PATH`, no `..`, and a `${scratch}/` prefix. "Under scratch" makes the plan a lead-owned file, not one an issue author could point at.
- KTD2. Existence is checked by the admission agent (step 1, before the claim) and again by the fixer. The workflow sandbox bans `require`, `process` and `import`, so the script cannot stat a file.
- KTD3. The plan path is not fenced: it is lead-authored and already validated to a safe character set. It is single-quoted where it appears in a command.
- KTD4. Admission returns an optional integer list `blocked_by` per skipped entry. The workflow keeps only positive integers and formats the reason itself, so the blocker list in the report is not agent prose.
- KTD5. `root-cause-gate` emits `plans` only for its leader issues, from the same `planFiles` map it already reports.

---

## Implementation Units

### U1. Failing tests

- Files: `tools/fix-queue.test.mjs`, `tools/root-cause-gate.test.mjs`.
- Scenarios: AE1 (each malformed shape, a path outside scratch, `..`, a key not in `issues`, `plans` with mode reverify); AE2 (path in fixer #n prompt with `ce-work mode:return-to-caller`, not in another fixer's prompt, not inside a DATA fence; a fixer without a plan gets no plan line); admission prompt carries the plan-existence check and the blocked-by check; AE3 (`blockedBy` kept, non-integers dropped, reason names blockers); gate's `fixQueueArgs.plans` maps leaders to plan files.
- Execution note: run them and see them fail before U2.

### U2. fix-queue.js

- Validation block, `planText(item)` in the fixer's common prompt, admission prompt steps, `ADMIT_SCHEMA.skipped.items.blocked_by`, skipped mapping.

### U3. root-cause-gate.js

- `fixQueueArgs` gains `plans`.

### U4. Docs

- `skills/writing-dispatch-prompts/reference/fix-queue-workflow.md`: args list, a `plans` paragraph, a blocked-by paragraph, mutation results. `agents/fixer.md`: one sentence that fix-queue supplies the gate's plan path when the lead passes `plans`. Header comment in `fix-queue.js`.

---

## Verification Contract

- `node --test tools/*.test.mjs` passes.
- `node tools/check-internal-refs.mjs` passes.
- Mutation check: each new guard, removed in a copy run through `FIX_QUEUE_SCRIPT`, fails at least one test on an assertion.

## Definition of Done

- R1–R8 hold; AE1–AE3 are pinned by tests; mutation results recorded in the reference doc.
- PR body says `Closes #209`.
