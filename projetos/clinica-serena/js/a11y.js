"use strict";
/* Clínica Serena — acessibilidade (script clássico, sem ES modules).
   Complementa app.js sem reescrevê-lo:
   - setas/Home/End dentro dos grupos de chips e cartões (teclado completo);
   - foco restaurado quando app.js re-renderiza a lista e destrói o botão focado;
   - Esc fecha menu/confirmação devolvendo o foco a quem abriu;
   - região aria-live para anunciar seleções e resultados;
   - aria-invalid/aria-describedby coerentes nos campos nome/telefone. */
(function (global) {
  /* Grupos navegáveis por setas. Cada seletor é um grupo independente. */
  var GRUPOS = [
    "[data-especialidade]",
    "[data-data]",
    "[data-horario]",
    "[data-convenio]",
    "[data-passo]",
  ];

  /* Próximo índice do grupo para uma tecla, com volta nas pontas.
     Retorna -1 quando a tecla não é de navegação. Pura e testável. */
  function proximoIndice(atual, total, tecla) {
    if (total <= 0) return -1;
    switch (tecla) {
      case "ArrowRight":
      case "ArrowDown":
        return (atual + 1) % total;
      case "ArrowLeft":
      case "ArrowUp":
        return (atual - 1 + total) % total;
      case "Home":
        return 0;
      case "End":
        return total - 1;
      default:
        return -1;
    }
  }

  function grupoDe(elemento) {
    if (!elemento || !elemento.matches) return null;
    for (var i = 0; i < GRUPOS.length; i++) {
      if (elemento.matches(GRUPOS[i])) return GRUPOS[i];
    }
    return null;
  }

  /* Só itens alcançáveis: horário ocupado (disabled) fica fora das setas. */
  function itensDoGrupo(seletor) {
    return Array.prototype.slice.call(document.querySelectorAll(seletor))
      .filter(function (el) { return !el.disabled && !el.closest("[hidden]"); });
  }

  function anunciar(mensagem) {
    var regiao = document.getElementById("anuncios");
    if (!regiao) return;
    /* Limpar antes garante que leitores de tela repitam mensagens iguais. */
    regiao.textContent = "";
    global.setTimeout(function () { regiao.textContent = mensagem; }, 40);
  }

  function marcarInvalido(campo, invalido) {
    if (!campo) return;
    if (invalido) campo.setAttribute("aria-invalid", "true");
    else campo.removeAttribute("aria-invalid");
  }

  function iniciar() {
    var documento = document;

    /* Região de anúncios (criada aqui se o HTML não trouxer). */
    if (!documento.getElementById("anuncios")) {
      var regiao = documento.createElement("p");
      regiao.id = "anuncios";
      regiao.className = "sr-only";
      regiao.setAttribute("role", "status");
      regiao.setAttribute("aria-live", "polite");
      documento.body.appendChild(regiao);
    }

    /* Convênio inicial: classe visual alinhada ao aria-pressed do HTML. */
    documento.querySelectorAll("[data-convenio]").forEach(function (botao) {
      botao.classList.toggle("selecionado", botao.getAttribute("aria-pressed") === "true");
    });

    /* Setas dentro dos grupos (delegação: sobrevive às re-renderizações). */
    documento.addEventListener("keydown", function (evento) {
      var seletor = grupoDe(evento.target);
      if (!seletor) return;
      var itens = itensDoGrupo(seletor);
      var atual = itens.indexOf(evento.target);
      if (atual === -1) return;
      var destino = proximoIndice(atual, itens.length, evento.key);
      if (destino === -1) return;
      evento.preventDefault();
      itens[destino].focus();
    });

    /* app.js recria chips ao clicar; sem isto o foco cai no <body> e quem
       usa teclado/leitor de tela perde o lugar. Restaura no item equivalente,
       mas nunca rouba foco que app.js moveu de propósito (ex.: especialidade
       leva ao campo de profissional). */
    var ultimoClique = null;
    documento.addEventListener("click", function (evento) {
      var alvo = evento.target.closest
        ? evento.target.closest("[data-data],[data-horario],[data-convenio]")
        : null;
      if (!alvo) { ultimoClique = null; return; }
      var atributo = alvo.hasAttribute("data-data") ? "data-data"
        : alvo.hasAttribute("data-horario") ? "data-horario" : "data-convenio";
      ultimoClique = { atributo: atributo, valor: alvo.getAttribute(atributo) };
      global.setTimeout(function () {
        if (!ultimoClique) return;
        var corpo = documento.body;
        if (documento.activeElement && documento.activeElement !== corpo) return;
        var equivalente = documento.querySelector(
          "[" + ultimoClique.atributo + '="' + ultimoClique.valor + '"]');
        if (equivalente && !equivalente.disabled) equivalente.focus({ preventScroll: true });
        ultimoClique = null;
      }, 0);
    });

    /* Esc: fecha a confirmação (foco volta ao confirmar) ou o menu
       (foco volta ao botão do menu). app.js também fecha o menu no Esc;
       aqui só completamos a devolução de foco. */
    documento.addEventListener("keydown", function (evento) {
      if (evento.key !== "Escape") return;
      var confirmacao = documento.getElementById("confirmacao");
      if (confirmacao && !confirmacao.hidden) {
        confirmacao.hidden = true;
        var confirmar = documento.getElementById("btn-confirmar");
        if (confirmar) confirmar.focus({ preventScroll: true });
        anunciar("Confirmação fechada.");
        return;
      }
      var menu = documento.getElementById("menu-principal");
      var btnMenu = documento.getElementById("btn-menu");
      if (menu && menu.classList.contains("aberto") && btnMenu) {
        global.setTimeout(function () { btnMenu.focus({ preventScroll: true }); }, 0);
      }
    });

    /* Nome/telefone: limpar o estado inválido assim que a pessoa corrige. */
    ["campo-nome", "campo-telefone"].forEach(function (id) {
      var campo = documento.getElementById(id);
      if (!campo) return;
      campo.addEventListener("input", function () { marcarInvalido(campo, false); });
    });

    /* Anúncios das seleções principais (o resumo visual já atualiza). */
    documento.addEventListener("click", function (evento) {
      var chip = evento.target.closest
        ? evento.target.closest("[data-data],[data-horario],[data-convenio],[data-especialidade]")
        : null;
      if (!chip || chip.disabled) return;
      var rotulo = chip.getAttribute("aria-label") || chip.textContent.trim().replace(/\s+/g, " ");
      if (chip.hasAttribute("data-horario")) anunciar("Horário " + chip.getAttribute("data-horario") + " selecionado.");
      else if (chip.hasAttribute("data-data")) anunciar("Dia selecionado: " + rotulo + ".");
      else if (chip.hasAttribute("data-convenio")) anunciar("Convênio selecionado: " + rotulo + ".");
    });
  }

  var api = {
    GRUPOS: GRUPOS,
    proximoIndice: proximoIndice,
    anunciar: anunciar,
    marcarInvalido: marcarInvalido,
    iniciar: iniciar,
  };

  global.SerenaA11y = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", iniciar);
    } else {
      iniciar();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
