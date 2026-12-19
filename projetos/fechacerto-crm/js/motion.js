/*
 * FechaCerto CRM — movimento (js/motion.js)
 * ---------------------------------------------------------------
 * Microinterações discretas: revelação ao rolar (reveal),
 * contagem suave dos indicadores e skeleton de carregamento.
 * Tudo respeita `prefers-reduced-motion`: quem pediu menos
 * movimento vê o estado final direto, sem animação.
 *
 * Script clássico (sem ES modules) para funcionar em file://.
 * No navegador expõe `window.FechaCerto.motion`.
 */
(function (global) {
  "use strict";

  function menosMovimento() {
    var a11y = global.FechaCerto && global.FechaCerto.a11y;
    if (a11y && a11y.prefereMenosMovimento) return a11y.prefereMenosMovimento();
    return !!(
      global.matchMedia &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /*
   * Revela elementos [data-reveal] quando entram na tela.
   * Sem IntersectionObserver (ou com movimento reduzido) tudo
   * aparece de imediato: conteúdo nunca depende da animação.
   */
  function ativarReveal(raiz) {
    var escopo = raiz || global.document;
    if (!escopo) return;
    var itens = escopo.querySelectorAll("[data-reveal]:not(.revelado)");
    if (menosMovimento() || typeof global.IntersectionObserver !== "function") {
      itens.forEach(function (el) { el.classList.add("revelado"); });
      return;
    }
    var observador = new global.IntersectionObserver(
      function (entradas) {
        entradas.forEach(function (entrada) {
          if (entrada.isIntersecting) {
            entrada.target.classList.add("revelado");
            observador.unobserve(entrada.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    itens.forEach(function (el, indice) {
      el.style.transitionDelay = Math.min(indice, 5) * 60 + "ms";
      observador.observe(el);
    });
  }

  /*
   * Conta de 0 até o valor em ~600ms com easing. Aceita
   * formatador (ex.: moeda). Movimento reduzido = valor final.
   */
  function contarAte(elemento, valorFinal, formatar) {
    if (!elemento) return;
    var fmt = formatar || function (v) { return String(Math.round(v)); };
    var destino = Number(valorFinal) || 0;
    if (menosMovimento() || typeof global.requestAnimationFrame !== "function") {
      elemento.textContent = fmt(destino);
      return;
    }
    var inicio = null;
    var duracao = 620;
    function passo(agora) {
      if (!inicio) inicio = agora;
      var progresso = Math.min(1, (agora - inicio) / duracao);
      var suave = 1 - Math.pow(1 - progresso, 3);
      elemento.textContent = fmt(destino * suave);
      if (progresso < 1) global.requestAnimationFrame(passo);
      else elemento.textContent = fmt(destino);
    }
    global.requestAnimationFrame(passo);
  }

  /*
   * Skeleton discreto do painel: mostra o esqueleto por um
   * instante mínimo (sem travar a tela) e depois revela o
   * conteúdo real. Retorna Promise resolvida ao terminar.
   */
  function mostrarSkeleton(elementoSkeleton, elementoConteudo, duracaoMs) {
    if (!elementoSkeleton || !elementoConteudo) return Promise.resolve();
    elementoSkeleton.hidden = false;
    elementoConteudo.setAttribute("aria-busy", "true");
    var espera = menosMovimento() ? 0 : duracaoMs == null ? 420 : duracaoMs;
    return new Promise(function (resolve) {
      setTimeout(function () {
        elementoSkeleton.hidden = true;
        elementoConteudo.removeAttribute("aria-busy");
        resolve();
      }, espera);
    });
  }

  function rolarAte(elemento) {
    if (!elemento || !elemento.scrollIntoView) return;
    elemento.scrollIntoView({
      behavior: menosMovimento() ? "auto" : "smooth",
      block: "start"
    });
  }

  var api = {
    menosMovimento: menosMovimento,
    ativarReveal: ativarReveal,
    contarAte: contarAte,
    mostrarSkeleton: mostrarSkeleton,
    rolarAte: rolarAte
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.FechaCerto = global.FechaCerto || {};
  global.FechaCerto.motion = api;
})(typeof window !== "undefined" ? window : globalThis);
