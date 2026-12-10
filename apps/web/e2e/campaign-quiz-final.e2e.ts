import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';
import { registerAndLogin } from './support/auth';
import { readApiData } from './support/api';

async function check(page: Page, label: string) {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth), {message: label}).toBeLessThanOrEqual(1);
}
for (const width of [360,1024]) {
 test(`G4 ${width} quiz`,async ({page,context,browserName},testInfo)=>{
 test.setTimeout(120000);assertE2eEnvironment();
 const tag=process.env.HL_E2E_RUN_ID;if(!tag||!/^hl-e2e-g4-[a-f0-9]{32}$/.test(tag))throw Error('Invalid run ID');
 const quizId=tag+'-quiz',gradeId=tag+'-grade';
 const headers={Origin:'http://localhost:3002'};
 await page.setViewportSize({width,height:800});
 await registerAndLogin(context,{...createUserFixture(),email:`${tag}-${browserName}-${width}-${testInfo.repeatEachIndex}@example.com`});
 await readApiData(await context.request.patch('/api/users/me',{headers,data:{gradeId}}),200);
 const nodeId=tag+'-node',campaignId=tag+'-campaign';
 const nodePath=`/api/campaigns/nodes/${nodeId}`;
 const post=(path:string)=>context.request.post(path,{headers});
 expect((await post(nodePath+'/quiz/start')).status()).toBe(404);
 await page.goto(`/campaigns/${campaignId}`);
 const enrollmentResponse=page.waitForResponse(r=>r.url().endsWith(`/api/campaigns/${campaignId}/enroll`)&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Tham gia hành trình'}).click();
 expect((await enrollmentResponse).status()).toBe(201);
 expect((await post(nodePath+'/quiz/start')).status()).toBe(409);
 await readApiData(await post(nodePath+'/start'),201);
 expect((await post(nodePath+'/quiz/start')).status()).toBe(403);
 await readApiData(await post(nodePath+'/lesson/complete'),201);
 await page.goto(`/quiz/${quizId}?campaignNodeId=${nodeId}`);
 const start=page.waitForResponse(r=>r.url().endsWith(nodePath+'/quiz/start')&&r.request().method()==='POST');
 await page.getByRole('button',{name:'Bắt đầu làm bài'}).click();
 const response=await start;expect(response.status()).toBe(201);const first=(await response.json()).data as {attemptId:string;questions:{id:string;answers:{id:string}[]}[]};
 expect(first.questions.map(q=>q.id)).toEqual([1,2,3].map(n=>`${tag}-q-1-${n}`));
 const answer=()=>page.locator('button[role="radio"]').first();
 const palette=(n:number)=>page.getByRole('button',{name:new RegExp(`^Câu hỏi số ${n},`)});
 for(let n=1;n<=3;n++){await expect(palette(n)).toHaveAttribute('aria-current','true');await answer().click();await expect(answer()).toHaveAttribute('aria-checked','true');if(n<3)await page.getByRole('button',{name:'Câu tiếp'}).click();}
 await page.getByRole('button',{name:'Câu trước'}).click();await expect(palette(2)).toHaveAttribute('aria-current','true');await expect(answer()).toHaveAttribute('aria-checked','true');
 await palette(1).click();await expect(answer()).toHaveAttribute('aria-checked','true');await check(page,'multi question');
 const recoveryPath=`/api/quizzes/attempts/${first.attemptId}/recovery?quizId=${quizId}&nodeId=${nodeId}`;
 const recovery=page.waitForResponse(r=>r.url().includes(`/attempts/${first.attemptId}/recovery`));await page.reload();const rr=await recovery;expect(rr.status()).toBe(200);expect((await rr.json()).data.attemptId).toBe(first.attemptId);
 for(const n of [1,2,3]){await palette(n).click();await expect(answer()).toHaveAttribute('aria-checked','true');}
 await page.getByRole('button',{name:'Nộp bài',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await check(page,'submit dialog');
 const submitted=page.waitForResponse(r=>r.url().endsWith(`/api/quizzes/${quizId}/submit`)&&r.request().method()==='POST');await dialog.getByRole('button',{name:'Xác nhận nộp bài'}).click();const sr=await submitted;expect(sr.status()).toBe(200);const result=(await sr.json()).data;expect(result.attemptId).toBe(first.attemptId);expect(result.correctAnswers).toBe(3);expect(result.passed).toBe(true);
 await expect(page).toHaveURL(new RegExp(`/quiz/attempts/${first.attemptId}$`));await check(page,'review');
 expect(await readApiData(await context.request.get(recoveryPath),200)).toBeNull();
 const sync=await readApiData<{nodeCompleted:boolean;campaignCompleted:boolean}>(await post(nodePath+'/sync'),201);expect(sync.nodeCompleted).toBe(true);expect(sync.campaignCompleted).toBe(true);
 for(const path of [`/api/rewards/nodes/${nodeId}/claim`,`/api/rewards/campaigns/${tag}-release/claim`]){const firstClaim=await readApiData<{alreadyClaimed:boolean;expGained:number}>(await post(path),201);expect(firstClaim.alreadyClaimed).toBe(false);const replay=await readApiData<{alreadyClaimed:boolean;expGained:number}>(await post(path),201);expect(replay.alreadyClaimed).toBe(true);expect(replay.expGained).toBe(0);}
 console.log('G4 PASS',browserName,width,'QUIZ');
 });
}
