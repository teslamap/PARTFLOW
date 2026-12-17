import {displayLabel,typeOfLabel,scopedLabel} from './transport-catalog.mjs';
export const WHEEL_CATEGORY='საბურავები და დისკები';
export const isWheelRequest=r=>displayLabel(r?.category||'')===WHEEL_CATEGORY;
export const hasWheelSpecialty=shop=>Boolean(shop?.rules?.some(r=>r.category==='*'||isWheelRequest(r)));
const kinds=['საბურავი','დისკი','საბურავი და დისკი'];
const seasons=['ზაფხულის','ზამთრის','ყველა სეზონის','ნებისმიერი სეზონი'];
function numberField(value,min,max,label,optional=false,integer=false){
 if(optional&&(value==null||String(value).trim()===''))return '';
 const n=Number(value);if(value==null||String(value).trim()===''||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw Error(label+' — შეამოწმე მნიშვნელობა');
 return String(n);
}
export function wheelTitle(d){
 if(!isWheelRequest(d)||!d.wheelKind)return d.part;
 const kind=d.wheelKind,qty=Number(d.wheelQuantity);
 if(!kinds.includes(kind)||!Number.isInteger(qty)||qty<1||qty>100)throw Error('მიუთითე სწორი ტიპი და რაოდენობა');
 const season=kind==='დისკი'?'':String(d.wheelSeason||'');
 if(kind!=='დისკი'&&!seasons.includes(season))throw Error('აირჩიე სეზონი');
 // Legacy clients sent one free-text size. Preserve their request format.
 if(!d.wheelFormat){
  const size=String(d.wheelSize||'').trim();if(!size||size.length>45)throw Error('მიუთითე სწორი ზომა');
  return [kind,size,qty+' ცალი',season,d.part].filter(Boolean).join(' · ').slice(0,120);
 }
 if(!['metric','other'].includes(d.wheelFormat))throw Error('არასწორი ზომის ფორმატი');
 const details=[];
 if(kind!=='დისკი'){
  let tire;
  if(d.wheelFormat==='other'){tire=String(d.wheelOtherSize||'').trim();if(!tire||tire.length>35)throw Error('მიუთითე საბურავის ზომა')}
  else{
   const w=numberField(d.tireWidth,50,1000,'სიგანე',false,true),p=numberField(d.tireProfile,10,100,'პროფილი',false,true),r=numberField(d.tireDiameter,4,65,'დიამეტრი');
   tire=w+'/'+p+' R'+r;
  }
  details.push(tire);
 }
 if(kind!=='საბურავი'){
  const diameter=numberField(d.rimDiameter,4,65,'დისკის დიამეტრი'),width=numberField(d.rimWidth,2,40,'დისკის სიგანე',true),holes=numberField(d.rimHoles,3,12,'ჭანჭიკების რაოდენობა',true,true),pcd=numberField(d.rimPcd,50,450,'PCD',true),et=numberField(d.rimOffset,-150,150,'ET',true),cb=numberField(d.rimBore,30,350,'ცენტრალური ხვრელი',true);
  if(Boolean(holes)!==Boolean(pcd))throw Error('გადახვრეტისთვის მიუთითე ჭანჭიკების რაოდენობაც და PCD-ც');
  details.push([diameter+'″',width?width+'J':'',holes?holes+'×'+pcd:'',et!==''?'ET'+et:'',cb?'CB'+cb:''].filter(Boolean).join(' '));
 }
 const title=[kind,...details,qty+' ცალი',season].filter(Boolean).join(' · ');
 if(title.length>120)throw Error('ზომების აღწერა ზედმეტად გრძელია');
 return title;
}

// A typed, size-only tire request deliberately has no associated vehicle.
export const TIRE_SIZE_BRAND='ზომით ძებნა';
export const tireSizeBrand=type=>scopedLabel(type,TIRE_SIZE_BRAND);
export const isSizeTire=r=>isWheelRequest(r)&&r?.brand===tireSizeBrand(typeOfLabel(r.category))&&r?.model==='საბურავი';
export const vehicleSummary=r=>isSizeTire(r)?'ზომით ძებნა':[`${r.brand||''} ${r.model||''}`.trim(),r.year||''].filter(Boolean).join(' · ');
export function tireWitnesses(rules=[]){
 const out={};for(const r of rules){const type=typeOfLabel(r.brand);if((r.category==='*'||isWheelRequest(r)&&typeOfLabel(r.category)===type)&&!out[type])out[type]=[r.brand,r.model,r.category].join('~')}
 return out;
}
