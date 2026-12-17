// One application, with independent vehicle and part-category selections.
// Keep legacy rulesMap keys compatible with existing matching and approvals.
export function selectionFromRules(rules=[]){
 const vehicles={},categories=new Set();
 for(const r of rules){
  const models=vehicles[r.brand]||[];
  vehicles[r.brand]=models.includes('*')||r.model==='*'?['*']:[...new Set([...models,r.model])];
  categories.add(r.category);
 }
 return {vehicles:vehicles['*']?{'*':['*']}:vehicles,categories:categories.has('*')?['*']:[...categories]};
}
export function buildSpecialtyRules(vehicles,categories){
 const entries=Object.entries(vehicles);
 if(!entries.length||!categories.length||entries.some(([,models])=>!models.length))return [];
 const cats=categories.includes('*')?['*']:[...new Set(categories)];
 const brands=vehicles['*']?[['*',['*']]]:entries;
 return brands.flatMap(([brand,models])=>(models.includes('*')?['*']:[...new Set(models)]).flatMap(model=>cats.map(category=>({brand,model,category}))));
}
// Collapse equivalent category/model combinations for Firestore's 30-way
// disjunction ceiling (2 status values * up to 15 vehicle/category pairs).
export function groupShopRuleQueries(rules){
 const keyOf=({brand,model,category})=>JSON.stringify([brand,model,category]);
 const unique=[...new Map(rules.map(rule=>[keyOf(rule),rule])).values()];
 const keys=new Set(unique.map(keyOf));
 const minimal=unique.filter(rule=>{
  const {brand,model,category}=rule;
  for(const b of new Set([brand,'*']))for(const m of new Set([model,'*']))for(const c of new Set([category,'*'])){
   if((b!==brand||m!==model||c!==category)&&keys.has(keyOf({brand:b,model:m,category:c})))return false;
  }
  return true;
 });
 const byBrand=new Map();
 for(const {brand,model,category} of minimal){
  if(!byBrand.has(brand))byBrand.set(brand,new Map());
  const models=byBrand.get(brand);
  if(!models.has(model))models.set(model,new Set());
  models.get(model).add(category);
 }
 const chunks=(list,n)=>Array.from({length:Math.ceil(list.length/n)},(_,i)=>list.slice(i*n,(i+1)*n));
 const result=[];
 for(const [brand,models] of byBrand){
  const groups=new Map();
  for(const [model,cats] of models){
   const categories=[...cats].sort(),key=JSON.stringify(categories);
   if(!groups.has(key))groups.set(key,{models:[],categories});
   groups.get(key).models.push(model);
  }
  for(const group of groups.values()){
   // A wildcard must never share an IN filter with concrete values.
   const modelSets=group.models.includes('*')?[['*']]:[group.models];
   for(const modelSet of modelSets){
    const cats=group.categories.includes('*')?['*']:group.categories;
    let best=1,cost=Infinity;
    for(let n=1;n<=Math.min(15,modelSet.length);n++){
     const c=Math.ceil(modelSet.length/n)*Math.ceil(cats.length/Math.floor(15/n));
     if(c<cost){best=n;cost=c}
    }
    for(const model of chunks(modelSet,best))for(const category of chunks(cats,Math.floor(15/best)))result.push({brand:[brand],model,category});
   }
  }
 }
 return result;
}

// A global make selection applies to just one transport kind. Query by that
// kind's category identifiers so the Firestore query also proves the boundary.
import {categoriesFor,isWildcardBrand,typeOfLabel,scopedLabel} from './transport-catalog.mjs';
import {tireSizeBrand,WHEEL_CATEGORY} from './wheel-requests.mjs';
export function scopeShopRules(rules,carCategories,tireScopes={}){
 const scoped=rules.flatMap(rule=>{
  if(!isWildcardBrand(rule.brand))return [rule];
  const type=typeOfLabel(rule.brand);
  const categories=rule.category==='*'?categoriesFor(type,carCategories):[rule.category];
  return categories.map(category=>({...rule,brand:'*',category}));
 });
 return [...scoped,...Object.keys(tireScopes).filter(type=>['car','moto','special'].includes(type)).map(type=>({brand:tireSizeBrand(type),model:'საბურავი',category:scopedLabel(type,WHEEL_CATEGORY)}))];
}
