import {collection,doc,getDocsFromServer,limit,query,runTransaction,serverTimestamp,where} from 'firebase/firestore';

export async function deleteConversation(db,type,id){
 if(!['support','chat'].includes(type))throw Error('საუბრის ტიპი არასწორია');
 return deleteRecord(db,type,id);
}

export async function deleteTowRequest(db,id){
 return deleteRecord(db,'towRequest',id);
}

async function deleteRecord(db,type,id){
 if(typeof id!=='string'||!id||id.length>300||id.includes('/'))throw Error('ჩანაწერის ID არასწორია');
 const support=type==='support';
 const towing=type==='towRequest';
 const root=doc(db,towing?'pf_tow_requests':support?'pf_support_threads':'pf_offers',id);
 const job=doc(db,'pf_admin_deletion_jobs',type+'_'+id);
 const lock=await runTransaction(db,async tx=>{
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
 if(!lock)return;

 const sources=towing?['tow_offers','tow_quotes','tow_dispatches','inbox','push_deliveries'].map(name=>
  query(collection(db,'pf_'+name),where('requestId','==',id),limit(75))):support?[query(collection(root,'messages'),limit(75))]:
  ['messages','chat_activity','chat_admins','confirmations'].map(name=>query(collection(db,'pf_'+name),where('offerId','==',id),limit(75)));
 for(const source of sources){
  for(;;){
   const page=await getDocsFromServer(source);
   if(page.empty)break;
   const active=await runTransaction(db,async tx=>{
    if((await tx.get(job)).data()?.token!==lock)return false;
    page.docs.forEach(message=>tx.delete(message.ref));
    return true;
   });
   if(!active)return;
  }
 }
 await runTransaction(db,async tx=>{
  if((await tx.get(job)).data()?.token!==lock)return;
  if(support||towing)tx.delete(root);
  tx.delete(job);
 });
}
