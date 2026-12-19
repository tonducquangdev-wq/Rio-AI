import {createServer} from 'node:http';
import {createReadStream,readFileSync} from 'node:fs';
import {stat} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const {pwa,sdk}=JSON.parse(readFileSync(new URL('../versions.json',import.meta.url),'utf8'));
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const args=process.argv.slice(2);
const option=name=>{const i=args.indexOf(name);return i>=0?args[i+1]:undefined};
const host=option('--host')||'127.0.0.1';
const port=Number(option('--port')||process.env.PORT||5173);
if(!Number.isInteger(port)||port<1||port>65535)throw new Error('PORT phải là số từ 1 đến 65535.');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  try{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(resolve(root)+sep)){res.writeHead(403).end();return}
    const info=await stat(file);
    if(!info.isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(req.method==='HEAD'){res.end();return}
    createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch{res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('Không tìm thấy tài nguyên.')}
});
server.listen(port,host,()=>console.log(`Rio AI PWA ${pwa.version} / SDK ${sdk.version} • http://localhost:${port} (Ctrl+C để dừng)`));
