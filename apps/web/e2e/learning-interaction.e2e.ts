import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';
import { registerAndLogin } from './support/auth';
import { readApiData } from './support/api';
import { getCampaignDetail } from './support/campaign';

const gradeId = 'cmwyn1k170001ywiyv8io0gtj';
const campaignId = 'cmwyn1ki3000gywiy5pyzz330';
const quizId = 'cmwyn1kfu0007ywiyqesavpy2';
const slug = 'a266f-61271124-02f0-4d20-808c-7a4f409adc9e';
async function check(page: Page, label: string) {
  await page.evaluate(async () => { await document.fonts.ready; });
  await expect.poll(() => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth), {message: label}).toBeLessThanOrEqual(1);
}
for (const width of [360, 1024]) {
 test(`G3B5 ${width} interaction`, async ({page, context, browserName}) => {
  test.setTimeout(120000);
  assertE2eEnvironment();
  const tag = process.env.HL_E2E_RUN_ID;
  if (!tag || !/^hl-e2e-g3b5-[a-f0-9]{32}$/.test(tag)) throw Error('Invalid run ID');
  await page.setViewportSize({width, height: 800});
  const user = await registerAndLogin(context, {...createUserFixture(), email: `${tag}-${browserName}-${width}@example.com`});
  const headers = {Origin: 'http://localhost:3002'};
  const profile = await readApiData<{gradeId:string}>(await context.request.patch('/api/users/me',{headers,data:{gradeId}}),200);
  expect(profile.gradeId).toBe(gradeId);
  const detail = await getCampaignDetail(context,campaignId);
  const node = detail.releases[0]?.nodes.find(n=>n.prerequisites.length===0);
  if (!node) throw Error('Fixture has no initial node');
  await page.goto(`/campaigns/${campaignId}`);
  await page.getByRole('button',{name:'Tham gia hành trình'}).click();
  const stage = page.locator(`button[aria-controls="stage-details-${node.id}"]`);
  await expect(stage).toBeVisible();
  if(await stage.getAttribute('aria-expanded')==='false') await stage.click();
  await expect(stage).toHaveAttribute('aria-expanded','true');
  await stage.click(); await expect(stage).toHaveAttribute('aria-expanded','false');
  await stage.click(); await expect(stage).toHaveAttribute('aria-expanded','true');
  const panel=page.locator(`[id="stage-details-${node.id}"]`);
  await panel.getByRole('button',{name:'Bắt đầu chặng'}).click();
  const activity = panel.locator('a[href]').first();
  await expect(activity).toBeVisible(); await check(page,'expanded node');
  const href=await activity.getAttribute('href');
  if(!href) throw Error('Missing activity href');
  await activity.click(); await expect.poll(()=>new URL(page.url()).pathname+new URL(page.url()).search).toBe(href);
  await page.goto(`/lessons/${slug}`);
  await page.getByRole('button',{name:'Đánh dấu đã học xong'}).click();
  await expect(page.getByRole('button',{name:'Đã học xong'})).toBeVisible();
  const close=page.getByRole('button',{name:'Đóng bảng phần thưởng'});
  if(await close.isVisible()) await close.click();
  await page.goto(`/quiz/${quizId}`);
  const start=async()=>{
   const response=page.waitForResponse(r=>r.url().endsWith(`/api/quizzes/${quizId}/start`) && r.request().method()==='POST');
   await page.getByRole('button',{name:'Bắt đầu làm bài'}).click();
   const r=await response; expect(r.status()).toBe(201); const body=await r.json(); expect(body.success).toBe(true); return body.data as {attemptId:string;questions:{id:string;answers:{id:string}[]}[]};
  };
  const first=await start();
  expect(first.questions.length).toBeGreaterThan(0);
  const answer=()=>page.locator('button[role="radio"],button[role="checkbox"]').first();
  await answer().click(); await expect(answer()).toHaveAttribute('aria-checked','true');
  await check(page,'quiz taking');
  if(first.questions.length>1){
   await page.getByRole('button',{name:'Câu tiếp'}).click();
   await expect(page.getByText(`Câu 2 / ${first.questions.length}`,{exact:true})).toBeVisible();
   await page.getByRole('button',{name:'Câu trước'}).click();
   await expect(answer()).toHaveAttribute('aria-checked','true');
  } else { console.log('Single-question fixture: multi-question navigation not exercised'); }
  const recovery=page.waitForResponse(r=>r.url().includes(`/api/quizzes/attempts/${first.attemptId}/recovery`) && r.request().method()==='GET');
  await page.reload();
  const recoveryResponse = await recovery;
  expect(recoveryResponse.status()).toBe(200);

  const recoveryBody = await recoveryResponse.json();
  expect(recoveryBody.success).toBe(true);

  const resumed = recoveryBody.data as {
    attemptId: string;
  };
  expect(resumed.attemptId).toBe(first.attemptId);
  await expect(answer()).toHaveAttribute('aria-checked','true');
  await page.getByRole('button',{name:'Nộp bài',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible(); await check(page,'submit dialog');
  await dialog.getByRole('button',{name:'Tiếp tục làm bài'}).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button',{name:'Nộp bài',exact:true}).click();
  const submitted=page.waitForResponse(r=>r.url().endsWith(`/api/quizzes/${quizId}/submit`) && r.request().method()==='POST');
  await dialog.getByRole('button',{name:'Xác nhận nộp bài'}).click();
  const r=await submitted; expect(r.status()).toBe(200); const body=await r.json(); expect(body.success).toBe(true); const result=body.data as {attemptId:string};
  expect(result.attemptId).toBe(first.attemptId);
  await expect(page).toHaveURL(new RegExp(`/quiz/attempts/${first.attemptId}$`));
  await expect(page.getByText(/^Kết quả:/).first()).toBeVisible();
  await check(page,'quiz review');
  console.log('G3B5 PASS',browserName,width,user.id,first.attemptId);
 });
}
