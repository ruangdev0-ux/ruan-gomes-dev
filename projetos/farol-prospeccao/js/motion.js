/*
 * Farol Prospecção — movimento (js/motion.js)
 *
 * Script clássico (file:// sem servidor). Expõe `window.FarolMotion`.
 * Reveal ao rolar, contagem discreta dos KPIs e o estado de carregamento
 * inicial — tudo desligado quando a pessoa prefere menos movimento
 * (prefers-reduced-motion) ou quando IntersectionObserver não existe.
 * Movimento aqui é enfeite: nenhum conteúdo depende dele para aparecer.
 */
(function (global) {
  "use strict";

  function movimentoReduzido() {
    return typeof global.matchMedia === "function" &&
      global.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /*
   * Marca .reveal-pendente e revela (.revelado) quando entra na tela,
   * com leve escalonamento entre irmãos. Sem observer ou com movimento
   * reduzido, revela tudo de imediato.
   */
  function revelar(elementos) {
    var lista = Array.prototype.slice.call(elementos || []);
    if (!lista.length) return;
    if (movimentoReduzido() || typeof global.IntersectionObserver !== "function") {
      lista.forEach(function (el) { el.classList.add("revelado"); });
      return;
    }
    var observador = new global.IntersectionObserver(function (entradas) {
      entradas.forEach(function (entrada) {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add("revelado");
        observador.unobserve(entrada.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    lista.forEach(function (el, i) {
      el.classList.add("reveal-pendente");
      el.style.setProperty("--reveal-atraso", (Math.min(i, 6) * 60) + "ms");
      observador.observe(el);
    });
  }

  /*
   * Contagem curta (máx. ~600ms) de 0 até o valor do KPI.
   * Com movimento reduzido, escreve o valor final direto.
   */
  function contarAte(elemento, valorFinal) {
    if (!elemento) return;
    var destino = Number(valorFinal) || 0;
    if (movimentoReduzido() || destino === 0 ||
        typeof global.requestAnimationFrame !== "function") {
      elemento.textContent = String(destino);
      return;
    }
    var inicio = null;
    var duracao = 600;
    function passo(agora) {
      if (inicio === null) inicio = agora;
      var progresso = Math.min(1, (agora - inicio) / duracao);
      var suavizado = 1 - Math.pow(1 - progresso, 3);
      elemento.textContent = String(Math.round(destino * suavizado));
      if (progresso < 1) global.requestAnimationFrame(passo);
    }
    global.requestAnimationFrame(passo);
  }

  /*
   * Loading discreto da primeira pintura: o esqueleto já vem no HTML;
   * aqui só garantimos que ele sai (e o conteúdo entra) sem piscar —
   * espera um frame e respeita um teto curto mesmo se algo travar.
   */
  function encerrarCarregamento(esqueleto, conteudo) {
    function mostrar() {
      if (esqueleto) esqueleto.hidden = true;
      if (conteudo) {
        conteudo.hidden = false;
        conteudo.classList.add("revelado");
      }
    }
    if (movimentoReduzido() || typeof global.requestAnimationFrame !== "function") {
      mostrar();
      return;
    }
    global.requestAnimationFrame(function () {
      global.requestAnimationFrame(mostrar);
    });
    setTimeout(mostrar, 900); /* teto de segurança */
  }

  /* Rolagem suave só para quem não pediu menos movimento. */
  function rolarPara(elemento) {
    if (!elemento || typeof elemento.scrollIntoView !== "function") return;
    elemento.scrollIntoView({
      behavior: movimentoReduzido() ? "auto" : "smooth",
      block: "start"
    });
  }

  var api = {
    movimentoReduzido: movimentoReduzido,
    revelar: revelar,
    contarAte: contarAte,
    encerrarCarregamento: encerrarCarregamento,
    rolarPara: rolarPara
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FarolMotion = api;
})(typeof window !== "undefined" ? window : globalThis);
