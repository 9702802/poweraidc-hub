/**
 * Usage: tsx scripts/validate/validate-content.ts [--offline] [--dir src/content/daily]
 *        [--snapshots data/snapshots] [--report validation-report.json] [files...]
 * Exit 0 = all valid, 1 = at least one issue, 2 = usage/internal error.
 * Protected by CODEOWNERS.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeFetchChecker, validateItems, type InputFile } from './lib';

function arg(name: string, def: string): string {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1]! : def;
}

async function main(): Promise<number> {
  const offline = process.argv.includes('--offline');
  const dir = arg('--dir', 'src/content/daily');
  const snapDir = arg('--snapshots', 'data/snapshots');
  const reportPath = arg('--report', '');

  const files: InputFile[] = existsSync(dir)
    ? readdirSync(dir).filter((n) => !n.startsWith('.')).map((n) => ({ path: join(dir, n), raw: readFileSync(join(dir, n), 'utf8') }))
    : [];
  const snapshots = new Map<string, string>();
  if (existsSync(snapDir)) {
    for (const n of readdirSync(snapDir)) {
      const m = /^([0-9a-f]{64})\.txt$/.exec(n);
      if (m) snapshots.set(m[1]!, readFileSync(join(snapDir, n), 'utf8'));
    }
  }

  const result = await validateItems(files, { snapshots, checkUrl: offline ? undefined : makeFetchChecker() });
  const report = { checkedAt: new Date().toISOString(), offline, total: files.length, valid: result.valid.length, issues: result.issues };
  if (reportPath) writeFileSync(reportPath, JSON.stringify(report, null, 2));
  for (const i of result.issues) console.error(`✗ ${i.file} [${i.code}] ${i.detail}`);
  console.log(`validated ${files.length} item(s): ${result.valid.length} valid, ${result.issues.length} issue(s)${offline ? ' (offline: URLs not checked)' : ''}`);
  return result.issues.length ? 1 : 0;
}

main().then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
