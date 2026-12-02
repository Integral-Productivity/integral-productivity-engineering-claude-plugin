---
title: The lead runs the full-depth review before any pull request - Plan
type: fix
date: 2026-12-02
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-plan-bootstrap
execution: code
---

# The lead runs the full-depth review before any pull request - Plan

## Goal Capsule

- Objective: no fix ships on a degraded review. Every fix that the fixer/verifier team marks VERIFIED gets a full-depth `ce-code-review` before its pull request, run by the one session that can dispatch reviewer subagents.
- Means: fix-queue's report tells the lead, per push-ready item, to run `ce-code-review mode:agent` on the exact SHA; the verifier profile, the fix-queue guide and ADR 0002 say the same, for both a Workflow lead and a foreground lead.
- Authority: issue #230's acceptance criteria, then this plan's R-IDs, then the KTDs.
- Stop conditions: stop if a test cannot be made to fail first.
- Execution profile: one PR, branch `claude/project-thread-5bc9dg`, test-first.

---

## Product Contract

### Summary

The top-level lead session has the Agent tool; subagents do not. Cloud sessions set `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=1` (probed 2026-12-02), so both Workflow `agent()` agents and Agent-tool subagents run `ce-code-review` without its reviewer personas. The verifier keeps its degraded review and the workflow keeps its adversarial pass. The lead adds a full-depth `ce-code-review mode:agent` run on the VERIFIED SHA before the adversary review and the pull request.

### Problem Frame

ADR 0002 records the shallow review inside fix-queue as an "accepted limit". The 2026-11-23 bug bash showed a degraded review on every item, and the #225 engine will run under a foreground lead whose verifier is also a subagent with the same limit. A fix can therefore reach a pull request having had only a single-agent review and one adversarial pass.

### Requirements

- R1. Every `readyToOpen` item in fix-queue's report, in fix and reverify modes, carries a `leadReview` object: `{ required: true, sha, base, invoke }`, where `invoke` is the exact skill and args for the lead (`compound-engineering:ce-code-review` with `mode:agent base:<base>`), run from a clean checkout at `sha`.
- R2. Each `readyToOpen` item's `next` names the lead's full-depth review first, then the adversary review, then push and PR.
- R3. The report `note` says a VERIFIED from fix-queue is not push-ready until the lead's full-depth review ran on that SHA with no unresolved BLOCKING finding, and what to do with findings.
- R4. `needsReverify` items carry no `leadReview` (their SHA will change); the re-verify run's `readyToOpen` carries it.
- R5. `agents/verifier.md` says: when the verifier has no Agent tool, its `ce-code-review` is degraded, `coverage` must say so, and the lead's full-depth review follows; the verifier's VERIFIED is still required.
- R6. `skills/writing-dispatch-prompts/reference/fix-queue-workflow.md` replaces "accepted limit" with the lead's review step between VERIFIED and the PR, for a Workflow lead and for a foreground lead without the Workflow tool (#225).
- R7. ADR 0002 is amended (dated, citing #230, #237 and ADR 0008): the limit is no longer accepted; the lead closes it.

### Acceptance Examples

- AE1. A clean VERIFIED in fix mode: `readyToOpen[0].leadReview` is `{ required: true, sha: <sha>, base: <base>, invoke: { skill: 'compound-engineering:ce-code-review', args: 'mode:agent base:<base>' } }`, and `next` starts with the lead's review.
- AE2. A re-VERIFIED in reverify mode carries `leadReview` with the rebased SHA and base.
- AE3. A same-file lane's second VERIFIED item lands in `needsReverify` without `leadReview`.

### Scope Boundaries

- Not built: the depth-2 hybrid (`review_depth` field, verifier full depth when it has the Agent tool). Deferred to #237.
- Not built: copying `ce-code-review`'s reviewer personas into `agent()` calls (rejected, ADR 0008).
- Not changed: the workflow's adversarial pass and the verifier's degraded review stay.
- Not built: an automated re-entry path for lead-review findings into fix-queue (see Assumptions).

## Assumptions

- A1. Lead-review BLOCKING findings go to a fixer as a REWORK through the foreground fixer/verifier pair (fixer profile, new commits on the same branch), and the verifier re-verifies the new SHA, then the lead reviews that SHA. fix-queue's `mode: 'reverify'` does not fit: it requires a new base (`base !== previousBase`), which a same-base fix does not have. Reported as a conflict with the brief's "then a fix-queue reverify"; see KTD3.

## Planning Contract

### Key Technical Decisions

- KTD1 (settled, user-directed, Kraig 2026-12-02 on the #230 card): the lead runs `ce-code-review mode:agent` on the VERIFIED SHA before any PR. Rejected: fanning reviewer personas out as `agent()` calls (copies CE internals, ADR 0008); accepting the limit and gating on the adversarial pass (a degraded review alone does not ship).
- KTD2 (settled, user-directed): the depth-2 hybrid is deferred to #237.
- KTD3 (conflict call-out on the brief): findings route through the foreground fixer/verifier pair, not fix-queue reverify, because reverify validates `base !== previousBase`. Workable; the guide states it.
- KTD4: the requirement is a structured `leadReview` object built from validated SHAs in code, not agent text, so a lead or a later caller (#225 engine) can act on it without parsing prose. `invoke` carries the published call point (`mode:agent`, `base:`) per ADR 0008; no new CE call point is introduced.
- KTD5: amend ADR 0002 in place (the repo's amendment pattern, as in its 2026-12-02 #217 amendment) instead of a new ADR, because the change replaces one bullet of 0002's Consequences, not the decision.

## Implementation Units

### U1. Failing tests

Files: `tools/fix-queue.test.mjs`.
Tests: AE1, AE2, AE3; the report `note` names the lead's full-depth review; `next` order. Mutation-check with `FIX_QUEUE_SCRIPT` on a copy that drops `leadReview`.

### U2. fix-queue.js

Files: `workflows/fix-queue.js` (`buildReport`, the review-depth comment).
Build `leadReview` from `r.sha` and `r.base` in `buildReport`; update `next` and `note`.

### U3. Profiles and guide

Files: `agents/verifier.md`, `skills/writing-dispatch-prompts/reference/fix-queue-workflow.md`; `skills/root-cause-gate-guide/SKILL.md` only if it names the PR step (it does not; no change expected).

### U4. ADR

Files: `docs/adr/0002-per-fix-ce-toolchain-and-the-lead-fixer-verifier-agent-team-pattern.md`.

## Verification Contract

- `node --test tools/*.test.mjs` passes, including the new tests, which fail before U2.
- The `leadReview` mutant fails at least one new test.
- `node tools/check-internal-refs.mjs` (or its test) passes.

## Definition of Done

R1-R7 met, tests green, PR open with `Closes #230`, #237 linked.
