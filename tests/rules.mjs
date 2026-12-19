import {saveGarageVehicle} from '../src/garage-write.mjs';
import {DEFAULT_FLAGS} from '../src/feature-policy.mjs';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,updateDoc,collection,query,where,getDocs,Timestamp,serverTimestamp,runTransaction,writeBatch} from 'firebase/firestore';
import assert from 'node:assert/strict';
import {writeChatMessage,requestConfirmation} from '../src/chat-workflow.mjs';
import {confirmOrder} from '../src/commerce.mjs';
import {createOfferRecord} from '../src/offer-write.mjs';
const env=await initializeTestEnvironment({projectId:'demo-partflow',firestore:{host:'127.0.0.1',port:Number(process.env.FIRESTORE_EMULATOR_PORT||8080),rules:readFileSync('firestore.rules','utf8')}});
try{
await env.clearFirestore();
const owner=env.authenticatedContext('owner',{email:'suloanani1@gmail.com',email_verified:true}).firestore();
const alice=env.authenticatedContext('alice',{email:'alice@example.com',email_verified:true}).firestore();
const shop=env.authenticatedContext('shop',{email:'shop@example.com',email_verified:true}).firestore();
const admin=env.authenticatedContext('administrator',{email:'admin@example.com',email_verified:true}).firestore();
const wrong=env.authenticatedContext('wrong',{email:'wrong@example.com',email_verified:true}).firestore();
const anon=env.unauthenticatedContext().firestore();
const member={name:'Test',role:'customer',createdAt:serverTimestamp()};
await assertSucceeds(setDoc(doc(owner,'pf_members/owner'),{...member,role:'superadmin'}));
await assertSucceeds(setDoc(doc(alice,'pf_members/alice'),member));
await assertSucceeds(setDoc(doc(shop,'pf_members/shop'),member));
await assertSucceeds(setDoc(doc(wrong,'pf_members/wrong'),member));
await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),'pf_members/administrator'),{name:'Administrator',role:'admin',createdAt:Timestamp.now()})});
const garageVehicle={brand:'Toyota',model:'Prius',year:2018,engine:'1.8 ჰიბრიდი',vin:'JTDBR32E720123456',trim:'S Touring',fuel:'ჰიბრიდი',createdAt:serverTimestamp()};
await assertSucceeds(setDoc(doc(alice,'pf_garage/alice/vehicles/prius'),garageVehicle));
await assertSucceeds(getDocs(collection(alice,'pf_garage/alice/vehicles')));
await assertFails(getDocs(collection(wrong,'pf_garage/alice/vehicles')));
await assertFails(setDoc(doc(alice,'pf_garage/alice/vehicles/bad-vin'),{...garageVehicle,vin:'NOT-A-VALID-VIN'}));
await assertFails(updateDoc(doc(alice,'pf_garage/alice/vehicles/prius'),{model:'Camry'}));
const duplicateCar={...garageVehicle,vin:'JTDBR32E720123457'};delete duplicateCar.createdAt;
const saves=await Promise.allSettled([saveGarageVehicle(alice,'alice',duplicateCar),saveGarageVehicle(alice,'alice',duplicateCar)]);
assert.equal(saves.filter(s=>s.status==='fulfilled').length,1,'one VIN save wins');
await assertFails(saveGarageVehicle(wrong,'alice',{...duplicateCar,vin:'JTDBR32E720123458'}));
await assertSucceeds(updateDoc(doc(alice,'pf_members/alice'),{name:'Updated name'}));
await assertFails(updateDoc(doc(wrong,'pf_members/alice'),{name:'Outsider'}));
await assertFails(updateDoc(doc(alice,'pf_members/alice'),{role:'admin'}));
const unverified=env.authenticatedContext('forged',{email:'suloanani1@gmail.com',email_verified:false}).firestore();
await assertFails(setDoc(doc(unverified,'pf_members/forged'),{...member,role:'superadmin'}));
const s={ownerId:'shop',name:'Test Shop',city:'თბილისი',phone:'+995 555 000 000',status:'pending',rulesMap:{'Toyota~Prius~განათება':true},createdAt:serverTimestamp()};
await assertFails(setDoc(doc(unverified,'pf_shops/forged'),{...s,ownerId:'forged'}));
await assertFails(setDoc(doc(shop,'pf_shops/shop'),{...s,rulesMap:{}}));
await assertFails(setDoc(doc(shop,'pf_shops/shop'),{...s,status:'approved'}));
await assertSucceeds(setDoc(doc(shop,'pf_shops/shop'),s));
await assertFails(updateDoc(doc(shop,'pf_shops/shop'),{status:'approved'}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/shop'),{status:'approved'}));
const many=['Prius','Camry','Corolla','RAV4'].flatMap(model=>Array.from({length:10},(_,i)=>({brand:'Toyota',model,category:i===0?'განათება':'კატეგორია'+i})));
await assertSucceeds(updateDoc(doc(shop,'pf_shops/shop'),{rulesMap:Object.fromEntries(many.map(r=>[[r.brand,r.model,r.category].join('~'),true])),status:'pending'}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/shop'),{status:'approved'}));
const r={ownerId:'alice',brand:'Toyota',model:'Prius',year:2015,engine:'1.8',vin:'',category:'განათება',part:'ფარი',description:'მარცხენა ფარი',city:'თბილისი',condition:'მეორადი',budget:400,photos:[],status:'open',previousStatus:'open',acceptedOfferId:null,createdAt:serverTimestamp()};
await assertSucceeds(setDoc(doc(alice,'pf_requests/r1'),r));
// A wizard publishes independent requests in one atomic batch; each retains its own category.
const wizardBatch=writeBatch(alice),wizardIds=Array.from({length:8},(_,i)=>'wizard_'+i);
for(const [i,id] of wizardIds.entries())wizardBatch.set(doc(alice,'pf_requests/'+id),{...r,part:'Wizard part '+i,category:i%2?'ძარის ნაწილები':'განათება'});
await assertSucceeds(wizardBatch.commit());
for(const id of wizardIds)assert((await getDoc(doc(alice,'pf_requests/'+id))).exists());
const invalidWizard=writeBatch(alice);
invalidWizard.set(doc(alice,'pf_requests/wizard_valid'),r);
invalidWizard.set(doc(alice,'pf_requests/wizard_invalid'),{...r,part:''});
await assertFails(invalidWizard.commit());
await env.withSecurityRulesDisabled(async context=>assert.equal((await getDoc(doc(context.firestore(),'pf_requests/wizard_valid'))).exists(),false));
await env.withSecurityRulesDisabled(async context=>{const db=context.firestore();const batch=writeBatch(db);for(const id of wizardIds)batch.delete(doc(db,'pf_requests/'+id));await batch.commit()});

const kinds={
 car:{brand:'Toyota',model:'Prius',category:'განათება'},
 moto:{brand:'მოტო · Honda',model:'CBR600RR',category:'მოტო · განათება',vehicleType:'moto'},
 special:{brand:'სპეც · Caterpillar',model:'320',category:'სპეც · ჰიდრავლიკა',vehicleType:'special'}
};
for(const type of ['moto','special'])await assertSucceeds(setDoc(doc(alice,'pf_requests/type_'+type),{...r,...kinds[type]}));
await assertFails(setDoc(doc(alice,'pf_requests/type_forged'),{...r,...kinds.moto,vehicleType:'special'}));
await assertFails(setDoc(doc(alice,'pf_requests/type_unmarked'),{...r,brand:kinds.moto.brand,category:kinds.moto.category}));
await assertFails(setDoc(doc(alice,'pf_requests/type_mismatched'),{...r,...kinds.moto,category:r.category}));
const typed=type=>env.authenticatedContext('type_'+type,{email:'type_'+type+'@example.com',email_verified:true}).firestore();
for(const [type,map] of [['car',{'*~*~*':true}],['moto',{'@moto~*~*':true}],['special',{'@special~*~*':true}],['mixed',{'@moto~*~*':true,'@special~*~*':true}]]){
 const db=typed(type),id='type_'+type;
 await assertSucceeds(setDoc(doc(db,'pf_members',id),member));
 await assertSucceeds(setDoc(doc(db,'pf_shops',id),{...s,ownerId:id,rulesMap:map}));
 await assertSucceeds(updateDoc(doc(owner,'pf_shops',id),{status:'approved'}));
 for(const target of ['car','moto','special']){
  const allowed=type===target||(type==='mixed'&&target!=='car'),request=target==='car'?'r1':'type_'+target;
  await (allowed?assertSucceeds:assertFails)(getDoc(doc(db,'pf_requests',request)));
  await (allowed?assertSucceeds:assertFails)(getDocs(query(collection(db,'pf_requests'),where('category','==',kinds[target].category),where('status','in',['open','closed']))));
 }
}


const tireDb=env.authenticatedContext('tire_shop',{email:'tire@example.com',email_verified:true}).firestore();
await assertSucceeds(setDoc(doc(tireDb,'pf_members','tire_shop'),member));
await assertSucceeds(setDoc(doc(tireDb,'pf_shops','tire_shop'),{...s,ownerId:'tire_shop',rulesMap:{'BMW~X5~საბურავები და დისკები':true}}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops','tire_shop'),{status:'approved'}));
const sizeOnly={...r,brand:'ზომით ძებნა',model:'საბურავი',year:0,engine:'არ არის მითითებული',vin:'',category:'საბურავები და დისკები',part:'საბურავი · 225/45 R18 · 4 ცალი'};
await assertSucceeds(setDoc(doc(alice,'pf_requests/size_only'),sizeOnly));
await assertFails(setDoc(doc(alice,'pf_requests/size_forged'),{...sizeOnly,category:'განათება'}));
await assertFails(getDoc(doc(tireDb,'pf_requests/size_only')));
await assertFails(updateDoc(doc(tireDb,'pf_shops/tire_shop'),{tireScopes:{car:'BMW~X5~განათება'}}));
await assertFails(updateDoc(doc(tireDb,'pf_shops/tire_shop'),{tireScopes:{moto:'BMW~X5~საბურავები და დისკები'}}));
await assertSucceeds(updateDoc(doc(tireDb,'pf_shops/tire_shop'),{tireScopes:{car:'BMW~X5~საბურავები და დისკები'}}));
await assertSucceeds(getDoc(doc(tireDb,'pf_requests/size_only')));
await assertSucceeds(getDocs(query(collection(tireDb,'pf_requests'),where('brand','==','ზომით ძებნა'),where('model','==','საბურავი'),where('category','==','საბურავები და დისკები'),where('status','in',['open','closed']))));
await assertFails(getDoc(doc(shop,'pf_requests/size_only')));
await assertSucceeds(getDoc(doc(typed('car'),'pf_requests/size_only')));
await assertFails(getDoc(doc(typed('moto'),'pf_requests/size_only')));
const mixedTypesQuery=db=>query(collection(db,'pf_requests'),where('category','in',[kinds.moto.category,kinds.special.category]),where('status','in',['open','closed']));
await assertSucceeds(getDocs(mixedTypesQuery(typed('mixed'))));
await assertFails(getDocs(mixedTypesQuery(typed('car'))));

await assertFails(setDoc(doc(shop,'pf_requests/spoof'),r));
await assertSucceeds(getDoc(doc(shop,'pf_requests/r1')));
await assertFails(getDoc(doc(wrong,'pf_requests/r1')));
await assertFails(getDoc(doc(anon,'pf_requests/r1')));
await assertFails(getDocs(collection(shop,'pf_requests')));
await assertSucceeds(getDocs(query(collection(shop,'pf_requests'),where('brand','==','Toyota'),where('model','==','Prius'),where('category','==','განათება'),where('status','in',['open','closed']))));
await assertSucceeds(getDocs(query(collection(shop,'pf_requests'),where('brand','==','Toyota'),where('model','in',['Prius','Camry']),where('category','in',['განათება','კატეგორია1']),where('status','in',['open','closed']))));
await assertFails(getDocs(query(collection(shop,'pf_requests'),where('brand','==','Toyota'),where('model','in',['Prius','Yaris']),where('category','==','განათება'),where('status','in',['open','closed']))));
await assertSucceeds(getDocs(query(collection(alice,'pf_requests'),where('ownerId','==','alice'))));
const o={requestId:'r1',ownerId:'alice',shopId:'shop',shopName:'Test Shop',price:350,condition:'მეორადი',delivery:'დღეს',note:'კარგი მდგომარეობა',status:'pending',createdAt:serverTimestamp()};
await assertSucceeds(createOfferRecord(tireDb,'size_only','tire_shop',{...o,requestId:'size_only',shopId:'tire_shop'}));
await assertFails(createOfferRecord(shop,'size_only','shop',{...o,requestId:'size_only'}));

await assertFails(updateDoc(doc(typed('car'),'pf_shops/type_car'),{partConditions:[],status:'pending'}));
await assertSucceeds(updateDoc(doc(typed('car'),'pf_shops/type_car'),{partConditions:['ახალი'],status:'pending'}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/type_car'),{status:'approved'}));
await assertFails(createOfferRecord(typed('car'),'r1','type_car',{...o,shopId:'type_car',condition:'მეორადი — ახალივით'}));
await assertSucceeds(updateDoc(doc(typed('car'),'pf_shops/type_car'),{partConditions:['მეორადი'],status:'pending'}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/type_car'),{status:'approved'}));
await assertSucceeds(createOfferRecord(typed('car'),'r1','type_car',{...o,shopId:'type_car',condition:'მეორადი — ახალივით'}));

// Regression: the old transaction failed before its first write because the
// nonexistent document has no participant fields authorizing a read.
await assertFails(runTransaction(shop,async tx=>{const offer=doc(shop,'pf_offers/r1_shop');await tx.get(offer);tx.set(offer,o);}));
await assertSucceeds(createOfferRecord(shop,'r1','shop',o));
const serviceRequest=async id=>setDoc(doc(alice,'pf_requests',id),r);
await serviceRequest('service-free');
await assertSucceeds(createOfferRecord(shop,'service-free','shop',{...o,requestId:'service-free',serviceAvailable:true,servicePrice:0}));
await serviceRequest('service-omitted');
await assertSucceeds(createOfferRecord(shop,'service-omitted','shop',{...o,requestId:'service-omitted',serviceAvailable:false,servicePrice:0}));
for(const [id,fields] of [['service-negative',{serviceAvailable:true,servicePrice:-1}],['service-overflow',{serviceAvailable:true,servicePrice:1000001}],['service-type',{serviceAvailable:'yes',servicePrice:0}],['service-missing',{serviceAvailable:true}],['service-unavailable-price',{serviceAvailable:false,servicePrice:20}]]){await serviceRequest(id);await assertFails(createOfferRecord(shop,id,'shop',{...o,requestId:id,...fields}));}
await assertSucceeds(getDoc(doc(alice,'pf_offers/r1_shop')));
await assertSucceeds(getDoc(doc(shop,'pf_offers/r1_shop')));
await assertFails(getDoc(doc(wrong,'pf_offers/r1_shop')));
await assertFails(getDoc(doc(anon,'pf_offers/r1_shop')));
await assertFails(createOfferRecord(shop,'r1','shop',{...o,price:200}));
await assertFails(setDoc(doc(shop,'pf_offers/r1_shop'),{...o,price:200}));
await assertFails(setDoc(doc(wrong,'pf_offers/r1_wrong'),{...o,shopId:'wrong'}));
await assertSucceeds(setDoc(doc(alice,'pf_requests/race'),r));
const simultaneous=await Promise.allSettled([createOfferRecord(shop,'race','shop',{...o,requestId:'race'}),createOfferRecord(shop,'race','shop',{...o,requestId:'race',price:351})]);
assert.equal(simultaneous.filter(x=>x.status==='fulfilled').length,1,'only one concurrent offer can be created');
await assertSucceeds(setDoc(doc(alice,'pf_requests/guards'),r));
const guarded={...o,requestId:'guards'};
await assertFails(createOfferRecord(shop,'guards','shop',{...guarded,ownerId:'wrong'}));
await assertFails(createOfferRecord(shop,'guards','shop',{...guarded,shopName:'Forged shop'}));
await assertFails(createOfferRecord(shop,'guards','shop',{...guarded,price:0}));
await assertFails(createOfferRecord(shop,'guards','shop',{...guarded,condition:'ნებისმიერი'}));
await assertFails(createOfferRecord(shop,'guards','shop',{...guarded,extra:true}));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/shop'),{status:'suspended'}));
await assertFails(updateDoc(doc(shop,'pf_shops/shop'),{status:'pending'}));
await assertFails(createOfferRecord(shop,'guards','shop',guarded));
await assertSucceeds(updateDoc(doc(owner,'pf_shops/shop'),{status:'approved'}));
await assertSucceeds(setDoc(doc(alice,'pf_requests/unmatched'),{...r,brand:'BMW',model:'X5'}));
await assertFails(createOfferRecord(shop,'unmatched','shop',{...o,requestId:'unmatched'}));
await assertSucceeds(setDoc(doc(shop,'pf_requests/self'),{...r,ownerId:'shop'}));
await assertFails(createOfferRecord(shop,'self','shop',{...o,requestId:'self',ownerId:'shop'}));
await assertSucceeds(updateDoc(doc(alice,'pf_requests/guards'),{status:'closed'}));
await assertFails(createOfferRecord(shop,'guards','shop',guarded));
await assertFails(updateDoc(doc(shop,'pf_requests/r1'),{status:'closed',acceptedOfferId:'r1_shop'}));
await assertFails(updateDoc(doc(alice,'pf_requests/r1'),{status:'closed',acceptedOfferId:'nonexistent'}));
await assertFails(updateDoc(doc(alice,'pf_requests/r1'),{status:'closed',acceptedOfferId:'r1_shop'}));
await writeChatMessage(alice,'alice','r1_shop','hello');await writeChatMessage(shop,'shop','r1_shop','hello');await requestConfirmation(shop,'shop','r1_shop',o);await assertSucceeds(confirmOrder(alice,'alice','r1_shop',1));
await assertFails(updateDoc(doc(alice,'pf_requests/r1'),{status:'open'}));
await assertSucceeds(updateDoc(doc(owner,'pf_requests/r1'),{status:'hidden',previousStatus:'closed'}));
await assertSucceeds(updateDoc(doc(owner,'pf_requests/r1'),{status:'closed',previousStatus:'closed'}));
await assertFails(getDocs(collection(alice,'pf_members')));
await assertSucceeds(getDoc(doc(alice,'pf_settings/control')));
await assertSucceeds(getDoc(doc(owner,'pf_settings/control')));
const control={schemaVersion:1,flags:{...DEFAULT_FLAGS},message:'მიმდინარეობს ტექნიკური მომსახურება.',revision:1,updatedBy:'owner',updatedAt:serverTimestamp()};
await assertFails(setDoc(doc(alice,'pf_settings/control'),control));
await assertFails(setDoc(doc(admin,'pf_settings/control'),{...control,updatedBy:'administrator'}));
const batch=writeBatch(owner);batch.set(doc(owner,'pf_settings/control'),control);batch.set(doc(owner,'pf_control_audit/1'),{action:'update',revision:1,actorId:'owner',before:{},after:{flags:control.flags,message:control.message},createdAt:serverTimestamp()});await assertSucceeds(batch.commit());
await assertFails(updateDoc(doc(owner,'pf_settings/control'),{revision:3,updatedAt:serverTimestamp()}));
await assertFails(setDoc(doc(alice,'pf_control_audit/bogus'),{action:'update',revision:1,actorId:'alice',before:{},after:{},createdAt:serverTimestamp()}));
await assertFails(setDoc(doc(owner,'pf_control_audit/entry'),{action:'update',revision:1,actorId:'owner',before:{},after:{},createdAt:serverTimestamp()}));
await assertFails(updateDoc(doc(owner,'pf_control_audit/entry'),{action:'rollback'}));
await assertSucceeds(getDocs(collection(owner,'pf_members')));
await assertFails(setDoc(doc(alice,'pf_categories/test'),{name:'Test',createdAt:serverTimestamp()}));
await assertSucceeds(setDoc(doc(owner,'pf_categories/test'),{name:'Test',createdAt:serverTimestamp()}));
await assertFails(setDoc(doc(admin,'pf_categories/admin-added'),{name:'Admin category',createdAt:serverTimestamp()}));
await assertFails(setDoc(doc(admin,'pf_categories/admin-added'),{name:'Overwrite',createdAt:serverTimestamp()}));
await assertFails(setDoc(doc(alice,'orders/legacy'),{open:true}));
// Disabled features are denied even with a valid signed-in session.
await assertFails(setDoc(doc(alice,'pf_devices/alice/tokens/'+'a'.repeat(64)),{token:'valid-token',platform:'android',updatedAt:serverTimestamp()}));
await assertFails(setDoc(doc(alice,'pf_rewards/alice'),{points:100000}));
await assertFails(setDoc(doc(alice,'pf_vouchers/forged'),{ownerId:'alice',status:'issued'}));
await assertSucceeds(setDoc(doc(alice,'pf_contacts/alice'),{phone:'+995555123456',phoneVerified:false,updatedAt:serverTimestamp()}));
await assertFails(setDoc(doc(alice,'pf_contacts/alice'),{phone:'+995555123456',phoneVerified:true,updatedAt:serverTimestamp()}));
await assertFails(updateDoc(doc(owner,'pf_settings/control'),{flags:{...DEFAULT_FLAGS,phoneRecovery:'ON'},revision:2,updatedAt:serverTimestamp()}));
console.log('PASS: real offer-write helper, denied legacy transaction, participant-only reads, duplicate/concurrent offer denial, wrong specialty/suspended/self/closed/forged offer denial, ownership, matching queries, roles, acceptance and moderation');
}finally{await env.cleanup()}
