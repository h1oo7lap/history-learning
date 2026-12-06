import 'dotenv/config';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client.js';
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
if(!url||new URL(url).pathname!=='/history_learning'||process.argv.includes('--apply'))throw new Error('READ ONLY; expected history_learning');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
async function main(){
check(review.mode==='READ_ONLY'&&review.rows.length===13&&review.issues.length===0&&applied.mappings.length===60,'Unexpected input');
const rows=await db.$transaction(async tx=>{
await tx.$executeRaw`SET TRANSACTION READ ONLY`;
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
return result;
},{timeout:120000});
const counts={nodes:rows.length,reuse:rows.filter(r=>r.decision==='REUSE').length,create:rows.filter(r=>r.decision==='CREATE').length,quizzes:rows.filter(r=>r.createQuiz).length,questions:rows.reduce((a,r)=>a+r.questions,0)};
check(counts.nodes===13&&counts.reuse===5&&counts.create===8&&counts.quizzes===9&&counts.questions===9&&new Set(rows.map(r=>r.nodeId)).size===13,'Scope mismatch');
const path=join(dir,'held-import-plan.json');writeFileSync(path,JSON.stringify({mode:'READ_ONLY',counts,rows},null,2));console.log(JSON.stringify(counts,null,2));console.log('Report: '+path+'\nNo database writes.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
