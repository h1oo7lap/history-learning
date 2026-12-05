import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
import { ContentJsonSchema, validateQuizQuestions } from '@history-learning/shared';
const url=process.env.DATABASE_URL;
if(!url || decodeURIComponent(new URL(url).pathname)!=='/history_learning_backfill_test') throw new Error('TEST database required');
const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
const root=path.resolve(__dirname,'primary-p01');
const read=(p:string)=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const canon=(x:any):string=>JSON.stringify(x,(_k,v)=>v && typeof v==='object' && !Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const normalize=(qs:any[])=>qs.map(q=>({content:q.content,type:q.type,points:q.points,explanation:q.explanation,displayOrder:q.displayOrder,answers:q.answers.map((a:any)=>({content:a.content,isCorrect:a.isCorrect,displayOrder:a.displayOrder})).sort((a:any,b:any)=>a.displayOrder-b.displayOrder)})).sort((a,b)=>a.displayOrder-b.displayOrder);
async function main(){
 const files=fs.readdirSync(path.join(root,'lessons')).filter(f=>f.endsWith('.json')).sort();
 if(files.length!==30) throw new Error('Expected 30 lessons');
 const errors:string[]=[]; let questions=0, revisionQuestions=0, passed=0;
 for(const f of files){
  const l=read('lessons/'+f), q=read('quizzes/'+f); const before=errors.length;
  const check=(ok:unknown,msg:string)=>{if(!ok)errors.push(l.slug+': '+msg);};
  const row=await prisma.lesson.findUnique({where:{slug:l.slug},include:{grade:true,revisions:true,quiz:{include:{questions:{include:{answers:true}},revisions:{include:{questions:{include:{answers:true}}}}}}}});
  if(!row){check(false,'missing lesson');continue;}
  check(row.grade.code===l.grade,'grade'); check(row.status==='DRAFT' && row.currentRevisionId===null,'lesson draft/current pointer');
  check(row.title===l.title && row.summary===l.summary,'lesson metadata');
  check(canon(row.contentJson)===canon(ContentJsonSchema.parse({version:1,blocks:l.blocks})),'lesson content');
  check(row.revisions.length===1,'lesson revision count');
  const lr=row.revisions[0]; check(lr && lr.status==='DRAFT' && lr.publishedAt===null && lr.lessonId===row.id && lr.title===row.title && lr.content===row.content && canon(lr.contentJson)===canon(row.contentJson) && !!lr.contentHash,'lesson revision snapshot');
  const quiz=row.quiz; if(!quiz){check(false,'missing quiz');continue;}
  check(quiz.status==='DRAFT' && quiz.currentRevisionId===null,'quiz draft/current pointer');
  check(quiz.title===q.title && quiz.passScore===q.passScore && quiz.timeLimit===q.timeLimit,'quiz metadata');
  questions+=quiz.questions.length; check(quiz.questions.length===4,'question count');
  check(validateQuizQuestions(q.questions).success,'source quiz validation');
  check(canon(normalize(quiz.questions))===canon(normalize(q.questions)),'question/answer snapshot');
  check(quiz.revisions.length===1,'quiz revision count'); const qr=quiz.revisions[0];
  if(qr){revisionQuestions+=qr.questions.length;check(qr.status==='DRAFT' && qr.publishedAt===null && qr.quizId===quiz.id && qr.title===quiz.title && qr.passScore===quiz.passScore && qr.timeLimit===quiz.timeLimit,'quiz revision metadata');check(canon(normalize(qr.questions))===canon(normalize(quiz.questions)),'revision question/answer snapshot');}
  if(errors.length===before){passed++;console.log('PASS '+l.slug);}
 }
 const kb=read('historical-knowledge-base.json'); const facts=kb.reduce((n:number,k:any)=>n+k.facts.length,0);
 if(kb.length!==30 || facts!==90 || !files.every(f=>{const l=read('lessons/'+f);return kb.filter((k:any)=>k.lessonSlug===l.slug && k.gradeCode===l.grade && k.status==='DRAFT').length===1;}))errors.push('KB manifest mismatch');
 if(questions!==120 || revisionQuestions!==120)errors.push('Expected 120 questions in each layer');
 console.log(JSON.stringify({database:'history_learning_backfill_test',passed,expected:30,questions,revisionQuestions,kbFacts:facts,kbMode:'OFFLINE_DRAFT',errors,result:errors.length?'FAIL':'PASS'},null,2));
 if(errors.length)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>prisma.$disconnect());
