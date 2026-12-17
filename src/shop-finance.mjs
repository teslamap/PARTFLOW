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
// Confirmation creates the order; subsequent fulfilment does not change its accounting date.
export const financeConfirmed=o=>['confirmed','preparing','shipped','delivered','completed'].includes(o.status);
export function financeCandidate(o,range){
 if(!financeConfirmed(o)||!(range.start<=range.end))return false;
 const confirmedAt=financeMillis(o.createdAt);
 return !Number.isFinite(confirmedAt)||confirmedAt>=range.start&&confirmedAt<=range.end;
}
export const financeKey=o=>[o.id,financeMillis(o.createdAt),o.confirmationId||'',o.confirmationVersion||''].join(':');
export function financeAmount(order,quote){
 if(!quote||quote.requestId!==order.requestId||quote.ownerId!==order.ownerId||quote.shopId!==order.shopId)return null;
 if(order.confirmationId&&(order.confirmationId!==order.offerId||quote.offerId!==order.offerId||quote.status!=='accepted'||quote.version!==order.confirmationVersion))return null;
 const part=quote.price,service=quote.serviceAvailable===true?quote.servicePrice:0;
 if(typeof part!=='number'||!Number.isFinite(part)||part<0||typeof service!=='number'||!Number.isFinite(service)||service<0)return null;
 return (Math.round(part*100)+Math.round(service*100))/100;
}
export function financeSummary(orders,records,range,cards=[]){
 const rows=[];let missing=0,pending=0,cents=0;
 if(!(range.start<=range.end))return {rows,amount:0,pending,missing};
 for(const order of orders){
  if(!financeCandidate(order,range))continue;
  const record=records[financeKey(order)];
  if(!record){pending++;continue}
  if(!Number.isFinite(record.confirmedAt)){missing++;continue}
  if(record.confirmedAt<range.start||record.confirmedAt>range.end)continue;
  if(record.amount===null){missing++;continue}
  cents+=Math.round(record.amount*100);rows.push({...order,...record,financeId:'order:'+order.id});
 }
 // Extra cards are separate confirmed amounts, only while the parent order is not cancelled.
 const byRequest=new Map(orders.filter(financeConfirmed).map(o=>[o.requestId,o]));
 for(const card of new Map(cards.map(c=>[c.id,c])).values()){
  const order=byRequest.get(card.requestId);
  if(card.status!=='accepted'||!order||card.offerId!==order.offerId||card.ownerId!==order.ownerId||card.shopId!==order.shopId)continue;
  const confirmedAt=financeMillis(card.updatedAt);
  if(!Number.isFinite(confirmedAt)){missing++;continue}
  if(confirmedAt<range.start||confirmedAt>range.end)continue;
  if(typeof card.price!=='number'||!Number.isFinite(card.price)||card.price<0){missing++;continue}
  const amount=Math.round(card.price*100)/100;
  cents+=Math.round(amount*100);rows.push({...card,confirmedAt,amount,financeId:'card:'+card.id});
 }
 rows.sort((a,b)=>b.confirmedAt-a.confirmedAt);
 return {rows,amount:cents/100,pending,missing};
}
