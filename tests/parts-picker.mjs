import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildPartsHierarchy,searchCatalogParts} from '../src/parts-picker-catalog.mjs';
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
