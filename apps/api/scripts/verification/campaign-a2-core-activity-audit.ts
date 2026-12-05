import 'dotenv/config';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
const root = join(process.cwd(), 'prisma', 'seed', 'reports');
const read = (p:string) => JSON.parse(readFileSync(join(root,p),'utf8'));
const hash = (v:unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function check(v:unknown,m:string): asserts v { if(!v) throw new Error(m); }
type Mapping = {nodeId:string; campaignId:string; gradeId:string; nodeDbId:string; identityId:string; releaseId:string; title:string; slug:string; lessonId:string; lessonRevisionId:string; quizId:string|null; quizRevisionId:string|null; questionCount:number; deferredCount:number; publicationBlocked:boolean; decision:string};
const manifest = read('a2-4-2b-3-1/content-manifest.json');
const rows: Mapping[] = manifest.nodes;
const approved = read('a2-4-3-1/core-activity-plan.json');
check(hash(approved)==='af7aa118010fa93a1d14c6bf5359d0c6a04a7417ad2948e775f32b29f2af0f75' && approved.manifestHash===hash(manifest),'Approved plan or manifest changed');
const applied = read('a2-4-3-2/core-activity-applied.json');
check(applied.mode==='APPLIED' && applied.approvedPlanHash===hash(approved) && applied.manifestHash===hash(manifest) && hash(applied.activities)===hash(approved.activities) && hash(applied.blockers)===hash(approved.blockers),'Applied report mismatch');
const url = process.env.DATABASE_URL;
check(process.argv.length===2 && url && new URL(url).pathname==='/history_learning','READ ONLY: expected history_learning');
const db = new PrismaClient({adapter:new PrismaPg({connectionString:url})});
async function main(){
 check(manifest.mode==='OFFLINE_REPORT_ONLY' && rows.length===73,'Invalid manifest');
 for(const key of ['nodeId','nodeDbId','identityId','lessonId','lessonRevisionId'] as const) check(rows.every(r=>r[key]) && new Set(rows.map(r=>r[key])).size===73,'Duplicate/missing '+key);
 const quizzes=rows.filter(r=>r.quizRevisionId);
 check(quizzes.length===53 && new Set(quizzes.map(r=>r.quizRevisionId)).size===53 && new Set(quizzes.map(r=>r.quizId)).size===53 && rows.reduce((n,r)=>n+r.questionCount,0)===122 && rows.reduce((n,r)=>n+r.deferredCount,0)===78,'Scope mismatch');
 const result=await db.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  check(await tx.lesson.count()===81 && await tx.quiz.count()===55 && await tx.nodeActivity.count()===126,'Database baseline changed');
  const activities: {nodeId:string; legacyNodeId:string; stableKey:string; type:'LESSON'|'QUIZ'; title:string; displayOrder:number; isRequired:boolean; lessonRevisionId:string|null; quizRevisionId:string|null}[]=[];
  const releases=new Set<string>();
  const blockers: {nodeId:string; lessonRevisionStatus:string; quizRevisionStatus:string|null; deferredCount:number}[]=[];
  for(const r of rows){
   check(r.publicationBlocked===true,'Missing publication blocker '+r.nodeId);
   const node=await tx.campaignNode.findUnique({where:{id:r.nodeDbId}});
   check(node && node.identityId===r.identityId && node.releaseId===r.releaseId && node.title===r.title,'Node mismatch '+r.nodeId);
   const identity=await tx.campaignNodeIdentity.findUnique({where:{id:r.identityId}});
   const release=await tx.campaignRelease.findUnique({where:{id:r.releaseId}});
   const campaign=await tx.campaign.findUnique({where:{id:node.campaignId}});
   check(identity?.stableKey===r.nodeId && identity.campaignId===node.campaignId && release?.campaignId===node.campaignId && release.status==='DRAFT' && release.version===1 && campaign?.slug==='official-'+r.campaignId.toLowerCase().replace(/_/g,'-'),'Campaign mismatch '+r.nodeId);
   releases.add(r.releaseId);
   const lesson=await tx.lesson.findUnique({where:{id:r.lessonId}});
   const lr=await tx.lessonRevision.findUnique({where:{id:r.lessonRevisionId}});
   check(lesson && lesson.slug===r.slug && lesson.gradeId===r.gradeId && lr && lr.lessonId===lesson.id && lr.version===1 && (lr.status==='DRAFT'||lr.status==='PUBLISHED'),'Lesson mismatch '+r.nodeId);
   check(lr.status==='PUBLISHED'?lesson.currentRevisionId===lr.id:lesson.currentRevisionId===null,'Lesson pointer mismatch '+r.nodeId);
   check(r.decision==='REUSE'||lr.status==='DRAFT','Unexpected published import '+r.nodeId);
   activities.push({nodeId:node.id,legacyNodeId:r.nodeId,stableKey:'lesson',type:'LESSON',title:lr.title,displayOrder:1,isRequired:true,lessonRevisionId:lr.id,quizRevisionId:null});
   let quizStatus:string|null=null;
   if(r.quizRevisionId && r.quizId){
    const q=await tx.quiz.findUnique({where:{id:r.quizId}});
    const qr=await tx.quizRevision.findUnique({where:{id:r.quizRevisionId}});
    check(q && q.lessonId===lesson.id && q.status==='DRAFT' && q.currentRevisionId===null && qr && qr.quizId===q.id && qr.version===1 && qr.status==='DRAFT','Quiz mismatch '+r.nodeId);
    check(await tx.revisionQuestion.count({where:{quizRevisionId:qr.id}})===r.questionCount,'Question count mismatch '+r.nodeId);
    quizStatus=qr.status;
    activities.push({nodeId:node.id,legacyNodeId:r.nodeId,stableKey:'quiz',type:'QUIZ',title:qr.title,displayOrder:2,isRequired:true,lessonRevisionId:null,quizRevisionId:qr.id});
   }else check(!r.quizId&&!r.quizRevisionId&&r.questionCount===0,'Partial quiz mapping '+r.nodeId);
   blockers.push({nodeId:r.nodeId,lessonRevisionStatus:lr.status,quizRevisionStatus:quizStatus,deferredCount:r.deferredCount});
  }
  check(releases.size===23 && activities.length===126,'Activity scope mismatch');
  check(hash(activities)===hash(approved.activities) && hash(blockers)===hash(approved.blockers),'Plan changed since approval');
  const mappings: {nodeId:string; stableKey:string; activityId:string}[]=applied.mappings;
  check(mappings.length===126 && new Set(mappings.map(m=>m.activityId)).size===126 && new Set(mappings.map(m=>m.nodeId+':'+m.stableKey)).size===126,'Invalid applied mappings');
  for(const a of activities){
   const m=mappings.find(m=>m.nodeId===a.legacyNodeId && m.stableKey===a.stableKey);
   check(m && m.activityId,'Missing activity mapping '+a.legacyNodeId);
   const actual=await tx.nodeActivity.findUnique({where:{id:m.activityId}});
   check(actual && actual.nodeId===a.nodeId && actual.stableKey===a.stableKey && actual.type===a.type && actual.title===a.title && actual.displayOrder===a.displayOrder && actual.isRequired===a.isRequired && actual.lessonRevisionId===a.lessonRevisionId && actual.quizRevisionId===a.quizRevisionId && actual.config===null,'Activity mismatch '+a.legacyNodeId+':'+a.stableKey);
  }
  const progress=await tx.nodeActivityProgress.count({where:{activityId:{in:mappings.map(m=>m.activityId)}}});
  check(progress===0,'Unexpected activity progress');
  return {activities,blockers,mappings,progress};
 },{timeout:120000,isolationLevel:'Serializable'});
 const counts={...approved.counts,verifiedActivities:result.mappings.length,activityProgress:result.progress,auditIssues:0};
 const dir=join(root,'a2-4-3-3'); mkdirSync(dir,{recursive:true});
 const output=join(dir,'core-activity-audit.json');
 writeFileSync(output,JSON.stringify({version:1,mode:'READ_ONLY',databaseVerified:true,publicationBlocked:true,counts,...result},null,2));
 console.log('A2.4.3.3 READ ONLY — PASS'); console.log(JSON.stringify(counts,null,2)); console.log('Report:',output); console.log('No database writes.');
}

main().catch(e=>{console.error(e instanceof Error?e.message:'Operation failed');process.exitCode=1;}).finally(()=>db.$disconnect());
