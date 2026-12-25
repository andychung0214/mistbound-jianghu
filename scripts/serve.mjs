import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('./',import.meta.url));
const local=resolve(base,'browser');
const root=existsSync(local)?local:resolve(base,'../dist/mistbound/browser');
if(!existsSync(root+'/index.html'))throw Error('請先執行 npm run build');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.mp3':'audio/mpeg','.xml':'application/xml','.txt':'text/plain'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
  if(!file.startsWith(root+sep)||!types[extname(file)])throw Error();
  const body=await readFile(file);
  res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':body.length,'Cache-Control':'no-cache'});
  res.end(body);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(4388,'127.0.0.1',()=>{
  console.log('煙雨孤行  http://127.0.0.1:4388/  按 Ctrl+C 結束。');
  if(process.argv.includes('--open')&&process.platform==='win32'){
    spawn('explorer.exe',['http://127.0.0.1:4388/'],{stdio:'ignore',windowsHide:true}).unref();
  }
});
