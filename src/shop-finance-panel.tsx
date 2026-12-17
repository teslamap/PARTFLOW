import {useEffect,useMemo,useRef,useState} from 'react';
import {collection,doc,getDoc,onSnapshot,query,where} from 'firebase/firestore';
import {X} from 'lucide-react';
import {db} from './firebase';
import {financeMillis,financeDateValue,financeWeekStart,financeRange,financeCandidate,financeKey,financeAmount,financeSummary} from './shop-finance.mjs';
import './shop-finance.css';

type Row=Record<string,any>;
type FinanceRecord={confirmedAt:number,amount:number|null};
type Period='all'|'day'|'week'|'month'|'custom';
const periods:[Period,string][]=[['all','ყველა'],['day','დღე'],['week','კვირა'],['month','თვე'],['custom','შუალედი']];
const gel=(amount:number)=>new Intl.NumberFormat('ka-GE',{maximumFractionDigits:2}).format(amount)+' ₾';

async function loadOrderFinance(order:Row):Promise<FinanceRecord>{
 // The order's creation timestamp is the user's confirmation timestamp.
 const confirmedAt=financeMillis(order.createdAt);
 try{
  const quote=await getDoc(doc(db,order.confirmationId?'pf_confirmations':'pf_offers',order.confirmationId||order.offerId));
  return {confirmedAt,amount:financeAmount(order,quote.data())};
 }catch{return {confirmedAt,amount:null}}
}

