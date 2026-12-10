import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { marked } from 'marked';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Prisma } from '../../src/generated/prisma/client.js';
import { ContentJsonSchema, validateQuizQuestions } from '@history-learning/shared';
import { AdminLessonRevisionsService } from '../../src/lessons/revisions/admin-lesson-revisions.service.js';
import { AdminQuizRevisionsService } from '../../src/quizzes/revisions/admin-quiz-revisions.service.js';
import type { PrismaService } from '../../src/common/prisma/prisma.service.js';
const args = process.argv.slice(2);
if (args.length !== 1 || args[0] !== '--apply-test') throw new Error('Use --apply-test');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL missing');
const db = decodeURIComponent(new URL(url).pathname.slice(1));
if (db !== 'history_learning_backfill_test') throw new Error('TEST database required; got ' + db);
const prisma = new PrismaClient({adapter: new PrismaPg({connectionString:url})});
const root = path.resolve(__dirname, 'primary-p01');
const read = (p:string) => JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
async function main() {
 const files = fs.readdirSync(path.join(root,'lessons')).filter(f=>f.endsWith('.json')).sort();
 const quizFiles = fs.readdirSync(path.join(root,'quizzes')).filter(f=>f.endsWith('.json')).sort();
 if (files.length !== 30 || JSON.stringify(files)!==JSON.stringify(quizFiles)) throw new Error('Expected 30 matching pairs');
 const kb = read('historical-knowledge-base.json');
 const grades = await prisma.grade.findMany({where:{code:{in:['GRADE_4','GRADE_5']}}});
 const prepared = await Promise.all(files.map(async f=>{
  const l=read('lessons/'+f), q=read('quizzes/'+f);
  const grade=grades.find(g=>g.code===l.grade);
  if (!grade || l.slug+'.json'!==f || !l.slug.startsWith('primary-') || l.status!=='DRAFT' || q.status!=='DRAFT') throw new Error('Invalid pair '+f);
  const blocks=ContentJsonSchema.parse({version:1,blocks:l.blocks});
  const valid=validateQuizQuestions(q.questions); if(!valid.success) throw new Error(valid.errors.join('; '));
  const content=(await Promise.all(l.blocks.filter((b:any)=>b.type==='text').map((b:any)=>marked.parse(b.text,{breaks:true,gfm:true})))).join('\n\n');
  return {l,q,grade,blocks,content};
 }));
 if(kb.length!==30 || kb.reduce((n:number,k:any)=>n+k.facts.length,0)!==90 || !prepared.every(({l})=>kb.some((k:any)=>k.lessonSlug===l.slug && k.gradeCode===l.grade && k.status==='DRAFT'))) throw new Error('KB mismatch');
 const existing=await prisma.lesson.findMany({where:{slug:{in:prepared.map(p=>p.l.slug)}},select:{slug:true}});
 if(existing.length) throw new Error('Existing slugs; no overwrite: '+existing.map(x=>x.slug).join(', '));
 const created=await prisma.$transaction(async tx=>{
  const result:{lessonId:string;quizId:string;slug:string}[]=[];
  for(const {l,q,grade,blocks,content} of prepared){
   const lesson=await tx.lesson.create({data:{slug:l.slug,title:l.title,summary:l.summary,gradeId:grade.id,content,contentJson:blocks as unknown as Prisma.InputJsonValue,difficulty:l.difficulty,estimatedTime:l.estimatedTime,displayOrder:l.displayOrder,status:'DRAFT'}});
   const quiz=await tx.quiz.create({data:{lessonId:lesson.id,title:q.title,description:q.description,timeLimit:q.timeLimit,passScore:q.passScore,status:'DRAFT',questions:{create:q.questions.map((x:any)=>({content:x.content,type:x.type,points:x.points,explanation:x.explanation,displayOrder:x.displayOrder,answers:{create:x.answers.map((a:any)=>({content:a.content,isCorrect:a.isCorrect,displayOrder:a.displayOrder}))}}))}}});
   result.push({lessonId:lesson.id,quizId:quiz.id,slug:lesson.slug});
  } return result;
 },{timeout:60000});
 const lessonService=new AdminLessonRevisionsService(prisma as unknown as PrismaService);
 const quizService=new AdminQuizRevisionsService(prisma as unknown as PrismaService);
 for(const x of created){ await lessonService.createDraft(x.lessonId); await quizService.createDraft(x.quizId); console.log('DRAFT '+x.slug); }
 console.log('Imported '+created.length+' lessons, quizzes and draft revision pairs; KB retained as offline draft.');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>prisma.$disconnect());
