import {useEffect,useRef,useState} from 'react';
import {collection,onSnapshot,orderBy,query} from 'firebase/firestore';
import {ArrowLeft,ArrowRight,Camera,CarFront,Bike,Truck,CircleDot,Check,X,Loader2} from 'lucide-react';
import {db} from './firebase';
import {saveGarageVehicle} from './garage-write.mjs';
import {garageVehicleKey,shouldOfferGarage} from './request-garage-offer.mjs';
import {CITIES,vehicleCatalogFor,validateRequest} from './core.mjs';
import {categoriesFor,displayLabel,typeOfLabel,scopedLabel} from './transport-catalog.mjs';
import {WHEEL_CATEGORY,wheelTitle} from './wheel-requests.mjs';
import {uploadPhoto} from './data';
import {PartsCatalogPicker,type CatalogPick} from './parts-catalog-picker';
import {WheelRequestFields} from './request-transport-fields';
import './request-wizard.css';
const T=[['car','ავტომობილის ნაწილები',CarFront],['moto','მოტოს ნაწილები',Bike],['special','სპეცტექნიკის ნაწილები',Truck],['wheels','საბურავები და დისკები',CircleDot]] as const;
const stages=['კატეგორია','ავტომობილი','ნაწილები','დეტალები'];
type GarageCar={id?:string;brand:string;model:string;year:number|string;engine?:string;vin?:string};
const vehicleState=(v?:GarageCar|null)=>({brand:v?.brand||'',model:v?.model||'',year:String(v?.year||''),engine:v?.engine||'',vin:v?.vin||''});
export function RequestWizard({categories,vehicle,userCity,uid,busy=false,online=true,demo=false,mobile=false,onSubmit,onError}:{categories:string[];vehicle?:GarageCar|null;userCity?:string;uid?:string;busy?:boolean;online?:boolean;demo?:boolean;mobile?:boolean;onSubmit:(data:any)=>unknown;onError?:(error:string)=>void}){
 const [route,setRoute]=useState<string>(vehicle?typeOfLabel(vehicle.brand):''),[wheelType,setWheelType]=useState('car'),[kind,setKind]=useState('საბურავი'),[step,setStep]=useState(0),[car,setCar]=useState(vehicleState(vehicle)),[cars,setCars]=useState<GarageCar[]>([]),[garageOpen,setGarageOpen]=useState(false),[garageUnavailable,setGarageUnavailable]=useState(false),[garageReady,setGarageReady]=useState(false),[garageOffer,setGarageOffer]=useState(false),[garageSaving,setGarageSaving]=useState(false),[garageError,setGarageError]=useState(''),[selected,setSelected]=useState<CatalogPick[]>([]),[manualCategory,setManualCategory]=useState(''),[manualPart,setManualPart]=useState(''),[city,setCity]=useState(CITIES.includes(userCity||'')?userCity!:'თბილისი'),[condition,setCondition]=useState('ნებისმიერი'),[note,setNote]=useState(''),[budget,setBudget]=useState(''),[photos,setPhotos]=useState<string[]>([]),[uploading,setUploading]=useState(false),[error,setError]=useState(''),[sending,setSending]=useState(false);
 const form=useRef<HTMLFormElement>(null),lock=useRef(false),garageLock=useRef(false),garageDecisions=useRef(new Set<string>());
 const wheel=route==='wheels',transport=wheel?wheelType:route||'car',sizeOnly=wheel&&kind==='საბურავი';
 const cats=categoriesFor(transport,categories),catalog=vehicleCatalogFor(transport) as Record<string,string[]>;
 const visibleStages=sizeOnly?[0,2,3]:[0,1,2,3];
 const blocked=busy||sending||uploading||garageSaving;
 useEffect(()=>{setCars([]);setGarageUnavailable(false);setGarageReady(false);garageDecisions.current.clear();if(!uid||demo)return;return onSnapshot(query(collection(db,'pf_garage',uid,'vehicles'),orderBy('createdAt','desc')),{includeMetadataChanges:true},s=>{setCars(s.docs.map(d=>({id:d.id,...d.data()} as GarageCar)));setGarageReady(!s.metadata.fromCache)},()=>{setGarageUnavailable(true);setGarageReady(false)})},[uid,demo]);
 function resetParts(){setSelected([]);setManualCategory('');setManualPart('')}
 function chooseRoute(r:string){if(route===r)return;const nextType=r==='wheels'?wheelType:r;if(typeOfLabel(car.brand)!==nextType)setCar(vehicleState());setRoute(r);resetParts();setGarageOffer(false);setError('')}
 function changeWheelType(t:string){if(t!==wheelType){setWheelType(t);if(typeOfLabel(car.brand)!==t)setCar(vehicleState());}}
 function changeCar(patch:Partial<ReturnType<typeof vehicleState>>){setCar(c=>({...c,...patch}));setGarageOffer(false);setGarageError('')}
 function go(n:number){setError('');setStep(n);setGarageOpen(false);setGarageOffer(false);setGarageError('');requestAnimationFrame(()=>{form.current?.closest('.mc-sheet,.modal')?.scrollTo({top:0})})}
 function back(){if(blocked)return;const i=visibleStages.indexOf(step);if(i>0)go(visibleStages[i-1])}
 useEffect(()=>{const handler=(e:Event)=>{if(document.querySelector('.pf-catalog-overlay'))return;if(garageOffer){e.preventDefault();if(!garageSaving)setGarageOffer(false);return}if(garageOpen){e.preventDefault();setGarageOpen(false);return}if(step>0||blocked){e.preventDefault();back()}};document.addEventListener('pf-request-back',handler);return()=>document.removeEventListener('pf-request-back',handler)},[step,garageOpen,garageOffer,garageSaving,blocked,route,kind]);
 function fail(msg:string){setError(msg);onError?.(msg)}
 function validateStage(){
  const section=form.current?.querySelector('[data-wizard-step="'+step+'"]');
  for(const el of Array.from(section?.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input,select,textarea')||[])){if(!el.disabled&&!el.reportValidity())return false}
  if(step===0&&!route){fail('აირჩიე კატეგორია.');return false}
  if(step===1&&(!catalog[car.brand]?.includes(car.model)||!car.year)){fail('აირჩიე მარკა, მოდელი და წელი.');return false}
  if(step===2&&!wheel&&!selected.length){fail('აირჩიე მინიმუმ ერთი ნაწილი.');return false}
  if(step===2&&wheel){try{wheelTitle({...wheelPayload()})}catch(e:any){fail(e.message);return false}}
  return true;
 }
 function wheelPayload(){const all=Object.fromEntries(new FormData(form.current!));return {...all,category:scopedLabel(transport,WHEEL_CATEGORY),wheelKind:kind,wheelFormat:all.wheelFormat==="other"?"optional-other":"optional-metric"}}
 function addManual(){const name=manualPart.trim();if(!name||!manualCategory||selected.length>=8)return;const id='custom:'+manualCategory+':'+name.toLowerCase();if(!selected.some(p=>p.id===id))setSelected(p=>[...p,{id,name,category:manualCategory}]);setManualPart('')}
 async function finish(){if(lock.current||blocked||!online||!validateStage())return;lock.current=true;setSending(true);setError('');try{
  const common={...(!sizeOnly?car:{brand:'',model:'',year:'',vin:''}),engine:car.engine.trim()||'არ არის მითითებული',city,condition,budget,photos};
  const requests=wheel?[{...wheelPayload(),...common,description:note.trim()}]:selected.map(p=>({...common,category:p.category,part:p.name,description:[p.position,p.details,note.trim()].filter(Boolean).join(' · ')||p.name}));
  for(const r of requests)validateRequest(r,categories);
  const payload=requests.length===1?requests[0]:{requests};
  await onSubmit(payload);
 }catch(e:any){fail(e.message||'მოთხოვნა ვერ გაიგზავნა.')}finally{lock.current=false;setSending(false)}}
 async function resolveGarage(save:boolean){
  if(garageLock.current)return;
  const key=garageVehicleKey(car);
  if(!save){garageDecisions.current.add(key);go(2);return}
  if(!uid||!online||!validateStage())return;
  garageLock.current=true;setGarageSaving(true);setGarageError('');
  try{
   const id=await saveGarageVehicle(db,uid,{...car,engine:car.engine.trim()||'არ არის მითითებული',trim:'',fuel:''});
   setCars(old=>[...old.filter(c=>c.id!==id),{...car,id}]);
   garageDecisions.current.add(key);go(2)
  }catch(e:any){setGarageError(e.message||'გარაჟში დამატება ვერ მოხერხდა. შეგიძლია გამოტოვო.')}
  finally{garageLock.current=false;setGarageSaving(false)}
 }
 async function next(){
  if(blocked||garageOffer||!validateStage())return;
  if(step===1&&shouldOfferGarage({cars,car,ready:garageReady,uid,demo,transport,declined:garageDecisions.current.has(garageVehicleKey(car))})){
   setGarageOffer(true);setGarageOpen(false);requestAnimationFrame(()=>form.current?.querySelector('.pf-wizard-garage-offer')?.scrollIntoView({block:'nearest',behavior:'smooth'}));return
  }
  if(step===3)await finish();else go(visibleStages[visibleStages.indexOf(step)+1])
 }
 const stepLabel=visibleStages.indexOf(step)+1;
 return <form ref={form} className={'pf-request-wizard'+(mobile?' mc-sheet-body':'')} noValidate onSubmit={e=>{e.preventDefault();void next()}}>
  {!mobile&&<h2 id="modal-title" className="pf-wizard-title">ახალი მოთხოვნა</h2>}
  <nav className="pf-wizard-steps" aria-label="მოთხოვნის ნაბიჯები">{visibleStages.map((n,i)=><button type="button" key={n} className={n===step?'active':n<step?'done':''} disabled={n>=step||blocked} onClick={()=>go(n)}><span>{n<step?<Check size={14}/>:i+1}</span><small>{stages[n]}</small></button>)}</nav>
  <fieldset className="pf-wizard-panel" data-wizard-step="0" hidden={step!==0}>
   <h3>რას ეძებ?</h3><p>აირჩიე სასურველი მიმართულება.</p>
   <div className="pf-wizard-category-grid">{T.map(([id,label,Icon])=><button type="button" key={id} aria-pressed={route===id} className={'pf-wizard-category'+(route===id?' selected':'')} onClick={()=>chooseRoute(id)}><Icon size={25}/><b>{label}</b>{route===id&&<Check size={17}/>}</button>)}</div>
   {wheel&&<div className="pf-wizard-fields"><label>ტრანსპორტის ტიპი<select value={wheelType} onChange={e=>changeWheelType(e.target.value)}>{T.filter(x=>x[0]!=='wheels').map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label>რას ეძებ?<select name="wizardWheelKind" value={kind} onChange={e=>setKind(e.target.value)}>{['საბურავი','დისკი','საბურავი და დისკი'].map(k=><option key={k}>{k}</option>)}</select></label></div>}
  </fieldset>
  {!sizeOnly&&<fieldset className="pf-wizard-panel" data-wizard-step="1" hidden={step!==1} disabled={garageSaving}>
   <h3>რომელი ავტომობილისთვის?</h3><p>აირჩიე გარაჟიდან ან შეავსე ხელით.</p>
   <button type="button" className="pf-wizard-garage" onClick={()=>setGarageOpen(v=>!v)}><CarFront size={21}/><span>ჩემი გარაჟიდან არჩევა</span><span>{garageOpen?'−':'+'}</span></button>
   {garageOpen&&<div className="pf-wizard-garage-list">{cars.filter(c=>typeOfLabel(c.brand)===transport).map(c=><button key={c.id} type="button" onClick={()=>{setCar(vehicleState(c));setGarageOffer(false);setGarageOpen(false)}}>{displayLabel(c.brand)} {c.model} · {c.year}</button>)}{!cars.filter(c=>typeOfLabel(c.brand)===transport).length&&<p>{garageUnavailable?'გარაჟი ამჟამად მიუწვდომელია.':'ამ ტიპის ავტომობილი გარაჟში არ არის.'}</p>}</div>}
   <div className="pf-wizard-fields">
    <label>მარკა *<select name="brand" required value={car.brand} onChange={e=>changeCar({brand:e.target.value,model:''})}><option value="">აირჩიე მარკა</option>{Object.keys(catalog).map(b=><option key={b} value={b}>{displayLabel(b)}</option>)}</select></label>
    <label>მოდელი *<select name="model" required disabled={!car.brand} value={car.model} onChange={e=>changeCar({model:e.target.value})}><option value="">აირჩიე მოდელი</option>{(catalog[car.brand]||[]).map(m=><option key={m}>{m}</option>)}</select></label>
    <label>გამოშვების წელი *<input name="year" type="number" min={1950} max={new Date().getFullYear()+1} required value={car.year} onChange={e=>changeCar({year:e.target.value})}/></label>
    {!wheel&&<><label>ძრავა (არასავალდებულო)<input name="engine" maxLength={80} value={car.engine} onChange={e=>changeCar({engine:e.target.value})} placeholder="მაგ. 1.8 ჰიბრიდი"/></label><label className="pf-wizard-full">VIN (არასავალდებულო)<input name="vin" pattern="[A-HJ-NPR-Za-hj-npr-z0-9]{17}" maxLength={17} value={car.vin} onChange={e=>changeCar({vin:e.target.value.toUpperCase()})}/></label></>}
   </div>
   {garageOffer&&<section className="pf-wizard-garage-offer" role="group" aria-label="გარაჟში დამატება"><b>დავამატოთ ეს ავტომობილი შენს გარაჟში?</b><p>{displayLabel(car.brand)} {car.model} · {car.year}</p>{garageError&&<p role="alert" className="pf-wizard-error">{garageError}</p>}<div><button type="button" className="pf-wizard-back" disabled={garageSaving} onClick={()=>void resolveGarage(false)}>გამოტოვება</button><button type="button" className="pf-catalog-primary" disabled={garageSaving||!online} onClick={()=>void resolveGarage(true)}>{garageSaving?'ინახება...':'დამატება და გაგრძელება'}</button></div></section>}
  </fieldset>}
  <fieldset className="pf-wizard-panel" data-wizard-step="2" hidden={step!==2}>
   <h3>{wheel?'საბურავებისა და დისკების ზომები':'რომელი ნაწილები გჭირდება?'}</h3><p>{wheel?'ზომები არასავალდებულოა. მიუთითე რაც იცი.':'აირჩიე რამდენიმე ნაწილი ან მოძებნე დასახელებით.'}</p>
   {wheel?<WheelRequestFields key={wheelType+kind} kind={kind} setKind={setKind} hideKind optionalSizes/>:transport==='car'?<PartsCatalogPicker categories={cats} selected={selected} onChange={setSelected} disabled={blocked}/>:<div className="pf-wizard-fields"><label>კატეგორია<select value={manualCategory} onChange={e=>setManualCategory(e.target.value)}><option value="">აირჩიე კატეგორია</option>{cats.map(c=><option value={c} key={c}>{displayLabel(c)}</option>)}</select></label><label>ნაწილის დასახელება<input value={manualPart} maxLength={120} onChange={e=>setManualPart(e.target.value)}/></label><button type="button" className="pf-catalog-primary" disabled={!manualCategory||!manualPart.trim()||selected.length>=8} onClick={addManual}>ნაწილის დამატება</button>{selected.map(p=><div key={p.id} className="pf-wizard-manual-item">{p.name}<button type="button" onClick={()=>setSelected(old=>old.filter(x=>x.id!==p.id))}>წაშლა</button></div>)}</div>}
  </fieldset>
  <fieldset className="pf-wizard-panel" data-wizard-step="3" hidden={step!==3}>
   <h3>დამატებითი დეტალები</h3><p>დაასრულე მოთხოვნის განთავსება.</p>
   <div className="pf-wizard-review"><b>{wheel?kind:selected.length+' დამოუკიდებელი მოთხოვნა გამოქვეყნდება'}</b>{!wheel&&selected.map(p=><div key={p.id}>{p.name}{p.position?' · '+p.position:''}</div>)}</div>
   <div className="pf-wizard-fields"><label>ქალაქი *<select value={city} onChange={e=>setCity(e.target.value)}>{CITIES.map(c=><option key={c}>{c}</option>)}</select></label><label>მდგომარეობა<select value={condition} onChange={e=>setCondition(e.target.value)}>{['ნებისმიერი','ახალი','მეორადი'].map(x=><option key={x}>{x}</option>)}</select></label><label className="pf-wizard-full">ბიუჯეტი თითო ნაწილზე (₾, არასავალდებულო)<input type="number" min="0.01" max="1000000" step="0.01" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label className="pf-wizard-full">საერთო აღწერა (არასავალდებულო)<textarea rows={3} maxLength={1200} value={note} onChange={e=>setNote(e.target.value)} placeholder="მნიშვნელოვანი დამატებითი დეტალები"/></label></div>
   <label className="pf-wizard-upload"><Camera size={22}/><span>{uploading?'ფოტოები მზადდება...':'ფოტოების დამატება (არასავალდებულო)'}<small>მაქს. 4 ფოტო, თითო 4 MB · ყველა არჩეულ მოთხოვნაზე</small></span><input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={blocked||demo||photos.length>=4} onChange={async e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length+photos.length>4){fail('მაქსიმუმ 4 ფოტო.');return}setUploading(true);try{const result=await Promise.all(files.map(uploadPhoto));setPhotos(v=>[...v,...result])}catch(e:any){fail(e.message)}finally{setUploading(false)}}}/></label>
   <div className="pf-wizard-photos">{photos.map((p,i)=><div key={i}><img src={p} alt={'ფოტო '+(i+1)}/><button type="button" aria-label="ფოტოს წაშლა" onClick={()=>setPhotos(v=>v.filter((_,j)=>i!==j))}><X size={16}/></button></div>)}</div>
  </fieldset>
  {error&&<p role="alert" className="pf-wizard-error">{error}</p>}
  <footer className="pf-wizard-footer"><button type="button" className="pf-wizard-back" disabled={stepLabel===1||blocked} onClick={back}><ArrowLeft size={18}/> უკან</button><button type="submit" className="pf-catalog-primary" disabled={blocked||garageOffer||!online||(step===0&&!route)||(step===2&&!wheel&&!selected.length)}>{blocked?<Loader2 size={17}/>:null}{step===3?(sending?'იგზავნება...':'მოთხოვნის გამოქვეყნება'):'გაგრძელება'}{!blocked&&<ArrowRight size={18}/>}</button></footer>
 </form>
}
