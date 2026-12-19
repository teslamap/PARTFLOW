import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(process.env.PARTFLOW_BROWSER_PACKAGE||'/tmp/partflow-browser/package.json');
const {chromium}=require('playwright');
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost'),p=resolve(root,decodeURIComponent(url.pathname.replace(/^\/PARTFLOW\//,'')));if(!p.startsWith(root+sep)||!(await stat(p)).isFile())throw Error('missing');res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,base=origin+'/PARTFLOW/';
const browser=await chromium.launch({headless:true,...(process.env.PARTFLOW_CHROMIUM?{executablePath:process.env.PARTFLOW_CHROMIUM}: {})});
try{
 for(const name of ['customer','shop','superadmin','mobile-customer','app','towing','services']){
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],missing=[];
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)missing.push(r.url())});
  // Old shared demo links should now open the ordinary entry screen.
  await page.goto(base+name+'.html?demo=1');
  const selector=['mobile-customer','app'].includes(name)?'.mc-auth':'.auth-card';
  await page.locator(selector).first().waitFor({timeout:20000});
  if(name==='services')assert.equal(new URL(page.url()).pathname,'/PARTFLOW/customer.html');
  assert.equal(await page.locator('a[href*="services.html"]').count(),0);
  assert.equal(await page.locator('.demo-toggle,.demo-banner,.mc-demo,.mc-demo-link,a[href*="demo=1"]').count(),0,name+' exposes demo UI');
  if(name==='shop'){
    assert.equal(await page.locator('.sidebar').count(),0);
    await page.getByRole('button',{name:'არ გაქვს ანგარიში? დარეგისტრირდი'}).click();
    for(const field of ['shopName','shopCity','shopPhone'])assert.equal(await page.locator('[name="'+field+'"][required]').count(),1);
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isDisabled(),true);
    await page.getByRole('checkbox',{name:'ახალი',exact:true}).check();
    await page.getByRole('checkbox',{name:'მეორადი',exact:true}).check();
    await page.getByRole('checkbox',{name:'ავტომობილები',exact:true}).check();
    const brandList=page.getByRole('region',{name:'ავტომობილის მარკები'});
    const partList=page.getByRole('region',{name:'ნაწილების კატეგორიები'});
    await brandList.getByRole('checkbox',{name:'Toyota',exact:true}).check();
    const toyota=page.getByRole('group',{name:'Toyota მოდელები'});
    await toyota.getByRole('checkbox',{name:'Prius',exact:true}).check();
    await toyota.getByRole('checkbox',{name:'Camry',exact:true}).check();
    await toyota.getByRole('button',{name:'დასრულება'}).click();
    assert.equal(await toyota.count(),0);
    assert.equal(await brandList.getByRole('checkbox',{name:'Toyota',exact:true}).isChecked(),true);
    await brandList.getByRole('checkbox',{name:'BMW',exact:true}).check();
    const bmw=page.getByRole('group',{name:'BMW მოდელები'});
    await bmw.getByRole('checkbox',{name:'ყველა მოდელი',exact:true}).check();
    await bmw.getByRole('button',{name:'დასრულება'}).click();
    await brandList.getByRole('button',{name:'Toyota მოდელების შეცვლა'}).click();
    assert.equal(await toyota.getByRole('checkbox',{name:'Prius',exact:true}).isChecked(),true);
    assert.equal(await toyota.getByRole('checkbox',{name:'Camry',exact:true}).isChecked(),true);
    await toyota.getByRole('button',{name:'დასრულება'}).click();
    await partList.getByRole('checkbox',{name:'განათება',exact:true}).check();
    await partList.getByRole('checkbox',{name:'ძარის ნაწილები',exact:true}).check();
    await partList.getByRole('checkbox',{name:'საბურავები და დისკები',exact:true}).check();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await brandList.getByRole('checkbox',{name:'Honda',exact:true}).check();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isDisabled(),true);
    await brandList.getByRole('checkbox',{name:'Honda',exact:true}).uncheck();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await brandList.getByRole('checkbox',{name:'ყველა მარკა',exact:true}).check();
    assert.equal(await brandList.getByRole('checkbox',{name:'Toyota',exact:true}).count(),0);
    await partList.getByRole('checkbox',{name:'ყველა კატეგორია',exact:true}).check();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await page.getByRole('checkbox',{name:'მოტოტექნიკა',exact:true}).check();
    const moto=page.getByRole('group',{name:'მოტოტექნიკა',exact:true});
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isDisabled(),true);
    await moto.getByRole('checkbox',{name:'Honda',exact:true}).check();
    const honda=moto.getByRole('group',{name:'Honda მოდელები'});
    await honda.getByRole('checkbox',{name:'ყველა მოდელი',exact:true}).check();
    await honda.getByRole('button',{name:'დასრულება'}).click();
    await moto.getByRole('checkbox',{name:'ჯაჭვი და ვარსკვლავები',exact:true}).check();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await page.getByRole('checkbox',{name:'სპეცტექნიკა',exact:true}).check();
    const special=page.getByRole('group',{name:'სპეცტექნიკა',exact:true});
    await special.getByRole('checkbox',{name:'Caterpillar',exact:true}).check();
    await special.getByRole('checkbox',{name:'320',exact:true}).check();
    await special.getByRole('button',{name:'დასრულება'}).click();
    await special.getByRole('checkbox',{name:'ჰიდრავლიკა',exact:true}).check();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await page.getByRole('checkbox',{name:'მოტოტექნიკა',exact:true}).uncheck();
    assert.equal(await moto.count(),0);
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await brandList.getByRole('checkbox',{name:'ყველა მარკა',exact:true}).uncheck();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isDisabled(),true);
  }
  assert.deepEqual(errors,[],name+' JS errors');assert.deepEqual(missing,[],name+' missing local assets');await page.close();console.log('PASS browser smoke: '+name);
 }
 const {createServer: createVite}=await import('vite');
 const react=(await import('@vitejs/plugin-react')).default;
 const fixture=await createVite({configFile:false,plugins:[react()],server:{host:'127.0.0.1',port:0,strictPort:false},logLevel:'error'});
 await fixture.listen();
 try {
  const fixtureOrigin='http://127.0.0.1:'+fixture.httpServer.address().port;
  for(const mode of ['desktop','responsive','mobile']){
   const mobile=mode==='mobile';
   const page=await browser.newPage({viewport:mode==='desktop'?{width:1440,height:900}:{width:390,height:844}});
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>route.request().url().startsWith(fixtureOrigin)?route.continue():route.abort());
   await page.goto(fixtureOrigin+'/tests/customer-home-test.html'+(mobile?'?mobile':''));
   await page.locator('.pfh').waitFor();
   assert.equal(await page.locator('.pfh-request').count(),mobile?1:2);
   assert.equal(await page.locator('.pfh-offer').count(),1);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,mode+' home layout overflow');
   await page.locator('.pfh-view').click();
   await page.getByRole('dialog').waitFor();
   assert.equal(await page.getByRole('dialog').getByRole('button',{name:'დადასტურება',exact:true}).count(),1);
   await page.getByRole('dialog').getByRole('button',{name:'დახურვა',exact:true}).click();
   await page.locator('.pfh-primary').click();
   await page.getByRole('dialog').waitFor();
   await page.getByRole('dialog').getByRole('button',{name:'დახურვა',exact:true}).click();
   // An existing saved legacy preference must no longer activate the old home.
   await page.evaluate(()=>localStorage.setItem('partflow.customer.home.layout','legacy'));
   await page.reload();
   await page.locator('.pfh').waitFor();
   assert.equal(await page.locator('.pfh-layout-switch').count(),0);
   assert.equal(await page.getByRole('button',{name:'უკან დაბრუნება',exact:true}).count(),0);
   const back=page.getByRole('button',{name:'უკან დაბრუნება',exact:true});
   const visit=async(label)=>{
    if(mobile){await page.getByRole('button',{name:'ნავიგაციის გახსნა'}).click();await page.locator('.mc-drawer-item').filter({hasText:label}).click()}
    else {const menu=page.getByRole('button',{name:'მენიუ',exact:true});if(await menu.isVisible())await menu.click();await page.locator('#panel-navigation').getByRole('button',{name:label,exact:true}).click()}
   };
   await page.locator('.pfh-stat-request').click();
   await back.waitFor();
   assert.equal(await page.locator('.pfh').count(),0);
   assert.equal(await page.locator(mobile?'.mc-request':'.request-card').count(),mobile?1:2);
   const search=page.locator(mobile?'.mc-search input':'.filter-bar .search input');
   await search.fill('ფარი');
   await page.locator(mobile?'.mc-filters button':'.tabs button').nth(1).click();
   assert.equal(await page.locator(mobile?'.mc-request':'.request-card').count(),1);
   await visit('შეთავაზებები');
   await back.click();
   assert.equal(await search.inputValue(),'ფარი');
   assert.equal(await page.locator(mobile?'.mc-filters button':'.tabs button').nth(1).evaluate(el=>el.classList.contains('active')||el.classList.contains('selected')),true);
   assert.equal(await page.locator(mobile?'.mc-request':'.request-card').count(),1);
   await back.click();
   await page.locator('.pfh').waitFor();
   assert.equal(await back.count(),0);
   await page.locator('.pfh-secondary').click();
   await back.waitFor();
   await back.click();
   await page.locator('.pfh').waitFor();
   await page.locator('.pfh-stat-offer').click();
   await back.waitFor();
   await back.click();
   await page.locator('.pfh').waitFor();
   assert.deepEqual(errors,[],mode+' customer home errors');
   await page.close();
   console.log('PASS customer home, previous-page navigation and filter restoration: '+mode);
  }
  for(const mobile of [false,true]){
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:900,height:900}});
   await page.route('**/*',route=>route.request().url().startsWith(fixtureOrigin)?route.continue():route.abort());
   await page.goto(fixtureOrigin+'/tests/wheel-form-test.html'+(mobile?'?mobile':''));
   const wizard=page.locator('.pf-request-wizard');
   const next=wizard.getByRole('button',{name:'გაგრძელება',exact:true});
   const publish=wizard.getByRole('button',{name:'მოთხოვნის გამოქვეყნება',exact:true});
   const back=wizard.getByRole('button',{name:'უკან',exact:true});
   await wizard.getByRole('button',{name:'საბურავები და დისკები',exact:true}).click();
   await next.click();
   assert.equal(await wizard.locator('[name="brand"],[name="model"],[name="year"]').count(),0);
   assert.equal(await wizard.locator('[name="tireWidth"][required]').count(),0);
   await wizard.locator('[name="tireWidth"]').fill('225');
   await wizard.locator('[name="tireProfile"]').fill('45');
   await wizard.locator('[name="tireDiameter"]').fill('18');
   await wizard.locator('[name="wheelSeason"]').selectOption('ზამთრის');
   await next.click();await publish.click();
   await page.waitForFunction(()=>document.querySelector('#result').textContent.includes('225/45 R18'));
   await back.click();await back.click();
   await wizard.locator('[name="wizardWheelKind"]').selectOption('დისკი');
   await next.click();
   assert.equal(await wizard.locator('[name="brand"][required],[name="model"][required],[name="year"][required]').count(),3);
   assert.equal(await wizard.getByRole('textbox',{name:'მარკის ძიება'}).count(),0);
   assert.equal(await wizard.getByRole('textbox',{name:'მოდელის ძიება'}).count(),0);
   await next.click();
   assert.equal(await wizard.locator('[name="tireWidth"]').count(),0);
   await wizard.locator('[name="rimDiameter"]').fill('18');
   await wizard.locator('[name="rimWidth"]').fill('8');
   await wizard.locator('[name="rimHoles"]').selectOption('5');
   await wizard.locator('[name="rimPcd"]').fill('114.3');
   await wizard.locator('[name="rimOffset"]').fill('45');
   await next.click();await publish.click();
   await page.waitForFunction(()=>document.querySelector('#result').textContent.includes('5×114.3'));
   await back.click();await back.click();await back.click();
   await wizard.getByRole('button',{name:'ავტომობილის ნაწილები',exact:true}).click();await next.click();await next.click();
   // Three-level modal path, including optional positioning and details.
   await wizard.locator('.pf-catalog-tile').filter({hasText:'ძარის ნაწილები'}).click();
   let modal=page.locator('.pf-catalog-modal');
   await modal.getByRole('button',{name:/კარები და სარკეები/}).click();
   await modal.locator('.pf-catalog-result').filter({has:page.locator('small').filter({hasText:/^Door$/})}).click();
   await modal.getByLabel('მდებარეობა (არასავალდებულო)').selectOption('წინა მარცხენა');
   await modal.getByRole('button',{name:'დადასტურება'}).click();
   // Global search from all 563 entries, three additional categories.
   for(const [term,id] of [['headlight','Headlight'],['ABS ECU','ABS ECU'],['engine block','Engine Block']]){
    await wizard.getByRole('button',{name:'მოძებნე ნაწილი...'}).click();
    await modal.getByRole('searchbox',{name:'ნაწილის ძიება'}).fill(term);
    await modal.locator('.pf-catalog-result').filter({has:page.locator('small').filter({hasText:new RegExp('^'+id+' ·')})}).first().click();
    await modal.getByRole('button',{name:'დადასტურება'}).click();
   }
   assert.equal(await wizard.locator('.pf-catalog-selected>div').count(),4);
   await next.click();await back.click();
   assert.equal(await wizard.locator('.pf-catalog-selected>div').count(),4);
   await next.click();await publish.click();
   await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#result').textContent).length===4}catch{return false}});
   const requests=JSON.parse(await page.locator('#result').textContent());
   assert.equal(new Set(requests.map(r=>r.category)).size,4);
   assert(requests.some(r=>r.description.includes('წინა მარცხენა')));
   await back.click();
   // No third-level selection: confirm an entire assembly in any subcategory.
   await wizard.locator('.pf-catalog-tile').filter({hasText:'ელექტროობა და ელექტრონიკა'}).click();
   await modal.getByRole('button',{name:/მაღალი ძაბვის ბატარეა/}).click();
   assert.equal(await modal.locator('.pf-catalog-result').count(),18);
   await modal.getByRole('button',{name:'დადასტურება'}).click();
   assert.equal(await wizard.locator('.pf-catalog-selected>div').count(),5);
   await wizard.locator('.pf-catalog-tile').filter({hasText:'ძარის ნაწილები'}).click();
   await modal.getByRole('button',{name:/ბამპერები და ცხაური/}).click();
   await modal.getByRole('button',{name:'დადასტურება'}).click();
   assert.equal(await wizard.locator('.pf-catalog-selected>div').count(),6);
   await next.click();await publish.click();
   await page.waitForFunction(()=>{try{return JSON.parse(document.querySelector('#result').textContent).length===6}catch{return false}});
   const wholeRequests=JSON.parse(await page.locator('#result').textContent());
   assert(wholeRequests.some(r=>r.part==='მაღალი ძაბვის ბატარეა (სრულად)'&&r.description.includes('ბატარეის გაგრილების ვენტილატორი')));
   assert(wholeRequests.some(r=>r.part==='ბამპერები და ცხაური (სრულად)'));

   await page.close();
   console.log('PASS actual wheel request form: '+(mobile?'mobile':'desktop'));
  }
 }finally{await fixture.close()}
 const removed=await browser.newPage();
 const response=await removed.goto(base+'admin.html');assert.equal(response.status(),404,'retired admin page must return 404');await removed.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
