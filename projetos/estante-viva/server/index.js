import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const root=path.join(__dirname,'..');
const dbPath=process.env.ESTANTE_DB||path.join(root,'data.sqlite');
const port=Number(process.env.PORT||4173);
fs.mkdirSync(path.dirname(dbPath),{recursive:true});
const db=new DatabaseSync(dbPath);
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,name TEXT,password_hash TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER,created_at TEXT);
CREATE TABLE IF NOT EXISTS decisions(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,context TEXT NOT NULL,choice TEXT NOT NULL,rationale TEXT DEFAULT '',category TEXT NOT NULL DEFAULT 'Vida',confidence INTEGER NOT NULL DEFAULT 70,status TEXT NOT NULL DEFAULT 'aberta',review_at TEXT,outcome TEXT DEFAULT '',color TEXT DEFAULT '#175cd3',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);`);
const hash=p=>crypto.createHash('sha256').update('estante-viva-demo:'+p).digest('hex');
db.prepare('INSERT OR IGNORE INTO users(email,name,password_hash) VALUES(?,?,?)').run('demo@estante.local','Ruan Demo',hash('demo1234'));
if(!db.prepare('SELECT COUNT(*) c FROM decisions').get().c){
 const now=new Date().toISOString();
 const seed=[
  ['Estudar design antes de codar','Projetos funcionavam, mas o visual não acompanhava.','Desenhar fluxo e guia de estilos primeiro','Evita retrabalho e tela genérica.','Estudo',82,'aberta','#175cd3'],
  ['Um projeto por vez','Muitas frentes abertas ao mesmo tempo.','Terminar e testar antes de abrir outra','Foco vira entrega, não só movimento.','Foco',76,'revisar','#b45309'],
  ['Mostrar antes de publicar','Publicar sem conferir gerava erro visível.','Prévia aprovada antes de qualquer publicação','Confiança vale mais que velocidade.','Trabalho',91,'concluida','#067647'],
  ['Guardar o porquê','Decisão sem contexto vira dúvida depois.','Registrar motivo e revisar o resultado','A memória aprende com o passado.','Vida',68,'aberta','#7c3aed'],
  ['Testar no celular','No computador abria, no aparelho quebrava.','Arquivo único e teste mobile sempre','Quem usa não quer saber da desculpa técnica.','Produto',88,'revisar','#b42318']];
 const ins=db.prepare('INSERT INTO decisions(title,context,choice,rationale,category,confidence,status,color,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)');
 seed.forEach(s=>ins.run(...s,now,now));
}
function send(res,code,data,type='application/json'){const body=type==='application/json'?JSON.stringify(data):data;res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});res.end(body)}
async function bodyJson(req){let raw='';for await(const c of req)raw+=c;if(!raw)return{};try{return JSON.parse(raw)}catch{throw Object.assign(new Error('JSON inválido'),{status:400})}}
function auth(req){const t=(req.headers.authorization||'').replace('Bearer ','');return t?db.prepare('SELECT u.id,u.email,u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?').get(t)||null:null}
const statuses=['aberta','revisar','concluida'];
function validate(d,partial=false){const e=[];
 if(!partial||d.title!==undefined)if(!String(d.title||'').trim())e.push('Dê um título ao livro.');
 if(!partial||d.context!==undefined)if(!String(d.context||'').trim())e.push('Conte o contexto.');
 if(!partial||d.choice!==undefined)if(!String(d.choice||'').trim())e.push('Escreva a decisão tomada.');
 if(d.confidence!==undefined&&(Number(d.confidence)<1||Number(d.confidence)>100))e.push('Confiança entre 1 e 100.');
 if(d.status&&!statuses.includes(d.status))e.push('Status inválido.');return e}
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
function serveStatic(res,url){const dist=path.join(root,'dist');let file=path.join(dist,url.pathname==='/'?'index.html':url.pathname);
 if(!file.startsWith(dist)||!fs.existsSync(file)||fs.statSync(file).isDirectory())file=path.join(dist,'index.html');
 if(!fs.existsSync(file))return send(res,503,{error:'Frontend não compilado. Rode npm run build.'});
 send(res,200,fs.readFileSync(file),mime[path.extname(file)]||'application/octet-stream')}
export const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 try{
  if(url.pathname==='/api/health')return send(res,200,{ok:true,service:'Estante Viva API',database:'SQLite'});
  if(url.pathname==='/api/login'&&req.method==='POST'){const d=await bodyJson(req);
   const user=db.prepare('SELECT * FROM users WHERE email=?').get(String(d.email||'').toLowerCase());
   if(!user||user.password_hash!==hash(String(d.password||'')))return send(res,401,{error:'E-mail ou senha inválidos.'});
   const token=crypto.randomBytes(32).toString('hex');
   db.prepare('INSERT INTO sessions(token,user_id,created_at) VALUES(?,?,?)').run(token,user.id,new Date().toISOString());
   return send(res,200,{token,user:{id:user.id,email:user.email,name:user.name}})}
  if(url.pathname.startsWith('/api/')){
   if(!auth(req))return send(res,401,{error:'Faça login para abrir sua estante.'});
   if(url.pathname==='/api/metrics'&&req.method==='GET'){const rows=db.prepare('SELECT * FROM decisions').all();
    return send(res,200,{total:rows.length,abertas:rows.filter(r=>r.status==='aberta').length,revisar:rows.filter(r=>r.status==='revisar').length,concluidas:rows.filter(r=>r.status==='concluida').length,confiancaMedia:rows.length?Math.round(rows.reduce((a,r)=>a+r.confidence,0)/rows.length):0})}
   if(url.pathname==='/api/decisions'&&req.method==='GET'){
    let rows=db.prepare('SELECT * FROM decisions ORDER BY updated_at DESC,id DESC').all();
    const {status,category,q}=Object.fromEntries(url.searchParams);
    if(status)rows=rows.filter(r=>r.status===status);
    if(category)rows=rows.filter(r=>r.category===category);
    if(q)rows=rows.filter(r=>(r.title+' '+r.context+' '+r.choice).toLowerCase().includes(q.toLowerCase()));
    return send(res,200,{decisions:rows})}
   if(url.pathname==='/api/decisions'&&req.method==='POST'){const d=await bodyJson(req),errors=validate(d);
    if(errors.length)return send(res,422,{error:errors.join(' ')});
    const now=new Date().toISOString(),colors=['#175cd3','#b45309','#067647','#7c3aed','#b42318','#0e7490'];
    const r=db.prepare('INSERT INTO decisions(title,context,choice,rationale,category,confidence,status,review_at,color,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
      .run(d.title.trim(),d.context.trim(),d.choice.trim(),d.rationale||'',d.category||'Vida',Number(d.confidence||70),d.status||'aberta',d.review_at||null,d.color||colors[Math.floor(Math.random()*colors.length)],now,now);
    return send(res,201,{decision:db.prepare('SELECT * FROM decisions WHERE id=?').get(r.lastInsertRowid)})}
   const m=url.pathname.match(/^\/api\/decisions\/(\d+)(\/review)?$/);
   if(m){const id=Number(m[1]),item=db.prepare('SELECT * FROM decisions WHERE id=?').get(id);
    if(!item)return send(res,404,{error:'Livro não encontrado na estante.'});
    if(!m[2]&&req.method==='GET')return send(res,200,{decision:item});
    if(!m[2]&&req.method==='PATCH'){const d=await bodyJson(req),errors=validate(d,true);
     if(errors.length)return send(res,422,{error:errors.join(' ')});
     const next={...item,...Object.fromEntries(Object.entries(d).filter(([k])=>['title','context','choice','rationale','category','confidence','status','review_at','outcome','color'].includes(k)))};
     db.prepare('UPDATE decisions SET title=?,context=?,choice=?,rationale=?,category=?,confidence=?,status=?,review_at=?,outcome=?,color=?,updated_at=? WHERE id=?')
       .run(next.title,next.context,next.choice,next.rationale,next.category,Number(next.confidence),next.status,next.review_at||null,next.outcome||'',next.color,new Date().toISOString(),id);
     return send(res,200,{decision:db.prepare('SELECT * FROM decisions WHERE id=?').get(id)})}
    if(!m[2]&&req.method==='DELETE'){db.prepare('DELETE FROM decisions WHERE id=?').run(id);return send(res,200,{ok:true})}
    if(m[2]==='/review'&&req.method==='POST'){const d=await bodyJson(req);
     if(!String(d.outcome||'').trim())return send(res,422,{error:'Conte o que aconteceu depois.'});
     db.prepare("UPDATE decisions SET outcome=?,status='concluida',updated_at=? WHERE id=?").run(d.outcome.trim(),new Date().toISOString(),id);
     return send(res,200,{decision:db.prepare('SELECT * FROM decisions WHERE id=?').get(id)})}}
   return send(res,404,{error:'Rota não encontrada.'})}
  return serveStatic(res,url);
 }catch(e){return send(res,e.status||500,{error:e.message||'Erro interno.'})}
});
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(port,'127.0.0.1',()=>console.log(`Estante Viva em http://127.0.0.1:${port}`));
