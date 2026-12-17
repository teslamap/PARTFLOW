import React,{useState} from 'react';
import {ArrowRight,Car,ChevronRight,CircleDot,ClipboardList,Package,Plus,ShoppingCart,Tag,Truck} from 'lucide-react';
import {vehicleSummary,isWheelRequest} from './wheel-requests.mjs';
import {totalPrice} from './marketplace-policy.mjs';
import {RequestPhoto} from './request-photos';
import './customer-home.css';

const layoutKey='partflow.customer.home.layout';
export function useCustomerHomeLayout(){
 const [legacy,setLegacy]=useState(()=>{try{return localStorage.getItem(layoutKey)==='legacy'}catch{return false}});
 const toggle=()=>{const next=!legacy;setLegacy(next);try{localStorage.setItem(layoutKey,next?'legacy':'compact')}catch{}};
 return {legacy,toggle};
}
type Row=Record<string,any>;
type Props={
 requests:Row[],offers:Row[],requestLookup?:Row[],shops?:Row[],loading?:boolean,disabled?:boolean,
 onNew:()=>void,onGarage:()=>void,onRequests:()=>void,onOffers:()=>void,
 onRequest:(r:Row)=>void,onOffer:(o:Row)=>void,onTow:(mode:'sos'|'intercity')=>void,onLegacy:()=>void
};
const recent=(rows:Row[])=>[...rows].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,4);
const price=(n:number)=>new Intl.NumberFormat('ka-GE',{maximumFractionDigits:2}).format(n)+' ₾';
function Thumbnail({request}:{request?:Row}){
 return <span className="pfh-thumb">{request?.photos?.[0]?<RequestPhoto photo={request.photos[0]} request={request} alt={request.part}/>:request&&isWheelRequest(request)?<CircleDot size={26}/>:<Package size={25}/>}</span>;
}
function requestStatus(r:Row){return r.status==='hidden'?['paused','შეჩერებული']:r.acceptedOfferId?['confirmed','დადასტურებული']:r.status==='open'?['active','აქტიური']:['closed','დახურული']}
function offerStatus(o:Row){return o.status==='accepted'?['confirmed','დადასტურებული']:o.status==='pending'?['active','მოლოდინში']:o.status==='declined'?['closed','უარყოფილი']:['closed','დახურული']}
export function CustomerHome({requests,offers,requestLookup=requests,shops=[],loading,disabled,onNew,onGarage,onRequests,onOffers,onRequest,onOffer,onTow,onLegacy}:Props){
 const lookup=new Map(requestLookup.map(r=>[r.id,r]));
 const counts=new Map<string,number>();
 for(const o of offers)counts.set(o.requestId,(counts.get(o.requestId)||0)+1);
 return <div className="pfh">
  <section className="pfh-hero"><div><h1>მომხმარებლის სივრცე</h1><p>მოთხოვნები და შეთავაზებები ერთ ადგილას</p></div><Car size={108} strokeWidth={1.25} aria-hidden="true"/></section>
  <div className="pfh-stats">
   <button className="pfh-stat pfh-stat-request" onClick={onRequests}><ShoppingCart size={29}/><span>მოთხოვნები<strong>{loading?'…':requests.length}</strong></span><ChevronRight size={18} className="pfh-stat-arrow"/></button>
   <button className="pfh-stat pfh-stat-offer" onClick={onOffers}><Tag size={29}/><span>შეთავაზებები<strong>{loading?'…':offers.length}</strong></span><ChevronRight size={18} className="pfh-stat-arrow"/></button>
  </div>
  <div className="pfh-actions"><button className="pfh-primary" onClick={onNew} disabled={disabled}><Plus size={19}/> ახალი მოთხოვნა</button><button className="pfh-secondary" onClick={onGarage} disabled={disabled}><Car size={20}/> ჩემი გარაჟი</button></div>
  <div className="pfh-lists">
   <section className="pfh-section" aria-labelledby="pfh-requests"><div className="pfh-section-head"><h2 id="pfh-requests">ბოლო მოთხოვნები</h2><button onClick={onRequests}>ყველას ნახვა <ArrowRight size={15}/></button></div>
    <div className="pfh-list">{loading?<p className="pfh-empty" role="status">მოთხოვნები იტვირთება…</p>:requests.length?recent(requests).map(r=>{const [tone,label]=requestStatus(r);return <button className="pfh-request pfh-line" key={r.id} onClick={()=>onRequest(r)}><Thumbnail request={r}/><span className="pfh-row-main"><strong>{r.part}</strong><small>{vehicleSummary(r)}</small><span className="pfh-meta"><span className={'pfh-pill '+tone}>{label}</span><small>{counts.get(r.id)||0} შეთავაზება</small></span></span><ChevronRight size={18} className="pfh-arrow"/></button>}):<div className="pfh-empty"><ClipboardList size={27}/><strong>ჯერ მოთხოვნა არ გაქვს</strong><span>დაამატე სასურველი ნაწილი.</span></div>}</div>
   </section>
   <section className="pfh-section" aria-labelledby="pfh-offers"><div className="pfh-section-head"><h2 id="pfh-offers">მიღებული შეთავაზებები</h2><button onClick={onOffers}>ყველას ნახვა <ArrowRight size={15}/></button></div>
    <div className="pfh-list">{loading?<p className="pfh-empty" role="status">შეთავაზებები იტვირთება…</p>:offers.length?recent(offers).map(o=>{const r=lookup.get(o.requestId),[tone,label]=offerStatus(o);return <article className="pfh-line pfh-offer" key={o.id}><Thumbnail request={r}/><div className="pfh-row-main"><strong>{r?.part||'შეთავაზება'}</strong><small>{o.shopName||shops.find(s=>s.id===o.shopId)?.name||'მაღაზია'}{o.condition?' · '+o.condition:''}</small><span className="pfh-meta"><b className="pfh-price">{price(totalPrice(o))}</b><span className={'pfh-pill '+tone}>{label}</span></span></div><button className="pfh-view" onClick={()=>onOffer(o)} aria-label={(r?.part||'შეთავაზება')+' — შეთავაზების ნახვა'}>ნახვა</button></article>}):<div className="pfh-empty"><Tag size={27}/><strong>ჯერ შეთავაზება არ გაქვს</strong><span>მაღაზიების პასუხები აქ გამოჩნდება.</span></div>}</div>
   </section>
  </div>
  <div className="pfh-tow"><Truck size={20}/><button onClick={()=>onTow('sos')}>SOS — ევაკუატორის გამოძახება</button><button onClick={()=>onTow('intercity')}>დაგეგმილი გადაყვანა</button></div>
  <button className="pfh-layout-switch" onClick={onLegacy}>ძველ ხედზე დაბრუნება</button>
 </div>;
}
