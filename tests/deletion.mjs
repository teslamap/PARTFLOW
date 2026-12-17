import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,collection,query,where,deleteDoc,updateDoc,Timestamp,serverTimestamp,writeBatch} from 'firebase/firestore';
import {deleteShopOffer,deleteShopProfile} from '../src/delete-shop.mjs';
import {deleteConversation} from '../src/delete-conversation.mjs';
import {deleteRequestFully,deleteOwnedRequest} from '../src/delete-request.mjs';
import {sendMessage,changeOrder} from '../src/commerce.mjs';
import {subscribePanelData} from '../src/live-data.mjs';
const env=await initializeTestEnvironment({projectId:'demo-partflow',firestore:{host:'127.0.0.1',port:Number(process.env.FIRESTORE_EMULATOR_PORT||8080),rules:readFileSync('firestore.rules','utf8')}});
const client=id=>env.authenticatedContext(id).firestore(),sa=client('sa'),admin=client('admin'),buyer=client('buyer'),shop=client('shop'),anon=env.unauthenticatedContext().firestore();
let stop=()=>{};
try{
 await env.clearFirestore();
 const now=Timestamp.now(),request={ownerId:'buyer',brand:'Toyota',model:'Prius',year:2015,engine:'1.8',vin:'',category:'განათება',part:'Delete test',description:'Test',city:'თბილისი',condition:'მეორადი',budget:400,photos:[],status:'closed',previousStatus:'open',acceptedOfferId:'r_shop',createdAt:now};
 await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
  for(const [uid,role] of [['sa','superadmin'],['admin','admin'],['buyer','customer'],['shop','customer']])await setDoc(doc(d,'pf_members',uid),{name:uid,role,createdAt:now});
  await setDoc(doc(d,'pf_shops','shop'),{ownerId:'shop',name:'Shop',city:'თბილისი',phone:'555000000',status:'approved',rulesMap:{'*~*~*':true},createdAt:now});
  await setDoc(doc(d,'pf_requests','r'),request);await setDoc(doc(d,'pf_requests','keep'),{...request,part:'Keep this'});
  const offer={requestId:'r',ownerId:'buyer',shopId:'shop',shopName:'Shop',price:300,condition:'მეორადი',delivery:'დღეს',note:'Test',status:'pending',createdAt:now};
  await setDoc(doc(d,'pf_offers','r_shop'),offer);
  for(let i=0;i<32;i++){const oid='r_extra'+i;await setDoc(doc(d,'pf_offers',oid),{...offer,shopId:'extra'+i});await setDoc(doc(d,'pf_archives','sa','panels','superadmin','items','offers_'+oid),{type:'offers',targetId:oid,label:'delete extra offer',createdAt:now})}await setDoc(doc(d,'pf_offers','keep_shop'),{...offer,requestId:'keep'});
  await setDoc(doc(d,'pf_orders','r'),{requestId:'r',offerId:'r_shop',ownerId:'buyer',shopId:'shop',status:'confirmed',dispute:'none',version:0,createdAt:now,updatedAt:now});
  for(const c of ['pf_chat_activity','pf_confirmations','pf_chat_admins'])await setDoc(doc(d,c,'r_shop'),{requestId:'r',offerId:'r_shop',ownerId:'buyer',shopId:'shop',createdAt:now,updatedAt:now});
  for(let offset=0;offset<520;offset+=100){const b=writeBatch(d);for(let i=offset;i<Math.min(offset+100,520);i++)b.set(doc(d,'pf_messages','m'+i),{requestId:'r',offerId:'r_shop',ownerId:'buyer',shopId:'shop',senderId:'buyer',recipientId:'shop',text:'delete me',createdAt:now});await b.commit()}
  for(let i=0;i<105;i++)await setDoc(doc(d,'pf_orders','r','events',String(i)),{version:i,note:'delete history',createdAt:now});
  for(const uid of ['buyer','shop','admin','sa'])for(const panel of ['customer','mobile-customer','shop','admin','superadmin']){
   await setDoc(doc(d,'pf_archives',uid,'panels',panel,'items','requests_r'),{type:'requests',targetId:'r',label:'delete label',createdAt:now});
   await setDoc(doc(d,'pf_archives',uid,'panels',panel,'items','offers_r_shop'),{type:'offers',targetId:'r_shop',label:'delete offer',createdAt:now});
   await setDoc(doc(d,'pf_archives',uid,'panels',panel,'items','requests_keep'),{type:'requests',targetId:'keep',label:'keep label',createdAt:now});
  }
 });
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();
  await setDoc(doc(db,'pf_support_threads','buyer'),{ownerId:'buyer',kind:'customer',status:'open',session:1,createdAt:now,updatedAt:now});
  await setDoc(doc(db,'pf_support_threads','shop_shop'),{ownerId:'shop',kind:'shop',status:'open',session:1,createdAt:now,updatedAt:now});
  const batch=writeBatch(db);
  for(let i=0;i<85;i++)batch.set(doc(db,'pf_support_threads','buyer','messages',String(i)),{senderId:'buyer',text:'Support message',session:1,createdAt:now});
  batch.set(doc(db,'pf_messages','keep_chat'),{requestId:'keep',offerId:'keep_shop',ownerId:'buyer',shopId:'shop',text:'Separate chat',createdAt:now});
  await batch.commit();
 });
 await assertFails(deleteConversation(buyer,'support','buyer'));
 await assertFails(deleteConversation(admin,'support','buyer'));
 await assertFails(deleteDoc(doc(sa,'pf_support_threads','buyer')));
 await assertSucceeds(deleteConversation(sa,'support','buyer'));
 await assertSucceeds(deleteConversation(sa,'support','buyer'));
 assert.equal((await getDoc(doc(sa,'pf_support_threads','buyer'))).exists(),false);
 assert.equal((await getDocs(collection(sa,'pf_support_threads','buyer','messages'))).size,0);
 assert.equal((await getDoc(doc(sa,'pf_support_threads','shop_shop'))).exists(),true);
 await assertSucceeds(deleteConversation(sa,'chat','keep_shop'));
 assert.equal((await getDoc(doc(sa,'pf_messages','keep_chat'))).exists(),false);
 assert.equal((await getDoc(doc(sa,'pf_offers','keep_shop'))).exists(),true);
 assert.equal((await getDoc(doc(sa,'pf_messages','m0'))).exists(),true);
 await assert.rejects(deleteShopOffer(sa,'r_shop'),/შეკვეთას უკავშირდება/);
 await assert.rejects(deleteShopProfile(sa,'shop'),/შეკვეთასთან/);
 await env.withSecurityRulesDisabled(async ctx=>{
  const d=ctx.firestore();
  await setDoc(doc(d,'pf_shops','remove_shop'),{ownerId:'remove_shop',name:'Remove shop',city:'ბათუმი',status:'approved',createdAt:now});
  await setDoc(doc(d,'pf_offers','remove_offer'),{requestId:'keep',ownerId:'buyer',shopId:'remove_shop',createdAt:now});
  await setDoc(doc(d,'pf_messages','remove_shop_message'),{requestId:'keep',offerId:'remove_offer',ownerId:'buyer',shopId:'remove_shop',createdAt:now});
  await setDoc(doc(d,'pf_archives','buyer','panels','customer','items','offers_remove_offer'),{type:'offers',targetId:'remove_offer',label:'Remove offer',createdAt:now});
  await setDoc(doc(d,'pf_archives','sa','panels','superadmin','items','shops_remove_shop'),{type:'shops',targetId:'remove_shop',label:'Remove shop',createdAt:now});
  await setDoc(doc(d,'pf_shops','remove_shop','catalog','item'),{name:'Legacy entry'});
 });
 await assertFails(deleteShopProfile(shop,'remove_shop'));
 await assertSucceeds(deleteShopProfile(sa,'remove_shop'));
 await assertSucceeds(deleteShopProfile(sa,'remove_shop'));
 assert.equal((await getDoc(doc(sa,'pf_shops','remove_shop'))).exists(),false);
 assert.equal((await getDoc(doc(sa,'pf_offers','remove_offer'))).exists(),false);
 assert.equal((await getDoc(doc(sa,'pf_messages','remove_shop_message'))).exists(),false);
 assert.equal((await getDoc(doc(sa,'pf_requests','keep'))).exists(),true);
 assert.equal((await getDoc(doc(sa,'pf_offers','keep_shop'))).exists(),true);
 for(const d of [sa,admin,buyer,shop,anon])await assertFails(deleteDoc(doc(d,'pf_requests','r'))); // lock required even for superadmin
 const lock={requestedBy:'sa',status:'pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
 for(const d of [admin,buyer,shop,anon])await assertFails(setDoc(doc(d,'pf_deletions','r'),lock));
 await assertFails(setDoc(doc(sa,'pf_deletions','missing'),lock));
 await assertFails(setDoc(doc(sa,'pf_deletions','r'),{...lock,extra:true}));
 // Customers can permanently remove their own unconfirmed requests, but never a confirmed sale.
 await env.withSecurityRulesDisabled(async ctx=>{
  const d=ctx.firestore();
  for(const id of ['owner_closed','owner_open','owner_keep'])await setDoc(doc(d,'pf_requests',id),{...request,status:id==='owner_closed'?'closed':'open',acceptedOfferId:null});
  for(const c of ['pf_offers','pf_messages','pf_chat_activity','pf_chat_admins','pf_confirmations']){
   await setDoc(doc(d,c,'owner_open_shop'),{requestId:'owner_open',ownerId:'buyer',shopId:'shop',offerId:'owner_open_shop',status:'pending',createdAt:now});
  }
  await setDoc(doc(d,'pf_archives','buyer','panels','customer','items','requests_owner_closed'),{type:'requests',targetId:'owner_closed',label:'Closed',createdAt:now});
 });
 const ownerLock={...lock,requestedBy:'buyer'};
 await assertFails(setDoc(doc(shop,'pf_deletions','owner_open'),{...ownerLock,requestedBy:'shop'}));
 await assertFails(setDoc(doc(buyer,'pf_deletions','r'),ownerLock));
 await assertFails(deleteDoc(doc(buyer,'pf_requests','owner_closed')));
 await assertSucceeds(deleteOwnedRequest(buyer,'buyer','owner_closed'));
 await assertSucceeds(deleteOwnedRequest(buyer,'buyer','owner_closed'));
 await assertSucceeds(setDoc(doc(buyer,'pf_deletions','owner_open'),ownerLock));
 await assertFails(updateDoc(doc(buyer,'pf_deletions','owner_open'),{status:'completed',updatedAt:serverTimestamp()}));
 await assertFails(deleteDoc(doc(buyer,'pf_requests','owner_open')));
 await assertFails(deleteDoc(doc(shop,'pf_offers','owner_open_shop')));
 await assertFails(deleteDoc(doc(buyer,'pf_offers','r_shop')));
 await assertSucceeds(deleteOwnedRequest(buyer,'buyer','owner_open'));
 await env.withSecurityRulesDisabled(async ctx=>{
  const d=ctx.firestore();
  for(const p of [['pf_requests','owner_closed'],['pf_requests','owner_open'],['pf_archives','buyer','panels','customer','items','requests_owner_closed'],...['pf_offers','pf_messages','pf_chat_activity','pf_chat_admins','pf_confirmations'].map(c=>[c,'owner_open_shop'])])assert.equal((await getDoc(doc(d,...p))).exists(),false,p.join('/'));
  assert.equal((await getDoc(doc(d,'pf_requests','owner_keep'))).exists(),true);
  assert.equal((await getDoc(doc(d,'pf_orders','r'))).exists(),true);
 });
 await assertSucceeds(setDoc(doc(sa,'pf_deletions','r'),lock)); // simulate interrupted job
 await assertFails(updateDoc(doc(sa,'pf_deletions','r'),{requestedBy:'other',updatedAt:serverTimestamp()}));
 await assertFails(deleteDoc(doc(admin,'pf_offers','r_shop')));
 await assertFails(deleteDoc(doc(sa,'pf_requests','keep')));
 await assertFails(sendMessage(buyer,'buyer','r_shop','race after deletion started'));
 await assertFails(changeOrder(shop,'shop','r','preparing','race after deletion started'));
 await assertFails(setDoc(doc(buyer,'pf_archives','buyer','panels','customer','items','requests_r'),{type:'requests',targetId:'r',label:'new archive',createdAt:serverTimestamp()}));
 let latest;const errors=[];stop=subscribePanelData(shop,{id:'shop'},d=>latest=d,e=>errors.push(e),{panel:'shop'});
 const wait=async fn=>{const end=Date.now()+12000;while(!fn()){if(Date.now()>end)throw Error('Live deletion timeout');await new Promise(r=>setTimeout(r,25))}};
 await wait(()=>latest?.offers.some(o=>o.id==='r_shop'));
 await assertSucceeds(deleteRequestFully(sa,'sa','r'));
 await wait(()=>!latest.requests.some(r=>r.id==='r')&&!latest.offers.some(o=>o.requestId==='r'));
 assert.ok(latest.requests.some(r=>r.id==='keep'),'unrelated request remains');
 await assertSucceeds(deleteRequestFully(sa,'sa','r')); // completed retry is safe
 assert.equal((await getDoc(doc(sa,'pf_deletions','r'))).data().status,'completed');
 await assertFails(deleteDoc(doc(sa,'pf_deletions','r')));
 await assertFails(setDoc(doc(buyer,'pf_requests','r'),{...request,status:'open',acceptedOfferId:null,createdAt:serverTimestamp()}));
 await env.withSecurityRulesDisabled(async c=>{const d=c.firestore();
  for(const p of [['pf_requests','r'],['pf_orders','r'],['pf_offers','r_shop']])assert.equal((await getDoc(doc(d,...p))).exists(),false,p.join('/'));
  assert.equal((await getDocs(query(collection(d,'pf_messages'),where('requestId','==','r')))).size,0);
  assert.equal((await getDocs(collection(d,'pf_orders','r','events'))).size,0);
  for(const c of ['pf_chat_activity','pf_confirmations','pf_chat_admins'])assert.equal((await getDocs(query(collection(d,c),where('requestId','==','r')))).size,0);
  for(const uid of ['buyer','shop','admin','sa'])for(const panel of ['customer','mobile-customer','shop','admin','superadmin']){
   const rows=await getDocs(collection(d,'pf_archives',uid,'panels',panel,'items'));assert.deepEqual(rows.docs.map(x=>x.id),['requests_keep']);
  }
 });
 console.log('PASS: superadmin-only locked cascade; >500 messages and >100 history events; archives removed; shop updates live; interruption/retry and unrelated-data isolation.');
}finally{stop();await env.cleanup()}
