"use strict";
const dinheiro=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL",maximumFractionDigits:0});
const escapar=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function gerarUnidades(){const u=[];for(let andar=1;andar<=12;andar++)for(let n=1;n<=4;n++){const quartos=(andar+n)%3===0?3:2;const area=quartos===3?92+((andar*3+n)%14):64+((andar+n*2)%12);const preco=Math.round((area*6800+andar*9000)/1000)*1000;const resto=(andar*4+n)%7;const status=resto===0?"vendida":resto===3?"reservada":"disponivel";u.push({id:`${andar}0${n}`,andar,numero:`${andar}0${n}`,quartos,area,preco,status,vista:andar>=9?"Vista panorâmica":andar>=5?"Vista para a praça":"Vista para o jardim"})}return u}
function filtrarUnidades(unidades,{andar=null,quartos="",valorMax=""}={}){return unidades.filter(u=>(andar==null||u.andar===andar)&&(!quartos||u.quartos===Number(quartos))&&(!valorMax||u.preco<=Number(valorMax)))}
function simular(preco,entradaPct,meses){const entrada=preco*entradaPct/100;const financiado=preco-entrada;const taxa=0.0095;const parcela=financiado*taxa/(1-Math.pow(1+taxa,-meses));return{entrada,financiado,parcela}}
function validarVisita(d,hoje=new Date()){if(!String(d.nome||"").trim())return"Informe seu nome.";const tel=String(d.telefone||"").replace(/\D/g,"");if(tel.length<10||tel.length>11)return"Informe um telefone válido com DDD.";if(!d.data)return"Escolha a data da visita.";const escolhida=new Date(d.data+"T12:00:00");const base=new Date(hoje);base.setHours(0,0,0,0);if(escolhida<base)return"A data da visita já passou: escolha um dia futuro.";if(!d.hora)return"Escolha o horário da visita.";if(!d.unidadeId)return"Escolha uma unidade disponível na fachada.";return""}
function mascaraTelefone(v){const d=String(v).replace(/\D/g,"").slice(0,11);if(d.length<=2)return d;if(d.length<=6)return`(${d.slice(0,2)}) ${d.slice(2)}`;if(d.length<=10)return`(${d.slice(0,2)}) ${d.slice(2,6)}-${d.slice(6)}`;return`(${d.slice(0,2)}) ${d.slice(2,7)}-${d.slice(7)}`}
if(typeof module!=="undefined")module.exports={gerarUnidades,filtrarUnidades,simular,validarVisita,mascaraTelefone,dinheiro};
if(typeof document!=="undefined"){
const $=s=>document.querySelector(s);const CHAVE="vista-alta-visitas-v1";const unidades=gerarUnidades();
let visitas;try{visitas=JSON.parse(localStorage.getItem(CHAVE))||[]}catch(e){visitas=[]}
let andarAtual=8,unidadeAtual=unidades.find(u=>u.andar===8&&u.status==="disponivel")||unidades.find(u=>u.status==="disponivel");
const salvar=()=>{try{localStorage.setItem(CHAVE,JSON.stringify(visitas))}catch(e){}};
let toastTimer;function toast(m){const t=$("#toast");t.textContent=m;t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,3400)}
$("#toast").onclick=()=>$("#toast").hidden=true;
$("#btn-menu").onclick=()=>{const m=$("#menu");$("#btn-menu").setAttribute("aria-expanded",m.classList.toggle("aberto"))};
document.querySelectorAll("#menu a").forEach(a=>a.onclick=()=>$("#menu").classList.remove("aberto"));
const rotuloStatus={disponivel:"Disponível",reservada:"Reservada",vendida:"Vendida"};
function render(){
const disp=unidades.filter(u=>u.status==="disponivel");
$("#kpis").innerHTML=[[disp.length,"unidades disponíveis"],[unidades.filter(u=>u.status==="reservada").length,"reservadas"],[dinheiro(Math.min(...disp.map(u=>u.preco))),"a partir de (disponíveis)"],[visitas.length,"visitas agendadas por você"]].map(([v,r],i)=>`<button type="button" class="kpi ${i===0?"destaque":""}" data-kpi="${i}"><b>${v}</b><span>${r}</span></button>`).join("");
document.querySelectorAll("[data-kpi]").forEach(b=>b.onclick=()=>document.querySelector(b.dataset.kpi==="3"?"#visita":"#empreendimento").scrollIntoView({behavior:"smooth"}));
$("#fachada").innerHTML=Array.from({length:12},(_,i)=>12-i).map(andar=>{const q=unidades.filter(u=>u.andar===andar&&u.status==="disponivel").length;return`<button type="button" class="andar ${andar===andarAtual?"ativo":""}" data-andar="${andar}" aria-pressed="${andar===andarAtual}">${andar}º andar<small>${q} disponíve${q===1?"l":"is"}</small></button>`}).join("");
document.querySelectorAll("[data-andar]").forEach(b=>b.onclick=()=>{andarAtual=Number(b.dataset.andar);render()});
const lista=filtrarUnidades(unidades,{andar:andarAtual,quartos:document.querySelector("#filtros-quartos .ativo").dataset.quartos,valorMax:$("#filtro-valor").value});
$("#titulo-unidades").textContent=`Unidades do ${andarAtual}º andar`;
$("#unidades").innerHTML=lista.map(u=>`<button type="button" class="unidade ${unidadeAtual&&u.id===unidadeAtual.id?"ativa":""}" data-unidade="${u.id}" ${u.status!=="disponivel"?"disabled":""} aria-label="Unidade ${u.numero}, ${rotuloStatus[u.status]}"><b>${u.numero}</b><span>${u.quartos} quartos · ${u.area} m²</span><span>${dinheiro(u.preco)}</span><span class="chip ${u.status==="disponivel"?"ok":u.status==="vendida"?"erro":""}">${rotuloStatus[u.status]}</span></button>`).join("");
$("#vazio-unidades").hidden=lista.length>0;
document.querySelectorAll("[data-unidade]").forEach(b=>b.onclick=()=>{unidadeAtual=unidades.find(u=>u.id===b.dataset.unidade);render();document.querySelector("#unidade").scrollIntoView({behavior:"smooth"})});
renderDetalhe();renderVisitas();salvar();
}
function plantaSVG(u){const q3=u.quartos===3;return`<rect x="10" y="10" width="380" height="240" fill="none" stroke="#8a7a63" stroke-width="4"/>
<rect x="10" y="10" width="190" height="130" fill="#f3e3c8"/><text x="28" y="72" font-size="16" fill="#5b4a2c">Sala + varanda</text>
<rect x="200" y="10" width="190" height="90" fill="#e7dcc8"/><text x="218" y="58" font-size="16" fill="#5b4a2c">Suíte</text>
<rect x="200" y="100" width="95" height="80" fill="#efe6d4"/><text x="214" y="144" font-size="15" fill="#5b4a2c">Quarto 2</text>
${q3?'<rect x="295" y="100" width="95" height="80" fill="#efe6d4"/><text x="309" y="144" font-size="15" fill="#5b4a2c">Quarto 3</text>':'<rect x="295" y="100" width="95" height="80" fill="#e2ecdf"/><text x="309" y="144" font-size="15" fill="#41604a">Home office</text>'}
<rect x="10" y="140" width="110" height="110" fill="#dfe9e4"/><text x="26" y="198" font-size="16" fill="#33524a">Cozinha</text>
<rect x="120" y="140" width="80" height="110" fill="#e8eef2"/><text x="134" y="198" font-size="15" fill="#3c5566">Banho</text>
<text x="214" y="224" font-size="14" fill="#66707e">Planta esquemática · ${u.area} m² · unidade ${u.numero}</text>`}
function renderDetalhe(){const u=unidadeAtual;if(!u)return;
$("#detalhe-titulo").innerHTML=`Unidade ${u.numero}, <em>${u.andar}º andar.</em>`;
$("#planta").innerHTML=plantaSVG(u);
$("#detalhe-texto").innerHTML=`<b>${u.quartos} quartos</b> · ${u.area} m² · ${u.vista} · status <b>${rotuloStatus[u.status]}</b><br>Valor de exemplo: <b>${dinheiro(u.preco)}</b>. Condomínio e condições reais só numa proposta de verdade; aqui é demonstração.`;
const pct=Number($("#entrada").value),meses=Number($("#prazo").value),s=simular(u.preco,pct,meses);
$("#entrada-rotulo").textContent=`${pct}% (${dinheiro(s.entrada)})`;
$("#simulacao").textContent=`Simulação demonstrativa: entrada de ${dinheiro(s.entrada)} e ${meses} parcelas de aproximadamente ${dinheiro(s.parcela)} (taxa fictícia de 0,95% ao mês).`;
$("#visita-unidade").innerHTML=`Unidade da visita: <b>${u.numero} (${u.andar}º andar, ${u.quartos} quartos, ${dinheiro(u.preco)})</b>`;
}
function renderVisitas(){
$("#sem-visitas").hidden=visitas.length>0;
$("#minhas-visitas").innerHTML=visitas.map(v=>`<div class="item"><div class="nota alta">✓</div><div><h3>Unidade ${escapar(v.unidadeNumero)} · ${escapar(v.data.split("-").reverse().join("/"))} às ${escapar(v.hora)}</h3><p>${escapar(v.nome)} · ${escapar(v.telefone)} · protocolo <b>${escapar(v.protocolo)}</b></p></div><div class="item-acoes"><button type="button" data-cancelar="${v.id}">Cancelar visita</button></div></div>`).join("");
document.querySelectorAll("[data-cancelar]").forEach(b=>b.onclick=()=>{visitas=visitas.filter(v=>v.id!==b.dataset.cancelar);render();toast("Visita cancelada.")});
}
document.querySelectorAll("#filtros-quartos button").forEach(b=>b.onclick=()=>{document.querySelectorAll("#filtros-quartos button").forEach(x=>x.classList.remove("ativo"));b.classList.add("ativo");render()});
$("#filtro-valor").onchange=render;$("#entrada").oninput=renderDetalhe;$("#prazo").onchange=renderDetalhe;
$("#btn-limpar-filtros").onclick=()=>{document.querySelectorAll("#filtros-quartos button").forEach(x=>x.classList.toggle("ativo",x.dataset.quartos===""));$("#filtro-valor").value="";render()};
$("#btn-quero-visitar").onclick=()=>{document.querySelector("#visita").scrollIntoView({behavior:"smooth"});$("#visita-nome").focus()};
$("#btn-testar").onclick=()=>{unidadeAtual=unidades.find(u=>u.status==="disponivel"&&u.quartos===3)||unidades.find(u=>u.status==="disponivel");andarAtual=unidadeAtual.andar;render();
const amanha=new Date(Date.now()+864e5);$("#visita-nome").value="Marina Costa";$("#visita-telefone").value="(35) 99999-0000";$("#visita-data").value=amanha.toISOString().slice(0,10);$("#visita-hora").value="10:30";
document.querySelector("#unidade").scrollIntoView({behavior:"smooth"});toast(`Escolhi a unidade ${unidadeAtual.numero} e preenchi a visita: confira e confirme.`)};
$("#visita-telefone").addEventListener("input",e=>e.target.value=mascaraTelefone(e.target.value));
$("#form-visita").addEventListener("submit",e=>{e.preventDefault();
const d={nome:$("#visita-nome").value.trim(),telefone:$("#visita-telefone").value,data:$("#visita-data").value,hora:$("#visita-hora").value,unidadeId:unidadeAtual&&unidadeAtual.status==="disponivel"?unidadeAtual.id:""};
const erro=validarVisita(d);$("#visita-sucesso").hidden=true;
if(erro){$("#visita-erro").textContent=erro;$("#visita-erro").hidden=false;return}
$("#visita-erro").hidden=true;
if(visitas.some(v=>v.unidadeId===d.unidadeId&&v.data===d.data&&v.hora===d.hora)){$("#visita-erro").textContent="Você já tem visita nesta unidade, data e horário.";$("#visita-erro").hidden=false;return}
const protocolo="VA-"+Math.random().toString(36).slice(2,8).toUpperCase();
visitas.unshift({id:"v"+Date.now(),...d,unidadeNumero:unidadeAtual.numero,protocolo});
render();$("#visita-sucesso").textContent=`Visita confirmada para a unidade ${unidadeAtual.numero}, ${d.data.split("-").reverse().join("/")} às ${d.hora}. Protocolo ${protocolo}.`;$("#visita-sucesso").hidden=false;
toast("Visita confirmada. Protocolo "+protocolo)});
$("#btn-restaurar").onclick=()=>{visitas=[];andarAtual=8;unidadeAtual=unidades.find(u=>u.andar===8&&u.status==="disponivel");$("#visita-sucesso").hidden=true;render();toast("Demonstração restaurada.")};
render();
}