export function ShopFinance({uid,demo=false,requests=[]}:{uid:string,demo?:boolean,requests?:Row[]}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [open,setOpen]=useState(false),[period,setPeriod]=useState<Period>('week');
 const [from,setFrom]=useState(()=>financeDateValue(financeWeekStart(new Date()))),[to,setTo]=useState(()=>financeDateValue(new Date()));
 const [clock,setClock]=useState(()=>Date.now()),[retry,setRetry]=useState(0);
 const [orders,setOrders]=useState<Row[]|null>(demo?[]:null),[cards,setCards]=useState<Row[]|null>(demo?[]:null),[cardError,setCardError]=useState(''),[records,setRecords]=useState<Record<string,FinanceRecord>>({}),[error,setError]=useState('');
 const cache=useRef(new Map<string,FinanceRecord>());
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),60000);return()=>clearInterval(timer)},[]);
 useEffect(()=>{
  cache.current.clear();setRecords({});setError('');setOrders(demo?[]:null);
  if(demo||!uid)return;
  return onSnapshot(query(collection(db,'pf_orders'),where('shopId','==',uid)),s=>{
   setOrders(s.docs.map(d=>({...d.data(),id:d.id})));setClock(Date.now());setError('');
  },()=>{setOrders(null);setError('ფინანსური მონაცემების ჩატვირთვა ვერ მოხერხდა.')});
 },[uid,demo,retry]);
 useEffect(()=>{
  setCardError('');setCards(demo?[]:null);
  if(demo||!uid)return;
  return onSnapshot(query(collection(db,'pf_chat_cards'),where('shopId','==',uid),where('status','==','accepted')),s=>{
   setCards(s.docs.map(d=>({...d.data(),id:d.id})));setClock(Date.now());setCardError('');
  },()=>{setCards(null);setCardError('დამატებითი ბარათების ჩატვირთვა ვერ მოხერხდა.')});
 },[uid,demo,retry]);
 const now=new Date(clock),week=financeRange('week',now),selected=financeRange(period,now,from,to);
 const candidates=useMemo(()=>orders?.filter(o=>financeCandidate(o,week)||(open&&financeCandidate(o,selected)))||[],[orders,week.start,week.end,selected.start,selected.end,open]);
 // Load only the quote amounts needed for the visible period and weekly counter.
 useEffect(()=>{
  let active=true;
  const missing=candidates.filter(o=>!cache.current.has(financeKey(o)));
  if(!missing.length)return;
  void (async()=>{
   for(let i=0;i<missing.length&&active;i+=8){
    const chunk=await Promise.all(missing.slice(i,i+8).map(async o=>[financeKey(o),await loadOrderFinance(o)] as const));
    if(!active)return;
    for(const [key,value] of chunk)cache.current.set(key,value);
    setRecords(old=>({...old,...Object.fromEntries(chunk)}));
   }
  })();
  return()=>{active=false};
 },[candidates,uid,retry]);
 const weekly=financeSummary(orders||[],records,week,cards||[]),summary=financeSummary(orders||[],records,selected,cards||[]);
 const financeError=error||cardError;
 const ready=orders!==null&&cards!==null&&!financeError;
 const total=(s:ReturnType<typeof financeSummary>)=>financeError||s.missing?'—':!ready||s.pending?'…':gel(s.amount);
 const requestNames=new Map(requests.map(r=>[r.id,r.part]));
 function show(){setClock(Date.now());setPeriod('week');setOpen(true);dialog.current?.showModal()}
 function close(){dialog.current?.close();setOpen(false)}
 return <>
  <button type="button" className="pf-shop-weekly-notch" aria-label={'კვირის თანხა '+total(weekly)} aria-haspopup="dialog" aria-expanded={open} onClick={show}><small>კვირის თანხა</small><strong>{total(weekly)}</strong></button>
  <dialog ref={dialog} className="pf-shop-finance-dialog" aria-labelledby="pf-shop-finance-title" onCancel={e=>{e.preventDefault();close()}} onClose={()=>setOpen(false)} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   {open&&<div className="pf-shop-finance-panel">
    <div className="pf-shop-finance-head"><div><small id="pf-shop-finance-title">დადასტურებული შეკვეთები</small><strong aria-live="polite">{total(summary)}</strong><span>{summary.rows.length} შეკვეთა · შეთანხმებული ჯამი</span></div><button type="button" aria-label="სტატისტიკის დახურვა" onClick={close}><X size={18}/></button></div>
    <div className="pf-shop-finance-period">{periods.map(([key,label])=><button key={key} type="button" className={period===key?'selected':''} aria-pressed={period===key} onClick={()=>{setClock(Date.now());setPeriod(key)}}>{label}</button>)}</div>
    {period==='custom'&&<div className="pf-shop-finance-dates"><label>დან<input type="date" max={to} value={from} onChange={e=>setFrom(e.target.value)}/></label><label>მდე<input type="date" min={from} value={to} onChange={e=>setTo(e.target.value)}/></label></div>}
    {!(selected.start<=selected.end)?<p role="alert">შეამოწმე თარიღების შუალედი.</p>:financeError||summary.missing?<div className="pf-shop-finance-warning" role="alert">{financeError||'ზოგი შეკვეთის თანხა ვერ დადასტურდა. ჯამი არასრულია.'}<button type="button" onClick={()=>setRetry(x=>x+1)}>თავიდან ცდა</button></div>:!ready||summary.pending?<p className="pf-shop-finance-loading">ფინანსური მონაცემები იტვირთება…</p>:null}
    <div className="pf-shop-finance-list">{summary.rows.map(r=><article key={r.financeId}><span><b>{r.part||requestNames.get(r.requestId)||'შეკვეთა #'+r.requestId.slice(0,8)}</b><small>{new Date(r.confirmedAt).toLocaleDateString('ka-GE')} · #{r.id.slice(0,8)}</small></span><strong>{gel(r.amount)}</strong></article>)}{ready&&!summary.pending&&!summary.missing&&!summary.rows.length&&selected.start<=selected.end&&<p>{period==='all'?'დადასტურებული შეკვეთები ჯერ არ არის.':'არჩეულ პერიოდში დადასტურებული შეკვეთები არ არის.'}</p>}</div>
    <small className="pf-shop-finance-footnote">ჯამში შედის მომხმარებლის მიერ დადასტურებული ნაწილის, გამოცვლისა და დამატებითი ბარათების შეთანხმებული თანხა. გაუქმებული შეკვეთები არ ითვლება. ეს არ არის დადასტურებული გადახდების ან მოგების ანგარიში.</small>
   </div>}
  </dialog>
 </>;
}
