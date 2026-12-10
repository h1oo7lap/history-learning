/** A2.4.2b.2.2: atomic draft import; default read-only. */
import 'dotenv/config';
import { readFileSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '../../src/generated/prisma/client.js';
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
const apply = process.argv.includes('--apply');
const approved = read(join(root,'reports','a2-4-2b-2','import-plan.json'));
assert(hash(approved)==='2f7faa07eabc09922ced9f0666b94136506c93f322b210c2a6d531cb11ae8b0c' && hash(preview)==='644a1878be0ab54f11ec177d08221496abcfb9ea68d2122d553d95bdf2be5d43','Reviewed input changed; STOP');
function normalizeJson(value: unknown): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.normalize('NFC');
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  if (Array.isArray(value)) return value.map(normalizeJson);
  if (value && typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const normalizedKey = key.normalize('NFC');
      if (Object.prototype.hasOwnProperty.call(output, normalizedKey)) throw new Error('Duplicate normalized JSON key');
      const item = (value as Record<string, unknown>)[key];
      if (item === undefined) throw new Error('Undefined JSON field');
      output[normalizedKey] = normalizeJson(item);
    }
    return output;
  }
  throw new Error('Unsupported JSON content');
}
function contentHash(input: {
  title: string; summary: string | null; content: string;
  contentJson: unknown; thumbnail: string | null; difficulty: string; estimatedTime: number;
}): string {
  const payload = {
    title: normalizeJson(input.title),
    summary: normalizeJson(input.summary),
    content: normalizeJson(input.content),
    contentJson: normalizeJson(input.contentJson),
    thumbnail: normalizeJson(input.thumbnail),
    difficulty: normalizeJson(input.difficulty),
    estimatedTime: normalizeJson(input.estimatedTime),
  };
  return createHash('sha256')
    .update('history.lesson-revision.content.v1\n' + JSON.stringify(payload), 'utf8')
    .digest('hex');
}


const client = new PrismaClient({adapter:new PrismaPg({connectionString:url})});
async function main() {
  assert(!apply || !existsSync(join(root,"reports","a2-4-2b-2","import-applied.json")),"Existing apply report; STOP");
  assert(preview.version===1 && preview.mode==='READ_ONLY' && preview.nodes.length===73 && sources.length===73,'Unexpected preview/source count');
  assert(new Set(preview.nodes.map((n:any)=>n.nodeId)).size===73,'Duplicate preview node');
  const result = await client.$transaction(async tx => {
    if (!apply) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    const db = await tx.$queryRaw<{name:string}[]>`SELECT current_database() AS name`;
    assert(db[0]?.name === "history_learning", "Wrong database");
    const lessons = await tx.lesson.findMany({select:{id:true,slug:true,title:true,status:true,gradeId:true,currentRevisionId:true}});
    const campaigns = await tx.campaign.findMany({where:{slug:{in:[...new Set<string>(sources.map((s:any)=>'official-'+slug(s.n.campaign_id)))]}},include:{grade:true,releases:{include:{nodes:{include:{identity:true,activities:{select:{id:true}}}}}}}});
    assert(campaigns.length===23,'Expected 23 official campaigns');
    const rows = preview.nodes.map((p:any)=>{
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
    assert(approved.mode==='READ_ONLY' && approved.rows.length===73,'Invalid approved plan');
    assert(hash(rows)===hash(approved.rows),'Live plan differs from approved plan; STOP (including previously imported slugs)');
    const proposed = rows.filter(
      (r: { decision: string }) =>
        r.decision === 'PROPOSE_CREATE_DRAFT',
    );

    assert(
      proposed.length === 60 &&
        proposed.filter(
          (r: { quiz: boolean }) => r.quiz,
        ).length === 44 &&
        proposed.reduce(
          (a: number, r: { questions: number }) =>
            a + r.questions,
          0,
        ) === 113,
      'Unexpected import scope',
    );
    const mappings=[];
    for (const r of proposed) {
      const p=preview.nodes.find((n:any)=>n.nodeId===r.nodeId);
      const cj=ContentJsonSchema.parse(p.lesson.contentJson);
      const content=cj.blocks.map((b:any)=>{
        assert(b.type==='text' && typeof b.text==='string','Unexpected block type');
        return '<p>'+b.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')+'</p>';
      }).join('\n');
      assert(content===p.lesson.contentHtmlPreview,'HTML mismatch '+r.nodeId);
      const fields={title:r.title,summary:null,content,contentJson:cj as Prisma.InputJsonValue,thumbnail:null,difficulty:'EASY' as const,estimatedTime:10};
      const digest=contentHash(fields);
      const quizTitle='Câu hỏi ôn tập: '+r.title;
      const questions=(p.quiz?.questions??[]).map((q:any)=>({content:q.content,type:q.type as 'SINGLE_CHOICE'|'TRUE_FALSE'|'MULTIPLE_CHOICE',points:q.points,explanation:q.explanation,displayOrder:q.displayOrder,answers:{create:q.answers.map((a:any)=>({content:a.content,isCorrect:a.isCorrect,displayOrder:a.displayOrder}))}}));
      let lessonId:string|null=null,lessonRevisionId:string|null=null,quizId:string|null=null,quizRevisionId:string|null=null;
      if(apply){
        const lesson=await tx.lesson.create({data:{...fields,slug:r.slug,gradeId:r.gradeId,status:'DRAFT'}});
        lessonId=lesson.id;
        const revision=await tx.lessonRevision.create({data:{...fields,lessonId,version:1,status:'DRAFT',contentHash:digest}});
        lessonRevisionId=revision.id;
        if(p.quiz){
          const quiz=await tx.quiz.create({data:{lessonId,title:quizTitle,status:'DRAFT',passScore:60}});
          quizId=quiz.id;
          const qr=await tx.quizRevision.create({data:{quizId,title:quizTitle,version:1,status:'DRAFT',passScore:60,questions:{create:questions}},include:{questions:{include:{answers:true}}}});
          quizRevisionId=qr.id;
          assert(qr.questions.length===r.questions,'Question count mismatch');
        }
      }
      mappings.push({...r,lessonId,lessonRevisionId,quizId,quizRevisionId,revisionContentHash:digest, deferredBlocks:p.deferredBlocks,originalContentBlocks:p.originalContentBlocks});
    }
    return {mode:apply?'APPLIED':'DRY_RUN',counts:approved.counts,mappings};
  },{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  const dir=join(root,'reports','a2-4-2b-2');
  mkdirSync(dir,{recursive:true});
  const path=join(dir,apply?'import-applied.json':'import-apply-preview.json');
  writeFileSync(path,JSON.stringify(result,null,2),{flag:apply?'wx':'w'});
  console.log(JSON.stringify({mode:result.mode,...result.counts},null,2));
  console.log('Report: '+path);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>client.$disconnect());
