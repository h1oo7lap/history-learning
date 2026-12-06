import {test,expect} from '@playwright/test';
import {assertE2eEnvironment} from './support/environment';
import {createUserFixture} from './support/fixtures';
import {registerAndLogin} from './support/auth';
import {readApiData} from './support/api';
for (const width of [360,1024]) test(`G3E ${width} timed recovery`,async({context,page,browser,browserName})=>{
 test.setTimeout(180000); await page.setViewportSize({width,height:800});assertE2eEnvironment();
 const tag=process.env.HL_E2E_RUN_ID;if(!tag||!/^hl-e2e-g3e-[a-f0-9]{32}$/.test(tag))throw Error('Invalid run ID');
 const id=(s:string)=>`${tag}-${s}`;const headers={Origin:'http://localhost:3002'};
 let userIndex=0; const setup=async(c:typeof context)=>{const u=await registerAndLogin(c,{...createUserFixture(),email:`${tag}-${browserName}-${width}-${++userIndex}@example.com`});await readApiData(await c.request.patch('/api/users/me',{headers,data:{gradeId:id('grade')}}),200);await readApiData(await c.request.post(`/api/campaigns/${id('campaign')}/enroll`,{headers}),201);await readApiData(await c.request.post(`/api/campaigns/nodes/${id('node')}/start`,{headers}),201);return u;};
 const user=await setup(context);
 const api=`/api/campaigns/nodes/${id('node')}/activities/${id('timed_interaction')}/timed`;
 const href=`/campaigns/${id('campaign')}/nodes/${id('node')}/activities/${id('timed_interaction')}`;
 const snapshot=async(s:string)=>readApiData<{status:string}>(await context.request.get(`${api}/${s}`),200);
 const btn=(name:string)=>page.getByRole('button',{name,exact:true});
 const start=()=>btn('Bắt đầu nhiệm vụ');const retry=()=>btn('Thử lại yêu cầu đang chờ');const refresh=()=>btn('Kiểm tra lại phiên');
 const component=page.locator('section').filter({has:page.getByRole('heading',{name:'E2E timed_interaction',level:2,exact:true})});const alert=component.getByRole('alert');const key='history.activity.timed.v1:'+JSON.stringify([user.id,id('node'),id('timed_interaction')]);
 const stored=()=>page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)??'null'),key);
 const log=async(r:string)=>{await check(page); console.log('G3E PASS',browserName,width,r);};
 const check=async(p:typeof page)=>{await p.evaluate(async()=>{await document.fonts.ready;}); await expect.poll(()=>p.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);}; const active=`**${api}/active`;const startUrl=`**${api}/start`;
  // R01: observe the real browser AbortSignal.
 let interceptedAt = 0;
 let releaseRoute!: () => void;

 const routeGate = new Promise<void>(resolve => {
   releaseRoute = resolve;
 });

 await page.addInitScript((activePath: string) => {
   const originalFetch = window.fetch;

   const probe = {
     requests: 0,
     hasSignal: false,
     startedAt: 0,
     abortedAt: 0,
     abortCount: 0,
   };

   Object.assign(window, {
     __hlTimedAbortProbe: probe,
   });

   window.fetch = function (
     input: RequestInfo | URL,
     init?: RequestInit
   ): Promise<Response> {
     const url = new URL(
       input instanceof Request
         ? input.url
         : String(input),
       window.location.href
     );

     if (url.pathname === activePath) {
       const signal =
         init?.signal ??
         (input instanceof Request
           ? input.signal
           : undefined);

       probe.requests += 1;
       probe.hasSignal = Boolean(signal);
       probe.startedAt = performance.now();

       signal?.addEventListener(
         'abort',
         () => {
           probe.abortedAt = performance.now();
           probe.abortCount += 1;
         },
         { once: true }
       );
     }

     return originalFetch.call(window, input, init);
   };
 }, `${api}/active`);

 const readAbortProbe = () =>
  page.evaluate(() => {
    const probe = (
      window as Window & {
        __hlTimedAbortProbe?: {
          requests: number;
          hasSignal: boolean;
          startedAt: number;
          abortedAt: number;
          abortCount: number;
        };
      }
    ).__hlTimedAbortProbe;

    if (!probe) {
      throw new Error('Timed abort probe is not initialized');
    }

    return probe;
  });

 await page.route(active, async route => {
   interceptedAt = Date.now();

   // Do not abort or fulfill before the browser
   // has demonstrated its own cancellation.
   await routeGate;

   await route.abort().catch(() => {});
 });

 try {
   await page.goto(href);

   await expect
     .poll(() => interceptedAt)
     .toBeGreaterThan(0);

   await expect
     .poll(
       async () => (await readAbortProbe()).abortCount,
       { timeout: 22000 }
     )
     .toBeGreaterThan(0);

   const probe = await readAbortProbe();

   expect(probe.hasSignal).toBe(true);
   expect(probe.requests).toBeGreaterThan(0);

   const elapsed =
     probe.abortedAt - probe.startedAt;

   expect(elapsed).toBeGreaterThanOrEqual(14000);

   console.log(
     'R01 BROWSER ABORT VERIFIED',
     browserName,
     Math.round(elapsed),
     'ms'
   );

   await expect(alert).toBeVisible();
   await expect(refresh()).toBeEnabled();
   await expect(start()).toBeDisabled();
 } finally {
   releaseRoute();
   await page.unroute(active);
 }

 await refresh().click();
 await expect(start()).toBeEnabled();

 await log('R01');
 for(const [r,body] of [['R05','{broken'],['R06',JSON.stringify({success:true,data:{sessionId:'invalid'}})]]){
 await page.route(active,route=>route.fulfill({status:200,contentType:'application/json',body}));await page.reload();await expect(alert).toBeVisible();await expect(refresh()).toBeEnabled();await expect(start()).toBeDisabled();await page.unroute(active);await refresh().click();await expect(start()).toBeEnabled();await log(r);
 }
 // R03: forward to real backend, verify committed session, then drop response.
 let committed!:{sessionId:string};let original!:Record<string,unknown>;
 await page.route(startUrl,async route=>{original=route.request().postDataJSON();const response=await route.fetch();expect(response.ok()).toBe(true);committed=(await response.json()).data;await route.abort('failed');});
 await start().click();await expect(retry()).toBeEnabled();await expect(alert).toBeVisible();await page.unroute(startUrl);
 expect(committed.sessionId).toBeTruthy();expect((await snapshot(committed.sessionId)).status).toBe('ACTIVE');expect((await stored()).pending.body).toEqual(original);await log('R03-commit');
 // R02/R10: offline retries preserve the exact pending key.
 await context.setOffline(true);try{for(let i=0;i<3;i++){await retry().click();await expect(alert).toBeVisible();await expect(retry()).toBeEnabled();expect((await stored()).pending.body).toEqual(original);}}finally{await context.setOffline(false);}await log('R02');await log('R10');
 await page.reload();await expect(retry()).toBeEnabled();expect((await stored()).pending.body).toEqual(original);
 const replay=page.waitForResponse(r=>new URL(r.url()).pathname===api+'/start'&&r.request().method()==='POST');await retry().click();const response=await replay;expect(response.request().postDataJSON()).toEqual(original);expect((await response.json()).data.sessionId).toBe(committed.sessionId);await expect(btn('Hủy nhiệm vụ')).toBeEnabled();await log('R03');await log('R04');
 const tab=await context.newPage(); await tab.setViewportSize({width,height:800});
 const cancel=tab.getByRole('button',{name:'Hủy nhiệm vụ',exact:true});
 await tab.goto(href);await expect(cancel).toBeEnabled();await cancel.click();await expect(tab.getByText('Đã hủy phiên.',{exact:true})).toBeVisible();await page.reload();await expect(page.getByText('Đã hủy phiên.',{exact:true})).toBeVisible();await log('R07');
 const clock=page.locator('div.rounded-lg').filter({hasText:'Thời gian còn lại'});const frozen=await clock.innerText();await page.waitForTimeout(1200);expect(await clock.innerText()).toBe(frozen);
 // R11: authenticated, enrolled outsider with own node progress.
 const outsider=await browser.newContext({baseURL:'http://localhost:3002'});try{await setup(outsider);expect((await outsider.request.get(`${api}/${committed.sessionId}`)).status()).toBe(404);}finally{await outsider.close();}await log('R11');
 // Start B on primary, let second tab finalize on real expiry; block primary finalize.
 const begin=async()=>{const p=page.waitForResponse(r=>new URL(r.url()).pathname===api+'/start'&&r.request().method()==='POST');await start().click();return (await (await p).json()).data.sessionId as string;};
 const b=await begin();await page.route(`**${api}/${b}/finalize`,r=>r.abort());await tab.reload();await expect(cancel).toBeEnabled();await expect(tab.getByText('Hết thời gian — 0/100. Bạn có thể thử lại.',{exact:true})).toBeVisible({timeout:35000});expect((await snapshot(b)).status).toBe('EXPIRED');await page.unroute(`**${api}/${b}/finalize`);await page.reload();await expect(page.getByText('Hết thời gian — 0/100. Bạn có thể thử lại.',{exact:true})).toBeVisible();await log('R08');
 const c=await begin();await tab.reload();await expect(tab.getByRole('button',{name:'Plant',exact:true})).toBeEnabled();await tab.getByRole('button',{name:'Plant',exact:true}).click();await expect(tab.getByText('Đã hoàn thành — 100/100',{exact:true})).toBeVisible();expect((await snapshot(c)).status).toBe('COMPLETED');await page.reload();await expect(page.getByText('Đã hoàn thành — 100/100',{exact:true})).toBeVisible();await expect(start()).toHaveCount(0);await expect(page.getByText('Thời gian còn lại',{exact:false})).toHaveCount(0);await log('R09');await log('R12');await check(tab); await tab.close();
});
