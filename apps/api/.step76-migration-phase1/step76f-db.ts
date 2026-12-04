import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../src/common/prisma/prisma.service';
const url=process.env.STAGE27_DISPOSABLE_DATABASE_URL!;
const u=new URL(url);
assert(process.env.STAGE27_ALLOW_DISPOSABLE_TEST==='YES' && u.protocol==='postgresql:' && u.hostname==='localhost' && u.port==='55427' && u.pathname==='/history_stage27_test' && u.username==='stage27');
const db=new PrismaService({getOrThrow:()=>url} as any);
const prefix='s76f_'+randomUUID();
const id=(s:string)=>prefix+'_'+s;
const rollback=new Error('EXPECTED_ROLLBACK');
async function main(){
 await db.$connect();
 const identity=await db.$queryRaw<any[]>`SELECT current_database() AS db,current_user AS usr`;
 assert.deepEqual(identity[0],{db:'history_stage27_test',usr:'stage27'});
 const migrations=await db.$queryRaw<any[]>`SELECT count(*)::int AS n FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
 assert.equal(migrations[0].n,15);
 let checks=0;
 try {await db.$transaction(async t=>{
 const run=(sql:string,...args:any[])=>t.$executeRawUnsafe(sql,...args);
 async function blocked(label:string,sql:string,...args:any[]){
  await run('SAVEPOINT guard_check');
  let err:any;
  try {await run(sql,...args);}catch(e){err=e;}
  await run('ROLLBACK TO SAVEPOINT guard_check');await run('RELEASE SAVEPOINT guard_check');
  const message = String(err?.message ?? '');
  const direct = String(err?.meta?.code ?? '') === '23514' && String(err?.meta?.message ?? message).includes('HL_REVISION_IMMUTABLE');
  const wrapped = /Raw query failed\. Code: `23514`\. Message: `HL_REVISION_IMMUTABLE`/.test(message);
  assert(err && (direct || wrapped), label+': '+(message || 'unexpected success'));
  checks++;console.log('PASS',label);
 }
 async function allowed(label:string,sql:string,...args:any[]){assert.equal(await run(sql,...args),1,label);checks++;console.log('PASS',label);}
 const level=await t.educationLevel.create({data:{id:id('level'),code:id('level'),name:'Guard test'}});
 const grade=await t.grade.create({data:{id:id('grade'),educationLevelId:level.id,code:id('grade'),name:'Guard test'}});
 const lesson=await t.lesson.create({data:{id:id('lesson'),gradeId:grade.id,slug:id('lesson'),title:'Guard test',content:'Test',status:'DRAFT'}});
 const quiz=await t.quiz.create({data:{id:id('quiz'),lessonId:lesson.id,title:'Guard test',status:'DRAFT'}});
 for(const [suffix,version] of [['p',1],['d',2]] as const){
 await t.lessonRevision.create({data:{id:id('l'+suffix),lessonId:lesson.id,version,title:'Test',content:'Test',contentHash:'a'.repeat(64)}});
 await t.quizRevision.create({data:{id:id('q'+suffix),quizId:quiz.id,version,title:'Test'}});
 await t.revisionQuestion.create({data:{id:id('question'+suffix),quizRevisionId:id('q'+suffix),content:'Test',type:'SINGLE_CHOICE'}});
 await t.revisionAnswer.create({data:{id:id('answer'+suffix),revisionQuestionId:id('question'+suffix),content:'Test'}});
 }
 const topic=await t.topic.create({data:{id:id('topic'),name:'Test',slug:id('topic')}});
 const period=await t.historicalPeriod.create({data:{id:id('period'),name:'Test',slug:id('period')}});
 const character=await t.historicalCharacter.create({data:{id:id('character'),name:'Test',slug:id('character')}});
 const event=await t.historicalEvent.create({data:{id:id('event'),name:'Test',slug:id('event')}});
 const rels=[['lesson_revision_topics','topicId',topic.id],['lesson_revision_periods','periodId',period.id],['lesson_revision_characters','characterId',character.id],['lesson_revision_events','eventId',event.id]];
 for(const [table,col,value] of rels) await run(`INSERT INTO ${table} ("lessonRevisionId","${col}") VALUES ($1,$2)`,id('lp'),value);
 await t.lessonRevisionMedia.create({data:{id:id('media'),lessonRevisionId:id('lp'),type:'IMAGE',url:'https://example.invalid/test'}});
 for(const [table,p,d] of [['lesson_revisions','lp','ld'],['quiz_revisions','qp','qd']]){
 await allowed(table+' draft update',`UPDATE ${table} SET title='Edited' WHERE id=$1`,id(d));
 await allowed(table+' publish',`UPDATE ${table} SET status='PUBLISHED',"publishedAt"=now() WHERE id=$1`,id(p));
 await blocked(table+' published update',`UPDATE ${table} SET title='Changed' WHERE id=$1`,id(p));
 await blocked(table+' published delete',`DELETE FROM ${table} WHERE id=$1`,id(p));
 await blocked(table+' revert',`UPDATE ${table} SET status='DRAFT' WHERE id=$1`,id(p));
 }
 await allowed('draft question update','UPDATE revision_questions SET content=\'Edited\' WHERE id=$1',id('questiond'));
 await allowed('draft answer update','UPDATE revision_answers SET content=\'Edited\' WHERE id=$1',id('answerd'));
 for(const [table,field,p,d,parentP,parentD] of [['revision_questions','quizRevisionId','questionp','questiond','qp','qd'],['revision_answers','revisionQuestionId','answerp','answerd','questionp','questiond']]){
 await blocked(table+' update',`UPDATE ${table} SET content='Changed' WHERE id=$1`,id(p));
 await blocked(table+' delete',`DELETE FROM ${table} WHERE id=$1`,id(p));
 await blocked(table+' move out',`UPDATE ${table} SET "${field}"=$1 WHERE id=$2`,id(parentD),id(p));
 await blocked(table+' move in',`UPDATE ${table} SET "${field}"=$1 WHERE id=$2`,id(parentP),id(d));
 }
 await blocked('question insert','INSERT INTO revision_questions (id,"quizRevisionId",content,type,points,"displayOrder") VALUES ($1,$2,\'Test\',\'SINGLE_CHOICE\',1,0)',id('newq'),id('qp'));
 await blocked('answer insert','INSERT INTO revision_answers (id,"revisionQuestionId",content,"isCorrect","displayOrder") VALUES ($1,$2,\'Test\',false,0)',id('newa'),id('questionp'));
 for(const [table,col,value] of rels){
 await blocked(table+' insert',`INSERT INTO ${table} ("lessonRevisionId","${col}") VALUES ($1,$2)`,id('lp'),value);
 await blocked(table+' delete',`DELETE FROM ${table} WHERE "lessonRevisionId"=$1`,id('lp'));
 await blocked(table+' move',`UPDATE ${table} SET "lessonRevisionId"=$1 WHERE "lessonRevisionId"=$2`,id('ld'),id('lp'));
 }
 await blocked('media insert','INSERT INTO lesson_revision_media (id,"lessonRevisionId",type,url,"displayOrder") VALUES ($1,$2,\'IMAGE\',\'test\',0)',id('newmedia'),id('lp'));
 await blocked('media update','UPDATE lesson_revision_media SET url=\'changed\' WHERE id=$1',id('media'));
 await blocked('media delete','DELETE FROM lesson_revision_media WHERE id=$1',id('media'));
 await allowed('published chunk insert','INSERT INTO lesson_revision_chunks (id,"lessonRevisionId","chunkIndex",content,"contentHash","embeddingModel","createdAt") VALUES ($1,$2,0,\'Test\', $3,\'test\',now())',id('chunk'),id('lp'),'a'.repeat(64));
 await allowed('published chunk update','UPDATE lesson_revision_chunks SET "embeddingModel"=\'test2\' WHERE id=$1',id('chunk'));
 await allowed('published chunk delete','DELETE FROM lesson_revision_chunks WHERE id=$1',id('chunk'));
 throw rollback;
 },{timeout:60000});}catch(e){if(e!==rollback)throw e;}
 assert.equal(await db.lesson.count({where:{id:id('lesson')}}),0);
 assert.equal(checks,40,'Extended guard check count');
 console.log('TRANSACTION ROLLBACK PASS; CHECKS:',checks);
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
