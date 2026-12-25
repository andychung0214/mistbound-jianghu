import { readdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const root=resolve('dist/mistbound/browser');
await copyFile('dist/mistbound/3rdpartylicenses.txt',root+'/third-party.txt');
const assets=(await readdir(root,{recursive:true,withFileTypes:true}))
  .filter(f=>f.isFile()&&!['sw.js','.nojekyll'].includes(f.name))
  .map(f=>(f.parentPath+'/'+f.name).slice(root.length+1).replaceAll('\\','/')).sort();
const hash=createHash('sha256');
for(const file of assets)hash.update(file).update(await readFile(root+'/'+file));
const version='mistbound-'+hash.digest('hex').slice(0,16);
const script=`const version=${JSON.stringify(version)};
const assets=${JSON.stringify(assets)};
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(cache=>cache.addAll(assets.map(path=>new Request(path,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('mistbound-')&&k!==version)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 const file=e.request.mode==='navigate'?'index.html':e.request;
 e.respondWith(caches.open(version).then(async c=>(await c.match(file))||fetch(e.request)));
});`;
await writeFile(root+'/sw.js',script);
await writeFile(root+'/.nojekyll','');
await copyFile('scripts/serve.mjs','dist/mistbound/serve.mjs');
await copyFile('play.cmd','dist/mistbound/play.cmd');
console.log('已建立離線快取清單，共 '+assets.length+' 個檔案。');
