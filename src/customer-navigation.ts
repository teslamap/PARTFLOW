import {useEffect,useRef} from 'react';

type Entry<T>={page:string,state:T,scroll:number,contentScroll:number};
export function useCustomerNavigation<T>(page:string,setPage:(v:string)=>void,home:string,state:T,restore:(v:T)=>void,enabled=true){
 const history=useRef<Entry<T>[]>([]);
 const pending=useRef<{scroll:number,contentScroll:number}|null>(null);
 const current=useRef({page,state,restore});current.current={page,state,restore};
 const capture=():Entry<T>=>({page:current.current.page,state:current.current.state,scroll:window.scrollY,contentScroll:document.querySelector('.content')?.scrollTop||0});
 const navigate=(next:string)=>{
  if(!enabled){setPage(next);return}
  if(next===current.current.page){if(next===home)history.current=[];return}
  if(next===home)history.current=[];
  else history.current.push(capture());
  pending.current={scroll:0,contentScroll:0};setPage(next);
 };
 const back=()=>{
  if(!enabled||current.current.page===home)return;
  const previous=history.current.pop();
  if(previous){current.current.restore(previous.state);pending.current=previous;setPage(previous.page)}
  else{pending.current={scroll:0,contentScroll:0};setPage(home)}
 };
 const reset=()=>{history.current=[];pending.current=null;setPage(home)};
 useEffect(()=>{
  const scroll=pending.current;if(!scroll)return;
  pending.current=null;
  const frame=requestAnimationFrame(()=>{
   window.scrollTo({top:scroll.scroll,behavior:'instant'});
   const content=document.querySelector('.content');
   if(content)content.scrollTop=scroll.contentScroll;
  });
  return()=>cancelAnimationFrame(frame);
 },[page]);
 return {navigate,back,reset};
}
