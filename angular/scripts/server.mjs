import {createServer} from 'node:http';
import {existsSync, readFileSync, createReadStream, statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname,join} from 'node:path';

const {showcase,version}=JSON.parse(readFileSync(new URL('./package.json',import.meta.url),'utf8'));
const mount='/'+showcase.id+'/'+showcase.platform;
const root=fileURLToPath(new URL('./browser/',import.meta.url));
const index=join(root,'index.html');
const types={'.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm',
  '.pdf':'application/pdf','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
const server=createServer((req,res)=>{
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','no-cache');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end();
  const raw=req.url.split('?')[0];
  let path;
  try { path=decodeURIComponent(raw); } catch { return res.writeHead(400).end(); }
  if(!path.startsWith('/') || /[\\\x00-\x1f]/.test(path) || path.split('/').some(part=>part.startsWith('.')))
    return res.writeHead(404).end();
  if(path===mount) return res.writeHead(301,{Location:mount+'/'+req.url.slice(raw.length)}).end();
  const prefixed=path.startsWith(mount+'/');
  const route=prefixed?path.slice(mount.length):path;
  if(route==='/healthz'){
    const ok=existsSync(index);
    return res.writeHead(ok?200:503,{'Content-Type':'application/json'}).end(JSON.stringify({
      status:ok?'ok':'missing-build',service:showcase.id,version,uptimeSeconds:Math.floor(process.uptime()),
      timestamp:new Date().toISOString()
    }));
  }
  const file=join(root,route);
  const mime=types[extname(route)];
  const stat=mime && statSync(file,{throwIfNoEntry:false});
  if(stat?.isFile()){
    res.writeHead(200,{'Content-Type':mime,'Content-Length':stat.size});
    if(req.method==='HEAD')return res.end();
    return createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }
  if(route!=='/index.html' && (extname(route) || /^\/(assets|images|documents|pdfium|media)\//.test(route)))
    return res.writeHead(404).end();
  if(!existsSync(index)) return res.writeHead(503).end();
  const html=readFileSync(index,'utf8');
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(prefixed?html:html.replaceAll(mount+'/','/'));
});
const pos=process.argv.indexOf('--port');
const port=Number(pos<0 ? process.env.PORT ?? 4200 : process.argv[pos+1]);
server.listen(port,process.env.HOST || (process.env.PORT?'0.0.0.0':'localhost'),()=>{
  console.log('Showcase listening on port '+server.address().port+' at / and '+mount+'/');
});
