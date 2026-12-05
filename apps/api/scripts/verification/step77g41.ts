import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-g41-[a-f0-9]{32}$/.test(tag));
const db = new PrismaService({getOrThrow: () => url} as any);
const id = (suffix: string) => `${tag}-${suffix}`;
async function main() {
 await db.$connect();
 const identity = await db.$queryRaw<Array<{db:string; usr:string}>>`SELECT current_database()::text AS db, current_user::text AS usr`;
 assert.deepEqual(identity, [{db:'history_learning_test',usr:'history'}]);
 const migrations = await db.$queryRaw<Array<{applied:number;unfinished:number}>>`SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int AS applied, count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int AS unfinished FROM "_prisma_migrations"`;
 assert.deepEqual(migrations,[{applied:15,unfinished:0}]);
 if(process.argv[2]==='create') {
 await db.$transaction(async tx=>{
 await tx.educationLevel.create({data:{id:id('level'),code:id('level'),name:'E2E Level'}});
 await tx.grade.create({data:{id:id('grade'),code:id('grade'),name:'E2E Grade',educationLevelId:id('level')}});
 await tx.lesson.create({data:{id:id('lesson'),slug:id('lesson'),title:'E2E Lesson',content:'<p>Fixture</p>',gradeId:id('grade'),status:'PUBLISHED'}});
 await tx.quiz.create({data:{id:id('quiz'),lessonId:id('lesson'),title:'E2E Quiz',status:'PUBLISHED',timeLimit:600}});
 for(const v of [1,2]){
 const revision=id('revision-'+v);
 await tx.quizRevision.create({data:{id:revision,quizId:id('quiz'),version:v,title:'E2E Quiz '+v,timeLimit:600}});
 for(const n of (v===1?[1,2]:[1,2,3])){
 const q=id(`q-${v}-${n}`);
 await tx.revisionQuestion.create({data:{id:q,quizRevisionId:revision,content:`Fixture ${v} question ${n}`,type:'SINGLE_CHOICE',displayOrder:n}});
 await tx.revisionAnswer.createMany({data:[{id:q+'-a',revisionQuestionId:q,content:'Correct option',isCorrect:true,displayOrder:1},{id:q+'-b',revisionQuestionId:q,content:'Wrong option',displayOrder:2}]});
 }
 await tx.quizRevision.update({where:{id:revision},data:{status:'PUBLISHED',publishedAt:new Date()}});
 }
 await tx.quiz.update({where:{id:id('quiz')},data:{currentRevisionId:id('revision-2')}});
 await tx.lesson.create({data:{id:id('legacy-lesson'),slug:id('legacy-lesson'),title:'Legacy Lesson',content:'<p>Fixture</p>',gradeId:id('grade'),status:'PUBLISHED'}});
 await tx.quiz.create({data:{id:id('legacy-quiz'),lessonId:id('legacy-lesson'),title:'Legacy Quiz',status:'PUBLISHED'}});
 await tx.question.create({data:{id:id('legacy-q'),quizId:id('legacy-quiz'),content:'Legacy question',type:'SINGLE_CHOICE'}});
 }); console.log('FIXTURE PUBLISHED',tag);
 }else if(process.argv[2]==='audit'){
 const users=await db.user.findMany({where:{gradeId:id('grade')}});assert.equal(users.length,6);
 assert.equal(await db.quizAttempt.count({where:{userId:{in:users.map(u=>u.id)}}}),0);
 assert.equal(await db.lessonProgress.count({where:{userId:{in:users.map(u=>u.id)}}}),0);
 console.log('SCOPED COUNT AUDIT PASS');
 }else throw Error('Invalid mode');
}
main().finally(()=>db.$disconnect()).catch(e=>{console.error(e);process.exitCode=1;});
