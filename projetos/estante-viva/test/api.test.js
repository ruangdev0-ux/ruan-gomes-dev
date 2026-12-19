import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
process.env.ESTANTE_DB = path.join(fs.mkdtempSync(path.join(os.tmpdir(),'estante-')),'test.sqlite');
const {server} = await import('../server/index.js');
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
let token;
const req=async(p,options={})=>{const r=await fetch(base+p,{headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...options});return {status:r.status,data:await r.json()}};
test.after(()=>server.close());
test('health e login demo',async()=>{
 assert.equal((await req('/api/health')).data.ok,true);
 assert.equal((await req('/api/decisions')).status,401);
 const login=await req('/api/login',{method:'POST',body:JSON.stringify({email:'demo@estante.local',password:'demo1234'})});
 assert.equal(login.status,200);token=login.data.token;assert.ok(token);
});
test('seed, métricas e busca',async()=>{
 const list=await req('/api/decisions');assert.ok(list.data.decisions.length>=5);
 const metrics=await req('/api/metrics');assert.equal(metrics.data.total,list.data.decisions.length);
 const found=await req('/api/decisions?q=celular');assert.ok(found.data.decisions.some(d=>d.title.includes('celular')));
});
test('CRUD completo e revisão',async()=>{
 const created=await req('/api/decisions',{method:'POST',body:JSON.stringify({title:'Mudar de rota',context:'O caminho antigo travou.',choice:'Testar uma rota nova por 7 dias',category:'Foco',confidence:73})});
 assert.equal(created.status,201);const id=created.data.decision.id;
 const patched=await req('/api/decisions/'+id,{method:'PATCH',body:JSON.stringify({status:'revisar',confidence:80})});
 assert.equal(patched.data.decision.status,'revisar');assert.equal(patched.data.decision.confidence,80);
 const reviewed=await req(`/api/decisions/${id}/review`,{method:'POST',body:JSON.stringify({outcome:'Funcionou melhor que o esperado.'})});
 assert.equal(reviewed.data.decision.status,'concluida');
 assert.equal((await req('/api/decisions/'+id,{method:'DELETE'})).data.ok,true);
 assert.equal((await req('/api/decisions/'+id)).status,404);
});
test('validação rejeita livro incompleto',async()=>{
 const bad=await req('/api/decisions',{method:'POST',body:JSON.stringify({title:'',context:'',choice:''})});
 assert.equal(bad.status,422);
});
