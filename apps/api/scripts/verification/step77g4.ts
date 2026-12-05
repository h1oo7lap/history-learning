import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-g4-[a-f0-9]{32}$/.test(tag));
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
 for(const n of [1,2,3]){
 const q=id(`q-${v}-${n}`);
 await tx.revisionQuestion.create({data:{id:q,quizRevisionId:revision,content:`Fixture ${v} question ${n}`,type:'SINGLE_CHOICE',displayOrder:n}});
 await tx.revisionAnswer.createMany({data:[{id:q+'-a',revisionQuestionId:q,content:'Correct option',isCorrect:true,displayOrder:1},{id:q+'-b',revisionQuestionId:q,content:'Wrong option',displayOrder:2}]});
 }
 await tx.quizRevision.update({where:{id:revision},data:{status:'PUBLISHED',publishedAt:new Date()}});
 }
 await tx.quiz.update({where:{id:id('quiz')},data:{currentRevisionId:id('revision-2')}});
 await tx.lessonRevision.create({data:{id:id('lr'),lessonId:id('lesson'),version:1,title:'E2E Lesson',content:'<p>Fixture</p>',contentHash:'fixture'}});
 await tx.lessonRevision.update({where:{id:id('lr')},data:{status:'PUBLISHED',publishedAt:new Date()}});
 await tx.lesson.update({where:{id:id('lesson')},data:{currentRevisionId:id('lr')}});
 await tx.campaign.create({data:{id:id('campaign'),slug:id('campaign'),gradeId:id('grade')}});
 await tx.campaignRelease.create({data:{id:id('release'),campaignId:id('campaign'),version:1,title:'E2E Campaign Quiz'}});
 await tx.campaignNodeIdentity.create({data:{id:id('identity'),campaignId:id('campaign'),stableKey:'a'}});
 await tx.campaignNode.create({data:{id:id('node'),campaignId:id('campaign'),releaseId:id('release'),identityId:id('identity'),title:'E2E Node',displayOrder:1}});
 await tx.nodeActivity.create({data:{id:id('la'),nodeId:id('node'),stableKey:'lesson',type:'LESSON',title:'Lesson',displayOrder:1,isRequired:true,lessonRevisionId:id('lr')}});
 await tx.nodeActivity.create({data:{id:id('qa'),nodeId:id('node'),stableKey:'quiz',type:'QUIZ',title:'Quiz',displayOrder:2,isRequired:true,quizRevisionId:id('revision-1')}});
 await tx.rewardPolicy.create({data:{releaseId:id('release'),nodeId:id('node'),scope:'NODE',expAmount:30}});
 await tx.rewardPolicy.create({data:{releaseId:id('release'),scope:'CAMPAIGN',expAmount:100}});
 await publishDraftRelease(tx,id('release'));
 }); console.log('FIXTURE PUBLISHED',tag);
 }else if(process.argv[2]==='audit'){
 const users=await db.user.findMany({where:{gradeId:id('grade')}});assert.equal(users.length,6);
 const attempts=await db.quizAttempt.findMany({where:{quizId:id('quiz')},include:{revisionAnswers:true}});assert.equal(attempts.length,6);
 for(const a of attempts){assert.equal(a.quizRevisionId,id('revision-1'));assert(a.submittedAt);assert.equal(a.correctAnswers,3);assert.equal(a.totalQuestions,3);assert.equal(a.passed,true);assert.equal(a.revisionAnswers.length,3);assert(a.revisionAnswers.every(x=>x.isCorrect));}
 for(const u of users){const e=await db.campaignEnrollment.findFirstOrThrow({where:{userId:u.id,releaseId:id('release')}});assert.equal(e.status,'COMPLETED');const p=await db.nodeProgress.findFirstOrThrow({where:{userId:u.id,nodeId:id('node')}});assert.equal(p.status,'COMPLETED');const evidence=await db.nodeActivityProgress.findMany({where:{nodeProgressId:p.id}});assert.equal(evidence.length,2);assert(evidence.every(x=>x.status==='COMPLETED'));assert.equal(evidence.find(x=>x.activityId===id('qa'))?.quizAttemptId,attempts.find(a=>a.userId===u.id)?.id);const grants=await db.rewardGrant.findMany({where:{userId:u.id,campaignId:id('campaign')}});assert.equal(grants.length,2);assert.equal(grants.reduce((n,g)=>n+g.grantedExp,0),130);}
 console.log('SCOPED QUIZ AUDIT PASS',attempts.length);
 }else throw Error('Invalid mode');
}
main().finally(()=>db.$disconnect()).catch(e=>{console.error(e);process.exitCode=1;});
