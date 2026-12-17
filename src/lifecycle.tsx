import {ContextTarget} from './context-menu';
import {Archive,ArchiveRestore,Trash2} from 'lucide-react';
import {DeleteControl} from './delete-control';
export const entityNames:Record<string,string>={requests:'მოთხოვნა',offers:'შეთავაზება',shops:'მაღაზია',members:'ანგარიში',categories:'კატეგორია',support:'მხარდაჭერა',chat:'ჩატი',drivers:'ევაკუატორი',services:'ავტოსერვისი'};
export function archiveKey(type:string,id:string){return type+'_'+id}
export function protectedMember(data:any,id:string,member?:any){
 const target=member??data.users?.find((row:any)=>row.id===id);
 return id===data.user?.id||['admin','superadmin'].includes(target?.role);
}
export function isArchived(data:any,type:string,id:string){return (data.archives||[]).some((a:any)=>a.type===type&&a.targetId===id)}
// Archiving is private to this account AND panel. It never withdraws a shared
// request/offer or disables an account; existing moderation controls do that.
export function RecordActions({type,id,label,data,act,busy,restore=false}:any){
 const user=data.user,admin=user?.role==='superadmin';
 const uid=user?.id;
 const entity=(type==='members'?data.users:data[type]||[]).find((r:any)=>r.id===id);
 if(type==='members'&&protectedMember(data,id,entity))return null;
 const canDelete=type==='members'
  ?admin&&id!==uid&&entity?.role!=='superadmin'
  :type==='requests'
   ?admin||user?.role==='customer'&&entity?.ownerId===uid
   :type==='offers'
    ?admin||user?.role==='shop'&&entity?.shopId===uid
    :type==='shops'
     ?admin||user?.role==='shop'&&data.shop?.id===id&&entity?.ownerId===uid
     :false;
 const targetType:any={members:'account',requests:'request',offers:'offer',shops:'shop'}[type];
 return <ContextTarget actions={[
  {label:restore?'არქივიდან აღდგენა':'არქივში გადატანა',icon:restore?'restore':'archive',run:()=>act({action:restore?'restore':'archive',type,id,label})},
  {label:'ID-ის კოპირება',icon:'copy',run:()=>void navigator.clipboard?.writeText(id)},
  ...(admin&&restore?[{label:'არქივის ჩანაწერის წაშლა',icon:'delete' as const,danger:true,run:()=>{if(window.confirm('წაიშალოს მხოლოდ არქივის ჩანაწერი?'))void act({action:'restore',type,id,label})}}]:[])
 ]}><div className="record-actions">
  <button className="secondary" disabled={busy} onClick={()=>act({action:restore?'restore':'archive',type,id,label})}>{restore?<ArchiveRestore size={15}/>:<Archive size={15}/>} {restore?'აღდგენა':'არქივში გადატანა'}</button>
  {canDelete&&entity&&targetType==='request'&&admin&&!data.demo&&<button className="danger" disabled={busy} onClick={()=>{if(window.confirm('სამუდამოდ წაიშალოს მოთხოვნა „'+label+'“ და მასთან დაკავშირებული შეთავაზებები, ჩატი, შეკვეთა და ისტორია?'))void act({action:'deleteRequest',id})}}><Trash2 size={15}/> წაშლა</button>}
  {canDelete&&targetType==='request'&&!admin&&entity&&!entity.acceptedOfferId&&!data.demo&&<button className="danger" disabled={busy} onClick={()=>{if(window.confirm('სამუდამოდ წაიშალოს მოთხოვნა „'+label+'“ და მისი დაუდასტურებელი შეთავაზებები და ჩატი?'))void act({action:'deleteOwnedRequest',id})}}><Trash2 size={15}/> წაშლა</button>}
  {canDelete&&targetType==='request'&&!admin&&entity?.acceptedOfferId&&<small className="muted">დადასტურებული შეკვეთა ინახება ისტორიაში.</small>}
  {canDelete&&targetType&&targetType!=='request'&&<DeleteControl targetType={targetType} targetId={id} label={label} admin={admin} disabled={busy||data.demo}/>}
  {restore&&admin&&<button className="danger" disabled={busy} onClick={()=>{if(window.confirm('წაიშალოს მხოლოდ ეს ჩანაწერი არქივის სიიდან? ორიგინალი ობიექტი უცვლელი დარჩება.'))void act({action:'restore',type,id,label})}}><Trash2 size={15}/> არქივიდან წაშლა</button>}
 </div></ContextTarget>;
}
export function ArchiveView({data,act,busy}:any){
 const visible=(data.archives||[]).filter((a:any)=>a.type!=='members'||!protectedMember(data,a.targetId));
 return <section className="panel archive-panel"><h2>არქივი</h2><p>აქ გადატანილი ჩანაწერები მხოლოდ ამ პანელშია დამალული. ანგარიშები არ იბლოკება და სხვა მონაწილეების მონაცემები უცვლელია.</p>{!visible.length&&<p>არქივი ცარიელია.</p>}{visible.map((a:any)=><article className="archive-row" key={a.id}><div><small>{entityNames[a.type]}</small><h3>{a.label}</h3></div><RecordActions type={a.type} id={a.targetId} label={a.label} data={data} act={act} busy={busy} restore/></article>)}</section>}
