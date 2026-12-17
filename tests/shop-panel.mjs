import assert from 'node:assert/strict';
import {CATEGORIES,VEHICLES,TRANSPORT_CATALOG,validateRules,validateRequest,matches,shopPanelRequests} from '../src/core.mjs';
const shop={status:'approved',rules:[{brand:'Toyota',model:'Prius',category:'engine'}]};
const request={brand:'Toyota',model:'Prius',category:'engine',status:'open'};
const rows=[{...request,id:'own',ownerId:'shop'},{...request,id:'customer',ownerId:'buyer'},{...request,id:'closed',status:'closed'},{...request,id:'hidden',status:'hidden'},{...request,id:'unmatched',brand:'BMW'}];
assert.deepEqual(shopPanelRequests(rows,shop).map(r=>r.id),['own','customer','closed']);
assert.deepEqual(shopPanelRequests(rows,{...shop,status:'pending'}),[]);
assert.deepEqual(shopPanelRequests(rows,{...shop,status:'suspended'}),[]);
assert.deepEqual(shopPanelRequests(rows,null),[]);
console.log('PASS: shop shows own and customer matching requests, preserves approval and hidden/specialty restrictions.');

import {buildSpecialtyRules,selectionFromRules,groupShopRuleQueries,scopeShopRules} from '../src/shop-specialties.mjs';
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

import {categoriesFor,scopedLabel} from '../src/transport-catalog.mjs';
const motoRequest={brand:'მოტო · Honda',model:TRANSPORT_CATALOG.moto.Honda[0],category:'მოტო · ჯაჭვი და ვარსკვლავები'};
const specialRequest={brand:'სპეც · Caterpillar',model:'320',category:'სპეც · ჰიდრავლიკა'};
const carRequest={brand:'Honda',model:'Civic',category:'განათება'};
const carRules=[{brand:'*',model:'*',category:'*'}],motoRules=[{brand:'@moto',model:'*',category:'*'}],specialRules=[{brand:'@special',model:'*',category:'*'}];
for(const [rules,allowed] of [[carRules,carRequest],[motoRules,motoRequest],[specialRules,specialRequest]]){
 assert.equal(validateRules(rules).length,1);
 for(const r of [carRequest,motoRequest,specialRequest])assert.equal(matches(r,rules),r===allowed);
 const queries=groupShopRuleQueries(scopeShopRules(rules,CATEGORIES));
 for(const r of [carRequest,motoRequest,specialRequest])assert.equal(queries.some(g=>['brand','model','category'].every(k=>g[k].includes('*')||g[k].includes(r[k]))),r===allowed);
}
const input={...motoRequest,year:2018,engine:'500',vin:'',condition:'ნებისმიერი',budget:'',city:'ბათუმი',part:'ჯაჭვი',description:'ნაწილი'};
assert.equal(validateRequest(input).vehicleType,'moto');
assert.throws(()=>validateRequest({...input,category:carRequest.category}));
assert.equal(TRANSPORT_CATALOG.car.Toyota.includes('Prius'),true);
assert.ok(Object.keys(TRANSPORT_CATALOG.car).length>300);
assert.ok(Object.keys(TRANSPORT_CATALOG.moto).length>400);
assert.ok(TRANSPORT_CATALOG.special.Caterpillar.includes('320'));
console.log('PASS: transport-specific catalog, wildcard matching and validated request type boundaries.');

// Tire workspace and condition selection preserve legacy shops.
const {hasWheelSpecialty,isWheelRequest,wheelTitle}=await import('../src/wheel-requests.mjs');
const {offerConditionsFor,validateShopConditions,acceptsCondition}=await import('../src/part-conditions.mjs');
assert.equal(hasWheelSpecialty({rules:[{category:'საბურავები და დისკები'}]}),true);
assert.equal(hasWheelSpecialty({rules:[{category:'განათება'}]}),false);
assert.equal(hasWheelSpecialty({rules:[{category:'*'}]}),true);
assert.equal(isWheelRequest({category:'მოტო · საბურავები და დისკები'}),true);
assert.equal(offerConditionsFor({partConditions:['ახალი']},{condition:'ნებისმიერი'}).length,1);
assert.equal(offerConditionsFor({}, {condition:'მეორადი'}).length,3);
assert.equal(acceptsCondition({partConditions:['ახალი']},{condition:'მეორადი'}),false);
assert.throws(()=>validateShopConditions([]));
assert.match(wheelTitle({category:'საბურავები და დისკები',wheelKind:'საბურავი',wheelSize:'225/45 R18',wheelQuantity:4,wheelSeason:'ზამთრის',part:'Michelin'}),/225\/45 R18.*4 ცალი/);
console.log('PASS wheel workspace selection and part-condition routing');

const tireFields={brand:'Toyota',model:'Prius',year:'2015',category:'საბურავები და დისკები',city:'ბათუმი',condition:'ნებისმიერი',budget:'',wheelKind:'საბურავი',wheelFormat:'metric',tireWidth:'225',tireProfile:'45',tireDiameter:'18',wheelQuantity:'4',wheelSeason:'ზამთრის'};
const tireRequest=validateRequest(tireFields);
assert.equal(tireRequest.part,'საბურავი · 225/45 R18 · 4 ცალი · ზამთრის');
assert.equal(tireRequest.engine,'არ არის მითითებული');
assert.equal(tireRequest.description,tireRequest.part);
assert.throws(()=>validateRequest({...tireFields,tireWidth:''}));
assert.throws(()=>validateRequest({...tireFields,tireProfile:'999'}));
assert.equal(validateRequest({...tireFields,wheelFormat:'other',wheelOtherSize:'31×10.5 R15'}).part,'საბურავი · 31×10.5 R15 · 4 ცალი · ზამთრის');
const rimFields={...tireFields,wheelKind:'დისკი',rimDiameter:'18',rimWidth:'8',rimHoles:'5',rimPcd:'114.3',rimOffset:'45',rimBore:'67.1'};
assert.equal(validateRequest(rimFields).part,'დისკი · 18″ 8J 5×114.3 ET45 CB67.1 · 4 ცალი');
assert.throws(()=>validateRequest({...rimFields,rimHoles:''}));
assert.match(validateRequest({...rimFields,wheelKind:'საბურავი და დისკი'}).part,/225\/45 R18.*18″ 8J/);
assert.throws(()=>validateRequest({...tireFields,category:'განათება'}),'ordinary requests still require engine, part and description');
console.log('PASS structured tire/rim form validation, legacy request compatibility and ordinary request validation');

const {tireWitnesses,tireSizeBrand,isSizeTire}=await import('../src/wheel-requests.mjs');
const sizeOnly=validateRequest({...tireFields,brand:undefined,model:undefined,year:undefined});
assert.equal(sizeOnly.year,0);assert.ok(isSizeTire(sizeOnly));
assert.equal(sizeOnly.brand,tireSizeBrand('car'));
assert.ok(matches(sizeOnly,[{brand:'BMW',model:'X5',category:'საბურავები და დისკები'}]));
assert.ok(!matches(sizeOnly,[{brand:'BMW',model:'X5',category:'განათება'}]));
assert.ok(!matches(sizeOnly,[{brand:'მოტო · Honda',model:'*',category:'*'}]));
assert.deepEqual(tireWitnesses([{brand:'BMW',model:'X5',category:'საბურავები და დისკები'}]),{car:'BMW~X5~საბურავები და დისკები'});
assert.throws(()=>validateRequest({...rimFields,brand:undefined,model:undefined,year:undefined}));
console.log('PASS size-only tires route across brands, not across unrelated categories or transport types');
