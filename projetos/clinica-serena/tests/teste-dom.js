"use strict";
/* Simulação de DOM da Clínica Serena: clica em tudo que é clicável
   (menu/Esc, cartões, passos, teclado nos chips, primeiro horário livre,
   convênios, validações, loading, confirmação/protocolo, .ics, remarcar,
   cancelar, FAQ, persistência, corrupção e migração v1).

   jsdom NÃO é dependência do projeto: ele é resolvido de fora, via
   NODE_PATH apontando para uma instalação em /tmp, por exemplo:
     NODE_PATH=/tmp/jsdomtest/node_modules npm test
   Sem jsdom acessível, este arquivo pula graciosamente (exit 0) e o
   restante da suíte roda normalmente. */
let JSDOM;
try {
  ({ JSDOM } = require("jsdom"));
} catch (erro) {
  console.log("skip - teste-dom: jsdom não encontrado (rode com NODE_PATH=/tmp/jsdomtest/node_modules).");
  process.exit(0);
}
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const RAIZ = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8")
  .replace(/<link[^>]+fonts\.googleapis[^>]*>/g, "")
  .replace(/<link[^>]+preconnect[^>]*>/g, "");
const scripts = ["js/core.js", "js/a11y.js", "js/motion.js", "app.js"]
  .map((f) => fs.readFileSync(path.join(RAIZ, f), "utf8"));

