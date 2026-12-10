import 'dotenv/config';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client.js';
const candidates: Record<string, string[]> = {
  "NODE_TH_02_01": [
    "khoi-nghia-hai-ba-trung-lop-4"
  ],
  "NODE_TH_02_04": [
    "chien-thang-bach-dang-nam-938"
  ],
  "NODE_TH_03_04": [
    "khoi-nghia-hai-ba-trung-lop-4"
  ],
  "NODE_VL_01": [
    "thoi-dai-cac-vua-hung-dung-nuoc"
  ],
  "NODE_AL_02": [
    "thoi-dai-cac-vua-hung-dung-nuoc"
  ],
  "NODE_BT_04": [
    "thoi-dai-cac-vua-hung-dung-nuoc"
  ],
  "NODE_LY_01": [
    "chien-thang-chuong-duong-ham-tu",
    "hao-khi-dong-a-ba-lan-dai-thang-nguyen-mong"
  ],
  "NODE_LY_02": [
    "chien-thang-chuong-duong-ham-tu"
  ],
  "NODE_TRAN_03": [
    "chien-thang-chuong-duong-ham-tu",
    "hao-khi-dong-a-ba-lan-dai-thang-nguyen-mong"
  ],
  "NODE_TC_02": [
    "phong-trao-can-vuong-cuoi-the-ky-xix"
  ],
  "NODE_TS_03": [
    "phong-trao-can-vuong-cuoi-the-ky-xix"
  ],
  "NODE_DBP_03": [
    "chien-dich-dien-bien-phu-1954"
  ],
  "NODE_DBP_TK_04": [
    "chien-dich-dien-bien-phu-1954"
  ]
};
const root = join(process.cwd(), 'prisma', 'seed');
const read = (path: string) => JSON.parse(readFileSync(join(root,path),'utf8').replace(/^\uFEFF/,''));
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function check(ok: unknown, message: string) { if (!ok) throw new Error(message); }
const url = process.env.DATABASE_URL;
if (!url || new URL(url).pathname !== '/history_learning') throw new Error('Unexpected database');
if (process.argv.includes('--apply')) throw new Error('READ ONLY only');
const db = new PrismaClient({adapter: new PrismaPg({connectionString:url})});
async function main() {
  const plan = read('reports/a2-4-2b-2/import-plan.json');
  const applied = read('reports/a2-4-2b-2/import-applied.json');
  const preview = read('reports/a2-4-2b-1/conversion-preview.json');
  const held = plan.rows.filter((r: any) => r.decision === 'HOLD_MANUAL_REVIEW');
  check(held.length === 13 && new Set(held.map((r:any)=>r.nodeId)).size === 13 && held.every((r:any)=>candidates[r.nodeId]), 'Held scope mismatch');
  check(applied.mode === 'APPLIED' && applied.mappings.length === 60 && preview.nodes.length === 73, 'Report mismatch');
  const result = await db.$transaction(async tx => {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    const lessons = await tx.lesson.findMany({where:{slug:{not:{startsWith:'legacy-node-'}}},include:{grade:true,revisions:true,quiz:{include:{questions:{include:{answers:true}},revisions:{include:{questions:{include:{answers:true}}}}}}}});
    check(lessons.length === 13,'Original lesson count changed');
    const rows = [];
    for (const r of held) {
      const p = preview.nodes.find((n:any)=>n.nodeId===r.nodeId);
      check(p && p.sourceHash===r.sourceHash,'Preview mismatch '+r.nodeId);
      const source = read('data/'+p.sourceFile).nodes.find((n:any)=>n._id===r.nodeId);
      check(source && hash(source)===r.sourceHash,'Source mismatch '+r.nodeId);
      const node = await tx.campaignNode.findUnique({where:{id:r.nodeDbId},include:{identity:true,release:true,activities:true}});
      check(node && node.identity.stableKey===r.nodeId && node.releaseId===r.releaseId && node.release.status==='DRAFT' && !node.activities.length,'Node changed '+r.nodeId);
      check(!(await tx.lesson.findUnique({where:{slug:r.slug}})), 'Held slug already exists '+r.slug);
      rows.push({nodeId:r.nodeId,grade:r.grade,gradeId:r.gradeId,title:r.title,source,preview:p,priorCandidateSlugs:candidates[r.nodeId],sameGradeCandidateSlugs:lessons.filter(l=>l.gradeId===r.gradeId).map(l=>l.slug),decision:'MANUAL_REVIEW_REQUIRED'});
    }
    let questionCount=0;
    const issues:string[]=[];
    for (const m of applied.mappings) {
      const l=await tx.lesson.findUnique({where:{id:m.lessonId},include:{revisions:true,quiz:{include:{revisions:{include:{questions:{include:{answers:true}}}}}}}});
      const rev=l?.revisions.find(x=>x.id===m.lessonRevisionId);
      if (!l || l.slug!==m.slug || l.status!=='DRAFT' || l.currentRevisionId || !rev || rev.status!=='DRAFT' || rev.contentHash!==m.revisionContentHash) issues.push(m.nodeId+': lesson mismatch');
      const q=l?.quiz; const qr=q?.revisions.find(x=>x.id===m.quizRevisionId);
      if (m.quiz) {
        questionCount+=qr?.questions.length??0;
        if (!q || q.id!==m.quizId || q.status!=='DRAFT' || q.currentRevisionId || !qr || qr.status!=='DRAFT' || qr.questions.length!==m.questions) issues.push(m.nodeId+': quiz mismatch');
      } else if(q) issues.push(m.nodeId+': unexpected quiz');
    }
    return {mode:'READ_ONLY',counts:{held:rows.length,originalLessons:lessons.length,importedMappings:applied.mappings.length,revisionQuestions:questionCount,auditIssues:issues.length},issues,rows,lessons};
  },{timeout:60000});
  const dir=join(root,'reports','a2-4-2b-2-3'); mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,'held-review.json'),JSON.stringify(result,null,2));
  console.log('A2.4.2b.2.3a READ ONLY'); console.log(JSON.stringify(result.counts,null,2)); console.log('Report: '+join(dir,'held-review.json')); console.log('No database writes.');
  if(result.issues.length || result.counts.revisionQuestions!==113) process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.$disconnect());
