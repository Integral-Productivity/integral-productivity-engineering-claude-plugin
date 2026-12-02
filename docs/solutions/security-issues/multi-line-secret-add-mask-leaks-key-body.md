---
title: "Masking a multi-line secret with one ::add-mask:: leaves its body in public run logs"
date: 2026-12-02
category: security-issues
module: .github/workflows
problem_type: security_issue
component: development_workflow
symptoms:
  - "A run log shows a block of bare 64-character base64 lines right after the step that reads a GitHub App PEM"
  - "The PEM's first line is masked as *** but the lines after it are not"
  - "Nothing fails: the job is green and the token mints normally"
root_cause: wrong_api
resolution_type: code_fix
severity: critical
tags: [github-actions, add-mask, secrets, pem, github-app, public-repo, incident-response]
---

# Masking a multi-line secret with one ::add-mask:: leaves its body in public run logs

## Problem

`release-please.yml` read the release App's private key from 1Password and masked it with one `echo "::add-mask::$PEM"`. `::add-mask::` registers a single line, so only the PEM header was masked. The next step, `actions/create-github-app-token`, prints its `with:` inputs into the log, so the key body appeared in every successful run. The repository is public, so those logs were readable by anyone. 103 run logs from 2026-09-04 to 2026-12-01 held the key body.

## Symptoms

- A run of 64-character base64 lines in the log of the token step, with the `BEGIN … PRIVATE KEY` line shown as `***`.
- No failure anywhere. The leak was found while investigating why release-please had stopped opening release PRs, not by any alert.

## What Didn't Work

- Trusting the mask. A masked first line in the log looks like the secret is protected.
- Assuming a later fix to shared composite actions covered this file. The fix had been made upstream, but this workflow carried an inlined copy of the old step.

## Solution

Mask each non-empty line of the value before anything can echo it (PR #222):

```bash
while IFS= read -r line; do
  [ -z "$line" ] && continue
  echo "::add-mask::$line"
done <<< "$PEM"
```

`tools/workflow-secret-masks.test.mjs` now fails CI when any workflow masks a variable named like key material (`PEM`, `KEY`, `PRIVATE`, `CERT`) in a single call.

Containment, in the order that keeps releases working:

1. Generate a new App private key in the App's settings. Leave the old one in place for now.
2. Write the new key into every vault item the workflows read. Confirm each by reading it back and comparing public-key fingerprints, never by printing the key: `op read … | openssl pkey -pubout -outform DER | openssl dgst -sha256 -binary | openssl base64`. GitHub shows the same `SHA256:` fingerprint beside each App key.
3. Confirm GitHub accepts the new key: sign a JWT with it and call `GET /app`.
4. Delete the old key in the App's settings, identified by its fingerprint.
5. Delete the exposed run logs (`DELETE /repos/{owner}/{repo}/actions/runs/{id}/logs`). The runs stay listed; the logs endpoint returns 404 afterwards.
6. Clear the local `gh` log cache (`~/.cache/gh/run-log-*.zip`). `gh run view --log` keeps serving a cached copy after the server-side delete, and those zips hold the key too.
7. Review the App's activity since the first exposed run in the org audit log (`actor:<app>[bot]`). The log does not show which key signed a call, so this only rules out activity that isn't release tooling.

## Why This Works

GitHub's log masking matches registered strings, one per `::add-mask::` call, and a multi-line value is only matched by its first line. Registering every line means each line of the key is replaced wherever it appears, including in other steps' input echoes.

## Prevention

- Mask multi-line secrets line by line. The test above enforces it for key-named variables in this repo's workflows.
- To find a leak without reproducing it, count rather than print: lines matching `^[A-Za-z0-9+/]{64}$` after the timestamp column of `gh run view <id> --log`. More than about five in one log is the shape of a PEM body.
- Rotating the key is what ends the exposure. Deleting logs removes the copy GitHub serves, not copies someone already took.

## Related Issues

- #218: release-please silently skipping runs, which led to finding this
- PR #222: the fix and token switch
