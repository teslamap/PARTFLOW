// The shop counter uses the same local date periods as driver earnings.
export const financeMillis=v=>v?.toMillis?.()??(v instanceof Date?v.getTime():typeof v==='number'?v:typeof v==='string'?Date.parse(v):NaN);
export const financeDateValue=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function financeWeekStart(now){const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());d.setDate(d.getDate()-((d.getDay()+6)%7));return d}
export function financeRange(period,now=new Date(),from='',to=''){
 const day=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 if(period==='all')return {start:-Infinity,end:Infinity};
 if(period==='custom'){
  const start=from?new Date(from+'T00:00:00').getTime():day.getTime(),end=to?new Date(to+'T23:59:59.999').getTime():now.getTime();
  return {start,end};
 }
 return {start:(period==='week'?financeWeekStart(now):period==='month'?new Date(now.getFullYear(),now.getMonth(),1):day).getTime(),end:now.getTime()};
}
export function financeCandidate(o,range){
 if(o.status!=='completed'||!(range.start<=range.end))return false;
 const updated=financeMillis(o.updatedAt);
 // A later dispute may shift updatedAt beyond the actual completion date.
 return !Number.isFinite(updated)||updated>=range.start&&(o.dispute!=='none'||updated<=range.end);
}
export const financeKey=o=>[o.id,o.version,financeMillis(o.updatedAt),o.confirmationId||'',o.confirmationVersion||''].join(':');
export function financeAmount(order,quote){
 if(!quote||quote.requestId!==order.requestId||quote.ownerId!==order.ownerId||quote.shopId!==order.shopId)return null;
 if(order.confirmationId&&(order.confirmationId!==order.offerId||quote.offerId!==order.offerId||quote.status!=='accepted'||quote.version!==order.confirmationVersion))return null;
 const part=quote.price,service=quote.serviceAvailable===true?quote.servicePrice:0;
 if(typeof part!=='number'||!Number.isFinite(part)||part<0||typeof service!=='number'||!Number.isFinite(service)||service<0)return null;
 return (Math.round(part*100)+Math.round(service*100))/100;
}
export function financeSummary(orders,records,range){
 const rows=[];let missing=0,pending=0,cents=0;
 for(const order of orders){
  if(!financeCandidate(order,range))continue;
  const record=records[financeKey(order)];
  if(!record){pending++;continue}
  if(!Number.isFinite(record.completedAt)){missing++;continue}
  if(record.completedAt<range.start||record.completedAt>range.end)continue;
  if(record.amount===null){missing++;continue}
  cents+=Math.round(record.amount*100);rows.push({...order,...record});
 }
 rows.sort((a,b)=>b.completedAt-a.completedAt);
 return {rows,amount:cents/100,pending,missing};
}
