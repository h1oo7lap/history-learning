import assert from 'node:assert/strict';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { publishDraftRelease } from '../src/campaign/campaign-release-publish';
const mode = process.argv[2];
assert(mode === 'plan' || mode === 'apply', 'Use plan or apply');
assert(process.env.HL_E2E_ALLOW_TEST === 'YES');
if (mode === 'apply') assert(process.env.HL_CONTENT_PREVIEW === 'YES');
const db = new PrismaService({getOrThrow: () => process.env.DATABASE_URL!} as any);
const groups = [
 [4,'dung-nuoc','Hành trình dựng nước và giữ nước',['van-lang-au-lac-lop-4','hai-ba-trung-lop-4-preview','chien-thang-bach-dang-nam-938']],
 [6,'coi-nguon','Khám phá cội nguồn dân tộc',['thoi-dai-cac-vua-hung-dung-nuoc']],
 [7,'dai-viet','Đại Việt qua các triều đại',['dinh-bo-linh-dep-loan-12-su-quan','ly-thai-to-va-chieu-doi-do-thang-long','hao-khi-dong-a-ba-lan-dai-thang-nguyen-mong','khoi-nghia-lam-son-va-binh-ngo-dai-cao']],
 [8,'tay-son','Hào khí Tây Sơn',['quang-trung-va-dai-thang-ngoc-hoi-dong-da']],
 [9,'dien-bien','Điện Biên Phủ – Mốc son lịch sử',['chien-dich-dien-bien-phu-1954']],
 [10,'van-minh','Khám phá văn minh Việt Nam',['van-minh-van-lang-au-lac-lop-10','van-minh-dai-viet-lop-10']],
 [12,'hien-dai','Việt Nam trong thời đại mới',['cach-mang-thang-tam-lop-12','doi-moi-lop-12']],
] as const;
async function main() {
 await db.onModuleInit();
 await db.$transaction(async tx => {
 if(mode==='plan') await tx.$executeRaw`SET TRANSACTION READ ONLY`;
 for(const [gradeNo,key,title,slugs] of groups){
 const grade=await tx.grade.findUniqueOrThrow({where:{code:`GRADE_${gradeNo}`}});
 const slug=`a29-preview-${key}`;
 const lessons=await Promise.all(slugs.map(slug=>tx.lesson.findUniqueOrThrow({where:{slug},include:{currentRevision:true,quiz:{include:{currentRevision:true}}}})));
 for(const l of lessons){assert(l.gradeId===grade.id && l.status==='PUBLISHED' && l.currentRevision?.status==='PUBLISHED' && l.quiz?.status==='PUBLISHED' && l.quiz.currentRevision?.status==='PUBLISHED',`Invalid lesson: ${l.slug}`);}
 const existing=await tx.campaign.findUnique({where:{slug},include:{releases:{include:{nodes:{orderBy:{displayOrder:'asc'},include:{identity:true,activities:true,prerequisites:true}},policies:true}}}});
 if(existing){
 assert(existing.gradeId===grade.id && existing.status==='ACTIVE' && existing.releases.length===1,`Campaign conflict: ${slug}`);
 const r=existing.releases[0]; assert(r.status==='PUBLISHED' && r.version===1 && r.nodes.length===lessons.length && r.policies.length===lessons.length+1);
 for(const [i,n] of r.nodes.entries()){
 assert(n.identity.stableKey===lessons[i].slug && n.activities.length===2);
 assert(n.activities.some(a=>a.type==='LESSON' && a.isRequired && a.lessonRevisionId===lessons[i].currentRevisionId));
 assert(n.activities.some(a=>a.type==='QUIZ' && a.isRequired && a.quizRevisionId===lessons[i].quiz!.currentRevisionId));
 assert(n.prerequisites.length===(i?1:0)); if(i)assert(n.prerequisites[0].prerequisiteNodeId===r.nodes[i-1].id);
 const p=r.policies.find(p=>p.nodeId===n.id);assert(p?.scope==='NODE' && p.expAmount===30 && p.cardId);
 const card=await tx.historyCard.findUniqueOrThrow({where:{id:p.cardId}});assert(card.slug===`a29-preview-${lessons[i].slug}`);
 }
 assert(r.policies.some(p=>p.scope==='CAMPAIGN' && p.nodeId===null && p.expAmount===100));
 console.log('EXISTING VERIFIED (untouched)',slug);continue;
 }
 for(const l of lessons)assert(!await tx.historyCard.findUnique({where:{slug:`a29-preview-${l.slug}`}}),`Card slug conflict: ${l.slug}`);
 console.log(mode==='plan'?'WOULD CREATE':'CREATING',slug,grade.code,lessons.length);
 if(mode==='plan')continue;
 const campaign=await tx.campaign.create({data:{slug,gradeId:grade.id}});
 const release=await tx.campaignRelease.create({data:{campaignId:campaign.id,version:1,title,description:`Khám phá lịch sử qua ${lessons.length} bài học và thử thách ôn tập.`}});
 let previous:string|undefined;
 for(const [i,l] of lessons.entries()){
 const identity=await tx.campaignNodeIdentity.create({data:{campaignId:campaign.id,stableKey:l.slug}});
 const node=await tx.campaignNode.create({data:{campaignId:campaign.id,releaseId:release.id,identityId:identity.id,title:l.currentRevision!.title,displayOrder:i+1}});
 if(previous)await tx.nodePrerequisite.create({data:{releaseId:release.id,nodeId:node.id,prerequisiteNodeId:previous}});
 previous=node.id;
 await tx.nodeActivity.createMany({data:[{nodeId:node.id,stableKey:'lesson',type:'LESSON',title:'Khám phá kiến thức',displayOrder:1,isRequired:true,lessonRevisionId:l.currentRevisionId!},{nodeId:node.id,stableKey:'quiz',type:'QUIZ',title:'Thử thách ôn tập',displayOrder:2,isRequired:true,quizRevisionId:l.quiz!.currentRevisionId!}]});
 const card=await tx.historyCard.create({data:{slug:`a29-preview-${l.slug}`,name:l.currentRevision!.title,type:'EVENT',rarity:'COMMON',shortDescription:'Kỷ vật hành trình lịch sử',description:`Thẻ lưu niệm khi hoàn thành bài học và thử thách: ${l.currentRevision!.title}.`}});
 await tx.rewardPolicy.create({data:{releaseId:release.id,nodeId:node.id,scope:'NODE',expAmount:30,cardId:card.id}});
 }
 await tx.rewardPolicy.create({data:{releaseId:release.id,scope:'CAMPAIGN',expAmount:100}});
 await publishDraftRelease(tx,release.id);
 }
 },{timeout:60000});
 console.log('A29B3 '+mode.toUpperCase()+' PASS');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
