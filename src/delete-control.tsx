import {useState} from 'react';
import {Trash2} from 'lucide-react';
import {batchEndpoint,batchApi} from './batch-api';

const labels:any={account:'ანგარიში',request:'მოთხოვნა',offer:'შეთავაზება',order:'შეკვეთა',shop:'მაღაზია',service:'ავტოსერვისი',serviceOrder:'ავტოსერვისის შეკვეთა',driver:'ევაკუატორის პროფილი',towRequest:'ევაკუატორის გამოძახება'};
export function DeleteControl({targetType,targetId,label,parentId,admin=false,disabled=false,onDeleted}:any){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const title=label||labels[targetType]||'ჩანაწერი';
 async function remove(){
  if(disabled||busy)return;
  if(!window.confirm('სამუდამოდ წაიშალოს „'+title+'“ და მასთან დაკავშირებული მონაცემები? ეს მოქმედება ვერ გაუქმდება.'))return;
  const confirmation=window.prompt('წაშლის დასადასტურებლად აკრიფე ზუსტად: DELETE '+targetId);
  if(confirmation!==('DELETE '+targetId))return;
  setBusy(true);setError('');
  try{await batchApi(admin?'admin-delete':'owned-delete',{targetType,targetId,parentId,confirmation});onDeleted?.()}
  catch(e:any){setError(e?.message||'წაშლა ვერ შესრულდა');window.dispatchEvent(new Event('pf-deletion-jobs-changed'))}
  finally{setBusy(false)}
 }
 return <span className="pf-delete-control"><button type="button" className="danger" disabled={disabled||busy||!batchEndpoint} title={!batchEndpoint?'ადმინისტრაციული სერვისი ჯერ არ არის კონფიგურირებული':undefined} onClick={()=>void remove()}><Trash2 size={15}/>{busy?'იშლება…':'წაშლა'}</button>{error&&<small role="alert">{error}</small>}</span>;
}
