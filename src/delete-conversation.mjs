import {collection,doc,documentId,getDocsFromServer,limit,orderBy,query,runTransaction,serverTimestamp,startAfter,where} from 'firebase/firestore';

export async function deleteConversation(db,type,id){
 if(!['support','chat'].includes(type))throw Error('საუბრის ტიპი არასწორია');
 return deleteRecord(db,type,id);
}

export async function deleteTowRequest(db,id){
 return deleteRecord(db,'towRequest',id);
}

const activeTowStatuses=['offered','confirmed','en_route','transporting'];

export async function deleteTowDriver(db,id){
 if(typeof id!=='string'||!id||id.length>128||id.includes('/'))throw Error('მძღოლის ID არასწორია');
 const root=doc(db,'pf_tow_drivers',id);
 const job=doc(db,'pf_admin_deletion_jobs','driver_'+id);
 const lock=await acquireDeletion(db,root,job);
 if(!lock)return;
 const assigned=collection(db,'pf_tow_requests');
 let cursor;
 do{
  const page=await getDocsFromServer(query(assigned,where('driverId','==',id),orderBy(documentId()),...(cursor?[startAfter(cursor)]:[]),limit(75)));
  if(page.docs.some(request=>activeTowStatuses.includes(request.data().status))){
   await runTransaction(db,async tx=>{
    if((await tx.get(job)).data()?.token===lock)tx.delete(job);
   });
   throw Error('მძღოლს აქტიური გამოძახება აქვს. ჯერ დაასრულე ან გააუქმე გამოძახება.');
  }
  cursor=page.size===75?page.docs.at(-1):null;
 }while(cursor);
 for(;;){
  const history=await getDocsFromServer(query(assigned,where('driverId','==',id),limit(75)));
  if(history.empty)break;
  const active=await runTransaction(db,async tx=>{
   if((await tx.get(job)).data()?.token!==lock)return false;
   for(const request of history.docs)tx.update(request.ref,{driverId:null,driverName:null,driverPhone:null,updatedAt:serverTimestamp()});
   return true;
  });
  if(!active)return;
 }
 await deleteConversation(db,'support','driver_'+id);
 await runTransaction(db,async tx=>{
  if((await tx.get(job)).data()?.token!==lock)return;
  tx.delete(root);
  tx.delete(job);
 });
}

export async function acquireDeletion(db,root,job){
 return runTransaction(db,async tx=>{
  const pending=await tx.get(job);
  if(pending.exists()){
   if(pending.data().status!=='pending'||!pending.data().token)throw Error('ჩანაწერს წაშლის ძველი დავალება აქვს');
   return pending.data().token;
  }
  if(!(await tx.get(root)).exists())return null;
  const token=crypto.randomUUID();
  tx.set(job,{status:'pending',token,createdAt:serverTimestamp()});
  return token;
 });
}

async function deleteRecord(db,type,id){
 if(typeof id!=='string'||!id||id.length>300||id.includes('/'))throw Error('ჩანაწერის ID არასწორია');
 const support=type==='support';
 const towing=type==='towRequest';
 const root=doc(db,towing?'pf_tow_requests':support?'pf_support_threads':'pf_offers',id);
 const job=doc(db,'pf_admin_deletion_jobs',type+'_'+id);
 const lock=await acquireDeletion(db,root,job);
 if(!lock)return;

 const sources=towing?['tow_offers','tow_quotes','tow_dispatches','inbox','push_deliveries'].map(name=>
  query(collection(db,'pf_'+name),where('requestId','==',id),limit(75))):support?[query(collection(root,'messages'),limit(75))]:
  ['messages','chat_activity','chat_admins','confirmations','chat_cards'].map(name=>query(collection(db,'pf_'+name),where('offerId','==',id),limit(75)));
 for(const source of sources){
  if(!await drainDeletionSource(db,source,job,lock))return;
 }
 await finishDeletion(db,job,lock,support||towing?[root]:[]);
}

export async function drainDeletionSource(db,source,job,lock){
 for(;;){
   const page=await getDocsFromServer(source);
   if(page.empty)return true;
   const active=await runTransaction(db,async tx=>{
    if((await tx.get(job)).data()?.token!==lock)return false;
    page.docs.forEach(message=>tx.delete(message.ref));
    return true;
   });
   if(!active)return false;
 }
}

export async function finishDeletion(db,job,lock,roots=[]){
 await runTransaction(db,async tx=>{
  if((await tx.get(job)).data()?.token!==lock)return;
  roots.forEach(root=>tx.delete(root));
  tx.delete(job);
 });
}
