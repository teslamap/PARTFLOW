import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPartsHierarchy,searchCatalogParts,confirmSubcategory,wholeSubcategoryId} from '../src/parts-picker-catalog.mjs';
import {CATEGORIES,validateRequest,matches} from '../src/core.mjs';
const catalog=JSON.parse(readFileSync(new URL('../src/parts-catalog.json',import.meta.url)));
const groups=buildPartsHierarchy(catalog,CATEGORIES);
const parts=groups.flatMap(g=>g.subs.flatMap(s=>s.parts));
assert.equal(parts.length,catalog.parts.length);
assert.equal(new Set(parts.map(p=>p.id)).size,catalog.parts.length);
for(const part of parts)assert.equal(part.category,catalog.categories.find(c=>c.id===part.categoryId).partflowCategory);
assert(searchCatalogParts(parts,'headlight').some(p=>p.id==='headlight'));
assert(searchCatalogParts(parts,'აბს ბლოკი').some(p=>p.id==='abs-ecu'));
assert(searchCatalogParts(parts,'передняя стойка').some(p=>p.id==='a-post'));
const vehicle={brand:'Toyota',model:'Prius',year:2015,engine:'არ არის მითითებული',vin:'',city:'ბათუმი',condition:'ნებისმიერი',budget:''};
const ids=['headlight','door','engine-block','abs-ecu'];
for(const id of ids){
 const p=parts.find(x=>x.id===id);
 const request=validateRequest({...vehicle,category:p.category,part:p.name.ka,description:p.name.ka});
 assert(matches(request,[{brand:'Toyota',model:'Prius',category:p.category}]));
 assert(!matches(request,[{brand:'Toyota',model:'Prius',category:'აქსესუარები და ტიუნინგი'}]));
}
const tire=validateRequest({category:'საბურავები და დისკები',wheelKind:'საბურავი',wheelQuantity:'4',wheelSeason:'ნებისმიერი სეზონი',wheelFormat:'optional-metric',city:'ბათუმი',condition:'ნებისმიერი',budget:''});
assert.equal(tire.year,0);assert(tire.part.startsWith('საბურავი · '));
assert.throws(()=>validateRequest({category:'საბურავები და დისკები',wheelKind:'საბურავი',wheelQuantity:'4',wheelSeason:'ნებისმიერი სეზონი',wheelFormat:'optional-metric',tireWidth:'-12',city:'ბათუმი',condition:'ნებისმიერი',budget:''}));
console.log('PASS full parts catalog hierarchy, multilingual aliases, existing shop routing, optional tire dimensions');

// Every subcategory can be confirmed without selecting any third-level part.
for(const sub of groups.flatMap(g=>g.subs)){
 const [whole]=confirmSubcategory(sub,[]);
 assert.equal(whole.id,wholeSubcategoryId(sub));
 assert.equal(whole.category,sub.category);
 assert.equal(whole.wholeCount,sub.parts.length);
 for(const p of sub.parts)assert(whole.details.includes(p.name.ka));
 const request=validateRequest({...vehicle,category:whole.category,part:whole.name,description:whole.details+' · '+'ა'.repeat(1200)});
 assert.equal(request.category,sub.category);
 assert.equal(confirmSubcategory(sub,[whole]).length,1);
 const chosen={id:sub.parts[0].id,name:sub.parts[0].name.ka,category:sub.category};
 assert.deepEqual(confirmSubcategory(sub,[whole,chosen]),[chosen]);
}
const battery=groups.flatMap(g=>g.subs).find(s=>s.title==='მაღალი ძაბვის ბატარეა');
assert.equal(confirmSubcategory(battery,[])[0].wholeCount,18);
console.log('PASS all '+groups.flatMap(g=>g.subs).length+' subcategories confirm without third-level selections');

import {shouldOfferGarage,garageHasVehicle} from '../src/request-garage-offer.mjs';
const offerCar={brand:'Tesla',model:'Model 3',year:'2020',vin:''};
const offer={cars:[],car:offerCar,ready:true,uid:'customer',demo:false,transport:'car',declined:false};
assert(shouldOfferGarage(offer));
assert(!shouldOfferGarage({...offer,ready:false}));
assert(!shouldOfferGarage({...offer,declined:true}));
assert(!shouldOfferGarage({...offer,cars:[offerCar]}));
assert(shouldOfferGarage({...offer,cars:[{brand:'Tesla',model:'Model Y'}]}));
assert(!shouldOfferGarage({...offer,demo:true}));
assert(garageHasVehicle([{brand:'Tesla',model:'Model Y',vin:'5YJ3E1EA7LF000001'}],{...offerCar,vin:'5yj3e1ea7lf000001'}));
console.log('PASS garage offer only for unsaved cars and explicit decision');
