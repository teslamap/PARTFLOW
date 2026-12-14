import {CustomerShopMap} from './shop-map';
import {buildNotifications} from './notifications.mjs';
import {useFeatures} from './use-features';
import {useEffect,useState} from 'react';
import {collection,doc,onSnapshot,query,where,orderBy,limit,setDoc,serverTimestamp,writeBatch} from 'firebase/firestore';
import {db} from './firebase';
import {confirmOrder,changeOrder,nextStatuses,orderLabels} from './commerce.mjs';
import {ChatWorkspace} from './chat-workspace';
import {SupportChat} from './support-chat';
import {enableAndroidPush} from './push';
import {MARKETPLACE_ENABLED,OrderReview} from './marketplace';
import {CANCEL_REASONS} from './marketplace-policy.mjs';
import {DeleteControl} from './delete-control';
import './commerce.css';
type Row=Record<string,any>;
function useRows(path:string[],filters:any[],key:string,enabled=true){
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState('');
 useEffect(()=>{setRows([]);setError('');if(!enabled)return;return onSnapshot(query(collection(db,path[0],...path.slice(1)),...filters),s=>{setRows(s.docs.map(d=>({...d.data(),id:d.id})));setError('')},e=>setError(e.message))},[key,enabled]);
 return {rows,error};
}
const date=(v:any)=>v?.toDate?.().toLocaleString('ka-GE')||'იგზავნება…';
export function CommerceHub({data,admin=false,demo=false,onOpenRequest,target,onlyTab}:any){
 const uid=data.user?.id;
 return demo?<p>ჩატი და შეკვეთები ხელმისაწვდომია ანგარიშით შესვლის შემდეგ.</p>:uid?<Hub key={uid+':'+admin} data={data} uid={uid} admin={admin} onOpenRequest={onOpenRequest} target={target} onlyTab={onlyTab}/>:null;
}
function Hub({data,uid,admin,onOpenRequest,target,onlyTab}:any){const feature=useFeatures();
 const [tab,setTab]=useState(onlyTab||'chat'),[chatSection,setChatSection]=useState<'chat'|'support'>('chat'),[offerId,setOfferId]=useState(''),[selected,setSelected]=useState(''),[error,setError]=useState(''),[marking,setMarking]=useState(false),[unreadOnly,setUnreadOnly]=useState(false);
 useEffect(()=>{if(onlyTab)return;if(target?.orderId){setSelected(target.orderId);setTab('orders')}else if(target?.offerId){setOfferId(target.offerId);setTab('chat')}},[target]);
 const orders=useRows(['pf_orders'],[...(admin?[]:[where(document.documentElement.dataset.role==='shop'?'shopId':'ownerId','==',uid)]),orderBy('createdAt','desc'),limit(300)],uid+':orders');
 const receipts=useRows(['pf_inbox',uid,'receipts'],[],uid+':receipts');
 const incoming=useRows(['pf_messages'],[where(document.documentElement.dataset.role==='shop'?'shopId':'ownerId','==',uid),orderBy('createdAt','desc'),limit(100)],uid+':incoming');
 const confirmations=useRows(['pf_confirmations'],[...(admin?[]:[where(document.documentElement.dataset.role==='shop'?'shopId':'ownerId','==',uid)]),orderBy('updatedAt','desc'),limit(300)],uid+':confirmations');
 const read=new Set(receipts.rows.map(r=>r.id));
 const notices=buildNotifications({uid,requests:data.requests,offers:data.offers,orders:orders.rows,messages:incoming.rows,confirmations:confirmations.rows,marketplace:MARKETPLACE_ENABLED,shop:document.documentElement.dataset.role==='shop'?data.shop:null});
 const unread=notices.filter(n=>!read.has(n.id)).length;
 async function markAll(){setMarking(true);setError('');try{const pending=notices.filter(n=>!read.has(n.id));for(let start=0;start<pending.length;start+=400){const batch=writeBatch(db);pending.slice(start,start+400).forEach(n=>batch.set(doc(db,'pf_inbox',uid,'receipts',n.id),{createdAt:serverTimestamp()}));await batch.commit()}}catch(e:any){setError(e.message)}finally{setMarking(false)}}
 async function openNotice(n:any){try{await setDoc(doc(db,'pf_inbox',uid,'receipts',n.id),{createdAt:serverTimestamp()});if(n.orderId){setSelected(n.orderId);setTab('orders')}else if(n.offerId){setOfferId(n.offerId);setTab('chat')}if(!n.offerId&&!n.orderId)onOpenRequest?.(n.requestId)}catch(e:any){setError(e.message)}}
 return <section className="commerce">{[orders.error,receipts.error,incoming.error,confirmations.error,error].filter(Boolean).map((e,i)=><p role="alert" key={i}>{e}</p>)}
 {!onlyTab&&<nav className="commerce-actions" aria-label="ჩატი"><button type="button" aria-pressed={tab==='chat'} onClick={()=>setTab('chat')}>ჩატი</button></nav>}
 {tab==='notifications'&&<><div className="commerce-actions"><button type="button" aria-pressed={unreadOnly} onClick={()=>setUnreadOnly(!unreadOnly)}>მხოლოდ წაუკითხავი</button><button type="button" disabled={marking||!unread} onClick={()=>void markAll()}>ყველას წაკითხულად მონიშვნა</button></div>{feature('pushNotifications')&&<button type="button" onClick={async()=>{try{await enableAndroidPush(uid);setError('Android Push ჩართულია')}catch(e:any){setError(e.message)}}}>Android Push-ის ჩართვა</button>}{!notices.length&&<p>შეტყობინებები ჯერ არ არის.</p>}{unreadOnly&&!unread&&<p>წაუკითხავი შეტყობინებები არ არის.</p>}{notices.filter(n=>!unreadOnly||!read.has(n.id)).map(n=><button className="commerce-notice" type="button" key={n.id} onClick={()=>void openNotice(n)}>{read.has(n.id)?'✓':'●'} {n.label} · #{n.requestId.slice(0,6)}</button>)}</>}
 {tab==='chat'&&<><nav className="commerce-actions commerce-chat-sections" aria-label="ჩატის განყოფილებები"><button type="button" aria-pressed={chatSection==='chat'} onClick={()=>setChatSection('chat')}>საუბრები</button><button type="button" aria-pressed={chatSection==='support'} onClick={()=>setChatSection('support')}>მხარდაჭერა</button></nav>{chatSection==='chat'?<ChatWorkspace notificationReceipts={receipts.rows} data={data} uid={uid} admin={admin} targetOfferId={offerId}/>:<SupportChat uid={uid} admin={admin} shop={document.documentElement.dataset.role==='shop'}/>}</>}
 {tab==='orders'&&<>{MARKETPLACE_ENABLED&&<details className="pf-market-panel"><summary>გაუქმების მიზეზების სტატისტიკა</summary>{Object.entries(CANCEL_REASONS).map(([k,v])=><p key={k}>{v}: {orders.rows.filter(o=>o.status==='cancelled'&&o.cancelReason===k).length}</p>)}<p>ძველი / დაუზუსტებელი: {orders.rows.filter(o=>o.status==='cancelled'&&!o.cancelReason).length}</p><small>ჩატვირთული შეკვეთები</small></details>}<label>შეკვეთის ძებნა / სტატუსი<input placeholder="მოთხოვნა, სტატუსი ან დავა" onChange={e=>setSelected('search:'+e.target.value)}/></label>{!orders.rows.length&&<p>შეკვეთები ჯერ არ არის.</p>}{orders.rows.filter(o=>!selected.startsWith('search:')||[o.id,orderLabels[o.status],o.dispute==='open'?'დავა':''].join(' ').includes(selected.slice(7))).map(o=><Order key={o.id} order={o} uid={uid} admin={admin} request={data.requests.find((r:Row)=>r.id===o.requestId)} data={data} expanded={selected===o.id} select={()=>setSelected(selected===o.id?'':o.id)}/>)}
 {!admin&&data.offers.filter((o:Row)=>o.ownerId===uid&&data.requests.some((r:Row)=>r.acceptedOfferId===o.id)&&!orders.rows.some(x=>x.offerId===o.id)).map((o:Row)=><button key={o.id} type="button" onClick={async()=>{try{await confirmOrder(db,uid,o.id)}catch(e:any){setError(e.message)}}}>არჩეული შეთავაზებიდან შეკვეთის შექმნა · {o.shopName}</button>)}</>}
 </section>;
}
function Order({order:o,uid,admin,request,expanded,select,data}:any){
 const [note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[cancelReason,setCancelReason]=useState('other');
 async function change(kind:string){setBusy(true);setError('');try{await changeOrder(db,uid,o.id,kind,note,{isAdmin:admin,...(MARKETPLACE_ENABLED&&kind==='cancelled'?{cancelReason}:{})});setNote('')}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 return <article className="commerce-order"><button type="button" className="commerce-summary" onClick={select} aria-expanded={expanded}>{request?.part||'#'+o.id} · {orderLabels[o.status]}{o.dispute==='open'?' · ღია დავა':''}</button>{expanded&&<><p>შეკვეთა #{o.id} · {date(o.createdAt)}</p><label>კომენტარი / მიზეზი<textarea maxLength={1000} value={note} onChange={e=>setNote(e.target.value)}/></label>{MARKETPLACE_ENABLED&&nextStatuses(o,uid,admin).includes('cancelled')&&<label>გაუქმების მიზეზი<select value={cancelReason} onChange={e=>setCancelReason(e.target.value)}>{Object.entries(CANCEL_REASONS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>}{o.cancelReason&&<p>გაუქმების მიზეზი: {CANCEL_REASONS[o.cancelReason]||o.cancelReason}</p>}<div className="commerce-actions">{nextStatuses(o,uid,admin).map(s=><button key={s} disabled={busy||!note.trim()} onClick={()=>void change(s)}>{orderLabels[s]}</button>)}{!admin&&o.dispute==='none'&&<button disabled={busy||!note.trim()} onClick={()=>void change('dispute')}>დავის გახსნა</button>}{admin&&o.dispute==='open'&&<button disabled={busy||!note.trim()} onClick={()=>void change('resolve')}>დავის გადაწყვეტა</button>}</div>{admin&&<DeleteControl targetType="order" targetId={o.id} label={request?.part||('შეკვეთა #'+o.id)} admin/>}{!admin&&o.ownerId===uid&&['pending','cancelled'].includes(o.status)&&<DeleteControl targetType="order" targetId={o.id} label={request?.part||('შეკვეთა #'+o.id)}/>}{error&&<p role="alert">{error}</p>}{!admin&&o.ownerId===uid&&<CustomerShopMap data={{...data,offers:[...(data.offers||[]),{id:o.offerId,requestId:o.requestId,shopId:o.shopId}]}} request={request||{id:o.requestId,acceptedOfferId:o.offerId}}/>}<OrderReview order={o} uid={uid}/><History id={o.id}/></>}</article>;
}
function History({id}:any){const events=useRows(['pf_orders',id,'events'],[orderBy('version','desc'),limit(200)],id);return <div><h3>უცვლელი ისტორია</h3>{events.error&&<p role="alert">{events.error}</p>}{events.rows.map(e=><p key={e.id}>{date(e.createdAt)} · {orderLabels[e.status]} · {e.kind} · {e.actorId}<br/>{e.note}</p>)}</div>}
