# Strategy

A snapshot of what this plugin is for and what it is not for. Read it before
you add a skill, agent, workflow or hook. `tools/key-files.test.mjs` checks
that this file keeps its sections.

## Purpose

Help agents and people follow Integral Productivity's engineering practice
across the life of a repository and the life of a unit of work. The standard
(CI tiers, reusable workflows, rulesets) lives in
[`devops-excellence`](https://github.com/Integral-Productivity/devops-excellence).
This plugin is the agent-side companion: it makes agents reach for that
standard, and it owns the sequences that turn a tracked issue into a checked
fix.

## Goals

1. **Start new repositories on the standard.** The cold-start router and the
   `bootstrap-*` skills route a new repository to the right template and check
   that it classifies under the standard.
2. **Make every agent fix traceable and independently checked.** A fix goes
   through the lead, fixer and verifier pattern with compound-engineering's
   toolchain (ADR 0002), and through `fix-queue` and `root-cause-gate` when a
   batch is run (ADR 0007).
3. **Keep the dependency on compound-engineering thin and checked.** Call it
   only at its published call points and pin each one (ADR 0008).
4. **Hand work between agent sessions with a clear contract.**
   `writing-dispatch-prompts` defines what a dispatch must carry.
5. **Stay safe to publish.** This repository is public. It names no internal
   repository (`tools/check-internal-refs.mjs`).

## In scope

- Skills, agents, workflows, commands and hooks that act during a Claude Code
  session on engineering work: repository start, issue triage, fixing,
  reviewing, pull request follow-up.
- Tests and checks for those parts, in `tools/` and `hooks/`.
- ADRs for decisions about this plugin's own structure and contracts, in
  `docs/adr/`.

## Out of scope

- **The DevOps standard itself.** CI tiers, rulesets, reusable workflows and
  their ADRs belong in devops-excellence.
- **Org-wide software architecture decisions and the technology radar.** They
  belong in software-architecture-excellence.
- **A copy of compound-engineering's surface.** No shim skill per `ce-*` skill
  (ADR 0008).
- **Product-specific engineering rules.** Test tiers and matrices come from the
  target repository's `CLAUDE.md` or `docs/agents/` (ADR 0007).
- **Operations work.** Agent operations move to a separate plugin under
  ADR 0005; domain plugins split out under ADR 0003.

## Related

- [ARCHITECTURE.md](ARCHITECTURE.md): the structure that serves these goals.
- [QUALITY.md](QUALITY.md): the quality attributes, ranked, with their checks.
- [docs/strategy/compounding-automation.md](docs/strategy/compounding-automation.md):
  strategy brief for automating the compounding loop.
