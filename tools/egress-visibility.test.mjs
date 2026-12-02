// Issue #231: the fixer and verifier egress gates read repo visibility through
// the REST API. `gh repo view` uses GraphQL, which Claude Code cloud sessions
// refuse with HTTP 403, so the gate failed closed on every repo there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');
const REST = /gh api "repos\/<owner>\/<repo>" --jq '\.visibility \| ascii_upcase'/;

for (const profile of ['agents/fixer.md', 'agents/verifier.md']) {
  test(`${profile} reads visibility over REST, never through gh repo view`, () => {
    const text = read(profile);
    assert.ok(!text.includes('gh repo view'), 'no GraphQL-backed gh repo view');
    assert.match(text, REST, 'the REST visibility call, upper-cased to compare against PUBLIC');
    assert.match(text, /literal `PUBLIC`/, 'only the literal PUBLIC counts as public');
  });
}

test('fix-queue names the repo for the visibility call in every dispatch', () => {
  const src = read('workflows/fix-queue.js');
  assert.ok(src.includes(`gh api "repos/\${A.repo}" --jq '.visibility | ascii_upcase'`), 'the dispatch header carries the REST call with args.repo');
  assert.ok(!src.includes('gh repo view'), 'fix-queue never sends gh repo view');
});
