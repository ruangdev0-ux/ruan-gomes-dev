/*
 * FechaCerto CRM — testes de interface (DOM) com jsdom.
 * Clica em tudo que a tela oferece: menu, navegação por etapa,
 * testar fluxo, cadastrar (válido e inválido), editar, excluir,
 * setas do card, teclado, arrastar e soltar, filtros, busca,
 * estado vazio, indicadores, CSV, restaurar, diálogo (Esc,
 * backdrop, foco de retorno), toast, alerta de corrupção e
 * persistência entre "recarregamentos".
 *
 * jsdom não é dependência do projeto (site estático, sem build):
 * o teste procura em node_modules local e, se não achar, no
 * ambiente de testes em /tmp/jsdomtest.
 */
"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");

let JSDOM;
try {
  ({ JSDOM } = require("jsdom"));
} catch (e) {
  ({ JSDOM } = require("/tmp/jsdomtest/node_modules/jsdom"));
}

const raiz = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
const css = fs.readFileSync(path.join(raiz, "styles.css"), "utf8");
const scripts = ["js/core.js", "js/a11y.js", "js/motion.js", "app.js"].map((arquivo) =>
  fs.readFileSync(path.join(raiz, arquivo), "utf8")
);

let total = 0;
function ok(condicao, mensagem) {
  total++;
  assert.ok(condicao, mensagem);
}
function igual(atual, esperado, mensagem) {
  total++;
  assert.strictEqual(atual, esperado, mensagem);
}
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function criarPagina(preparar) {
  const dom = new JSDOM(html, {
    url: "https://fechacerto.exemplo/",
    runScripts: "outside-only",
    pretendToBeVisual: true
  });
  const { window } = dom;
  const { document } = window;

  // APIs que o jsdom não implementa, mas o navegador sim.
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {} }));
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.confirm = () => true;
  const blobs = [];
  window.URL.createObjectURL = (blob) => {
    blobs.push(blob);
    return "blob:teste-" + blobs.length;
  };
  window.URL.revokeObjectURL = () => {};

  // Download do CSV não navega no teste (o blob já foi capturado).
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("a[download]")) e.preventDefault();
  }, true);
  if (preparar) preparar(window);
  scripts.forEach((codigo) => window.eval(codigo));

  return { window, document, blobs, $: (s) => document.querySelector(s), $$: (s) => [...document.querySelectorAll(s)] };
}

function digitar(pagina, seletor, valor) {
  const campo = pagina.$(seletor);
  campo.value = valor;
  campo.dispatchEvent(new pagina.window.Event("input", { bubbles: true }));
  campo.dispatchEvent(new pagina.window.Event("change", { bubbles: true }));
  return campo;
}

function tecla(pagina, elemento, key) {
  elemento.dispatchEvent(
    new pagina.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
  );
}

