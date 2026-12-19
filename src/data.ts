import {tireWitnesses} from './wheel-requests.mjs';
import {validateShopConditions,shopConditions,offerConditionsFor} from './part-conditions.mjs';
import {groupShopRuleQueries,scopeShopRules} from './shop-specialties.mjs';
import {businessType,submissionState,reviewFields} from './business.mjs';
import {auth,db} from './firebase';
import {collection,doc,getDoc,getDocs,setDoc,addDoc,updateDoc,query,where,limit,runTransaction,serverTimestamp,documentId,deleteDoc,Timestamp,writeBatch} from 'firebase/firestore';
import {CATEGORIES,CITIES,validateRequest,validateRules,cleanText,sortCategories} from './core.mjs';
import {createOfferRecord} from './offer-write.mjs';
import {subscribePanelData} from './live-data.mjs';
import {confirmOffer} from './commerce.mjs';
import {deleteRequestFully,deleteOwnedRequest} from './delete-request.mjs';
import {ensureMemberRecord} from './member-write.mjs';
import {storeRequestPhotos,removeUnpublishedRequestPhotos} from './request-photos';
import {VALID_DAYS,replacementPrice} from './marketplace-policy.mjs';
type Row=Record<string,any>;
export function watchData(next:(data:any)=>void,error:(e:any)=>void,pageSize=100){let stopped=false,stop=()=>{};const uid=auth.currentUser?.uid;member().then(user=>{if(!stopped&&auth.currentUser?.uid===uid)stop=subscribePanelData(db,user,next,error,{panel:document.documentElement.dataset.role||'customer',pageSize,cityVisibility:import.meta.env.VITE_CITY_VISIBILITY_V2==='true'})}).catch(e=>{if(!stopped)error(e)});return()=>{stopped=true;stop()};}
const ref=(c:string,id:string)=>doc(db,'pf_'+c,id);
const list=async(c:string,...filters:any[])=>{const s=await getDocs(query(collection(db,'pf_'+c),...filters,limit(300)));return s.docs.map(d=>row(d.id,d.data()));};
function row(id:string,data:Row):Row{return {...data,...(data.rulesMap?{rules:Object.keys(data.rulesMap).filter(k=>data.rulesMap[k]===true).map(k=>{const [brand,model,category]=k.split('~');return {brand,model,category}})}:{}),id,createdAt:data.createdAt?.toDate?.().toISOString()||new Date().toISOString()};}
export async function member():Promise<Row>{const u=auth.currentUser;if(!u)throw Error('შესვლა აუცილებელია');const r=ref('members',u.uid);const token=await u.getIdTokenResult();const policy=(await getDoc(ref('settings','adminIdentity'))).data();const claim=token.claims.superadmin===true&&u.emailVerified;const founder=claim||(!policy?.claimsOnly&&u.emailVerified&&u.email==='suloanani1@gmail.com');let s=await getDoc(r);if(!s.exists()){await ensureMemberRecord(db,r,{name:u.displayName||'მომხმარებელი',role:founder?'superadmin':'customer',createdAt:serverTimestamp()});s=await getDoc(r);}const m=row(s.id,s.data()!);if(u.displayName&&m.name==='მომხმარებელი'){await updateDoc(r,{name:u.displayName});m.name=u.displayName;}if(founder&&m.role!=='superadmin'){await updateDoc(r,{role:'superadmin'});m.role='superadmin';}return {...m,role:policy?.claimsOnly?(claim?'superadmin':'customer'):m.role,claimsOnly:policy?.claimsOnly===true,email:u.email};}
export async function loadData(){const user=await member();const isAdmin=user.role==='superadmin';const own=await getDoc(ref('shops',user.id));const shop=own.exists()&&businessType(own.data())!=='auto_service'?row(own.id,own.data()):null;const categories=sortCategories([...CATEGORIES,...(await list('categories')).map(c=>c.name)]);
let requests=isAdmin?await list('requests'):await list('requests',where('ownerId','==',user.id));
if(!isAdmin&&shop?.status==='approved'&&businessType(shop)!=='auto_service'){for(const group of groupShopRuleQueries(scopeShopRules(shop.rules,categories,shop.tireScopes))){const filters=[where('status','in',['open','closed'])];for(const key of ['brand','model','category'] as const){const values=group[key];if(!values.includes('*'))filters.push(values.length===1?where(key,'==',values[0]):where(key,'in',values));}if(import.meta.env.VITE_CITY_VISIBILITY_V2==='true'){requests.push(...await list('requests',...filters,where('city','==',shop.city)),...await list('requests',...filters,where('audience','==','national')));}else requests.push(...await list('requests',...filters));}}
let offers=isAdmin?await list('offers'):[...await list('offers',where('ownerId','==',user.id)),...await list('offers',where('shopId','==',user.id))];
for(const o of offers)if(!requests.some(r=>r.id===o.requestId)){const r=await getDoc(ref('requests',o.requestId));if(r.exists())requests.push(row(r.id,r.data()));}
requests=[...new Map(requests.map(r=>[r.id,r])).values()];offers=[...new Map(offers.map(o=>[o.id,o])).values()].map(o=>{const r=requests.find(r=>r.id===o.requestId);return {...o,status:r?.acceptedOfferId? r.acceptedOfferId===o.id?'accepted':'declined':'pending'};});
let shops=isAdmin?await list('shops'):await list('shops',where('status','==','approved'));if(shop&&!shops.some(s=>s.id===shop.id))shops.push(shop);
const users=user.role==='superadmin'?await list('members'):[];
return {user,shop,categories,requests,offers,shops:shops.filter(s=>businessType(s)!=='auto_service'),users};}
export async function mutate(d:Row){const user=await member(),now=serverTimestamp();switch(d.action){
case 'archive':{if(d.type==='members'){
 const target=await getDoc(ref('members',d.id));
 if(d.id===user.id||!target.exists()||['admin','superadmin'].includes(target.data().role))throw Error('ადმინის არქივში გადატანა დაუშვებელია');
 }if(!['requests','offers','shops','members','categories'].includes(d.type))throw Error('ჩანაწერის ტიპი არასწორია');const panel=document.documentElement.dataset.role||'customer';await setDoc(doc(db,'pf_archives',user.id,'panels',panel,'items',d.type+'_'+d.id),{type:d.type,targetId:cleanText(d.id,300),label:cleanText(d.label,120),createdAt:now});break;}
case 'restore':{const panel=document.documentElement.dataset.role||'customer';await deleteDoc(doc(db,'pf_archives',user.id,'panels',panel,'items',d.type+'_'+d.id));break;}
case 'request':{
 if(user.role==='superadmin')throw Error('ადმინისტრატორს მოთხოვნის განთავსება არ შეუძლია.');
 const requests=d.requests===undefined?[d]:d.requests;
 if(!Array.isArray(requests)||requests.length<1||requests.length>8)throw Error('აირჩიე 1-დან 8-მდე ნაწილი.');
 const categories=[...CATEGORIES,...(await list('categories')).map(c=>c.name)];
 const prepared=requests.map((request:Row)=>{
  const value=validateRequest(request,categories),photos=request.photos||[];
  if(!Array.isArray(photos)||photos.length>4||photos.some((s:any)=>typeof s!=='string'||s.length>180000||!s.startsWith('data:image/jpeg;base64,')))throw Error('ფოტო არასწორია');
  return {value,photos,requestRef:doc(collection(db,'pf_requests'))};
 });
 // All records are independently routed, but published atomically in one batch.
 const batch=writeBatch(db),uploaded:{id:string,count:number}[]=[];
 try{for(const {value,photos,requestRef} of prepared){
  const stored=import.meta.env.VITE_STORAGE_PHOTOS==='true'&&photos.length?await storeRequestPhotos(user.id,requestRef.id,photos):photos;
  if(stored[0]?.startsWith('pf-storage:'))uploaded.push({id:requestRef.id,count:photos.length});
  if(auth.currentUser?.uid!==user.id)throw Error('ანგარიში შეიცვალა');
  batch.set(requestRef,{...value,...(import.meta.env.VITE_CITY_EXPANSION==='true'?{searchScope:'city',audience:'city'}:{audience:'national'}),photos:stored,ownerId:user.id,status:'open',previousStatus:'open',acceptedOfferId:null,createdAt:now});
 }
 if(auth.currentUser?.uid!==user.id)throw Error('ანგარიში შეიცვალა');
 }catch(error){await Promise.allSettled(uploaded.map(p=>removeUnpublishedRequestPhotos(user.id,p.id,p.count)));throw error}
 await batch.commit();break;
}
case 'shop':{if((d.businessType||'parts_shop')!=='parts_shop')throw Error('დამოუკიდებელი ავტოსერვისის რეგისტრაცია გაუქმებულია.');if(!CITIES.includes(d.city))throw Error('აირჩიე ქალაქი');const rules=validateRules(d.rules,[...CATEGORIES,...(await list('categories')).map(c=>c.name)]),phone=cleanText(d.phone,30);if(!/^[+\d\s()-]{9,30}$/.test(phone))throw Error('ტელეფონი არასწორია');const r=ref('shops',user.id),existing=await getDoc(r);const partConditions=validateShopConditions(d.partConditions??shopConditions(existing.data()));if(existing.exists()&&businessType(existing.data())!==(d.businessType||'parts_shop'))throw Error('ბიზნესის ტიპის შეცვლა დაუშვებელია');await setDoc(r,{ownerId:user.id,name:cleanText(d.name,100),city:d.city,phone,partConditions,tireScopes:tireWitnesses(rules),businessType:d.businessType||'parts_shop',status:submissionState(d.businessType||'parts_shop'),rulesMap:Object.fromEntries(rules.map((r:Row)=>[[r.brand,r.model,r.category].join('~'),true])),createdAt:existing.exists()?existing.data().createdAt:now},{mergeFields:['ownerId','name','city','phone','partConditions','tireScopes','businessType','status','rulesMap','createdAt']});break;}
case 'offer':{const price=Number(d.price),serviceAvailable=d.serviceAvailable===true,servicePrice=replacementPrice(serviceAvailable,d.servicePrice);if(!Number.isFinite(price)||price<=0||price>1000000)throw Error('ნაწილის ან გამოცვლის ფასი არასწორია');const shop=await getDoc(ref('shops',user.id)),r=await getDoc(ref('requests',d.requestId));if(!shop.exists()||!r.exists())throw Error('მოთხოვნა ან მაღაზია ვერ მოიძებნა');if(shop.data()!.status!=='approved'||businessType(shop.data())==='auto_service')throw Error('პასუხის გასაგზავნად მაღაზია ადმინისტრატორმა უნდა დაამტკიცოს');if(!offerConditionsFor(shop.data(),r.data()).includes(d.condition))throw Error('აირჩიე მოთხოვნისა და მაღაზიის შესაბამისი მდგომარეობა');if(r.data()!.status!=='open')throw Error('მოთხოვნა უკვე დახურულია ან შეჩერებულია');if(r.data()!.ownerId===user.id)throw Error('საკუთარ მოთხოვნას მაღაზიის შეთავაზებას ვერ გაუგზავნი');const validDays=Number(d.validDays);if(d.validDays!=null&&!VALID_DAYS.includes(validDays))throw Error('შეთავაზების ვადა არასწორია');const warranty=String(d.warranty||'').trim();if(warranty.length>120)throw Error('გარანტიის აღწერა ძალიან გრძელია');try{await createOfferRecord(db,d.requestId,user.id,{requestId:d.requestId,ownerId:r.data()!.ownerId,shopId:user.id,shopName:shop.data()!.name,price,serviceAvailable,servicePrice,condition:d.condition,delivery:cleanText(d.delivery,120),note:cleanText(d.note,1000),...(d.validDays!=null?{validDays,warranty}:{}),status:'pending',createdAt:now});}catch(e:any){if(e.code==='permission-denied')throw Error('პასუხი ვერ გაიგზავნა. განაახლე გვერდი: შეთავაზება შეიძლება უკვე გაგზავნილია, მოთხოვნა დაიხურა ან მაღაზიის უფლება შეიცვალა.');throw e;}break;}
case 'deleteOwnedRequest':await deleteOwnedRequest(db,user.id,d.id);break;
case 'deleteRequest':{if(user.role!=='superadmin')throw Error('მხოლოდ სუპერადმინს შეუძლია წაშლა');await deleteRequestFully(db,user.id,d.id);break;}
case 'accept':await confirmOffer(db,user.id,d.id);break;
case 'expandSearch':await updateDoc(ref('requests',d.id),{expandedAt:now,audience:'national'});break;
case 'close':await updateDoc(ref('requests',d.id),{status:'closed'});break;
case 'moderateShop':{await runTransaction(db,async tx=>{const r=ref('shops',d.id),snapshot=await tx.get(r);if(!snapshot.exists())throw Error('ბიზნესი ვერ მოიძებნა');const service=businessType(snapshot.data())==='auto_service';if(service){tx.update(r,reviewFields(user,d.status,d.reason,now));}else{if(user.role!=='superadmin'||!['approved','suspended'].includes(d.status))throw Error('უფლება ან სტატუსი არასწორია');tx.update(r,{status:d.status});}});break;}
case 'moderateRequest':{const r=ref('requests',d.id),s=await getDoc(r);if(!s.exists())throw Error('მოთხოვნა ვერ მოიძებნა');await updateDoc(r,{status:d.status==='hidden'?'hidden':s.data().previousStatus||'open',previousStatus:d.status==='hidden'?s.data().status:s.data().previousStatus});break;}
case 'role':await updateDoc(ref('members',d.id),{role:d.role});break;
case 'category':{if(user.role!=='superadmin')throw Error('კატეგორიის დამატება მხოლოდ ადმინისტრატორს შეუძლია');const name=cleanText(d.name,80),existing=sortCategories([...CATEGORIES,...(await list('categories')).map(c=>c.name)]);if(existing.some(c=>c.normalize('NFC').toLocaleLowerCase('ka')===name.normalize('NFC').toLocaleLowerCase('ka')))throw Error('ეს კატეგორია უკვე არსებობს');const id=name.normalize('NFC');await setDoc(ref('categories',id),{name,createdAt:now});break;}
case 'packageCreate':{
 if(user.role!=='superadmin')throw Error('მხოლოდ სუპერადმინს შეუძლია პაკეტის შექმნა');
 const name=cleanText(d.name,100),packageType=d.packageType||'parts_shop';
 if(!['parts_shop','tow_driver'].includes(packageType))throw Error('ბიზნესის ტიპი არასწორია');
 const maxServices=Number(d.maxServices),maxStaff=Number(d.maxStaff),trialDays=Number(d.trialDays),graceDays=Number(d.graceDays??5),monthlyPriceGEL=Number(d.monthlyPriceGEL??100);
 if(!Number.isInteger(maxServices)||maxServices<1||maxServices>10000||!Number.isInteger(maxStaff)||maxStaff<1||maxStaff>10000||!Number.isInteger(trialDays)||trialDays<0||trialDays>3650||!Number.isInteger(graceDays)||graceDays<0||graceDays>60||!Number.isFinite(monthlyPriceGEL)||monthlyPriceGEL<0||monthlyPriceGEL>1000000)throw Error('პაკეტის პარამეტრები არასწორია');
 const record={name,description:String(d.description||'').trim().slice(0,500),packageType,monthlyPriceGEL,maxServices,maxStaff,trialDays,graceDays,allowCustomPrice:d.allowCustomPrice===true,active:d.active!==false,createdBy:user.id,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
 const packageRef=await addDoc(collection(db,'pf_packages'),record);
 await addDoc(collection(db,'pf_package_audit'),{actorId:user.id,action:'create',targetId:packageRef.id,details:{name,packageType,monthlyPriceGEL,trialDays},createdAt:serverTimestamp()});
 break;
}
case 'packageUpdate':{
 if(user.role!=='superadmin')throw Error('მხოლოდ სუპერადმინს შეუძლია პაკეტის რედაქტირება');
 const id=cleanText(d.id,128),existing=await getDoc(doc(db,'pf_packages',id));
 if(!existing.exists())throw Error('პაკეტი ვერ მოიძებნა');
 const old=existing.data();
 if(!('name' in d)){
  if(typeof d.active!=='boolean')throw Error('სტატუსი არასწორია');
  await updateDoc(existing.ref,{active:d.active,updatedAt:serverTimestamp()});
  await addDoc(collection(db,'pf_package_audit'),{actorId:user.id,action:'update',targetId:id,details:{name:old.name,active:d.active},createdAt:serverTimestamp()});
  break;
 }
 const name=cleanText(d.name,100),packageType=d.packageType||old.packageType||'parts_shop',monthlyPriceGEL=Number(d.monthlyPriceGEL),trialDays=Number(d.trialDays),graceDays=Number(d.graceDays),maxServices=Number(d.maxServices),maxStaff=Number(d.maxStaff);
 if(!['parts_shop','tow_driver'].includes(packageType)||!Number.isFinite(monthlyPriceGEL)||monthlyPriceGEL<0||monthlyPriceGEL>1000000||!Number.isInteger(trialDays)||trialDays<0||trialDays>3650||!Number.isInteger(graceDays)||graceDays<0||graceDays>60||!Number.isInteger(maxServices)||maxServices<1||maxServices>10000||!Number.isInteger(maxStaff)||maxStaff<1||maxStaff>10000)throw Error('პაკეტის პარამეტრები არასწორია');
 await updateDoc(existing.ref,{name,description:String(d.description||'').trim().slice(0,500),packageType,monthlyPriceGEL,trialDays,graceDays,maxServices,maxStaff,active:d.active===true,allowCustomPrice:d.allowCustomPrice===true,updatedAt:serverTimestamp()});
 await addDoc(collection(db,'pf_package_audit'),{actorId:user.id,action:'update',targetId:id,details:{name,packageType,monthlyPriceGEL},createdAt:serverTimestamp()});
 break;
}
case 'packageAssign':{
 if(user.role!=='superadmin')throw Error('მხოლოდ სუპერადმინს შეუძლია პაკეტის მინიჭება');
 const packageId=cleanText(d.packageId,128),targetType=d.targetType==='tow_driver'?'tow_driver':'shop';
 if(!['tow_driver','shop'].includes(d.targetType))throw Error('ობიექტის ტიპი არასწორია');
 const packageDoc=await getDoc(doc(db,'pf_packages',packageId));
 if(!packageDoc.exists()||packageDoc.data().active===false)throw Error('ეს პაკეტი არ არის აქტიური');
 const plan=packageDoc.data(),target=targetType==='tow_driver'?'pf_tow_drivers':'pf_shops',record=await getDoc(doc(db,target,cleanText(d.id,128)));
 if(!record.exists())throw Error('ბიზნესი ვერ მოიძებნა');
 const expected=targetType==='tow_driver'?'tow_driver':(record.data().businessType||'parts_shop');
 if(plan.packageType&&plan.packageType!==expected)throw Error('პაკეტის ტიპი არ შეესაბამება ბიზნესს');
 const hasOverride=d.priceOverride!==null&&d.priceOverride!==undefined&&d.priceOverride!=='';
 const packagePriceOverride=hasOverride?Number(d.priceOverride):null;
 if(hasOverride&&(!plan.allowCustomPrice||!Number.isFinite(packagePriceOverride)||packagePriceOverride<0||packagePriceOverride>1000000))throw Error('ინდივიდუალური ტარიფი დაუშვებელია');
 const trialDays=Number(plan.trialDays||0),expires=d.expiresAt?Timestamp.fromDate(new Date(String(d.expiresAt)+'T23:59:59+04:00')):(trialDays>0?Timestamp.fromDate(new Date(Date.now()+trialDays*86400000)):null);
 if(expires&&!Number.isFinite(expires.toMillis()))throw Error('ვადა არასწორია');
 await updateDoc(record.ref,{packageId,packageAssignedAt:now,packageExpiresAt:expires,packagePriceOverride,...(targetType==='tow_driver'?{updatedAt:serverTimestamp()}:{})});
 await addDoc(collection(db,'pf_package_audit'),{actorId:user.id,action:'assign',targetId:d.id,details:{targetType,packageId,packagePriceOverride,expiresAt:expires?.toDate().toISOString()||null},createdAt:serverTimestamp()});
 break;
}
default:throw Error('უცნობი მოქმედება');}}
export async function uploadPhoto(file:File){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4*1024*1024)throw Error('დასაშვებია JPG, PNG, WebP — მაქს. 4 MB');const image=await createImageBitmap(file),canvas=document.createElement('canvas');const scale=Math.min(1,1000/Math.max(image.width,image.height));canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d')!.drawImage(image,0,0,canvas.width,canvas.height);image.close();let quality=.75,result=canvas.toDataURL('image/jpeg',quality);while(result.length>180000&&quality>.15){quality-=.1;result=canvas.toDataURL('image/jpeg',quality);}if(result.length>180000)throw Error('ფოტო ძალიან დიდია, აირჩიე პატარა გამოსახულება');return result;}

