# Quality

The quality attributes this plugin must keep, ranked by importance, and the
fitness function that checks each one. Rank 1 wins a trade-off against rank 2,
and so on. `tools/key-files.test.mjs` checks that every row names a check file
that exists.

## Quality attributes

| Rank | Attribute | What it means here | Fitness function |
|---|---|---|---|
| 1 | Safety of unattended runs | An agent that follows this plugin with nobody watching never merges by hand, never sends private code to an external engine, and never loses a fix's evidence. Guard code only gets stricter. | `tools/check-ce-pins.test.mjs`, `tools/fix-queue.test.mjs`, `hooks/babysit-pr.test.mjs` |
| 2 | Publishability | The repository is public. No tracked file names an internal repository. | `tools/check-internal-refs.test.mjs`, `.github/workflows/ci.yml` (job `internal-refs`) |
| 3 | Contract integrity with compound-engineering | The plugin calls CE only at published call points, and each call point it depends on is pinned (ADR 0008). | `tools/check-ce-pins.test.mjs`, `tools/key-files.test.mjs` |
| 4 | Traceable fixes | Every fix scope comes from a defect class, and every leftover gap is sorted by one residual rule (ADR 0007). | `tools/root-cause-gate.test.mjs`, `tools/residual-rule.test.mjs` |
| 5 | Portability of hooks | Bash hooks run under macOS `/bin/bash` 3.2 and bash 5. | `hooks/standing-lfg.test.sh`, `hooks/stage-ce-artifact.test.sh`, `hooks/warn-untracked-ce-artifacts.test.sh`, `hooks/skill-call-log.test.sh` |
| 6 | Onboarding clarity | A new person or agent can learn scope, structure and quality from `STRATEGY.md`, `ARCHITECTURE.md` and this file, and those files match the tree. | `tools/key-files.test.mjs` |

Not ranked, on purpose: performance (the plugin runs short scripts and
prompts) and backward compatibility of skill text (skills change with the
practice; the `description` field is the only activation contract, per
`CLAUDE.md`).

## How to change this file

1. A change to a rank or an attribute is a trade-off decision. Record it in an
   ADR in `docs/adr/` when it changes how a component is built.
2. Each row names at least one fitness function that exists. A new attribute
   comes with its check in the same pull request.
3. A pull request that edits `STRATEGY.md`, `ARCHITECTURE.md` or this file
   updates `tools/key-files.test.mjs` when a checked claim changes.
