"use strict";
/*
 * Simulação de navegador (jsdom): abre o index.html de verdade, clica nos
 * fluxos principais e nos novos (atalho, Esc/foco, loading, recuperação).
 * O jsdom NÃO é dependência do projeto: instale fora da pasta e rode com
 *   NODE_PATH=/tmp/diacerto-test-deps/node_modules npm test
 * Sem jsdom, este arquivo avisa e sai com sucesso (os demais testes rodam).
 */
const fs = require("node:fs");
const path = require("node:path");

let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require("jsdom"));
} catch {
  console.log("OK teste-dom: jsdom não instalado, simulação de navegador pulada (veja o README).");
  process.exit(0);
}

const assert = require("node:assert");
let total = 0;
const ok = (fn) => { fn(); total++; };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const RAIZ = path.join(__dirname, "..");

function abrirPagina(preparar) {
  // Remove fontes/estilos externos: o teste é sobre comportamento, sem rede.
  const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8")
    .replace(/<link[^>]*>/g, "");
  return new Promise((resolve, reject) => {
    const consoleVirtual = new VirtualConsole();
    // O clique no link de download do CSV gera "navigation not implemented"
    // no jsdom; é ruído do ambiente, não falha do app.
    consoleVirtual.on("jsdomError", (e) => {
      if (!/navigation/.test(e.message)) console.error(e.message);
    });
    const dom = new JSDOM(html, {
      virtualConsole: consoleVirtual,
      url: "file://" + path.join(RAIZ, "index.html"),
      runScripts: "dangerously",
      resources: "usable",
      pretendToBeVisual: true,
      beforeParse(window) {
        // jsdom não oferece localStorage em file://; injeta um equivalente.
        if (!window.localStorage) {
          const memoria = new Map();
          Object.defineProperty(window, "localStorage", {
            value: {
              getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
              setItem: (k, v) => memoria.set(k, String(v)),
              removeItem: (k) => memoria.delete(k),
            },
          });
        }
        window.confirm = () => true;
        window.URL.createObjectURL = () => "blob:teste";
        window.URL.revokeObjectURL = () => {};
        window.HTMLElement.prototype.scrollIntoView = function () {};
        if (preparar) preparar(window);
      },
    });
    const limite = setTimeout(() => reject(new Error("página não carregou a tempo")), 15000);
    dom.window.addEventListener("load", () => { clearTimeout(limite); resolve(dom); });
  });
}

