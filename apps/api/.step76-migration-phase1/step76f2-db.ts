import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { LessonIndexingService } from '../src/ai/lesson-indexing.service';
import { FakeEmbeddingProvider } from '../src/ai/fake-embedding.provider';
const url=process.env.STAGE27_DISPOSABLE_DATABASE_URL!;
const u=new URL(url);
assert(process.env.STAGE27_ALLOW_DISPOSABLE_TEST==='YES' && u.protocol==='postgresql:' && u.hostname==='localhost' && u.port==='55427' && u.pathname==='/history_stage27_test' && u.username==='stage27');
const db=new PrismaService({getOrThrow:()=>url} as any);
const prefix='s76c_'+randomUUID();
const a=new Client({connectionString:url}), b=new Client({connectionString:url});
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function waitBlocked(){
 for(let i=0;i<100;i++){
  const r=await a.query('SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked',[a.processID,b.processID]);
  if(r.rows[0].blocked)return;
  await sleep(50);
 }
 throw new Error('Expected actual PostgreSQL lock wait');
}
async function main(){
 await db.$connect(); await a.connect(); await b.connect();
 for(const c of [a,b]){const r=await c.query('SELECT current_database() AS db,current_user AS usr');assert.deepEqual(r.rows[0],{db:'history_stage27_test',usr:'stage27'});await c.query("SET statement_timeout='15s'");}
 const m=await a.query(`SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int AS applied,count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int AS unfinished FROM "_prisma_migrations"`);assert.deepEqual(m.rows[0],{applied:15,unfinished:0});
 const level=await db.educationLevel.create({data:{id:prefix+'_level',code:prefix,name:'Concurrency test'}});
 const grade=await db.grade.create({data:{id:prefix+'_grade',educationLevelId:level.id,code:prefix,name:'Concurrency test'}});
 const lesson=await db.lesson.create({data:{id:prefix+'_lesson',gradeId:grade.id,slug:prefix,title:'Bach Dang history',content:'<p>Ngo Quyen won the battle of Bach Dang in 938. Wooden stakes helped defend the river.</p>',status:'PUBLISHED'}});
 const quiz=await db.quiz.create({data:{id:prefix+'_quiz',lessonId:lesson.id,title:'Concurrency test',status:'DRAFT'}});
 console.log('FIXTURE PREFIX',prefix);
 for(const [i,kind,first] of [[1,'question','edit'],[2,'question','publish'],[3,'answer','edit'],[4,'answer','publish']] as const){
  const rev=await db.quizRevision.create({data:{id:prefix+'_rev'+i,quizId:quiz.id,version:i,title:'Test'}});
  const q=await db.revisionQuestion.create({data:{id:prefix+'_q'+i,quizRevisionId:rev.id,content:'Original',type:'SINGLE_CHOICE'}});
  const ans=await db.revisionAnswer.create({data:{id:prefix+'_a'+i,revisionQuestionId:q.id,content:'Original'}});
  const table=kind==='question'?'revision_questions':'revision_answers'; const target=kind==='question'?q.id:ans.id;
  const edit=`UPDATE ${table} SET content='Edited' WHERE id=$1`;
  const publish=`UPDATE quiz_revisions SET status='PUBLISHED',"publishedAt"=now() WHERE id=$1`;
  await a.query('BEGIN'); await b.query('BEGIN');
  let pending:Promise<any>|undefined;
  try{
   assert.equal((await a.query(first==='edit'?edit:publish,[first==='edit'?target:rev.id])).rowCount,1);
   pending=b.query(first==='edit'?publish:edit,[first==='edit'?rev.id:target]).then(result=>({result}),error=>({error}));
   await waitBlocked(); await a.query('COMMIT');
   const outcome=await pending;
   if(first==='edit'){assert.equal(outcome.result?.rowCount,1);await b.query('COMMIT');}
   else{assert.equal(outcome.error?.code,'23514');assert.equal(outcome.error?.message,'HL_REVISION_IMMUTABLE');await b.query('ROLLBACK');}
   const r=await a.query(`SELECT c.content,r.status::text AS status FROM ${table} c CROSS JOIN quiz_revisions r WHERE c.id=$1 AND r.id=$2`,[target,rev.id]);
   assert.deepEqual(r.rows[0],{content:first==='edit'?'Edited':'Original',status:'PUBLISHED'});
   console.log('PASS C'+i,kind,first,'actual lock wait and final state');
  }finally{await a.query('ROLLBACK');if(pending)await pending;await b.query('ROLLBACK');}
 }
 const service=new LessonIndexingService(db,new FakeEmbeddingProvider(),{get:()=>undefined} as any);
 const first=await service.reindexLesson(lesson.id);assert(first.chunkCount>0);assert.equal(first.newCount,first.chunkCount);
 const rows=await a.query('SELECT count(*)::int AS n,count(embedding)::int AS embedded FROM lesson_chunks WHERE "lessonId"=$1',[lesson.id]);assert.deepEqual(rows.rows[0],{n:first.chunkCount,embedded:first.chunkCount});console.log('PASS AI01 initial indexing',first);
 const second=await service.reindexLesson(lesson.id);assert.equal(second.chunkCount,first.chunkCount);assert.equal(second.newCount,0);assert.equal(second.skippedCount,first.chunkCount);console.log('PASS AI02 unchanged indexing',second);
 await db.lesson.update({where:{id:lesson.id},data:{status:'DRAFT'}});const third=await service.reindexLesson(lesson.id);assert.equal(third.chunkCount,0);const remaining=await a.query('SELECT count(*)::int AS n FROM lesson_chunks WHERE "lessonId"=$1',[lesson.id]);assert.equal(remaining.rows[0].n,0);console.log('PASS AI03 draft chunk removal');
 console.log('STEP76F2 PASS; FIXTURES RETAINED FOR ARCHIVE',prefix);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await Promise.allSettled([a.end(),b.end(),db.$disconnect()]);});
