import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
const url = process.env.DATABASE_URL!;
const u = new URL(url);
assert(process.env.HL_E2E_ALLOW_TEST === 'YES' && u.protocol === 'postgresql:' && u.hostname === 'localhost' && u.port === '5432' && u.pathname === '/history_learning_test' && u.username === 'history' && u.search === '?schema=public');
const tag = process.env.HL_E2E_RUN_ID!;
assert(/^hl-e2e-d1-[a-f0-9]{32}$/.test(tag));
const db = new PrismaService({getOrThrow: () => url} as any);
const id = (suffix: string) => `${tag}-${suffix}`;
async function main() {
 await db.$connect();
 const identity = await db.$queryRaw<Array<{db:string; usr:string}>>`SELECT current_database()::text AS db, current_user::text AS usr`;
 assert.deepEqual(identity, [{db:'history_learning_test',usr:'history'}]);
 const migrations = await db.$queryRaw<Array<{applied:number;unfinished:number}>>`SELECT count(*) FILTER (WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL)::int AS applied, count(*) FILTER (WHERE finished_at IS NULL AND rolled_back_at IS NULL)::int AS unfinished FROM "_prisma_migrations"`;
 assert.deepEqual(migrations,[{applied:15,unfinished:0}]);
 if(process.argv[2]==='create') {
 await db.$transaction(async tx => {
 await tx.educationLevel.create({data:{id:id('level'),code:id('level'),name:'E2E Level'}});
 await tx.grade.create({data:{id:id('grade'),code:id('grade'),name:'E2E Grade',educationLevelId:id('level')}});
 await tx.campaign.create({data:{id:id('campaign'),slug:id('campaign'),gradeId:id('grade')}});
 await tx.campaignRelease.create({data:{id:id('release'),campaignId:id('campaign'),version:1,title:'E2E Navigation Campaign'}});
 await tx.campaignNodeIdentity.create({data:{id:id('identity'),campaignId:id('campaign'),stableKey:'navigation'}});
 await tx.campaignNode.create({data:{id:id('node'),campaignId:id('campaign'),releaseId:id('release'),identityId:id('identity'),title:'E2E Navigation Node',displayOrder:1}});
 await tx.nodeActivity.create({data:{id:id('activity'),nodeId:id('node'),stableKey:'decision',type:'MINIGAME',title:'E2E Decision',displayOrder:1,isRequired:true,config:{schemaVersion:1,kind:'decision',instructions:'Choose one option',payload:{question:'E2E navigation question',options:[{id:'a',label:'Option A'},{id:'b',label:'Option B'}]},validation:{correctOptionId:'a',explanation:'Fixture answer'}}}});
 await publishDraftRelease(tx,id('release'));
 },{timeout:30000});
 console.log('FIXTURE PUBLISHED',tag);
 } else if(process.argv[2]==='audit') {
 const release=await db.campaignRelease.findUniqueOrThrow({where:{id:id('release')}}); assert.equal(release.status,'PUBLISHED');
 const users=await db.user.findMany({where:{gradeId:id('grade')},select:{id:true,email:true}});
 assert.equal(users.length,3); assert(users.every(x=>x.email.startsWith('hl-e2e-')));
 const enrollments=await db.campaignEnrollment.findMany({where:{campaignId:id('campaign')}});
 assert.equal(enrollments.length,3); assert(enrollments.every(e=>e.releaseId===id('release') && e.status==='IN_PROGRESS' && users.some(u=>u.id===e.userId)));
 const progress=await db.nodeProgress.findMany({where:{nodeId:id('node')}});
 assert.equal(progress.length,3); assert(progress.every(p=>p.status==='IN_PROGRESS' && enrollments.some(e=>e.id===p.enrollmentId && e.userId===p.userId)));
 assert.equal(await db.activityAttempt.count({where:{activityId:id('activity')}}),0);
 assert.equal(await db.rewardGrant.count({where:{campaignId:id('campaign')}}),0);
 console.log('SCOPED AUDIT PASS: 3 users, 3 enrollments, 3 node progress, 0 attempts, 0 rewards');
 } else throw Error('Expected create or audit');
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.$disconnect());
