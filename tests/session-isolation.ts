import {createPanelSession,PANEL_ROLES} from '../src/auth-session';
import {createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut} from 'firebase/auth';
if(!['127.0.0.1','localhost'].includes(location.hostname))throw Error('This test only runs locally');
const config={projectId:'demo-partflow',apiKey:'fake-emulator-key',appId:'demo:partflow:web:test',authDomain:'demo-partflow.firebaseapp.com'};
const emulator='http://127.0.0.1:9099';
let rejected=false;try{createPanelSession(config,'admin',emulator)}catch{rejected=true}
if(!rejected)throw Error('The retired Admin panel must not create an Auth session');
const sessions=PANEL_ROLES.map(role=>createPanelSession(config,role,emulator).auth);
const output=document.querySelector('#result')!,button=document.querySelector<HTMLButtonElement>('#run')!;
const log=(s:string)=>{output.textContent+='\n'+s;};
const check=(expected:boolean[],label:string)=>{const got=sessions.map(a=>!!a.currentUser);if(got.length!==expected.length||got.some((v,i)=>v!==expected[i]))throw Error(label+': '+JSON.stringify(got));log('PASS '+label+' '+JSON.stringify(got));};
async function run(){button.disabled=true;await Promise.all(sessions.map(a=>a.authStateReady()));const phase=sessionStorage.getItem('partflow-test-phase');
if(phase==='reload'){
check([false,true,true,true,false],'panel-specific sessions survive reload');
await signOut(sessions[1]);check([false,false,true,true,false],'shop logout preserves superadmin session');
await signOut(sessions[2]);check([false,false,false,true,false],'superadmin logout preserves mobile session');
await signOut(sessions[3]);check([false,false,false,false,false],'all sessions explicitly signed out');
sessionStorage.removeItem('partflow-test-phase');sessionStorage.removeItem('partflow-test-fixture');log('ALL TESTS PASSED');return;
}
await Promise.all(sessions.map(a=>signOut(a)));
const email='isolation-'+Date.now()+'@example.com',password='Local-only-'+crypto.randomUUID();
await createUserWithEmailAndPassword(sessions[0],email,password);check([true,false,false,false,false],'customer login does not sign in other panels');
await signInWithEmailAndPassword(sessions[1],email,password);check([true,true,false,false,false],'shop requires its own sign-in');
await signInWithEmailAndPassword(sessions[4],email,password);check([true,true,false,false,true],'towing driver has an independent session');await signOut(sessions[4]);check([true,true,false,false,false],'towing logout preserves customer and shop');
await signOut(sessions[0]);check([false,true,false,false,false],'customer logout does not sign out shop');
await signInWithEmailAndPassword(sessions[3],email,password);check([false,true,false,true,false],'mobile requires separate login');
await signInWithEmailAndPassword(sessions[2],email,password);check([false,true,true,true,false],'superadmin login stays separate');
sessionStorage.setItem('partflow-test-phase','reload');location.reload();
}
button.onclick=()=>run().catch(e=>{log('FAIL '+e.message);button.disabled=false;});
if(sessionStorage.getItem('partflow-test-phase')==='reload')run().catch(e=>log('FAIL '+e.message));
