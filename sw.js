const CACHE="replicator-command-v132-1";
const ASSETS=["./","./index.html","./styles.css","./combat-engine.js","./colony-engine.js","./app.js","./solo-engine.js","./solo-ui.js","./manifest.webmanifest"];
self.addEventListener("install",event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS);await self.skipWaiting();})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{const keys=await caches.keys();await Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)));await self.clients.claim();})()));
self.addEventListener("fetch",event=>{
 if(event.request.method!=="GET")return;
 const url=new URL(event.request.url);
 if(url.origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const isAppAsset=ASSETS.some(asset=>url.pathname.endsWith(asset.replace(/^\.\//,"")))||url.pathname.endsWith("/");
  if(isAppAsset){
   try{const fresh=await fetch(event.request,{cache:"no-store"});const cache=await caches.open(CACHE);cache.put(event.request,fresh.clone());return fresh;}
   catch(error){const cached=await caches.match(event.request);if(cached)return cached;throw error;}
  }
  return (await caches.match(event.request))||fetch(event.request);
 })());
});
