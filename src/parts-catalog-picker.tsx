import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,Check,ChevronRight,Search,X,Plus} from 'lucide-react';
import catalog from './parts-catalog.json';
import {buildPartsHierarchy,searchCatalogParts,confirmSubcategory,isSubcategoryComponent,wholeSubcategoryId} from './parts-picker-catalog.mjs';
import './parts-catalog-picker.css';

export type CatalogPick={id:string;name:string;category:string;details?:string;position?:string;subId?:string;wholeCount?:number};
type CatalogPart={id:string;category:string;name:{ka:string;en:string;ru:string};aliases:Record<string,string[]>};
type Sub={id:string;title:string;category:string;parts:CatalogPart[]};
type Group={id:string;title:string;subs:Sub[]};
type Panel={kind:'group';groupId:string}|{kind:'parts';groupId:string;subId:string}|{kind:'search'};
function positions(en:string){
 const n=en.toLowerCase();
 if(/rear view mirror|interior light|window switch|wheel nut|wheel bolt|steering wheel/.test(n))return [];
 if(/bumper|brake disc|brake pad|brake drum|coil spring|leaf spring|axle/.test(n))return ['წინა','უკანა','ორივე'];
 if(/headlight|rear light|fog light|wing mirror|side repeater|indicator light|wing mirror glass/.test(n))return ['მარცხენა','მარჯვენა','ორივე მხარე'];
 if(/door|wing|shock absorber|seat belt|window glass|window motor|window regulator|caliper|wishbone|control arm|wheel bearing/.test(n))return ['წინა მარცხენა','წინა მარჯვენა','უკანა მარცხენა','უკანა მარჯვენა','ორივე მხარე'];
 return [];
}
const marks:Record<string,string>={body:'▰',engine:'⚙',transmission:'⚙',electrical:'ϟ',lighting:'◒',suspension:'◎',brakes:'◍',interior:'▣',cooling:'❄',wheels:'◉',accessories:'◇'};
export function PartsCatalogPicker({categories,selected,onChange,multiple=true,globalSearch=true,localSearch=true,disabled=false}:{categories:string[];selected:CatalogPick[];onChange:(items:CatalogPick[])=>void;multiple?:boolean;globalSearch?:boolean;localSearch?:boolean;disabled?:boolean}){
 const groups=useMemo(()=>buildPartsHierarchy(catalog,categories) as Group[],[categories]);
 const parts=useMemo(()=>groups.flatMap(g=>g.subs.flatMap(s=>s.parts)),[groups]);
 const [manualCategory,setManualCategory]=useState('');const [manualName,setManualName]=useState('');const [panel,setPanel]=useState<Panel|null>(null),[query,setQuery]=useState(''),[custom,setCustom]=useState(''),[draft,setDraft]=useState<CatalogPick[]>([]);
 const labelId=useId(),closeRef=useRef<HTMLButtonElement>(null),trigger=useRef<HTMLElement|null>(null);
 const group=panel&&panel.kind!=='search'?groups.find(g=>g.id===panel.groupId):undefined;
 const sub=panel?.kind==='parts'?group?.subs.find(s=>s.id===panel.subId):undefined;
 const activeSubHasComponents=!!sub&&draft.some(p=>isSubcategoryComponent(sub,p));
 const confirmedDraft=confirmSubcategory(sub,draft) as CatalogPick[];
 const canConfirm=!(sub&&!activeSubHasComponents&&!draft.some(p=>p.id===wholeSubcategoryId(sub))&&draft.length>=8);
 const matches=panel?.kind==='search'?searchCatalogParts(parts,query) as CatalogPart[]:sub?searchCatalogParts(sub.parts,query) as CatalogPart[]:[];
 const open=(next:Panel,q='')=>{if(disabled)return;trigger.current=document.activeElement as HTMLElement;setDraft(selected);setQuery(q);setCustom('');setPanel(next)};
 const close=()=>{setPanel(null);setQuery('');setCustom('');requestAnimationFrame(()=>trigger.current?.focus())};
 const back=()=>{if(panel?.kind==='parts'&&group){setPanel({kind:'group',groupId:group.id});setQuery('');setCustom('')}else close()};
 useEffect(()=>{if(!panel)return;closeRef.current?.focus();const handle=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();back()}};
  window.addEventListener('keydown',handle,true);const handler=(e:Event)=>{e.preventDefault();back()};document.addEventListener('pf-request-back',handler);
  return()=>{window.removeEventListener('keydown',handle,true);document.removeEventListener('pf-request-back',handler)};
 },[panel]);
 function choose(part:CatalogPick){
  if(!multiple){onChange([part]);close();return}
  setDraft(old=>{
   if(old.some(p=>p.id===part.id))return old.filter(p=>p.id!==part.id);
   const partSub=part.subId||groups.flatMap(g=>g.subs).find(s=>s.parts.some(p=>p.id===part.id))?.id;
   const next=partSub?old.filter(p=>p.id!=='whole:'+partSub):old;
   return next.length<8?[...next,{...part,subId:partSub}]:old;
  })
 }
 const changeDraft=(id:string,patch:Partial<CatalogPick>)=>setDraft(old=>old.map(p=>p.id===id?{...p,...patch}:p));
 const customCategory=sub?.category||(panel?.kind==='search'?manualCategory:'');
 function addCustom(){if(!customCategory||!custom.trim()||draft.length>=8)return;const name=custom.trim().slice(0,120);choose({id:'custom:'+customCategory+':'+name.toLocaleLowerCase(),name,category:customCategory,subId:sub?.id});setCustom('')}
 const modal=panel&&createPortal(<div className="pf-catalog-overlay" onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <section className="pf-catalog-modal" role="dialog" aria-modal="true" aria-labelledby={labelId} onKeyDown={e=>{if(e.key!=='Tab')return;const items=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus()}}}>
   <header className="pf-catalog-modal-head"><button type="button" className="pf-catalog-icon" aria-label="უკან" onClick={back}><ArrowLeft size={20}/></button><div><h3 id={labelId}>{panel.kind==='search'?'ნაწილის ძიება':sub?.title||group?.title}</h3><small>{panel.kind==='group'?'აირჩიე ქვეკატეგორია':multiple?'მონიშნე საჭირო ნაწილები (არასავალდებულო)':'აირჩიე ნაწილი'}</small></div><button type="button" ref={closeRef} className="pf-catalog-icon" aria-label="დახურვა" onClick={close}><X size={20}/></button></header>
   <div className="pf-catalog-modal-body">
    {sub&&multiple&&<p className="pf-catalog-whole-hint">თუ კონკრეტულ ნაწილს არ მონიშნავ, დადასტურებით მთლიან ქვეკატეგორიას დაამატებ ({sub.parts.length} კომპონენტი).</p>}
    {panel.kind==='group'&&group?.subs.map(s=><button type="button" className="pf-catalog-row" key={s.id} onClick={()=>{setQuery('');setPanel({kind:'parts',groupId:group.id,subId:s.id})}}><span>{s.title}<small>{s.parts.length} ნაწილი</small></span><ChevronRight size={18}/></button>)}
    {panel.kind!=='group'&&<>{(panel.kind==='search'||localSearch)&&<label className="pf-catalog-search"><Search size={18}/><input type="search" aria-label="ნაწილის ძიება" placeholder="დასახელება ან სასაუბრო სახელი" value={query} onChange={e=>setQuery(e.target.value)}/></label>}
     {matches.map(p=>{const checked=draft.some(x=>x.id===p.id);const pick=draft.find(x=>x.id===p.id);return <div key={p.id}><button type="button" disabled={!checked&&multiple&&draft.length>=8&&!(sub&&draft.some(x=>x.id===wholeSubcategoryId(sub)))} aria-pressed={checked} className={'pf-catalog-row pf-catalog-result'+(checked?' selected':'')} onClick={()=>choose({id:p.id,name:p.name.ka,category:p.category,subId:sub?.id})}><span>{p.name.ka}<small>{p.name.en}{panel.kind==='search'?' · '+p.category:''}</small></span><span className="pf-catalog-check">{checked?<Check size={16}/>:multiple?<Plus size={16}/>:<ChevronRight size={16}/>}</span></button>{pick&&multiple&&<div className="pf-catalog-detail">{positions(p.name.en).length>0&&<label>მდებარეობა (არასავალდებულო)<select value={pick.position||''} onChange={e=>changeDraft(p.id,{position:e.target.value})}><option value="">არ მივუთითებ</option>{positions(p.name.en).map(x=><option key={x}>{x}</option>)}</select></label>}<label>დამატებითი დეტალი (არასავალდებულო)<input maxLength={500} value={pick.details||''} placeholder="ფერი, კოდი, მდგომარეობა..." onChange={e=>changeDraft(p.id,{details:e.target.value})}/></label></div>}</div>})}
     {!matches.length&&<p className="pf-catalog-empty">ნაწილი ვერ მოიძებნა.</p>}
     {panel.kind==='search'&&!matches.length&&<label className="pf-catalog-custom-category">კატეგორია<select value={manualCategory} onChange={e=>{setManualCategory(e.target.value);setCustom(query)}}><option value="">აირჩიე კატეგორია</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}{customCategory&&<div className="pf-catalog-custom"><input aria-label="სხვა ნაწილის დასახელება" placeholder="სხვა ნაწილის დასახელება" maxLength={120} value={custom} onChange={e=>setCustom(e.target.value)}/><button type="button" disabled={!custom.trim()||draft.length>=8} onClick={addCustom}>დამატება</button></div>}
    </>}
   </div>
   {multiple&&<footer className="pf-catalog-modal-footer"><span>{canConfirm?confirmedDraft.length+" / 8 არჩეული ნაწილი":"მაქსიმუმ 8 მოთხოვნა"}</span><button type="button" className="pf-catalog-primary" disabled={!canConfirm} onClick={()=>{onChange(confirmedDraft);close()}}>დადასტურება</button></footer>}
  </section></div>,document.body);
 return <div className="pf-catalog-picker">
  {globalSearch&&<button type="button" className="pf-catalog-search pf-catalog-search-trigger" disabled={disabled} onClick={()=>open({kind:'search'})}><Search size={18}/><span>მოძებნე ნაწილი...</span></button>}
  <div className="pf-catalog-grid">{groups.map(g=><button type="button" className="pf-catalog-tile" disabled={disabled} key={g.id} onClick={()=>open({kind:'group',groupId:g.id})}><span className="pf-catalog-symbol">{marks[g.id]||'◇'}</span><span><strong>{g.title}</strong><small>{g.subs.length} ქვეკატეგორია</small></span><ChevronRight size={17}/></button>)}</div>
  {selected.length>0&&<div className="pf-catalog-selected"><strong>არჩეული ნაწილები ({selected.length})</strong>{selected.map(p=><div key={p.id}><span>{p.name}<small>{[p.category,p.position,p.wholeCount?'სრული კომპლექტი · '+p.wholeCount+' კომპონენტი':p.details].filter(Boolean).join(' · ')}</small></span><button type="button" aria-label={p.name+' — წაშლა'} disabled={disabled} onClick={()=>onChange(selected.filter(x=>x.id!==p.id))}><X size={17}/></button></div>)}</div>}
  <details className="pf-catalog-manual"><summary>სხვა ნაწილის დამატება</summary><label>კატეგორია<select value={manualCategory} onChange={e=>setManualCategory(e.target.value)}><option value="">აირჩიე კატეგორია</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>ნაწილის დასახელება<input maxLength={120} value={manualName} onChange={e=>setManualName(e.target.value)} placeholder="ჩაწერე დასახელება"/></label><button type="button" className="pf-catalog-primary" disabled={!manualName.trim()||!manualCategory||selected.length>=8||disabled} onClick={()=>{const name=manualName.trim(),id='custom:'+manualCategory+':'+name.toLocaleLowerCase();if(!selected.some(p=>p.id===id))onChange([...selected,{id,name,category:manualCategory}]);setManualName('')}}>დამატება</button></details>
  {modal}
 </div>
}
