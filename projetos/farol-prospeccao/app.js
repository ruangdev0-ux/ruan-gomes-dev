/*
 * Farol Prospecção — interface (app.js)
 *
 * Camada fina de DOM sobre js/core.js (domínio + persistência),
 * js/a11y.js (foco/anúncios/atalhos) e js/motion.js (reveal/loading).
 * Scripts clássicos em ordem no index.html: funciona em file://,
 * sem servidor e sem bundler.
 *
 * No Node, este arquivo apenas reexporta o núcleo — os testes antigos
 * que faziam require("../app.js") continuam valendo.
 */
"use strict";

if (typeof module !== "undefined" && module.exports && typeof document === "undefined") {
  module.exports = require("./js/core.js");
}

if (typeof document !== "undefined") {
  (function () {
    var Core = window.FarolCore;
    var A11y = window.FarolA11y;
    var Motion = window.FarolMotion;
    if (!Core) return; /* sem núcleo não há o que renderizar */

    var $ = function (s) { return document.querySelector(s); };
    var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

    /* Storage seguro: em alguns contextos (file:// restrito, modo
       privado antigo) acessar localStorage pode lançar. Nesse caso o
       app roda em memória e avisa, em vez de quebrar. */
    var storageMemoria = (function () {
      var dados = {};
      return {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(dados, k) ? dados[k] : null; },
        setItem: function (k, v) { dados[k] = String(v); },
        removeItem: function (k) { delete dados[k]; }
      };
    })();
    var storage = storageMemoria;
    var storagePersistente = false;
    try {
      var teste = "__farol_teste__";
      window.localStorage.setItem(teste, "1");
      window.localStorage.removeItem(teste);
      storage = window.localStorage;
      storagePersistente = true;
    } catch (e) { /* segue em memória */ }

    var carregado = Core.carregar(storage);
    var lista = carregado.lista;
    var filtroStatus = "";
    var selecionadoId = null;
    var mensagemDeId = null; /* de quem é o texto atual da caixa */
    var avisoPersistenciaMostrado = false;

    /* ---------------- Toast + anúncios ---------------- */
    var toastTimer = null;
    function toast(mensagem, tipo) {
      var t = $("#toast");
      t.textContent = mensagem;
      t.classList.toggle("erro-toast", tipo === "erro");
      t.hidden = false;
      if (A11y) A11y.anunciar($("#anuncio"), mensagem);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { t.hidden = true; }, tipo === "erro" ? 5600 : 3600);
    }
    $("#toast").addEventListener("click", function () { $("#toast").hidden = true; });

    function persistir() {
      if (!storagePersistente) {
        if (!avisoPersistenciaMostrado) {
          avisoPersistenciaMostrado = true;
          toast("Este navegador não deixou salvar: as alterações valem só nesta sessão.", "erro");
        }
        Core.salvar(storage, lista);
        return;
      }
      var resultado = Core.salvar(storage, lista);
      if (!resultado.ok && !avisoPersistenciaMostrado) {
        avisoPersistenciaMostrado = true;
        toast(resultado.motivo === "quota"
          ? "Sem espaço no navegador para salvar. Exporte o CSV e exclua prospectos antigos."
          : "Não consegui salvar neste navegador. Exporte o CSV para não perder a lista.", "erro");
      }
    }

    /* ---------------- Menu móvel ---------------- */
    var btnMenu = $("#btn-menu");
    function fecharMenu() {
      $("#menu").classList.remove("aberto");
      btnMenu.setAttribute("aria-expanded", "false");
      btnMenu.setAttribute("aria-label", "Abrir menu");
    }
    btnMenu.addEventListener("click", function () {
      var aberto = $("#menu").classList.toggle("aberto");
      btnMenu.setAttribute("aria-expanded", String(aberto));
      btnMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
    });
    $$("#menu a").forEach(function (a) {
      a.addEventListener("click", function () {
        fecharMenu();
        if (a.dataset.navFiltro) { filtroStatus = a.dataset.navFiltro; render(); }
      });
    });

    /* ---------------- Seleção e mensagem ---------------- */
    function selecionado() {
      return lista.filter(function (p) { return p.id === selecionadoId; })[0] ||
        Core.ordenar(lista.filter(function (p) { return p.status !== "descartado"; }))[0] ||
        lista[0] || null;
    }

    function atualizarContagem() {
      var textoAtual = $("#mensagem-texto").value;
      var el = $("#mensagem-contagem");
      el.textContent = textoAtual.length + " / " + Core.LIMITES.mensagem.max + " caracteres";
      el.classList.toggle("limite", textoAtual.length > Core.LIMITES.mensagem.max);
    }

    function mostrarFeedback(mensagem, erro) {
      var fb = $("#mensagem-feedback");
      fb.textContent = mensagem;
      fb.classList.toggle("erro-feedback", !!erro);
      fb.hidden = false;
    }
    function esconderFeedback() { $("#mensagem-feedback").hidden = true; }

    function renderMensagem(manterTexto) {
      var p = selecionado();
      if (!p) {
        $("#mensagem-para").textContent = "Cadastre um prospecto para gerar a mensagem.";
        $("#mensagem-texto").value = "";
        atualizarContagem();
        return;
      }
      selecionadoId = p.id;
      var contato = p.contato ? " · contato: <b>" + Core.escapar(p.contato) + "</b>" : "";
      $("#mensagem-para").innerHTML =
        "Para <b>" + Core.escapar(p.empresa) + "</b> (" + Core.escapar(p.segmento) +
        ", nota " + Core.nota(p) + ")" + contato +
        ". Revise antes de enviar: nada sai daqui automaticamente.";
      /* Mantém a edição manual só se o texto continua sendo do mesmo
         prospecto; trocou a seleção (ou caixa vazia), gera de novo. */
      if (!manterTexto || mensagemDeId !== p.id || !$("#mensagem-texto").value.trim()) {
        $("#mensagem-texto").value = Core.mensagemPara(p);
      }
      mensagemDeId = p.id;
      atualizarContagem();
    }

    /* ---------------- Render da lista ---------------- */
    function badgeRetorno(p) {
      if (p.status === "descartado") return "";
      if (Core.retornoHoje(p)) return '<span class="badge badge-retorno-hoje">Retorno hoje</span>';
      var dias = Number(p.retornoEm);
      return '<span class="badge badge-retorno">Retorno em ' + dias +
        (dias === 1 ? " dia" : " dias") + "</span>";
    }

    function cardHTML(p, indice) {
      var n = Core.nota(p);
      var faixa = Core.faixaNota(n);
      var sinal = Core.SINAIS[p.sinais] ? Core.SINAIS[p.sinais][0] : p.sinais;
      var contato = p.contato
        ? ' · <span class="contato">' + Core.escapar(p.contato) + "</span>" : "";
      var opcoes = Core.STATUS.map(function (s) {
        return '<option value="' + s[0] + '"' +
          (s[0] === p.status ? " selected" : "") + ">" + s[1] + "</option>";
      }).join("");
      return '' +
      '<article class="item faixa-' + faixa +
        (p.id === selecionadoId ? " selecionado" : "") +
        (p.status === "descartado" ? " descartado" : "") + '">' +
        '<div class="nota-wrap">' +
          '<span class="posicao">' + (indice + 1) + "º do dia</span>" +
          '<div class="nota ' + faixa + '" style="--nota:' + n + '" role="img" ' +
            'aria-label="Nota de prioridade ' + n + ' de 100">' + n + "</div>" +
          '<span class="nota-rotulo">prioridade</span>' +
        "</div>" +
        '<div class="item-corpo">' +
          "<h3>" + Core.escapar(p.empresa) + "</h3>" +
          "<p>" + Core.escapar(p.segmento) + " · " +
            Core.escapar(p.cidade || "cidade não informada") + " · " +
            Core.escapar(sinal) + contato + "</p>" +
          '<div class="badges">' + badgeRetorno(p) +
            '<span class="badge badge-status-' + p.status + '">' +
              Core.escapar(Core.rotuloStatus(p.status)) + "</span>" +
          "</div>" +
        "</div>" +
        '<div class="item-acoes">' +
          '<select data-status-de="' + Core.escapar(p.id) + '" aria-label="Status de ' +
            Core.escapar(p.empresa) + '">' + opcoes + "</select>" +
          '<button type="button" class="acao-mensagem" data-mensagem="' +
            Core.escapar(p.id) + '">Mensagem pronta</button>' +
          '<div class="item-acoes-linha">' +
            '<button type="button" data-adiar="' + Core.escapar(p.id) +
              '" aria-label="Adiar retorno de ' + Core.escapar(p.empresa) +
              ' em 2 dias">Adiar +2d</button>' +
            '<button type="button" data-editar="' + Core.escapar(p.id) +
              '" aria-label="Editar ' + Core.escapar(p.empresa) + '">Editar</button>' +
          "</div>" +
          '<button type="button" class="acao-excluir" data-excluir="' +
            Core.escapar(p.id) + '" aria-label="Excluir ' +
            Core.escapar(p.empresa) + '">Excluir</button>' +
        "</div>" +
      "</article>";
    }

    function render() {
      /* Segmentos disponíveis (preserva a escolha atual) */
      var segmentos = [];
      lista.forEach(function (p) {
        if (segmentos.indexOf(p.segmento) === -1) segmentos.push(p.segmento);
      });
      segmentos.sort(function (a, b) { return a.localeCompare(b, "pt-BR"); });
      var segAtual = $("#filtro-segmento").value;
      $("#filtro-segmento").innerHTML =
        '<option value="">Todos os segmentos</option>' +
        segmentos.map(function (s) {
          return "<option" + (s === segAtual ? " selected" : "") + ">" +
            Core.escapar(s) + "</option>";
        }).join("");

      /* KPIs */
      var hoje = lista.filter(Core.retornoHoje).length;
      var kpis = [
        ["retorno", hoje, "retornos vencendo hoje"],
        ["novo", lista.filter(function (p) { return p.status === "novo"; }).length, "ainda não abordados"],
        ["respondeu", lista.filter(function (p) { return p.status === "respondeu"; }).length, "responderam"],
        ["reuniao", lista.filter(function (p) { return p.status === "reuniao"; }).length, "reuniões marcadas"]
      ];
      $("#kpis").innerHTML = kpis.map(function (k, i) {
        return '<button type="button" class="kpi' + (i === 0 ? " destaque" : "") +
          (filtroStatus === k[0] ? " ativo" : "") + '" data-kpi="' + k[0] +
          '" aria-pressed="' + (filtroStatus === k[0]) +
          '" aria-label="Filtrar: ' + k[2] + ' (' + k[1] + ')">' +
          '<b data-kpi-valor="' + k[1] + '">' + k[1] + "</b><span>" + k[2] + "</span></button>";
      }).join("");
      $$("[data-kpi]").forEach(function (b) {
        b.addEventListener("click", function () {
          filtroStatus = filtroStatus === b.dataset.kpi ? "" : b.dataset.kpi;
          render();
        });
      });
      if (Motion) {
        $$("[data-kpi-valor]").forEach(function (el) {
          Motion.contarAte(el, Number(el.dataset.kpiValor));
        });
      }

      /* Filtros de status */
      var filtros = [["", "Todos"], ["retorno", "Retorno hoje"]].concat(Core.STATUS);
      $("#filtros-status").innerHTML = filtros.map(function (f) {
        return '<button type="button" data-status="' + f[0] + '"' +
          (filtroStatus === f[0] ? ' class="ativo"' : "") +
          ' aria-pressed="' + (filtroStatus === f[0]) + '">' + f[1] + "</button>";
      }).join("");
      $$("#filtros-status button").forEach(function (b) {
        b.addEventListener("click", function () {
          filtroStatus = b.dataset.status;
          render();
        });
      });

      /* Lista do dia */
      var visiveis = Core.filtrar(lista, {
        busca: $("#busca").value,
        status: filtroStatus,
        segmento: $("#filtro-segmento").value
      });
      var resumo = "Mostrando " + visiveis.length + " de " + lista.length +
        " prospectos, retorno de hoje e maior nota primeiro.";
      $("#resumo-lista").textContent = resumo;
      $("#vazio").hidden = visiveis.length > 0;
      $("#prospectos").innerHTML = visiveis.map(cardHTML).join("");

      $$("[data-status-de]").forEach(function (select) {
        select.addEventListener("change", function () {
          var p = lista.filter(function (x) { return x.id === select.dataset.statusDe; })[0];
          if (!p) return;
          p.status = select.value;
          if (p.status === "contatado" && Number(p.retornoEm) <= 0) p.retornoEm = 2;
          render();
          toast(p.empresa + ": " + Core.rotuloStatus(p.status) +
            (p.status === "contatado" ? ". Retorno em " + p.retornoEm + " dias." : "."));
        });
      });
      $$("[data-mensagem]").forEach(function (b) {
        b.addEventListener("click", function () {
          selecionadoId = b.dataset.mensagem;
          esconderFeedback();
          renderMensagem();
          render(); /* atualiza o destaque do card selecionado */
          if (Motion) Motion.rolarPara($("#mensagem"));
          else $("#mensagem").scrollIntoView();
        });
      });
      $$("[data-adiar]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = lista.filter(function (x) { return x.id === b.dataset.adiar; })[0];
          if (!p) return;
          p.retornoEm = Math.max(0, Number(p.retornoEm)) + 2;
          render();
          toast("Retorno de " + p.empresa + " adiado para daqui a " + p.retornoEm + " dias.");
        });
      });
      $$("[data-editar]").forEach(function (b) {
        b.addEventListener("click", function (e) { abrirDialogo(b.dataset.editar, e.currentTarget); });
      });
      $$("[data-excluir]").forEach(function (b) {
        b.addEventListener("click", function () {
          var p = lista.filter(function (x) { return x.id === b.dataset.excluir; })[0];
          if (!p) return;
          if (window.confirm("Excluir " + p.empresa + " da lista?")) {
            lista = lista.filter(function (x) { return x.id !== p.id; });
            if (selecionadoId === p.id) selecionadoId = null;
            render();
            toast("Prospecto excluído.");
          }
        });
      });

      renderMensagem(true);
      persistir();
    }

    /* ---------------- Diálogo cadastrar/editar ---------------- */
    var dialogo = $("#dialogo");
    $("#campo-status").innerHTML = Core.STATUS.map(function (s) {
      return '<option value="' + s[0] + '">' + s[1] + "</option>";
    }).join("");

    var campos = {
      id: $("#campo-id"), empresa: $("#campo-empresa"),
      segmento: $("#campo-segmento"), cidade: $("#campo-cidade"),
      contato: $("#campo-contato"), status: $("#campo-status"),
      retorno: $("#campo-retorno"), sinais: $("#campo-sinais")
    };

    function limparErros() {
      $("#erro").hidden = true;
      [campos.empresa, campos.segmento, campos.cidade, campos.contato].forEach(function (c) {
        if (A11y) A11y.marcarInvalido(c, false);
        else c.removeAttribute("aria-invalid");
      });
    }

    function abrirDialogo(id, origem) {
      var p = lista.filter(function (x) { return x.id === id; })[0] || null;
      $("#dialogo-titulo").textContent = p ? "Editar prospecto" : "Novo prospecto";
      campos.id.value = p ? p.id : "";
      campos.empresa.value = p ? p.empresa : "";
      campos.segmento.value = p ? p.segmento : "";
      campos.cidade.value = p ? (p.cidade || "") : "";
      campos.contato.value = p ? (p.contato || "") : "";
      campos.status.value = p ? p.status : "novo";
      campos.retorno.value = p
        ? String(Core.RETORNOS.indexOf(Number(p.retornoEm)) !== -1 ? p.retornoEm : 2)
        : "0";
      campos.sinais.value = p ? p.sinais : "sem-site";
      limparErros();
      if (A11y) A11y.guardarFoco(origem);
      if (typeof dialogo.showModal === "function") {
        if (!dialogo.open) dialogo.showModal();
      } else {
        dialogo.setAttribute("open", "");
      }
      campos.empresa.focus();
      if (p) campos.empresa.select();
    }

    function fecharDialogo() {
      if (typeof dialogo.close === "function" && dialogo.open) dialogo.close();
      else dialogo.removeAttribute("open");
      if (A11y) A11y.restaurarFoco();
    }

    $("#btn-novo").addEventListener("click", function (e) { abrirDialogo(null, e.currentTarget); });
    $("#btn-vazio-novo").addEventListener("click", function (e) { abrirDialogo(null, e.currentTarget); });
    $("#btn-fechar").addEventListener("click", fecharDialogo);
    $("#btn-cancelar").addEventListener("click", fecharDialogo);
    dialogo.addEventListener("click", function (e) {
      if (e.target === dialogo) fecharDialogo(); /* clique no fundo */
    });
    dialogo.addEventListener("cancel", function () {
      /* Esc nativo do <dialog>: só devolve o foco */
      if (A11y) setTimeout(A11y.restaurarFoco, 0);
    });
    if (A11y) A11y.escFecha(dialogo, fecharDialogo);

    $("#btn-testar").addEventListener("click", function (e) {
      abrirDialogo(null, e.currentTarget);
      campos.empresa.value = "Padaria Trigo Real Teste";
      campos.segmento.value = "Alimentação";
      campos.cidade.value = "Passos/MG";
      campos.contato.value = "@padariatrigo.real";
      toast("Preenchi um exemplo: salve e copie a mensagem pronta dele.");
    });

    $("#formulario").addEventListener("submit", function (e) {
      e.preventDefault();
      var p = {
        id: campos.id.value || "p" + Date.now(),
        empresa: campos.empresa.value.trim(),
        segmento: campos.segmento.value.trim(),
        cidade: campos.cidade.value.trim(),
        contato: campos.contato.value.trim(),
        status: campos.status.value,
        retornoEm: Number(campos.retorno.value),
        sinais: campos.sinais.value
      };
      var erro = Core.validar(p);
      if (erro) {
        limparErros();
        $("#erro").textContent = erro;
        $("#erro").hidden = false;
        var culpado = /empresa/i.test(erro) ? campos.empresa
          : /segmento/i.test(erro) ? campos.segmento
          : /cidade/i.test(erro) ? campos.cidade
          : /contato|instagram|e-mail|telefone/i.test(erro) ? campos.contato
          : campos.empresa;
        if (A11y) A11y.marcarInvalido(culpado, true);
        else culpado.focus();
        return;
      }
      var i = -1;
      lista.forEach(function (x, idx) { if (x.id === p.id) i = idx; });
      if (i >= 0) lista[i] = p; else lista.unshift(p);
      selecionadoId = p.id;
      filtroStatus = "";
      $("#busca").value = "";
      $("#filtro-segmento").value = "";
      fecharDialogo();
      esconderFeedback();
      render();
      renderMensagem();
      toast(p.empresa + " salvo com nota " + Core.nota(p) + ".");
    });

    /* ---------------- Busca e filtros ---------------- */
    $("#busca").addEventListener("input", render);
    $("#filtro-segmento").addEventListener("change", render);
    if (A11y) A11y.atalhoBusca($("#busca"));
    $("#btn-limpar").addEventListener("click", function () {
      filtroStatus = "";
      $("#busca").value = "";
      $("#filtro-segmento").value = "";
      render();
      $("#busca").focus();
    });

    /* ---------------- Copiar com fallback robusto ----------------
       Ordem: Clipboard API (contexto seguro) -> execCommand com a
       seleção preservada -> instrução manual com texto selecionado.
       Valida a mensagem antes: vazia/curta/placeholder não copia. */
    function copiarTexto(texto) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        return navigator.clipboard.writeText(texto).then(
          function () { return true; },
          function () { return copiarPorSelecao(); }
        );
      }
      return Promise.resolve(copiarPorSelecao());
    }
    function copiarPorSelecao() {
      var campo = $("#mensagem-texto");
      var inicio = campo.selectionStart;
      var fim = campo.selectionEnd;
      campo.focus();
      campo.select();
      campo.setSelectionRange(0, campo.value.length);
      var ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      if (ok && typeof inicio === "number") {
        try { campo.setSelectionRange(inicio, fim); } catch (e) { /* ok */ }
      }
      return ok;
    }

    $("#mensagem-texto").addEventListener("input", function () {
      atualizarContagem();
      esconderFeedback();
    });

    $("#btn-copiar").addEventListener("click", function () {
      var textoAtual = $("#mensagem-texto").value;
      var erro = Core.validarMensagem(textoAtual);
      if (erro) {
        mostrarFeedback(erro, true);
        $("#mensagem-texto").focus();
        toast("Confira a mensagem antes de copiar.", "erro");
        return;
      }
      var btn = $("#btn-copiar");
      btn.disabled = true;
      copiarTexto(textoAtual).then(function (ok) {
        btn.disabled = false;
        if (ok) {
          mostrarFeedback("Mensagem copiada. Cole no WhatsApp ou Instagram, revise e envie você.");
          toast("Mensagem copiada.");
        } else {
          $("#mensagem-texto").focus();
          $("#mensagem-texto").select();
          mostrarFeedback("Não consegui copiar automaticamente: o texto está selecionado, copie manualmente (Ctrl+C).", true);
          toast("Cópia automática indisponível: texto selecionado para copiar manual.", "erro");
        }
      }, function () {
        btn.disabled = false;
        $("#mensagem-texto").focus();
        $("#mensagem-texto").select();
        mostrarFeedback("Não consegui copiar automaticamente: o texto está selecionado, copie manualmente (Ctrl+C).", true);
      });
    });

    $("#btn-marcar-enviado").addEventListener("click", function () {
      var p = selecionado();
      if (!p) { toast("Cadastre um prospecto primeiro.", "erro"); return; }
      var erro = Core.validarMensagem($("#mensagem-texto").value);
      if (erro) {
        mostrarFeedback(erro, true);
        $("#mensagem-texto").focus();
        return;
      }
      p.status = "contatado";
      p.retornoEm = 2;
      render();
      mostrarFeedback(p.empresa + " marcado como contatado. Retorno em 2 dias.");
      toast("Marcado como enviado. Retorno em 2 dias.");
    });

    $("#btn-regenerar").addEventListener("click", function () {
      esconderFeedback();
      renderMensagem();
      toast("Mensagem gerada de novo a partir dos dados do prospecto.");
    });

    /* ---------------- Exportar e restaurar ---------------- */
    $("#btn-exportar").addEventListener("click", function () {
      try {
        var blob = new Blob(["\ufeff" + Core.paraCSV(Core.ordenar(lista))],
          { type: "text/csv;charset=utf-8" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "farol-prospectos.csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 500);
        toast("CSV exportado com " + lista.length + " prospectos.");
      } catch (e) {
        toast("Não consegui exportar o CSV neste navegador.", "erro");
      }
    });

    $("#btn-restaurar").addEventListener("click", function () {
      if (!window.confirm("Restaurar os dados de exemplo? A lista atual será substituída.")) return;
      lista = Core.exemplos();
      selecionadoId = null;
      filtroStatus = "";
      $("#busca").value = "";
      esconderFeedback();
      render();
      renderMensagem();
      toast("Dados de exemplo restaurados.");
    });

    /* ---------------- Partida ---------------- */
    render();
    renderMensagem();
    if (Motion) {
      Motion.encerrarCarregamento($("#carregando"), $("#prospectos"));
      Motion.revelar($$(".reveal"));
    } else {
      $("#carregando").hidden = true;
      $("#prospectos").hidden = false;
    }

    if (carregado.origem === "backup") {
      toast("Recuperei sua lista da cópia de segurança (o salvamento principal estava corrompido).");
    } else if (carregado.origem === "legado") {
      toast("Lista antiga migrada para o novo formato de salvamento.");
    }
  })();
}
