/*
 * Vista Alta Residencial — acessibilidade (script clássico, file:// ok).
 * Teclado na fachada, Esc, foco e anúncios para leitor de tela.
 */
(function (raiz) {
  "use strict";
  if (!raiz || !raiz.document) return;
  var document = raiz.document;

  function prefereMenosMovimento() {
    try {
      return typeof raiz.matchMedia === "function" &&
        raiz.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) { return false; }
  }

  /* Rolagem que respeita prefers-reduced-motion. */
  function rolarPara(el) {
    if (!el || typeof el.scrollIntoView !== "function") return;
    try { el.scrollIntoView({ behavior: prefereMenosMovimento() ? "auto" : "smooth", block: "start" }); }
    catch (e) { el.scrollIntoView(); }
  }

  /* Região aria-live única para anúncios discretos (toast/confirmação). */
  var regiao = null;
  function anunciar(mensagem) {
    if (!regiao) {
      regiao = document.createElement("p");
      regiao.className = "sr-only";
      regiao.setAttribute("aria-live", "polite");
      regiao.setAttribute("role", "status");
      document.body.appendChild(regiao);
    }
    regiao.textContent = "";
    /* Troca assíncrona para o leitor de tela perceber a mudança. */
    setTimeout(function () { regiao.textContent = mensagem; }, 30);
  }

  /*
   * Fachada navegável por teclado: setas movem entre andares (grade de
   * 4 colunas no desktop, mas a ordem do DOM é 12º -> 1º), Home/End vão
   * aos extremos. Enter/Espaço já são nativos do <button>.
   * Delegação: funciona mesmo com a fachada re-renderizada.
   */
  function tecladoFachada(container, colunas) {
    if (!container) return;
    var cols = colunas || 4;
    container.addEventListener("keydown", function (e) {
      var botoes = Array.prototype.slice.call(container.querySelectorAll("[data-andar]"));
      var i = botoes.indexOf(document.activeElement);
      if (i === -1) return;
      var destino = null;
      switch (e.key) {
        case "ArrowRight": destino = i + 1; break;
        case "ArrowLeft": destino = i - 1; break;
        case "ArrowDown": destino = i + cols; break;
        case "ArrowUp": destino = i - cols; break;
        case "Home": destino = 0; break;
        case "End": destino = botoes.length - 1; break;
        default: return;
      }
      e.preventDefault();
      destino = Math.max(0, Math.min(botoes.length - 1, destino));
      botoes[destino].focus();
    });
  }

  /*
   * Esc fecha o que estiver aberto (menu mobile, toast) e devolve o foco
   * a quem abriu. `fechar` retorna true se fechou algo.
   */
  function escGlobal(fechar) {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" || e.key === "Esc") fechar();
    });
  }

  /* Marca/limpa erro de campo: aria-invalid + descrição associada. */
  function marcarErro(campo, temErro) {
    if (!campo) return;
    if (temErro) campo.setAttribute("aria-invalid", "true");
    else campo.removeAttribute("aria-invalid");
  }

  raiz.VistaAltaA11y = {
    prefereMenosMovimento: prefereMenosMovimento,
    rolarPara: rolarPara, anunciar: anunciar,
    tecladoFachada: tecladoFachada, escGlobal: escGlobal,
    marcarErro: marcarErro
  };
})(typeof window !== "undefined" ? window : null);
