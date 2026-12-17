import {displayLabel} from './transport-catalog.mjs';
export const WHEEL_CATEGORY='საბურავები და დისკები';
export const isWheelRequest=r=>displayLabel(r?.category||'')===WHEEL_CATEGORY;
export const hasWheelSpecialty=shop=>Boolean(shop?.rules?.some(r=>r.category==='*'||isWheelRequest(r)));
export function wheelTitle(d){
 if(!isWheelRequest(d)||!d.wheelKind)return d.part;
 const kind=d.wheelKind,qty=Number(d.wheelQuantity),size=String(d.wheelSize||'').trim();
 if(!['საბურავი','დისკი','საბურავი და დისკი'].includes(kind)||!Number.isInteger(qty)||qty<1||qty>100||!size||size.length>45)throw Error('მიუთითე სწორი ზომა და რაოდენობა');
 const season=kind==='დისკი'?'':String(d.wheelSeason||'');
 if(kind!=='დისკი'&&!['ზაფხულის','ზამთრის','ყველა სეზონის','ნებისმიერი სეზონი'].includes(season))throw Error('აირჩიე სეზონი');
 return [kind,size,qty+' ცალი',season,d.part].filter(Boolean).join(' · ').slice(0,120);
}
