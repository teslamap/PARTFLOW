import {OPEN_CATALOG} from './open-vehicle-catalog.mjs';

// The persisted labels of existing car brands, models and categories stay identical.
export const TRANSPORT_TYPES=[
 {id:'car',label:'ავტომობილები',prefix:'',wildcard:'*'},
 {id:'special',label:'სპეცტექნიკა',prefix:'სპეც · ',wildcard:'@special'},
 {id:'moto',label:'მოტოტექნიკა',prefix:'მოტო · ',wildcard:'@moto'}
];
export const transport=(id)=>TRANSPORT_TYPES.find(t=>t.id===id)||TRANSPORT_TYPES[0];
export const typeOfLabel=label=>String(label).startsWith('მოტო · ')||label==='@moto'?'moto':String(label).startsWith('სპეც · ')||label==='@special'?'special':'car';
export const displayLabel=label=>String(label).replace(/^(მოტო|სპეც) · /,'');
export const scopedLabel=(type,label)=>transport(type).prefix+label;
const sort=(a,b)=>a.localeCompare(b,'en',{sensitivity:'base',numeric:true});
const normalize=s=>String(s).normalize('NFKC').toLocaleLowerCase('en').replace(/[\s-]+/g,'');
const construction={
 Caterpillar:['320','323','325','330','336','349','352','950M','966M','D4','D5','D6','D6T','120','140','725','730'],
 Komatsu:['PC78US-11','PC88MR-11','PC130LC-11','PC210LC-11','PC220LC-12','PC290LC-11','PC360LC-11','PC390LC-11','WA200-8','WA270-8','WA320-8','WA380-8','WA475-11','D65EX/PX-18','D85EX/PX-18','D155AX-8'],
 'John Deere':['1 Series','2 Series','3 Series','4 Series','5E Series','5M Series','6M Series','6R Series','7R Series','8 Series','9 Series','6M 95','6M 105','6M 110','6M 115','6M 125','6M 140','6M 150'],
 JCB:['3CX','4CX','535-95','540-170','541-70'],
 Hitachi:['ZX135','ZX200','ZX210','ZX240','ZX350'],
 Bobcat:['S450','S650','S770','T590','T650','T770','E35','E50'],
 Kubota:['KX040','KX057','U35','U55','L2501','L3301','M7060'],
 Doosan:['DX140','DX225','DX300','DL200','DL300'],
 'Volvo CE':['EC140','EC210','EC220','EC300','L60','L90','L120'],
 Liebherr:['R 920','R 926','R 936','L 506','L 550','LTM 1050'],
 'New Holland':['T4','T5','T6','T7','T8','T9','B110','B115'],
 'Case IH':['Farmall','Maxxum','Puma','Magnum','Steiger'],
 'Massey Ferguson':['MF 4700','MF 5700','MF 6700','MF 7700','MF 8700'],
 'Toyota Forklift':['8FG','8FD','8FBE','8FBN'], Hyster:['H2.0','H2.5','H3.0','J2.5'], Linde:['H20','H25','H30','E16','E20']
};
const equipmentCategories=['ძრავა და კომპონენტები','გადაცემათა კოლოფი','ჰიდრავლიკა','ჰიდრავლიკური ტუმბოები და ცილინდრები','სავალი ნაწილი და მუხლუხები','სამუხრუჭე სისტემა','ელექტროობა','საწვავის სისტემა','გაგრილების სისტემა','საჭის სისტემა','კაბინა და მინა','საბურავები და დისკები','სამუშაო მოწყობილობები და დანამატები','ფილტრები და სითხეები','განათება','სხვა ნაწილები'];
const motoCategories=['ძრავა და კომპონენტები','გადაცემათა კოლოფი','კლაჩი და გადაბმულობა','ჯაჭვი და ვარსკვლავები','სამუხრუჭე სისტემა','სავალი ნაწილი და ამორტიზატორები','ელექტროობა','საწვავის სისტემა','გაგრილების სისტემა','გამონაბოლქვის სისტემა','განათება','საბურავები და დისკები','პლასტმასები და ძარის ნაწილები','საჭე და მართვის დეტალები','ჰიბრიდული და ელექტრო სისტემები','ზეთი, ფილტრები და სითხეები','აქსესუარები','სხვა ნაწილები'];
export function categoriesFor(type,carCategories=[]){
 if(type==='car')return [...new Set(carCategories.filter(c=>typeOfLabel(c)==='car'))];
 return (type==='moto'?motoCategories:equipmentCategories).map(c=>scopedLabel(type,c));
}
function mergeCatalog(primary,secondary){
 const result={},lookup=new Map();
 for(const [brand,models] of Object.entries(primary)){
  result[brand]=[...models];lookup.set(normalize(brand),brand);
 }
 for(const [sourceBrand,models] of Object.entries(secondary)){
  const brand=lookup.get(normalize(sourceBrand))||sourceBrand;
  lookup.set(normalize(sourceBrand),brand);
  const existing=result[brand]||[],keys=new Set(existing.map(normalize));
  for(const model of models)if(!keys.has(normalize(model))){keys.add(normalize(model));existing.push(model)}
  result[brand]=existing;
 }
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>sort(a,b)).map(([b,m])=>[b,m.sort(sort)]));
}
export function createTransportCatalog(legacy){
 return {car:mergeCatalog(legacy,OPEN_CATALOG.car),moto:mergeCatalog({},OPEN_CATALOG.moto),special:mergeCatalog(construction,OPEN_CATALOG.special)};
}
export function namespaceCatalog(type,catalog){
 return Object.fromEntries(Object.entries(catalog).map(([brand,models])=>[scopedLabel(type,brand),models]));
}
export function wildcardMatches(brand,categoryOrBrand){
 return brand==='*'||brand==='@moto'||brand==='@special'?typeOfLabel(brand)===typeOfLabel(categoryOrBrand):brand===categoryOrBrand;
}
export function isWildcardBrand(brand){return ['*','@moto','@special'].includes(brand)}
