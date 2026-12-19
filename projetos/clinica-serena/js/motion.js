"use strict";
/* Clínica Serena — movimento (script clássico, sem ES modules).
   Reveal suave das seções/cartões, estado de carregamento do botão de
   confirmar e rolagem que respeita prefers-reduced-motion.
   Regra de ouro: sem JS, sem IntersectionObserver ou com movimento
   reduzido, o conteúdo aparece direto — animação nunca esconde nada. */
(function (global) {
  var CONSULTA = "(prefers-reduced-motion: reduce)";

  function movimentoReduzido() {
    try {
      return !!(global.matchMedia && global.matchMedia(CONSULTA).matches);
    } catch (e) {
      return false;
    }
  }

  /* Rolagem suave só quando a pessoa não pediu movimento reduzido. */
  function rolarPara(elemento, opcoes) {
    if (!elemento || !elemento.scrollIntoView) return;
    var opts = { behavior: movimentoReduzido() ? "auto" : "smooth", block: "start" };
    if (opcoes && opcoes.block) opts.block = opcoes.block;
    elemento.scrollIntoView(opts);
  }

  /* Loading discreto no confirmar: trava cliques repetidos, anuncia
     aria-busy e troca o rótulo por spinner + texto. Restaurar devolve
     o rótulo original guardado no próprio botão. */
  function definirCarregando(botao, carregando, textoCarregando) {
    if (!botao) return;
    if (carregando) {
      if (!botao.dataset.rotuloOriginal) botao.dataset.rotuloOriginal = botao.innerHTML;
      botao.disabled = true;
      botao.setAttribute("aria-busy", "true");
      botao.classList.add("is-loading");
      botao.innerHTML = '<span class="spinner" aria-hidden="true"></span>' +
        (textoCarregando || "Confirmando…");
    } else {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      botao.classList.remove("is-loading");
      if (botao.dataset.rotuloOriginal) {
        botao.innerHTML = botao.dataset.rotuloOriginal;
        delete botao.dataset.rotuloOriginal;
      }
    }
  }

  var SELETORES_REVEAL = [
    ".secao > h2", ".secao > .secao-sub",
    ".card-especialidade", ".card-profissional",
    ".guia-teste", ".passos li", ".resumo-ao-vivo",
    ".faq details", ".convenios button", ".estado-vazio",
  ].join(",");

  function iniciarReveal() {
    var raiz = document.documentElement;
    if (movimentoReduzido() || typeof global.IntersectionObserver !== "function") {
      raiz.setAttribute("data-motion", "reduced");
      return; // tudo visível, sem classe de esconder
    }
    raiz.setAttribute("data-motion", "full");
    var observador = new global.IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("revelado");
          observador.unobserve(entrada.target);
          global.setTimeout(function () { entrada.target.style.transitionDelay = ""; }, 800);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    function observarNovos() {
      document.querySelectorAll(SELETORES_REVEAL).forEach(function (el, indice) {
        if (el.classList.contains("reveal")) return;
        el.classList.add("reveal");
        /* Escalonamento curto dentro do grupo, sem atrasar a leitura. */
        el.style.transitionDelay = Math.min(indice % 6, 5) * 45 + "ms";
        observador.observe(el);
      });
    }
    observarNovos();

    /* Cartões e listas são renderizados por app.js e mudam com o uso
       (ex.: novo agendamento). Observar o DOM mantém o reveal neles
       sem acoplar os módulos. */
    if (typeof global.MutationObserver === "function") {
      var pendente = false;
      new global.MutationObserver(function () {
        if (pendente) return;
        pendente = true;
        global.setTimeout(function () { pendente = false; observarNovos(); }, 60);
      }).observe(document.body, { childList: true, subtree: true });
    }
  }

  var api = {
    movimentoReduzido: movimentoReduzido,
    rolarPara: rolarPara,
    definirCarregando: definirCarregando,
    iniciarReveal: iniciarReveal,
  };

  global.SerenaMotion = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  if (typeof document !== "undefined") {
    /* DOMContentLoaded roda depois de app.js (script clássico no fim do
       body), então os cartões já existem quando o reveal observa. */
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", iniciarReveal);
    } else {
      iniciarReveal();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
