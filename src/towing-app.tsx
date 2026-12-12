import {useEffect,useState} from 'react';
import {signOut} from 'firebase/auth';
import {doc,onSnapshot} from 'firebase/firestore';
import {Car,LogOut,Menu,Moon,Sun,X} from 'lucide-react';
import {auth,db} from './firebase';
import {TOW_CITIES,applyTowDriver} from './towing.mjs';
import {TowDriverPanel} from './towing-ui';
import {ProfileEditor} from './profile';
import {SupportChat} from './support-chat';
import {DeleteControl} from './delete-control';

function DriverApplicationGate({user,driver,loading,error,onRetry}:any){
 const [busy,setBusy]=useState(false),[formError,setFormError]=useState(''),[notice,setNotice]=useState('');
 const status=driver?.status;
 const canApply=!driver||status==='rejected';
 const heading=loading?'ანგარიშის სტატუსი მოწმდება':status==='pending'?'განაცხადი განხილვაშია':status==='rejected'?'განაცხადი უარყოფილია':status==='suspended'?'ანგარიში შეჩერებულია':'ევაკუატორის რეგისტრაცია';
 const submit=async(e:any)=>{
  e.preventDefault();
  const data:any=Object.fromEntries(new FormData(e.currentTarget));
  setBusy(true);setFormError('');setNotice('');
  try{
   await applyTowDriver(db,user.id,data);
   setNotice('განაცხადი ადმინისტრატორს გადაეგზავნა.');
  }catch{
   setFormError('განაცხადის გაგზავნა ვერ მოხერხდა. გადაამოწმე ველები და სცადე თავიდან.');
  }finally{setBusy(false)}
 };
 return <div className="auth-shell"><section className="auth-card">
  <a className="auth-logo" href="towing.html">PART<span>FLOW</span></a>
  <div className="eyebrow">ევაკუატორის ანგარიში</div>
  <h1>{heading}</h1>
  {loading?<p className="muted">ვადასტურებთ, აქვს თუ არა ანგარიშს მძღოლად მუშაობის უფლება.</p>
   :error?<><p className="muted">{error}</p><button className="primary" type="button" onClick={onRetry}>ხელახლა შემოწმება</button></>
   :status==='pending'?<p className="muted">მძღოლის სამუშაო სივრცე ადმინისტრატორის დადასტურებამდე დახურულია.</p>
   :status==='suspended'?<p className="muted">მძღოლის წვდომა შეჩერებულია. დაუკავშირდი ადმინისტრატორს.</p>
   :status==='rejected'?<p className="muted">შეგიძლია მონაცემები შეასწორო და განაცხადი ხელახლა გაგზავნო.</p>
   :canApply?<><p className="muted">შეავსე მძღოლის მონაცემები. სამუშაო სივრცე დამტკიცების შემდეგ გაიხსნება.</p>
    <form className="auth-form" onSubmit={submit}>
     <label>სახელი<input name="name" defaultValue={driver?.name||user.name||''} required maxLength={100}/></label>
     <label>ტელეფონი<input name="phone" type="tel" defaultValue={driver?.phone||''} required placeholder="+9955XXXXXXXX" pattern="\+9955[0-9]{8}"/></label>
     <label>სამუშაო ქალაქი<select name="city" defaultValue={driver?.city||'თბილისი'} required>{TOW_CITIES.map((city:string)=><option key={city} value={city}>{city}</option>)}</select></label>
     <label>ევაკუატორი (მოდელი, ნომერი, ტევადობა)<input name="truck" defaultValue={driver?.truck||''} required maxLength={160}/></label>
     <button className="primary" disabled={busy}>{busy?'იგზავნება…':'დამტკიცებაზე გაგზავნა'}</button>
    </form>
    {notice&&<p role="status">{notice}</p>}
   </>:<p className="muted">მძღოლის სტატუსი ვერ დადასტურდა. დაუკავშირდი ადმინისტრატორს.</p>}
  {formError&&<p role="alert">{formError}</p>}
  <button className="secondary" type="button" onClick={()=>void signOut(auth)}>ანგარიშიდან გასვლა</button>
 </section></div>;
}

