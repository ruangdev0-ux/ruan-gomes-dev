/*
 * FechaCerto CRM — acessibilidade (js/a11y.js)
 * ---------------------------------------------------------------
 * Utilidades de acessibilidade reutilizáveis pela interface:
 * anúncio para leitores de tela (aria-live), gestão de foco do
 * diálogo (abrir, Esc, retorno ao elemento que abriu, armadilha
 * de foco no fallback sem <dialog> nativo) e preferência por
 * movimento reduzido.
 *
 * Script clássico (sem ES modules) para funcionar em file://.
 * No navegador expõe `window.FechaCerto.a11y`.
 */
(function (global) {
  "use strict";

  function prefereMenosMovimento() {
    return !!(
      global.matchMedia &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /* Região aria-live única e discreta. O texto é limpo e
   * reescrito num próximo frame para o leitor de tela anunciar
   * mesmo quando a mensagem se repete. */
  function criarAnunciador(elemento) {
    var timer = null;
    return function anunciar(mensagem) {
      if (!elemento) return;
      clearTimeout(timer);
      elemento.textContent = "";
      timer = setTimeout(function () {
        elemento.textContent = mensagem;
      }, 40);
    };
  }

  var SELETOR_FOCAVEL =
    'a[href], button:not([disabled]), input:not([disabled]), ' +
    'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function focaveis(container) {
    return Array.prototype.slice
      .call(container.querySelectorAll(SELETOR_FOCAVEL))
      .filter(function (el) {
        return !el.hidden && el.offsetParent !== null || el === container.ownerDocument.activeElement;
      });
  }

  /*
   * Controla um <dialog>: usa showModal quando existe (foco preso
   * e Esc nativos) e cai para um fallback manual completo quando
   * não existe (jsdom, navegadores antigos): Esc fecha, Tab gira
   * dentro do diálogo e o foco volta para quem abriu.
   */
  function criarDialogo(dialogo, opcoes) {
    var opts = opcoes || {};
    var origemDoFoco = null;
    var aberto = false;

    function aoTeclar(evento) {
      if (!aberto) return;
      if (evento.key === "Escape") {
        evento.preventDefault();
        fechar();
        return;
      }
      if (evento.key === "Tab" && typeof dialogo.showModal !== "function") {
        var itens = focaveis(dialogo);
        if (!itens.length) return;
        var primeiro = itens[0];
        var ultimo = itens[itens.length - 1];
        var atual = dialogo.ownerDocument.activeElement;
        if (evento.shiftKey && (atual === primeiro || !dialogo.contains(atual))) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && (atual === ultimo || !dialogo.contains(atual))) {
          evento.preventDefault();
          primeiro.focus();
        }
      }
    }

    function abrir(elementoOrigem) {
      origemDoFoco = elementoOrigem || dialogo.ownerDocument.activeElement;
      aberto = true;
      if (typeof dialogo.showModal === "function") {
        if (!dialogo.open) dialogo.showModal();
      } else {
        dialogo.setAttribute("open", "");
      }
      dialogo.ownerDocument.addEventListener("keydown", aoTeclar, true);
      var alvo =
        dialogo.querySelector("[data-foco-inicial]") ||
        dialogo.querySelector("input, select, textarea, button");
      if (alvo) alvo.focus();
      if (opts.aoAbrir) opts.aoAbrir();
    }

    function fechar() {
      if (!aberto && !dialogo.open && !dialogo.hasAttribute("open")) return;
      aberto = false;
      dialogo.ownerDocument.removeEventListener("keydown", aoTeclar, true);
      if (typeof dialogo.close === "function" && dialogo.open) dialogo.close();
      else dialogo.removeAttribute("open");
      // Foco retorna para quem abriu: sem isso o teclado "cai" no topo.
      if (origemDoFoco && dialogo.ownerDocument.contains(origemDoFoco)) {
        origemDoFoco.focus();
      }
      origemDoFoco = null;
      if (opts.aoFechar) opts.aoFechar();
    }

    // Fechamento nativo (Esc com showModal) também devolve o foco.
    dialogo.addEventListener("close", function () {
      if (aberto) {
        aberto = false;
        dialogo.ownerDocument.removeEventListener("keydown", aoTeclar, true);
        if (origemDoFoco && dialogo.ownerDocument.contains(origemDoFoco)) {
          origemDoFoco.focus();
        }
        origemDoFoco = null;
        if (opts.aoFechar) opts.aoFechar();
      }
    });

    // Clique no fundo (backdrop) fecha.
    dialogo.addEventListener("click", function (evento) {
      if (evento.target === dialogo) fechar();
    });

    return {
      abrir: abrir,
      fechar: fechar,
      estaAberto: function () { return aberto; }
    };
  }

  /*
   * Marca um botão como ocupado (salvar/exportar): desabilita,
   * aria-busy e troca o rótulo por um estado de carregamento,
   * restaurando tudo ao terminar — inclusive em erro.
   */
  function comCarregamento(botao, rotuloOcupado, tarefa) {
    if (!botao || botao.disabled) return Promise.resolve(false);
    var rotuloOriginal = botao.innerHTML;
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    botao.classList.add("carregando");
    botao.innerHTML = '<span class="girador" aria-hidden="true"></span>' + rotuloOcupado;
    function restaurar() {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      botao.classList.remove("carregando");
      botao.innerHTML = rotuloOriginal;
    }
    return Promise.resolve()
      .then(tarefa)
      .then(function (resultado) {
        restaurar();
        return resultado;
      })
      .catch(function (erro) {
        restaurar();
        throw erro;
      });
  }

  var api = {
    prefereMenosMovimento: prefereMenosMovimento,
    criarAnunciador: criarAnunciador,
    criarDialogo: criarDialogo,
    comCarregamento: comCarregamento,
    focaveis: focaveis
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.FechaCerto = global.FechaCerto || {};
  global.FechaCerto.a11y = api;
})(typeof window !== "undefined" ? window : globalThis);
