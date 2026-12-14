import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertSucceeds as ok,assertFails as denied} from '@firebase/rules-unit-testing';
import {doc,setDoc,getDoc,getDocs,updateDoc,deleteDoc,deleteField,query,collection,collectionGroup,where,serverTimestamp as now,Timestamp} from 'firebase/firestore';
import {reviewFields} from '../src/business.mjs';
const env=await initializeTestEnvironment({projectId:'demo-partflow',firestore:{host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')}});
try{
 await env.clearFirestore();
 const db=id=>env.authenticatedContext(id).firestore();
 const owner=db('shop'),other=db('other'),customer=db('customer'),superDb=db('super'),admin=db('admin'),anon=env.unauthenticatedContext().firestore();
 const ref=(d,id)=>doc(d,'pf_shops',id);
 const value={ownerId:'shop',businessType:'auto_service',parentShopId:'shop',name:'Service',city:'თბილისი',phone:'+995555000000',rulesMap:{'*~*~*':true},status:'pending',createdAt:now()};
 await env.withSecurityRulesDisabled(async c=>{for(const [id,role] of [['shop','customer'],['other','customer'],['customer','customer'],['super','superadmin'],['admin','admin']])await setDoc(doc(c.firestore(),'pf_members',id),{name:id,role,createdAt:Timestamp.now()});await setDoc(ref(c.firestore(),'shop'),{ownerId:'shop',businessType:'parts_shop',name:'Shop',city:'თბილისი',phone:'+995555000000',rulesMap:{'*~*~*':true},status:'approved',createdAt:Timestamp.now()})});
 await ok(getDoc(ref(customer,'customer'))); // Missing own business must remain readable.
 for(const id of ['service_AAAAAAAAAAAAAAAAAAAA','service_BBBBBBBBBBBBBBBBBBBB']){
  await denied(setDoc(ref(owner,id),value));
  await env.withSecurityRulesDisabled(c=>setDoc(ref(c.firestore(),id),value));
 }
 for(const patch of [{ownerId:'other'},{parentShopId:'other'},{status:'approved'},{status:'rejected'},{name:'x'.repeat(101)},{extra:true},{createdAt:Timestamp.fromMillis(0)}])await denied(setDoc(ref(owner,'service_CCCCCCCCCCCCCCCCCCCC'),{...value,...patch}));
 await denied(setDoc(ref(other,'service_DDDDDDDDDDDDDDDDDDDD'),value));
 await denied(setDoc(ref(owner,'customer'),value)); // Branch IDs cannot squat another Auth account's business document.
 await denied(setDoc(ref(other,'service_EEEEEEEEEEEEEEEEEEEE'),{...value,ownerId:'other',parentShopId:'other'}));
 const independent={...value,ownerId:'other'};delete independent.parentShopId;
 await denied(setDoc(ref(other,'other'),independent)); // Registration requires an owned parts-shop parent.
 await denied(setDoc(ref(other,'not-independent'),independent));
 await denied(getDoc(ref(anon,'service_AAAAAAAAAAAAAAAAAAAA')));await denied(getDoc(ref(customer,'service_AAAAAAAAAAAAAAAAAAAA')));
 await ok(getDocs(query(collection(owner,'pf_shops'),where('ownerId','==','shop'))));
 for(const patch of [{ownerId:'other'},{parentShopId:'other'},{parentShopId:deleteField()},{businessType:'parts_shop'},{createdAt:now()},{name:deleteField()},{name:5},{name:'x'.repeat(1000000)},{extra:true},{status:'approved'}])await denied(updateDoc(ref(owner,'service_AAAAAAAAAAAAAAAAAAAA'),patch));
 await ok(updateDoc(ref(owner,'service_AAAAAAAAAAAAAAAAAAAA'),{name:'Revised',status:'pending'}));
 const review=(d,id,status,reason='')=>updateDoc(ref(d,id),reviewFields({id:'super',role:'superadmin'},status,reason,now()));
 await denied(review(admin,'service_AAAAAAAAAAAAAAAAAAAA','approved'));
 await ok(review(superDb,'service_AAAAAAAAAAAAAAAAAAAA','rejected','Incomplete'));
 await ok(updateDoc(ref(owner,'service_AAAAAAAAAAAAAAAAAAAA'),{status:'pending'}));
 await ok(review(superDb,'service_AAAAAAAAAAAAAAAAAAAA','approved'));
 await ok(getDoc(ref(anon,'service_AAAAAAAAAAAAAAAAAAAA')));
 const item={name:'Oil',description:'',durationMinutes:30,active:true,createdAt:now(),updatedAt:now()};
 await ok(setDoc(doc(owner,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/catalog/oil'),item));
 await denied(setDoc(doc(other,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/catalog/hijack'),item));
 const order=(d,b='service_AAAAAAAAAAAAAAAAAAAA',id='order')=>doc(d,'pf_shops',b,'serviceOrders',id);
 const orderValue={businessId:'service_AAAAAAAAAAAAAAAAAAAA',customerId:'customer',description:'Oil change',status:'pending',createdAt:now(),updatedAt:now()};
 await denied(setDoc(order(customer,'service_BBBBBBBBBBBBBBBBBBBB'),{...orderValue,businessId:'service_BBBBBBBBBBBBBBBBBBBB'}));
 await denied(setDoc(order(customer),{...orderValue,customerId:'other'}));
 await denied(setDoc(order(customer),{...orderValue,status:'accepted'}));
 await denied(setDoc(order(customer),{...orderValue,price:10}));
 await denied(setDoc(order(customer),orderValue));
 await env.withSecurityRulesDisabled(c=>setDoc(order(c.firestore()),orderValue));
 await ok(getDoc(order(owner)));await ok(getDoc(order(customer)));await ok(getDoc(order(superDb)));
 for(const d of [anon,other,admin])await denied(getDoc(order(d)));
 await denied(getDocs(collection(customer,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/serviceOrders')));
 await ok(getDocs(query(collection(customer,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/serviceOrders'),where('customerId','==','customer'))));
 await ok(getDocs(collection(owner,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/serviceOrders')));
 await denied(getDocs(collection(other,'pf_shops/service_AAAAAAAAAAAAAAAAAAAA/serviceOrders')));
 for(const patch of [{businessId:'service_BBBBBBBBBBBBBBBBBBBB'},{customerId:'other'},{description:'Changed'},{createdAt:now()},{description:deleteField()},{description:'x'.repeat(1000000)},{extra:true},{status:'completed'}])await denied(updateDoc(order(owner),{...patch,updatedAt:now()}));
 await denied(updateDoc(order(customer),{status:'accepted',updatedAt:now()}));
 await denied(updateDoc(order(other),{status:'accepted',updatedAt:now()}));
 await ok(updateDoc(order(owner),{status:'accepted',updatedAt:now()}));
 await ok(review(superDb,'service_AAAAAAAAAAAAAAAAAAAA','suspended','Paused'));
 await denied(updateDoc(ref(owner,'service_AAAAAAAAAAAAAAAAAAAA'),{status:'pending'}));
 await denied(updateDoc(ref(owner,'service_AAAAAAAAAAAAAAAAAAAA'),{status:'pending_approval'}));
 await denied(getDoc(ref(anon,'service_AAAAAAAAAAAAAAAAAAAA')));
 await denied(setDoc(order(customer,'service_AAAAAAAAAAAAAAAAAAAA','new'),orderValue));
 await denied(updateDoc(order(owner),{status:'completed',updatedAt:now()}));
 await ok(getDoc(order(customer))); // Existing customers retain history and cancellation.
 await ok(getDocs(query(collectionGroup(customer,'serviceOrders'),where('customerId','==','customer'))));
 await denied(getDocs(collectionGroup(customer,'serviceOrders')));
 await denied(getDocs(query(collectionGroup(other,'serviceOrders'),where('customerId','==','customer'))));
 await ok(updateDoc(order(customer),{status:'cancelled',updatedAt:now()}));
 await denied(updateDoc(order(superDb),{status:'accepted',updatedAt:now()}));
 await denied(deleteDoc(order(customer)));
 await ok(review(superDb,'service_AAAAAAAAAAAAAAAAAAAA','approved'));
 await env.withSecurityRulesDisabled(c=>setDoc(order(c.firestore(),'service_AAAAAAAAAAAAAAAAAAAA','complete'),orderValue));
 await ok(updateDoc(order(owner,'service_AAAAAAAAAAAAAAAAAAAA','complete'),{status:'accepted',updatedAt:now()}));
 await ok(updateDoc(order(owner,'service_AAAAAAAAAAAAAAAAAAAA','complete'),{status:'completed',updatedAt:now()}));
 await denied(updateDoc(order(owner,'service_AAAAAAAAAAAAAAAAAAAA','complete'),{status:'cancelled',updatedAt:now()}));
 await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'pf_requests/private'),{ownerId:'customer',brand:'Toyota',model:'Prius',category:'engine',status:'open'}));
 await denied(getDoc(doc(other,'pf_requests/private')));
 await denied(setDoc(doc(customer,'pf_shops/missing/serviceOrders/orphan'),{...orderValue,businessId:'missing'}));
 await denied(updateDoc(doc(customer,'pf_members/customer'),{role:'superadmin'}));
 console.log('Owned services: registration, approval, ownership, schema, tenant isolation, suspended access and order transitions passed');
}finally{await env.cleanup()}

