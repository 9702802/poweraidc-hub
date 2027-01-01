// Node 22+, installed local tsx. Run from project root: node tests/collect/entry.mjs
// Synthetic only. The child executes the actual collect.ts main(). No network or inherited secrets.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, appendFileSync} from 'node:fs';
import {Socket} from 'node:net';
import {tmpdir} from 'node:os';
import {join, resolve, dirname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const self = fileURLToPath(import.meta.url), root = dirname(self);
const host = 'https://fixture.invalid', item = host + '/module';
const digest = f => createHash('sha256').update(readFileSync(f)).digest('hex');
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');

if (process.argv[2] === '--fixture') {
  const [, , , entry, day, report, previous] = process.argv;
  Socket.prototype.connect = () => { throw new Error('No sockets allowed'); };
  const RealDate = Date;
  globalThis.Date = class extends RealDate {
    constructor(...a) { super(...(a.length ? a : [day + 'T08:00:00Z'])); }
    static now() { return new RealDate(day + 'T08:00:00Z').getTime(); }
  };
  const draft = {skip:false, skipReason:'', title:'合成電源模組試驗', topic:'power-conversion',
    operatingCondition:'來源未註明操作條件', sourcePublishedAt:'', docVersion:day.endsWith('26') ? 'Rev B':'Rev A',
    engineeringImpact:'這是完全離線的合成測試，僅供檢查來源日期與重複提案處理。', body:'合成測試資料，未提供發布日期。'};
  const feedItem = (path, title = 'Fixture', date = '2026-12-22') =>
    '<item><title>' + title + '</title><link>' + host + path + '</link>' +
    (date ? '<pubDate>' + date + '</pubDate>' : '') + '</item>';
  const rss = feedItem('/404') + feedItem('/module') + feedItem('/module?utm_source=x') +
    feedItem('/lamp', 'Lexus ES ADB headlamps') + feedItem('/sic', 'SiC supply agreement') +
    feedItem('/undated','Fixture','') + feedItem('/conflict');
  globalThis.fetch = async (url, opts) => {
    appendFileSync('calls', String(url) + '\n');
    if (url === host + '/rss') return new Response('<rss><channel>' + rss + '</channel></rss>');
    if (url === host + '/old') return new Response('<rss>' + feedItem('/stale','Old','2026-10-13') + '</rss>');
    if (url === host + '/403') return new Response('denied', {status:403});
    if (url === host + '/404') return new Response('missing', {status:404});
    const body = 'Synthetic power electronics fixture. '.repeat(18);
    if (url === item) return new Response(body + (day.endsWith('27') ? 'Changed data' : ''));
    if (url === host + '/conflict') return new Response('Published 2026-12-21 ' + body);
    if (['/lamp','/sic','/undated'].some(p => url === host + p)) return new Response(body);
    if (url === host + '/responses' && opts.method === 'POST')
      return Response.json({output:[{content:[{type:'output_text', text:JSON.stringify(draft)}]}]});
    throw new Error('Unexpected mock URL');
  };
  process.argv = [process.execPath, entry, '--config', 'sources.json', '--report', report];
  if (previous) process.argv.push('--history-in', previous);
  await import(pathToFileURL(entry).href);
} else {
  const repo = resolve(root, '../..'), entry = join(repo, 'scripts/collect/collect.ts');
  const loader = createRequire(entry).resolve('tsx');
  const tmp = mkdtempSync(join(tmpdir(), 'pelab-entry-'));
  try {
    const runs = [];
    let previous = '';
    for (const n of ['24','25','26','27','reject-publish','bad-history']) {
      const day = '2026-12-' + n, cwd = join(tmp,'repo-' + n), out = join(tmp,'out-' + n);
      const report = join(tmp,n + '.json');
      mkdirSync(cwd);
      save(join(cwd,'sources.json'), {sources:['rss','403','old'].map(id =>
        ({id,name:id,feed:host+'/'+id,allowHosts:['fixture.invalid']}))});
      if (n === 'bad-history') { previous = join(tmp,'bad.json'); save(previous,{schema:2}); }
      const mode = n === 'reject-publish' ? 'publish' : 'dry-run';
      const child = spawnSync(process.execPath, ['--import', loader, self, '--fixture', entry, day, report, previous], {
        cwd, encoding:'utf8', timeout:20000, env:{TMPDIR:tmp, HOME:tmp, TSX_DISABLE_CACHE:'1',
          DOT_MODE:mode, DOT_DRYRUN_DIR:out, DOT_API_BASE:host, OPENAI_API_KEY:'fake', DOT_MODEL:'fake'}});
      if (n.includes('-')) {
        assert.equal(child.status, 2, child.stderr);
        assert.match(child.stderr, n === 'bad-history' ? /invalid_literal|ZodError/ : /Unknown DOT_MODE/);
        assert.deepEqual(readdirSync(cwd), ['sources.json']);
        continue;
      }
      assert.equal(child.status, 0, child.stderr + child.stdout);
      const r = JSON.parse(readFileSync(report));
      const calls = readFileSync(join(cwd,'calls'),'utf8').trim().split('\n');
      assert.deepEqual(readdirSync(cwd).sort(), ['calls','sources.json']);
      assert.equal(calls.filter(x => x === item).length, 1);
      assert.equal(calls.filter(x => x === host+'/responses').length, n === '27' ? 0 : 1);
      assert.equal(r.mode, 'dry-run');
      assert.equal(r.history, n === '24' ? 'new' : 'restored');
      assert.deepEqual(r.sourcesBlocked, [host+'/403']);
      assert.deepEqual(r.sourcesBroken, [{url:host+'/404',detail:'HTTP 404'}]);
      assert.deepEqual(r.feeds.map(f => f.state), ['fresh', 'blocked', 'stale']);
      assert.equal(r.feeds[2].latest, '2026-10-13');
      const revisions = n === '26' || n === '27' ? ['revision_review'] : [];
      assert.deepEqual(r.manual.map(m=>m.reason).sort(), ['date_conflict','date_missing','scope_review',...revisions].sort());
      const {preview, duplicates, staged, published, excluded} = r.counts;
      assert.deepEqual([preview, duplicates, staged, published, excluded], [n==='24'?1:0, n==='25'?2:1, 0, 0, 1]);
      assert.equal(r.proposed.length,preview);
      if (preview) {
        const md = readFileSync(r.proposed[0].file,'utf8');
        assert.match(md, /^sourcePublishedAt: "2026-12-22"/m);
        assert.match(md, /^date: "2026-12-24"/m);
      }
      const history = join(out,'collect-history.json');
      if (previous) assert.equal(digest(previous), digest(history));
      assert.equal(JSON.parse(readFileSync(history)).records.length,1);
      previous = history;
      runs.push({day,history:r.history,counts:r.counts,manual:r.manual.map(m=>m.reason)});
    }
    console.log(JSON.stringify({synthetic:true,entrySHA256:digest(entry),runs,
      blockedModes:['publish','malformed history'],checkoutUnchanged:true},null,2));
  } finally { rmSync(tmp,{recursive:true,force:true}); }
}
