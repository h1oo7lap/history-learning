import { test, expect, type Page } from '@playwright/test';
import { assertE2eEnvironment } from './support/environment';
import { createUserFixture } from './support/fixtures';
import { registerAndLogin } from './support/auth';
import { readApiData } from './support/api';
import { listCampaigns, getCampaignDetail } from './support/campaign';

async function check(page: Page, label: string) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  try {
    await expect.poll(
      async () =>
        page.evaluate(
          () =>
            Math.max(
              document.documentElement.scrollWidth,
              document.body.scrollWidth,
            ) - document.documentElement.clientWidth,
        ),
      { message: label },
    ).toBeLessThanOrEqual(1);
  } catch (error) {
    const diagnostic = await page.evaluate(() => {
      const viewport = document.documentElement.clientWidth;

      const elements = Array.from(
        document.querySelectorAll('body *'),
      )
        .map(el => {
          const rect = el.getBoundingClientRect();
          const css = getComputedStyle(el);

          return {
            tag: el.tagName,
            id: el.id,
            className: el.getAttribute('class'),
            text: el.textContent?.trim().slice(0, 150),
            left: rect.left,
            right: rect.right,
            width: rect.width,
            clientWidth: el.clientWidth,
            scrollWidth: el.scrollWidth,
            display: css.display,
            position: css.position,
            minWidth: css.minWidth,
            maxWidth: css.maxWidth,
            flexShrink: css.flexShrink,
            flexWrap: css.flexWrap,
            gridTemplateColumns: css.gridTemplateColumns,
            whiteSpace: css.whiteSpace,
            overflowWrap: css.overflowWrap,
            overflowX: css.overflowX,
          };
        })
        .filter(
          el =>
            el.width > 0 &&
            (el.right > viewport + 1 || el.left < -1),
        )
        .sort((a, b) => b.right - a.right)
        .slice(0, 40);

      return {
        url: location.pathname,
        viewport,
        rootWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        elements,
      };
    });

    console.log(
      'G3B OVERFLOW DIAGNOSTIC',
      label,
      JSON.stringify(diagnostic, null, 2),
    );

    throw error;
  }
}
for (const [width,height] of [[360,800],[390,844],[768,1024],[1024,768],[1440,900],[1920,1080]]) {
 test(`G3B ${width}x${height} learning navigation`, async ({page,context,browserName}) => {
  test.setTimeout(120000); assertE2eEnvironment();
  const tag=process.env.HL_E2E_RUN_ID;
  if (!tag || !/^hl-e2e-g3b-[a-f0-9]{32}$/.test(tag)) throw Error('Invalid run ID');
  await page.setViewportSize({width,height});
  const fixture=createUserFixture(); fixture.email=`${tag}-${browserName}-${width}@example.com`;
  const user = await registerAndLogin(context, fixture);

  console.log(`G3B USER ${user.id} ${fixture.email}`);

  const headers = { Origin: 'http://localhost:3002' };

  const gradeId = 'cmwyn1k170001ywiyv8io0gtj';
  const lessonId = 'cmwyn1kdk0004ywiyu7uztm7t';
  const quizId = 'cmwyn1kfu0007ywiyqesavpy2';
  const campaignId = 'cmwyn1ki3000gywiy5pyzz330';
  const releaseId = 'cmwyn1kib000hywiypxauzrjj';

  // Select grade before requesting learning content.
  await readApiData(
    await context.request.patch('/api/users/me', {
      headers,
      data: { gradeId },
    }),
    200,
  );

  console.log('G3B GRADE SELECTED', gradeId);

  // Verify the selected lesson.
  const lessons = await readApiData<{
    items: {
      id: string;
      slug: string;
      title: string;
      grade: { id: string };
    }[];
  }>(
    await context.request.get(
      `/api/lessons?gradeId=${encodeURIComponent(gradeId)}&pageSize=20`,
    ),
    200,
  );

  const lesson = lessons.items.find(l => l.id === lessonId);

  if (!lesson) {
    throw Error('Expected published TEST lesson not found');
  }

  expect(lesson.grade.id).toBe(gradeId);

  console.log('G3B LESSON VERIFIED', lesson.id);

  // Verify the selected campaign and release.
  const campaigns = await listCampaigns(context);

  const campaign = campaigns.find(
    c => c.id === campaignId && c.gradeId === gradeId,
  );

  if (!campaign) {
    throw Error('Expected TEST campaign not found');
  }

  const detail = await getCampaignDetail(context, campaign.id);

  expect(detail.gradeId).toBe(gradeId);
  expect(detail.releases.some(r => r.id === releaseId)).toBe(true);

  console.log('G3B CAMPAIGN VERIFIED', campaign.id);
  await page.goto('/campaigns');
  await expect(page.getByRole('heading',{name:'Hành trình lịch sử',exact:true})).toBeVisible();
  const link=page.locator(`a[href="/campaigns/${campaign.id}"]`);
  await expect(link).toBeVisible(); await check(page,'campaign list'); await link.click();
  await expect(page).toHaveURL(new RegExp(`/campaigns/${campaign.id}$`));
  await expect(page.getByText(detail.releases[0].title,{exact:true}).first()).toBeVisible();
  await check(page,'campaign detail');
  await page.goto(`/lessons?grade=${encodeURIComponent(gradeId)}`);
  await expect(page.getByRole('heading',{name:'Bài học Lịch sử',exact:true})).toBeVisible();
  const lessonLink = page.locator(
    `a[href="/lessons/${lesson.slug}"]`,
  ).first();
  await expect(lessonLink).toBeVisible(); await check(page,'lesson list');
  const href=await lessonLink.getAttribute('href'); if(!href) throw Error('Missing lesson link');
  await lessonLink.click(); await expect(page).toHaveURL(new RegExp('/lessons/[^/?]+$'));
  await expect(page.locator('h1').last()).toBeVisible(); await check(page,'lesson detail');
  await page.goto('/quiz');
  await expect(page.getByRole('heading',{name:'Bộ câu hỏi lịch sử',exact:true})).toBeVisible();
  const quizzes=await readApiData<{id:string;title:string;status:string}[]>(await context.request.get(`/api/quizzes?gradeId=${encodeURIComponent(gradeId)}`),200);
  const quiz = quizzes.find(q => q.id === quizId);

  if (!quiz) {
    throw Error('Expected published TEST quiz not found');
  }
  await expect(page.getByText(quiz.title,{exact:true}).first()).toBeVisible(); await check(page,'quiz list');
  await page.goto(`/quiz/${quiz.id}`);
  await expect(page.getByText(quiz.title,{exact:true}).first()).toBeVisible();
  await check(page,'quiz intro');
  await page.getByRole('link',{name:'Về danh sách bài quiz',exact:true}).click();
  await expect(page).toHaveURL(/\/quiz$/);
  console.log(`G3B PASS ${browserName} ${width}x${height}`);
 });
}
