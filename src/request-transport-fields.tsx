import {isWheelRequest} from './wheel-requests.mjs';
import {useState} from 'react';
import {CarFront,Truck,Bike,CircleDot} from 'lucide-react';
import {vehicleCatalogFor} from './core.mjs';
import {TRANSPORT_TYPES,typeOfLabel,displayLabel,categoriesFor} from './transport-catalog.mjs';
const icons={car:CarFront,special:Truck,moto:Bike};
export function RequestTransportFields({categories,vehicle,mobile=false,onCategoryChange,onTireOnlyChange}:{categories:string[],vehicle?:any,mobile?:boolean,onCategoryChange?:(category:string)=>void,onTireOnlyChange?:(value:boolean)=>void}){
 const [type,setType]=useState(typeOfLabel(vehicle?.brand||'')),[brand,setBrand]=useState<string>(vehicle?.brand||''),[model,setModel]=useState<string>(vehicle?.model||''),[category,setCategory]=useState('');
 const [kind,setKind]=useState('საბურავი');
 const tireOnly=isWheelRequest({category})&&kind==='საბურავი';
 const [brandSearch,setBrandSearch]=useState(''),[modelSearch,setModelSearch]=useState('');
 const catalog=vehicleCatalogFor(type) as Record<string,string[]>;
 const models=catalog[brand]||[],cats=categoriesFor(type,categories);
 function selectType(next:string){if(next===type)return;setType(next);setBrand('');setModel('');setCategory('');onCategoryChange?.('');onTireOnlyChange?.(false);setBrandSearch('');setModelSearch('')}
 return <div className={'request-transport-fields'+(mobile?' mc-transport-fields':' full')}>
  <div className="request-type-label">ტრანსპორტის ტიპი</div>
  <div className="request-type-options" role="group" aria-label="ტრანსპორტის ტიპი">
   {TRANSPORT_TYPES.map(t=>{const Icon=icons[t.id as keyof typeof icons];return <button key={t.id} type="button" aria-pressed={type===t.id} className={'request-type-option'+(type===t.id?' selected':'')} onClick={()=>selectType(t.id)}><Icon size={20}/><span>{t.label}</span></button>})}
  </div>
  <label className={mobile?'':'field'}>ნაწილის კატეგორია *<select name="category" required value={category} onChange={e=>{setCategory(e.target.value);onCategoryChange?.(e.target.value);onTireOnlyChange?.(isWheelRequest({category:e.target.value})&&kind==='საბურავი')}}><option value="">აირჩიე კატეგორია</option>{cats.map(c=><option key={c} value={c}>{displayLabel(c)}</option>)}</select></label>
  {!tireOnly&&<div className={mobile?'mc-fields':'request-make-grid'}>
<label className={mobile?'':'field'}>მარკა *<input type="search" aria-label="მარკის ძებნა" placeholder="მარკის ძებნა" value={brandSearch} onChange={e=>setBrandSearch(e.target.value)}/><select name="brand" required value={brand} onChange={e=>{setBrand(e.target.value);setModel('');setModelSearch('')}}><option value="">აირჩიე მარკა</option>{Object.keys(catalog).filter(b=>b===brand||displayLabel(b).toLowerCase().includes(brandSearch.toLowerCase())).map(b=><option key={b} value={b}>{displayLabel(b)}</option>)}</select></label>
   <label className={mobile?'':'field'}>მოდელი *<input type="search" aria-label="მოდელის ძებნა" placeholder="მოდელის ძებნა" value={modelSearch} disabled={!brand} onChange={e=>setModelSearch(e.target.value)}/><select name="model" required value={model} disabled={!brand} onChange={e=>setModel(e.target.value)}><option value="">აირჩიე მოდელი</option>{models.filter(m=>m===model||m.toLowerCase().includes(modelSearch.toLowerCase())).map(m=><option key={m}>{m}</option>)}</select></label>
  </div>}
  {isWheelRequest({category})&&<WheelRequestFields kind={kind} setKind={next=>{setKind(next);onTireOnlyChange?.(next==='საბურავი')}}/>}
 </div>
}
export function WheelRequestFields({kind,setKind,hideKind=false,optionalSizes=false}:{kind:string,setKind:(v:string)=>void,hideKind?:boolean,optionalSizes?:boolean}){
 const [format,setFormat]=useState('metric');
 const [holes,setHoles]=useState(''),[pcd,setPcd]=useState('');
 const tires=kind!=='დისკი',rims=kind!=='საბურავი';
 return <fieldset className="wheel-request-fields">
  <legend><CircleDot size={17}/> საბურავებისა და დისკების დეტალები</legend>
  {hideKind?<input type="hidden" name="wheelKind" value={kind}/>:<label className="wheel-full">რას ეძებ? *<select name="wheelKind" value={kind} onChange={e=>{setKind(e.target.value);setHoles('');setPcd('')}}>{['საბურავი','დისკი','საბურავი და დისკი'].map(v=><option key={v}>{v}</option>)}</select></label>}
  {tires&&<><h3 className="wheel-full">საბურავის ზომა</h3>
   <label className="wheel-full">ზომის ფორმატი<select name="wheelFormat" value={format} onChange={e=>setFormat(e.target.value)}><option value="metric">სიგანე / პროფილი / R</option><option value="other">სხვა ზომა</option></select></label>
   {format==='metric'?<div className="wheel-size-grid wheel-full">
    <label>სიგანე (მმ){!optionalSizes&&" *"}<input name="tireWidth" type="number" inputMode="numeric" min="50" max="1000" step="1" placeholder="225" required={!optionalSizes}/></label>
    <label>პროფილი (%){!optionalSizes&&" *"}<input name="tireProfile" type="number" inputMode="numeric" min="10" max="100" step="1" placeholder="45" required={!optionalSizes}/></label>
    <label>დიამეტრი (R){!optionalSizes&&" *"}<input name="tireDiameter" type="number" inputMode="decimal" min="4" max="65" step="0.1" placeholder="18" required={!optionalSizes}/></label>
   </div>:<label className="wheel-full">ზომა{!optionalSizes&&" *"}<input name="wheelOtherSize" maxLength={35} placeholder="მაგ. 31×10.5 R15" required={!optionalSizes}/></label>}
   <label className="wheel-full">სეზონი<select name="wheelSeason">{['ნებისმიერი სეზონი','ზაფხულის','ზამთრის','ყველა სეზონის'].map(v=><option key={v}>{v}</option>)}</select></label>
  </>}
  {!tires&&<input type="hidden" name="wheelFormat" value="metric"/>}
  {rims&&<><h3 className="wheel-full">დისკის ზომა</h3>
   <label>დიამეტრი (დუიმი){!optionalSizes&&" *"}<input name="rimDiameter" type="number" inputMode="decimal" min="4" max="65" step="0.1" placeholder="18" required={!optionalSizes}/></label>
   <label>სიგანე (J)<input name="rimWidth" type="number" inputMode="decimal" min="2" max="40" step="0.1" placeholder="8"/></label>
   <label>ჭანჭიკების რაოდენობა<select name="rimHoles" value={holes} required={pcd!==''} onChange={e=>setHoles(e.target.value)}><option value="">არ ვიცი</option>{Array.from({length:10},(_,i)=>i+3).map(n=><option key={n}>{n}</option>)}</select></label>
   <label>გადახვრეტა (PCD, მმ)<input name="rimPcd" type="number" inputMode="decimal" min="50" max="450" step="0.1" placeholder="114.3" required={holes!==''} value={pcd} onChange={e=>setPcd(e.target.value)}/></label>
   <label>ET (მმ)<input name="rimOffset" type="number" inputMode="numeric" min="-150" max="150" step="1" placeholder="45"/></label>
   <label>ცენტრალური ხვრელი (მმ)<input name="rimBore" type="number" inputMode="decimal" min="30" max="350" step="0.1" placeholder="67.1"/></label>
  </>}
  <label className="wheel-full">რაოდენობა (ცალი) *<input name="wheelQuantity" type="number" inputMode="numeric" min="1" max="100" defaultValue="4" required/></label>
 </fieldset>
}
