/*
 * FechaCerto CRM — interface (app.js)
 * ---------------------------------------------------------------
 * Orquestra a tela usando os módulos clássicos:
 *   js/core.js   regras, validação, indicadores, CSV, persistência
 *   js/a11y.js   anúncio aria-live, diálogo com foco, loading
 *   js/motion.js reveal, contagem dos indicadores, skeleton
 *
 * Sem ES modules (file:// precisa abrir do disco). No Node, este
 * arquivo reexporta o núcleo para os testes antigos continuarem
 * valendo: `require("../app.js")` segue funcionando.
 */
(function (global) {
  "use strict";

  var core =
    (global.FechaCerto && global.FechaCerto.core) ||
    (typeof require === "function" ? require("./js/core.js") : null);

  if (typeof module !== "undefined" && module.exports) {
    module.exports = core;
  }
  if (typeof document === "undefined" || !core) return;

  var a11y = global.FechaCerto.a11y;
  var motion = global.FechaCerto.motion;

  var ETAPAS = core.ETAPAS;
  var $ = function (seletor) { return document.querySelector(seletor); };
  var $$ = function (seletor) {
    return Array.prototype.slice.call(document.querySelectorAll(seletor));
  };

  /* ---------------- Estado ---------------- */

  var armazenamento = core.criarArmazenamento(global.localStorage);
  var carga = armazenamento.carregar();
  var leads = carga.leads;
  var filtroEtapa = "";
  var arrastandoId = null;
  var cardDestacadoId = null;
  var primeiraRenderizacao = true;

  var anunciar = a11y.criarAnunciador($("#anunciador"));
  var dialogo = a11y.criarDialogo($("#dialogo"));

  /* ---------------- Toast + anúncio ---------------- */

  var toastTimer = null;
  function toast(mensagem) {
    var elemento = $("#toast");
    elemento.textContent = mensagem;
    elemento.hidden = false;
    anunciar(mensagem);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { elemento.hidden = true; }, 3600);
  }
  $("#toast").addEventListener("click", function () {
    $("#toast").hidden = true;
  });

  /* ---------------- Persistência com retorno visível ---------------- */

  function persistir() {
    var resultado = armazenamento.salvar(leads);
    if (!resultado.ok) mostrarAlerta(resultado.erro);
    return resultado;
  }

  function mostrarAlerta(mensagem) {
    $("#alerta-texto").textContent = mensagem;
    $("#alerta-armazenamento").hidden = false;
  }

  $("#btn-alerta-fechar").addEventListener("click", function () {
    $("#alerta-armazenamento").hidden = true;
  });
  $("#btn-alerta-exportar").addEventListener("click", function () {
    exportarCSV($("#btn-alerta-exportar"));
  });

  if (carga.corrompido) {
    mostrarAlerta(
      carga.fonte === "backup"
        ? "Os dados salvos estavam corrompidos e foram recuperados do backup automático. Confira o funil e exporte um CSV por segurança."
        : "Os dados salvos estavam corrompidos e não puderam ser recuperados, então os exemplos fictícios foram restaurados."
    );
  } else if (carga.fonte === "legado-v1") {
    persistir(); // migra o formato antigo para o envelope versionado
  }

  /* ---------------- Menu e navegação ---------------- */

  $("#btn-menu").addEventListener("click", function () {
    var menu = $("#menu");
    var aberto = menu.classList.toggle("aberto");
    $("#btn-menu").setAttribute("aria-expanded", String(aberto));
    $("#btn-menu").setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
  });

  $$("#menu a").forEach(function (link) {
    link.addEventListener("click", function () {
      $("#menu").classList.remove("aberto");
      $("#btn-menu").setAttribute("aria-expanded", "false");
      if (link.dataset.navEtapa) {
        filtroEtapa = link.dataset.navEtapa;
        render();
      }
    });
  });

  /* ---------------- Formulário ---------------- */

  $("#campo-etapa").innerHTML = ETAPAS.map(function (par) {
    return '<option value="' + par[0] + '">' + par[1] + "</option>";
  }).join("");

  var CAMPOS = ["nome", "empresa", "valor", "contato"];

  function limparErrosDoFormulario() {
    $("#erro").hidden = true;
    CAMPOS.forEach(function (campo) {
      var ajuda = $("#ajuda-" + campo);
      if (ajuda) ajuda.hidden = true;
      var entrada = $("#campo-" + campo);
      if (entrada) entrada.removeAttribute("aria-invalid");
    });
  }

  function mostrarErrosDoFormulario(erros, primeiroErro) {
    var primeiroCampo = null;
    CAMPOS.forEach(function (campo) {
      var ajuda = $("#ajuda-" + campo);
      var entrada = $("#campo-" + campo);
      if (erros[campo]) {
        if (ajuda) {
          ajuda.textContent = erros[campo];
          ajuda.hidden = false;
        }
        if (entrada) entrada.setAttribute("aria-invalid", "true");
        if (!primeiroCampo) primeiroCampo = entrada;
      }
    });
    var caixa = $("#erro");
    caixa.textContent = primeiroErro;
    caixa.hidden = false;
    if (primeiroCampo) primeiroCampo.focus();
  }

  function abrirFormulario(id, elementoOrigem) {
    var lead = leads.find(function (x) { return x.id === id; });
    $("#dialogo-titulo").textContent = lead ? "Editar interessado" : "Novo interessado";
    $("#campo-id").value = lead ? lead.id : "";
    $("#campo-nome").value = lead ? lead.nome : "";
    $("#campo-empresa").value = lead ? lead.empresa : "";
    $("#campo-segmento").value = lead ? lead.segmento || "" : "";
    $("#campo-valor").value = lead ? String(lead.valor).replace(".", ",") : "";
    $("#campo-contato").value = lead ? lead.contato || "" : "";
    $("#campo-origem").value = lead ? lead.origem : "Instagram";
    $("#campo-etapa").value = lead ? lead.etapa : "novo";
    $("#campo-acao").value = lead ? lead.acao || "" : "";
    limparErrosDoFormulario();
    dialogo.abrir(elementoOrigem);
  }

  $("#btn-novo").addEventListener("click", function (evento) {
    abrirFormulario(null, evento.currentTarget);
  });
  $("#btn-vazio-novo").addEventListener("click", function (evento) {
    abrirFormulario(null, evento.currentTarget);
  });
  $("#btn-fechar").addEventListener("click", function () { dialogo.fechar(); });
  $("#btn-cancelar").addEventListener("click", function () { dialogo.fechar(); });

  $("#btn-testar").addEventListener("click", function (evento) {
    abrirFormulario(null, evento.currentTarget);
    $("#campo-nome").value = "Marina Costa";
    $("#campo-empresa").value = "Studio Costa Teste";
    $("#campo-segmento").value = "Beleza";
    $("#campo-valor").value = "2.500,00";
    $("#campo-contato").value = "(35) 99999-0000";
    $("#campo-acao").value = "Responder hoje";
    toast("Preenchi um exemplo: é só salvar e mover o card.");
  });

  $("#formulario").addEventListener("submit", function (evento) {
    evento.preventDefault();
    var botaoSalvar = $("#btn-salvar");
    if (botaoSalvar.disabled) return;

    var entrada = {
      id: $("#campo-id").value || core.gerarId(),
      nome: $("#campo-nome").value,
      empresa: $("#campo-empresa").value,
      segmento: $("#campo-segmento").value,
      valor: $("#campo-valor").value,
      contato: $("#campo-contato").value,
      origem: $("#campo-origem").value,
      etapa: $("#campo-etapa").value,
      acao: $("#campo-acao").value
    };
    var validacao = core.validarInteressado(entrada);
    if (!validacao.ok) {
      mostrarErrosDoFormulario(validacao.erros, validacao.primeiroErro);
      anunciar("Não foi possível salvar: " + validacao.primeiroErro);
      return;
    }

    a11y.comCarregamento(botaoSalvar, "Salvando…", function () {
      return new Promise(function (resolve) { setTimeout(resolve, 260); });
    }).then(function () {
      var dados = validacao.dados;
      var indice = leads.findIndex(function (x) { return x.id === dados.id; });
      var editando = indice >= 0;
      if (editando) leads[indice] = dados;
      else leads.unshift(dados);
      filtroEtapa = "";
      $("#busca").value = "";
      $("#filtro-origem").value = "";
      cardDestacadoId = dados.id;
      dialogo.fechar();
      persistir();
      render();
      toast(
        dados.nome +
          (editando ? " atualizado" : " salvo") +
          " em " + core.rotuloEtapa(dados.etapa) + "."
      );
      motion.rolarAte($("#funil"));
    });
  });

  /* ---------------- Renderização ---------------- */

  function origensDisponiveis() {
    var atual = $("#filtro-origem").value;
    var lista = [];
    leads.forEach(function (lead) {
      if (lista.indexOf(lead.origem) === -1) lista.push(lead.origem);
    });
    lista.sort();
    $("#filtro-origem").innerHTML =
      '<option value="">Todas as origens</option>' +
      lista.map(function (origem) {
        return (
          '<option value="' + core.escapar(origem) + '"' +
          (origem === atual ? " selected" : "") + ">" +
          core.escapar(origem) + "</option>"
        );
      }).join("");
  }

  function renderIndicadores(ind) {
    var definicoes = [
      { etapa: "", valor: ind.total, rotulo: "interessados no funil", formato: null },
      { etapa: "contato", valor: ind.abertos, rotulo: "em aberto · " + core.dinheiro(ind.valorAberto), formato: null },
      { etapa: "proposta", valor: ind.propostas, rotulo: "propostas aguardando", formato: null },
      { etapa: "fechado", valor: ind.fechados, rotulo: "fechados · " + core.dinheiro(ind.valorFechado), formato: null, destaque: true },
      { etapa: "", valor: ind.conversao, rotulo: "conversão dos decididos", formato: function (v) { return Math.round(v) + "%"; } }
    ];
    $("#kpis").innerHTML = definicoes.map(function (d, i) {
      return (
        '<button type="button" class="kpi' + (d.destaque ? " destaque" : "") +
        '" data-kpi-etapa="' + d.etapa + '" data-kpi-indice="' + i + '"' +
        ' aria-label="Filtrar: ' + core.escapar(d.rotulo) + '">' +
        "<b>" + (d.formato ? d.formato(d.valor) : d.valor) + "</b>" +
        "<span>" + core.escapar(d.rotulo) + "</span></button>"
      );
    }).join("");

    $$("[data-kpi-etapa]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        filtroEtapa = botao.dataset.kpiEtapa;
        render();
        motion.rolarAte($("#funil"));
      });
    });

    // Contagem suave só na primeira pintura: depois, valor direto.
    if (primeiraRenderizacao) {
      definicoes.forEach(function (d, i) {
        var numero = document.querySelector('[data-kpi-indice="' + i + '"] b');
        motion.contarAte(numero, d.valor, d.formato || undefined);
      });
    }

    $("#resumo-indicadores").textContent =
      "Indicadores: " + ind.total + " interessados, " + ind.abertos +
      " em aberto somando " + core.dinheiro(ind.valorAberto) + ", " +
      ind.propostas + " propostas aguardando, " + ind.fechados +
      " fechados somando " + core.dinheiro(ind.valorFechado) +
      ", conversão de " + ind.conversao + " por cento.";
  }

  function renderFiltros() {
    var opcoes = [["", "Todas"]].concat(ETAPAS);
    $("#filtros-etapa").innerHTML = opcoes.map(function (par) {
      var ativo = filtroEtapa === par[0];
      return (
        '<button type="button" data-etapa="' + par[0] + '"' +
        (ativo ? ' class="ativo"' : "") +
        ' aria-pressed="' + ativo + '">' + par[1] + "</button>"
      );
    }).join("");
    $$("#filtros-etapa button").forEach(function (botao) {
      botao.addEventListener("click", function () {
        filtroEtapa = botao.dataset.etapa;
        render();
      });
    });
  }

  function htmlDoCard(lead) {
    var indice = ETAPAS.findIndex(function (e) { return e[0] === lead.etapa; });
    var rotulo = core.rotuloEtapa(lead.etapa);
    return (
      '<article class="card' + (lead.id === cardDestacadoId ? " recem-movido" : "") + '"' +
      ' draggable="true" data-id="' + core.escapar(lead.id) + '" tabindex="0"' +
      ' aria-label="' + core.escapar(lead.nome) + ", " + core.escapar(lead.empresa) +
      ", etapa " + rotulo + ". Use as setas esquerda e direita para mover de etapa." +
      '" aria-roledescription="card de interessado">' +
      '<div class="card-topo">' +
      '<span class="avatar" aria-hidden="true">' + core.escapar(core.iniciais(lead.nome)) + "</span>" +
      "<div><h4>" + core.escapar(lead.nome) + "</h4>" +
      '<p class="empresa">' + core.escapar(lead.empresa) +
      (lead.segmento ? " · " + core.escapar(lead.segmento) : "") + "</p></div></div>" +
      '<p class="valor">' + core.dinheiro(lead.valor) + "</p>" +
      (lead.contato ? '<p class="contato">' + core.escapar(lead.contato) + "</p>" : "") +
      '<span class="chip">' + core.escapar(lead.origem) + "</span>" +
      (lead.acao
        ? '<p class="proxima-acao"><strong>Próxima ação:</strong> ' + core.escapar(lead.acao) + "</p>"
        : "") +
      '<div class="card-acoes">' +
      '<button type="button" data-acao="voltar"' + (indice === 0 ? " disabled" : "") +
      ' aria-label="Voltar ' + core.escapar(lead.nome) + ' uma etapa">◀</button>' +
      '<button type="button" data-acao="avancar"' + (indice === ETAPAS.length - 1 ? " disabled" : "") +
      ' aria-label="Avançar ' + core.escapar(lead.nome) + ' uma etapa">▶</button>' +
      '<button type="button" data-acao="editar" aria-label="Editar ' + core.escapar(lead.nome) + '">Editar</button>' +
      '<button type="button" data-acao="excluir" class="excluir" aria-label="Excluir ' + core.escapar(lead.nome) + '">Excluir</button>' +
      "</div></article>"
    );
  }

  function renderFunil(visiveis, ind) {
    var maiorValor = Math.max.apply(
      null,
      ind.porEtapa.map(function (e) { return e.valor; }).concat([1])
    );
    $("#kanban").innerHTML = ETAPAS.map(function (par) {
      var etapa = par[0];
      var rotulo = par[1];
      var daEtapa = visiveis.filter(function (l) { return l.etapa === etapa; });
      var resumo = ind.porEtapa.find(function (e) { return e.etapa === etapa; });
      var totalVisivel = daEtapa.reduce(function (s, l) { return s + Number(l.valor || 0); }, 0);
      var largura = Math.round((resumo.valor / maiorValor) * 100);
      return (
        '<section class="coluna" data-coluna="' + etapa + '" aria-label="Etapa ' + rotulo +
        ", " + daEtapa.length + ' interessados">' +
        '<div class="coluna-cabecalho"><span class="coluna-ponto" aria-hidden="true"></span>' +
        "<h3>" + rotulo + "</h3>" +
        '<span class="coluna-contagem" aria-hidden="true">' + daEtapa.length + "</span></div>" +
        '<p class="total">' + core.dinheiro(totalVisivel) + " nesta etapa</p>" +
        '<div class="coluna-barra" aria-hidden="true"><i style="width:' + largura + '%"></i></div>' +
        (daEtapa.length
          ? daEtapa.map(htmlDoCard).join("")
          : '<p class="coluna-vazia">Ninguém aqui neste filtro.<br>Arraste um card para cá.</p>') +
        "</section>"
      );
    }).join("");
    ligarCards();
  }

  function render() {
    origensDisponiveis();
    var ind = core.indicadores(leads);
    renderIndicadores(ind);
    renderFiltros();

    var visiveis = core.filtrarLeads(leads, {
      busca: $("#busca").value,
      etapa: filtroEtapa,
      origem: $("#filtro-origem").value
    });

    $("#resumo-lista").textContent =
      "Mostrando " + visiveis.length + " de " + leads.length + " interessados" +
      (filtroEtapa ? " em " + core.rotuloEtapa(filtroEtapa) : "") +
      ". Arraste um card, use as setas do card ou foque o card e aperte ← →.";

    $("#vazio").hidden = visiveis.length > 0;
    $("#kanban").hidden = visiveis.length === 0;
    renderFunil(visiveis, ind);
    cardDestacadoId = null; // destaque é de uma pintura só
    primeiraRenderizacao = false;
  }

  /* ---------------- Ações nos cards ---------------- */

  function focarCard(id) {
    var card = document.querySelector('.card[data-id="' + id + '"]');
    if (card) card.focus();
    return card;
  }

  function mover(id, direcao, manterFoco) {
    var antes = leads.find(function (x) { return x.id === id; });
    if (!antes) return;
    var etapaAntes = antes.etapa;
    var lead = core.moverLead(leads, id, direcao);
    if (!lead || lead.etapa === etapaAntes) {
      anunciar(antes.nome + " já está no limite do funil, em " + core.rotuloEtapa(etapaAntes) + ".");
      return;
    }
    cardDestacadoId = id;
    persistir();
    render();
    if (manterFoco) focarCard(id);
    toast(lead.nome + " agora está em " + core.rotuloEtapa(lead.etapa) + ".");
  }

  function excluir(id) {
    var lead = leads.find(function (x) { return x.id === id; });
    if (!lead) return;
    if (!global.confirm("Excluir " + lead.nome + " (" + lead.empresa + ") do funil?")) return;
    leads = leads.filter(function (x) { return x.id !== id; });
    persistir();
    render();
    toast("Interessado excluído.");
    var busca = $("#busca");
    if (busca) busca.focus();
  }

  function ligarCards() {
    $$(".card").forEach(function (card) {
      var id = card.dataset.id;

      card.addEventListener("dragstart", function (evento) {
        arrastandoId = id;
        card.classList.add("arrastando");
        if (evento.dataTransfer) {
          evento.dataTransfer.effectAllowed = "move";
          try { evento.dataTransfer.setData("text/plain", id); } catch (e) { /* jsdom */ }
        }
      });
      card.addEventListener("dragend", function () {
        arrastandoId = null;
        card.classList.remove("arrastando");
        $$(".coluna.sobre").forEach(function (coluna) {
          coluna.classList.remove("sobre");
        });
      });

      card.addEventListener("click", function (evento) {
        if (!evento.target.closest("button")) abrirFormulario(id, card);
      });

      // Alternativa completa ao arrastar: setas movem, Enter edita.
      card.addEventListener("keydown", function (evento) {
        if (evento.target.closest("button")) return;
        if (evento.key === "ArrowRight") {
          evento.preventDefault();
          mover(id, 1, true);
        } else if (evento.key === "ArrowLeft") {
          evento.preventDefault();
          mover(id, -1, true);
        } else if (evento.key === "Enter" || evento.key === " ") {
          evento.preventDefault();
          abrirFormulario(id, card);
        }
      });

      card.querySelectorAll("[data-acao]").forEach(function (botao) {
        botao.addEventListener("click", function (evento) {
          evento.stopPropagation();
          var acao = botao.dataset.acao;
          if (acao === "voltar") mover(id, -1, true);
          else if (acao === "avancar") mover(id, 1, true);
          else if (acao === "editar") abrirFormulario(id, botao);
          else if (acao === "excluir") excluir(id);
        });
      });
    });

    $$(".coluna").forEach(function (coluna) {
      coluna.addEventListener("dragover", function (evento) {
        evento.preventDefault();
        if (evento.dataTransfer) evento.dataTransfer.dropEffect = "move";
        coluna.classList.add("sobre");
      });
      coluna.addEventListener("dragleave", function (evento) {
        if (!coluna.contains(evento.relatedTarget)) {
          coluna.classList.remove("sobre");
        }
      });
      coluna.addEventListener("drop", function (evento) {
        evento.preventDefault();
        coluna.classList.remove("sobre");
        var id = arrastandoId;
        if (!id && evento.dataTransfer) {
          try { id = evento.dataTransfer.getData("text/plain"); } catch (e) { /* sem dados */ }
        }
        arrastandoId = null;
        if (!id) return;
        var lead = core.moverParaEtapa(leads, id, coluna.dataset.coluna);
        if (!lead) return;
        cardDestacadoId = id;
        persistir();
        render();
        toast(lead.nome + " agora está em " + core.rotuloEtapa(lead.etapa) + ".");
      });
    });
  }

  /* ---------------- Busca, filtros e exportação ---------------- */

  $("#busca").addEventListener("input", render);
  $("#filtro-origem").addEventListener("change", render);

  $("#btn-limpar").addEventListener("click", function () {
    filtroEtapa = "";
    $("#busca").value = "";
    $("#filtro-origem").value = "";
    render();
    $("#busca").focus();
    anunciar("Busca e filtros limpos. Mostrando todos os interessados.");
  });

  function exportarCSV(botao) {
    return a11y.comCarregamento(botao, "Exportando…", function () {
      return new Promise(function (resolve) { setTimeout(resolve, 260); });
    }).then(function () {
      var conteudo = "\ufeff" + core.paraCSV(leads);
      var blob = new Blob([conteudo], { type: "text/csv;charset=utf-8" });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "fechacerto-interessados.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 600);
      toast("CSV exportado com " + leads.length + " interessados.");
    }).catch(function () {
      mostrarAlerta("Não foi possível gerar o CSV neste navegador. Tente de novo.");
    });
  }

  $("#btn-exportar").addEventListener("click", function (evento) {
    exportarCSV(evento.currentTarget);
  });

  $("#btn-restaurar").addEventListener("click", function () {
    if (!global.confirm("Restaurar os dados de exemplo? Os interessados atuais serão substituídos.")) return;
    leads = core.exemplos();
    filtroEtapa = "";
    $("#busca").value = "";
    $("#filtro-origem").value = "";
    persistir();
    render();
    toast("Dados de exemplo restaurados.");
  });

  /* ---------------- Partida ---------------- */

  render();
  motion.ativarReveal(document);
  $("#kanban").hidden = true;
  motion.mostrarSkeleton($("#skeleton"), $("#painel"), 420).then(function () {
    render();
    motion.ativarReveal(document);
  });

  // Superfície mínima para depuração/testes de integração.
  global.FechaCerto.app = {
    obterLeads: function () { return leads; },
    render: render
  };
})(typeof window !== "undefined" ? window : globalThis);
