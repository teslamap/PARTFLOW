import {useEffect,useRef,useState} from 'react';
import {collection,doc,onSnapshot,query,orderBy,limit,addDoc,serverTimestamp,setDoc,updateDoc,getDocs} from 'firebase/firestore';
import {Headset,Menu,Send} from 'lucide-react';
import {db} from './firebase';
import {DeleteControl} from './delete-control';
import './commerce.css';
type Item={id:string;ownerId:string;kind:string;status?:string;session?:number;name?:string;createdAt?:any;updatedAt?:any};
const kindLabel=(k:string)=>k==='shop'?'მაღაზია':k==='driver'?'ევაკუატორი':'მომხმარებელი';
export function SupportChat({uid,admin=false,shop=false,driver=false,onOpenMenu}:{uid:string;admin?:boolean;shop?:boolean;driver?:boolean;onOpenMenu?:()=>void}){
 const ownId=driver?'driver_'+uid:shop?'shop_'+uid:uid;
 const [threadReady,setThreadReady]=useState(false);
 const [threads,setThreads]=useState<Item[]>([]),[people,setPeople]=useState<Item[]>([]),[selected,setSelected]=useState(admin?'':ownId),[thread,setThread]=useState<Item|null>(null),[messages,setMessages]=useState<any[]>([]),[search,setSearch]=useState(''),[body,setBody]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!uid)return;if(admin)return onSnapshot(query(collection(db,'pf_support_threads'),orderBy('updatedAt','desc'),limit(200)),s=>setThreads(s.docs.map(d=>({id:d.id,...d.data()} as Item))),e=>setError(e.message));return},[uid,admin]);
 useEffect(()=>{if(!uid||!admin||!search.trim())return;let cancelled=false;const sources:[string,string][]=[['pf_members','customer'],['pf_shops','shop'],['pf_tow_drivers','driver']];Promise.allSettled(sources.map(async ([c,kind])=>{const snap=await getDocs(query(collection(db,c),limit(500)));return snap.docs.filter(d=>kind!=='shop'||d.data().businessType!=='auto_service').filter(d=>kind!=='customer'||!['superadmin','admin'].includes(d.data().role)).map(d=>({id:kind==='customer'?d.id:kind==='shop'?'shop_'+(d.data().ownerId||d.id):'driver_'+d.id,ownerId:kind==='shop'?(d.data().ownerId||d.id):d.id,kind,name:d.data().name||d.id} as Item))})).then(results=>{if(cancelled)return;setPeople([...new Map(results.flatMap(x=>x.status==='fulfilled'?x.value:[]).map(v=>[v.id,v])).values()]);if(results.every(x=>x.status==='rejected'))setError('ანგარიშების ძებნაზე წვდომა შეზღუდულია. შეამოწმე Firebase-ის წესები.');else setError('')});return()=>{cancelled=true}},[uid,admin,search]);
 const messageStop=useRef<(()=>void)|null>(null);
 const threadExists=useRef(false);
 const [confirmedThread,setConfirmedThread]=useState('');
 useEffect(()=>{
  setThreadReady(false);setThread(null);setMessages([]);setError('');setConfirmedThread('');threadExists.current=false;
  if(!selected)return;
  return onSnapshot(doc(db,'pf_support_threads',selected),{includeMetadataChanges:true},s=>{
   threadExists.current=s.exists();
   if(!s.exists()){messageStop.current?.();messageStop.current=null;setConfirmedThread('');setMessages([]);setError('');setBody('')}
   else if(!s.metadata.hasPendingWrites&&!s.metadata.fromCache)setConfirmedThread(selected);
   setThread(s.exists()?{id:s.id,...s.data()} as Item:null);setThreadReady(true);
  },e=>setError(e.message));
 },[selected]);
 useEffect(()=>{
  setMessages([]);if(!selected||!thread||confirmedThread!==selected)return;
  let active=true,stop:(()=>void)|undefined,timer:ReturnType<typeof setTimeout>|undefined,retries=0;
  const listen=()=>{
   if(!active||!threadExists.current)return;
   stop=onSnapshot(query(collection(db,'pf_support_threads',selected,'messages'),orderBy('createdAt','desc'),limit(100)),s=>{
    if(active&&threadExists.current){retries=0;setError('');setMessages(s.docs.map(d=>({id:d.id,...d.data()})).reverse())}
   },e=>{
    if(!active||!threadExists.current)return;
    if(e.code==='permission-denied'&&retries<4){timer=setTimeout(listen,300*2**retries++);return}
    setError(e.code==='permission-denied'?'მიმოწერაზე წვდომა შეზღუდულია.':e.message);
   });
  };
  const cleanup=()=>{active=false;stop?.();if(timer!==undefined)clearTimeout(timer)};
  messageStop.current=cleanup;listen();
  return()=>{cleanup();if(messageStop.current===cleanup)messageStop.current=null};
 },[selected,!!thread,confirmedThread]);
 const history=useRef<HTMLDivElement>(null);
 useEffect(()=>{const viewport=history.current;if(viewport)viewport.scrollTop=viewport.scrollHeight},[messages,thread?.status]);
 const candidate=people.find(p=>p.id===selected);
 async function changeSession(open:boolean){if(!selected||busy)return;setBusy(true);setError('');try{const ref=doc(db,'pf_support_threads',selected);if(open&&!thread){const target=admin?candidate:{ownerId:uid,kind:driver?'driver':shop?'shop':'customer'};if(!target)throw Error('აირჩიე მომხმარებელი, მაღაზია ან ევაკუატორი');await setDoc(ref,{ownerId:target.ownerId,kind:target.kind,status:'open',session:1,createdAt:serverTimestamp(),updatedAt:serverTimestamp()})}else if(thread){if(open&&thread.status==='open'||!open&&thread.status!=='open')return;await updateDoc(ref,{status:open?'open':'closed',session:open?(thread.session||0)+1:thread.session||1,updatedAt:serverTimestamp()})}}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function send(e:any){e.preventDefault();const value=body.trim();if(!thread||thread.status!=='open'||!value||busy)return;setBusy(true);setError('');try{await addDoc(collection(db,'pf_support_threads',selected,'messages'),{senderId:uid,text:value,session:thread.session||1,createdAt:serverTimestamp()});setBody('')}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 const filtered=people.filter(p=>(p.name+' '+p.ownerId+' '+kindLabel(p.kind)).toLocaleLowerCase().includes(search.toLocaleLowerCase())).slice(0,30);
 const shown=messages.reduce((out:any[],m:any,i:number)=>{if(i===0||messages[i-1].session!==m.session)out.push({id:'start_'+m.id,system:true,text:'საუბარი #'+(m.session||1)+' დაიწყო'});out.push(m);return out},[]);
 if(driver&&!admin){
  const open=thread?.status==='open';
  return <section className="pf-driver-chat">
   <header className="pf-driver-chat-header">
    <button type="button" className="pf-driver-chat-menu" aria-label="მენიუს გახსნა" onClick={onOpenMenu}><Menu size={21}/></button>
    <Headset className="pf-driver-chat-icon" size={24} aria-hidden="true"/>
    <div><h1>PARTFLOW მხარდაჭერა</h1><span>ადმინისტრატორი</span></div>
    {open&&<button type="button" className="pf-driver-chat-end" disabled={busy} onClick={()=>void changeSession(false)}>დასრულება</button>}
   </header>
   <div className="pf-driver-chat-body">
    <div className="pf-driver-chat-history" ref={history} role="log" aria-label="მიმოწერა">
     <div className="pf-driver-chat-messages">
      {shown.map(m=>m.system?<p key={m.id} className="pf-driver-chat-divider">{m.text}</p>:
       <div key={m.id} className={'pf-driver-chat-bubble '+(m.senderId===uid?'is-mine':'is-admin')}>
        {m.senderId!==uid&&<strong>ადმინისტრატორი</strong>}
        <span>{m.text}</span>
        {m.createdAt?.toDate&&<time>{m.createdAt.toDate().toLocaleTimeString('ka-GE',{hour:'2-digit',minute:'2-digit'})}</time>}
       </div>)}
      {thread?.status==='closed'&&<p className="pf-driver-chat-divider">საუბარი დასრულებულია</p>}
     </div>
    </div>
    {threadReady&&!open&&<div className="pf-driver-chat-start-wrap">
     <div className="pf-driver-chat-start">
      <Headset size={23} aria-hidden="true"/>
      <h2>{thread?'საუბარი დასრულებულია':'დაუკავშირდი მხარდაჭერას'}</h2>
      <button type="button" disabled={busy} onClick={()=>void changeSession(true)}>{busy?'იტვირთება…':'საუბრის დაწყება'}</button>
     </div>
    </div>}
   </div>
   {error&&<p role="alert" className="pf-driver-chat-error">{error}</p>}
   {open&&<form className="pf-driver-chat-compose" onSubmit={send}>
    <textarea aria-label="მხარდაჭერის შეტყობინება" rows={1} value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} required placeholder="დაწერე შეტყობინება"/>
    <button type="submit" aria-label="გაგზავნა" disabled={busy||!body.trim()}><Send size={19}/></button>
   </form>}
  </section>;
 }
 return <section className="commerce pf-support pf-support-new"><div className="pf-support-page-heading"><span className="pf-support-mark"><Headset size={20}/></span><div><h2>PARTFLOW მხარდაჭერა</h2><p className="muted">ერთი ისტორია, ცალკე საუბრის სესიები. საუბრის დაწყება და დასრულება ორივე მხარეს შეუძლია.</p></div></div>
 {admin&&<div className="pf-support-search"><label>მოძებნე მომხმარებელი, მაღაზია ან ევაკუატორი<input aria-label="მხარდაჭერის ადრესატის ძებნა" value={search} onChange={e=>setSearch(e.target.value)} placeholder="სახელი, დასახელება ან ID"/></label>{search.trim()&&<div className="pf-support-results">{filtered.map(p=><button type="button" key={p.id} onClick={()=>{setSelected(p.id);setSearch('')}}>{kindLabel(p.kind)} · {p.name}</button>)}{!filtered.length&&<p>შედეგი ვერ მოიძებნა</p>}</div>}</div>}
 {admin&&<label>არსებული საუბრები<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">აირჩიე საუბარი</option>{threads.map(t=><option key={t.id} value={t.id}>{kindLabel(t.kind)} · {people.find(p=>p.id===t.id)?.name||t.ownerId} · {t.status==='open'?'აქტიური':'დასრულებული'}</option>)}{selected&&!threads.some(t=>t.id===selected)&&<option value={selected}>{candidate?.name||selected} · ახალი საუბარი</option>}</select></label>}
 {error&&<p role="alert" className="form-error">{error}</p>}
 {selected&&<div className="pf-support-toolbar"><span>{thread?.status==='open'?'აქტიური საუბარი #'+(thread.session||1):'აქტიური საუბარი არ არის'}</span>{thread?.status==='open'?<button type="button" className="secondary" disabled={busy} onClick={()=>void changeSession(false)}>საუბრის დასრულება</button>:<button type="button" className="primary" disabled={busy} onClick={()=>void changeSession(true)}>ახალი საუბრის დაწყება</button>}{admin&&thread&&<DeleteControl targetType="support" targetId={thread.id} label="მხარდაჭერის საუბარი" admin disabled={busy} onDeleted={()=>{setSelected('');setThread(null);setMessages([])}}/>}</div>}
 {selected&&<div className="pf-support-history" aria-live="polite">{!messages.length&&<p className="muted">შეტყობინებები ჯერ არ არის.</p>}{shown.map(m=>m.system?<p key={m.id} className="pf-support-divider">{m.text}</p>:<p key={m.id} className={m.senderId===uid?'pf-support-mine':'pf-support-other'}><strong>{m.senderId===uid?'თქვენ':thread&&m.senderId===thread.ownerId?kindLabel(thread.kind):'ადმინისტრატორი'}:</strong> {m.text}</p>)}{thread?.status==='closed'&&<p className="pf-support-divider">საუბარი #{thread.session||1} დასრულებულია</p>}</div>}
 {selected&&thread?.status==='open'&&<form className="pf-support-compose" onSubmit={send}><textarea aria-label="მხარდაჭერის შეტყობინება" value={body} onChange={e=>setBody(e.target.value)} maxLength={2000} required placeholder="დაწერე შეტყობინება"/><button type="submit" disabled={busy||!body.trim()}>გაგზავნა</button></form>}
 </section>
}
