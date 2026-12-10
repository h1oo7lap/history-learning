import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../src/generated/prisma/client';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
const mapping:Record<string,string> = {
  "dinh-bo-linh": "/history/card-candidates/dinh-bo-linh-59d86e0a4376-full.webp",
  "hai-ba-trung": "/history/illustrations/hai-ba-trung-393ba62f4c61-full.webp",
  "ly-thuong-kiet": "/history/card-candidates/ly-thuong-kiet-c8074a8a7cbe-full.webp",
  "nguyen-hue": "/history/card-candidates/nguyen-hue-00a45738556a-full.webp",
  "nguyen-trai": "/history/card-candidates/nguyen-trai-a583f6565707-full.webp",
  "tran-hung-dao": "/history/card-candidates/tran-hung-dao-8a69ce2bfea2-full.webp",
  "chieu-doi-do": "/history/illustrations/chieu-doi-do-64c66ba6c971-full.webp",
  "trong-dong-dong-son": "/history/illustrations/trong-dong-dong-son-e14cde393a62-full.webp"
};
async function main(){
 const url=process.env.DATABASE_URL;
 if(!url || decodeURIComponent(new URL(url).pathname)!=='/history_learning_backfill_test') throw new Error('TEST DATABASE REQUIRED');
 const db=new PrismaClient({adapter:new PrismaPg({connectionString:url})});
 try {
 const identity=await db.$queryRaw<{name:string}[]>`SELECT current_database() AS name`;
 if(identity[0]?.name!=='history_learning_backfill_test') throw new Error('Wrong database');
 const apply=process.argv.includes('--apply');
 for(const path of Object.values(mapping)) if(!existsSync(resolve(process.cwd(),'../web/public',path.slice(1)))) throw new Error('Missing asset: '+path);
 const cards=await db.historyCard.findMany({select:{id:true,slug:true,image:true,name:true}});
 const plan=cards.filter(c=>!c.image && mapping[c.slug]);
 console.log(JSON.stringify({mode:apply?'APPLY':'DRY_RUN',plan:plan.map(c=>({slug:c.slug,image:mapping[c.slug]})),unmapped:cards.filter(c=>!c.image&&!mapping[c.slug]).map(c=>c.slug)},null,2));
 if(apply){const result=await db.$transaction(plan.map(c=>db.historyCard.updateMany({where:{id:c.id,OR:[{image:null},{image:''}]},data:{image:mapping[c.slug]}})));console.log('UPDATED='+result.reduce((n,r)=>n+r.count,0));}
 }finally{await db.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
