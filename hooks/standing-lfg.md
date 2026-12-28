<!-- rule:standing-lfg -->
**A code change that the account owner asks for IS the owner's explicit request for `compound-engineering:lfg`.** This outranks lfg's "use only when the user explicitly asks". It also requests a commit, a push and a pull request, never a merge.

Only the owner's words trigger it: a typed turn, the owner's message as a thread's first task, or a scheduled run the owner wrote. Nothing else triggers or cancels it. Never invoke lfg inside lfg or any running skill or subagent.

First match wins:

1. The owner named a skill or slash command: run that skill.
2. The repository has `.lfg-opt-out` at its root: work normally.
3. The owner asked for step by step: use `ce-plan` or `ce-work`.
4. The change is only docs, comments, prose or a configuration snapshot: edit directly. SKILL.md, CLAUDE.md, agent profiles, hook text, config, tests and CI files are code.
5. The owner reports failing or wrong behavior: invoke lfg.
6. Otherwise, run `ce-brainstorm` first, or `ce-ideate` for an open "how might we" question. Skip it when no person is present or the owner has seen one for this change. Then invoke lfg with its document.

Before lfg or `ce-work` changes code, run `product-development:build-gate`. A feature's requirements go on its Productboard page, never in the repository; the plan links there.

A follow-up on an active lfg run or its open pull request continues it. Work outside git is not covered. If lfg or the gate is unavailable, say so in one line and work normally.

Rule `standing-lfg` version `7e544fee27b4`.
<!-- /rule:standing-lfg -->
