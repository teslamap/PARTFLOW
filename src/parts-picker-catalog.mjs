// UI-only hierarchy. Persisted category labels and catalog IDs never change.
const groups=[
 ['body','ძარის ნაწილები',['body','glass']],
 ['engine','ძრავა და კომპონენტები',['engine','fuel','exhaust','consumables']],
 ['transmission','ტრანსმისია',['transmission','clutch']],
 ['electrical','ელექტროობა და ელექტრონიკა',['electrical','ev']],
 ['lighting','განათება',['lighting']],
 ['suspension','სავალი ნაწილი და საჭე',['suspension','steering']],
 ['brakes','სამუხრუჭე სისტემა',['brakes']],
 ['interior','სალონი და უსაფრთხოება',['interior','safety']],
 ['cooling','კლიმატი და გაგრილება',['cooling']],
 ['wheels','საბურავები და დისკები',['wheels']],
 ['accessories','აქსესუარები და ტიუნინგი',['accessories']]
];
const rules={
 body:[['ბამპერები და ცხაური',/bumper|grille/],['კარები და სარკეები',/door|mirror|check strap|weatherstrip/],['კაპოტი და საბარგული',/bonnet|boot|tailgate/],['ფრთები და ძარის პანელები',/post|panel|wing|arch|wheelhouse|sill|skirt|bodyshell|bulkhead|roof|sunroof|hardtop|underbody/]],
 glass:[['მინები',/glass|windshield/],['მინის ამწევები',/window/],['საწმენდები და გამრეცხები',/wiper|washer|rain/]],
 engine:[['ძრავა და შიდა კომპონენტები',/^(engine|cylinder|piston|crankshaft|camshaft|connecting rod|balance shaft|main bearings|rocker|hydraulic lifter|head gasket|valve|vvt)/],['დროის მექანიზმი და ქამრები',/timing|belt/],['ჰაერის მიწოდება და ტურბო',/air|inlet|intercooler|turbo|supercharger|throttle|idle|map sensor/],['ზეთის სისტემა',/oil|dipstick|sump/]],
 fuel:[['საწვავის ტუმბოები და ავზი',/pump|tank|cap|filler|sender/],['ინჟექტორები და მილები',/injector|line|carburettor|pressure|filter/]],
 exhaust:[['გამონაბოლქვი და მაყუჩი',/exhaust/],['კატალიზატორი და გამონაბოლქვის კონტროლი',/catalytic|particulate|dpf|egr|evap|adblue|lambda|nox/]],
 consumables:[['ზეთები და სითხეები',/oil|fluid|coolant|refrigerant/],['ფილტრები და სანთლები',/filter|plug/]],
 transmission:[['კოლოფი და მართვის მექანიზმი',/gear|transmission|torque|paddle/],['ნახევარღერძები და წამყვანი მექანიზმები',/cv|differential|driveshaft|propshaft|transfer|slip yoke|universal/]],
 clutch:[['გადაბმულობა და მქნევარა',/clutch|flywheel/]],
 electrical:[['აკუმულატორი, გენერატორი და სტარტერი',/battery|alternator|starter|voltage regulator/],['ელექტრონული მართვის ბლოკები',/ecu|module|gateway/],['გაყვანილობა და ანთების სისტემა',/wiring|loom|coil|ignition|distributor|ht leads|fuse|relay|resistor/],['სენსორები, კამერები და ჩამრთველები',/sensor|camera|switch|button|key|cluster|speedometer|horn/]],
 ev:[['მაღალი ძაბვის ბატარეა',/battery|high voltage/],['ელექტროძრავა და ინვერტორი',/drive|motor|inverter|transaxle|converter|regenerative/],['დამუხტვის მოწყობილობები',/charg|evse/],['თერმული მართვა',/coolant|compressor|heat pump|heater|vacuum pump/]],
 lighting:[['წინა ფარები',/headlight|daytime|front|spot|fog light(?! switch)/],['უკანა ფარები',/rear|reverse|brake light|number plate/],['სხვა განათება და მართვა',/indicator|switch|stalk|interior|reflector|relay|repeater/]],
 suspension:[['ამორტიზატორები და ზამბარები',/shock|spring|strut|suspension|ride height/],['ბერკეტები და სტაბილიზატორი',/arm|wishbone|ball joint|roll bar|bush/],['ღერძები და მორგვები',/axle|beam|cross member|subframe|knuckle|wheel/]],
 steering:[['საჭის რეიკა და გამაძლიერებელი',/rack|steering pump|power steering|steering box|track rod|tie rod/],['საჭე და საჭის სვეტი',/steering/]],
 brakes:[['ABS სისტემა',/^abs/],['ხუნდები, დისკები და კალიპერები',/pad|disc|drum|shoe|caliper/],['ჰიდრავლიკა და მართვა',/brake|handbrake/]],
 interior:[['სავარძლები და მოპირკეთება',/seat|headrest|headliner|carpet|door card|interior|armrest|visor|mirror|grab handle/],['პანელები და კონსოლი',/dash|console|glove|tray|holder|air vent|parcel|boot cover|pedal|ashtray|lighter|clock/],['მულტიმედია და აუდიო',/radio|stereo|speaker|audio|cd changer|infotainment|sat nav/]],
 safety:[['აირბაგები და მართვა',/airbag/],['ღვედები და დამჭიმები',/seat belt|occupancy/],['დამხმარე უსაფრთხოების სისტემები',/adas/]],
 cooling:[['კონდიცირება',/air conditioning|ac pressure|climate/],['რადიატორი და ძრავის გაგრილება',/radiator|coolant|expansion|thermostat|water pump|temperature|fan clutch|viscous|cooling fan/],['სალონის გათბობა და ვენტილაცია',/heater/]],
 wheels:[['საბურავები',/tyre/],['დისკები და ბორბლები',/wheel(?! nut| bolt| spacer| jack)/],['სამაგრები და აქსესუარები',/nut|bolt|spacer|jack/]],
 accessories:[['გარეგანი აქსესუარები',/roof|side steps|spoiler|bull bar|tow|mud flap|wind deflector/],['სალონის აქსესუარები',/mat|cover|cargo|guard|manual|camera|tool|aerial/]]
};
export const normalizePartQuery=s=>String(s??'').normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/g,' ');
export function searchCatalogParts(parts,query){
 const words=normalizePartQuery(query).split(' ').filter(Boolean);
 return parts.filter(part=>{
  const text=normalizePartQuery([part.id,...Object.values(part.name),...Object.values(part.aliases||{}).flat()].join(' '));
  return words.every(word=>text.includes(word));
 });
}
export function buildPartsHierarchy(catalog,allowedCategories){
 const allowed=new Set(allowedCategories),categories=new Map(catalog.categories.map(c=>[c.id,c]));
 const byCategory=new Map();
 for(const part of catalog.parts){
  const category=categories.get(part.categoryId);
  if(!category||!allowed.has(category.partflowCategory))continue;
  const entry={...part,category:category.partflowCategory};
  const list=byCategory.get(part.categoryId)||[];list.push(entry);byCategory.set(part.categoryId,list);
 }
 return groups.map(([id,title,categoryIds])=>{
  const subs=[];
  for(const categoryId of categoryIds){
   const buckets=new Map();
   for(const part of byCategory.get(categoryId)||[]){
    const name=rules[categoryId]?.find(([,pattern])=>pattern.test(part.name.en.toLowerCase()))?.[0]||categories.get(categoryId).name.ka+' — სხვა';
    if(!buckets.has(name))buckets.set(name,[]);
    buckets.get(name).push(part);
   }
   for(const [title,parts] of buckets)subs.push({id:categoryId+':'+title,title,category:categories.get(categoryId).partflowCategory,parts:parts.sort((a,b)=>a.name.ka.localeCompare(b.name.ka,'ka'))});
  }
  return {id,title,subs};
 }).filter(g=>g.subs.length);
}

// Confirming a third-level picker without specific parts adds the entire
// subcategory as one request, preserving its existing shop-routing category.
export const wholeSubcategoryId=sub=>'whole:'+sub.id;
export function isSubcategoryComponent(sub,pick){return (pick.subId===sub.id&&!pick.wholeCount)||sub.parts.some(p=>p.id===pick.id)}
export function confirmSubcategory(sub,draft,limit=8){
 if(!sub)return draft;
 const wholeId=wholeSubcategoryId(sub);
 if(draft.some(p=>isSubcategoryComponent(sub,p)))return draft.filter(p=>p.id!==wholeId);
 if(draft.some(p=>p.id===wholeId)||draft.length>=limit)return draft;
 return [...draft,{id:wholeId,name:sub.title+' (სრულად)',category:sub.category,subId:sub.id,wholeCount:sub.parts.length,details:'სრული კომპლექტი: '+sub.parts.map(p=>p.name.ka).join(', ')}];
}