async function principal() {
  const dom = await abrirPagina();
  const { window } = dom;
  const { document } = window;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const hojeIso = new Date().toISOString().slice(0, 10);
  const hojeLocal = (() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();

  /* carga inicial: skeleton some, lista e resumo renderizam */
  ok(() => assert.strictEqual($$(".skeleton").length, 0));
  ok(() => assert.strictEqual($$("#lista .item").length, 4));
  ok(() => assert.ok($("#lista-subtitulo").textContent.includes("4 compromissos")));
  ok(() => assert.strictEqual($("#taxa-confirmacao").textContent, "50%"));
  ok(() => assert.strictEqual($("#trilho").getAttribute("aria-valuenow"), "50"));
  ok(() => assert.ok(document.querySelector(".skip-link")));

  /* persistência versionada já na abertura */
  const salvo = JSON.parse(window.localStorage.getItem("diacerto-agenda-v1"));
  ok(() => assert.strictEqual(salvo.versao, 2));
  ok(() => assert.strictEqual(salvo.itens.length, 7));

  /* criar pelo diálogo (com estado de carregamento no botão) */
  $("#btn-novo").click();
  ok(() => assert.strictEqual($("#dialogo").open, true));
  ok(() => assert.strictEqual(document.activeElement, $("#campo-nome")));
  $("#campo-nome").value = "Cliente Teste DOM";
  $("#campo-servico").value = "Avaliação";
  $("#campo-data").value = hojeLocal;
  $("#campo-hora").value = "19:30";
  $("#campo-status").value = "confirmado";
  $("#btn-salvar").click();
  ok(() => assert.strictEqual($("#dialogo").open, false));
  ok(() => assert.ok($("#lista").textContent.includes("Cliente Teste DOM")));
  ok(() => assert.ok($("#toast-texto").textContent.includes("criado")));
  ok(() => assert.ok(window.localStorage.getItem("diacerto-agenda-v1:backup"))); // backup da versão anterior
  await esperar(450); // loading do botão restaura

  /* conflito de horário bloqueia e marca o campo */
  $("#btn-novo").click();
  $("#campo-nome").value = "Outro Cliente";
  $("#campo-data").value = hojeLocal;
  $("#campo-hora").value = "19:30";
  $("#btn-salvar").click();
  ok(() => assert.strictEqual($("#dialogo").open, true));
  ok(() => assert.ok($("#erro").textContent.includes("Já existe compromisso")));
  ok(() => assert.strictEqual($("#campo-hora").getAttribute("aria-invalid"), "true"));

  /* validação: nome vazio marca o campo e foca nele */
  $("#campo-nome").value = "";
  $("#campo-hora").value = "20:00";
  $("#btn-salvar").click();
  ok(() => assert.strictEqual($("#campo-nome").getAttribute("aria-invalid"), "true"));
  ok(() => assert.strictEqual(document.activeElement, $("#campo-nome")));
  ok(() => assert.ok($("#campo-nome-erro").textContent.includes("nome")));

  /* Esc fecha o diálogo e devolve o foco a quem abriu */
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  ok(() => assert.strictEqual($("#dialogo").open, false));
  ok(() => assert.strictEqual(document.activeElement, $("#btn-novo")));

  /* editar pelo botão da lista */
  const cartao = $$("#lista .item").find((el) => el.textContent.includes("Cliente Teste DOM"));
  cartao.querySelector("[data-editar]").click();
  ok(() => assert.strictEqual($("#dialogo-titulo").textContent, "Editar compromisso"));
  $("#campo-nome").value = "Cliente Editado";
  $("#btn-salvar").click();
  ok(() => assert.ok($("#lista").textContent.includes("Cliente Editado")));
  await esperar(450);

  /* mudar status direto na lista recalcula o resumo */
  const sel = $$("#lista [data-status]").find((s) => s.getAttribute("aria-label").includes("Cliente Editado"));
  sel.value = "falta";
  sel.dispatchEvent(new window.Event("change", { bubbles: true }));
  ok(() => assert.ok($("#toast-texto").textContent.includes("Falta")));
  ok(() => assert.ok($("#resumo").textContent.includes("faltas hoje")));

  /* filtros + aria-pressed */
  $$("[data-filtro]").find((b) => b.dataset.filtro === "todos").click();
  ok(() => assert.strictEqual($$("#lista .item").length, 8));
  ok(() => assert.strictEqual($$("[data-filtro]").find((b) => b.dataset.filtro === "todos").getAttribute("aria-pressed"), "true"));
  $$("[data-filtro]").find((b) => b.dataset.filtro === "retornos").click();
  ok(() => assert.strictEqual($$("#lista .item").length, 1));

  /* busca sem acento + estado vazio + limpar */
  $$("[data-filtro]").find((b) => b.dataset.filtro === "todos").click();
  const busca = $("#busca");
  busca.value = "avaliacao";
  busca.dispatchEvent(new window.Event("input", { bubbles: true }));
  ok(() => assert.ok($$("#lista .item").length >= 3));
  busca.value = "ninguem-xyz";
  busca.dispatchEvent(new window.Event("input", { bubbles: true }));
  ok(() => assert.strictEqual($("#vazio").hidden, false));
  ok(() => assert.ok($("#vazio-texto").textContent.includes("ninguem-xyz")));
  $("#btn-limpar-busca").click();
  ok(() => assert.strictEqual(busca.value, ""));
  ok(() => assert.strictEqual($$("#lista .item").length, 5)); // volta p/ hoje (4 exemplos + 1 criado)

  /* atalho "/" foca a busca (e não rouba a tecla dentro de campo) */
  document.body.focus();
  document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "/", bubbles: true, cancelable: true }));
  ok(() => assert.strictEqual(document.activeElement, busca));

  /* legenda de status, semana e cartões do resumo filtram */
  $$("[data-status-filtro]").find((b) => b.dataset.statusFiltro === "confirmado").click();
  ok(() => assert.ok($$("#lista .item").every((el) => el.textContent.includes("Confirmado"))));
  $$("[data-status-filtro]").find((b) => b.dataset.statusFiltro === "confirmado").click(); // desliga
  $$("#semana [data-dia]")[0].click();
  ok(() => assert.ok($("#lista-subtitulo").textContent.includes("compromisso")));
  $$("#resumo [data-resumo]").find((b) => b.dataset.resumo === "retornos").click();
  ok(() => assert.strictEqual($$("#lista .item").length, 1));
  $$("[data-filtro]").find((b) => b.dataset.filtro === "hoje").click();

  /* menu mobile abre/fecha com aria-expanded */
  $("#btn-menu").click();
  ok(() => assert.strictEqual($("#btn-menu").getAttribute("aria-expanded"), "true"));
  ok(() => assert.ok($("#menu-principal").classList.contains("aberto")));
  $("#btn-menu").click();
  ok(() => assert.strictEqual($("#btn-menu").getAttribute("aria-expanded"), "false"));

  /* exportar CSV com estado de carregamento */
  const btnExportar = $("#btn-exportar");
  btnExportar.click();
  ok(() => assert.strictEqual(btnExportar.disabled, true));
  ok(() => assert.strictEqual(btnExportar.getAttribute("aria-busy"), "true"));
  ok(() => assert.ok($("#toast-texto").textContent.includes("CSV exportado")));
  await esperar(500);
  ok(() => assert.strictEqual(btnExportar.disabled, false));
  ok(() => assert.ok(btnExportar.textContent.includes("Exportar CSV")));

  /* excluir com confirmação */
  const antes = $$("#lista .item").length;
  $$("#lista [data-excluir]")[0].click();
  ok(() => assert.strictEqual($$("#lista .item").length, antes - 1));
  ok(() => assert.ok($("#toast-texto").textContent.includes("excluído")));

  /* testar fluxo preenche o diálogo sem cair em conflito */
  $("#btn-testar").click();
  ok(() => assert.strictEqual($("#campo-nome").value, "Visitante Teste"));
  $("#btn-salvar").click();
  ok(() => assert.strictEqual($("#dialogo").open, false));
  ok(() => assert.ok($("#lista").textContent.includes("Visitante Teste")));
  await esperar(450);

  /* restaurar exemplos */
  $("#btn-restaurar").click();
  ok(() => assert.strictEqual($$("#lista .item").length, 4));
  ok(() => assert.ok($("#toast-texto").textContent.includes("restaurados")));

  /* alvos de toque: botões principais têm min-height via CSS (checagem de contrato) */
  const css = fs.readFileSync(path.join(RAIZ, "styles.css"), "utf8");
  ok(() => assert.ok(/\.filtros button\{[^}]*min-height:44px/.test(css)));
  ok(() => assert.ok(/\.acoes select,\.acoes button\{[^}]*min-height:44px/.test(css)));
  ok(() => assert.ok(css.includes("prefers-reduced-motion")));
  ok(() => assert.ok(css.includes(":focus-visible")));

  dom.window.close();
}

