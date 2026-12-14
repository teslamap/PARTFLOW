import {useEffect,useRef,useState} from 'react';
import type * as Leaflet from 'leaflet';
import {validPoint} from './map-policy.mjs';
import './shared-map.css';
export type MapPin={id:string,position:{lat:number,lng:number},label:string,detail?:string,kind?:string};
let loading:Promise<typeof Leaflet>|null=null;
const mapBases=['./vendor/leaflet/','https://unpkg.com/leaflet@1.9.4/dist/'];
function loadMap(){if((window as any).L)return Promise.resolve((window as any).L as typeof Leaflet);if(loading)return loading;loading=new Promise((resolve,reject)=>{let index=0;const tryBase=()=>{if(index>=mapBases.length){loading=null;reject(Error('რუკა ვერ ჩაიტვირთა. გადაამოწმე ინტერნეტი და სცადე ხელახლა.'));return}const base=mapBases[index].startsWith('http')?mapBases[index]:new URL(mapBases[index],window.location.href).href;const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('leaflet.css',base).href;css.dataset.partflowMapCss='true';document.head.append(css);const script=document.createElement('script');script.src=new URL('leaflet.js',base).href;script.onload=()=>resolve((window as any).L);script.onerror=()=>{script.remove();index+=1;tryBase()};document.head.append(script)};tryBase()});return loading}
export type MapRoute={id:string,points:{lat:number,lng:number}[],color?:string,label?:string,dashed?:boolean};
export function SharedMap({pins=[],routes=[],large=false,onPick,onSelect,selectedId,center,driverPosition,zoomControl=true,label='რუკა'}:{pins?:MapPin[],routes?:MapRoute[],large?:boolean,onPick?:(p:{lat:number,lng:number})=>void,onSelect?:(id:string)=>void,selectedId?:string,center?:{lat:number,lng:number},driverPosition?:MapPin['position'],zoomControl?:boolean,label?:string}){
 const host=useRef<HTMLDivElement>(null),map=useRef<Leaflet.Map|null>(null),layer=useRef<Leaflet.LayerGroup|null>(null),callbacks=useRef({onPick,onSelect}),[ready,setReady]=useState(0),[retry,setRetry]=useState(0),[error,setError]=useState('');callbacks.current={onPick,onSelect};
 useEffect(()=>{let stopped=false,resize:ResizeObserver|undefined;setError('');loadMap().then(L=>{if(stopped||!host.current)return;const m=L.map(host.current,{scrollWheelZoom:true,zoomControl}).setView([42.1,43.5],7);map.current=m;L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'}).addTo(m).on('tileerror',()=>{if(!stopped)setError('რუკის ფონი ვერ ჩაიტვირთა. პინები და სია ხელმისაწვდომია; გადაამოწმე ინტერნეტი.')});layer.current=L.layerGroup().addTo(m);m.on('click',e=>callbacks.current.onPick?.({lat:Number(e.latlng.lat.toFixed(6)),lng:Number(e.latlng.lng.toFixed(6))}));resize=new ResizeObserver(()=>m.invalidateSize());resize.observe(host.current);setReady(v=>v+1)}).catch(e=>{if(!stopped)setError(e.message)});return()=>{stopped=true;resize?.disconnect();map.current?.remove();map.current=null;layer.current=null}},[retry,zoomControl]);
 const driverMarker=useRef<Leaflet.Marker|null>(null);
 useEffect(()=>{
  const L=(window as any).L as typeof Leaflet;
  const m=map.current;
  if(!L||!m||!driverPosition||!validPoint(driverPosition))return;
  const latLng:Leaflet.LatLngTuple=[driverPosition.lat,driverPosition.lng];
  const marker=driverMarker.current;
  if(marker&&m.hasLayer(marker)){marker.setLatLng(latLng);return;}
  driverMarker.current=L.marker(latLng,{
   title:'ჩემი ევაკუატორი',
   alt:'ჩემი ევაკუატორი',
   icon:L.divIcon({className:'pf-pin pf-pin-driver',html:'<span></span>',iconSize:[24,24],iconAnchor:[12,24]})
  }).addTo(m);
  if(!pins.length)m.setView(latLng,15);
 },[ready,driverPosition?.lat,driverPosition?.lng]);
 const signature=JSON.stringify([pins,routes]),focus=validPoint(center)?`${center.lat}:${center.lng}`:'';
 useEffect(()=>{const L=(window as any).L as typeof Leaflet,m=map.current,g=layer.current;if(!L||!m||!g)return;g.clearLayers();const points:Leaflet.LatLngTuple[]=[];for(const route of routes){if(route.points.length<2)continue;const line=route.points.filter(validPoint).map(p=>[p.lat,p.lng] as Leaflet.LatLngTuple);if(line.length<2)continue;L.polyline(line,{color:route.color||'#ed874a',weight:6,opacity:.88,lineCap:'round',lineJoin:'round',dashArray:route.dashed?'8 10':undefined}).bindTooltip(route.label||'მარშრუტი').addTo(g);points.push(...line)}for(const pin of pins){if(!validPoint(pin.position))continue;const p:Leaflet.LatLngTuple=[pin.position.lat,pin.position.lng];points.push(p);const popup=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');title.textContent=pin.label;detail.textContent=pin.detail||'';popup.append(title,detail);const kind=['shop','approximate','driver','sos','picked'].includes(pin.kind||'')?pin.kind:'shop';const marker=L.marker(p,{title:pin.label,alt:pin.label,icon:L.divIcon({className:'pf-pin pf-pin-'+kind,html:'<span></span>',iconSize:[24,24],iconAnchor:[12,24]})}).bindPopup(popup).addTo(g);marker.on('click',()=>callbacks.current.onSelect?.(pin.id));if(pin.id===selectedId)marker.openPopup()}
 if(validPoint(center))m.setView([center!.lat,center!.lng],15);else if(points.length)m.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:15});},[ready,signature,selectedId,focus]);
 return <div className={'pf-map-wrap'+(large?' pf-map-large':'')}>{error&&<p role="alert">{error} <button className="secondary" onClick={()=>setRetry(v=>v+1)}>ხელახლა ცდა</button></p>}<div className="pf-map" role="region" aria-label={label} ref={host}/>{!ready&&!error&&<p role="status">რუკა იტვირთება…</p>}</div>
}
