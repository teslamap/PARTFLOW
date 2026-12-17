import {SHOP_CONDITIONS,shopConditions} from './part-conditions.mjs';
import {useState} from 'react';
import {CarFront,Truck,Bike} from 'lucide-react';
import {CATEGORIES,CITIES,vehicleCatalogFor} from './core.mjs';
import {TRANSPORT_TYPES,transport,typeOfLabel,displayLabel,categoriesFor} from './transport-catalog.mjs';
import {buildSpecialtyRules,selectionFromRules} from './shop-specialties.mjs';
export type Rule={brand:string,model:string,category:string};
export type ShopDraft={name:string,city:string,phone:string,partConditions?:string[],rules:Rule[]};
const icons={car:CarFront,special:Truck,moto:Bike};
function TypeSpecialties({type,rules,setRules,categories}:{type:string,rules:Rule[],setRules:(rules:Rule[])=>void,categories:string[]}){
 const catalog=vehicleCatalogFor(type),brands=Object.keys(catalog);
 const [brandSearch,setBrandSearch]=useState(''),[modelSearch,setModelSearch]=useState('');
 const [selection,setSelection]=useState(()=>selectionFromRules(rules.map(r=>({...r,brand:r.brand===transport(type).wildcard?'*':r.brand}))));
 const [expanded,setExpanded]=useState<string|null>(null);
 const vehicles=selection.vehicles as Record<string,string[]>,chosen=selection.categories as string[];
 const allBrands=Object.hasOwn(vehicles,'*');
 function change(nextVehicles:Record<string,string[]>,nextCategories:string[]){
  setSelection({vehicles:nextVehicles,categories:nextCategories});setRules(buildSpecialtyRules(nextVehicles,nextCategories).map(r=>({...r,brand:r.brand==='*'?transport(type).wildcard:r.brand})));
 }
 function toggleBrand(brand:string,checked:boolean){
  if(brand==='*'){change(checked?{'*':['*']}:{},chosen);setExpanded(null);return}
  const next={...vehicles};delete next['*'];
  if(checked){next[brand]=[];setExpanded(brand);setModelSearch('')}else{delete next[brand];if(expanded===brand)setExpanded(null)}
  change(next,chosen);
 }
 function toggleModel(brand:string,model:string,checked:boolean){
  const old=vehicles[brand]||[];
  const next=model==='*'?(checked?['*']:[]):checked?[...old.filter(m=>m!=='*'),model]:old.filter(m=>m!==model);
  change({...vehicles,[brand]:next},chosen);
 }
 function toggleCategory(category:string,checked:boolean){
  change(vehicles,category==='*'?(checked?['*']:[]):checked?[...chosen.filter(c=>c!=='*'),category]:chosen.filter(c=>c!==category));
 }
 return <div className="shop-type-specialties" role="group" aria-label={transport(type).label}>
   <h2 className="shop-type-title">{transport(type).label}</h2>
   <section className="shop-choice-group" aria-label={type==='car'?'ავტომობილის მარკები':transport(type).label+' — მარკები'}>
    <h3>მარკები და მოდელები</h3>
    {!allBrands&&<input type="search" aria-label={transport(type).label+' მარკის ძებნა'} value={brandSearch} onChange={e=>setBrandSearch(e.target.value)} placeholder="მარკის ძებნა"/>}
    <div className="shop-choice-list">
     <label className="shop-choice-row shop-choice-all"><input type="checkbox" checked={allBrands} onChange={e=>toggleBrand('*',e.target.checked)}/><span>ყველა მარკა</span></label>
     {!allBrands&&brands.filter(brand=>displayLabel(brand).toLowerCase().includes(brandSearch.toLowerCase())||Object.hasOwn(vehicles,brand)).map(brand=>{
      const selected=Object.hasOwn(vehicles,brand),models=vehicles[brand]||[],open=selected&&expanded===brand;
      return <div className={'shop-choice-brand'+(open?' is-open':'')} key={brand}>
       <div className="shop-choice-brand-row">
        <label className="shop-choice-row"><input type="checkbox" checked={selected} onChange={e=>toggleBrand(brand,e.target.checked)}/><span>{displayLabel(brand)}</span></label>
        {selected&&<button type="button" className="shop-choice-edit" aria-expanded={open} aria-label={displayLabel(brand)+' მოდელების შეცვლა'} onClick={()=>{setExpanded(open?null:brand);setModelSearch('')}}><span>{models.includes('*')?'ყველა მოდელი':models.length?models.length+' მოდელი':'აირჩიე მოდელები'}</span><span aria-hidden="true">{open?'⌃':'⌄'}</span></button>}
       </div>
       {open&&<div className="shop-model-panel" role="group" aria-label={displayLabel(brand)+' მოდელები'}>
        <div className="shop-model-title">{displayLabel(brand)} — მოდელები</div>
        {!models.includes('*')&&<input type="search" aria-label="მოდელის ძებნა" value={modelSearch} onChange={e=>setModelSearch(e.target.value)} placeholder="მოდელის ძებნა"/>}
        <div className="shop-model-list">
         <label className="shop-choice-row shop-choice-all"><input type="checkbox" checked={models.includes('*')} onChange={e=>toggleModel(brand,'*',e.target.checked)}/><span>ყველა მოდელი</span></label>
         {!models.includes('*')&&((catalog as Record<string,string[]>)[brand]||[]).filter(model=>model.toLowerCase().includes(modelSearch.toLowerCase())||models.includes(model)).map(model=><label key={model} className="shop-choice-row"><input type="checkbox" checked={models.includes(model)} onChange={e=>toggleModel(brand,model,e.target.checked)}/><span>{model}</span></label>)}
        </div>
        <button type="button" className="primary shop-choice-done" disabled={!models.length} onClick={()=>setExpanded(null)}>დასრულება</button>
       </div>}
      </div>
     })}
    </div>
   </section>
   <section className="shop-choice-group" aria-label={type==='car'?'ნაწილების კატეგორიები':transport(type).label+' — ნაწილების კატეგორიები'}>
    <h3>ნაწილების კატეგორიები</h3>
    <div className="shop-choice-list shop-category-list">
     <label className="shop-choice-row shop-choice-all"><input type="checkbox" checked={chosen.includes('*')} onChange={e=>toggleCategory('*',e.target.checked)}/><span>ყველა კატეგორია</span></label>
     {!chosen.includes('*')&&categories.map(category=><label key={category} className="shop-choice-row"><input type="checkbox" checked={chosen.includes(category)} onChange={e=>toggleCategory(category,e.target.checked)}/><span>{displayLabel(category)}</span></label>)}
    </div>
   </section>
 </div>
}
export function ShopRegistrationFields({rules,setRules,categories=CATEGORIES,draft}:{rules:Rule[],setRules:(rules:Rule[])=>void,categories?:string[],draft?:ShopDraft|null}){
 const [conditions,setConditions]=useState<string[]>(draft?shopConditions(draft):[]);
 const [byType,setByType]=useState<Record<string,Rule[]>>(()=>Object.fromEntries(TRANSPORT_TYPES.map(t=>[t.id,rules.filter(r=>typeOfLabel(r.brand)===t.id)])));
 const [types,setTypes]=useState<string[]>(()=>TRANSPORT_TYPES.filter(t=>rules.some(r=>typeOfLabel(r.brand)===t.id)).map(t=>t.id));
 function publish(nextTypes:string[],nextMap:Record<string,Rule[]>){
  setTypes(nextTypes);setByType(nextMap);setRules(nextTypes.length&&nextTypes.every(t=>nextMap[t]?.length)?nextTypes.flatMap(t=>nextMap[t]):[]);
 }
 function toggle(type:string,checked:boolean){
  const next=checked?[...types,type]:types.filter(t=>t!==type);
  publish(next,{...byType,[type]:checked?(byType[type]||[]):[]});
 }
 return <fieldset className="shop-registration-fields"><legend>მაღაზიის პარამეტრები *</legend>
  <label>მაღაზიის დასახელება<input name="shopName" defaultValue={draft?.name} required maxLength={100}/></label>
  <label>ქალაქი<select name="shopCity" defaultValue={draft?.city||''} required><option value="" disabled>აირჩიე ქალაქი</option>{CITIES.map((c:string)=><option key={c}>{c}</option>)}</select></label>
  <label>ტელეფონი<input name="shopPhone" type="tel" defaultValue={draft?.phone} required maxLength={30} minLength={9} placeholder="+995 5XX XX XX XX"/></label>

  <div className="shop-specialties"><b>ნაწილების მდგომარეობა *</b><div className="shop-type-options">{SHOP_CONDITIONS.map(c=><label key={c} className="shop-choice-row shop-type-option"><input name="partConditions" type="checkbox" value={c} checked={conditions.includes(c)} required={!conditions.length} onChange={e=>setConditions(prev=>e.target.checked?[...prev,c]:prev.filter(v=>v!==c))}/>{c}</label>)}</div></div>
  <div className="shop-specialties"><b>ტრანსპორტის ტიპი *</b>
   <div className="shop-type-options">
    {TRANSPORT_TYPES.map(t=>{const Icon=icons[t.id as keyof typeof icons];return <label key={t.id} className="shop-choice-row shop-type-option"><input type="checkbox" checked={types.includes(t.id)} onChange={e=>toggle(t.id,e.target.checked)}/><Icon size={20}/><span>{t.label}</span></label>})}
   </div>
   {TRANSPORT_TYPES.filter(t=>types.includes(t.id)).map(t=><TypeSpecialties key={t.id} type={t.id} rules={byType[t.id]||[]} categories={categoriesFor(t.id,categories)} setRules={next=>publish(types,{...byType,[t.id]:next})}/>)}
  </div>
  <small className="muted">კატალოგი: <a href="https://github.com/vehiclesdb/vehiclesdb" target="_blank" rel="noreferrer">VehiclesDB</a> (CC BY 4.0), PARTFLOW-ის დამატებებით.</small>
 </fieldset>
}
