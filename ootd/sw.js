// offline: the whole app (page, fonts, on-device AI models) works with no internet and no Claude after the first open
const C='ootd-v59';
const CORE=['./','index.html','shim.js','manifest.webmanifest','mp/mp4-muxer.js','icon-180.png','icon-192.png','icon-512.png'];
// big model files: fetched in the background after install so the first offline use already has them
const WARM=['mp/vision_bundle.mjs','mp/vision_wasm_internal.js','mp/vision_wasm_internal.wasm','mp/face_model.wasm','mp/pose_model.wasm','mp/seg_model.wasm','mp/embed_model.wasm','mp/cut_model.wasm','mp/places.json','fonts/corm-i.wasm','fonts/corm-b.wasm','fonts/pt-4.woff2','fonts/pt-6.woff2','fonts/pt-7.woff2','fonts/plex-5.wasm','fonts/plex-7.wasm','fonts/hahmlet-7.wasm'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!=='ootd-ext').map(k=>caches.delete(k)))).then(()=>self.clients.claim()).then(()=>{caches.open(C).then(async c=>{for(const u of WARM){try{if(!(await c.match(u))){const r=await fetch(u);if(r.ok)await c.put(u,r)}}catch(err){}}})}))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);
 // web font CSS/files from the CDN: keep a copy so text looks the same offline
 if(u.hostname==='cdn.jsdelivr.net'){e.respondWith(caches.open('ootd-ext').then(async c=>{const hit=await c.match(e.request);const net=fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}).catch(()=>hit);return hit||net}));return}
 if(u.origin!==location.origin)return;
 // models and fonts: cache first (big, never change)
 if(u.pathname.includes('/mp/')||u.pathname.includes('/fonts/')){e.respondWith(caches.open(C).then(async c=>{const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}));return}
 // the page itself: network first so updates arrive, cached copy when offline
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(h=>h||caches.match('index.html'))))});
