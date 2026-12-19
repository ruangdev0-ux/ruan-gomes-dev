/*
 * Testes de interface do Farol Prospecção com jsdom: carrega o
 * index.html de verdade, executa os scripts clássicos na ordem e
 * clica em tudo que aparece (fluxo completo como cliente).
 *
 * O jsdom NÃO é dependência do projeto (o site abre em file:// sem
 * instalar nada). Para rodar esta parte:
 *   mkdir -p /tmp/farol-jsdom && cd /tmp/farol-jsdom && npm init -y && npm i jsdom
 * ou aponte JSDOM_PATH para uma instalação existente.
 * Sem jsdom, o teste avisa e pula (não finge que passou).
 */
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const raiz = path.join(__dirname, "..");

function carregarJsdom() {
  const candidatos = [
    process.env.JSDOM_PATH,
    "/tmp/farol-jsdom/node_modules/jsdom",
    "/tmp/jsdomtest/node_modules/jsdom",
    "jsdom"
  ].filter(Boolean);
  for (const c of candidatos) {
    try { return require(c); } catch (e) { /* tenta o próximo */ }
  }
  return null;
}

const jsdom = carregarJsdom();
if (!jsdom) {
  console.log("PULADO — jsdom não encontrado (instale em /tmp/farol-jsdom para rodar o teste de interface).");
  process.exit(0);
}
const { JSDOM } = jsdom;

