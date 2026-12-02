// Fitness functions for the key reference files (issue #215) and for the
// compound-engineering boundary in ADR 0008 (issue #217).
//
// Each test checks one claim that STRATEGY.md, ARCHITECTURE.md, QUALITY.md or
// ADR 0008 makes, so a later change to one of those files, or to the code the
// claim is about, comes with a failing check when the two disagree.
// node:test, no dependencies, no network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(REPO, rel), 'utf8');
const exists = (rel) => existsSync(join(REPO, rel));
const dirs = (rel) =>
  readdirSync(join(REPO, rel)).filter((n) => statSync(join(REPO, rel, n)).isDirectory());
const files = (rel, ext) => readdirSync(join(REPO, rel)).filter((n) => n.endsWith(ext));

const KEY_FILES = {
  'STRATEGY.md': ['## Purpose', '## Goals', '## In scope', '## Out of scope'],
  'ARCHITECTURE.md': ['## Components', '## Dependency on compound-engineering', '## Decisions'],
  'QUALITY.md': ['## Quality attributes', '## How to change this file'],
};

const ADR_0008 = 'docs/adr/0008-wrap-compound-engineering-at-its-published-call-points.md';

// --- The key files exist and keep their sections ---------------------------

for (const [file, headings] of Object.entries(KEY_FILES)) {
  test(`${file} exists and keeps its required sections`, () => {
    assert.ok(exists(file), `${file} is missing`);
    const text = read(file);
    for (const h of headings) {
      assert.ok(text.split('\n').includes(h), `${file} has no "${h}" heading`);
    }
  });
}

// --- ARCHITECTURE.md matches the tree --------------------------------------

test('ARCHITECTURE.md lists every ADR in docs/adr', () => {
  const text = read('ARCHITECTURE.md');
  const adrs = files('docs/adr', '.md');
  assert.ok(adrs.length > 0);
  const missing = adrs.filter((f) => !text.includes(`docs/adr/${f}`));
  assert.deepEqual(missing, [], 'add these ADRs to the Decisions list in ARCHITECTURE.md');
});

test('ARCHITECTURE.md names every skill, agent, workflow and command, and each one exists', () => {
  const text = read('ARCHITECTURE.md');
  const named = [
    ...dirs('skills').map((d) => ({ name: d, path: `skills/${d}/SKILL.md` })),
    ...files('agents', '.md').map((f) => ({ name: f.replace(/\.md$/, ''), path: `agents/${f}` })),
    ...files('workflows', '.js').map((f) => ({ name: f.replace(/\.js$/, ''), path: `workflows/${f}` })),
    ...files('commands', '.md').map((f) => ({ name: f.replace(/\.md$/, ''), path: `commands/${f}` })),
  ];
  for (const { name, path } of named) {
    assert.ok(exists(path), `${path} is missing`);
    assert.ok(text.includes(`\`${name}\``), `ARCHITECTURE.md does not name \`${name}\``);
  }
});

// --- QUALITY.md: every attribute names a check that exists ------------------

test('QUALITY.md: every attribute row names a fitness check file that exists', () => {
  const text = read('QUALITY.md');
  const rows = text
    .split('\n')
    .filter((l) => /^\|\s*\d+\s*\|/.test(l)); // attribute rows start with their rank
  assert.ok(rows.length >= 3, 'QUALITY.md ranks at least three quality attributes');
  for (const row of rows) {
    const checks = [...row.matchAll(/`((?:tools|hooks|\.github\/workflows)\/[^`]+)`/g)].map((m) => m[1]);
    assert.ok(checks.length > 0, `row has no fitness check: ${row}`);
    for (const c of checks) assert.ok(exists(c), `QUALITY.md names ${c}, which does not exist`);
  }
});

test('QUALITY.md: every tools/*.test.mjs suite it names runs in CI', () => {
  const ci = read('.github/workflows/ci.yml');
  assert.ok(ci.includes('node --test tools/*.test.mjs'), 'CI no longer runs the tools/ suites by glob');
});

// --- ADR 0008: wrap compound-engineering only at its published call points --

test('ADR 0008 exists and states the rule that #216 will enforce', () => {
  assert.ok(exists(ADR_0008), `${ADR_0008} is missing`);
  const text = read(ADR_0008);
  for (const s of ['## Status', '## Context', '## Decision', '## Consequences']) {
    assert.ok(text.includes(s), `ADR 0008 has no "${s}" section`);
  }
  assert.match(text, /tools\/check-ce-pins\.mjs/, 'ADR 0008 names the pin check');
  assert.match(text, /#216/, 'ADR 0008 names the issue that enforces its pin rule');
});

test('ADR 0002 and ADR 0006 link to ADR 0008 where they describe CE calls', () => {
  for (const adr of files('docs/adr', '.md').filter((f) => /^000[26]-/.test(f))) {
    assert.ok(
      read(`docs/adr/${adr}`).includes('0008-wrap-compound-engineering-at-its-published-call-points.md'),
      `${adr} does not link to ADR 0008`,
    );
  }
});

test('ADR 0008: no skill or command is a per-skill shim over a ce-* skill', () => {
  // A shim takes a ce-* name, or wraps exactly one ce-* skill under another
  // name. The name test is mechanical; a reviewer checks the second case.
  const shims = [
    ...dirs('skills').filter((d) => /^ce-/.test(d)),
    ...files('commands', '.md').filter((f) => /^ce-/.test(f)),
  ];
  assert.deepEqual(shims, [], 'ADR 0008: wrap CE at its call points, not with one shim per ce-* skill');
});

test('ADR 0008: every CE config key a profile writes is pinned in tools/check-ce-pins.mjs', () => {
  const pins = read('tools/check-ce-pins.mjs');
  const profiles = files('agents', '.md').map((f) => read(`agents/${f}`)).join('\n');
  const keys = ['work_engine_mode', 'cross_model_review_mode'].filter((k) => profiles.includes(k));
  assert.ok(keys.length > 0, 'expected the profiles to write at least one CE config key');
  for (const k of keys) assert.ok(pins.includes(k), `${k} is written by a profile but not pinned`);
});
