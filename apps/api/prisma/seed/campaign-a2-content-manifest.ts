import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
type Row = Record<string, any>;
const root = join(process.cwd(), 'prisma', 'seed');
const reports = join(root, 'reports');
function read(path: string): Row { return JSON.parse(readFileSync(path, 'utf8')); }
function check(ok: unknown, msg: string): asserts ok { if (!ok) throw new Error(msg); }
function hash(v: unknown) { return createHash('sha256').update(JSON.stringify(v)).digest('hex'); }
function unique(rows: Row[], key: string) { check(rows.every(r => typeof r[key] === 'string' && r[key].length > 0) && new Set(rows.map(r => r[key])).size === rows.length, `Missing/duplicate ${key}`); }
function main() {
  check(process.argv.length === 2, 'Offline only: no arguments supported');
  const a = read(join(reports, 'a2-4-2b-2', 'import-applied.json'));
  const b = read(join(reports, 'a2-4-2b-2-3', 'held-import-applied.json'));
  const p = read(join(reports, 'a2-4-2b-1', 'conversion-preview.json'));
  check(a.mode === 'APPLIED' && b.mode === 'APPLIED' && p.mode === 'READ_ONLY', 'Unexpected report mode');
  check(a.mappings.length === 60 && b.mappings.length === 13 && p.nodes.length === 73, 'Unexpected report size');
  const rows: Row[] = [...a.mappings, ...b.mappings];
  const previews: Row[] = p.nodes;
  for (const key of ['nodeId','nodeDbId','identityId','lessonId','lessonRevisionId']) unique(rows,key);
  unique(previews,'nodeId');
  const source = new Map<string, Row>();
  for (const file of ['primary_data.json','secondary_data.json','highschool_data.json']) {
    const data = read(join(root,'data',file));
    for (const n of data.nodes as Row[]) { check(!source.has(n._id), `Duplicate source ${n._id}`); source.set(n._id,n); }
  }
  check(source.size === 73,'Unexpected source size');
  const byType: Record<string,number> = {};
  const deferred: Row[] = [];
  const nodes = rows.map(r => {
    const v = previews.find(x => x.nodeId === r.nodeId);
    const s = source.get(r.nodeId);
    check(v && s, `Missing source/preview ${r.nodeId}`);
    check(hash(s) === r.sourceHash && v.sourceHash === r.sourceHash, `Source drift ${r.nodeId}`);
    check(v.campaignId === r.campaignId && v.grade === r.grade && v.title === r.title && s.campaign_id === r.campaignId, `Identity mismatch ${r.nodeId}`);
    check(v.lesson.valid && v.lesson.contentHash === r.previewContentHash && hash(v.lesson.contentJson) === r.previewContentHash, `Preview mismatch ${r.nodeId}`);
    check(Boolean(v.quiz) === r.quiz && (v.quiz?.questions.length ?? 0) === r.questions && (!v.quiz || v.quiz.valid), `Quiz mismatch ${r.nodeId}`);
    check(r.quiz ? Boolean(r.quizId && r.quizRevisionId) : !r.quizId && !r.quizRevisionId, `Quiz IDs ${r.nodeId}`);
    check(hash(v.deferredBlocks) === hash(r.deferredBlocks) && hash(v.originalContentBlocks) === hash(r.originalContentBlocks) && r.deferred === v.deferredBlocks.length, `Deferred mismatch ${r.nodeId}`);
    for (const d of v.deferredBlocks as Row[]) {
      const type = d.reason === 'illustration_requires_asset_review' ? 'illustration' : d.original.type;
      check(typeof type === 'string' && Number.isInteger(d.index), `Invalid deferred block ${r.nodeId}`);
      byType[type] = (byType[type] ?? 0) + 1;
      deferred.push({nodeId:r.nodeId, grade:r.grade, key:`${r.nodeId}:${d.index}:${d.reason}`, type, ...d, status:'PENDING_REVIEW'});
    }
    return {nodeId:r.nodeId,campaignId:r.campaignId,grade:r.grade,gradeId:r.gradeId,nodeDbId:r.nodeDbId,identityId:r.identityId,releaseId:r.releaseId,title:r.title,slug:r.slug,decision:r.decision,lessonId:r.lessonId,lessonRevisionId:r.lessonRevisionId,quizId:r.quizId??null,quizRevisionId:r.quizRevisionId??null,questionCount:r.questions,sourceHash:r.sourceHash,previewContentHash:r.previewContentHash,deferredCount:r.deferred,publicationBlocked:true,warnings:r.warnings};
  });
  const quizzes = rows.filter(r=>r.quiz); unique(quizzes,'quizId'); unique(quizzes,'quizRevisionId'); unique(deferred,'key');
  const counts = {nodes:nodes.length,campaigns:new Set(nodes.map(n=>n.campaignId)).size,lessonMappings:nodes.length,reused:rows.filter(r=>r.decision==='REUSE').length,quizMappings:quizzes.length,questions:rows.reduce((n,r)=>n+r.questions,0),deferred:deferred.length,illustrations:byType.illustration,interactionMedia:deferred.length-byType.illustration};
  check(counts.campaigns===23 && counts.reused===5 && counts.quizMappings===53 && counts.questions===122 && counts.deferred===78 && counts.illustrations===19,'Unexpected totals');
  const out = join(reports,'a2-4-2b-3-1'); mkdirSync(out,{recursive:true});
  const meta = {version:1,mode:'OFFLINE_REPORT_ONLY',databaseVerified:false,counts,byType};
  writeFileSync(join(out,'content-manifest.json'),JSON.stringify({...meta,nodes},null,2));
  writeFileSync(join(out,'deferred-inventory.json'),JSON.stringify({...meta,items:deferred},null,2));
  console.log('A2.4.2b.3.1 OFFLINE'); console.log(JSON.stringify({counts,byType},null,2)); console.log('Reports:',out); console.log('No database connection or writes.');
}
main();
