/** A2.4.2b.2.1: read-only database planning. No apply mode. */
import 'dotenv/config';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { ContentJsonSchema, validateQuizQuestions } from '@history-learning/shared';
const root = join(process.cwd(), 'prisma', 'seed');
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const preview = read(join(root,'reports','a2-4-2b-1','conversion-preview.json'));
const slug = (id: string) => id.toLowerCase().replace(/_/g,'-');
const assert = (ok: unknown, msg: string) => { if (!ok) throw new Error(msg); };
const files = ['primary_data.json','secondary_data.json','highschool_data.json'];
const sources = files.flatMap(file => { const d = read(join(root,'data',file)); return d.nodes.map((n: any) => ({file,n,grade:d.campaigns.find((c:any)=>c._id===n.campaign_id)?.grade})); });
// Candidate IDs from the reviewed A2.4.1 report; additionally check live exact titles.
const review = new Set<string>(["NODE_TH_02_01", "NODE_TH_02_04", "NODE_TH_03_04", "NODE_VL_01", "NODE_AL_02", "NODE_BT_04", "NODE_LY_01", "NODE_LY_02", "NODE_TRAN_03", "NODE_TC_02", "NODE_TS_03", "NODE_DBP_03", "NODE_DBP_TK_04"]);
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
if (new URL(url).pathname !== '/history_learning') throw new Error('Unexpected database name');
if (process.argv.includes('--apply')) throw new Error('This script has no APPLY mode');
const client = new PrismaClient({adapter:new PrismaPg({connectionString:url})});
async function main() {
  assert(preview.version===1 && preview.mode==='READ_ONLY' && preview.nodes.length===73 && sources.length===73,'Unexpected preview/source count');
  assert(new Set(preview.nodes.map((n:any)=>n.nodeId)).size===73,'Duplicate preview node');
  const rows = await client.$transaction(async tx => {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    const lessons = await tx.lesson.findMany({select:{id:true,slug:true,title:true,status:true,gradeId:true,currentRevisionId:true}});
    const campaigns = await tx.campaign.findMany({where:{slug:{in:[...new Set<string>(sources.map((s:any)=>'official-'+slug(s.n.campaign_id)))]}},include:{grade:true,releases:{include:{nodes:{include:{identity:true,activities:{select:{id:true}}}}}}}});
    assert(campaigns.length===23,'Expected 23 official campaigns');
    return preview.nodes.map((p:any)=>{
      const s = sources.find((x:any)=>x.n._id===p.nodeId);
      assert(s && hash(s.n)===p.sourceHash && s.file===p.sourceFile && s.grade===p.grade && s.n.title===p.title && s.n.campaign_id===p.campaignId,'Source mismatch '+p.nodeId);
      assert(p.proposedSlug==='legacy-node-'+slug(p.nodeId),'Slug mismatch '+p.nodeId);
      assert(p.lesson.valid && ContentJsonSchema.safeParse(p.lesson.contentJson).success && hash(p.lesson.contentJson)===p.lesson.contentHash,'Invalid lesson '+p.nodeId);
      assert(Boolean(p.quiz)===Boolean(s.n.quiz) && (!p.quiz || (p.quiz.valid && validateQuizQuestions(p.quiz.questions).success)),'Invalid quiz '+p.nodeId);
      const c = campaigns.find(c=>c.slug==='official-'+slug(p.campaignId));
      if (!c || c.grade.code!==`GRADE_${p.grade}` || c.releases.length!==1 || c.releases[0].version!==1 || c.releases[0].status!=='DRAFT') throw new Error('Campaign mismatch '+p.nodeId);
      const n = c.releases[0].nodes.find(n=>n.identity.stableKey===p.nodeId);
      if (!n || n.title!==p.title || n.activities.length) throw new Error('Node mismatch or existing activities '+p.nodeId);
      const existing = lessons.find(l=>l.slug===p.proposedSlug);
      const exact = lessons.filter(l=>l.gradeId===c.gradeId && l.title.trim().normalize('NFC').toLowerCase()===p.title.trim().normalize('NFC').toLowerCase());
      const decision = existing?'HOLD_EXISTING_SLUG':review.has(p.nodeId)||exact.length?'HOLD_MANUAL_REVIEW':'PROPOSE_CREATE_DRAFT';
      return {nodeId:p.nodeId,campaignId:p.campaignId,grade:p.grade,gradeId:c.gradeId,nodeDbId:n.id,identityId:n.identityId,releaseId:n.releaseId,title:p.title,slug:p.proposedSlug,decision,existingSlugId:existing?.id??null,exactTitleCandidates:exact,sourceHash:p.sourceHash,previewContentHash:p.lesson.contentHash,quiz:!!p.quiz,questions:p.quiz?.questions.length??0,deferred:p.deferredBlocks.length,warnings:p.warnings};
    });
  },{timeout:60000});
  const proposed=rows.filter((r:any)=>r.decision==='PROPOSE_CREATE_DRAFT');
  const counts={nodes:rows.length,proposedLessons:proposed.length,proposedQuizzes:proposed.filter((r:any)=>r.quiz).length,proposedQuestions:proposed.reduce((a:number,r:any)=>a+r.questions,0),held:rows.length-proposed.length};
  const dir=join(root,'reports','a2-4-2b-2'); mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'import-plan.json'),JSON.stringify({mode:'READ_ONLY',counts,rows},null,2));
  const keys=['nodeId','grade','title','slug','decision','quiz','questions','deferred'] as const;
  const csv=(v:unknown)=>'"'+String(v??'').replace(/"/g,'""')+'"';
  writeFileSync(join(dir,'import-plan.csv'),'\uFEFF'+[keys.join(','),...rows.map((r:any)=>keys.map(k=>csv(r[k])).join(','))].join('\r\n'));
  console.log('A2.4.2b.2.1 READ ONLY — history_learning'); console.log(JSON.stringify(counts,null,2)); console.log('Reports: '+dir); console.log('No database writes. All proposed records require review.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>client.$disconnect());
