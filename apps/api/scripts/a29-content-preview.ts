import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { marked } from 'marked';
import { ContentJsonSchema } from '@history-learning/shared';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { Prisma } from '../src/generated/prisma/client';
const mode = process.argv[2];
assert(mode === 'plan' || mode === 'apply', 'Use plan or apply');
assert(process.env.HL_E2E_ALLOW_TEST === 'YES');
assert(mode !== 'apply' || process.env.HL_CONTENT_PREVIEW === 'YES', 'Preview content requires explicit acknowledgement');
const url = process.env.DATABASE_URL!;
const db = new PrismaService({getOrThrow: () => url} as any);
const slugs = ["dinh-bo-linh-dep-loan-12-su-quan", "hao-khi-dong-a-ba-lan-dai-thang-nguyen-mong", "chien-dich-dien-bien-phu-1954", "thoi-dai-cac-vua-hung-dung-nuoc", "khoi-nghia-lam-son-va-binh-ngo-dai-cao", "quang-trung-va-dai-thang-ngoc-hoi-dong-da"];
const read = (kind: string, slug: string) => JSON.parse(readFileSync(resolve(__dirname,'../prisma/seed',kind,slug+'.json'),'utf8'));
async function main() {
 await db.onModuleInit();
 await db.$transaction(async tx => {
 if(mode === 'plan') await tx.$executeRaw`SET TRANSACTION READ ONLY`;
 for(const slug of slugs) {
 const l = read('lessons',slug), q = read('a29-preview-quizzes',slug);
 for (const b of l.blocks) b.text = b.text.replace(/<br\s*\/?\s*>/gi, '\n');
 assert.equal(l.slug,slug); assert.equal(l.status,'PUBLISHED'); assert.equal(q.status,'PUBLISHED');
 const blocks = ContentJsonSchema.parse({version:1,blocks:l.blocks});
 assert(l.blocks.every((b:any)=>b.type==='text' && typeof b.text==='string' && !/<[^>]+>/.test(b.text)));
 const content = (await Promise.all(l.blocks.map((b:any)=>marked.parse(b.text,{breaks:true,gfm:true})))).join('\n\n');
 assert(content.length>200); assert(q.questions.length>0); assert(q.passScore>=0 && q.passScore<=100);
 for(const x of q.questions){assert(['SINGLE_CHOICE','MULTIPLE_CHOICE','TRUE_FALSE'].includes(x.type));assert(x.content && x.points>0 && x.answers.length>=2);assert(x.answers.every((a:any)=>typeof a.isCorrect==='boolean' && a.content));const c=x.answers.filter((a:any)=>a.isCorrect).length;assert(c>0 && c<x.answers.length);if(x.type!=='MULTIPLE_CHOICE')assert.equal(c,1);}
 const grade = await tx.grade.findUniqueOrThrow({where:{code:l.grade}});
 const existing = await tx.lesson.findUnique({where:{slug},include:{currentRevision:true,quiz:{include:{currentRevision:true}}}});
 if(existing){assert(existing.status==='PUBLISHED' && existing.currentRevision?.status==='PUBLISHED' && existing.quiz?.currentRevision?.status==='PUBLISHED','Existing slug conflict: '+slug);console.log('EXISTING PUBLISHED (untouched)',slug);continue;}
 const topics = await Promise.all(l.topics.map(async (slug:string)=>({topicId:(await tx.topic.findUniqueOrThrow({where:{slug}})).id})));
 const periods = await Promise.all(l.periods.map(async (slug:string)=>({periodId:(await tx.historicalPeriod.findUniqueOrThrow({where:{slug}})).id})));
 const characters = await Promise.all(l.characters.map(async (c:any)=>({characterId:(await tx.historicalCharacter.findUniqueOrThrow({where:{slug:c.slug}})).id,role:c.role})));
 const events = await Promise.all(l.events.map(async (slug:string)=>({eventId:(await tx.historicalEvent.findUniqueOrThrow({where:{slug}})).id})));
 console.log(mode==='plan'?'WOULD CREATE':'CREATING',slug,grade.code,q.questions.length);
 if(mode==='plan')continue;
 const meta = {title:l.title,summary:l.summary,content,contentJson:blocks as Prisma.InputJsonValue,difficulty:l.difficulty,estimatedTime:l.estimatedTime};
 const links = {topics:{create:topics},periods:{create:periods},characters:{create:characters},events:{create:events}};
 const lesson = await tx.lesson.create({data:{...meta,...links,slug,gradeId:grade.id,displayOrder:l.displayOrder,status:'PUBLISHED'}});
 const lr = await tx.lessonRevision.create({data:{...meta,...links,lessonId:lesson.id,version:1,contentHash:createHash('sha256').update(content).digest('hex')}});
 await tx.lessonRevision.update({where:{id:lr.id},data:{status:'PUBLISHED',publishedAt:new Date()}});
 await tx.lesson.update({where:{id:lesson.id},data:{currentRevisionId:lr.id}});
 const qm = {title:q.title,description:q.description,timeLimit:q.timeLimit,passScore:q.passScore};
 const quiz = await tx.quiz.create({data:{...qm,lessonId:lesson.id,status:'PUBLISHED'}});
 const qr = await tx.quizRevision.create({data:{...qm,quizId:quiz.id,version:1}});
 for(const x of q.questions){const question = await tx.revisionQuestion.create({data:{quizRevisionId:qr.id,content:x.content,type:x.type,points:x.points,explanation:x.explanation,displayOrder:x.displayOrder}});await tx.revisionAnswer.createMany({data:x.answers.map((a:any)=>({revisionQuestionId:question.id,content:a.content,isCorrect:a.isCorrect,displayOrder:a.displayOrder}))});}
 await tx.quizRevision.update({where:{id:qr.id},data:{status:'PUBLISHED',publishedAt:new Date()}});
 await tx.quiz.update({where:{id:quiz.id},data:{currentRevisionId:qr.id}});
 }
 },{timeout:60000});
 console.log('A29B1 '+mode.toUpperCase()+' PASS');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