let total = 0;
function ok(condicao, nome) { total++; assert.ok(condicao, nome); }
function igual(atual, esperado, nome) { total++; assert.strictEqual(atual, esperado, nome); }
const espera = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
  const dom = new JSDOM(html, {
    url: "https://farol.local/index.html" /* jsdom bloqueia localStorage em origem file:// opaca */,
    runScripts: "dangerously",
    pretendToBeVisual: true
  });
  const { window } = dom;
  const { document } = window;
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  /* Mocks do que o jsdom não implementa (antes de clicar) */
  let confirmar = true;
  window.confirm = () => confirmar;
  window.HTMLElement.prototype.scrollIntoView = function () {};
  let copiado = null;
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText: texto => { copiado = texto; return Promise.resolve(); } }
  });
  window.URL.createObjectURL = () => "blob:farol-teste";
  window.URL.revokeObjectURL = () => {};

  /* Executa os scripts clássicos na mesma ordem do index.html */
  for (const arquivo of ["js/core.js", "js/a11y.js", "js/motion.js", "app.js"]) {
    window.eval(fs.readFileSync(path.join(raiz, arquivo), "utf8"));
  }
  await espera(60);

  /* --- partida: lista, KPIs, mensagem, loading encerrado --- */
  ok(window.FarolCore && window.FarolA11y && window.FarolMotion, "módulos clássicos carregaram");
  igual($$("#prospectos .item").length, 8, "8 prospectos de exemplo renderizados");
  igual($("#carregando").hidden, true, "esqueleto de carregamento saiu");
  igual($("#prospectos").hidden, false, "lista visível após o carregamento");
  igual($$("#kpis .kpi").length, 4, "4 KPIs clicáveis");
  ok($("#resumo-lista").textContent.includes("8 de 8"), "resumo da lista anuncia o total");
  ok($("#mensagem-texto").value.includes("Sem compromisso"), "mensagem pronta gerada na partida");
  ok($("#mensagem-contagem").textContent.includes("caracteres"), "contagem de caracteres visível");
  ok($(".skip-link"), "skip-link presente");
  ok($("#toast").getAttribute("aria-live") === "polite", "toast é região aria-live");
  ok($$("#prospectos .badge").length >= 8, "badges de status/retorno nos cards");
  const primeiro = $("#prospectos .item h3").textContent;
  ok(primeiro.length > 0, "primeiro do dia: " + primeiro);

  /* --- menu móvel --- */
  $("#btn-menu").click();
  ok($("#menu").classList.contains("aberto"), "menu abre");
  igual($("#btn-menu").getAttribute("aria-expanded"), "true", "aria-expanded acompanha o menu");
  $$("#menu a")[0].click();
  ok(!$("#menu").classList.contains("aberto"), "menu fecha ao navegar");

  /* --- navegação Retornos filtra --- */
  document.querySelector('[data-nav-filtro="retorno"]').click();
  ok($$("#prospectos .item").every(i => i.textContent.includes("Retorno hoje")),
    "nav Retornos só mostra quem vence hoje");
  document.querySelector('#filtros-status [data-status=""]').click();
  igual($$("#prospectos .item").length, 8, "filtro Todos volta a lista inteira");

  /* --- KPIs filtram e desfazem --- */
  document.querySelector('[data-kpi="respondeu"]').click();
  igual($$("#prospectos .item").length, 1, "KPI Responderam filtra");
  document.querySelector('[data-kpi="respondeu"]').click();
  igual($$("#prospectos .item").length, 8, "clicar de novo no KPI limpa o filtro");

  /* --- busca + atalho de teclado --- */
  const busca = $("#busca");
  busca.value = "padaria";
  busca.dispatchEvent(new window.Event("input", { bubbles: true }));
  igual($$("#prospectos .item").length, 1, "busca encontra a padaria");
  busca.value = "nada-aqui-xyz";
  busca.dispatchEvent(new window.Event("input", { bubbles: true }));
  igual($("#vazio").hidden, false, "estado vazio aparece sem resultado");
  $("#btn-limpar").click();
  igual($$("#prospectos .item").length, 8, "limpar busca/filtros restaura a lista");
  document.body.focus();
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "/", bubbles: true }));
  igual(document.activeElement, busca, "atalho / foca a busca");
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  igual(document.activeElement, busca, "atalho Ctrl+K foca a busca");

  /* --- filtro por segmento --- */
  const seg = $("#filtro-segmento");
  seg.value = "Clínica";
  seg.dispatchEvent(new window.Event("change", { bubbles: true }));
  igual($$("#prospectos .item").length, 1, "filtro por segmento funciona");
  seg.value = "";
  seg.dispatchEvent(new window.Event("change", { bubbles: true }));

  /* --- status pelo card: contatado agenda retorno em 2 dias --- */
  const selectNovo = document.querySelector('[data-status-de="p1"]');
  selectNovo.value = "contatado";
  selectNovo.dispatchEvent(new window.Event("change", { bubbles: true }));
  ok($("#toast").textContent.includes("Contatado"), "toast confirma a troca de status");
  const salvo = JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"));
  igual(salvo.versao, 2, "persistiu no formato v2");
  igual(salvo.dados.find(p => p.id === "p1").retornoEm, 2, "contatado ganhou retorno em 2 dias");

  /* --- adiar retorno --- */
  const antes = JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"))
    .dados.find(p => p.id === "p3").retornoEm;
  document.querySelector('[data-adiar="p3"]').click();
  const depois = JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"))
    .dados.find(p => p.id === "p3").retornoEm;
  igual(depois, antes + 2, "adiar soma 2 dias ao retorno");

  /* --- mensagem pronta de um card + copiar (Clipboard API) --- */
  document.querySelector('[data-mensagem="p3"]').click();
  ok($("#mensagem-texto").value.includes("Loja Vest Bem"), "mensagem do card selecionado");
  $("#btn-copiar").click();
  await espera(30);
  ok(copiado && copiado.includes("Loja Vest Bem"), "copiar usou a Clipboard API");
  ok($("#mensagem-feedback").textContent.includes("copiada"), "feedback de sucesso ao copiar");
  igual($("#mensagem-feedback").hidden, false, "feedback visível");

  /* --- copiar com fallback (clipboard nega, execCommand salva) --- */
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: { writeText: () => Promise.reject(new Error("negado")) }
  });
  document.execCommand = () => true;
  $("#btn-copiar").click();
  await espera(30);
  ok($("#mensagem-feedback").textContent.includes("copiada"), "fallback execCommand copia quando a API nega");

  /* --- copiar sem nenhum caminho: erro orienta a cópia manual --- */
  document.execCommand = () => false;
  $("#btn-copiar").click();
  await espera(30);
  ok($("#mensagem-feedback").textContent.includes("manualmente"), "sem cópia automática, orienta a manual");
  ok($("#mensagem-feedback").classList.contains("erro-feedback"), "feedback de erro tem estilo próprio");

  /* --- validação da mensagem antes de copiar/marcar --- */
  $("#mensagem-texto").value = "";
  $("#btn-copiar").click();
  await espera(10);
  ok($("#mensagem-feedback").textContent.includes("vazia"), "mensagem vazia não copia e explica");
  $("#btn-marcar-enviado").click();
  ok($("#mensagem-feedback").textContent.includes("vazia"), "mensagem vazia não marca como enviado");
  $("#btn-regenerar").click();
  ok($("#mensagem-texto").value.length > 50, "gerar de novo repõe a mensagem");

  /* --- marcar como enviado: status + retorno 2 dias --- */
  $("#btn-marcar-enviado").click();
  const aposEnvio = JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"))
    .dados.find(p => p.id === "p3");
  igual(aposEnvio.status, "contatado", "marcar enviado muda o status");
  igual(aposEnvio.retornoEm, 2, "marcar enviado agenda retorno em 2 dias");
  ok($("#mensagem-feedback").textContent.includes("2 dias"), "feedback do envio explica o retorno");

  /* --- diálogo: abrir, erro de validação, contato inválido, salvar --- */
  $("#btn-novo").click();
  const dialogo = $("#dialogo");
  ok(dialogo.open || dialogo.hasAttribute("open"), "diálogo de novo prospecto abre");
  $("#formulario").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  igual($("#erro").hidden, false, "salvar vazio mostra erro");
  ok($("#erro").textContent.includes("empresa"), "erro aponta a empresa");
  igual($("#campo-empresa").getAttribute("aria-invalid"), "true", "campo inválido marcado para leitor de tela");

  $("#campo-empresa").value = "Bistrô Sabor & Arte";
  $("#campo-segmento").value = "Alimentação";
  $("#campo-cidade").value = "Passos/MG";
  $("#campo-contato").value = "contato-quebrado!!";
  $("#formulario").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  ok($("#erro").textContent.toLowerCase().includes("contato"), "contato inválido é barrado");
  igual($("#campo-contato").getAttribute("aria-invalid"), "true", "contato inválido marcado");

  $("#campo-contato").value = "@bistro.sabor";
  $("#campo-retorno").value = "4";
  $("#formulario").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  ok(!(dialogo.open || dialogo.hasAttribute("open")), "salvar válido fecha o diálogo");
  ok(document.body.textContent.includes("Bistrô Sabor & Arte"), "prospecto novo entrou na lista");
  ok($("#mensagem-texto").value.includes("Bistrô Sabor & Arte"), "mensagem do prospecto novo gerada");
  igual(document.activeElement, $("#btn-novo"), "foco volta para quem abriu o diálogo");

  /* --- editar pelo card --- */
  const idNovo = JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"))
    .dados.find(p => p.empresa.includes("Bistrô")).id;
  document.querySelector('[data-editar="' + idNovo + '"]').click();
  igual($("#campo-empresa").value, "Bistrô Sabor & Arte", "editar preenche o formulário");
  igual($("#dialogo-titulo").textContent, "Editar prospecto", "título do diálogo muda ao editar");
  $("#campo-cidade").value = "Franca/SP";
  $("#formulario").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  igual(JSON.parse(window.localStorage.getItem("farol-prospeccao-v2"))
    .dados.find(p => p.id === idNovo).cidade, "Franca/SP", "edição persistiu");

  /* --- Esc e cancelar fecham sem salvar --- */
  $("#btn-novo").click();
  $("#campo-empresa").value = "Não Deve Salvar";
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await espera(10);
  ok(!(dialogo.open || dialogo.hasAttribute("open")), "Esc fecha o diálogo");
  ok(!document.body.textContent.includes("Não Deve Salvar"), "Esc não salvou nada");
  $("#btn-novo").click();
  $("#btn-cancelar").click();
  ok(!(dialogo.open || dialogo.hasAttribute("open")), "Cancelar fecha o diálogo");
  $("#btn-novo").click();
  $("#btn-fechar").click();
  ok(!(dialogo.open || dialogo.hasAttribute("open")), "botão × fecha o diálogo");

  /* --- testar fluxo (guia de 30 segundos) --- */
  $("#btn-testar").click();
  igual($("#campo-empresa").value, "Padaria Trigo Real Teste", "testar fluxo preenche o exemplo");
  $("#formulario").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  ok(document.body.textContent.includes("Padaria Trigo Real Teste"), "exemplo do guia foi salvo");

  /* --- excluir: cancelar mantém, confirmar remove --- */
  confirmar = false;
  const totalAntes = $$("#prospectos .item").length;
  document.querySelector('[data-excluir="p8"]').click();
  igual($$("#prospectos .item").length, totalAntes, "cancelar a exclusão mantém o prospecto");
  confirmar = true;
  document.querySelector('[data-excluir="p8"]').click();
  igual($$("#prospectos .item").length, totalAntes - 1, "confirmar a exclusão remove o prospecto");

  /* --- exportar CSV e restaurar exemplos --- */
  $("#btn-exportar").click();
  ok($("#toast").textContent.includes("CSV exportado"), "exportar CSV confirma no toast");
  $("#toast").click();
  igual($("#toast").hidden, true, "clicar no toast fecha o aviso");
  $("#btn-restaurar").click();
  igual($$("#prospectos .item").length, 8, "restaurar volta aos 8 exemplos");
  ok($("#mensagem-texto").value.length > 50, "mensagem regenerada após restaurar");

  /* --- estado vazio cadastra direto --- */
  busca.value = "zzz-sem-resultado";
  busca.dispatchEvent(new window.Event("input", { bubbles: true }));
  $("#btn-vazio-novo").click();
  ok(dialogo.open || dialogo.hasAttribute("open"), "cadastrar pelo estado vazio abre o diálogo");
  $("#btn-cancelar").click();
  $("#btn-limpar").click();
  igual($$("#prospectos .item").length, 8, "lista restaurada ao fim do fluxo");

  /* --- backup existe após salvamentos --- */
  ok(window.localStorage.getItem("farol-prospeccao-v2-backup"), "cópia de segurança gravada");

  console.log("OK — " + total + " verificações de interface (jsdom, clicando em tudo) passaram.");
  window.close();
}

main().catch(erro => {
  console.error("FALHOU —", erro && erro.message ? erro.message : erro);
  process.exit(1);
});
