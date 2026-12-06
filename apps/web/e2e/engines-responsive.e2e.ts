import {test,expect,type Page} from '@playwright/test';
import {assertE2eEnvironment} from './support/environment';
import {createUserFixture} from './support/fixtures';
import {registerAndLogin} from './support/auth';
import {readApiData} from './support/api';
const kinds=['identification','classification','matching','ordering','decision','exploration','placement','sequence_action','grid_navigation'];
async function answer(page:Page,kind:string,good:boolean){
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 switch(kind){
 case 'identification':case 'decision':await page.getByRole('radio',{name:good?'Item A':'Item B'}).check();break;
 case 'classification':case 'matching':await page.locator('fieldset select').nth(0).selectOption(good?'x':'y');await page.locator('fieldset select').nth(1).selectOption(good?'y':'x');break;
 case 'ordering':if(good)await button('Di chuyển mục 2 lên').click();break;
 case 'exploration':await page.getByRole('button',{name:/Item A/}).click();await expect(button('Nộp đáp án')).toBeDisabled();await page.getByRole('button',{name:/Item B/}).click();break;
 case 'placement':await page.getByRole('button',{name:/^Item A/}).click();await button(good?'Group X, vị trí 1':'Group Y, vị trí 2').click();await page.getByRole('button',{name:/^Item B/}).click();await button(good?'Group Y, vị trí 2':'Group X, vị trí 1').click();break;
 case 'sequence_action':await button(good?'Good action':'Bad action').click();break;
 case 'grid_navigation':for(const move of good?['Phải','Phải','Xuống','Xuống']:['Xuống'])await button(move).click();break;
 }
}
for(const width of [360,1024]) test(`G3CD ${width} nine engines`,async({context,page,browserName})=>{
 await page.setViewportSize({width,height:800});
 test.setTimeout(240000);assertE2eEnvironment();
 const tag=process.env.HL_E2E_RUN_ID;if(!tag||!/^hl-e2e-g3cd-[a-f0-9]{32}$/.test(tag))throw Error('Invalid run ID');
 const id=(s:string)=>`${tag}-${s}`;const headers={Origin:'http://localhost:3002'};
 const user=await registerAndLogin(context,{...createUserFixture(),email:`${tag}-${browserName}-${width}@example.com`});
 const check=async(label:string)=>{await page.evaluate(async()=>{await document.fonts.ready});await expect.poll(()=>page.evaluate(()=>Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-document.documentElement.clientWidth),{message:label}).toBeLessThanOrEqual(1);};
 await readApiData(await context.request.patch('/api/users/me',{headers,data:{gradeId:id('grade')}}),200);
 await readApiData(await context.request.post(`/api/campaigns/${id('campaign')}/enroll`,{headers}),201);
 await readApiData(await context.request.post(`/api/campaigns/nodes/${id('node')}/start`,{headers}),201);
 for(const kind of kinds)await test.step(kind,async()=>{
 const api=`/api/campaigns/nodes/${id('node')}/activities/${id(kind)}`;
 const href=`/campaigns/${id('campaign')}/nodes/${id('node')}/activities/${id(kind)}`;
 const state=await readApiData<{config:{kind:string}&Record<string,unknown>}>(await context.request.get(api),200);expect(state.config.kind).toBe(kind);expect(state.config).not.toHaveProperty('validation');
 await page.goto(href);await expect(page.getByRole('heading',{name:`E2E ${kind}`,exact:true})).toBeVisible();
 await check(`${kind} initial`);
 const submit=page.getByRole('button',{name:'Nộp đáp án',exact:true});
 if(kind!=='ordering')await expect(submit).toBeDisabled();
 for(const good of kind==='exploration'?[true]:[false,true]){
 if(good && kind!=='exploration') {await page.reload();await expect(page.getByRole('heading',{name:`E2E ${kind}`,exact:true})).toBeVisible();}
 await answer(page,kind,good);await check(`${kind} answered`);await expect(submit).toBeEnabled();
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname===`${api}/submit`&&r.request().method()==='POST');
 await submit.click();const response=await responsePromise;expect(response.ok()).toBe(true);
 const body=await response.json();expect(body.success).toBe(true);expect(body.data.passed).toBe(good);expect(body.data.score).toBe(good?100:0);
 await expect(page.getByText(`Điểm: ${good?100:0}/100`,{exact:true})).toBeVisible();
 }
 await expect.poll(async()=> (await readApiData<{completed:boolean}>(await context.request.get(api),200)).completed).toBe(true);
 await page.reload();await expect(page.getByText('Điểm: 100/100',{exact:true})).toBeVisible();await expect(submit).toHaveCount(0);
 await check(`${kind} review`);
 console.log('ENGINE PASS',browserName,width,kind,user.id);
 });
});
