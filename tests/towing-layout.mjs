import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
// Browser-only entry selection is needed at module initialization; no live
// Firebase calls run during server rendering (all subscriptions are effects).
globalThis.document={documentElement:{dataset:{role:'customer'}}};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>null,setItem:()=>{},removeItem:()=>{}}});
globalThis.location={search:'',href:'http://localhost/customer.html'};
const server=await createServer({server:{middlewareMode:true},appType:'custom',plugins:[{name:'isolated-test-firebase',enforce:'pre',resolveId(source,importer){if(source==='./firebase'&&importer?.includes('/src/'))return 'virtual:test-firebase'},load(id){if(id==='virtual:test-firebase')return 'export const auth={currentUser:null},db={},app={},config={},appCheckReady=Promise.resolve(false);export async function androidAppCheckToken(){return null}';}}]});
try{
 const {CustomerTowing,TowDriverPanel,TowDriverApprovals}=await server.ssrLoadModule('/src/towing-ui.tsx');
 const towingSource=await readFile(new URL('../src/towing-ui.tsx',import.meta.url),'utf8');
 const {AdminShopMap,CustomerShopMap}=await server.ssrLoadModule('/src/shop-map.tsx');
 const allShops=Array.from({length:350},(_,i)=>({id:'s'+i,name:'Map Shop '+i,city:'ბათუმი',status:'approved'}));allShops.push({...allShops[0],id:"legacy",name:"Hidden service",businessType:"auto_service"});const adminMap=renderToStaticMarkup(createElement(AdminShopMap,{demo:true,shops:allShops}));assert.match(adminMap,/Map Shop 349/);assert.doesNotMatch(adminMap,/Hidden service/);assert.match(adminMap,/pf-map-large/);
 const chosen=renderToStaticMarkup(createElement(CustomerShopMap,{data:{user:{id:'u'},shops:[{id:'winner',name:'Winning shop',city:'ბათუმი'},{id:'loser',name:'Competing shop',city:'თბილისი'}],requests:[{id:'r',ownerId:'u',acceptedOfferId:'o',part:'Part'}],offers:[{id:'o',requestId:'r',shopId:'winner'}]}}));assert.match(chosen,/Winning shop/);assert.doesNotMatch(chosen,/Competing shop/);
 const {TowingApp}=await server.ssrLoadModule('/src/towing-app.tsx');
 const App=(await server.ssrLoadModule('/src/partflow.tsx')).default;
 const render=(C,props={})=>renderToStaticMarkup(createElement(C,{user:{name:'Test',role:'customer'},demo:true,...props}));
 const customer=render(CustomerTowing),scheduled=render(CustomerTowing,{initialMode:'intercity'}),driver=render(TowDriverPanel),admin=render(TowDriverApprovals,{user:{name:'Superadmin',role:'superadmin'}});
 assert.match(customer,/SOS — სასწრაფო/);assert.match(customer,/შენი მდებარეობა ავტომატურად განისაზღვრება/);assert.match(customer,/მონიშნე მხოლოდ დანიშნულების წერტილი/);assert.match(customer,/დანიშნულების წერტილის არჩევა/);assert.doesNotMatch(customer,/name="origin"|name="vehicle"|name="phone"|name="condition"/);
 const liveCustomer=render(CustomerTowing,{demo:false});assert.match(liveCustomer,/ანგარიშის ნომერი იტვირთება/);assert.match(liveCustomer,/<button[^>]*disabled[^>]*>SOS გამოძახება/);
 assert.doesNotMatch(customer,/მძღოლის რეგისტრაცია|დამტკიცებაზე გაგზავნა|მძღოლების დამტკიცება/);
 assert.match(scheduled,/name="pickupAt"/);assert.match(scheduled,/type="datetime-local" required/);
 assert.match(scheduled,/რუკაზე აირჩიე საწყისი ადგილი ან გამოიყენე შენი მდებარეობა/);assert.match(scheduled,/დანიშნულების წერტილი/);
 assert.match(driver,/მოთხოვნა იძებნება/);assert.match(driver,/tow-driver-map-screen/);assert.match(driver,/aria-label="გამოძახებების სია"/);assert.match(driver,/tow-weekly-notch/);assert.match(driver,/tow-map-menu-button/);assert.match(driver,/ჩემი მდებარეობა/);
 assert.match(towingSource,/onPointerDown/);assert.match(towingSource,/onPointerUp/);assert.match(towingSource,/setPointerCapture\(e\.pointerId\)/);assert.match(towingSource,/setTimeout\(\(\)=>setNotice\(''\),2800\)/);assert.match(towingSource,/დღე.*კვირა.*თვე.*შუალედი/);assert.match(towingSource,/მძღოლის პროფილი/);
 for(const html of [driver,admin])assert.doesNotMatch(html,/name="origin"|name="destination"|name="pickupAt"/);
 assert.doesNotMatch(admin,/დამტკიცებაზე გაგზავნა/);
 assert.match(render(TowDriverPanel,{mapPanel:'all'}),/დასრულებული გამოძახებები ჯერ არ არის/);
 assert.match(render(TowDriverPanel,{mapPanel:'profile'}),/tow-driver-profile/);
 const driverPage=render(TowingApp);assert.match(driverPage,/tow-app-theme/);assert.doesNotMatch(driverPage,/class="sidebar\b|tow-map-menu-layer/);assert.match(driverPage,/tow-driver-map-screen/);assert.doesNotMatch(driverPage,/ჩემი გარაჟი|ავტოსერვისები|ნაწილის დამატება/);
 for(const role of ['shop','superadmin']){const html=render(App,{initialRole:role,initialDemo:true});assert.doesNotMatch(html,/ავტოსერვის|SOS \/ დაგეგმილი|SOS — ევაკუატორის გამოძახება|name="pickupAt"|მძღოლის რეგისტრაცია/);}
 const shopPage=render(App,{initialRole:'shop',initialDemo:true});assert.match(shopPage,/pf-shop-weekly-notch/);assert.match(shopPage,/კვირის თანხა/);assert.doesNotMatch(render(App,{initialRole:'customer',initialDemo:true}),/pf-shop-weekly-notch/);
 const {financeRange,financeAmount,financeKey,financeSummary}=await import('../src/shop-finance.mjs');
 const now=new Date(2026,11,17,15),week=financeRange('week',now);assert.equal(new Date(week.start).getDate(),14);
 const confirmed={id:'paid',requestId:'paid',offerId:'paid_shop',ownerId:'buyer',shopId:'shop',status:'confirmed',dispute:'none',createdAt:now.getTime(),updatedAt:now.getTime(),version:0,confirmationId:'paid_shop',confirmationVersion:2};
 const quote={requestId:'paid',offerId:'paid_shop',ownerId:'buyer',shopId:'shop',status:'accepted',version:2,price:400,serviceAvailable:true,servicePrice:35};
 assert.equal(financeAmount(confirmed,quote),435);assert.equal(financeAmount(confirmed,{...quote,version:1}),null);
 assert.equal(financeAmount({...confirmed,confirmationId:null},quote),435);
 const old={...confirmed,id:'old',status:'completed',dispute:'resolved',createdAt:new Date(2026,11,1).getTime(),updatedAt:now.getTime()},cancelled={...confirmed,id:'cancelled',status:'cancelled'};
 const records={[financeKey(confirmed)]:{confirmedAt:now.getTime(),amount:435},[financeKey(old)]:{confirmedAt:old.createdAt,amount:80},[financeKey(cancelled)]:{confirmedAt:now.getTime(),amount:100}};
 assert.equal(financeSummary([confirmed,old,cancelled],records,week).amount,435);
 for(const status of ['preparing','shipped','delivered','completed']){const changed={...confirmed,status,version:4};assert.equal(financeSummary([changed],{[financeKey(changed)]:{confirmedAt:now.getTime(),amount:435}},week).amount,435);}
 assert.equal(financeSummary([confirmed,old,cancelled],records,financeRange('all',now)).amount,515);
 assert.equal(financeSummary([confirmed,old],records,financeRange('custom',now,'2026-12-01','2026-12-01')).amount,80);
 assert.equal(financeSummary([confirmed],{},week).pending,1);
 assert.equal(financeSummary([confirmed],{[financeKey(confirmed)]:{confirmedAt:now.getTime(),amount:null}},week).missing,1);
 const extra={id:'extra',requestId:'paid',offerId:'paid_shop',ownerId:'buyer',shopId:'shop',status:'accepted',part:'დამატებითი ნაწილი',price:100,updatedAt:now.getTime()};
 assert.equal(financeSummary([confirmed],records,week,[extra]).amount,535);
 assert.equal(financeSummary([confirmed],records,week,[extra,{...extra,id:'pending',status:'pending'},{...extra,id:'declined',status:'declined'},{...extra,id:'wrong',shopId:'wrong'}]).amount,535);
 assert.equal(financeSummary([{...confirmed,status:'cancelled'}],records,week,[extra]).amount,0);
 assert.equal(financeSummary([confirmed],records,week,[extra,extra]).amount,535);
 const superadminPage=render(App,{initialRole:'superadmin',initialDemo:true});for(const label of ['მაღაზიების მართვა','მომხმარებლები','კატეგორიები','მხარდაჭერა','ინფრასტრუქტურა'])assert.ok(superadminPage.includes(label),'Superadmin retains '+label);
 const MobileCustomer=(await server.ssrLoadModule('/src/mobile-customer.tsx')).default;const mobile=render(MobileCustomer,{testFixture:true});assert.match(mobile,/SOS — ევაკუატორი/);assert.match(mobile,/დაგეგმილი გადაყვანა/);assert.doesNotMatch(mobile,/მძღოლის რეგისტრაცია/);
 const customerPage=render(App,{initialRole:'customer',initialDemo:true});assert.doesNotMatch(customerPage,/ავტოსერვის/);assert.match(customerPage,/SOS — ევაკუატორის გამოძახება/);assert.match(customerPage,/დაგეგმილი გადაყვანა/);
 for(const html of [customerPage,mobile]){
  assert.match(html,/class="pfh"/);assert.match(html,/ბოლო მოთხოვნები/);assert.match(html,/მიღებული შეთავაზებები/);
  assert.match(html,/წინა მარცხენა ფარი/);assert.match(html,/შეთავაზების ნახვა/);assert.doesNotMatch(html,/ძველ ხედზე დაბრუნება|ახალ ხედზე გადასვლა|pf-customer-back/);
 }
 for(const role of ['shop','superadmin'])assert.doesNotMatch(render(App,{initialRole:role,initialDemo:true}),/class="pfh"/);
 globalThis.localStorage.getItem=key=>key==='partflow.customer.home.layout'?'legacy':null;
 for(const html of [render(App,{initialRole:'customer',initialDemo:true}),render(MobileCustomer,{testFixture:true})]){
  assert.match(html,/class="pfh"/);assert.doesNotMatch(html,/ძველ ხედზე დაბრუნება|ახალ ხედზე გადასვლა/);
 }
 globalThis.localStorage.getItem=()=>null;
 globalThis.location.search='?view=map';
 for(const html of [render(App,{initialRole:'customer',initialDemo:true}),render(MobileCustomer,{testFixture:true})])assert.match(html,/aria-label="უკან დაბრუნება"/);
 globalThis.location.search='';
 console.log('PASS: compact customer home only, inner-page back and role isolation');
 console.log('PASS: customer-only SOS/scheduled forms, independent driver page and no towing forms in shop/admin panels');
}finally{await server.close();delete globalThis.document;delete globalThis.location;delete globalThis.localStorage;}
