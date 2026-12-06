import { execFileSync } from 'node:child_process';
import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';
import { registerAndLogin } from './support/auth';
import { readApiData } from './support/api';

// Only mutate the isolated fixture on the explicitly named TEST database.
function mutateFixture(sql: string) {
 const u=new URL(process.env.DATABASE_URL ?? '');
 if(process.env.HL_E2E_ALLOW_TEST!=='YES'||u.protocol!=='postgresql:'||u.hostname!=='localhost'||u.port!=='5432'||u.pathname!=='/history_learning_test'||u.username!=='history'||u.search!=='?schema=public') throw Error('TEST guard failed');
 const result=execFileSync('docker',['exec','-i','hl-postgres','psql','-X','-q','-A','-t','-U','history','-d','history_learning_test','-v','ON_ERROR_STOP=1'],{input:`BEGIN; DO $$ BEGIN IF current_database() <> 'history_learning_test' OR current_user <> 'history' THEN RAISE EXCEPTION 'Wrong database'; END IF; END $$; ${sql}; COMMIT;`,encoding:'utf8',timeout:15000}).trim();
 expect(result).toBe('1');
}
async function check(page: Page, label: string) {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth), {message: label}).toBeLessThanOrEqual(1);
}
for (const width of [360,1024]) {
 test(`G41 ${width} quiz`,async ({page,context,browserName})=>{
 test.setTimeout(120000);assertE2eEnvironment();
 const tag=process.env.HL_E2E_RUN_ID;if(!tag||!/^hl-e2e-g41-[a-f0-9]{32}$/.test(tag))throw Error('Invalid run ID');
 const quizId=tag+'-quiz',gradeId=tag+'-grade';
 const headers={Origin:'http://localhost:3002'};
 const email=`${tag}-${browserName}-${width}@example.com`;
 const switchRevision=(v:number)=>mutateFixture(`WITH changed AS (UPDATE quizzes SET "currentRevisionId"='${tag}-revision-${v}' WHERE id='${quizId}' RETURNING id) SELECT count(*) FROM changed`);
 switchRevision(2);
 await page.setViewportSize({width,height:800});
 await registerAndLogin(context,{...createUserFixture(),email:`${tag}-${browserName}-${width}@example.com`});
 await readApiData(await context.request.patch('/api/users/me',{headers,data:{gradeId}}),200);
 const counts=async (expected:number)=>{
 const list=await readApiData<{id:string;questionCount:number}[]>(await context.request.get('/api/quizzes'),200);
 expect(list.find(q=>q.id===quizId)?.questionCount).toBe(expected);
 expect(list.find(q=>q.id===tag+'-legacy-quiz')?.questionCount).toBe(1);
 await page.goto(`/quiz/${quizId}`);
 await expect(page.getByText(`${expected} câu`,{exact:true})).toBeVisible();
 await check(page,'question count');
 };
 await counts(3);switchRevision(1);await counts(2);
 await page.goto(`/quiz/${tag}-legacy-quiz`);
 await expect(page.getByText('1 câu',{exact:true})).toBeVisible();
 console.log('G41 PASS',browserName,width,'QUIZ');
 });
}
