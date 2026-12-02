// Guards the collaborator gate on the @claude workflow (#219).
//
// On this public repo anyone can write a comment, review or issue that
// mentions @claude. Every trigger clause of the job's `if:` must therefore
// also require the author's author_association to be OWNER, MEMBER or
// COLLABORATOR, so an outsider never starts a job that holds
// CLAUDE_CODE_OAUTH_TOKEN.
//
// Rejected alternative: exempting `issues` events whose action is `assigned`,
// on the grounds that assigning needs triage access. Claude reads the issue
// body as its instructions, so assigning an outsider's issue would hand their
// text to a job with write permissions. No clause may exempt an event action.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const WORKFLOW = fileURLToPath(new URL('../.github/workflows/claude.yml', import.meta.url));
const GATE = `contains(fromJSON('["OWNER","MEMBER","COLLABORATOR"]'), github.event.`;

export function gateProblems(yaml) {
  const block = yaml.match(/\n\s+if: \|\n((?:\s{6,}.*\n)+)/);
  if (!block) return ['claude.yml: could not find the claude job `if: |` block'];
  const clauses = block[1].split('\n').map((l) => l.trim()).filter((l) => l.includes('@claude'));
  const problems = [];
  if (clauses.length === 0) problems.push('claude.yml: the `if:` block has no @claude clause');
  for (const clause of clauses) {
    const event = (clause.match(/github\.event_name == '([a-z_]+)'/) || [])[1] || 'unknown';
    if (!clause.includes(GATE)) problems.push(`${event} clause has no author_association gate`);
    if (/github\.event\.action/.test(clause)) problems.push(`${event} clause exempts an event action from the gate`);
  }
  return problems;
}

test('every @claude trigger clause carries the collaborator gate, with no action exemption', () => {
  assert.deepEqual(
    gateProblems(readFileSync(WORKFLOW, 'utf8')),
    [],
    'Each @claude clause in .github/workflows/claude.yml must require author_association ' +
      'OWNER, MEMBER or COLLABORATOR, with no exemption for an event action such as ' +
      "'assigned': Claude reads the issue body as instructions, so an outsider's issue " +
      'would reach a job with write permissions (#219).',
  );
});
