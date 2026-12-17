import {validateShopConditions} from './part-conditions.mjs';
import {useEffect,useState} from 'react';
import {sendEmailVerification,signOut,type User} from 'firebase/auth';
import {collection,doc,onSnapshot} from 'firebase/firestore';
import {auth,db} from './firebase';
import {mutate} from './data';
import {businessType,canOpenShopPanel} from './business.mjs';
import {CATEGORIES,CITIES,sortCategories,validateRules,cleanText} from './core.mjs';
import App from './partflow';
import {ShopRegistrationFields} from './shop-fields';
export {ShopRegistrationFields} from './shop-fields';

type Rule={brand:string,model:string,category:string};
type Draft={name:string,city:string,phone:string,partConditions?:string[],rules:Rule[]};
const draftKey=(uid:string)=>'pf-shop-registration:'+uid;
export function shopDraft(form:FormData,rules:Rule[],categories:string[]):Draft{
 const name=cleanText(form.get('shopName'),100),phone=cleanText(form.get('shopPhone'),30),city=String(form.get('shopCity')||'');
 if(!CITIES.includes(city))throw Error('აირჩიე მაღაზიის ქალაქი.');
 if(!/^[+\d\s()-]{9,30}$/.test(phone))throw Error('მაღაზიის ტელეფონი არასწორია.');
 return {name,city,phone,partConditions:validateShopConditions(form.getAll('partConditions')),rules:validateRules(rules,categories)};
}
export function rememberShopDraft(uid:string,draft:Draft){try{sessionStorage.setItem(draftKey(uid),JSON.stringify(draft))}catch{}}
function readDraft(uid:string):Draft|null{try{return JSON.parse(sessionStorage.getItem(draftKey(uid))||'null')}catch{return null}}
function clearDraft(uid:string){try{sessionStorage.removeItem(draftKey(uid))}catch{}}
export function useShopCategories(enabled:boolean){
 const [categories,setCategories]=useState<string[]>(CATEGORIES);
 useEffect(()=>{if(!enabled)return;return onSnapshot(collection(db,'pf_categories'),s=>setCategories(sortCategories([...CATEGORIES,...s.docs.map(d=>d.data().name)])),()=>setCategories(CATEGORIES))},[enabled]);
 return categories;
}
export function ShopAccess({user,draft:initialDraft,onDraftConsumed}:{user:User,draft?:Draft|null,onDraftConsumed?:()=>void}){
 const [shop,setShop]=useState<any>(undefined),[connectionError,setConnectionError]=useState(''),[retry,setRetry]=useState(0);
 const [verified,setVerified]=useState(user.emailVerified),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [draft]=useState(()=>initialDraft||readDraft(user.uid)),[rules,setRules]=useState<Rule[]>(draft?.rules||[]),[attempted,setAttempted]=useState(false);
 const categories=useShopCategories(verified&&shop===null);
 useEffect(()=>{
  setShop(undefined);setConnectionError('');
  return onSnapshot(doc(db,'pf_shops',user.uid),{includeMetadataChanges:true},s=>{
   if(s.metadata.fromCache||s.metadata.hasPendingWrites){setShop(undefined);return}
   setConnectionError('');setShop(s.exists()?s.data():null);
  },()=>{setShop(undefined);setConnectionError('მაღაზიის სტატუსი ვერ შემოწმდა. სამუშაო სივრცე დახურულია.')});
 },[user.uid,retry]);
 async function refreshEmail(){
  setBusy(true);setError('');
  try{await user.reload();await user.getIdToken(true);setVerified(user.emailVerified);if(!user.emailVerified)setNotice('ელფოსტა ჯერ არ არის დადასტურებული.')}
  catch{setError('ელფოსტის სტატუსი ვერ შემოწმდა. სცადე ხელახლა.')}
  finally{setBusy(false)}
 }
 async function apply(d:Draft){
  setBusy(true);setError('');
  try{if(auth.currentUser?.uid!==user.uid||!user.emailVerified)throw Error('ჯერ დაადასტურე ელფოსტა.');
   await mutate({...d,action:'shop',businessType:'parts_shop'});clearDraft(user.uid);onDraftConsumed?.();
  }catch(e:any){setError(e.message||'განაცხადი ვერ გაიგზავნა. სცადე ხელახლა.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{if(verified&&shop===null&&draft&&!attempted&&!busy){setAttempted(true);void apply(draft)}},[verified,shop,draft,attempted,busy]);
 useEffect(()=>{if(shop){clearDraft(user.uid);setAttempted(true);onDraftConsumed?.()}},[shop,user.uid]);
 const active=canOpenShopPanel(shop,user.uid,verified)&&!connectionError;
 if(active)return <App key={user.uid} initialRole="shop"/>;
 return <div className="auth-shell"><section className="auth-card shop-auth-card">
  <a className="auth-logo" href="shop.html">PART<span>FLOW</span></a><div className="eyebrow">ავტომაღაზია</div>
  {!verified?<><h1>დაადასტურე ელფოსტა</h1><p className="muted">სამუშაო სივრცეში შესასვლელად დაადასტურე {user.email}. შეამოწმე შემოსული წერილები და სპამის საქაღალდე.</p>
   <button className="primary" disabled={busy} onClick={()=>void refreshEmail()}>ელფოსტა დავადასტურე</button>
   <button className="secondary" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await sendEmailVerification(user);setNotice('დადასტურების ბმული გამოგეგზავნა.')}catch{setError('ბმული ვერ გაიგზავნა. ცოტა ხანში სცადე თავიდან.')}finally{setBusy(false)}}}>დადასტურების წერილის გაგზავნა</button>
  </>:connectionError?<><h1>წვდომა ვერ შემოწმდა</h1><p role="alert">{connectionError}</p><button className="primary" onClick={()=>setRetry(n=>n+1)}>ხელახლა შემოწმება</button></>
  :shop===undefined?<><h1>მაღაზიის სტატუსი მოწმდება</h1><p className="muted">დაელოდე კავშირის დამყარებას.</p></>
  :shop===null?<><h1>მაღაზიის რეგისტრაცია</h1><p className="muted">შეავსე სავალდებულო პარამეტრები. პანელი ადმინისტრატორის დამტკიცების შემდეგ გაიხსნება.</p>
   <form className="auth-form" onSubmit={e=>{e.preventDefault();try{void apply(shopDraft(new FormData(e.currentTarget),rules,categories))}catch(e:any){setError(e.message)}}}>
    <ShopRegistrationFields rules={rules} setRules={setRules} categories={categories} draft={draft}/><button className="primary" disabled={busy||!rules.length}>{busy?'იგზავნება…':'დამტკიცებაზე გაგზავნა'}</button>
   </form></>
  :shop.status==='pending'&&businessType(shop)==='parts_shop'?<><h1>განაცხადი განხილვაშია</h1><p className="muted">მაღაზიის სამუშაო სივრცე ადმინისტრატორის მიერ დამტკიცებამდე დახურულია.</p></>
  :<><h1>მაღაზიის წვდომა შეზღუდულია</h1><p className="muted">დაუკავშირდი ადმინისტრატორს.</p></>}
  {error&&<p role="alert" className="form-error">{error}</p>}{notice&&<p role="status" className="info-box">{notice}</p>}
  <button className="secondary" disabled={busy} onClick={()=>void signOut(auth)}>ანგარიშიდან გასვლა</button>
 </section></div>
}
