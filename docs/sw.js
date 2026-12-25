const version='ivory-tv-v116'
const files=['./','index.html','manifest.webmanifest','192.png','512.png','style.css','features.css','core.js','extra.js','library.js','guide.js','player.js','tools.js','characters/goku.webp','characters/vegeta.webp','characters/gohan.webp','logo.png','sky.png','name.otf','manrope.woff2','hls.min.js','mpegts.min.js']
const urls=files.map(file=>new URL(file,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(version).then(c=>c.addAll(urls)).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('ivory-tv-')&&k!==version).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
 if(e.request.method==='GET'&&urls.includes(e.request.url))e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)))
}

