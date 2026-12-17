import {isWheelRequest} from './wheel-requests.mjs';
import {useState} from 'react';
import {CarFront,Truck,Bike} from 'lucide-react';
import {vehicleCatalogFor} from './core.mjs';
import {TRANSPORT_TYPES,typeOfLabel,displayLabel,categoriesFor} from './transport-catalog.mjs';
const icons={car:CarFront,special:Truck,moto:Bike};
export function RequestTransportFields({categories,vehicle,mobile=false}:{categories:string[],vehicle?:any,mobile?:boolean}){
 const [type,setType]=useState(typeOfLabel(vehicle?.brand||'')),[brand,setBrand]=useState<string>(vehicle?.brand||''),[model,setModel]=useState<string>(vehicle?.model||''),[category,setCategory]=useState('');
 const [wheelKind,setWheelKind]=useState('საბურავი');
 const [brandSearch,setBrandSearch]=useState(''),[modelSearch,setModelSearch]=useState('');
 const catalog=vehicleCatalogFor(type) as Record<string,string[]>;
 const models=catalog[brand]||[],cats=categoriesFor(type,categories);
 function selectType(next:string){if(next===type)return;setType(next);setBrand('');setModel('');setCategory('');setBrandSearch('');setModelSearch('')}
 return <div className={'request-transport-fields'+(mobile?' mc-transport-fields':' full')}>
  <div className="request-type-label">ტრანსპორტის ტიპი</div>
  <div className="request-type-options" role="group" aria-label="ტრანსპორტის ტიპი">
   {TRANSPORT_TYPES.map(t=>{const Icon=icons[t.id as keyof typeof icons];return <button key={t.id} type="button" aria-pressed={type===t.id} className={'request-type-option'+(type===t.id?' selected':'')} onClick={()=>selectType(t.id)}><Icon size={20}/><span>{t.label}</span></button>})}
  </div>
  <div className={mobile?'mc-fields':'request-make-grid'}>
   <label className={mobile?'':'field'}>მარკა *<input type="search" aria-label="მარკის ძებნა" placeholder="მარკის ძებნა" value={brandSearch} onChange={e=>setBrandSearch(e.target.value)}/><select name="brand" required value={brand} onChange={e=>{setBrand(e.target.value);setModel('');setModelSearch('')}}><option value="">აირჩიე მარკა</option>{Object.keys(catalog).filter(b=>b===brand||displayLabel(b).toLowerCase().includes(brandSearch.toLowerCase())).map(b=><option key={b} value={b}>{displayLabel(b)}</option>)}</select></label>
   <label className={mobile?'':'field'}>მოდელი *<input type="search" aria-label="მოდელის ძებნა" placeholder="მოდელის ძებნა" value={modelSearch} disabled={!brand} onChange={e=>setModelSearch(e.target.value)}/><select name="model" required value={model} disabled={!brand} onChange={e=>setModel(e.target.value)}><option value="">აირჩიე მოდელი</option>{models.filter(m=>m===model||m.toLowerCase().includes(modelSearch.toLowerCase())).map(m=><option key={m}>{m}</option>)}</select></label>
  </div>
  <label className={mobile?'':'field'}>ნაწილის კატეგორია *<select name="category" required value={category} onChange={e=>setCategory(e.target.value)}><option value="">აირჩიე კატეგორია</option>{cats.map(c=><option key={c} value={c}>{displayLabel(c)}</option>)}</select></label>
 {isWheelRequest({category})&&<div className="wheel-request-fields">
    <label>რას ეძებ?<select name="wheelKind" value={wheelKind} onChange={e=>setWheelKind(e.target.value)}>{['საბურავი','დისკი','საბურავი და დისკი'].map(v=><option key={v}>{v}</option>)}</select></label>
    <label>ზომა *<input name="wheelSize" required maxLength={45} placeholder={wheelKind==='დისკი'?'მაგ. R18 / 5×114.3 / ET45':'მაგ. 225/45 R18'}/></label>
    <label>რაოდენობა *<input name="wheelQuantity" type="number" min="1" max="100" defaultValue="4" required/></label>
    {wheelKind!=='დისკი'&&<label>სეზონი<select name="wheelSeason">{['ნებისმიერი სეზონი','ზაფხულის','ზამთრის','ყველა სეზონის'].map(v=><option key={v}>{v}</option>)}</select></label>}
   </div>}
 </div>
}
