"use strict";
/*
 * DiaCerto Agenda — acessibilidade (js/a11y.js)
 *
 * Camada clássica (file:// ok, sem ES modules):
 *   - Diálogo com foco preso, Esc para fechar e retorno do foco a quem
 *     abriu. Usa showModal() nativo quando existe; sem ele (navegador
 *     antigo, ambiente de teste), cai para o atributo open + trap manual.
 *   - Atalho "/" foca a busca (fora de campos de texto).
 *   - Erros de formulário por campo: aria-invalid + descrição ligada.
 *   - Região viva para anúncios discretos a leitores de tela.
 */
(function (global) {
  var doc = typeof document !== "undefined" ? document : null;

  function focaveis(container) {
    if (!container) return [];
    var seletor = [
      "a[href]", "button:not([disabled])", "input:not([disabled]):not([type='hidden'])",
      "select:not([disabled])", "textarea:not([disabled])", "[tabindex]:not([tabindex='-1'])",
    ].join(",");
    return Array.prototype.slice.call(container.querySelectorAll(seletor)).filter(function (el) {
      return el.offsetParent !== null || el === doc.activeElement || container.open;
    });
  }

  /*
   * Controlador de diálogo. Uso:
   *   var dlg = DiaCertoA11y.controlarDialogo(dialogoEl);
   *   dlg.abrir(botaoQueAbriu); dlg.fechar();
   */
  function controlarDialogo(dialogo) {
    var origem = null;
    var nativo = false;

    function aoTeclar(e) {
      if (!dialogo.open) return;
      if (e.key === "Escape") {
        e.preventDefault();
        fechar();
        return;
      }
      if (e.key !== "Tab") return;
      // Com showModal o navegador já prende o foco; o trap manual cobre
      // o fallback sem showModal e reforça o comportamento.
      var lista = focaveis(dialogo);
      if (!lista.length) return;
      var primeiro = lista[0];
      var ultimo = lista[lista.length - 1];
      if (e.shiftKey && doc.activeElement === primeiro) {
        e.preventDefault(); ultimo.focus();
      } else if (!e.shiftKey && doc.activeElement === ultimo) {
        e.preventDefault(); primeiro.focus();
      }
    }

    function abrir(elementoOrigem) {
      origem = elementoOrigem || doc.activeElement || null;
      if (dialogo.open) return;
      nativo = false;
      if (typeof dialogo.showModal === "function") {
        try { dialogo.showModal(); nativo = true; } catch (e) { nativo = false; }
      }
      if (!nativo) dialogo.setAttribute("open", "");
      doc.addEventListener("keydown", aoTeclar, true);
    }

    function fechar() {
      if (!dialogo.open) return;
      doc.removeEventListener("keydown", aoTeclar, true);
      if (nativo && typeof dialogo.close === "function") {
        try { dialogo.close(); } catch (e) { dialogo.removeAttribute("open"); }
      } else {
        dialogo.removeAttribute("open");
      }
      // Retorno do foco: quem abriu volta a ser o ponto de partida.
      if (origem && typeof origem.focus === "function" && doc.contains(origem)) origem.focus();
      origem = null;
    }

    return { abrir: abrir, fechar: fechar, estaAberto: function () { return !!dialogo.open; } };
  }

  function estaDigitando(el) {
    if (!el) return false;
    var tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
  }

  /* Atalho "/" -> foca a busca, sem roubar a tecla de quem está digitando. */
  function atalhoBusca(campoBusca) {
    if (!doc || !campoBusca) return function () {};
    function aoTeclar(e) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (estaDigitando(doc.activeElement)) return;
      e.preventDefault();
      campoBusca.focus();
      if (typeof campoBusca.select === "function") campoBusca.select();
    }
    doc.addEventListener("keydown", aoTeclar);
    return function () { doc.removeEventListener("keydown", aoTeclar); };
  }

  /*
   * Marca/limpa erro num campo: aria-invalid + texto de ajuda ligado por
   * aria-describedby (elemento #<id>-erro, criado se não existir).
   */
  function marcarErro(campo, mensagem) {
    if (!campo) return;
    if (!mensagem) {
      campo.removeAttribute("aria-invalid");
      var ajuda = campo.id ? doc.getElementById(campo.id + "-erro") : null;
      if (ajuda) ajuda.textContent = "";
      return;
    }
    campo.setAttribute("aria-invalid", "true");
    if (!campo.id) return;
    var el = doc.getElementById(campo.id + "-erro");
    if (!el) {
      el = doc.createElement("small");
      el.id = campo.id + "-erro";
      el.className = "campo-erro";
      campo.insertAdjacentElement("afterend", el);
    }
    el.textContent = mensagem;
    var descritos = (campo.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
    if (descritos.indexOf(el.id) === -1) {
      descritos.push(el.id);
      campo.setAttribute("aria-describedby", descritos.join(" "));
    }
  }

  function limparErros(campos) {
    (campos || []).forEach(function (c) { marcarErro(c, null); });
  }

  /* Anúncio discreto para leitor de tela (região viva única, reutilizada). */
  function anunciar(mensagem) {
    if (!doc) return;
    var regiao = doc.getElementById("anuncios-sr");
    if (!regiao) {
      regiao = doc.createElement("div");
      regiao.id = "anuncios-sr";
      regiao.className = "sr-only";
      regiao.setAttribute("aria-live", "polite");
      regiao.setAttribute("role", "status");
      doc.body.appendChild(regiao);
    }
    regiao.textContent = "";
    // Pequeno atraso para a troca de texto ser percebida como novo anúncio.
    setTimeout(function () { regiao.textContent = mensagem; }, 30);
  }

  var api = {
    controlarDialogo: controlarDialogo,
    atalhoBusca: atalhoBusca,
    marcarErro: marcarErro,
    limparErros: limparErros,
    anunciar: anunciar,
    _focaveis: focaveis,
    _estaDigitando: estaDigitando,
  };

  global.DiaCertoA11y = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
