/*
 * Vista Alta Residencial — movimento (script clássico, file:// ok).
 * Reveal ao rolar + loading discreto no confirmar. Tudo desligado com
 * prefers-reduced-motion; sem IntersectionObserver, nada fica escondido.
 */
(function (raiz) {
  "use strict";
  if (!raiz || !raiz.document) return;
  var document = raiz.document;

  function reduzido() {
    try {
      return typeof raiz.matchMedia === "function" &&
        raiz.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) { return false; }
  }

  /*
   * Elementos [data-reveal] entram com fade+subida uma única vez.
   * A classe .reveal-ativo no <html> é o que arma o estado inicial no
   * CSS — se este script não rodar, o conteúdo aparece normalmente.
   */
  function revelar() {
    var alvos = document.querySelectorAll("[data-reveal]");
    if (!alvos.length) return;
    if (reduzido() || typeof raiz.IntersectionObserver !== "function") {
      alvos.forEach(function (el) { el.classList.add("revelado"); });
      return;
    }
    document.documentElement.classList.add("reveal-ativo");
    var observador = new raiz.IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (entrada.isIntersecting) {
          entrada.target.classList.add("revelado");
          observador.unobserve(entrada.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    alvos.forEach(function (el) { observador.observe(el); });
  }

  /*
   * Loading discreto num botão: spinner via CSS (.carregando), texto
   * trocado, aria-busy e disabled para não confirmar duas vezes.
   * Retorna a função que restaura o botão.
   */
  function carregando(botao, texto) {
    if (!botao) return function () {};
    var original = botao.innerHTML;
    botao.disabled = true;
    botao.classList.add("carregando");
    botao.setAttribute("aria-busy", "true");
    botao.innerHTML = '<span class="spinner" aria-hidden="true"></span>' + (texto || "Confirmando…");
    return function restaurar() {
      botao.disabled = false;
      botao.classList.remove("carregando");
      botao.removeAttribute("aria-busy");
      botao.innerHTML = original;
    };
  }

  raiz.VistaAltaMotion = { revelar: revelar, carregando: carregando, reduzido: reduzido };
})(typeof window !== "undefined" ? window : null);
