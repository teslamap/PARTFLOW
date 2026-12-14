import {useEffect,useState} from 'react';
import {collection,doc,onSnapshot,orderBy,query} from 'firebase/firestore';
import {db} from './firebase';
export type SupportSummary={unread:number;preview:string;updatedAt:number};
export function useSupportUnread(uid:string,enabled:boolean){
 const [summaries,setSummaries]=useState<Record<string,SupportSummary>>({});
 useEffect(()=>{if(!enabled||!uid){setSummaries({});return}
 const stops=new Map<string,()=>void>(),totals=new Map<string,SupportSummary>(),cached=new Map<string,{senderId:string;createdAt:number;text:string}[]>();
 const refresh=()=>setSummaries(Object.fromEntries(totals));
 const reread=()=>{for(const [id,rows] of cached){const seen=Number(localStorage.getItem('pf_support_seen_'+uid+'_'+id)||0);const latest=rows.at(-1);totals.set(id,{unread:rows.filter(m=>m.senderId!==uid&&m.createdAt>seen).length,preview:latest?.text||'',updatedAt:latest?.createdAt||0})}refresh()};window.addEventListener('pf-support-read',reread);
 const root=onSnapshot(collection(db,'pf_support_threads'),snap=>{
  const ids=new Set(snap.docs.map(d=>d.id));
  for(const [id,stop] of stops)if(!ids.has(id)){stop();stops.delete(id);totals.delete(id);cached.delete(id)}
  for(const d of snap.docs){if(stops.has(d.id))continue;const id=d.id;
   const stop=onSnapshot(query(collection(db,'pf_support_threads',id,'messages'),orderBy('createdAt','asc')),messages=>{
    cached.set(id,messages.docs.map(m=>({senderId:m.data().senderId,createdAt:m.data().createdAt?.toMillis?.()||0,text:m.data().text||''})));reread();
   },()=>{totals.delete(id);refresh()});stops.set(id,stop)
  }refresh();
 },()=>setSummaries({}));
 return()=>{root();window.removeEventListener('pf-support-read',reread);for(const stop of stops.values())stop()}
 },[uid,enabled]);
 return summaries;
}
export function markSupportRead(uid:string,threadId:string){
 if(!uid||!threadId)return;
 localStorage.setItem('pf_support_seen_'+uid+'_'+threadId,String(Date.now()));
 window.dispatchEvent(new Event('pf-support-read'));
}
