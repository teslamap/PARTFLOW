import {collection,doc,getDocFromServer,getDocsFromServer,limit,orderBy,documentId,query,startAfter,where} from 'firebase/firestore';
import {acquireDeletion,deleteConversation,drainDeletionSource,finishDeletion} from './delete-conversation.mjs';

function validateId(id,max=128){
 if(typeof id!=='string'||!id||id.length>max||id.includes('/'))throw Error('ჩანაწერის ID არასწორია');
}

async function archiveCopies(db,type,id,job,lock){
 let cursor;
 do{
  const members=await getDocsFromServer(query(collection(db,'pf_members'),orderBy(documentId()),...(cursor?[startAfter(cursor)]:[]),limit(100)));
  for(const member of members.docs){
   for(const panel of ['customer','mobile-customer','shop','admin','superadmin']){
    const items=collection(db,'pf_archives',member.id,'panels',panel,'items');
    if(!await drainDeletionSource(db,query(items,where('type','==',type),where('targetId','==',id),limit(10)),job,lock))return false;
   }
  }
  cursor=members.size===100?members.docs.at(-1):null;
 }while(cursor);
 return true;
}

async function isAccepted(db,offer){
 const requestId=offer.data().requestId;
 const [request,order]=await Promise.all([
  getDocFromServer(doc(db,'pf_requests',requestId)),
  getDocFromServer(doc(db,'pf_orders',requestId))
 ]);
 return request.data()?.acceptedOfferId===offer.id||order.data()?.offerId===offer.id;
}

export async function deleteShopOffer(db,id){
 validateId(id,300);
 const root=doc(db,'pf_offers',id);
 const job=doc(db,'pf_admin_deletion_jobs','offer_'+id);
 const lock=await acquireDeletion(db,root,job);
 if(!lock)return;
 const offer=await getDocFromServer(root);
 if(offer.exists()&&await isAccepted(db,offer)){
  await finishDeletion(db,job,lock);
  throw Error('შეთავაზება შეკვეთას უკავშირდება. წაშლა შეკვეთის ბარათიდან შეგიძლია.');
 }
 for(const name of ['messages','chat_activity','chat_admins','confirmations','market_reports','inbox','push_deliveries']){
  const related=query(collection(db,'pf_'+name),where('offerId','==',id),limit(75));
  if(!await drainDeletionSource(db,related,job,lock))return;
 }
 if(!await archiveCopies(db,'offers',id,job,lock))return;
 await finishDeletion(db,job,lock,[root]);
}

export async function deleteShopProfile(db,id){
 validateId(id);
 const root=doc(db,'pf_shops',id);
 const job=doc(db,'pf_admin_deletion_jobs','shop_'+id);
 const lock=await acquireDeletion(db,root,job);
 if(!lock)return;
 const offers=collection(db,'pf_offers');
 let cursor;
 do{
  const page=await getDocsFromServer(query(offers,where('shopId','==',id),orderBy(documentId()),...(cursor?[startAfter(cursor)]:[]),limit(75)));
  for(const offer of page.docs){
   if(await isAccepted(db,offer)){
    await finishDeletion(db,job,lock);
    throw Error('მაღაზიას შეკვეთასთან დაკავშირებული შეთავაზება აქვს. ჯერ შესაბამისი შეკვეთა წაშალე.');
   }
  }
  cursor=page.size===75?page.docs.at(-1):null;
 }while(cursor);
 for(;;){
  const page=await getDocsFromServer(query(offers,where('shopId','==',id),limit(50)));
  if(page.empty)break;
  for(const offer of page.docs)await deleteShopOffer(db,offer.id);
 }
 const children=query(collection(db,'pf_shops'),where('parentShopId','==',id),limit(50));
 for(;;){
  const branches=await getDocsFromServer(children);
  if(branches.empty)break;
  for(const branch of branches.docs)await deleteShopProfile(db,branch.id);
 }
 for(const child of ['serviceOrders','catalog','staff','hours','closures']){
  if(!await drainDeletionSource(db,query(collection(root,child),limit(75)),job,lock))return;
 }
 for(const name of ['shop_reviews','package_audit','referral_scans','service_orders','service_requests','service_staff','shop_services','service_catalog']){
  const fields=name==='shop_reviews'?['shopId']:['shopId','businessId','serviceId'];
  for(const field of fields){
   const related=query(collection(db,'pf_'+name),where(field,'==',id),limit(75));
   if(!await drainDeletionSource(db,related,job,lock))return;
  }
 }
 if(!await drainDeletionSource(db,query(collection(db,'pf_watchlists',id,'requests'),limit(75)),job,lock))return;
 if(!await archiveCopies(db,'shops',id,job,lock))return;
 await deleteConversation(db,'support','shop_'+id);
 await finishDeletion(db,job,lock,[doc(db,'pf_shop_metrics',id),root]);
}
