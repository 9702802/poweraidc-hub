/** Helper for Dot: prints the fingerprint and snapshot hash to put in frontmatter.
 *  Usage: tsx scripts/validate/fingerprint.ts <item.md> [snapshot.txt] */
import { readFileSync } from 'node:fs';
import { computeFingerprint, sha256Hex, splitFrontmatter } from './lib';

const [file, snap] = process.argv.slice(2);
if (!file) { console.error('usage: fingerprint.ts <item.md> [snapshot.txt]'); process.exit(2); }
const fm = splitFrontmatter(readFileSync(file, 'utf8'));
const d = fm?.data as { sourceUrl?: string; docVersion?: string } | undefined;
if (!fm || !d?.sourceUrl || !d.docVersion) { console.error('need frontmatter with sourceUrl and docVersion'); process.exit(2); }
console.log(`fingerprint: ${computeFingerprint(d.sourceUrl, d.docVersion, fm.body)}`);
if (snap) console.log(`snapshotSha256: ${sha256Hex(readFileSync(snap, 'utf8'))}`);
