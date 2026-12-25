const version="mistbound-a7a425d6689fb1e8";
const assets=["art/hero-0-0.webp","art/hero-0-1.webp","art/hero-0-2.webp","art/hero-1-0.webp","art/hero-1-1.webp","art/hero-1-2.webp","art/hero-2-0.webp","art/hero-2-1.webp","art/hero-2-2.webp","art/logo.webp","art/npc-0.webp","art/npc-1.webp","art/npc-2.webp","art/npc-3.webp","art/region-0.webp","art/region-1.webp","art/region-10.webp","art/region-11.webp","art/region-2.webp","art/region-3.webp","art/region-4.webp","art/region-5.webp","art/region-6.webp","art/region-7.webp","art/region-8.webp","art/region-9.webp","art/title.webp","audio/battle.mp3","audio/fist.mp3","audio/loot.mp3","audio/story.mp3","audio/sword.mp3","audio/theme.mp3","audio/ui.mp3","audio/win.mp3","brush.svg","chunk-EGDUX52C.js","chunk-X6UACCPJ.js","font-license.txt","index.html","main-WC3JWP5M.js","media/brush-TXAWAJ2L.svg","media/region-1-L4QIXA2W.webp","media/title-7KEH45IX.woff2","media/title-HAI2DYKA.webp","robots.txt","seal.svg","sitemap.xml","styles-NB4UFOCR.css","third-party.txt","title.woff2"];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(assets.map(path=>new Request(path,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('mistbound-')&&k!==version)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 const file=e.request.mode==='navigate'?'index.html':e.request;
 e.respondWith(caches.open(version).then(async c=>(await c.match(file))||fetch(e.request)));
});