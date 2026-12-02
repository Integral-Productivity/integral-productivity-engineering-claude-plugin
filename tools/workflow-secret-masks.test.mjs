// Guards against masking a multi-line secret with a single `::add-mask::`.
//
// `::add-mask::` registers one line. Masking a whole PEM at once hides only its
// first line; a later step that echoes the value (actions/create-github-app-token
// logs its `with:` inputs) then prints the key body. This repo is public, so its
// run logs are world-readable. Mask such values line by line instead:
//
//   while IFS= read -r line; do
//     [ -z "$line" ] && continue
//     echo "::add-mask::$line"
//   done <<< "$PEM"
//
// See docs/solutions/security-issues/multi-line-secret-add-mask-leaks-key-body.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKFLOWS = fileURLToPath(new URL('../.github/workflows/', import.meta.url));

// Variables whose names say they hold key material, which is multi-line.
const MULTI_LINE_SECRET = /(PEM|PRIVATE|KEY|CERT)/i;
const MASK = /::add-mask::\$\{?([A-Za-z_][A-Za-z0-9_]*)\}?/g;

export function findWholeValueMasks(text) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(MASK)) {
      if (MULTI_LINE_SECRET.test(m[1])) hits.push({ line: i + 1, variable: m[1] });
    }
  });
  return hits;
}

test('a key-material variable masked in one ::add-mask:: call is flagged', () => {
  assert.deepEqual(findWholeValueMasks('          echo "::add-mask::$PEM"'), [{ line: 1, variable: 'PEM' }]);
  assert.deepEqual(findWholeValueMasks('echo "::add-mask::${PRIVATE_KEY}"'), [{ line: 1, variable: 'PRIVATE_KEY' }]);
});

test('the line-by-line masking loop is not flagged', () => {
  const loop = ['while IFS= read -r line; do', '  echo "::add-mask::$line"', 'done <<< "$PEM"'].join('\n');
  assert.deepEqual(findWholeValueMasks(loop), []);
});

test('no workflow masks a key-material variable in a single ::add-mask:: call', () => {
  const offenders = [];
  for (const file of readdirSync(WORKFLOWS).filter((f) => /\.ya?ml$/.test(f))) {
    for (const hit of findWholeValueMasks(readFileSync(join(WORKFLOWS, file), 'utf8'))) {
      offenders.push(`.github/workflows/${file}:${hit.line} masks $${hit.variable} in one call`);
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `::add-mask:: masks one line, so the rest of a multi-line secret reaches the public log. ` +
      `Mask it line by line with a while-read loop:\n  ${offenders.join('\n  ')}`,
  );
});
