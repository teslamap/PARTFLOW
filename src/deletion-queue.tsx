import {useEffect,useState} from 'react';
import {collection,onSnapshot,query,where} from 'firebase/firestore';
import {db} from './firebase';
import {batchApi,batchEndpoint} from './batch-api';
export function DeletionQueue({act,busy}:any){
 const [rows,setRows]=useState<any[]>([]),[error,setError]=useState(''),[jobs,setJobs]=useState<any[]>([]),[jobsError,setJobsError]=useState('');
 async function refreshJobs(){if(!batchEndpoint)return;try{const result=await batchApi('admin-delete-status',{});setJobs(result.jobs||[]);setJobsError('')}catch(e:any){setJobsError(e?.message||'წაშლის სია ვერ ჩაიტვირთა')}}
 useEffect(()=>{const stop=onSnapshot(query(collection(db,'pf_deletions'),where('status','==','pending')),s=>{setRows(s.docs.map(d=>({id:d.id,...d.data()})));setError('')},e=>setError(e.message));void refreshJobs();const changed=()=>void refreshJobs();window.addEventListener('pf-deletion-jobs-changed',changed);return()=>{stop();window.removeEventListener('pf-deletion-jobs-changed',changed)}},[]);
 async function retry(job:any){const confirmation=window.prompt('გასაგრძელებლად აკრიფე: DELETE '+job.targetId);if(confirmation!==('DELETE '+job.targetId))return;try{await batchApi('admin-delete',{targetType:job.targetType,targetId:job.targetId,parentId:job.parentId,confirmation});await refreshJobs()}catch(e:any){setJobsError(e?.message||'წაშლის გაგრძელება ვერ მოხერხდა')}}
 const labels:any={account:'ანგარიში',request:'მოთხოვნა',offer:'შეთავაზება',order:'შეკვეთა',shop:'მაღაზია',service:'ავტოსერვისი',serviceOrder:'ავტოსერვისის შეკვეთა',driver:'მძღოლის პროფილი',towRequest:'ევაკუატორის გამოძახება',chat:'ჩატი',support:'მხარდაჭერა'};
 if(!rows.length&&!error&&!jobs.length&&!jobsError)return null;
 return <section className="panel"><h2>დასასრულებელი წაშლა</h2><p>თუ პროცესი შეწყდა, გააგრძელე აქედან. წაშლის მიმდინარეობისას დაკავშირებული ახალი ჩანაწერები იბლოკება.</p>{error&&<p role="alert">{error}</p>}{rows.map(r=><p key={'request-'+r.id}>მოთხოვნა #{r.id} <button className="danger" disabled={busy} onClick={()=>{if(window.confirm('გაგრძელდეს მოთხოვნის, შეთავაზებების, ჩატისა და შეკვეთის სამუდამო წაშლა?'))void act({action:'deleteRequest',id:r.id})}}>წაშლის გაგრძელება</button></p>)}{jobsError&&batchEndpoint&&<p role="alert">{jobsError}</p>}{jobs.map(j=><p key={j.id}>{labels[j.targetType]||j.targetType} · #{j.targetId}{j.lastError&&<small> · {j.lastError}</small>} <button className="danger" disabled={busy} onClick={()=>void retry(j)}>წაშლის გაგრძელება</button></p>)}</section>;
}
