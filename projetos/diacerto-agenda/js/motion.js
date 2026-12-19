"use strict";
/*
 * DiaCerto Agenda — movimento (js/motion.js)
 *
 * Camada clássica (file:// ok, sem ES modules):
 *   - Reveal suave dos blocos [data-reveal] ao entrarem na tela.
 *   - Estado de carregamento em botões (salvar/exportar): desabilita,
 *     aria-busy e spinner via CSS, sem travar a ação em si.
 *   - Respeita prefers-reduced-motion: sem animação, conteúdo visível
 *     de imediato. Sem IntersectionObserver, também mostra tudo.
 */
(function (global) {
  var doc = typeof document !== "undefined" ? document : null;

  function movimentoReduzido() {
    return !!(
      global.matchMedia &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function revelarTudo(elementos) {
    elementos.forEach(function (el) { el.classList.add("revelado"); });
  }

  function iniciarReveal(raiz) {
    if (!doc) return;
    var elementos = Array.prototype.slice.call(
      (raiz || doc).querySelectorAll("[data-reveal]:not(.revelado)")
    );
    if (!elementos.length) return;
    if (movimentoReduzido() || typeof global.IntersectionObserver !== "function") {
      revelarTudo(elementos);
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
    elementos.forEach(function (el) { observador.observe(el); });
  }

  /*
   * Liga/desliga o estado de carregamento de um botão.
   * Guarda o rótulo original para restaurar depois.
   */
  function definirCarregando(botao, carregando, rotuloCarregando) {
    if (!botao) return;
    if (carregando) {
      if (botao.dataset.rotuloOriginal === undefined)
        botao.dataset.rotuloOriginal = botao.innerHTML;
      botao.disabled = true;
      botao.setAttribute("aria-busy", "true");
      botao.classList.add("carregando");
      if (rotuloCarregando) botao.innerHTML = rotuloCarregando;
    } else {
      botao.disabled = false;
      botao.removeAttribute("aria-busy");
      botao.classList.remove("carregando");
      if (botao.dataset.rotuloOriginal !== undefined) {
        botao.innerHTML = botao.dataset.rotuloOriginal;
        delete botao.dataset.rotuloOriginal;
      }
    }
  }

  /*
   * Executa a ação já com o botão em estado de carregamento e garante a
   * restauração mesmo se a ação lançar erro. O tempo mínimo é só visual
   * (a pessoa percebe que algo aconteceu); a ação roda na hora.
   */
  function comCarregamento(botao, rotuloCarregando, acao, tempoMinimoMs) {
    definirCarregando(botao, true, rotuloCarregando);
    var inicio = Date.now();
    function restaurar() {
      var restante = Math.max(0, (tempoMinimoMs == null ? 350 : tempoMinimoMs) - (Date.now() - inicio));
      setTimeout(function () { definirCarregando(botao, false); }, restante);
    }
    try {
      var resultado = acao();
      if (resultado && typeof resultado.then === "function") {
        return resultado.then(
          function (v) { restaurar(); return v; },
          function (e) { restaurar(); throw e; }
        );
      }
      restaurar();
      return resultado;
    } catch (e) {
      restaurar();
      throw e;
    }
  }

  var api = {
    movimentoReduzido: movimentoReduzido,
    iniciarReveal: iniciarReveal,
    definirCarregando: definirCarregando,
    comCarregamento: comCarregamento,
  };

  global.DiaCertoMotion = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