async function principal() {
  /* ---------- Verificações estáticas de acessibilidade/visual ---------- */
  ok(css.includes(":focus-visible"), "CSS tem foco visível (antes: zero :focus)");
  ok((css.match(/:focus/g) || []).length >= 5, "foco visível cobre hero, cards e campos");
  ok(css.includes("prefers-reduced-motion"), "CSS respeita movimento reduzido");
  ok(css.includes("scroll-snap-type"), "funil mobile rola com snap");
  ok(css.includes("--alvo-toque: 44px"), "alvo de toque mínimo de 44px tokenizado");
  ok(html.includes('class="skip-link"'), "skip-link presente");
  ok(html.includes('aria-live="polite"'), "regiões aria-live presentes");
  ok(!(html + css + scripts.join("")).toLowerCase().includes(["vor", "tyx"].join("")), "zero menção a outra marca");
  ok(
    html.indexOf("js/core.js") < html.indexOf("js/a11y.js") &&
      html.indexOf("js/a11y.js") < html.indexOf("js/motion.js") &&
      html.indexOf("js/motion.js") < html.indexOf("app.js"),
    "scripts clássicos na ordem core → a11y → motion → app"
  );
  ok(!html.includes('type="module"'), "sem ES modules: abre em file://");

  /* ---------- Partida: skeleton, funil e indicadores ---------- */
  const p = criarPagina();
  ok(!p.$("#skeleton").hidden, "skeleton discreto aparece na partida");
  await esperar(520);
  ok(p.$("#skeleton").hidden, "skeleton some após carregar");
  igual(p.$$(".coluna").length, 5, "5 colunas do funil");
  igual(p.$$(".card").length, 8, "8 cards de exemplo");
  igual(p.$$(".kpi").length, 5, "5 indicadores clicáveis");
  ok(p.$("#resumo-indicadores").textContent.includes("8 interessados"), "indicadores anunciados em aria-live");
  ok(p.$("#resumo-lista").textContent.includes("Mostrando 8 de 8"), "resumo da lista correto");
  ok(p.$('[data-coluna="proposta"]').textContent.includes("R$"), "coluna mostra total em moeda");
  ok(p.$(".card .avatar"), "card tem avatar de iniciais");
  ok(p.$(".card").getAttribute("aria-label").includes("setas"), "card explica o uso pelo teclado");

  /* ---------- Menu mobile e navegação por etapa ---------- */
  p.$("#btn-menu").click();
  ok(p.$("#menu").classList.contains("aberto"), "menu abre");
  igual(p.$("#btn-menu").getAttribute("aria-expanded"), "true", "aria-expanded acompanha o menu");
  p.$('[data-nav-etapa="proposta"]').click();
  igual(p.$$(".card").length, 2, "navegação filtra propostas");
  ok(!p.$("#menu").classList.contains("aberto"), "menu fecha ao navegar");
  p.$('[data-nav-etapa="fechado"]').click();
  igual(p.$$(".card").length, 1, "navegação filtra fechados");
  p.$("#filtros-etapa button[data-etapa='']").click();
  igual(p.$$(".card").length, 8, "filtro Todas restaura o funil");

  /* ---------- Filtros por etapa, origem, KPI e busca ---------- */
  p.$("#filtros-etapa button[data-etapa='contato']").click();
  igual(p.$$(".card").length, 2, "filtro de etapa funciona");
  igual(
    p.$("#filtros-etapa button[data-etapa='contato']").getAttribute("aria-pressed"),
    "true",
    "aria-pressed marca o filtro ativo"
  );
  digitar(p, "#filtro-origem", "Google");
  igual(p.$$(".card").length, 0, "etapa + origem combinados podem zerar");
  ok(!p.$("#vazio").hidden, "estado vazio aparece");
  p.$("#btn-limpar").click();
  igual(p.$$(".card").length, 8, "limpar no estado vazio restaura tudo");
  ok(p.$("#vazio").hidden, "estado vazio some após limpar");

  digitar(p, "#busca", "marina");
  igual(p.$$(".card").length, 2, "busca por nome");
  digitar(p, "#busca", "FÁBIO");
  igual(p.$$(".card").length, 1, "busca ignora acento e caixa");
  digitar(p, "#busca", "ninguem-aqui-xyz");
  igual(p.$$(".card").length, 0, "busca sem resultado zera");
  p.$("#btn-vazio-novo").click();
  ok(p.$("#dialogo").hasAttribute("open") || p.$("#dialogo").open, "cadastrar pelo estado vazio abre o diálogo");
  p.$("#btn-cancelar").click();
  ok(!p.$("#dialogo").hasAttribute("open"), "cancelar fecha o diálogo");
  p.$("#btn-limpar").click();

  const kpiProposta = p.$('[data-kpi-etapa="proposta"]');
  kpiProposta.click();
  igual(p.$$(".card").length, 2, "indicador filtra ao clicar");
  p.$('[data-kpi-etapa=""]').click();
  igual(p.$$(".card").length, 8, "indicador total limpa o filtro");

  /* ---------- Setas do card e teclado ---------- */
  const cardNovo = p.$('[data-coluna="novo"] .card');
  const nomeMovido = cardNovo.querySelector("h4").textContent;
  cardNovo.querySelector('[data-acao="avancar"]').click();
  ok(
    [...p.$('[data-coluna="contato"]').querySelectorAll("h4")].some((h) => h.textContent === nomeMovido),
    "seta avançar move o card de etapa"
  );
  ok(p.$("#toast").textContent.includes("Em contato"), "toast confirma a movimentação");
  await esperar(80);
  ok(p.$("#anunciador").textContent.includes("Em contato"), "movimentação é anunciada no aria-live");

  const cardTeclado = p.$('[data-coluna="contato"] .card');
  cardTeclado.focus();
  tecla(p, cardTeclado, "ArrowRight");
  ok(p.document.activeElement.classList.contains("card"), "foco permanece no card após mover pelo teclado");
  igual(
    p.document.activeElement.closest(".coluna").dataset.coluna,
    "proposta",
    "ArrowRight move o card focado"
  );
  tecla(p, p.document.activeElement, "ArrowLeft");
  igual(
    p.document.activeElement.closest(".coluna").dataset.coluna,
    "contato",
    "ArrowLeft volta o card focado"
  );

  const cardLimite = p.$('[data-coluna="perdido"] .card');
  ok(cardLimite.querySelector('[data-acao="avancar"]').disabled, "avançar desabilitado na última etapa");
  const cardPrimeiro = p.$('[data-coluna="novo"] .card');
  if (cardPrimeiro) {
    ok(cardPrimeiro.querySelector('[data-acao="voltar"]').disabled, "voltar desabilitado na primeira etapa");
  }

  /* ---------- Arrastar e soltar ---------- */
  const cardArrastar = p.$('[data-coluna="novo"] .card') || p.$(".card");
  const colunaDestino = p.$('[data-coluna="fechado"]');
  const nomeArrastado = cardArrastar.querySelector("h4").textContent;
  cardArrastar.dispatchEvent(new p.window.Event("dragstart", { bubbles: true }));
  ok(cardArrastar.classList.contains("arrastando"), "estado visual de arrastando");
  colunaDestino.dispatchEvent(new p.window.Event("dragover", { bubbles: true, cancelable: true }));
  ok(colunaDestino.classList.contains("sobre"), "coluna destaca ao receber o arrasto");
  colunaDestino.dispatchEvent(new p.window.Event("drop", { bubbles: true, cancelable: true }));
  ok(
    [...p.$('[data-coluna="fechado"]').querySelectorAll("h4")].some((h) => h.textContent === nomeArrastado),
    "soltar move o card para a coluna"
  );
  ok(!p.$(".coluna.sobre"), "destaque da coluna limpa após soltar");

  /* ---------- Testar fluxo: salvar preenchido ---------- */
  const totalAntes = p.window.FechaCerto.app.obterLeads().length;
  p.$("#btn-testar").click();
  igual(p.$("#campo-nome").value, "Marina Costa", "testar fluxo preenche o exemplo");
  igual(p.$("#campo-valor").value, "2.500,00", "valor de exemplo em formato brasileiro");
  p.$("#formulario").dispatchEvent(new p.window.Event("submit", { bubbles: true, cancelable: true }));
  ok(p.$("#btn-salvar").disabled, "botão salvar mostra carregamento");
  igual(p.$("#btn-salvar").getAttribute("aria-busy"), "true", "aria-busy durante o salvamento");
  await esperar(360);
  igual(p.window.FechaCerto.app.obterLeads().length, totalAntes + 1, "interessado do teste foi salvo");
  ok(p.$("#toast").textContent.includes("salvo em Novo"), "toast confirma o cadastro");
  ok(!p.$("#btn-salvar").disabled, "botão salvar volta ao normal");

  /* ---------- Cadastro inválido: erros por campo ---------- */
  p.$("#btn-novo").click();
  digitar(p, "#campo-nome", "A");
  digitar(p, "#campo-empresa", "");
  digitar(p, "#campo-valor", "abc");
  digitar(p, "#campo-contato", "123");
  p.$("#formulario").dispatchEvent(new p.window.Event("submit", { bubbles: true, cancelable: true }));
  await esperar(30);
  ok(!p.$("#erro").hidden, "alerta de erro aparece");
  ok(!p.$("#ajuda-valor").hidden, "erro de valor junto ao campo");
  ok(!p.$("#ajuda-contato").hidden, "erro de contato junto ao campo");
  igual(p.$("#campo-valor").getAttribute("aria-invalid"), "true", "aria-invalid no campo de valor");
  igual(p.document.activeElement.id, "campo-nome", "foco vai para o primeiro campo inválido");
  ok(p.$("#dialogo").hasAttribute("open") || p.$("#dialogo").open, "diálogo permanece aberto com erro");

  /* ---------- Corrigir e salvar com valor/contato robustos ---------- */
  digitar(p, "#campo-nome", "Teste Validação");
  digitar(p, "#campo-empresa", "Empresa Teste");
  digitar(p, "#campo-valor", "R$ 3.750,50");
  digitar(p, "#campo-contato", "teste@empresa.exemplo");
  digitar(p, "#campo-etapa", "proposta");
  p.$("#formulario").dispatchEvent(new p.window.Event("submit", { bubbles: true, cancelable: true }));
  await esperar(360);
  const salvo = p.window.FechaCerto.app.obterLeads().find((l) => l.nome === "Teste Validação");
  ok(salvo, "cadastro corrigido foi salvo");
  igual(salvo.valor, 3750.5, "valor brasileiro convertido");
  igual(salvo.etapa, "proposta", "etapa escolhida respeitada");
  ok(p.$("#resumo-indicadores").textContent.includes("propostas aguardando"), "indicadores recalculam após salvar");

  /* ---------- Editar pelo botão e pelo clique no card ---------- */
  digitar(p, "#busca", "Teste Validação");
  p.$('.card [data-acao="editar"]').click();
  igual(p.$("#dialogo-titulo").textContent, "Editar interessado", "editar abre com título certo");
  igual(p.$("#campo-nome").value, "Teste Validação", "editar preenche os dados");
  digitar(p, "#campo-acao", "Enviar contrato");
  p.$("#formulario").dispatchEvent(new p.window.Event("submit", { bubbles: true, cancelable: true }));
  await esperar(360);
  digitar(p, "#busca", "Teste Validação");
  ok(p.$(".card").textContent.includes("Enviar contrato"), "edição reflete no card");
  ok(p.$("#toast").textContent.includes("atualizado"), "toast confirma a edição");

  p.$(".card").click();
  igual(p.$("#dialogo-titulo").textContent, "Editar interessado", "clicar no card edita");
  tecla(p, p.document, "Escape");
  await esperar(30);
  ok(!p.$("#dialogo").hasAttribute("open"), "Esc fecha o diálogo");
  ok(p.document.activeElement.classList.contains("card"), "foco retorna ao card que abriu");

  /* ---------- Excluir (confirmando e desistindo) ---------- */
  p.window.confirm = () => false;
  p.$('.card [data-acao="excluir"]').click();
  igual(p.$$(".card").length, 1, "desistir da exclusão mantém o card");
  p.window.confirm = () => true;
  p.$('.card [data-acao="excluir"]').click();
  igual(p.$$(".card").length, 0, "excluir remove o card");
  ok(p.$("#toast").textContent.includes("excluído"), "toast confirma a exclusão");
  p.$("#btn-limpar").click();

  /* ---------- Exportar CSV com loading ---------- */
  p.$("#btn-exportar").click();
  ok(p.$("#btn-exportar").disabled, "exportar mostra carregamento");
  await esperar(380);
  igual(p.blobs.length, 1, "CSV gerado como arquivo");
  const textoCSV = await p.blobs[0].text();
  ok(textoCSV.includes("nome;empresa;segmento;valor;contato"), "CSV com cabeçalho completo");
  ok(textoCSV.includes("Marina Costa"), "CSV contém os interessados");
  ok(p.$("#toast").textContent.includes("CSV exportado"), "toast confirma a exportação");
  p.$("#toast").click();
  ok(p.$("#toast").hidden, "toast fecha ao clicar");

  /* ---------- Persistência: envelope, backup e recarregamento ---------- */
  const bruto = p.window.localStorage.getItem("fechacerto-crm-v2");
  ok(bruto, "dados persistidos na chave versionada");
  const envelope = JSON.parse(bruto);
  igual(envelope.versao, 2, "envelope na versão 2");
  ok(p.window.localStorage.getItem("fechacerto-crm-v2-backup"), "backup automático existe");

  const p2 = criarPagina((window) => {
    window.localStorage.setItem("fechacerto-crm-v2", bruto);
  });
  await esperar(520);
  igual(
    p2.window.FechaCerto.app.obterLeads().length,
    envelope.leads.length,
    "recarregar restaura os mesmos interessados"
  );

  /* ---------- Corrupção: alerta visível e recuperação ---------- */
  const p3 = criarPagina((window) => {
    window.localStorage.setItem("fechacerto-crm-v2", "{corrompido");
    window.localStorage.setItem(
      "fechacerto-crm-v2-backup",
      JSON.stringify({ versao: 2, salvoEm: "2026-12-19T00:00:00.000Z", leads: envelope.leads })
    );
  });
  await esperar(520);
  ok(!p3.$("#alerta-armazenamento").hidden, "alerta de erro aparece na corrupção");
  ok(p3.$("#alerta-texto").textContent.includes("backup"), "alerta explica a recuperação do backup");
  igual(p3.window.FechaCerto.app.obterLeads().length, envelope.leads.length, "dados recuperados do backup");
  p3.$("#btn-alerta-fechar").click();
  ok(p3.$("#alerta-armazenamento").hidden, "alerta pode ser dispensado");

  /* ---------- Migração do formato antigo ---------- */
  const p4 = criarPagina((window) => {
    window.localStorage.setItem(
      "fechacerto-crm-v1",
      JSON.stringify([
        { id: "a1", nome: "Ana Souza", empresa: "Souza Loja", segmento: "Loja", valor: 900, origem: "Google", etapa: "contato", acao: "Ligar" }
      ])
    );
  });
  await esperar(520);
  igual(p4.$$(".card").length, 1, "dados do formato antigo são migrados");
  ok(p4.window.localStorage.getItem("fechacerto-crm-v2"), "migração grava o envelope novo");

  /* ---------- Restaurar exemplos e foco do diálogo ---------- */
  p.$("#btn-restaurar").click();
  igual(p.$$(".card").length, 8, "restaurar volta aos 8 exemplos");
  ok(p.$("#toast").textContent.includes("restaurados"), "toast confirma a restauração");

  const botaoNovo = p.$("#btn-novo");
  botaoNovo.focus();
  botaoNovo.click();
  igual(p.document.activeElement.id, "campo-nome", "foco inicial no primeiro campo");
  p.$("#btn-fechar").click();
  igual(p.document.activeElement.id, "btn-novo", "foco retorna a quem abriu o diálogo");

  botaoNovo.click();
  p.$("#dialogo").dispatchEvent(new p.window.MouseEvent("click", { bubbles: true }));
  ok(!p.$("#dialogo").hasAttribute("open"), "clique no fundo fecha o diálogo");

  console.log("OK — " + total + " verificações de interface (jsdom) do FechaCerto CRM passaram.");
}

principal().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
