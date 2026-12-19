/*
 * Farol Prospecção — acessibilidade (js/a11y.js)
 *
 * Script clássico (file:// sem servidor). Expõe `window.FarolA11y`.
 * Responsabilidades:
 *  - anúncios para leitor de tela via região aria-live (toast + lista);
 *  - guardar/restaurar o foco ao abrir e fechar o diálogo (Esc incluso);
 *  - atalho de teclado para a busca ("/" ou Ctrl/Cmd+K);
 *  - marcar campo inválido (aria-invalid + foco no primeiro erro).
 */
(function (global) {
  "use strict";

  var ultimoFoco = null;

  /* Lembra quem tinha o foco antes do diálogo abrir. */
  function guardarFoco(elemento) {
    /* Aceita o elemento que abriu (clique nem sempre foca o botão,
       ex.: Safari) e cai para o foco atual quando não informado. */
    var ativo = elemento || document.activeElement;
    ultimoFoco = ativo && ativo !== document.body ? ativo : null;
    return ultimoFoco;
  }

  /* Devolve o foco a quem abriu o diálogo (se ainda existir na página). */
  function restaurarFoco() {
    if (ultimoFoco && document.contains(ultimoFoco) &&
        typeof ultimoFoco.focus === "function") {
      ultimoFoco.focus();
    }
    ultimoFoco = null;
  }

  /*
   * Anuncia uma mensagem numa região aria-live sem mover o foco.
   * Limpa e reescreve no próximo frame: sem isso, repetir o mesmo texto
   * duas vezes seguidas não é anunciado de novo pelo leitor de tela.
   */
  function anunciar(elemento, mensagem) {
    if (!elemento) return;
    elemento.textContent = "";
    var escrever = function () { elemento.textContent = mensagem; };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(escrever);
    else setTimeout(escrever, 30);
  }

  function ehCampoDeTexto(el) {
    if (!el) return false;
    var tag = (el.tagName || "").toLowerCase();
    return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
  }

  /*
   * Atalho de busca: "/" (fora de campos) ou Ctrl/Cmd+K (de qualquer lugar).
   * Retorna a função que remove o ouvinte (útil em teste).
   */
  function atalhoBusca(campoBusca) {
    function aoTeclar(evento) {
      var comModificador = (evento.ctrlKey || evento.metaKey) &&
        String(evento.key).toLowerCase() === "k";
      var barra = evento.key === "/" && !ehCampoDeTexto(document.activeElement);
      if (!comModificador && !barra) return;
      evento.preventDefault();
      if (campoBusca) {
        campoBusca.focus();
        if (typeof campoBusca.select === "function") campoBusca.select();
      }
    }
    document.addEventListener("keydown", aoTeclar);
    return function () { document.removeEventListener("keydown", aoTeclar); };
  }

  /* Esc fecha o diálogo mesmo onde showModal não existe (fallback). */
  function escFecha(dialogo, fechar) {
    function aoTeclar(evento) {
      if (evento.key !== "Escape") return;
      var aberto = dialogo.open || dialogo.hasAttribute("open");
      if (!aberto) return;
      evento.preventDefault();
      fechar();
    }
    document.addEventListener("keydown", aoTeclar);
    return function () { document.removeEventListener("keydown", aoTeclar); };
  }

  /* Marca/desmarca erro de campo e, ao marcar, leva o foco até ele. */
  function marcarInvalido(campo, invalido) {
    if (!campo) return;
    if (invalido) {
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
    } else {
      campo.removeAttribute("aria-invalid");
    }
  }

  var api = {
    guardarFoco: guardarFoco,
    restaurarFoco: restaurarFoco,
    anunciar: anunciar,
    atalhoBusca: atalhoBusca,
    escFecha: escFecha,
    marcarInvalido: marcarInvalido,
    ehCampoDeTexto: ehCampoDeTexto
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FarolA11y = api;
})(typeof window !== "undefined" ? window : globalThis);
