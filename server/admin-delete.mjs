import {isSuperadmin} from './admin-identity.mjs';
import {FieldValue} from 'firebase-admin/firestore';

// Privileged, resumable deletion. This module runs only behind authenticated server routes.
export function createAdminDeletion({db,auth}){
 const col=n=>db.collection('pf_'+n);
 const safe=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
 const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
 async function recursive(ref){await db.recursiveDelete(ref)}
 async function drain(name,field,value){
  if(value===undefined||value===null||value==='')return;
  for(;;){const snap=await col(name).where(field,'==',value).limit(75).get();if(snap.empty)return;for(const d of snap.docs)await recursive(d.ref)}
 }
 async function ownDoc(name,id){if(safe(id))await recursive(col(name).doc(id))}
 async function clearArchive(type,targetId){
  const members=await col('members').get();
  for(const member of members.docs)for(const panel of ['customer','mobile-customer','shop','admin','superadmin']){
   const items=col('archives').doc(member.id).collection('panels').doc(panel).collection('items');
   for(;;){const snap=await items.where('type','==',type).where('targetId','==',targetId).limit(75).get();if(snap.empty)break;for(const d of snap.docs)await recursive(d.ref)}
  }
 }
 async function removeOffer(offer,requestDeleting=false){
  const id=offer.id,requestId=offer.data().requestId;
  for(const name of ['messages','chat_activity','chat_admins','confirmations'])await drain(name,'offerId',id);
  for(const name of ['inbox','push_deliveries'])await drain(name,'offerId',id);
  await clearArchive('offers',id);
  await ownDoc('offers',id);
  const request=await col('requests').doc(requestId).get();
  if(!requestDeleting&&request.exists&&request.data().acceptedOfferId===id){
   await col('requests').doc(requestId).update({acceptedOfferId:null,status:'open'});
   await ownDoc('orders',requestId);await ownDoc('shop_reviews',requestId);
  }
 }
 async function removeRequest(id){
  // Close an open request first so offer creation cannot race the cascade.
  const requestRef=col('requests').doc(id),request=await requestRef.get();
  if(request.exists&&request.data().status==='open')await requestRef.update({status:'closed',previousStatus:'open',updatedAt:FieldValue.serverTimestamp()});
  for(;;){const offers=await col('offers').where('requestId','==',id).limit(40).get();if(offers.empty)break;for(const offer of offers.docs)await removeOffer(offer,true)}
  for(const name of ['messages','chat_activity','chat_admins','confirmations','tow_offers','tow_quotes','inbox','push_deliveries'])await drain(name,'requestId',id);
  await clearArchive('requests',id);
  await ownDoc('orders',id);await ownDoc('shop_reviews',id);await drain('market_reports','requestId',id);
  await ownDoc('requests',id);await ownDoc('deletions',id);
 }
 async function removeShop(id){
  for(;;){const offers=await col('offers').where('shopId','==',id).limit(40).get();if(offers.empty)break;for(const offer of offers.docs)await removeOffer(offer)}
  for(const name of ['service_orders','service_requests','service_staff','shop_services','service_catalog','package_audit','referral_scans'])for(const field of ['shopId','businessId','serviceId'])await drain(name,field,id);
  await clearArchive('shops',id);
  await ownDoc('shops',id);await drain('shop_reviews','shopId',id);await ownDoc('shop_metrics',id);
 }
 async function removeTowRequest(id){
  for(const name of ['tow_offers','tow_quotes','tow_dispatches'])await drain(name,'requestId',id);
  await drain('inbox','requestId',id);await drain('push_deliveries','requestId',id);
  await ownDoc('tow_requests',id);
 }
 async function removeOwnedTowRequests(uid){
  for(;;){const snap=await col('tow_requests').where('ownerId','==',uid).limit(40).get();if(snap.empty)break;for(const d of snap.docs)await removeTowRequest(d.id)}
 }
 async function assertNoActiveTow(uid){
  const snap=await col('tow_requests').where('driverId','==',uid).limit(75).get();
  if(snap.docs.some(d=>['offered','confirmed','en_route','transporting'].includes(d.data().status)))fail(409,'მძღოლს აქტიური გამოძახებები აქვს. ჯერ გააუქმე ან დაასრულე ისინი.');
 }
 async function removeDriver(uid){
  // Keep other customers' dispatch records; block active assignments, then redact the deleted driver's identity.
  for(;;){const snap=await col('tow_requests').where('driverId','==',uid).limit(75).get();if(snap.empty)break;
   const active=snap.docs.find(d=>['offered','confirmed','en_route','transporting'].includes(d.data().status));
   if(active)fail(409,'მძღოლს აქტიური გამოძახებები აქვს. ჯერ გააუქმე ან დაასრულე ისინი.');
   for(const d of snap.docs)await d.ref.update({driverId:null,driverName:'წაშლილი მძღოლი',driverPhone:null,updatedAt:FieldValue.serverTimestamp()});
  }
  await ownDoc('tow_drivers',uid);
  await removeOwnedTowRequests(uid);
 }
 async function removeServiceOrder(parentId,id){
  const ref=col('shops').doc(parentId).collection('serviceOrders').doc(id);
  if(!(await ref.get()).exists)fail(404,'სერვისის შეკვეთა ვერ მოიძებნა');
  await recursive(ref);
 }
 async function removePerson(uid){
  // Check before touching any user data, so an active dispatch never leaves a half-deleted account.
  await assertNoActiveTow(uid);
  for(;;){const req=await col('requests').where('ownerId','==',uid).limit(30).get();if(req.empty)break;for(const d of req.docs)await removeRequest(d.id)}
  for(;;){const shops=await col('shops').where('ownerId','==',uid).limit(30).get();if(shops.empty)break;for(const d of shops.docs)await removeShop(d.id)}
  await removeShop(uid);
  await removeDriver(uid);
  for(const name of ['contacts','vouchers','referrals','rewards','reward_ledger','referral_codes','referral_scans','promotions','promotion_usage','package_audit','ai_drafts','push_deliveries','inbox','chat_admins','chat_activity','messages','confirmations','service_orders','service_requests','service_staff','shop_services','service_catalog','notifications','notification_receipts','rate']){
   for(const field of ['ownerId','uid','userId','customerId','driverId','shopId','adminId','senderId','recipientId','inviterId','inviteeId','partnerId','createdBy','requestedBy'])await drain(name,field,uid);
  }
  for(const name of ['garage','archives','chat_reads','inbox','devices','support_threads','contacts','rewards','referrals','referral_codes','vouchers','ai_drafts','notifications','notification_receipts'])await ownDoc(name,uid);
  await clearArchive('members',uid);
  await ownDoc('members',uid);await ownDoc('blocks',uid);await ownDoc('watchlists',uid);
  await drain('market_reports','authorId',uid);await drain('market_reports','subjectUid',uid);
  await ownDoc('support_threads','shop_'+uid);await ownDoc('support_threads','driver_'+uid);
  // Auth is last. If Auth removal fails, the pending job can be retried.
  try{await auth.deleteUser(uid)}catch(e){if(e.code!=='auth/user-not-found')throw e}
 }
 async function beginDeletion(job,actor,targetType,targetId,parentId){
  return db.runTransaction(async tx=>{
   const existing=await tx.get(job);
   if(existing.data()?.status==='completed')return false;
   if(targetType==='shop'||targetType==='service'){
    const business=col('shops').doc(targetId);
    if((await tx.get(business)).exists)tx.update(business,{deletionPending:true,status:'suspended'});
   }
   if(targetType==='request'||targetType==='order'){
    const lock=col('deletions').doc(targetId);
    if(!(await tx.get(lock)).exists)tx.set(lock,{requestedBy:actor,status:'pending',createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp()});
   }
   tx.set(job,{actor,targetType,targetId,...(parentId?{parentId}:{}),status:'pending',updatedAt:FieldValue.serverTimestamp(),createdAt:existing.data()?.createdAt||FieldValue.serverTimestamp()},{merge:true});
   return true;
  });
 }
 async function owned({actor,targetType,targetId,parentId,confirmation}){
  if(!safe(actor)||!safe(targetId)||!['request','offer','order','shop','service','serviceOrder','driver','towRequest'].includes(targetType))fail(400,'წაშლის ობიექტი არასწორია');
  if(confirmation!=='DELETE '+targetId)fail(400,'დადასტურების ტექსტი არ ემთხვევა');
  let record=null,shop=null,orderRef=null;
  if(targetType==='request'){record=await col('requests').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor)fail(403,'შეგიძლია მხოლოდ შენი მოთხოვნის წაშლა')}
  else if(targetType==='order'){record=await col('orders').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor||!['pending','cancelled'].includes(record.data().status))fail(403,'შეგიძლია მხოლოდ შენი მიმდინარე ან გაუქმებული შეკვეთის წაშლა')}
  else if(targetType==='offer'){record=await col('offers').doc(targetId).get();if(!record.exists||record.data().shopId!==actor)fail(403,'შეგიძლია მხოლოდ შენი შეთავაზების წაშლა')}
  else if(targetType==='shop'){record=await col('shops').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor)fail(403,'შეგიძლია მხოლოდ შენი მაღაზიის წაშლა')}
  else if(targetType==='service'){record=await col('shops').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor||record.data().businessType!=='auto_service')fail(403,'შეგიძლია მხოლოდ შენი ავტოსერვისის წაშლა')}
  else if(targetType==='driver'){record=await col('tow_drivers').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor)fail(403,'შეგიძლია მხოლოდ შენი მძღოლის პროფილის წაშლა')}
  else if(targetType==='towRequest'){record=await col('tow_requests').doc(targetId).get();if(!record.exists||record.data().ownerId!==actor)fail(403,'შეგიძლია მხოლოდ შენი გამოძახების წაშლა')}
  else if(targetType==='serviceOrder'){
   if(!safe(parentId))fail(400,'სერვისის ID არასწორია');
   shop=await col('shops').doc(parentId).get();orderRef=col('shops').doc(parentId).collection('serviceOrders').doc(targetId);record=await orderRef.get();
   const shopOwner=shop.exists&&shop.data().ownerId===actor,customer=record.exists&&record.data().customerId===actor&&record.data().status==='pending';
   if(!record.exists||(!shopOwner&&!customer))fail(403,'ამ სერვისის შეკვეთის წაშლის უფლება არ გაქვს');
  }
  const jobType=targetType==='order'?'request':targetType,key=jobType+'_'+(parentId?parentId+'_':'')+targetId,job=col('admin_deletion_jobs').doc(key);
  if(!await beginDeletion(job,actor,targetType,targetId,parentId))return {deleted:true};
  try{
   if(targetType==='request')await removeRequest(targetId);
   else if(targetType==='order')await removeRequest(targetId);
   else if(targetType==='offer')await removeOffer(record);
   else if(targetType==='shop'||targetType==='service')await removeShop(targetId);
   else if(targetType==='driver')await removeDriver(targetId);
   else if(targetType==='towRequest')await removeTowRequest(targetId);
   else if(targetType==='serviceOrder')await recursive(orderRef);
   await job.update({status:'completed',updatedAt:FieldValue.serverTimestamp(),lastError:FieldValue.delete()});
   return {deleted:true};
  }catch(e){await job.update({status:e.status&&e.status<500?'blocked':'pending',lastError:String(e.message||e).slice(0,300),updatedAt:FieldValue.serverTimestamp()});throw e}
 }
 async function execute({actor,token,targetType,targetId,parentId,confirmation}){
  const types=['account','request','offer','order','shop','service','serviceOrder','driver','chat','support','towRequest'];
  if(!safe(actor)||!safe(targetId)||!types.includes(targetType)||(parentId!==undefined&&!safe(parentId)))fail(400,'წაშლის ობიექტი არასწორია');
  if(actor===targetId&&targetType==='account')fail(403,'ადმინის ანგარიშის წაშლა დაუშვებელია');
  if(confirmation!=='DELETE '+targetId)fail(400,'დადასტურების ტექსტი არ ემთხვევა');
  if(!await isSuperadmin(db,token||{uid:actor}))fail(403,'მხოლოდ სუპერადმინს შეუძლია');
  if(targetType==='account'){
   const target=await col('members').doc(targetId).get();
   if(['admin','superadmin'].includes(target.data()?.role))fail(409,'ადმინის ანგარიშის წაშლა დაუშვებელია');
   try{const identity=await auth.getUser(targetId);if(identity.customClaims?.superadmin===true)fail(409,'სუპერადმინის ანგარიშის წაშლა დაუშვებელია')}catch(e){if(e.status)throw e;if(e.code!=='auth/user-not-found')throw e}
  }
  const jobType=targetType==='order'?'request':targetType,key=jobType+'_'+(parentId?parentId+'_':'')+targetId,job=col('admin_deletion_jobs').doc(key);
  if(!await beginDeletion(job,actor,targetType,targetId,parentId))return {deleted:true};
  try{
   if(targetType==='account')await removePerson(targetId);
   else if(targetType==='request')await removeRequest(targetId);
   else if(targetType==='offer'){const offer=await col('offers').doc(targetId).get();if(!offer.exists)fail(404,'შეთავაზება ვერ მოიძებნა');await removeOffer(offer)}
   else if(targetType==='order'){const order=await col('orders').doc(targetId).get();if(!order.exists)fail(404,'შეკვეთა ვერ მოიძებნა');await removeRequest(targetId)}
   else if(targetType==='shop'||targetType==='service')await removeShop(targetId);
   else if(targetType==='serviceOrder'){if(!safe(parentId))fail(400,'სერვისის ID არასწორია');await removeServiceOrder(parentId,targetId)}
   else if(targetType==='driver'){await removeDriver(targetId)}
   else if(targetType==='towRequest')await removeTowRequest(targetId);
   else if(targetType==='chat'){const offer=await col('offers').doc(targetId).get();if(!offer.exists)fail(404,'ჩატი ვერ მოიძებნა');for(const name of ['messages','chat_activity','chat_admins','confirmations'])await drain(name,'offerId',targetId)}
   else if(targetType==='support')await ownDoc('support_threads',targetId);
   await job.update({status:'completed',updatedAt:FieldValue.serverTimestamp(),lastError:FieldValue.delete()});
   return {deleted:true};
  }catch(e){await job.update({status:e.status&&e.status<500?'blocked':'pending',lastError:String(e.message||e).slice(0,300),updatedAt:FieldValue.serverTimestamp()});throw e}
 }
 async function listPending(token){
  if(!await isSuperadmin(db,token))fail(403,'მხოლოდ სუპერადმინს შეუძლია');
  const [pending,blocked]=await Promise.all(['pending','blocked'].map(status=>col('admin_deletion_jobs').where('status','==',status).limit(100).get()));
  return [...pending.docs,...blocked.docs].map(d=>({id:d.id,...d.data()}));
 }
 return {execute,owned,listPending};
}
