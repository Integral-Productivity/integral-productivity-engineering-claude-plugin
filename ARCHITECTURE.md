# Architecture

The expected structure of this plugin and the decisions that govern it.
`tools/key-files.test.mjs` checks that this file names every component and
every ADR in the tree, and that each named component exists.

## Components

The plugin is a Claude Code plugin. Claude Code discovers each kind of
component by its directory (see the layout in `CLAUDE.md`).

### Skills (`skills/<name>/SKILL.md`)

| Skill | Role |
|---|---|
| `devops-excellence-cold-start` | Router for a new repository. Delegates the scaffold to a `bootstrap-*` sibling. |
| `bootstrap-mcp-server` | Scaffold for an MCP server. |
| `bootstrap-private-sdk` | Scaffold for a private TypeScript SDK. |
| `bootstrap-sync-connector` | Design and scaffold for a sync service. |
| `bootstrap-shared-drive` | Agent context for a shared drive. |
| `bootstrap-live-artifact` | Order of operations for a live-data artifact page. |
| `issue-triage` | State, category and accountable role for an issue. |
| `sweep-stale-preview-resources` | Finds and removes leftover preview environments. |
| `writing-dispatch-prompts` | The dispatch contract. Its `reference/` holds the shared contracts the agents and workflows cite (fixer submission, verifier verdict, CE pins, residual rule). |
| `root-cause-gate-guide` | Trigger, cost and output of the `root-cause-gate` workflow. |

Rule: the router never duplicates a sibling's scaffold knowledge, and siblings
stay composable (`CLAUDE.md`).

### Agents (`agents/<name>.md`)

| Agent | Role |
|---|---|
| `fixer` | Implements one issue through `ce-work` in return-to-caller mode. Commits locally only. |
| `verifier` | Evidence gate on the fixer's SHA through `ce-code-review` in agent mode. Read-only on GitHub. |

### Workflows (`workflows/<name>.js`)

| Workflow | Role |
|---|---|
| `fix-queue` | Runs admission, fixer, verifier and PR for a queue of issues (ADR 0002). |
| `root-cause-gate` | Names each issue's defect class and fences the fix to it, before `fix-queue` (ADR 0007). |

### Commands (`commands/<name>.md`)

`devops-cold-start`, `issue-triage` and `sweep-stale-preview-resources` start
the skill of the same name by hand.

### Hooks (`hooks/hooks.json`)

| Hook | Event | Decision |
|---|---|---|
| `babysit-pr` | PostToolUse | ADR 0004 |
| `standing-lfg` | SessionStart | ADR 0008 (routing entry point) |
| `skill-call-log` | PreToolUse(Skill) | Temporary; measures `standing-lfg` adherence |
| `stage-ce-artifact` | PostToolUse(Write\|Edit) | ADR 0006 |
| `warn-untracked-ce-artifacts` | Stop | ADR 0006 |

Each hook's tests sit beside it (`hooks/*.test.*`).

### Checks (`tools/`)

Repository checks and their `node:test` suites. CI runs every
`tools/*.test.mjs` file (ADR 0007). See [QUALITY.md](QUALITY.md) for which
check guards which attribute.

## Dependency on compound-engineering

This plugin depends on compound-engineering (CE), consumed as a SHA-pinned
mirror. Under ADR 0008 it calls CE only at CE's published call points:

| Call point | Used by |
|---|---|
| `ce-work` `mode:return-to-caller` and its result block | `fixer`, `fix-queue` |
| `ce-debug` before `ce-work` when the failure is not reproduced | `fixer` |
| `ce-code-review` `mode:agent` and its `coverage.depth` field | `verifier`, `fix-queue` |
| Config keys `work_engine_mode`, `cross_model_review_mode` | `fixer`, `verifier` |
| `compound-engineering:lfg` as the routing target | `standing-lfg` |
| The `docs/` artifact directories (and `docs_root`, not read yet) | `stage-ce-artifact`, `warn-untracked-ce-artifacts` |

Each call point a component reads or writes is pinned in
`tools/check-ce-pins.mjs`. Today the pins cover the config keys and
`coverage.depth`; #216 extends them to every parsed result field.

## External dependencies

- **devops-excellence**: the standard this repository adopts (tier 3,
  work-type `claude-plugin`) and the reusable workflows its CI calls.
- **GitHub**: issues, pull requests and the `gh` CLI, used by the skills and
  workflows.
- **Node 22 and bash**: the only runtimes. No package dependencies.

## Decisions

ADRs live in `docs/adr/`, numbered `NNNN-title.md`.

- [docs/adr/0001-record-architecture-decisions.md](docs/adr/0001-record-architecture-decisions.md)
- [docs/adr/0002-per-fix-ce-toolchain-and-the-lead-fixer-verifier-agent-team-pattern.md](docs/adr/0002-per-fix-ce-toolchain-and-the-lead-fixer-verifier-agent-team-pattern.md)
- [docs/adr/0003-split-engineering-practice-into-a-software-engineering-core-and-domain-plugins.md](docs/adr/0003-split-engineering-practice-into-a-software-engineering-core-and-domain-plugins.md)
- [docs/adr/0004-babysit-every-agent-opened-pull-request-through-a-posttooluse-hook.md](docs/adr/0004-babysit-every-agent-opened-pull-request-through-a-posttooluse-hook.md)
- [docs/adr/0005-name-the-operations-plugin-integral-agent-ops-and-split-it-from-agent-engineering-at-the-release-to-stable.md](docs/adr/0005-name-the-operations-plugin-integral-agent-ops-and-split-it-from-agent-engineering-at-the-release-to-stable.md)
- [docs/adr/0006-stage-compound-engineering-artifacts-at-write-time-from-the-engineering-plugin.md](docs/adr/0006-stage-compound-engineering-artifacts-at-write-time-from-the-engineering-plugin.md)
- [docs/adr/0007-run-a-root-cause-gate-before-fix-queue.md](docs/adr/0007-run-a-root-cause-gate-before-fix-queue.md)
- [docs/adr/0008-wrap-compound-engineering-at-its-published-call-points.md](docs/adr/0008-wrap-compound-engineering-at-its-published-call-points.md)

DevOps decisions (CI tiers, auto-merge, rulesets) are not recorded here; they
belong in devops-excellence.
