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
const browser=await chromium.launch({headless:true});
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
    await page.getByLabel('მარკა',{exact:true}).selectOption('Toyota');
    await page.getByLabel('მოდელი',{exact:true}).selectOption('*');
    await page.getByLabel('კატეგორია',{exact:true}).selectOption('*');
    await page.getByRole('button',{name:'სპეციალიზაციის დამატება'}).click();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isEnabled(),true);
    await page.getByRole('button',{name:'სპეციალიზაციის ამოშლა'}).click();
    assert.equal(await page.getByRole('button',{name:'რეგისტრაცია',exact:true}).isDisabled(),true);
  }
  assert.deepEqual(errors,[],name+' JS errors');assert.deepEqual(missing,[],name+' missing local assets');await page.close();console.log('PASS browser smoke: '+name);
 }
 const removed=await browser.newPage();
 const response=await removed.goto(base+'admin.html');assert.equal(response.status(),404,'retired admin page must return 404');await removed.close();
}finally{await browser.close();await new Promise(r=>server.close(r))}
