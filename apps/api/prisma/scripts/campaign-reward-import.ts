import 'dotenv/config';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
type Card = {key:string; decision:'CREATE'|'REUSE'|'REVIEW'; slug:string; existingId:string|null; name:string; type:'CHARACTER'|'EVENT'|'ARTIFACT'|'LOCATION'|null; rarity:'COMMON'|'RARE'|'EPIC'|'LEGENDARY'};
type Reward = {scope:'NODE'|'CAMPAIGN'; sourceNodeId?:string; sourceCampaignId:string; nodeId:string|null; identityId?:string; releaseId:string; expAmount:number; cardKey:string|null};
function check(v:unknown,m:string): asserts v {if(!v) throw new Error(m);}
const read=(name:string)=>JSON.parse(readFileSync(`prisma/seed/rewards/${name}.json`,'utf8'));
const cards:Card[]=read('card-mapping').items;
const rewards:Reward[]=read('reward-mapping').items;
const hash=createHash('sha256').update(JSON.stringify([cards,rewards])).digest('hex');
const url=process.env.DATABASE_URL;
check(url && new URL(url).pathname==='/history_learning','Expected MAIN history_learning');
check(process.argv.length===2,'DRY RUN only; no arguments supported');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
async function main(){
 check(cards.length===64 && new Set(cards.map(c=>c.key)).size===64 && new Set(cards.map(c=>c.slug)).size===64,'Invalid card mapping');
 check(cards.filter(c=>c.decision==='CREATE').length===53 && cards.filter(c=>c.decision==='REUSE').length===7 && cards.filter(c=>c.decision==='REVIEW').length===4,'Card counts changed');
 check(rewards.length===96 && rewards.filter(r=>r.scope==='NODE').length===73 && rewards.filter(r=>r.scope==='CAMPAIGN').length===23 && rewards.reduce((s,r)=>s+r.expAmount,0)===4400,'Reward counts changed');
 check(new Set(rewards.map(r=>JSON.stringify([r.releaseId,r.nodeId]))).size===96,'Duplicate policy');
 const report=await db.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  const target=await tx.$queryRaw<{name:string}[]>`SELECT current_database() AS name`;
  check(target[0]?.name==='history_learning','Unsafe database');
  const before={cards:await tx.historyCard.count(),policies:await tx.rewardPolicy.count(),grants:await tx.rewardGrant.count(),userCards:await tx.userCard.count(),releases:await tx.campaignRelease.count(),nodes:await tx.campaignNode.count()};
  check(before.cards===15 && before.policies===0 && before.grants===0 && before.releases===23 && before.nodes===73,'Baseline changed');
  const cardPlan=[];
  for(const c of cards){
   const existing=await tx.historyCard.findUnique({where:{slug:c.slug}});
   if(c.decision==='REUSE') check(existing && existing.id===c.existingId && existing.type===c.type && existing.rarity===c.rarity && existing.status==='ACTIVE','Existing card mismatch '+c.key);
   else check(!existing,'Unexpected slug collision '+c.slug);
   if(c.decision==='CREATE') check(c.name.trim() && c.type && ['CHARACTER','EVENT','ARTIFACT','LOCATION'].includes(c.type) && ['COMMON','RARE','EPIC','LEGENDARY'].includes(c.rarity),'Invalid card '+c.key);
   cardPlan.push({key:c.key,decision:c.decision,slug:c.slug,existingId:existing?.id??null,name:c.name,type:c.type,rarity:c.rarity});
  }
  const policyPlan=[];
  for(const r of rewards){
   const release=await tx.campaignRelease.findUnique({where:{id:r.releaseId},include:{campaign:true}});
   check(release && release.status==='DRAFT' && release.version===1 && release.campaign.slug==='official-'+r.sourceCampaignId.toLowerCase().replace(/_/g,'-'),'Release mismatch '+r.sourceCampaignId);
   if(r.scope==='NODE'){
    check(r.nodeId && r.identityId && r.sourceNodeId && r.cardKey,'Missing node mapping');
    const node=await tx.campaignNode.findUnique({where:{id:r.nodeId},include:{identity:true}});
    check(node && node.releaseId===r.releaseId && node.campaignId===release.campaignId && node.identityId===r.identityId && node.identity.stableKey===r.sourceNodeId,'Node mismatch '+r.sourceNodeId);
   }else check(r.scope==='CAMPAIGN' && r.nodeId===null && r.cardKey===null,'Invalid campaign policy');
   check(Number.isInteger(r.expAmount) && r.expAmount>=0,'Invalid EXP');
   const card=cards.find(c=>c.key===r.cardKey);
   check(!r.cardKey || card,'Missing card '+r.cardKey);
   policyPlan.push({...r,cardSlug:card && card.decision!=='REVIEW'?card.slug:null,cardDecision:card?.decision??null});
  }
  check(new Set(rewards.filter(r=>r.scope==='NODE').map(r=>r.nodeId)).size===73 && new Set(rewards.filter(r=>r.scope==='CAMPAIGN').map(r=>r.releaseId)).size===23,'Incomplete coverage');
  return {mode:'DRY_RUN_READ_ONLY',mappingHash:hash,before,expected:{cards:68,policies:96,grants:before.grants,userCards:before.userCards,releases:23,nodes:73},summary:{reuse:7,create:53,deferred:4,nodePolicies:73,campaignPolicies:23,exp:4400,policiesWithCard:policyPlan.filter(p=>p.cardSlug).length},cardPlan,policyPlan};
 },{timeout:60000});
 writeFileSync('A254-reward-dry-run.json',JSON.stringify(report,null,2),'utf8');
 console.log(JSON.stringify({mode:report.mode,before:report.before,expected:report.expected,summary:report.summary,mappingHash:hash},null,2));
 console.log('DRY RUN PASS — no database writes');
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
