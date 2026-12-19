import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';
const api=async(path,options={})=>{const token=localStorage.getItem('estante-token');
 const res=await fetch(path,{headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...options});
 const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||'Algo deu errado.');return data};
const categories=['Vida','Trabalho','Estudo','Foco','Produto','Dinheiro'];
function App(){
 const [user,setUser]=useState(()=>JSON.parse(localStorage.getItem('estante-user')||'null'));
 const [items,setItems]=useState([]);const [metrics,setMetrics]=useState(null);const [selected,setSelected]=useState(null);
 const [loading,setLoading]=useState(false);const [error,setError]=useState('');const [toast,setToast]=useState('');
 const [q,setQ]=useState('');const [status,setStatus]=useState('');const [category,setCategory]=useState('');
 const [showNew,setShowNew]=useState(false);const [outcome,setOutcome]=useState('');
 const [login,setLogin]=useState({email:'demo@estante.local',password:'demo1234'});
 const [form,setForm]=useState({title:'',context:'',choice:'',rationale:'',category:'Vida',confidence:70});
 async function load(){if(!user)return;setLoading(true);setError('');
  try{const p=new URLSearchParams({...(q?{q}:{}) ,...(status?{status}:{}) ,...(category?{category}:{})});
   const [d,m]=await Promise.all([api('/api/decisions?'+p),api('/api/metrics')]);
   setItems(d.decisions);setMetrics(m);if(!selected&&d.decisions[0])setSelected(d.decisions[0]);
  }catch(e){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{load()},[user,q,status,category]);
 function notify(t){setToast(t);setTimeout(()=>setToast(''),3200)}
 async function doLogin(e){e.preventDefault();try{const d=await api('/api/login',{method:'POST',body:JSON.stringify(login)});
  localStorage.setItem('estante-token',d.token);localStorage.setItem('estante-user',JSON.stringify(d.user));setUser(d.user)}
  catch(err){setError(err.message)}}
 async function create(e){e.preventDefault();try{const d=await api('/api/decisions',{method:'POST',body:JSON.stringify(form)});
  setShowNew(false);setSelected(d.decision);setForm({title:'',context:'',choice:'',rationale:'',category:'Vida',confidence:70});
  notify('Novo livro colocado na estante.');load()}catch(err){setError(err.message)}}
 async function patch(data,msg){const d=await api('/api/decisions/'+selected.id,{method:'PATCH',body:JSON.stringify(data)});
  setSelected(d.decision);notify(msg);load()}
 async function review(e){e.preventDefault();const d=await api(`/api/decisions/${selected.id}/review`,{method:'POST',body:JSON.stringify({outcome})});
  setSelected(d.decision);setOutcome('');notify('Capítulo revisado e guardado.');load()}
 async function remove(){if(!confirm('Retirar este livro da estante?'))return;
  await api('/api/decisions/'+selected.id,{method:'DELETE'});setSelected(null);notify('Livro retirado.');load()}

 if(!user)return <main className="login-shell"><section className="login-card">
  <div className="brand"><span className="mark">E</span><strong>Estante Viva</strong></div>
  <p className="eyebrow">Projeto pessoal fullstack · React + Node + SQLite</p>
  <h1>A gente decide. E esquece o porquê.</h1>
  <p className="muted"><strong>Estante Viva</strong> é um diário de decisões: cada escolha vira um livro com contexto, motivo e confiança. Depois você revisa o resultado e aprende com a própria história. CRUD completo, busca, filtros, métricas e testes automatizados.</p>
  <div className="mini-shelf" aria-hidden="true">{['#175cd3','#b45309','#067647','#7c3aed','#b42318'].map((c,i)=><i key={c} style={{background:c,height:86+i*9}}/> )}</div>
  <form onSubmit={doLogin}>
   <label>E-mail<input value={login.email} onChange={e=>setLogin({...login,email:e.target.value})} required/></label>
   <label>Senha<input type="password" value={login.password} onChange={e=>setLogin({...login,password:e.target.value})} required/></label>
   {error&&<p className="alert" role="alert">{error}</p>}
   <button className="btn primary full">Abrir minha estante</button>
  </form><small>Login demo já preenchido. Histórias fictícias.</small>
 </section></main>;

 return <div className="app">
  <header className="topbar"><div className="brand"><span className="mark">E</span><div><strong>Estante Viva</strong><small>Decisões que ensinam</small></div></div>
   <div className="actions"><button className="btn primary" onClick={()=>setShowNew(!showNew)}>+ Novo livro</button>
   <button className="btn ghost" onClick={()=>{localStorage.clear();setUser(null)}}>Sair</button></div></header>
  <main className="wrap">
   <section className="hero"><div><p className="eyebrow">Diário de decisões · React + API Node + SQLite</p>
    <h1>Cada decisão, um livro. Cada livro, um aprendizado.</h1>
    <p>Problema: decisão sem registro vira achismo. Solução: registrar em 1 minuto e revisar depois com o resultado real. Clique num livro para abrir o capítulo.</p></div>
    <div className="metrics">{[['Livros',metrics?.total??'—'],['Para revisar',metrics?.revisar??'—'],['Concluídos',metrics?.concluidas??'—'],['Confiança média',(metrics?.confiancaMedia??'—')+'%']]
     .map(([l,v])=><article key={l}><strong>{v}</strong><span>{l}</span></article>)}</div>
   </section>
   {error&&<p className="alert" role="alert">{error} <button onClick={load}>Tentar de novo</button></p>}
   {showNew&&<form className="panel new-form" onSubmit={create}><h2>Escrever novo livro</h2>
    <label>Título<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Ex.: Mudar de rota"/></label>
    <label>Categoria<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="wide">Contexto<textarea required value={form.context} onChange={e=>setForm({...form,context:e.target.value})} placeholder="O que estava acontecendo?"/></label>
    <label className="wide">Decisão<textarea required value={form.choice} onChange={e=>setForm({...form,choice:e.target.value})} placeholder="O que você decidiu fazer?"/></label>
    <label className="wide">Porquê<textarea value={form.rationale} onChange={e=>setForm({...form,rationale:e.target.value})} placeholder="Por que essa parecia a melhor escolha?"/></label>
    <label>Confiança: {form.confidence}%<input type="range" min="1" max="100" value={form.confidence} onChange={e=>setForm({...form,confidence:Number(e.target.value)})}/></label>
    <button className="btn primary">Colocar na estante</button></form>}

   <section className="panel shelf-panel">
    <div className="panel-head"><div><p className="eyebrow">A estante</p><h2>Escolha um livro</h2></div><span>{items.length} título(s)</span></div>
    <div className="filters">
     <input aria-label="Buscar" placeholder="Buscar decisão, contexto ou escolha" value={q} onChange={e=>setQ(e.target.value)}/>
     <select aria-label="Status" value={status} onChange={e=>setStatus(e.target.value)}><option value="">Todos capítulos</option><option value="aberta">Abertos</option><option value="revisar">Para revisar</option><option value="concluida">Concluídos</option></select>
     <select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Todas categorias</option>{categories.map(c=><option key={c}>{c}</option>)}</select>
    </div>
    {loading?<div className="state">Abrindo a estante…</div>:
     items.length===0?<div className="state"><strong>Prateleira vazia.</strong><span>Limpe os filtros ou escreva um novo livro.</span></div>:
     <div className="shelf" role="list">{items.map((item,i)=>
      <button key={item.id} role="listitem" className={'book '+(selected?.id===item.id?'active':'')}
       style={{background:item.color,height:190+(item.confidence%5)*14}} onClick={()=>setSelected(item)}
       aria-label={'Abrir '+item.title}>
       <span className="book-cat">{item.category}</span><strong>{item.title}</strong>
       <span className="book-conf">{item.confidence}%</span><span className="book-status">{item.status}</span>
      </button>)}
      <div className="shelf-board" aria-hidden="true"/>
     </div>}
   </section>

   {selected&&<section className="open-book" aria-live="polite">
    <div className="page left"><p className="eyebrow">{selected.category} · {selected.status}</p>
     <h2>{selected.title}</h2><h3>O contexto</h3><p>{selected.context}</p>
     <h3>A decisão</h3><p className="choice">{selected.choice}</p></div>
    <div className="page right"><h3>O porquê</h3><p>{selected.rationale||'Ainda sem motivo registrado.'}</p>
     <div className="confidence"><span>Confiança na época</span><strong>{selected.confidence}%</strong>
      <div className="bar"><i style={{width:selected.confidence+'%',background:selected.color}}/></div></div>
     {selected.outcome?<><h3>O que aconteceu depois</h3><p className="outcome">{selected.outcome}</p></>:
      <form onSubmit={review}><label>Revisar capítulo<textarea required value={outcome} onChange={e=>setOutcome(e.target.value)} placeholder="O que aconteceu depois dessa decisão?"/></label>
      <button className="btn primary">Guardar aprendizado</button></form>}
     <div className="detail-actions">
      <button className="btn" onClick={()=>patch({status:'revisar'},'Marcado para revisar.')}>Marcar para revisar</button>
      <button className="btn" onClick={()=>patch({status:'aberta'},'Capítulo reaberto.')}>Reabrir</button>
      <button className="btn danger" onClick={remove}>Retirar da estante</button>
     </div></div>
   </section>}
  </main>
  {toast&&<div className="toast" role="status">{toast}</div>}
 </div>
}
createRoot(document.getElementById('root')).render(<App/>);
