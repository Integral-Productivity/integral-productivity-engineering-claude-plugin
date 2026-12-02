# 8. Wrap compound-engineering at its published call points, not with one shim per ce-* skill

Date: 2026-12-02

## Status

Accepted (2026-12-02, by the owner). Proposed 2026-12-02.

Provenance: GitHub issue #217. The boundary came from a point-of-view review on
2026-12-01. The owner chose on 2026-12-02 to record it now, with #215, and to
ship the contract check (#216) in the next fix batch, with #102.

## Context

This plugin depends on compound-engineering (CE). It uses CE in five ways:

1. The `fixer` profile calls `ce-work` in `mode:return-to-caller`, and
   `ce-debug` first when the failure is not reproduced (ADR 0002).
2. The `verifier` profile calls `ce-code-review` in `mode:agent` and reads the
   `coverage.depth` field (ADR 0002).
3. The profiles write CE config keys (`work_engine_mode`,
   `cross_model_review_mode`) to keep work and review inside the machine.
4. The `fix-queue` and `root-cause-gate` workflows own the sequence of a fix
   and call the profiles (ADR 0002, ADR 0007).
5. Hooks act on CE by convention: `standing-lfg` routes a code change to
   `compound-engineering:lfg`, and the artifact hooks stage what CE writes
   under `docs/` (ADR 0006).

No record states the rule behind these choices. A contributor could add one
thin wrapper skill for each `ce-*` skill and believe it hides the CE
dependency. Four facts argue against that:

- **CE stays installed.** Its skills stay visible beside any shim, so each job
  gets two similar skills. Two similar descriptions can make skill routing
  worse. (Inference. Not tested whether Claude Code can hide one plugin's
  skills from another.)
- **Each prompt layer can lose CE's structured returns.** In the 2026-11-23 bug
  bash, `ce-work` return-to-caller blocks were lost between rework rounds when
  a prompt hop sat between the fixer and the lead. (From the 2026-12-01
  review; no learning in `docs/solutions/` records it yet.)
- **CE changes often.** CE ships about three releases a week. A shim copies
  CE's argument contract, and the copy drifts with no signal.
- **The org already pins CE in one place.** CE is consumed by commit SHA from a
  pinned marketplace (devops-excellence ADR-097). A pin bump is the one moment
  every CE change passes through.

## Decision

1. **Wrap CE only at its published call points.** A call point is a mode, a
   result field or a config key that CE documents for callers:
   `mode:return-to-caller` and its result block, `mode:agent` and its result
   fields, and config keys such as `work_engine_mode`,
   `cross_model_review_mode` and `docs_root`. This plugin calls CE through
   these and through nothing else.
2. **Own the sequence, not the skill.** Users get a few org-owned entry points
   that own a sequence of CE calls: the `fix-queue` and `root-cause-gate`
   workflows, the `fixer` and `verifier` profiles, and the `standing-lfg`
   routing hook. Do not add a skill or command that wraps exactly one `ce-*`
   skill.
3. **Pin every call point that the plugin reads or writes.** Each call point a
   profile, workflow or hook depends on gets a pin row in
   `tools/check-ce-pins.mjs` and in `reference/ce-config-pins.md` of the
   `writing-dispatch-prompts` skill. A pin is an exact substring of CE's own
   text, so a CE rename fails the check instead of failing open.
4. **Run the pin check where CE changes.** This is the rule that #216
   enforces: the pin check covers every CE result field and mode the agents
   parse, not only config keys, and it runs on each CE pin bump. #102 decides
   the local trigger. Until #216 merges, the pins cover config keys and
   `coverage.depth` only, and a person runs the check after a CE upgrade.

### Options considered

| Option | Verdict | Reason |
|---|---|---|
| One shim skill per `ce-*` skill | Rejected | Duplicates CE's surface beside CE itself, adds a prompt hop that can drop structured returns, and drifts silently. |
| Fork or vendor CE | Rejected | The org consumes CE as a SHA-pinned mirror and cannot edit it locally (ADR 0006); a fork loses three releases a week. |
| Call points plus org-owned entry points, guarded by pins | Chosen | Uses only what CE publishes for callers, keeps one copy of CE's surface, and turns drift into a failing check. |
| Call CE with no pins | Rejected | The egress controls are fail-closed only while CE still reads the keys they write; an unpinned rename makes them fail open (#93). |

## Consequences

- A new CE dependency comes with a pin row and a test, or it does not merge.
  The `tools/key-files.test.mjs` suite checks two parts of this rule
  mechanically: no skill or command takes a `ce-*` name, and every CE config
  key a profile writes is pinned. A reviewer checks the rest (for example a
  skill under another name that wraps exactly one `ce-*` skill).
- Users see CE's own skills for single-step work and this plugin's entry
  points for multi-step work. Nothing hides CE.
- A CE change to a call point breaks the pin check, not a run in production.
  Until #216 ships the check on pin bumps, a person must run
  `node tools/check-ce-pins.mjs` after a CE upgrade.
- Some CE changes are not caught: a change to a skill's behavior that keeps
  its documented text. The verifier's evidence gate (ADR 0002) is the
  backstop.
- **Revisit** when CE adds a way to hide or disable some of its skills, or
  when CE publishes a versioned caller contract that makes the pin rows
  redundant.

Related: ADR 0002 (the profiles and their CE calls), ADR 0006 (the artifact
hooks and `docs_root`), ADR 0007 (root-cause-gate), #102, #143, #216.
