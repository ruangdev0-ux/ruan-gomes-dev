"use strict";
const ETAPAS=[["novo","Novo"],["contato","Em contato"],["proposta","Proposta"],["fechado","Fechado"],["perdido","Perdido"]];
const rotuloEtapa=e=>(ETAPAS.find(x=>x[0]===e)||[])[1]||e;
const dinheiro=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});
const escapar=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function validarLead(d){if(!String(d.nome||"").trim())return"Informe o nome do interessado.";if(!String(d.empresa||"").trim())return"Informe a empresa.";if(!(Number(d.valor)>=0)||d.valor===""||d.valor==null)return"Informe um valor estimado válido (0 ou mais).";if(!ETAPAS.some(e=>e[0]===d.etapa))return"Escolha uma etapa válida.";return""}
function indicadores(leads){const abertos=leads.filter(l=>!["fechado","perdido"].includes(l.etapa));const fechados=leads.filter(l=>l.etapa==="fechado");const decididos=leads.filter(l=>["fechado","perdido"].includes(l.etapa)).length;return{total:leads.length,abertos:abertos.length,valorAberto:abertos.reduce((s,l)=>s+Number(l.valor||0),0),fechados:fechados.length,valorFechado:fechados.reduce((s,l)=>s+Number(l.valor||0),0),conversao:decididos?Math.round(fechados.length/decididos*100):0,propostas:leads.filter(l=>l.etapa==="proposta").length}}
function filtrarLeads(leads,{busca="",etapa="",origem=""}={}){const b=busca.trim().toLowerCase();return leads.filter(l=>(!etapa||l.etapa===etapa)&&(!origem||l.origem===origem)&&(!b||[l.nome,l.empresa,l.segmento].join(" ").toLowerCase().includes(b)))}
function moverLead(leads,id,direcao){const l=leads.find(x=>x.id===id);if(!l)return null;const i=ETAPAS.findIndex(e=>e[0]===l.etapa);const n=Math.min(ETAPAS.length-1,Math.max(0,i+direcao));l.etapa=ETAPAS[n][0];return l}
function paraCSV(leads){const esc=v=>`"${String(v??"").replace(/"/g,'""')}"`;return["nome;empresa;segmento;valor;origem;etapa;proxima_acao",...leads.map(l=>[l.nome,l.empresa,l.segmento,l.valor,l.origem,rotuloEtapa(l.etapa),l.acao].map(esc).join(";"))].join("\n")}
function exemplos(){return[
{id:"l1",nome:"Marina Costa",empresa:"Studio Costa",segmento:"Beleza",valor:1800,origem:"Instagram",etapa:"novo",acao:"Responder hoje"},
{id:"l2",nome:"Carlos Prado",empresa:"Prado Arquitetura",segmento:"Arquitetura",valor:5200,origem:"Indicação",etapa:"contato",acao:"Ligar amanhã às 10h"},
{id:"l3",nome:"Carla Nunes",empresa:"Nunes Odontologia",segmento:"Clínica",valor:4800,origem:"Google",etapa:"proposta",acao:"Cobrar retorno da proposta"},
{id:"l4",nome:"Bruno Teixeira",empresa:"Teixeira Auto Peças",segmento:"Autopeças",valor:2900,origem:"WhatsApp",etapa:"contato",acao:"Enviar demonstração"},
{id:"l5",nome:"Joana Ribeiro",empresa:"Doce Ribeiro",segmento:"Alimentação",valor:1500,origem:"Instagram",etapa:"fechado",acao:"Iniciar implantação"},
{id:"l6",nome:"Fábio Lemos",empresa:"Lemos Contabilidade",segmento:"Contabilidade",valor:7700,origem:"Site",etapa:"proposta",acao:"Reunião sexta às 14h"},
{id:"l7",nome:"Marina Alves",empresa:"Alves Pet",segmento:"Pet shop",valor:9800,origem:"Indicação",etapa:"perdido",acao:"Retomar em 30 dias"},
{id:"l8",nome:"Paulo Mendes",empresa:"Mendes Imóveis",segmento:"Imobiliária",valor:6400,origem:"Google",etapa:"novo",acao:"Qualificar orçamento"}]}
if(typeof module!=="undefined")module.exports={ETAPAS,validarLead,indicadores,filtrarLeads,moverLead,paraCSV,exemplos,dinheiro};
if(typeof document!=="undefined"){
const $=s=>document.querySelector(s);const CHAVE="fechacerto-crm-v1";
let leads;try{leads=JSON.parse(localStorage.getItem(CHAVE))||exemplos()}catch(e){leads=exemplos()}
let filtroEtapa="",arrastando=null;
const salvar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(leads))}catch(e){}};
let toastTimer;function toast(msg){const t=$("#toast");t.textContent=msg;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400)}
$("#toast").onclick=()=>$("#toast").hidden=true;
$("#btn-menu").onclick=()=>{const m=$("#menu");const aberto=m.classList.toggle("aberto");$("#btn-menu").setAttribute("aria-expanded",aberto)};
document.querySelectorAll("#menu a").forEach(a=>a.onclick=()=>{$("#menu").classList.remove("aberto");if(a.dataset.navEtapa){filtroEtapa=a.dataset.navEtapa;render()}});
$("#campo-etapa").innerHTML=ETAPAS.map(([v,r])=>`<option value="${v}">${r}</option>`).join("");
function origens(){const atual=$("#filtro-origem").value;const lista=[...new Set(leads.map(l=>l.origem))].sort();$("#filtro-origem").innerHTML='<option value="">Todas as origens</option>'+lista.map(o=>`<option ${o===atual?"selected":""}>${escapar(o)}</option>`).join("")}
function render(){
origens();const ind=indicadores(leads);
$("#kpis").innerHTML=[
["",ind.total,"interessados no funil"],["contato",ind.abertos,"em aberto · "+dinheiro(ind.valorAberto)],
["proposta",ind.propostas,"propostas aguardando"],["fechado",ind.fechados,"fechados · "+dinheiro(ind.valorFechado)],
["",ind.conversao+"%","conversão dos decididos"]].map(([e,v,r])=>`<button type="button" class="kpi ${e==="fechado"?"destaque":""}" data-kpi-etapa="${e}"><b>${v}</b><span>${r}</span></button>`).join("");
document.querySelectorAll("[data-kpi-etapa]").forEach(b=>b.onclick=()=>{filtroEtapa=b.dataset.kpiEtapa;render();document.querySelector("#funil").scrollIntoView({behavior:"smooth"})});
$("#filtros-etapa").innerHTML=[["","Todas"],...ETAPAS].map(([v,r])=>`<button type="button" data-etapa="${v}" class="${filtroEtapa===v?"ativo":""}" aria-pressed="${filtroEtapa===v}">${r}</button>`).join("");
document.querySelectorAll("#filtros-etapa button").forEach(b=>b.onclick=()=>{filtroEtapa=b.dataset.etapa;render()});
const visiveis=filtrarLeads(leads,{busca:$("#busca").value,etapa:filtroEtapa,origem:$("#filtro-origem").value});
$("#resumo-lista").textContent=`Mostrando ${visiveis.length} de ${leads.length} interessados${filtroEtapa?" em "+rotuloEtapa(filtroEtapa):""}. Arraste um card ou use as setas para mover de etapa.`;
$("#vazio").hidden=visiveis.length>0;
$("#kanban").innerHTML=ETAPAS.map(([etapa,rotulo])=>{const daEtapa=visiveis.filter(l=>l.etapa===etapa);const total=daEtapa.reduce((s,l)=>s+Number(l.valor||0),0);
return`<section class="coluna" data-coluna="${etapa}" aria-label="Etapa ${rotulo}"><h3>${rotulo}<span>${daEtapa.length}</span></h3><p class="total">${dinheiro(total)} nesta etapa</p>${daEtapa.map(card).join("")||'<p class="total">Ninguém aqui neste filtro.</p>'}</section>`}).join("");
ligarCards();salvar();
}
function card(l){const i=ETAPAS.findIndex(e=>e[0]===l.etapa);return`<article class="card" draggable="true" data-id="${l.id}" tabindex="0" aria-label="${escapar(l.nome)}, ${escapar(l.empresa)}">
<h4>${escapar(l.nome)}</h4><p>${escapar(l.empresa)}${l.segmento?" · "+escapar(l.segmento):""}</p>
<p class="valor">${dinheiro(l.valor)}</p><span class="chip">${escapar(l.origem)}</span>
${l.acao?`<p style="margin-top:8px">Próxima ação: ${escapar(l.acao)}</p>`:""}
<div class="card-acoes">
<button type="button" data-acao="voltar" ${i===0?"disabled":""} aria-label="Voltar etapa">◀</button>
<button type="button" data-acao="avancar" ${i===ETAPAS.length-1?"disabled":""} aria-label="Avançar etapa">▶</button>
<button type="button" data-acao="editar">Editar</button>
<button type="button" data-acao="excluir" class="excluir">Excluir</button></div></article>`}
function ligarCards(){
document.querySelectorAll(".card").forEach(c=>{
c.addEventListener("dragstart",()=>arrastando=c.dataset.id);
c.addEventListener("click",e=>{if(!e.target.closest("button"))abrir(c.dataset.id)});
c.querySelectorAll("[data-acao]").forEach(b=>b.onclick=e=>{e.stopPropagation();const id=c.dataset.id;
if(b.dataset.acao==="voltar"||b.dataset.acao==="avancar"){const l=moverLead(leads,id,b.dataset.acao==="avancar"?1:-1);render();toast(`${l.nome} agora está em ${rotuloEtapa(l.etapa)}.`)}
if(b.dataset.acao==="editar")abrir(id);
if(b.dataset.acao==="excluir"){const l=leads.find(x=>x.id===id);if(confirm(`Excluir ${l.nome} (${l.empresa}) do funil?`)){leads=leads.filter(x=>x.id!==id);render();toast("Interessado excluído.")}}});
});
document.querySelectorAll(".coluna").forEach(col=>{
col.addEventListener("dragover",e=>{e.preventDefault();col.classList.add("sobre")});
col.addEventListener("dragleave",()=>col.classList.remove("sobre"));
col.addEventListener("drop",e=>{e.preventDefault();col.classList.remove("sobre");const l=leads.find(x=>x.id===arrastando);if(l){l.etapa=col.dataset.coluna;render();toast(`${l.nome} agora está em ${rotuloEtapa(l.etapa)}.`)}arrastando=null});
});
}
const dialogo=$("#dialogo");
function abrir(id){const l=leads.find(x=>x.id===id);$("#dialogo-titulo").textContent=l?"Editar interessado":"Novo interessado";
$("#campo-id").value=l?l.id:"";$("#campo-nome").value=l?l.nome:"";$("#campo-empresa").value=l?l.empresa:"";
$("#campo-segmento").value=l?l.segmento||"":"";$("#campo-valor").value=l?l.valor:"";$("#campo-origem").value=l?l.origem:"Instagram";
$("#campo-etapa").value=l?l.etapa:"novo";$("#campo-acao").value=l?l.acao||"":"";$("#erro").hidden=true;
if(typeof dialogo.showModal==="function")dialogo.showModal();else dialogo.setAttribute("open","")}
function fechar(){if(dialogo.close)dialogo.close();else dialogo.removeAttribute("open")}
$("#btn-novo").onclick=()=>abrir();$("#btn-vazio-novo").onclick=()=>abrir();
$("#btn-fechar").onclick=fechar;$("#btn-cancelar").onclick=fechar;
dialogo.addEventListener("click",e=>{if(e.target===dialogo)fechar()});
$("#btn-testar").onclick=()=>{abrir();$("#campo-nome").value="Marina Costa";$("#campo-empresa").value="Studio Costa Teste";$("#campo-segmento").value="Beleza";$("#campo-valor").value=2500;$("#campo-acao").value="Responder hoje";toast("Preenchi um exemplo: é só salvar e mover o card.")};
$("#formulario").addEventListener("submit",e=>{e.preventDefault();
const d={id:$("#campo-id").value||"l"+Date.now(),nome:$("#campo-nome").value.trim(),empresa:$("#campo-empresa").value.trim(),segmento:$("#campo-segmento").value.trim(),valor:$("#campo-valor").value===""?"":Number($("#campo-valor").value),origem:$("#campo-origem").value,etapa:$("#campo-etapa").value,acao:$("#campo-acao").value.trim()};
const erro=validarLead(d);if(erro){$("#erro").textContent=erro;$("#erro").hidden=false;return}
const i=leads.findIndex(x=>x.id===d.id);if(i>=0)leads[i]=d;else leads.unshift(d);
filtroEtapa="";$("#busca").value="";$("#filtro-origem").value="";fechar();render();toast(`${d.nome} salvo em ${rotuloEtapa(d.etapa)}.`);
document.querySelector("#funil").scrollIntoView({behavior:"smooth"})});
$("#busca").addEventListener("input",render);$("#filtro-origem").addEventListener("change",render);
$("#btn-limpar").onclick=()=>{filtroEtapa="";$("#busca").value="";$("#filtro-origem").value="";render()};
$("#btn-exportar").onclick=()=>{const blob=new Blob(["\ufeff"+paraCSV(leads)],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="fechacerto-interessados.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);toast("CSV exportado com "+leads.length+" interessados.")};
$("#btn-restaurar").onclick=()=>{leads=exemplos();filtroEtapa="";$("#busca").value="";render();toast("Dados de exemplo restaurados.")};
render();
}
