import 'dotenv/config';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient,Prisma} from '../../src/generated/prisma/client.js';
import {ContentJsonSchema,validateQuizQuestions} from '@history-learning/shared';
const root=join(process.cwd(),'prisma','seed');
const dir=join(root,'reports','a2-4-2b-2-3');
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
function check(v:unknown,m:string){if(!v)throw new Error(m);}
const review=read(join(dir,'held-review.json'));
const old=read(join(root,'reports','a2-4-2b-2','import-plan.json'));
const applied=read(join(root,'reports','a2-4-2b-2','import-applied.json'));
const reuse:Record<string,string>={NODE_TH_02_01:'khoi-nghia-hai-ba-trung-lop-4',NODE_TH_02_04:'chien-thang-bach-dang-nam-938',NODE_VL_01:'thoi-dai-cac-vua-hung-dung-nuoc',NODE_TRAN_03:'hao-khi-dong-a-ba-lan-dai-thang-nguyen-mong',NODE_DBP_03:'chien-dich-dien-bien-phu-1954'};
const url=process.env.DATABASE_URL;
if(!url||new URL(url).pathname!=='/history_learning')throw new Error('Expected history_learning');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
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


const apply=process.argv.includes('--apply');
const approved=read(join(dir,'held-import-plan.json'));
check(hash(approved)==='19051ff493dd456b8eb60828ed0579a9567dced64606f00396e14e9f9b3e3dfa','Approved plan changed');
async function main(){
check(!apply||!existsSync(join(dir,'held-import-applied.json')),'Already applied');
check(review.mode==='READ_ONLY'&&review.rows.length===13&&review.issues.length===0&&applied.mappings.length===60,'Unexpected input');
const output=await db.$transaction(async tx=>{
if(!apply) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
check(await tx.lesson.count()===73&&await tx.quiz.count()===46&&await tx.nodeActivity.count()===0,'Database baseline changed');
const result=[];
for(const r of review.rows){
const p=r.preview; const prior=old.rows.find((x:any)=>x.nodeId===r.nodeId);
check(prior?.decision==='HOLD_MANUAL_REVIEW'&&prior.sourceHash===p.sourceHash,'Plan mismatch '+r.nodeId);
const source=read(join(root,'data',p.sourceFile)).nodes.find((x:any)=>x._id===r.nodeId);
check(hash(source)===p.sourceHash&&hash(r.source)===p.sourceHash,'Source changed');
check(ContentJsonSchema.safeParse(p.lesson.contentJson).success&&hash(p.lesson.contentJson)===p.lesson.contentHash,'Invalid lesson');
check(Boolean(source.quiz)===Boolean(p.quiz)&&(!p.quiz||validateQuizQuestions(p.quiz.questions).success),'Invalid quiz');
const node=await tx.campaignNode.findUnique({where:{id:prior.nodeDbId},include:{identity:true,release:true,activities:true}});
check(node&&node.identity.stableKey===r.nodeId&&node.releaseId===prior.releaseId&&node.release.status==='DRAFT'&&node.activities.length===0,'Node changed');
const target=reuse[r.nodeId];
const existing=await tx.lesson.findUnique({where:{slug:target??p.proposedSlug},include:{revisions:true,quiz:true}});
let lessonId=null,lessonRevisionId=null;
if(target){const snapshot=review.lessons.find((x:any)=>x.slug===target);if(!existing||!snapshot||existing.id!==snapshot.id||existing.gradeId!==r.gradeId||existing.revisions.length!==1)throw new Error('Reuse mismatch '+r.nodeId);
const rev=existing.revisions[0];check(rev.id===snapshot.revisions[0].id&&rev.contentHash===snapshot.revisions[0].contentHash&&rev.status===snapshot.revisions[0].status&&existing.currentRevisionId===snapshot.currentRevisionId,'Revision changed');
check(!p.quiz||!existing.quiz,'Quiz collision');lessonId=existing.id;lessonRevisionId=rev.id;
}else check(!existing,'Slug collision');
result.push({...prior,decision:target?'REUSE':'CREATE',slug:target??p.proposedSlug,lessonId,lessonRevisionId,createQuiz:!!p.quiz,questions:p.quiz?.questions.length??0,sourceHash:p.sourceHash,preview:p,publicationBlocked:true});
}
check(hash(result)===hash(approved.rows),'Live plan differs from approved plan');
const mappings=[];
for(const r of result){
 const p=r.preview;
 const cj=ContentJsonSchema.parse(p.lesson.contentJson);
 const content=cj.blocks.map((b:any)=>{check(b.type==='text','Unexpected block');return '<p>'+b.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')+'</p>';}).join('\n');
 check(content===p.lesson.contentHtmlPreview,'HTML mismatch');
 const fields={title:r.title,summary:null,content,contentJson:cj as Prisma.InputJsonValue,thumbnail:null,difficulty:'EASY' as const,estimatedTime:10};
 let lessonId:string|null=r.lessonId,lessonRevisionId:string|null=r.lessonRevisionId,quizId:string|null=null,quizRevisionId:string|null=null;
 if(apply && r.decision==='CREATE'){
 const l=await tx.lesson.create({data:{...fields,slug:r.slug,gradeId:r.gradeId,status:'DRAFT'}});lessonId=l.id;
 const rev=await tx.lessonRevision.create({data:{...fields,lessonId:l.id,version:1,status:'DRAFT',contentHash:contentHash(fields)}});lessonRevisionId=rev.id;
 }
 if(apply && r.createQuiz){
 if(!lessonId)throw new Error('Missing lesson');
 const title='Câu hỏi ôn tập: '+r.title;
 const q=await tx.quiz.create({data:{lessonId,title,status:'DRAFT',passScore:60}});quizId=q.id;
 const rev=await tx.quizRevision.create({data:{quizId:q.id,title,version:1,status:'DRAFT',passScore:60,questions:{create:p.quiz.questions.map((q:any)=>({content:q.content,type:q.type,points:q.points,explanation:q.explanation,displayOrder:q.displayOrder,answers:{create:q.answers.map((a:any)=>({content:a.content,isCorrect:a.isCorrect,displayOrder:a.displayOrder}))}}))}},include:{questions:true}});quizRevisionId=rev.id;check(rev.questions.length===r.questions,'Question count mismatch');
 }
 mappings.push({...r,lessonId,lessonRevisionId,quizId,quizRevisionId,deferredBlocks:p.deferredBlocks,originalContentBlocks:p.originalContentBlocks});
}
if(apply)check(await tx.lesson.count()===81&&await tx.quiz.count()===55&&await tx.nodeActivity.count()===0,'Final count mismatch');
return {mode:apply?'APPLIED':'DRY_RUN',counts:approved.counts,mappings};
},{timeout:120000,isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
const path=join(dir,apply?'held-import-applied.json':'held-apply-preview.json');
writeFileSync(path,JSON.stringify(output,null,2),{flag:apply?'wx':'w'});
console.log(JSON.stringify({mode:output.mode,...output.counts},null,2));console.log('Report: '+path);
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
