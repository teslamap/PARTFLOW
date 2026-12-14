import {deleteDoc,doc} from 'firebase/firestore';
import {useState} from 'react';
import {Trash2,Info} from 'lucide-react';
import {batchEndpoint,batchApi} from './batch-api';

import {deleteConversation,deleteTowRequest,deleteTowDriver} from './delete-conversation.mjs';
import {mutate} from './data';
import {deleteShopOffer,deleteShopProfile} from './delete-shop.mjs';
import {db} from './firebase';

const labels:any={account:'ანგარიში',request:'მოთხოვნა',offer:'შეთავაზება',order:'შეკვეთა',shop:'მაღაზია',service:'ავტოსერვისი',serviceOrder:'ავტოსერვისის შეკვეთა',driver:'ევაკუატორის პროფილი',towRequest:'ევაკუატორის გამოძახება'};
export function DeleteControl({targetType,targetId,label,parentId,admin=false,disabled=false,onDeleted}:any){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const title=label||labels[targetType]||'ჩანაწერი';
 const directOrder=admin&&targetType==='order';
 const directSupport=admin&&targetType==='support';
 const directTow=admin&&targetType==='towRequest';
 const directDriver=admin&&targetType==='driver';
 const directShop=admin&&['shop','service'].includes(targetType);
 const directOffer=admin&&targetType==='offer';
 const directServiceOrder=admin&&targetType==='serviceOrder';
 if(!batchEndpoint&&!directOrder&&!directSupport&&!directTow&&!directDriver&&!directShop&&!directOffer&&!directServiceOrder)return <span className="pf-delete-control">
  <button type="button" className="secondary" aria-expanded={!!error} onClick={()=>setError(error?'':'წაშლის სერვისი ჯერ არ არის ჩართული.')}><Info size={15}/>წაშლა მიუწვდომელია</button>
  {error&&<small role="status">{error}</small>}
 </span>;
 async function remove(){
  if(disabled||busy)return;
  if(!window.confirm(targetType==='order'?'სამუდამოდ წაიშალოს შეკვეთა „'+title+'“, მოთხოვნა, ყველა შეთავაზება, ჩატი და ისტორია? ეს მოქმედება ვერ გაუქმდება.':'სამუდამოდ წაიშალოს „'+title+'“ და მასთან დაკავშირებული მონაცემები? ეს მოქმედება ვერ გაუქმდება.'))return;
  const confirmation='DELETE '+targetId;
  if(!directOrder&&!directSupport&&!directTow&&!directDriver&&!directShop&&!directOffer&&!directServiceOrder&&window.prompt('წაშლის დასადასტურებლად აკრიფე ზუსტად: '+confirmation)!==confirmation)return;
  setBusy(true);setError('');
  try{if(directOrder)await mutate({action:"deleteRequest",id:targetId});else if(directSupport)await deleteConversation(db,'support',targetId);else if(directTow)await deleteTowRequest(db,targetId);else if(directDriver)await deleteTowDriver(db,targetId);else if(directShop)await deleteShopProfile(db,targetId);else if(directOffer)await deleteShopOffer(db,targetId);else if(directServiceOrder)await deleteDoc(doc(db,'pf_shops',parentId,'serviceOrders',targetId));else await batchApi(admin?'admin-delete':'owned-delete',{targetType,targetId,parentId,confirmation});onDeleted?.()}
  catch(e:any){setError(e?.message||'წაშლა ვერ შესრულდა');window.dispatchEvent(new Event('pf-deletion-jobs-changed'))}
  finally{setBusy(false)}
 }
 return <span className="pf-delete-control"><button type="button" className="danger" disabled={disabled||busy} onClick={()=>void remove()}><Trash2 size={15}/>{busy?'იშლება…':'წაშლა'}</button>{error&&<small role="alert">{error}</small>}</span>;
}
