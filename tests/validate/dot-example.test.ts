// Keeps DOT.md's worked example honest: it must pass the real validator,
// and the Python reference fingerprint must match the TypeScript one.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeFingerprint, sha256Hex, splitFrontmatter, validateItems } from '../../scripts/validate/lib';

const ITEM = 'docs/dot/2026-12-10-epx-5412-bus-converter.md';
const SNAP = 'docs/dot/example-snapshot.txt';

describe('DOT.md example item', () => {
  const raw = readFileSync(ITEM, 'utf8');
  const snapshot = readFileSync(SNAP, 'utf8');

  it('passes the validator', async () => {
    const r = await validateItems([{ path: ITEM, raw }], {
      snapshots: new Map([[sha256Hex(snapshot), snapshot]]),
      today: '2026-12-10',
    });
    expect(r.issues).toEqual([]);
  });

  it('Python reference fingerprint.py agrees with lib.ts', () => {
    const py = spawnSync('python3', ['-I', 'docs/dot/fingerprint.py', ITEM, SNAP], { encoding: 'utf8' });
    if (py.error) return; // python3 not installed locally; CI runners have it
    const fm = splitFrontmatter(raw)!;
    const d = fm.data as { sourceUrl: string; docVersion: string };
    expect(py.stdout).toContain(`fingerprint: ${computeFingerprint(d.sourceUrl, d.docVersion, fm.body)}`);
    expect(py.stdout).toContain(`snapshotSha256: ${sha256Hex(snapshot)}`);
  });
});
