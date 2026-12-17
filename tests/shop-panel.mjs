import assert from 'node:assert/strict';
import {CATEGORIES,VEHICLES,validateRules,matches,shopPanelRequests} from '../src/core.mjs';
const shop={status:'approved',rules:[{brand:'Toyota',model:'Prius',category:'engine'}]};
const request={brand:'Toyota',model:'Prius',category:'engine',status:'open'};
const rows=[{...request,id:'own',ownerId:'shop'},{...request,id:'customer',ownerId:'buyer'},{...request,id:'closed',status:'closed'},{...request,id:'hidden',status:'hidden'},{...request,id:'unmatched',brand:'BMW'}];
assert.deepEqual(shopPanelRequests(rows,shop).map(r=>r.id),['own','customer','closed']);
assert.deepEqual(shopPanelRequests(rows,{...shop,status:'pending'}),[]);
assert.deepEqual(shopPanelRequests(rows,{...shop,status:'suspended'}),[]);
assert.deepEqual(shopPanelRequests(rows,null),[]);
console.log('PASS: shop shows own and customer matching requests, preserves approval and hidden/specialty restrictions.');

import {buildSpecialtyRules,selectionFromRules,groupShopRuleQueries} from '../src/shop-specialties.mjs';
const selections={Toyota:['Prius','Camry'],BMW:['*']};
const selectedCategories=['განათება','ძარის ნაწილები'];
const combined=buildSpecialtyRules(selections,selectedCategories);
assert.equal(combined.length,6);
assert.deepEqual(selectionFromRules(combined),{vehicles:selections,categories:selectedCategories});
assert.deepEqual(buildSpecialtyRules({'*':['*']},['*']),[{brand:'*',model:'*',category:'*'}]);
assert.deepEqual(buildSpecialtyRules({Toyota:[],BMW:['*']},selectedCategories),[]);
const many=buildSpecialtyRules({Toyota:VEHICLES.Toyota.slice(0,5)},CATEGORIES.slice(0,8));
assert.equal(validateRules(many).length,40);
for(const rules of [combined,many,buildSpecialtyRules({'*':['*']},selectedCategories),buildSpecialtyRules(selections,['*'])]){
 const groups=groupShopRuleQueries(rules);
 assert.ok(groups.length<=rules.length);
 for(const g of groups)assert.ok(g.brand.length*g.model.length*g.category.length<=15);
 for(const [brand,models] of Object.entries(VEHICLES))for(const model of models)for(const category of CATEGORIES){
  const r={brand,model,category};
  assert.equal(groups.some(g=>['brand','model','category'].every(k=>g[k].includes('*')||g[k].includes(r[k]))),matches(r,rules));
 }
}
console.log('PASS: independent brand/model choices, global categories, one multi-specialty rule set and equivalent bounded Firestore queries.');
