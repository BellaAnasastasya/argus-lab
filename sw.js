const CACHE='argus-lab-shell-v2';
const ART='argus-lab-art-v1';
const SHELL=['./index.html','./database-loader.js?v=1','./manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(SHELL.map(url=>new Request(new URL(url,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  // Preserve last-known-good data across shell upgrades; migrate on successful remote fetch.
  await Promise.all(keys.filter(k=>(k.startsWith('argus-lab-shell-')&&k!==CACHE)||(k.startsWith('argus-lab-art-')&&k!==ART)).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const same=new URL(r.url).origin===self.location.origin;
  if(r.mode==='navigate'&&same){
    e.respondWith((async()=>{const cache=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok){await cache.put('./index.html',res.clone());return res;}return await cache.match('./index.html')||res;}catch{return await cache.match('./index.html')||Response.error();}})());return;
  }
  // Cross-origin Core requests stay network-only; loader caches the validated whole bundle.
  if(!same&&r.destination!=='image')return;
  if(same||r.destination==='image'){
    e.respondWith((async()=>{
      const c=await caches.open(r.destination==='image'?ART:CACHE);
      const hit=await c.match(r);if(hit)return hit;
      const res=await fetch(r);
      if(res.ok||res.type==='opaque')try{await c.put(r,res.clone());}catch{}
      return res;
    })());
  }
});
