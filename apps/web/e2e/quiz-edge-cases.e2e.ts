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
 test(`G3G4 ${width} quiz`,async ({page,context,browserName})=>{
 test.setTimeout(120000);assertE2eEnvironment();
 const tag=process.env.HL_E2E_RUN_ID;if(!tag||!/^hl-e2e-g3g4-[a-f0-9]{32}$/.test(tag))throw Error('Invalid run ID');
 const quizId=tag+'-quiz',gradeId=tag+'-grade';
 const headers={Origin:'http://localhost:3002'};
 const email=`${tag}-${browserName}-${width}@example.com`;
 const switchRevision=(v:number)=>mutateFixture(`WITH changed AS (UPDATE quizzes SET "currentRevisionId"='${tag}-revision-${v}' WHERE id='${quizId}' RETURNING id) SELECT count(*) FROM changed`);
 switchRevision(2);
 await page.setViewportSize({width,height:800});
 await registerAndLogin(context,{...createUserFixture(),email:`${tag}-${browserName}-${width}@example.com`});
 await readApiData(await context.request.patch('/api/users/me',{headers,data:{gradeId}}),200);
 await page.goto(`/lessons/${tag}-lesson`);
 await page.getByRole('button',{name:'Đánh dấu đã học xong'}).click();
 await expect(page.getByRole('button',{name:'Đã học xong'})).toBeVisible();
 await page.goto(`/quiz/${quizId}`);
 const start=page.waitForResponse(r=>r.url().endsWith(`/api/quizzes/${quizId}/start`)&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Bắt đầu làm bài'}).click();
 const response=await start;expect(response.status()).toBe(201);const first=(await response.json()).data as {attemptId:string;questions:{id:string;answers:{id:string}[]}[]};
 expect(first.questions.map(q=>q.id)).toEqual([1,2,3].map(n=>`${tag}-q-2-${n}`));
 const answer=()=>page.locator('button[role="radio"]').first();
 const palette=(n:number)=>page.getByRole('button',{name:new RegExp(`^Câu hỏi số ${n},`)});
 for(let n=1;n<=3;n++){await expect(palette(n)).toHaveAttribute('aria-current','true');await answer().click();await expect(answer()).toHaveAttribute('aria-checked','true');if(n<3)await page.getByRole('button',{name:'Câu tiếp'}).click();}
 await page.getByRole('button',{name:'Câu trước'}).click();await expect(palette(2)).toHaveAttribute('aria-current','true');await expect(answer()).toHaveAttribute('aria-checked','true');
 await palette(1).click();await expect(answer()).toHaveAttribute('aria-checked','true');await check(page,'multi question');
 const recoveryPath=`/api/quizzes/attempts/${first.attemptId}/recovery?quizId=${quizId}`;
 switchRevision(1);
 const recovery=page.waitForResponse(r=>r.url().includes(`/attempts/${first.attemptId}/recovery`));await page.reload();const rr=await recovery;expect(rr.status()).toBe(200);const recovered=(await rr.json()).data;expect(recovered.attemptId).toBe(first.attemptId);expect(recovered.questions.map((q:{id:string})=>q.id)).toEqual(first.questions.map(q=>q.id));
 for(const n of [1,2,3]){await palette(n).click();await expect(answer()).toHaveAttribute('aria-checked','true');}
 await page.getByRole('button',{name:'Nộp bài',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await check(page,'submit dialog');
 const submitted=page.waitForResponse(r=>r.url().endsWith(`/api/quizzes/${quizId}/submit`)&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Xác nhận nộp bài'}).click();const sr=await submitted;expect(sr.status()).toBe(200);const result=(await sr.json()).data;expect(result.attemptId).toBe(first.attemptId);expect(result.correctAnswers).toBe(3);expect(result.passed).toBe(true);
 await expect(page).toHaveURL(new RegExp(`/quiz/attempts/${first.attemptId}$`));await check(page,'review');
 expect(await readApiData(await context.request.get(recoveryPath),200)).toBeNull();
 const fresh=await readApiData<{attemptId:string;questions:{id:string}[]}>(await context.request.post(`/api/quizzes/${quizId}/start`,{headers,data:{}}),201);
 expect(fresh.attemptId).not.toBe(first.attemptId);expect(fresh.questions.map(q=>q.id)).toEqual([1,2,3].map(n=>`${tag}-q-1-${n}`));
 if(!/^[a-zA-Z0-9_-]+$/.test(fresh.attemptId))throw Error('Invalid attempt ID');
 mutateFixture(`WITH changed AS (UPDATE quiz_attempts SET "startedAt"=now()-interval '20 minutes' WHERE id='${fresh.attemptId}' AND "quizId"='${quizId}' AND "submittedAt" IS NULL AND "userId" IN (SELECT id FROM users WHERE email='${email}') RETURNING id) SELECT count(*) FROM changed`);
 const expiredPath=`/api/quizzes/attempts/${fresh.attemptId}/recovery?quizId=${quizId}`;
 expect(await readApiData(await context.request.get(expiredPath),200)).toBeNull();
 await page.goto(`/quiz/${quizId}`);
  await expect(page.getByRole('button',{
    name:'Làm lại bài thi',
    exact:true
  })).toBeVisible();
 const key=`quiz_active_${quizId}_standalone`;
 await page.evaluate(({key,id})=>sessionStorage.setItem(key,id),{key,id:fresh.attemptId});
 const unexpectedStarts:string[]=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith(`/api/quizzes/${quizId}/start`))unexpectedStarts.push(r.url());});
 const expiredRecovery=page.waitForResponse(r=>r.url().includes(`/attempts/${fresh.attemptId}/recovery`));await page.reload();const er=await expiredRecovery;expect(er.status()).toBe(200);expect((await er.json()).data).toBeNull();
  await expect(page.getByRole('button',{
    name:'Làm lại bài thi',
    exact:true
  })).toBeVisible();
  expect(await page.evaluate(k=>sessionStorage.getItem(k),key)).toBeNull();expect(unexpectedStarts).toEqual([]);
 console.log('G3G4 PASS',browserName,width,'QUIZ');
 });
}
