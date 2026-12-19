"use strict";
const STATUS=[["novo","Novo"],["contatado","Contatado"],["respondeu","Respondeu"],["reuniao","Reunião marcada"],["descartado","Descartado"]];
const rotuloStatus=s=>(STATUS.find(x=>x[0]===s)||[])[1]||s;
const SINAIS={"sem-site":["Sem site próprio",38],"site-antigo":["Site antigo / difícil no celular",30],"instagram-ativo":["Instagram ativo, sem catálogo",26],"indicacao":["Indicação de conhecido",34]};
const escapar=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function nota(p){let n=30+(SINAIS[p.sinais]?SINAIS[p.sinais][1]:10);if(p.status==="respondeu")n+=18;if(p.status==="reuniao")n+=10;if(p.retornoEm<=0&&p.status!=="descartado")n+=8;if(p.status==="descartado")n=5;return Math.max(0,Math.min(100,n))}
function ordenar(lista){return[...lista].sort((a,b)=>((a.retornoEm<=0?0:1)-(b.retornoEm<=0?0:1))||nota(b)-nota(a)||a.retornoEm-b.retornoEm)}
function filtrar(lista,{busca="",status="",segmento=""}={}){const b=busca.trim().toLowerCase();return ordenar(lista.filter(p=>{
if(status==="retorno"&&!(p.retornoEm<=0&&p.status!=="descartado"))return false;
if(status&&status!=="retorno"&&p.status!==status)return false;
if(segmento&&p.segmento!==segmento)return false;
return!b||[p.empresa,p.segmento,p.cidade].join(" ").toLowerCase().includes(b)}))}
function validar(p){if(!String(p.empresa||"").trim())return"Informe a empresa.";if(!String(p.segmento||"").trim())return"Informe o segmento.";if(!STATUS.some(s=>s[0]===p.status))return"Escolha um status válido.";return""}
function mensagemPara(p){const gancho={"sem-site":"vi que vocês ainda não têm um site próprio para apresentar o trabalho e receber pedidos","site-antigo":"vi que o site de vocês está difícil de usar no celular, e é por lá que a maioria dos clientes chega","instagram-ativo":"vi o Instagram de vocês bem ativo, mas sem um catálogo organizado para o cliente pedir","indicacao":"me indicaram vocês como referência no segmento"}[p.sinais]||"conheci o trabalho de vocês";
return`Olá, tudo bem? Sou o Ruan, trabalho com sites e soluções web para empresas. Pesquisando ${p.segmento.toLowerCase()} em ${p.cidade||"sua cidade"}, ${gancho}.\n\nPosso te mostrar em 2 minutos como a ${p.empresa} ficaria com uma página profissional e pedidos chegando direto no WhatsApp? Sem compromisso.`}
function paraCSV(lista){const esc=v=>`"${String(v??"").replace(/"/g,'""')}"`;return["empresa;segmento;cidade;status;nota;retorno_em_dias;sinal",...lista.map(p=>[p.empresa,p.segmento,p.cidade,rotuloStatus(p.status),nota(p),p.retornoEm,SINAIS[p.sinais]?SINAIS[p.sinais][0]:p.sinais].map(esc).join(";"))].join("\n")}
function exemplos(){return[
{id:"p1",empresa:"Padaria Trigo Real",segmento:"Alimentação",cidade:"Passos/MG",status:"novo",retornoEm:0,sinais:"sem-site"},
{id:"p2",empresa:"Clínica Sorriso Pleno",segmento:"Clínica",cidade:"Passos/MG",status:"respondeu",retornoEm:0,sinais:"site-antigo"},
{id:"p3",empresa:"Loja Vest Bem",segmento:"Varejo",cidade:"Franca/SP",status:"contatado",retornoEm:2,sinais:"instagram-ativo"},
{id:"p4",empresa:"Oficina do Zé",segmento:"Automotivo",cidade:"Passos/MG",status:"novo",retornoEm:4,sinais:"sem-site"},
{id:"p5",empresa:"Imobiliária Horizonte",segmento:"Imobiliária",cidade:"Ribeirão Preto/SP",status:"reuniao",retornoEm:1,sinais:"indicacao"},
{id:"p6",empresa:"Salão Bela Forma",segmento:"Beleza",cidade:"Passos/MG",status:"contatado",retornoEm:0,sinais:"instagram-ativo"},
{id:"p7",empresa:"Mercado Bom Preço",segmento:"Mercado",cidade:"São Sebastião do Paraíso/MG",status:"novo",retornoEm:7,sinais:"site-antigo"},
{id:"p8",empresa:"Academia Corpo Livre",segmento:"Academia",cidade:"Passos/MG",status:"descartado",retornoEm:7,sinais:"sem-site"}]}
if(typeof module!=="undefined")module.exports={STATUS,SINAIS,nota,ordenar,filtrar,validar,mensagemPara,paraCSV,exemplos};
if(typeof document!=="undefined"){
const $=s=>document.querySelector(s);const CHAVE="farol-prospeccao-v1";
let lista;try{lista=JSON.parse(localStorage.getItem(CHAVE))||exemplos()}catch(e){lista=exemplos()}
let filtroStatus="",selecionadoId=null;
const salvar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(lista))}catch(e){}};
let toastTimer;function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400)}
$("#toast").onclick=()=>$("#toast").hidden=true;
$("#btn-menu").onclick=()=>{const m=$("#menu");$("#btn-menu").setAttribute("aria-expanded",m.classList.toggle("aberto"))};
document.querySelectorAll("#menu a").forEach(a=>a.onclick=()=>{$("#menu").classList.remove("aberto");if(a.dataset.navFiltro){filtroStatus=a.dataset.navFiltro;render()}});
$("#campo-status").innerHTML=STATUS.map(([v,r])=>`<option value="${v}">${r}</option>`).join("");
function selecionado(){return lista.find(p=>p.id===selecionadoId)||ordenar(lista.filter(p=>p.status!=="descartado"))[0]||lista[0]}
function render(){
const segs=[...new Set(lista.map(p=>p.segmento))].sort();const segAtual=$("#filtro-segmento").value;
$("#filtro-segmento").innerHTML='<option value="">Todos os segmentos</option>'+segs.map(s=>`<option ${s===segAtual?"selected":""}>${escapar(s)}</option>`).join("");
const hoje=lista.filter(p=>p.retornoEm<=0&&p.status!=="descartado").length;
$("#kpis").innerHTML=[["retorno",hoje,"retornos vencendo hoje"],["novo",lista.filter(p=>p.status==="novo").length,"ainda não abordados"],["respondeu",lista.filter(p=>p.status==="respondeu").length,"responderam"],["reuniao",lista.filter(p=>p.status==="reuniao").length,"reuniões marcadas"]].map(([f,v,r],i)=>`<button type="button" class="kpi ${i===0?"destaque":""}" data-kpi="${f}"><b>${v}</b><span>${r}</span></button>`).join("");
document.querySelectorAll("[data-kpi]").forEach(b=>b.onclick=()=>{filtroStatus=b.dataset.kpi;render()});
$("#filtros-status").innerHTML=[["","Todos"],["retorno","Retorno hoje"],...STATUS].map(([v,r])=>`<button type="button" data-status="${v}" class="${filtroStatus===v?"ativo":""}" aria-pressed="${filtroStatus===v}">${r}</button>`).join("");
document.querySelectorAll("#filtros-status button").forEach(b=>b.onclick=()=>{filtroStatus=b.dataset.status;render()});
const visiveis=filtrar(lista,{busca:$("#busca").value,status:filtroStatus,segmento:$("#filtro-segmento").value});
$("#resumo-lista").textContent=`Mostrando ${visiveis.length} de ${lista.length} prospectos, retorno de hoje e maior nota primeiro.`;
$("#vazio").hidden=visiveis.length>0;
$("#prospectos").innerHTML=visiveis.map(p=>{const n=nota(p);return`<div class="item">
<div class="nota ${n>=75?"alta":""}" aria-label="Nota de prioridade ${n}">${n}</div>
<div><h3>${escapar(p.empresa)}</h3><p>${escapar(p.segmento)} · ${escapar(p.cidade||"cidade não informada")} · ${escapar(SINAIS[p.sinais]?SINAIS[p.sinais][0]:p.sinais)}</p>
<span class="chip ${p.retornoEm<=0&&p.status!=="descartado"?"erro":""}">${p.status==="descartado"?"Descartado":p.retornoEm<=0?"Retorno hoje":"Retorno em "+p.retornoEm+" dia"+(p.retornoEm>1?"s":"")}</span>
<span class="chip ok">${rotuloStatus(p.status)}</span></div>
<div class="item-acoes">
<select data-status-de="${p.id}" aria-label="Status de ${escapar(p.empresa)}">${STATUS.map(([v,r])=>`<option value="${v}" ${v===p.status?"selected":""}>${r}</option>`).join("")}</select>
<button type="button" data-mensagem="${p.id}">Mensagem pronta</button>
<button type="button" data-adiar="${p.id}">Adiar retorno +2d</button>
<button type="button" data-editar="${p.id}">Editar</button>
<button type="button" data-excluir="${p.id}">Excluir</button>
</div></div>`}).join("");
document.querySelectorAll("[data-status-de]").forEach(s=>s.onchange=()=>{const p=lista.find(x=>x.id===s.dataset.statusDe);p.status=s.value;if(s.value==="contatado"&&p.retornoEm<=0)p.retornoEm=2;render();toast(`${p.empresa}: ${rotuloStatus(p.status)}.`)});
document.querySelectorAll("[data-mensagem]").forEach(b=>b.onclick=()=>{selecionadoId=b.dataset.mensagem;renderMensagem();document.querySelector("#mensagem").scrollIntoView({behavior:"smooth"})});
document.querySelectorAll("[data-adiar]").forEach(b=>b.onclick=()=>{const p=lista.find(x=>x.id===b.dataset.adiar);p.retornoEm=Math.max(0,p.retornoEm)+2;render();toast(`Retorno de ${p.empresa} adiado para daqui a ${p.retornoEm} dias.`)});
document.querySelectorAll("[data-editar]").forEach(b=>b.onclick=()=>abrir(b.dataset.editar));
document.querySelectorAll("[data-excluir]").forEach(b=>b.onclick=()=>{const p=lista.find(x=>x.id===b.dataset.excluir);if(confirm(`Excluir ${p.empresa} da lista?`)){lista=lista.filter(x=>x.id!==p.id);if(selecionadoId===p.id)selecionadoId=null;render();toast("Prospecto excluído.")}});
renderMensagem();salvar();
}
function renderMensagem(){const p=selecionado();if(!p){$("#mensagem-para").textContent="Cadastre um prospecto para gerar a mensagem.";$("#mensagem-texto").value="";return}
selecionadoId=p.id;$("#mensagem-para").innerHTML=`Para <b>${escapar(p.empresa)}</b> (${escapar(p.segmento)}, nota ${nota(p)}). Revise antes de enviar: nada sai daqui automaticamente.`;
$("#mensagem-texto").value=mensagemPara(p);$("#mensagem-feedback").hidden=true}
const dialogo=$("#dialogo");
function abrir(id){const p=lista.find(x=>x.id===id);$("#dialogo-titulo").textContent=p?"Editar prospecto":"Novo prospecto";
$("#campo-id").value=p?p.id:"";$("#campo-empresa").value=p?p.empresa:"";$("#campo-segmento").value=p?p.segmento:"";
$("#campo-cidade").value=p?p.cidade||"":"";$("#campo-status").value=p?p.status:"novo";
$("#campo-retorno").value=p?String([0,2,4,7].includes(p.retornoEm)?p.retornoEm:2):"0";$("#campo-sinais").value=p?p.sinais:"sem-site";
$("#erro").hidden=true;if(typeof dialogo.showModal==="function")dialogo.showModal();else dialogo.setAttribute("open","")}
function fechar(){if(dialogo.close)dialogo.close();else dialogo.removeAttribute("open")}
$("#btn-novo").onclick=()=>abrir();$("#btn-vazio-novo").onclick=()=>abrir();
$("#btn-fechar").onclick=fechar;$("#btn-cancelar").onclick=fechar;
dialogo.addEventListener("click",e=>{if(e.target===dialogo)fechar()});
$("#btn-testar").onclick=()=>{abrir();$("#campo-empresa").value="Padaria Trigo Real Teste";$("#campo-segmento").value="Alimentação";$("#campo-cidade").value="Passos/MG";toast("Preenchi um exemplo: salve e copie a mensagem pronta dele.")};
$("#formulario").addEventListener("submit",e=>{e.preventDefault();
const p={id:$("#campo-id").value||"p"+Date.now(),empresa:$("#campo-empresa").value.trim(),segmento:$("#campo-segmento").value.trim(),cidade:$("#campo-cidade").value.trim(),status:$("#campo-status").value,retornoEm:Number($("#campo-retorno").value),sinais:$("#campo-sinais").value};
const erro=validar(p);if(erro){$("#erro").textContent=erro;$("#erro").hidden=false;return}
const i=lista.findIndex(x=>x.id===p.id);if(i>=0)lista[i]=p;else lista.unshift(p);
selecionadoId=p.id;filtroStatus="";$("#busca").value="";fechar();render();toast(`${p.empresa} salvo com nota ${nota(p)}.`)});
$("#busca").addEventListener("input",render);$("#filtro-segmento").addEventListener("change",render);
$("#btn-limpar").onclick=()=>{filtroStatus="";$("#busca").value="";$("#filtro-segmento").value="";render()};
$("#btn-copiar").onclick=async()=>{const texto=$("#mensagem-texto").value;let ok=false;
try{await navigator.clipboard.writeText(texto);ok=true}catch(e){$("#mensagem-texto").select();try{ok=document.execCommand("copy")}catch(e2){}}
$("#mensagem-feedback").textContent=ok?"Mensagem copiada. Cole no WhatsApp ou Instagram, revise e envie você.":"Não consegui copiar automaticamente: o texto está selecionado, copie manualmente.";
$("#mensagem-feedback").hidden=false;if(!ok)$("#mensagem-texto").select()};
$("#btn-marcar-enviado").onclick=()=>{const p=selecionado();if(!p)return;p.status="contatado";p.retornoEm=2;render();$("#mensagem-feedback").textContent=`${p.empresa} marcado como contatado. Retorno em 2 dias.`;$("#mensagem-feedback").hidden=false;toast("Marcado como enviado. Retorno em 2 dias.")};
$("#btn-regenerar").onclick=()=>{renderMensagem();toast("Mensagem gerada de novo a partir dos dados do prospecto.")};
$("#btn-exportar").onclick=()=>{const blob=new Blob(["\ufeff"+paraCSV(ordenar(lista))],{type:"text/csv;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="farol-prospectos.csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);toast("CSV exportado com "+lista.length+" prospectos.")};
$("#btn-restaurar").onclick=()=>{lista=exemplos();selecionadoId=null;filtroStatus="";$("#busca").value="";render();toast("Dados de exemplo restaurados.")};
render();
}