let passaram = 0;
function ok(nome, condicao) {
  assert.ok(condicao, nome);
  passaram++;
  console.log("ok - " + nome);
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

function abrirPagina(storageInicial) {
  const dom = new JSDOM(html, {
    url: "https://serena.exemplo/",
    runScripts: "dangerously",
    pretendToBeVisual: true,
  });
  const { window } = dom;
  // Stubs do que o jsdom não implementa
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.URL.createObjectURL = () => "blob:fake";
  window.URL.revokeObjectURL = () => {};
  window.__downloads = [];
  window.HTMLAnchorElement.prototype.click = function () {
    if (this.download) { window.__downloads.push(this.download); return; }
    this.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
  };
  if (storageInicial) {
    Object.entries(storageInicial).forEach(([k, v]) => window.localStorage.setItem(k, v));
  }
  scripts.forEach((codigo) => window.eval(codigo));
  // DOMContentLoaded já passou quando avaliamos manualmente: dispara p/ a11y/motion
  window.document.dispatchEvent(new window.Event("DOMContentLoaded", { bubbles: true }));
  return window;
}

function tecla(window, elemento, key) {
  elemento.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}
function digitar(window, campo, valor) {
  campo.value = valor;
  campo.dispatchEvent(new window.Event("input", { bubbles: true }));
}

async function principal() {
  const window = abrirPagina();
  const d = window.document;
  const $ = (s) => d.querySelector(s);
  const $$ = (s) => Array.from(d.querySelectorAll(s));
  await espera(30);

  /* Estrutura e render inicial */
  ok("skip-link presente e aponta p/ #conteudo", $(".skip-link") && $(".skip-link").getAttribute("href") === "#conteudo");
  ok("4 cartões de especialidade com aria-pressed", $$("[data-especialidade]").length === 4 &&
    $$("[data-especialidade]").every((b) => b.hasAttribute("aria-pressed")));
  ok("5 profissionais com botão de agendar", $$("[data-profissional-card]").length === 5);
  ok("10 dias úteis renderizados", $$("[data-data]").length === 10);
  ok("11 horários renderizados, algum livre e algum ocupado",
    $$("[data-horario]").length === 11 &&
    $$("[data-horario]").some((b) => !b.disabled) &&
    $$("[data-horario]").some((b) => b.disabled));
  ok("estado vazio inicial com CTA", $(".estado-vazio") && $(".estado-vazio a"));
  ok("resumo ao vivo preenchido", $("#resumo-especialidade").textContent !== "—");
  ok("aviso de horários é aria-live", $("#aviso-horarios").getAttribute("aria-live") === "polite");
  ok("região de anúncios existe", !!$("#anuncios"));

  /* Menu mobile + Esc devolve foco */
  const btnMenu = $("#btn-menu");
  btnMenu.click();
  ok("menu abre com aria-expanded", $("#menu-principal").classList.contains("aberto") &&
    btnMenu.getAttribute("aria-expanded") === "true");
  tecla(window, d.body, "Escape");
  await espera(20);
  ok("Esc fecha o menu", !$("#menu-principal").classList.contains("aberto") &&
    btnMenu.getAttribute("aria-expanded") === "false");
  btnMenu.click();
  $("#menu-principal a").click();
  ok("clicar em link do menu fecha o menu", !$("#menu-principal").classList.contains("aberto"));

  /* Cartão de especialidade sincroniza select + aria-pressed */
  $("[data-especialidade='dermatologia']").click();
  ok("especialidade pelo cartão", $("#campo-especialidade").value === "dermatologia" &&
    $("[data-especialidade='dermatologia']").getAttribute("aria-pressed") === "true" &&
    $("[data-especialidade='dermatologia']").classList.contains("selecionada"));
  ok("profissionais filtrados pela especialidade",
    Array.from($("#campo-profissional").options).every((o) => o.value === "helena-prado"));

  /* Cartão de profissional troca especialidade+profissional */
  $("[data-profissional-card='sofia-mendes']").click();
  ok("profissional pelo cartão", $("#campo-especialidade").value === "pediatria" &&
    $("#campo-profissional").value === "sofia-mendes");

  /* Passos clicáveis levam o foco */
  $("[data-passo='dados']").click();
  ok("passo 4 foca no nome", d.activeElement === $("#campo-nome"));
  $("[data-passo='especialidade']").click();
  ok("passo 1 foca na especialidade", d.activeElement === $("#campo-especialidade"));

  /* Teclado nos chips: setas, Home, End */
  const datas = $$("[data-data]");
  datas[0].focus();
  tecla(window, datas[0], "ArrowRight");
  ok("seta direita anda nos dias", d.activeElement === $$("[data-data]")[1]);
  tecla(window, d.activeElement, "End");
  ok("End vai ao último dia", d.activeElement === $$("[data-data]")[9]);
  tecla(window, d.activeElement, "ArrowRight");
  ok("seta volta ao primeiro dia (wrap)", d.activeElement === $$("[data-data]")[0]);
  tecla(window, d.activeElement, "Home");
  ok("Home fica no primeiro dia", d.activeElement === $$("[data-data]")[0]);

  /* Clique em dia/horário mantém foco no chip re-renderizado */
  const segundoDia = $$("[data-data]")[1];
  const valorDia = segundoDia.getAttribute("data-data");
  segundoDia.focus(); segundoDia.click();
  await espera(20);
  ok("foco restaurado no dia após re-render",
    d.activeElement.getAttribute && d.activeElement.getAttribute("data-data") === valorDia);
  const livre = $$("[data-horario]").find((b) => !b.disabled);
  const valorHora = livre.getAttribute("data-horario");
  livre.focus(); livre.click();
  await espera(20);
  ok("horário selecionado com aria-pressed",
    $("[data-horario='" + valorHora + "']").getAttribute("aria-pressed") === "true");
  ok("foco restaurado no horário após re-render",
    d.activeElement.getAttribute && d.activeElement.getAttribute("data-horario") === valorHora);
  ok("resumo mostra dia e horário", $("#resumo-quando").textContent.includes(valorHora));

  /* Setas nos horários pulam ocupados */
  const livres = $$("[data-horario]").filter((b) => !b.disabled);
  livres[0].focus();
  tecla(window, livres[0], "ArrowRight");
  ok("seta nos horários cai em horário livre", !d.activeElement.disabled &&
    d.activeElement.hasAttribute("data-horario"));

  /* Primeiro horário livre */
  $("#btn-primeiro-livre").click();
  await espera(80);
  ok("primeiro horário livre seleciona dia+hora",
    $$("[data-horario]").some((b) => b.getAttribute("aria-pressed") === "true"));
  ok("primeiro horário livre anuncia", $("#anuncios").textContent.includes("Primeiro horário livre"));

  /* Convênios */
  $("[data-convenio='Vida Plena']").click();
  ok("convênio selecionado sincroniza aria/classe/resumo",
    $("[data-convenio='Vida Plena']").getAttribute("aria-pressed") === "true" &&
    $("[data-convenio='Vida Plena']").classList.contains("selecionado") &&
    $("#resumo-convenio").textContent === "Vida Plena");

  /* Validações: sem nome, nome sem sobrenome, DDD inexistente */
  const form = $("#form-agendamento");
  const enviar = () => form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  digitar(window, $("#campo-nome"), "");
  digitar(window, $("#campo-telefone"), "");
  enviar();
  ok("submit vazio mostra erro e marca campo", !$("#erro-formulario").hidden &&
    $("#campo-nome").getAttribute("aria-invalid") === "true");
  digitar(window, $("#campo-nome"), "Maria");
  digitar(window, $("#campo-telefone"), "35999990000");
  ok("máscara de telefone formata", $("#campo-telefone").value === "(35) 99999-0000");
  enviar();
  ok("nome sem sobrenome é barrado pela validação complementar",
    /sobrenome/.test($("#erro-formulario").textContent));
  digitar(window, $("#campo-nome"), "Maria Silva");
  digitar(window, $("#campo-telefone"), "00999990000");
  enviar();
  ok("DDD inexistente é barrado e marca telefone",
    /DDD 00/.test($("#erro-formulario").textContent) &&
    $("#campo-telefone").getAttribute("aria-invalid") === "true" &&
    d.activeElement === $("#campo-telefone"));
  digitar(window, $("#campo-telefone"), "35999990000");
  ok("corrigir o campo limpa aria-invalid", !$("#campo-telefone").hasAttribute("aria-invalid"));

  /* Confirmação com loading */
  enviar();
  const btnConfirmar = $("#btn-confirmar");
  ok("loading: botão travado com aria-busy e spinner",
    btnConfirmar.disabled && btnConfirmar.getAttribute("aria-busy") === "true" &&
    btnConfirmar.innerHTML.includes("spinner"));
  enviar(); // duplo submit durante loading
  await espera(650);
  ok("confirmação visível com protocolo SER-",
    !$("#confirmacao").hidden && /SER-\d{5}/.test($("#confirmacao-resumo").textContent));
  ok("confirmação mostra convênio e paciente",
    $("#confirmacao-resumo").textContent.includes("Vida Plena") &&
    $("#confirmacao-resumo").textContent.includes("Maria Silva"));
  ok("loading restaurado após confirmar",
    !btnConfirmar.disabled && btnConfirmar.textContent.includes("Confirmar agendamento"));
  ok("duplo submit não duplicou", $$(".agendamento").length === 1);
  ok("persistiu no envelope v2", (() => {
    const bruto = window.localStorage.getItem("clinica-serena-agendamentos-v2");
    const env = JSON.parse(bruto);
    return env.versao === 2 && env.agendamentos.length === 1;
  })());

  /* .ics da confirmação e da lista */
  $("#btn-baixar-ics").click();
  ok("download .ics da confirmação", window.__downloads.some((n) => /^consulta-SER-\d{5}\.ics$/.test(n)));
  $("[data-ics]").click();
  ok("download .ics da lista", window.__downloads.length >= 2);

  /* Esc fecha confirmação e devolve foco */
  tecla(window, d.body, "Escape");
  ok("Esc fecha confirmação e foca no confirmar",
    $("#confirmacao").hidden && d.activeElement === btnConfirmar);

  /* Remarcar: mantém antigo até confirmar o novo */
  const textoAntigo = $(".agendamento").textContent;
  $("[data-remarcar]").click();
  ok("remarcar mostra aviso e mantém o antigo na lista",
    !$("#aviso-remarcar").hidden && $$(".agendamento").length === 1);
  $("#btn-primeiro-livre").click();
  enviar();
  await espera(650);
  ok("remarcação confirmada substitui sem duplicar", $$(".agendamento").length === 1 &&
    $(".agendamento").textContent !== textoAntigo);
  ok("aviso de remarcar some após confirmar", $("#aviso-remarcar").hidden);

  /* Agendar outra limpa formulário */
  $("#btn-agendar-outra").click();
  ok("agendar outra limpa nome/telefone e fecha confirmação",
    $("#campo-nome").value === "" && $("#confirmacao").hidden);

  /* Segundo agendamento + fechar confirmação pelo botão */
  $("#btn-primeiro-livre").click();
  digitar(window, $("#campo-nome"), "João Souza");
  digitar(window, $("#campo-telefone"), "35988887777");
  enviar();
  await espera(650);
  ok("segundo agendamento entra na lista", $$(".agendamento").length === 2);
  $("#btn-fechar-confirmacao").click();
  ok("botão fechar esconde a confirmação", $("#confirmacao").hidden);

  /* FAQ abre/fecha (details nativo) */
  const detalhe = $(".faq details");
  detalhe.querySelector("summary").click();
  ok("FAQ abre", detalhe.open === true);
  detalhe.querySelector("summary").click();
  ok("FAQ fecha", detalhe.open === false);

  /* Cancelar libera e anuncia; cancelar todos volta ao vazio */
  $("[data-cancelar]").click();
  ok("cancelar remove um e anuncia", $$(".agendamento").length === 1 &&
    /cancelada/.test($("#aviso-agendamentos").textContent));
  $("[data-cancelar]").click();
  ok("cancelar todos volta ao estado vazio", !!$(".estado-vazio"));

  /* Persistência entre aberturas + backup + corrupção */
  $("#btn-primeiro-livre").click();
  digitar(window, $("#campo-nome"), "Ana Lima");
  digitar(window, $("#campo-telefone"), "35977776666");
  enviar();
  await espera(650);
  const gravado = {
    "clinica-serena-agendamentos-v2": window.localStorage.getItem("clinica-serena-agendamentos-v2"),
    "clinica-serena-agendamentos-v2-backup": window.localStorage.getItem("clinica-serena-agendamentos-v2-backup"),
  };
  ok("backup gravado após nova gravação", !!gravado["clinica-serena-agendamentos-v2-backup"]);

  const janela2 = abrirPagina(gravado);
  await espera(30);
  ok("reabrir a página restaura agendamentos",
    janela2.document.querySelectorAll(".agendamento").length === 1 &&
    janela2.document.body.textContent.includes("Ana Lima"));

  const janela3 = abrirPagina({
    "clinica-serena-agendamentos-v2": "{corrompido!!!",
    "clinica-serena-agendamentos-v2-backup": gravado["clinica-serena-agendamentos-v2"],
  });
  await espera(30);
  ok("cópia principal corrompida recupera do backup na abertura",
    janela3.document.querySelectorAll(".agendamento").length === 1);

  const janela4 = abrirPagina({
    "clinica-serena-agendamentos-v1": JSON.stringify([{
      id: "legado-1", protocolo: "SER-00007", especialidadeId: "pediatria",
      especialidadeNome: "Pediatria", profissionalId: "sofia-mendes",
      profissionalNome: "Dra. Sofia Mendes", data: "2026-12-22", horario: "08:50",
      nome: "Legado Silva", telefone: "(35) 99999-0000",
    }]),
  });
  await espera(30);
  ok("formato legado v1 é migrado na abertura",
    janela4.document.body.textContent.includes("Legado Silva"));

  console.log("\n" + passaram + " verificações de DOM (jsdom) passaram.");
}

principal().catch((erro) => {
  console.error("FALHOU:", erro.message);
  process.exit(1);
});