async function recuperacao() {
  /* dado principal corrompido + backup bom: recupera e avisa */
  const core = require("../js/core.js");
  const hojeLocal = (() => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })();
  const dom = await abrirPagina((window) => {
    window.localStorage.setItem("diacerto-agenda-v1", "{quebrado!!!");
    window.localStorage.setItem("diacerto-agenda-v1:backup", core.serializar([
      { id: "bk1", nome: "Veio Do Backup", servico: "Retorno", data: hojeLocal, hora: "09:00", status: "confirmado", obs: "" },
    ]));
  });
  const { document } = dom.window;
  ok(() => assert.ok(document.querySelector("#lista").textContent.includes("Veio Do Backup")));
  ok(() => assert.ok(document.querySelector("#toast-texto").textContent.includes("recuperados")));
  const regravado = JSON.parse(dom.window.localStorage.getItem("diacerto-agenda-v1"));
  ok(() => assert.strictEqual(regravado.versao, 2));
  ok(() => assert.strictEqual(regravado.itens[0].nome, "Veio Do Backup"));
  dom.window.close();
}

(async () => {
  await principal();
  await recuperacao();
  console.log(`OK teste-dom: ${total} asserções passaram (fluxos clicados no jsdom).`);
})().catch((e) => {
  console.error("FALHOU teste-dom:", e.message);
  process.exit(1);
});
