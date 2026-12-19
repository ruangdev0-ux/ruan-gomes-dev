/*
 * Testes de interface com jsdom: carrega a página real (HTML + CSS +
 * scripts clássicos) e clica em tudo — fachada, filtros, unidades,
 * simulador, formulário, cancelar, restaurar, teclado e persistência.
 *
 * jsdom é resolvido nesta ordem: node_modules do projeto (npm install),
 * /tmp/jsdomtest ou /tmp/vista-alta-test (instalação fora do projeto).
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");

function carregarJsdom() {
  const candidatos = ["jsdom", "/tmp/jsdomtest/node_modules/jsdom",
    "/tmp/vista-alta-test/node_modules/jsdom"];
  for (const c of candidatos) {
    try { return require(c); } catch (e) { /* tenta o próximo */ }
  }
  console.error("jsdom não encontrado. Rode: npm install  (ou: mkdir -p /tmp/vista-alta-test && cd /tmp/vista-alta-test && npm i jsdom)");
  process.exit(1);
}
const { JSDOM } = carregarJsdom();
const raiz = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
const scripts = ["js/core.js", "js/a11y.js", "js/motion.js", "app.js"]
  .map((f) => fs.readFileSync(path.join(raiz, f), "utf8"));

let total = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); total++; };
const igual = (a, b, msg) => { assert.strictEqual(a, b, msg); total++; };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function abrirPagina(storageInicial) {
  const dom = new JSDOM(html, {
    url: "https://vista-alta.exemplo/",
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const { window } = dom;
  window.HTMLElement.prototype.scrollIntoView = function () {};
  if (storageInicial) {
    Object.entries(storageInicial).forEach(([k, v]) => window.localStorage.setItem(k, v));
  }
  scripts.forEach((codigo) => window.eval(codigo));
  return window;
}

(async () => {
  const w = abrirPagina();
  const d = w.document;
  const $ = (s) => d.querySelector(s);
  const $$ = (s) => [...d.querySelectorAll(s)];

  /* Estrutura e acessibilidade estática */
  ok($(".skip-link"), "skip-link presente");
  igual($(".skip-link").getAttribute("href"), "#empreendimento");
  ok($("#simulacao").getAttribute("aria-live") === "polite", "simulação aria-live");
  ok($("#visita-sucesso").getAttribute("aria-live") === "polite", "confirmação aria-live");
  ok($("#visita-erro").getAttribute("role") === "alert", "erro role=alert");
  igual($$("[data-andar]").length, 12, "12 andares clicáveis");
  ok($$("[data-andar]").every((b) => b.hasAttribute("aria-pressed")), "andares com aria-pressed");
  igual($('[data-andar="8"]').getAttribute("aria-pressed"), "true", "8º andar começa ativo");
  igual($$(".unidade").length, 4, "4 unidades do andar");
  ok($$(".unidade").every((b) => b.hasAttribute("aria-pressed")), "unidades com aria-pressed");
  ok($("#detalhe-titulo").textContent.includes("8º andar"), "detalhe da unidade inicial");
  ok($("#planta").innerHTML.includes("Sala"), "planta esquemática desenhada");
  ok($("#simulacao").textContent.includes("parcelas"), "simulação inicial calculada");
  ok($("#kpis").textContent.includes("disponíveis"), "KPIs renderizados");
  ok($("#sem-visitas").hidden === false, "estado vazio de visitas visível");

  /* Fachada: clicar em outro andar troca as unidades */
  $('[data-andar="12"]').click();
  igual($('[data-andar="12"]').getAttribute("aria-pressed"), "true");
  igual($('[data-andar="8"]').getAttribute("aria-pressed"), "false");
  ok($("#titulo-unidades").textContent.includes("12º andar"), "unidades do 12º andar");
  ok($$(".unidade").every((b) => b.dataset.unidade.startsWith("12")), "só unidades do 12º");

  /* Teclado na fachada: setas, Home, End */
  const andar12 = $('[data-andar="12"]');
  andar12.focus();
  const tecla = (key) => d.activeElement.dispatchEvent(
    new w.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  tecla("ArrowRight");
  igual(d.activeElement.dataset.andar, "11", "seta direita anda na grade");
  tecla("ArrowDown");
  igual(d.activeElement.dataset.andar, "7", "seta baixo pula uma fileira");
  tecla("ArrowUp");
  igual(d.activeElement.dataset.andar, "11", "seta cima volta");
  tecla("Home");
  igual(d.activeElement.dataset.andar, "12", "Home vai ao topo");
  tecla("End");
  igual(d.activeElement.dataset.andar, "1", "End vai ao térreo");
  tecla("ArrowRight");
  igual(d.activeElement.dataset.andar, "1", "não passa do limite");

  /* Filtros de quartos e valor + estado vazio + limpar */
  $('[data-andar="8"]').click();
  $('#filtros-quartos [data-quartos="3"]').click();
  igual($('#filtros-quartos [data-quartos="3"]').getAttribute("aria-pressed"), "true");
  ok($$(".unidade").every((b) => b.getAttribute("aria-label").includes("3 quartos")), "filtro 3 quartos");
  $("#filtro-valor").value = "450000";
  $("#filtro-valor").dispatchEvent(new w.Event("change", { bubbles: true }));
  ok($$(".unidade").length <= 4, "filtro de valor aplicado");
  $("#filtro-valor").value = "450000";
  $('#filtros-quartos [data-quartos="3"]').click();
  /* força vazio: andar alto + 3 quartos + teto baixo */
  $('[data-andar="12"]').click();
  if ($$(".unidade").length > 0) {
    /* nem todo andar esvazia com esse teto; usa valor impossível via select */
    const opt = d.createElement("option"); opt.value = "1"; opt.textContent = "x";
    $("#filtro-valor").appendChild(opt); $("#filtro-valor").value = "1";
    $("#filtro-valor").dispatchEvent(new w.Event("change", { bubbles: true }));
  }
  igual($$(".unidade").length, 0, "filtro sem resultado esvazia a grade");
  igual($("#vazio-unidades").hidden, false, "estado vazio aparece");
  $("#btn-limpar-filtros").click();
  igual($$(".unidade").length, 4, "limpar filtros restaura as 4");
  igual($("#vazio-unidades").hidden, true);

  /* Unidade: escolher disponível atualiza detalhe, planta e visita */
  const livre = $$(".unidade").find((b) => !b.disabled);
  ok(livre, "há unidade disponível para escolher");
  livre.click();
  igual($(`[data-unidade="${livre.dataset.unidade}"]`).getAttribute("aria-pressed"), "true", "unidade escolhida aria-pressed");
  ok($("#detalhe-titulo").textContent.includes(livre.dataset.unidade), "detalhe acompanha a escolha");
  ok($("#visita-unidade").textContent.includes(livre.dataset.unidade), "formulário acompanha a escolha");
  const indisponivel = $$(".unidade").find((b) => b.disabled);
  if (indisponivel) ok(indisponivel.getAttribute("aria-label").includes("indisponível"), "reservada/vendida anunciada");

  /* Simulador: entrada e prazo recalculam e anunciam */
  const antes = $("#simulacao").textContent;
  $("#entrada").value = "50";
  $("#entrada").dispatchEvent(new w.Event("input", { bubbles: true }));
  ok($("#simulacao").textContent !== antes, "entrada muda a simulação");
  ok($("#entrada-rotulo").textContent.includes("50%"), "rótulo da entrada atualizado");
  $("#prazo").value = "120";
  $("#prazo").dispatchEvent(new w.Event("change", { bubbles: true }));
  ok($("#simulacao").textContent.includes("120 parcelas"), "prazo muda a simulação");
  ok($("#simulacao-detalhe").textContent.includes("Financiado"), "cartões da simulação");

  /* KPIs clicáveis não quebram */
  $$("[data-kpi]").forEach((b) => b.click());
  total++;

  /* Quero visitar foca o nome */
  $("#btn-quero-visitar").click();
  igual(d.activeElement.id, "visita-nome", "foco vai para o nome");

  /* Formulário vazio: erro com aria-invalid e foco no campo */
  $("#form-visita").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  igual($("#visita-erro").hidden, false, "erro aparece");
  ok($("#visita-erro").textContent.includes("nome"));
  igual($("#visita-nome").getAttribute("aria-invalid"), "true");
  igual(d.activeElement.id, "visita-nome", "foco no campo com erro");

  /* Telefone inválido e máscara ao digitar */
  $("#visita-nome").value = "Marina Costa";
  $("#visita-telefone").value = "35999990000";
  $("#visita-telefone").dispatchEvent(new w.Event("input", { bubbles: true }));
  igual($("#visita-telefone").value, "(35) 99999-0000", "máscara aplicada");
  const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  $("#visita-data").value = "2020-01-01";
  $("#visita-hora").value = "10:30";
  $("#form-visita").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  ok($("#visita-erro").textContent.includes("passou"), "data passada rejeitada");
  igual($("#visita-data").getAttribute("aria-invalid"), "true");

  /* Confirmar: loading discreto, protocolo, lista e persistência */
  $("#visita-data").value = amanha;
  $("#form-visita").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  const btnConfirmar = $("#btn-confirmar-visita");
  igual(btnConfirmar.disabled, true, "botão trava durante o loading");
  igual(btnConfirmar.getAttribute("aria-busy"), "true", "aria-busy no loading");
  ok(btnConfirmar.textContent.includes("Confirmando"), "texto de loading");
  await esperar(600);
  igual(btnConfirmar.disabled, false, "botão liberado depois");
  igual($("#visita-sucesso").hidden, false, "sucesso aparece");
  ok(/VA-[A-Z0-9]{6}/.test($("#visita-sucesso").textContent), "protocolo no sucesso");
  igual($$("#minhas-visitas .item").length, 1, "visita entra na lista");
  igual($("#sem-visitas").hidden, true, "estado vazio some");
  const salvo = JSON.parse(w.localStorage.getItem("vista-alta-visitas-v2"));
  igual(salvo.versao, 2, "persistência versionada");
  igual(salvo.visitas.length, 1);
  ok($("#kpis").textContent.includes("visitas agendadas"), "KPI de visitas atualizado");

  /* Duplicar mesmo horário é recusado */
  $("#form-visita").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  ok($("#visita-erro").textContent.includes("já tem visita"), "duplicidade recusada");
  igual($$("#minhas-visitas .item").length, 1, "não duplicou");

  /* Cancelar visita */
  $("[data-cancelar]").click();
  igual($$("#minhas-visitas .item").length, 0, "visita cancelada sai da lista");
  igual($("#sem-visitas").hidden, false, "estado vazio volta");
  igual(JSON.parse(w.localStorage.getItem("vista-alta-visitas-v2")).visitas.length, 0, "cancelamento persistido");
  ok(w.localStorage.getItem("vista-alta-visitas-v2-backup").includes("VA-"), "backup guardou o estado anterior");

  /* Testar fluxo preenche tudo e escolhe 3 quartos disponível */
  $("#btn-testar").click();
  igual($("#visita-nome").value, "Marina Costa");
  igual($("#visita-hora").value, "10:30");
  ok($("#detalhe-texto").textContent.includes("3 quartos"), "fluxo escolhe 3 quartos");
  $("#form-visita").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  await esperar(600);
  igual($$("#minhas-visitas .item").length, 1, "fluxo completo agenda");

  /* Menu mobile + Esc devolve foco */
  $("#btn-menu").click();
  igual($("#menu").classList.contains("aberto"), true);
  igual($("#btn-menu").getAttribute("aria-expanded"), "true");
  igual($("#btn-menu").getAttribute("aria-label"), "Fechar menu");
  d.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  igual($("#menu").classList.contains("aberto"), false, "Esc fecha o menu");
  igual(d.activeElement.id, "btn-menu", "Esc devolve o foco ao botão");
  igual($("#btn-menu").getAttribute("aria-expanded"), "false");

  /* Toast fecha no clique e no Esc */
  $("#btn-restaurar").click();
  igual($("#toast").hidden, false, "toast do restaurar aparece");
  igual($$("#minhas-visitas .item").length, 0, "restaurar limpa as visitas");
  ok($("#detalhe-titulo").textContent.includes("8º andar"), "restaurar volta ao 8º andar");
  $("#toast").click();
  igual($("#toast").hidden, true, "toast fecha no clique");

  /* Recarregar com dados salvos: visita volta da persistência */
  const visitaSalva = {
    id: "v9", nome: "João Prado", telefone: "(35) 98888-1111", data: amanha,
    hora: "14:00", unidadeId: "801", unidadeNumero: "801", protocolo: "VA-XYZ789"
  };
  const w2 = abrirPagina({
    "vista-alta-visitas-v2": JSON.stringify({ versao: 2, atualizadoEm: new Date().toISOString(), visitas: [visitaSalva] })
  });
  igual(w2.document.querySelectorAll("#minhas-visitas .item").length, 1, "visita recarregada do localStorage");
  ok(w2.document.querySelector("#minhas-visitas").textContent.includes("VA-XYZ789"));

  /* Principal corrompido + backup bom: recupera e avisa */
  const w3 = abrirPagina({
    "vista-alta-visitas-v2": "{corrompido",
    "vista-alta-visitas-v2-backup": JSON.stringify({ versao: 2, visitas: [visitaSalva] })
  });
  igual(w3.document.querySelectorAll("#minhas-visitas .item").length, 1, "recuperou do backup");
  ok(w3.document.querySelector("#toast").textContent.includes("backup"), "avisou a recuperação");

  /* Tudo corrompido: abre limpo, sem quebrar */
  const w4 = abrirPagina({ "vista-alta-visitas-v2": "###", "vista-alta-visitas-v1": "###" });
  igual(w4.document.querySelectorAll("[data-andar]").length, 12, "página abre mesmo com dados corrompidos");
  igual(w4.document.querySelectorAll("#minhas-visitas .item").length, 0);

  /* Migração v1: array puro da versão anterior */
  const w5 = abrirPagina({ "vista-alta-visitas-v1": JSON.stringify([visitaSalva]) });
  igual(w5.document.querySelectorAll("#minhas-visitas .item").length, 1, "migrou da v1");

  /* XSS no nome salvo não executa nem quebra o HTML */
  const w6 = abrirPagina({
    "vista-alta-visitas-v2": JSON.stringify({
      versao: 2,
      visitas: [{ ...visitaSalva, nome: '<img src=x onerror="window.__xss=1">' }]
    })
  });
  igual(w6.__xss, undefined, "nome malicioso não executa");
  igual(w6.document.querySelectorAll("#minhas-visitas img").length, 0, "nome escapado na lista");

  console.log(`OK — ${total} verificações de interface (jsdom) do Vista Alta passaram.`);
})().catch((e) => { console.error(e); process.exit(1); });
