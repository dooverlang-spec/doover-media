// Stand-alone runtime: gives the page the same `claude.use('db'|'downloads')` it has inside Claude,
// but stores everything on this phone (IndexedDB) and fetches weather from Open-Meteo (free, no key).
(function(){
if(window.claude)return;window.__standalone=true;
const DBN='ootd-app',ST='docs';let dbp=null;
const idb=()=>dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>r.result.createObjectStore(ST);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
const tx=async(mode,fn)=>{const d=await idb();return new Promise((res,rej)=>{const t=d.transaction(ST,mode),s=t.objectStore(ST);let out;Promise.resolve(fn(s)).then(v=>{out=v});t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})};
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function getDoc(path){return tx('readonly',s=>req(s.get(path)))}
async function putDoc(path,d){return tx('readwrite',s=>{s.put(JSON.parse(JSON.stringify(d)),path)})}
async function delDoc(path){return tx('readwrite',s=>{s.delete(path)})}
async function listCol(c){const d=await idb();return new Promise((res,rej)=>{const out=[];const t=d.transaction(ST,'readonly');const r=t.objectStore(ST).openCursor(IDBKeyRange.bound(c+'/',c+'/￿'));
 r.onsuccess=()=>{const cur=r.result;if(cur){out.push({id:String(cur.key).slice(c.length+1),d:cur.value});cur.continue()}else res(out)};r.onerror=()=>rej(r.error)})}
const subs={};
async function fire(c){for(const q of subs[c]||[])q.run()}
function query(c,ord,lim){return{orderBy(f,dir){return query(c,[f,dir||'asc'],lim)},limit(n){return query(c,ord,n)},
 onSnapshot(cb,err){const q={run:async()=>{try{let rows=await listCol(c);if(ord){const[f,dir]=ord;rows.sort((a,b)=>{const x=a.d[f],y=b.d[f];return(x>y?1:x<y?-1:0)*(dir==='desc'?-1:1)})}if(lim)rows=rows.slice(0,lim);
  cb({metadata:{fromCache:false},docs:rows.map(r=>({id:r.id,data:()=>r.d}))})}catch(e){err&&err(e)}}};(subs[c]=subs[c]||[]).push(q);q.run();return()=>{subs[c]=subs[c].filter(x=>x!==q)}}}}
// weather straight from Open-Meteo for the filming place (video GPS) or the last known place (default Tokyo)
const SKY=c=>c===0?'맑음':c<=2?'구름 조금':c<=48?'흐림':(c>=71&&c<=77)||c===85||c===86?'눈':'비';
async function weatherFor(date){let g=window.__geo;try{if(g)localStorage.setItem('ootd.geo',JSON.stringify(g));else g=JSON.parse(localStorage.getItem('ootd.geo')||'null')}catch(e){}
 if(!g)g={la:35.6895,lo:139.6917};const key=`wx/${date}@${g.la.toFixed(2)},${g.lo.toFixed(2)}`;const hit=await getDoc(key);if(hit)return hit;
 const days=(Date.now()-new Date(date+'T12:00:00').getTime())/864e5;
 const host=days>80?'https://archive-api.open-meteo.com/v1/archive':'https://api.open-meteo.com/v1/forecast';
 const r=await fetch(`${host}?latitude=${g.la}&longitude=${g.lo}&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&start_date=${date}&end_date=${date}`);if(!r.ok)return null;
 const j=await r.json(),D=j.daily;if(!D||!D.time||!D.time.length||D.temperature_2m_max[0]==null)return null;
 const loc=(document.getElementById('loc')||{}).value||'';const w={lo:Math.round(D.temperature_2m_min[0]),hi:Math.round(D.temperature_2m_max[0]),sky:SKY(D.weather_code[0]),city:loc||'현재 위치',src:'open-meteo'};
 if(days>1)await putDoc(key,w);return w}
function doc(c,id){const path=c+'/'+id;return{
 async get(){if(c==='weather'){try{const w=await weatherFor(id);return{exists:!!w,data:()=>w}}catch(e){return{exists:false,data:()=>null}}}const d=await getDoc(path);return{exists:d!=null,id,data:()=>d}},
 async set(d){await putDoc(path,d);fire(c)},async delete(){await delDoc(path);fire(c)}}}
const db={collection:c=>({doc:id=>doc(c,id),...query(c,null,0)}),doc:p=>{const i=p.indexOf('/');return doc(p.slice(0,i),p.slice(i+1))}};
const downloads={async save({filename,data}){const type=data.type||'application/octet-stream',file=new File([data],filename,{type});
 if(navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return}catch(e){if(e&&e.name==='AbortError')throw{code:'declined'};}}
 const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000)}};
window.claude={use:async n=>n==='db'?db:n==='downloads'?downloads:null};
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
})();
