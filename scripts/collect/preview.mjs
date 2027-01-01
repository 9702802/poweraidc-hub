// Local review only. No workflow registration, publication command, or remote state access.
// RUNNER_TEMP is fresh for every invocation. State and its expected digest are separate inputs.
import {readFileSync as read,writeFileSync as write,mkdirSync as mkdir,existsSync as exists,
  renameSync as rename,lstatSync,realpathSync,rmdirSync, readdirSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {relative,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {historySchema,eventKey} from './review.ts';
import {validateItems} from '../validate/lib.ts';

const hash = b => createHash('sha256').update(b).digest('hex');
function requireThat(ok,code) { if(!ok) throw Error(code) }
function regular(file) {
  const st=lstatSync(file);
  requireThat(st.isFile() && st.nlink===1,'invalid_file');
  return read(file);
}
const outside=path=>relative(realpathSync('.'),realpathSync(path)).split('/')[0]==='..';
async function run() {
  const env=process.env, [state,expected,action,token,statusFile]=process.argv.slice(2);
  const finalize=action==='--finalize';
  requireThat((finalize && token && statusFile) || (!action && process.argv.length===4),'arguments');
  requireThat(env.DOT_MODE==='dry-run' && !env.DOT_COLLECT_CMD && env.FORCE_DEPLOY!=='true' &&
    (!env.GITHUB_EVENT_NAME || env.GITHUB_EVENT_NAME==='schedule'),'mode_blocked');
  requireThat(state && expected && env.RUNNER_TEMP,'missing_input');
  const temp=realpathSync(env.RUNNER_TEMP), db=realpathSync(state);
  requireThat(outside(db) && outside(temp) && !lstatSync(state).isSymbolicLink() &&
    !db.startsWith(temp+'/') && !temp.startsWith(db+'/') && db!==temp,'unsafe_state');
  const current=join(db,'collect-history.json'), lock=join(db,'.busy');
  const report=join(temp,'collect-report.json'), out=join(temp,'dot-dry-run');
  if(!finalize) requireThat(!exists(report) && !exists(out),'reuse');
  mkdir(lock,{mode:0o700});
  try {
    const first=expected==='init';
    if(first) requireThat(readdirSync(db).length===1,'already_initialized');
    else requireThat(/^[0-9a-f]{64}$/.test(expected) && exists(current) &&
      hash(regular(current))===expected,'missing_or_changed_history');
    const prior=first?Buffer.from('{"schema":1,"records":[]}'):regular(current);
    const before=historySchema.parse(JSON.parse(prior));
    const args=['--import','tsx','scripts/collect/collect.ts','--report',report];
    if(!first) args.push('--history-in',current);
    if(!finalize) {
      const child=spawnSync(process.execPath,args,{env:{...env,DOT_DRYRUN_DIR:out},stdio:'inherit'});
      requireThat(child.status===0,'collector_failed');
    }
    const r=JSON.parse(regular(report)), s=r.summary, c=s?.counts;
    requireThat(r.mode==='dry-run' && r.history===(first?'new':'restored') && c &&
      c.prepared===r.proposed.length && c.prepared===r.counts.preview && !c.staged &&
      c.published===0 && c.checked===r.sourcesChecked,'incomplete_report');
    const bytes=regular(join(out,'collect-history.json'));
    const next=historySchema.parse(JSON.parse(bytes));
    requireThat(next.records.length===before.records.length+c.prepared &&
      JSON.stringify(next.records.slice(0,before.records.length))===JSON.stringify(before.records),'history_mismatch');
    const seen=new Set(before.records.map(row=>eventKey(row.url)));
    const snapshots=new Map(), items=[];
    for (const [i,p] of r.proposed.entries()) {
      const row=next.records[before.records.length+i], id=eventKey(row.url);
      requireThat(!seen.has(id) && row.url===p.sourceUrl &&
        /^[-0-9a-z]+\.md$/.test(relative(join(out,'src/content/daily'),p.file)), 'preview_mismatch');
      seen.add(id);
      const snap=regular(join(out,'data/snapshots',row.snapshot+'.txt'));
      requireThat(hash(snap)===row.snapshot,'snapshot_mismatch');
      snapshots.set(row.snapshot,snap.toString());
      items.push({path:p.file,raw:regular(p.file).toString()});
    }
    const checked=await validateItems(items,{snapshots});
    requireThat(!checked.issues.length && checked.valid.length===c.prepared,'invalid_previews');
    const promote=['checked_no_qualifying_update','editorial_skip','duplicate_only','preview_prepared'].includes(s.status)
      && c.checked>0 && !r.sourcesBlocked.length && !r.sourcesBroken.length && c.manual===0;
    const priorDigest=first?null:hash(prior);
    const proof=hash(JSON.stringify([priorDigest,hash(regular(report)),hash(bytes),items.map(item=>hash(item.raw))]));
    const receipt={summary:s,priorDigest,digest:priorDigest,promote:false,shouldBuild:false,shouldCommit:false,publishAllowed:false};
    if(finalize) {
      const status=JSON.parse(regular(statusFile));
      requireThat(promote && proof===token && status.status===s.status &&
        status.itemsPublished===0 && status.itemsProposed===0 && status.rejected?.length===0 &&
        JSON.stringify(status.collection)===JSON.stringify(s),'gate_rejected');
      const digest=hash(bytes);
      const file=join(db,'.next-'+randomUUID());
      write(file,bytes,{mode:0o600,flag:'wx'});
      requireThat(hash(regular(file))===digest && (first?!exists(current):hash(regular(current))===priorDigest),
        'history_conflict');
      rename(file,current);
      receipt.digest=digest;
      receipt.promote=true;
    } else if(promote) {
      // Only the private caller holds this digest until validation and the no-build gate complete.
      receipt.pending=proof;
    }
    console.log('PREVIEW_RECEIPT '+JSON.stringify(receipt));
    if (['failed','partial'].includes(s.status)) process.exitCode=1;
  } finally { rmdirSync(lock); }
}
run().catch(e=>{console.error('Preview halted:', e.code||e.message);process.exitCode=2});
