/*
 * Vista Alta Residencial — interface.
 * Lógica pura em js/core.js, acessibilidade em js/a11y.js e movimento
 * em js/motion.js (scripts clássicos, funcionam via file://).
 * No Node, exporta o núcleo para os testes sem tocar no DOM.
 */
"use strict";
const Core = (typeof module !== "undefined" && typeof require === "function")
  ? require("./js/core.js")
  : window.VistaAltaCore;
const { dinheiro, escapar, gerarUnidades, filtrarUnidades, simular,
        validarVisita, validarVisitaDetalhada, mascaraTelefone,
        gerarProtocolo, carregarVisitas, salvarVisitas } = Core;
if (typeof module !== "undefined") module.exports = Core;

if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s);
  const A11y = window.VistaAltaA11y || {
    rolarPara: (el) => el && el.scrollIntoView(),
    anunciar: () => {}, tecladoFachada: () => {}, escGlobal: () => {},
    marcarErro: () => {}, prefereMenosMovimento: () => false
  };
  const Motion = window.VistaAltaMotion || {
    revelar: () => {},
    carregando: (botao) => { botao.disabled = true; return () => { botao.disabled = false; }; }
  };

  const unidades = gerarUnidades();
  const rotuloStatus = { disponivel: "Disponível", reservada: "Reservada", vendida: "Vendida" };

  /* Persistência versionada com backup/recuperação (ver js/core.js). */
  let storage = null;
  try { storage = window.localStorage; } catch (e) { storage = null; }
  const carregado = carregarVisitas(storage);
  let visitas = carregado.visitas;
  let avisoPersistencia = "";
  if (carregado.origem === "backup") avisoPersistencia = "Recuperei suas visitas do backup local.";
  if (carregado.origem === "corrompido") avisoPersistencia = "Os dados salvos estavam corrompidos e a demonstração recomeçou limpa.";

  let andarAtual = 8;
  let unidadeAtual = unidades.find((u) => u.andar === 8 && u.status === "disponivel")
    || unidades.find((u) => u.status === "disponivel");
  let confirmando = false;

  function salvar() {
    const resultado = salvarVisitas(storage, visitas);
    if (!resultado.ok) {
      toast(resultado.motivo === "quota"
        ? "Espaço do navegador cheio: a visita ficou só nesta tela, sem salvar."
        : "Não consegui salvar neste navegador: a visita ficou só nesta tela.");
    }
    return resultado.ok;
  }

  let toastTimer;
  function toast(mensagem) {
    const t = $("#toast");
    t.textContent = mensagem;
    t.hidden = false;
    A11y.anunciar(mensagem);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
  }
  $("#toast").addEventListener("click", () => { $("#toast").hidden = true; });

  /* Menu mobile + Esc devolvendo o foco */
  const btnMenu = $("#btn-menu");
  function fecharMenu(devolverFoco) {
    const menu = $("#menu");
    if (!menu.classList.contains("aberto")) return false;
    menu.classList.remove("aberto");
    btnMenu.setAttribute("aria-expanded", "false");
    btnMenu.setAttribute("aria-label", "Abrir menu");
    if (devolverFoco) btnMenu.focus();
    return true;
  }
  btnMenu.addEventListener("click", () => {
    const aberto = $("#menu").classList.toggle("aberto");
    btnMenu.setAttribute("aria-expanded", String(aberto));
    btnMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
  });
  document.querySelectorAll("#menu a").forEach((a) =>
    a.addEventListener("click", () => fecharMenu(false)));
  A11y.escGlobal(() => {
    if (fecharMenu(true)) return;
    if (!$("#toast").hidden) $("#toast").hidden = true;
  });
  A11y.tecladoFachada($("#fachada"), 4);

  function filtroQuartosAtual() {
    const ativo = document.querySelector("#filtros-quartos .ativo");
    return ativo ? ativo.dataset.quartos : "";
  }

  /*
   * Render completo. Como fachada/unidades são recriadas, o foco do
   * teclado é restaurado no elemento equivalente (manterFoco).
   */
  function render(opcoes) {
    const manterFoco = opcoes && opcoes.manterFoco;
    const disp = unidades.filter((u) => u.status === "disponivel");
    $("#kpis").innerHTML = [
      [disp.length, "unidades disponíveis"],
      [unidades.filter((u) => u.status === "reservada").length, "reservadas"],
      [dinheiro(Math.min.apply(null, disp.map((u) => u.preco))), "a partir de (disponíveis)"],
      [visitas.length, "visitas agendadas por você"]
    ].map(([v, r], i) =>
      `<button type="button" class="kpi ${i === 0 ? "destaque" : ""}" data-kpi="${i}"><b>${v}</b><span>${r}</span></button>`
    ).join("");
    document.querySelectorAll("[data-kpi]").forEach((b) => b.addEventListener("click", () =>
      A11y.rolarPara(document.querySelector(b.dataset.kpi === "3" ? "#visita" : "#empreendimento"))));

    $("#fachada").innerHTML = Array.from({ length: 12 }, (_, i) => 12 - i).map((andar) => {
      const doAndar = unidades.filter((u) => u.andar === andar);
      const q = doAndar.filter((u) => u.status === "disponivel").length;
      const ativo = andar === andarAtual;
      return `<button type="button" class="andar ${ativo ? "ativo" : ""} ${q === 0 ? "esgotado" : ""}"
        data-andar="${andar}" aria-pressed="${ativo}"
        aria-label="${andar}º andar, ${q} unidade${q === 1 ? "" : "s"} disponíve${q === 1 ? "l" : "is"} de 4">
        ${andar}º andar<small>${q} disponíve${q === 1 ? "l" : "is"}</small>
        <span class="barra-disp" aria-hidden="true"><i style="width:${q * 25}%"></i></span></button>`;
    }).join("");
    document.querySelectorAll("[data-andar]").forEach((b) => b.addEventListener("click", () => {
      andarAtual = Number(b.dataset.andar);
      render({ manterFoco: `[data-andar="${andarAtual}"]` });
    }));

    const lista = filtrarUnidades(unidades, {
      andar: andarAtual, quartos: filtroQuartosAtual(), valorMax: $("#filtro-valor").value
    });
    $("#titulo-unidades").textContent = `Unidades do ${andarAtual}º andar`;
    $("#resumo-filtro").textContent = lista.length === 4
      ? "Mostrando as 4 unidades do andar."
      : `Mostrando ${lista.length} de 4 unidades do andar com os filtros atuais.`;
    $("#unidades").innerHTML = lista.map((u) => {
      const escolhida = unidadeAtual && u.id === unidadeAtual.id;
      const livre = u.status === "disponivel";
      return `<button type="button" class="unidade status-${u.status} ${escolhida ? "ativa" : ""}"
        data-unidade="${u.id}" ${livre ? "" : "disabled"} aria-pressed="${!!escolhida}"
        aria-label="Unidade ${u.numero}, ${u.quartos} quartos, ${u.area} metros quadrados, ${dinheiro(u.preco)}, ${rotuloStatus[u.status]}${livre ? "" : " (indisponível para visita)"}">
        <b>${u.numero}</b>
        <span>${u.quartos} quartos · ${u.area} m²</span>
        <span>${u.vista}</span>
        <span class="preco">${dinheiro(u.preco)}</span>
        <span class="chip ${u.status === "disponivel" ? "ok" : u.status === "vendida" ? "erro" : ""}">${rotuloStatus[u.status]}</span>
      </button>`;
    }).join("");
    $("#vazio-unidades").hidden = lista.length > 0;
    document.querySelectorAll("[data-unidade]").forEach((b) => b.addEventListener("click", () => {
      unidadeAtual = unidades.find((u) => u.id === b.dataset.unidade);
      render({ manterFoco: `[data-unidade="${unidadeAtual.id}"]` });
      A11y.rolarPara($("#unidade"));
    }));

    renderDetalhe();
    renderVisitas();
    if (manterFoco) {
      const alvo = document.querySelector(manterFoco);
      if (alvo && document.activeElement !== alvo &&
          (document.activeElement === document.body || !document.contains(document.activeElement))) {
        alvo.focus({ preventScroll: true });
      }
    }
  }

  function plantaSVG(u) {
    const q3 = u.quartos === 3;
    const texto = (x, y, conteudo, cor, tamanho) =>
      `<text x="${x}" y="${y}" font-size="${tamanho || 15}" fill="${cor}" font-family="Inter, Arial, sans-serif" font-weight="600">${conteudo}</text>`;
    return `
    <rect x="10" y="10" width="380" height="240" fill="none" stroke="#8a7a63" stroke-width="4" rx="6"/>
    <rect x="10" y="10" width="190" height="130" fill="#f3e3c8"/>
    <rect x="10" y="10" width="190" height="26" fill="#e8cf9f"/>
    ${texto(24, 28, "Varanda", "#7a5210", 13)}
    ${texto(28, 86, "Sala de estar", "#5b4a2c", 16)}
    <rect x="200" y="10" width="190" height="90" fill="#e7dcc8"/>
    ${texto(218, 58, "Suíte", "#5b4a2c", 16)}
    <rect x="200" y="100" width="95" height="80" fill="#efe6d4"/>
    ${texto(214, 144, "Quarto 2", "#5b4a2c")}
    ${q3
      ? `<rect x="295" y="100" width="95" height="80" fill="#efe6d4"/>${texto(309, 144, "Quarto 3", "#5b4a2c")}`
      : `<rect x="295" y="100" width="95" height="80" fill="#e2ecdf"/>${texto(303, 144, "Home office", "#41604a", 13)}`}
    <rect x="10" y="140" width="110" height="110" fill="#dfe9e4"/>
    ${texto(26, 198, "Cozinha", "#33524a", 16)}
    <rect x="120" y="140" width="80" height="110" fill="#e8eef2"/>
    ${texto(134, 198, "Banho", "#3c5566")}
    ${texto(214, 224, `Planta esquemática · ${u.area} m² · unidade ${u.numero}`, "#5d5347", 13)}`;
  }

  function renderDetalhe() {
    const u = unidadeAtual;
    if (!u) return;
    $("#detalhe-titulo").innerHTML = `Unidade ${u.numero}, <em>${u.andar}º andar.</em>`;
    $("#planta").innerHTML = plantaSVG(u);
    $("#planta").setAttribute("aria-label",
      `Planta esquemática da unidade ${u.numero}: sala com varanda, suíte, ${u.quartos === 3 ? "quarto 2 e quarto 3" : "quarto 2 e home office"}, cozinha e banho. ${u.area} metros quadrados.`);
    $("#detalhe-texto").innerHTML =
      `<b>${u.quartos} quartos</b> · ${u.area} m² · ${u.vista} · status <b>${rotuloStatus[u.status]}</b><br>` +
      `Valor de exemplo: <b>${dinheiro(u.preco)}</b>. Condomínio e condições reais só numa proposta de verdade; aqui é demonstração.`;

    const s = simular(u.preco, $("#entrada").value, $("#prazo").value);
    $("#entrada-rotulo").textContent = `${s.entradaPct}% (${dinheiro(s.entrada)})`;
    $("#simulacao-detalhe").innerHTML = `
      <div class="valor"><small>Entrada</small><strong>${dinheiro(s.entrada)}</strong></div>
      <div class="valor"><small>Financiado</small><strong>${dinheiro(s.financiado)}</strong></div>
      <div class="valor destaque-valor"><small>${s.meses} parcelas de</small><strong>${dinheiro(s.parcela)}</strong></div>`;
    $("#simulacao").textContent =
      `Simulação demonstrativa: entrada de ${dinheiro(s.entrada)} e ${s.meses} parcelas de aproximadamente ${dinheiro(s.parcela)} (taxa fictícia de 0,95% ao mês).`;
    $("#visita-unidade").innerHTML =
      `Unidade da visita: <b>${u.numero} (${u.andar}º andar, ${u.quartos} quartos, ${dinheiro(u.preco)})</b>`;
  }

  function renderVisitas() {
    $("#sem-visitas").hidden = visitas.length > 0;
    $("#minhas-visitas").innerHTML = visitas.map((v) => `
      <div class="item">
        <div class="nota" aria-hidden="true">✓</div>
        <div>
          <h3>Unidade ${escapar(v.unidadeNumero)} · ${escapar(v.data.split("-").reverse().join("/"))} às ${escapar(v.hora)}</h3>
          <p>${escapar(v.nome)} · ${escapar(v.telefone)} · protocolo <b>${escapar(v.protocolo)}</b></p>
        </div>
        <div class="item-acoes">
          <button type="button" data-cancelar="${escapar(v.id)}"
            aria-label="Cancelar visita à unidade ${escapar(v.unidadeNumero)} em ${escapar(v.data.split("-").reverse().join("/"))} às ${escapar(v.hora)}">Cancelar visita</button>
        </div>
      </div>`).join("");
    document.querySelectorAll("[data-cancelar]").forEach((b) => b.addEventListener("click", () => {
      visitas = visitas.filter((v) => v.id !== b.dataset.cancelar);
      salvar();
      render();
      toast("Visita cancelada.");
    }));
  }

  /* Filtros */
  document.querySelectorAll("#filtros-quartos button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#filtros-quartos button").forEach((x) => {
      x.classList.toggle("ativo", x === b);
      x.setAttribute("aria-pressed", String(x === b));
    });
    render({ manterFoco: `#filtros-quartos [data-quartos="${b.dataset.quartos}"]` });
  }));
  $("#filtro-valor").addEventListener("change", () => render());
  $("#btn-limpar-filtros").addEventListener("click", () => {
    document.querySelectorAll("#filtros-quartos button").forEach((x) => {
      const ativo = x.dataset.quartos === "";
      x.classList.toggle("ativo", ativo);
      x.setAttribute("aria-pressed", String(ativo));
    });
    $("#filtro-valor").value = "";
    render();
  });

  /* Simulador */
  $("#entrada").addEventListener("input", renderDetalhe);
  $("#prazo").addEventListener("change", renderDetalhe);

  $("#btn-quero-visitar").addEventListener("click", () => {
    A11y.rolarPara($("#visita"));
    $("#visita-nome").focus({ preventScroll: true });
  });

  $("#btn-testar").addEventListener("click", () => {
    unidadeAtual = unidades.find((u) => u.status === "disponivel" && u.quartos === 3)
      || unidades.find((u) => u.status === "disponivel");
    andarAtual = unidadeAtual.andar;
    render();
    const amanha = new Date(Date.now() + 864e5);
    $("#visita-nome").value = "Marina Costa";
    $("#visita-telefone").value = "(35) 99999-0000";
    $("#visita-data").value = amanha.toISOString().slice(0, 10);
    $("#visita-hora").value = "10:30";
    limparErros();
    A11y.rolarPara($("#unidade"));
    toast(`Escolhi a unidade ${unidadeAtual.numero} e preenchi a visita: confira e confirme.`);
  });

  /* Formulário de visita */
  const campos = {
    nome: $("#visita-nome"), telefone: $("#visita-telefone"),
    data: $("#visita-data"), hora: $("#visita-hora")
  };
  const hojeISO = new Date().toISOString().slice(0, 10);
  const limite = new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10);
  campos.data.min = hojeISO;
  campos.data.max = limite;

  function limparErros() {
    $("#visita-erro").hidden = true;
    Object.values(campos).forEach((c) => A11y.marcarErro(c, false));
  }
  Object.values(campos).forEach((c) =>
    c.addEventListener("input", () => A11y.marcarErro(c, false)));
  campos.telefone.addEventListener("input", (e) => {
    e.target.value = mascaraTelefone(e.target.value);
  });

  function mostrarErro(mensagem, campo) {
    const erro = $("#visita-erro");
    erro.textContent = mensagem;
    erro.hidden = false;
    Object.entries(campos).forEach(([nome, el]) => A11y.marcarErro(el, nome === campo));
    if (campos[campo]) campos[campo].focus();
    A11y.anunciar(mensagem);
  }

  $("#form-visita").addEventListener("submit", (e) => {
    e.preventDefault();
    if (confirmando) return;
    const d = {
      nome: campos.nome.value.trim().replace(/\s+/g, " "),
      telefone: campos.telefone.value,
      data: campos.data.value,
      hora: campos.hora.value,
      unidadeId: unidadeAtual && unidadeAtual.status === "disponivel" ? unidadeAtual.id : ""
    };
    $("#visita-sucesso").hidden = true;
    const { campo, mensagem } = validarVisitaDetalhada(d);
    if (mensagem) { mostrarErro(mensagem, campo); return; }
    if (visitas.some((v) => v.unidadeId === d.unidadeId && v.data === d.data && v.hora === d.hora)) {
      mostrarErro("Você já tem visita nesta unidade, data e horário.", "hora");
      return;
    }
    limparErros();
    confirmando = true;
    const restaurarBotao = Motion.carregando($("#btn-confirmar-visita"), "Confirmando…");
    /* Loading discreto: confirma o clique sem fingir espera longa. */
    setTimeout(() => {
      const protocolo = gerarProtocolo();
      visitas.unshift({
        id: "v" + Date.now(), nome: d.nome, telefone: mascaraTelefone(d.telefone),
        data: d.data, hora: d.hora, unidadeId: d.unidadeId,
        unidadeNumero: unidadeAtual.numero, protocolo
      });
      salvar();
      render();
      restaurarBotao();
      confirmando = false;
      const sucesso = $("#visita-sucesso");
      sucesso.textContent = `Visita confirmada para a unidade ${unidadeAtual.numero}, ${d.data.split("-").reverse().join("/")} às ${d.hora}. Protocolo ${protocolo}.`;
      sucesso.hidden = false;
      toast("Visita confirmada. Protocolo " + protocolo);
    }, 450);
  });

  $("#btn-restaurar").addEventListener("click", () => {
    visitas = [];
    andarAtual = 8;
    unidadeAtual = unidades.find((u) => u.andar === 8 && u.status === "disponivel")
      || unidades.find((u) => u.status === "disponivel");
    $("#visita-sucesso").hidden = true;
    limparErros();
    salvar();
    render();
    toast("Demonstração restaurada.");
  });

  render();
  Motion.revelar();
  if (avisoPersistencia) toast(avisoPersistencia);
}