export function TowingApp({user,demo=false}:any){
 const [menu,setMenu]=useState(false),[page,setPage]=useState<'orders'|'profile'|'support'>('orders');
 const [dark,setDark]=useState(()=>{try{return localStorage.getItem('pf-tow-theme')==='dark'}catch{return false}});
 const [driver,setDriver]=useState<any>(undefined),[driverError,setDriverError]=useState(''),[refresh,setRefresh]=useState(0);
 useEffect(()=>{
  if(demo){setDriver({status:'approved'});return}
  setDriver(undefined);setDriverError('');
  return onSnapshot(doc(db,'pf_tow_drivers',user.id),snapshot=>setDriver(snapshot.exists()?{id:snapshot.id,...snapshot.data()}:null),()=>setDriverError('მძღოლის სტატუსის შემოწმება ვერ მოხერხდა. სამუშაო სივრცე დახურული დარჩა.'));
 },[user.id,demo,refresh]);
 const toggleTheme=()=>setDark(value=>{const next=!value;try{localStorage.setItem('pf-tow-theme',next?'dark':'light')}catch{}return next});
 if(!demo&&driver?.status!=='approved')return <DriverApplicationGate user={user} driver={driver} loading={driver===undefined&&!driverError} error={driverError} onRetry={()=>setRefresh(value=>value+1)}/>;
 return <div className={'app tow-app-theme'+(dark?' tow-theme-dark':'')}><aside className={menu?'sidebar show':'sidebar'}><button className="sidebar-close" aria-label="მენიუს დახურვა" onClick={()=>setMenu(false)}><X size={22}/></button><a className="logo" href="towing.html">PART<span>FLOW</span></a><div className="workspace-label">მძღოლის სამუშაო სივრცე</div><div className="role-switch"><Car size={20}/><strong>ევაკუატორი</strong></div><div className="nav-label">მენიუ</div><nav><button className={page==='orders'?'nav-item active':'nav-item'} onClick={()=>{setPage('orders');setMenu(false)}}><Car size={19}/>გამოძახებები</button><button className={page==='profile'?'nav-item active':'nav-item'} onClick={()=>{setPage('profile');setMenu(false)}}>ჩემი პროფილი</button><button className={page==='support'?'nav-item active':'nav-item'} onClick={()=>{setPage('support');setMenu(false)}}>მხარდაჭერა</button><button className="nav-item tow-theme-toggle" type="button" role="switch" aria-checked={dark} onClick={toggleTheme}>{dark?<Sun size={18}/>:<Moon size={18}/>} {dark?'ღია თემა':'მუქი თემა'}</button></nav><div className="profile"><div className="avatar">{user.name?.slice(0,1)||'E'}</div><div><b>{user.name}</b><small>ევაკუატორის მძღოლი</small></div><button aria-label="ანგარიშიდან გასვლა" onClick={()=>void signOut(auth)}><LogOut size={18}/></button></div></aside><main><header><div className="breadcrumb"><button className="mobile-menu" aria-label="მენიუს გახსნა" onClick={()=>setMenu(true)}><Menu size={20}/></button><span>ევაკუატორი</span><b>{page==='profile'?'ჩემი პროფილი':page==='support'?'მხარდაჭერა':'მძღოლის პანელი'}</b></div></header><div className="content">{page==='profile'?<><ProfileEditor uid={user.id} name={user.name} city={user.city} demo={demo} accountType="driver"/><section className="panel"><h2>მძღოლის პროფილის წაშლა</h2><p>ეს წაშლის ევაკუატორის პროფილსა და მასთან დაკავშირებულ გამოძახებებს. ანგარიშში შესვლა დარჩება.</p><DeleteControl targetType="driver" targetId={user.id} label="ევაკუატორის პროფილი" disabled={demo}/></section></>:page==='support'?<SupportChat uid={user.id} driver/>:<TowDriverPanel user={user} demo={demo} dark={dark} onToggleTheme={toggleTheme} onNavigate={(next:'profile'|'support')=>setPage(next)}/>}</div></main></div>;
}