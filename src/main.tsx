import {captureReferral} from './referral-link.mjs';
import {PhoneRecovery} from './phone-recovery';
import {FeatureTools} from './feature-tools';
import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {onAuthStateChanged,signInWithPopup,GoogleAuthProvider,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,sendEmailVerification,updateProfile,signOut} from 'firebase/auth';
import {auth} from './firebase';
import {member} from './data';
import App from './partflow';
import {TowingApp} from './towing-app';

import './globals.css';
import MobileCustomer from './mobile-customer';
import {initAppInstallPrompt} from './app-install.mjs';
import './app-install.css';
const role=document.documentElement.dataset.role||'customer';
const names:any={customer:'მომხმარებელი',towing:'ევაკუატორი',shop:'ავტომაღაზია',admin:'ადმინი',superadmin:'სუპერადმინი'};
function Entry(){const [user,setUser]=useState<any>(undefined),[profile,setProfile]=useState<any>(null),[mode,setMode]=useState('login'),[error,setError]=useState(''),[busy,setBusy]=useState(false),[info,setInfo]=useState('');
useEffect(()=>{let generation=0;const off=onAuthStateChanged(auth,async u=>{const g=++generation;setUser(u);setProfile(null);setError('');if(u){try{const next=await member();if(g===generation&&auth.currentUser?.uid===u.uid)setProfile(next)}catch(e:any){if(g===generation&&auth.currentUser?.uid===u.uid)setError(e.message)}}});return()=>{generation++;off()}},[]);
if(user===undefined||user&&!profile&&!error)return <div className="auth-shell"><p>PARTFLOW იტვირთება...</p></div>;
const allowed=role==='superadmin'?profile?.role==='superadmin':role==='admin'?['admin','superadmin'].includes(profile?.role):true;
if(user&&profile&&allowed&&role==='towing')return <TowingApp key={user.uid} user={profile}/>;
if(user&&profile&&allowed)return <><App key={user.uid} initialRole={role}/>{role==='customer'&&<FeatureTools key={user.uid}/>}</>;
return <div className="auth-shell"><section className="auth-card"><a className="auth-logo" href={role+".html"}>PART<span>FLOW</span></a><div className="eyebrow">{names[role]} / FIREBASE</div><h1>{user&&!allowed?'წვდომა შეზღუდულია':mode==='register'?'შექმენი ანგარიში':'კეთილი იყოს შენი დაბრუნება'}</h1><p className="muted">{user&&!allowed?'ამ პანელს შესაბამისი ადმინისტრაციული უფლება სჭირდება.':role==='towing'?'შედი ან დარეგისტრირდი ევაკუატორის მძღოლის გვერდზე.':'შედი ან დარეგისტრირდი და იპოვე სასურველი ავტონაწილი.'}</p>{user&&!allowed?<><button className="primary" onClick={()=>signOut(auth)}>ანგარიშიდან გასვლა</button>{!user.emailVerified&&<button className="secondary" onClick={async()=>{try{await sendEmailVerification(user);setInfo('დადასტურების ბმული ელფოსტაზე გამოგიგზავნეთ')}catch(e:any){setError(e.message)}}}>ელფოსტის დადასტურება</button>}<button className="secondary" onClick={async()=>{await user.reload();await user.getIdToken(true);setProfile(await member());}}>უფლების განახლება</button></>:<>{!navigator.userAgent.includes('PartflowAndroid/')&&<button className="google-button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e:any){setError(authError(e))}finally{setBusy(false)}}}>Google-ით შესვლა <span>G</span></button>}<div className="auth-divider">ან ელფოსტით</div><form className="auth-form" onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');const d:any=Object.fromEntries(new FormData(e.currentTarget));try{if(mode==='register'){const r=await createUserWithEmailAndPassword(auth,d.email,d.password);await updateProfile(r.user,{displayName:d.name});if(auth.currentUser?.uid===r.user.uid){const next=await member();if(auth.currentUser?.uid===r.user.uid)setProfile(next);}}else await signInWithEmailAndPassword(auth,d.email,d.password);}catch(e:any){setError(authError(e))}finally{setBusy(false)}}}>{mode==='register'&&<label>სახელი<input name="name" autoComplete="name" required maxLength={100}/></label>}<label>ელფოსტა<input name="email" type="email" autoComplete="email" required/></label><label>პაროლი<input name="password" type="password" autoComplete={mode==='register'?'new-password':'current-password'} required minLength={8}/></label><button className="primary" disabled={busy}>{busy?'იტვირთება...':mode==='register'?'რეგისტრაცია':'შესვლა'}</button></form><button className="auth-switch" onClick={()=>{setError('');setMode(mode==='login'?'register':'login')}}>{mode==='login'?'არ გაქვს ანგარიში? დარეგისტრირდი':'უკვე გაქვს ანგარიში? შედი'}</button><button className="auth-switch" onClick={()=>setMode('reset')}>პაროლის აღდგენა</button>{mode==='reset'&&<form className="inline-form" onSubmit={async e=>{e.preventDefault();const email=String(new FormData(e.currentTarget).get('email'));try{await sendPasswordResetEmail(auth,email);setInfo('თუ ანგარიში არსებობს, აღდგენის ბმული გამოგეგზავნება.')}catch(e:any){setError(authError(e))}}}><input name="email" type="email" required aria-label="აღდგენის ელფოსტა" placeholder="შენი ელფოსტა"/><button className="secondary">გაგზავნა</button></form>}</>}{error&&<p className="form-error">{error}</p>}{info&&<p className="info-box">{info}</p>}{!user&&role==='customer'&&<PhoneRecovery/>}</section></div>}
function authError(e:any){const map:any={'auth/invalid-credential':'ელფოსტა ან პაროლი არასწორია.','auth/email-already-in-use':'ეს ელფოსტა უკვე რეგისტრირებულია.','auth/weak-password':'აირჩიე უფრო ძლიერი პაროლი.','auth/popup-closed-by-user':'შესვლის ფანჯარა დაიხურა.','auth/too-many-requests':'ძალიან ბევრი მცდელობაა. ცოტა ხანში სცადე.','auth/unauthorized-domain':'ეს მისამართი ავტორიზაციისთვის დაშვებული არ არის.'};return map[e.code]||'მოქმედება ვერ შესრულდა. სცადე ხელახლა.';}
try{captureReferral(location.href,localStorage)}catch{}
createRoot(document.getElementById('root')!).render(role==='mobile-customer'?<MobileCustomer/>:<Entry/>);
void initAppInstallPrompt();


