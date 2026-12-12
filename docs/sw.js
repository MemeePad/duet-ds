const prefix='duet-ds:'+self.registration.scope+':',cacheName=prefix+'34';
const assets=['./','./index.html','./viewport.js','./app.js','./pair.js','./lib/qrcode.min.js','./tour.js','./art.js','./names.js','./upload-worker.js','./storage.js','./cartridges.js','./controls.js','./gamepad.js','./pocket.js','./player.js','./style.css','./mark.svg','./cover.svg','./manifest.webmanifest','./icon-192.png','./icon-512.png','./core/nds.js','./core/nds.wasm'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const req=event.request;if(req.method==='GET'&&assets.some(p=>new URL(p,self.registration.scope).href===req.url))event.respondWith(caches.open(cacheName).then(async c=>(await c.match(req))||fetch(req)))});


