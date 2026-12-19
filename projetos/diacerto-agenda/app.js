"use strict";
/*
 * DiaCerto Agenda — projeto pessoal, dados fictícios salvos no navegador.
 *
 * Arquitetura (scripts clássicos, abre via file://, sem build):
 *   js/core.js   persistência versionada/backup/recuperação + validação
 *   js/a11y.js   diálogo com foco preso/retorno, atalho "/", erros por campo
 *   js/motion.js reveal suave + estado de carregamento em botões
 *   app.js       regras da agenda (testáveis no Node) + ligação com a tela
 * As funções puras abaixo não dependem do DOM e são exportadas p/ testes.
 */
const CHAVE = "diacerto-agenda-v1";
const STATUS = {
  confirmado: "Confirmado",
  aguardando: "Aguardando confirmação",
  falta: "Falta",
  retorno: "Retorno pendente",
};

function isoLocal(data) {
  const m = String(data.getMonth() + 1).padStart(2, "0");
  const d = String(data.getDate()).padStart(2, "0");
  return data.getFullYear() + "-" + m + "-" + d;
}
function somarDias(base, dias) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias);
  return isoLocal(d);
}
function exemplos(hoje = new Date()) {
  const h = isoLocal(hoje);
  return [
    { id: "ex1", nome: "Marina Costa", servico: "Avaliação inicial", data: h, hora: "09:00", status: "confirmado", obs: "Primeira vez, chegar 10 min antes." },
    { id: "ex2", nome: "Paulo Ribeiro", servico: "Retorno", data: h, hora: "10:30", status: "aguardando", obs: "" },
    { id: "ex3", nome: "Juliana Prado", servico: "Sessão completa", data: h, hora: "14:00", status: "confirmado", obs: "" },
    { id: "ex4", nome: "Carlos Menezes", servico: "Avaliação inicial", data: h, hora: "15:30", status: "falta", obs: "Não avisou. Ligar para remarcar." },
    { id: "ex5", nome: "Beatriz Lima", servico: "Retorno", data: somarDias(hoje, -2), hora: "11:00", status: "retorno", obs: "Pediu para chamar esta semana." },
    { id: "ex6", nome: "Rafael Souza", servico: "Sessão completa", data: somarDias(hoje, 2), hora: "16:00", status: "aguardando", obs: "" },
    { id: "ex7", nome: "Fernanda Alves", servico: "Avaliação inicial", data: somarDias(hoje, 4), hora: "08:30", status: "confirmado", obs: "" },
  ];
}
/* Busca sem acento nem caixa: "avaliacao" encontra "Avaliação". */
function normalizar(s) {
  return String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
function validar(c) {
  if (!c.nome || !c.nome.trim()) return "Informe o nome para salvar o compromisso.";
  if (!c.data) return "Escolha a data do compromisso.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.data)) return "Essa data não existe. Confira o dia e o mês.";
  const [a, m, d] = c.data.split("-").map(Number);
  const dt = new Date(a, m - 1, d);
  if (dt.getFullYear() !== a || dt.getMonth() !== m - 1 || dt.getDate() !== d)
    return "Essa data não existe. Confira o dia e o mês.";
  if (!c.hora) return "Escolha o horário do compromisso.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.hora)) return "Horário inválido. Use o formato HH:MM.";
  if (!STATUS[c.status]) return "Escolha um status válido.";
  return null;
}
function filtrar(itens, filtro, busca, hoje = new Date()) {
  const h = isoLocal(hoje);
  const fimSemana = somarDias(hoje, 6);
  const termo = normalizar(busca);
  return itens
    .filter((i) => {
      if (filtro === "hoje" && i.data !== h) return false;
      if (filtro === "semana" && (i.data < h || i.data > fimSemana)) return false;
      if (filtro === "retornos" && i.status !== "retorno") return false;
      if (termo && !normalizar(i.nome + " " + i.servico).includes(termo)) return false;
      return true;
    })
    .sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora));
}
function resumo(itens, hoje = new Date()) {
  const h = isoLocal(hoje);
  const doDia = itens.filter((i) => i.data === h);
  return {
    total: doDia.length,
    confirmados: doDia.filter((i) => i.status === "confirmado").length,
    faltas: doDia.filter((i) => i.status === "falta").length,
    retornos: itens.filter((i) => i.status === "retorno").length,
  };
}
function conflito(itens, candidato) {
  return itens.some((i) => i.id !== candidato.id && i.data === candidato.data && i.hora === candidato.hora && i.status !== "falta");
}
function taxaConfirmacao(itens, hoje = new Date()) {
  const r = resumo(itens, hoje);
  return r.total ? Math.round((r.confirmados / r.total) * 100) : 0;
}
function paraCSV(itens) {
  const linha = (c) => c.map((v) => '"' + String(v ?? "").replace(/"/g, '""') + '"').join(";");
  return [linha(["Nome","Serviço","Data","Horário","Status","Observação"]),
    ...itens.map((i) => linha([i.nome, i.servico, i.data, i.hora, STATUS[i.status], i.obs]))].join("\n");
}
function escapar(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { STATUS, exemplos, validar, filtrar, resumo, escapar, isoLocal, somarDias, conflito, taxaConfirmacao, paraCSV, normalizar };
}

if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s);
  const core = typeof DiaCertoCore !== "undefined" ? DiaCertoCore : null;
  const a11y = typeof DiaCertoA11y !== "undefined" ? DiaCertoA11y : null;
  const motion = typeof DiaCertoMotion !== "undefined" ? DiaCertoMotion : null;

  /*
   * Armazenamento seguro: se o localStorage estiver bloqueado/ausente
   * (modo privado restrito, file:// em alguns navegadores), a agenda
   * segue funcionando em memória em vez de quebrar a tela.
   */
  const armazenamento = (() => {
    try {
      const teste = "__diacerto_teste__";
      localStorage.setItem(teste, "1");
      localStorage.removeItem(teste);
      return localStorage;
    } catch {
      const memoria = new Map();
      return {
        getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
        setItem: (k, v) => memoria.set(k, String(v)),
        removeItem: (k) => memoria.delete(k),
      };
    }
  })();

  /* ----- carga com recuperação (core) e fallback simples ----- */
  let itens;
  let recuperado = false;
  if (core) {
    const carga = core.carregar(armazenamento, CHAVE, () => exemplos());
    itens = carga.itens;
    recuperado = carga.recuperado;
  } else {
    try {
      const salvos = JSON.parse(armazenamento.getItem(CHAVE));
      itens = Array.isArray(salvos)
        ? salvos.filter((i) => i && i.id && i.nome && i.data && i.hora && STATUS[i.status])
        : exemplos();
    } catch { itens = exemplos(); }
  }
  let filtro = "hoje";
  let filtroStatus = null;
  let filtroDia = null;
  let avisouCota = false;

  const salvar = () => {
    if (core) {
      const r = core.salvar(armazenamento, CHAVE, itens);
      if (!r.ok && !avisouCota) {
        avisouCota = true;
        toast(r.erro === "quota"
          ? "Armazenamento do navegador cheio: a agenda segue na tela, mas pode não ficar salva."
          : "Não foi possível salvar neste navegador: a agenda segue só na tela.");
      }
      return r;
    }
    try { armazenamento.setItem(CHAVE, JSON.stringify(itens)); return { ok: true }; }
    catch { return { ok: false, erro: "indisponivel" }; }
  };

  function toast(msg) {
    const t = $("#toast");
    $("#toast-texto").textContent = msg; t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 4200);
  }
  function dataBonita(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
  }
  function rolarPara(el) {
    if (!el || typeof el.scrollIntoView !== "function") return;
    const reduzido = motion ? motion.movimentoReduzido() : false;
    el.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: "start" });
  }
  function sincronizarFiltros() {
    document.querySelectorAll("[data-filtro]").forEach((x) => {
      const ativo = x.dataset.filtro === filtro && !filtroDia;
      x.classList.toggle("ativo", ativo);
      x.setAttribute("aria-pressed", String(ativo));
    });
  }

  function render() {
    const hoje = new Date();
    $("#data-hoje").textContent = hoje.toLocaleDateString("pt-BR",
      { weekday: "long", day: "numeric", month: "long" });
    const r = resumo(itens, hoje);
    $("#resumo").innerHTML = `
      <button type="button" class="resumo-cartao destaque" data-resumo="total" aria-label="Ver compromissos de hoje"><b>${r.total}</b><span>compromissos hoje</span></button>
      <button type="button" class="resumo-cartao" data-resumo="confirmados" aria-label="Ver confirmados de hoje"><b>${r.confirmados}</b><span>confirmados hoje</span></button>
      <button type="button" class="resumo-cartao" data-resumo="faltas" aria-label="Ver faltas de hoje"><b>${r.faltas}</b><span>faltas hoje</span></button>
      <button type="button" class="resumo-cartao" data-resumo="retornos" aria-label="Ver retornos pendentes"><b>${r.retornos}</b><span>retornos pendentes</span></button>`;
    $("#resumo").removeAttribute("aria-busy");

    const taxa = taxaConfirmacao(itens, hoje);
    $("#taxa-confirmacao").textContent = taxa + "%";
    $("#trilho-preenchimento").style.width = taxa + "%";
    const trilho = $("#trilho");
    if (trilho) trilho.setAttribute("aria-valuenow", String(taxa));
    $("#semana").innerHTML = Array.from({length:7},(_,k)=>{
      const iso = somarDias(hoje,k); const d = new Date(iso+"T12:00:00");
      const qtd = itens.filter((i)=>i.data===iso).length;
      return `<button type="button" data-dia="${iso}" aria-pressed="${filtroDia===iso}" aria-label="Ver compromissos de ${dataBonita(iso)}" class="${k===0?"hoje-dia":""}${filtroDia===iso?" selecionado":""}">${d.toLocaleDateString("pt-BR",{weekday:"short"}).replace(".","")}<b>${d.getDate()}</b>${qtd} compromisso${qtd===1?"":"s"}</button>`;
    }).join("");
    let visiveis = filtrar(itens, filtro, $("#busca").value, hoje);
    if (filtroStatus) visiveis = visiveis.filter((i) => i.status === filtroStatus);
    if (filtroDia) visiveis = visiveis.filter((i) => i.data === filtroDia);
    const nomesFiltro = { hoje: "de hoje", semana: "dos próximos 7 dias", retornos: "com retorno pendente", todos: "no total" };
    $("#lista-subtitulo").textContent =
      `${visiveis.length} compromisso${visiveis.length === 1 ? "" : "s"} ${filtroDia ? "em " + dataBonita(filtroDia) : nomesFiltro[filtro]}${filtroStatus ? " · " + STATUS[filtroStatus] : ""}`;
    document.querySelectorAll("[data-status-filtro]").forEach((b) => {
      const ativo = b.dataset.statusFiltro === filtroStatus;
      b.classList.toggle("ativo", ativo); b.setAttribute("aria-pressed", String(ativo));
    });
    $("#btn-limpar-busca").hidden = !($("#busca").value.trim() || filtroStatus || filtroDia);

    const agora = new Date();
    const agoraTxt = isoLocal(agora) + String(agora.getHours()).padStart(2,"0") + ":" + String(agora.getMinutes()).padStart(2,"0");
    const proximoId = (visiveis.filter((i)=>i.status!=="falta" && (i.data+i.hora) >= agoraTxt)[0]||{}).id;
    $("#lista").innerHTML = visiveis.map((i) => `
      <article class="item ${i.id===proximoId?"proximo":""}" data-item="${i.id}" title="Clique para editar">
        <div class="hora">${escapar(i.hora)}<small>${dataBonita(i.data)}</small></div>
        <div class="item-corpo"><span class="avatar" aria-hidden="true">${escapar(i.nome.split(" ").map(p=>p[0]).slice(0,2).join("").toUpperCase())}</span><div>
          ${i.id===proximoId?'<span class="tag-proximo">Próximo atendimento</span>':""}
          <h3>${escapar(i.nome)}</h3>
          <p>${escapar(i.servico || "Compromisso")}</p>
          ${i.obs ? `<p class="obs">${escapar(i.obs)}</p>` : ""}
          <span class="selo ${i.status}">${STATUS[i.status]}</span>
        </div></div>
        <div class="acoes">
          <select data-status="${i.id}" aria-label="Mudar status de ${escapar(i.nome)}">
            ${Object.entries(STATUS).map(([v, rotulo]) =>
              `<option value="${v}" ${v === i.status ? "selected" : ""}>${rotulo}</option>`).join("")}
          </select>
          <button type="button" data-editar="${i.id}" aria-label="Editar compromisso de ${escapar(i.nome)}">Editar</button>
          <button type="button" class="excluir" data-excluir="${i.id}" aria-label="Excluir compromisso de ${escapar(i.nome)}">Excluir</button>
        </div>
      </article>`).join("");
    $("#lista").removeAttribute("aria-busy");

    const vazio = visiveis.length === 0;
    $("#vazio").hidden = !vazio;
    if (vazio) {
      $("#vazio-texto").textContent = $("#busca").value.trim()
        ? `Nenhum resultado para “${$("#busca").value.trim()}”. Tente outro nome ou limpe a busca.`
        : "Nenhum compromisso neste filtro. Que tal criar um?";
    }
  }

  /* ----- diálogo com foco preso e retorno (a11y) ----- */
  const dialogo = $("#dialogo");
  const controlador = a11y ? a11y.controlarDialogo(dialogo) : null;
  const campos = ["#campo-nome", "#campo-servico", "#campo-data", "#campo-hora", "#campo-status", "#campo-obs"].map($);
  const campoPorNome = { nome: "#campo-nome", servico: "#campo-servico", data: "#campo-data", hora: "#campo-hora", status: "#campo-status", obs: "#campo-obs" };

  function fecharDialogo() {
    if (controlador) controlador.fechar();
    else if (dialogo.open && typeof dialogo.close === "function") dialogo.close();
    else dialogo.removeAttribute("open");
  }
  function abrir(item, origem) {
    $("#dialogo-titulo").textContent = item ? "Editar compromisso" : "Novo compromisso";
    $("#campo-id").value = item?.id || "";
    $("#campo-nome").value = item?.nome || "";
    $("#campo-servico").value = item?.servico || "";
    $("#campo-data").value = item?.data || isoLocal(new Date());
    $("#campo-hora").value = item?.hora || "";
    $("#campo-status").value = item?.status || "aguardando";
    $("#campo-obs").value = item?.obs || "";
    $("#erro").hidden = true;
    if (a11y) a11y.limparErros(campos);
    if (controlador) controlador.abrir(origem);
    else if (!dialogo.open) {
      if (typeof dialogo.showModal === "function") dialogo.showModal();
      else dialogo.setAttribute("open", "");
    }
    $("#campo-nome").focus();
  }
  $("#btn-novo").addEventListener("click", (e) => abrir(null, e.currentTarget));
  $("#btn-vazio-novo").addEventListener("click", (e) => abrir(null, e.currentTarget));
  $("#btn-fechar").addEventListener("click", fecharDialogo);
  $("#btn-cancelar").addEventListener("click", fecharDialogo);

  function mostrarErro(mensagem, errosPorCampo) {
    const el = $("#erro");
    el.textContent = mensagem; el.hidden = false;
    if (a11y && errosPorCampo) {
      a11y.limparErros(campos);
      let primeiro = null;
      Object.entries(errosPorCampo).forEach(([campo, msg]) => {
        const input = $(campoPorNome[campo]);
        if (input) { a11y.marcarErro(input, msg); primeiro = primeiro || input; }
      });
      if (primeiro) primeiro.focus();
    }
  }

  $("#formulario").addEventListener("submit", (e) => {
    e.preventDefault();
    const item = {
      id: $("#campo-id").value || "c" + Date.now().toString(36),
      nome: $("#campo-nome").value.trim(),
      servico: $("#campo-servico").value.trim(),
      data: $("#campo-data").value,
      hora: $("#campo-hora").value,
      status: $("#campo-status").value,
      obs: $("#campo-obs").value.trim(),
    };
    // Validação robusta do core (erros por campo); fallback p/ validar().
    const resultado = core ? core.validarCompleto(item) : { ok: !validar(item), mensagem: validar(item), erros: {} };
    if (!resultado.ok) { mostrarErro(resultado.mensagem, resultado.erros); return; }
    if (conflito(itens, item)) {
      mostrarErro("Já existe compromisso neste dia e horário. Escolha outro horário para não duplicar a agenda.", { hora: "Horário já ocupado neste dia." });
      return;
    }
    const btnSalvar = $("#btn-salvar");
    const executar = () => {
      const idx = itens.findIndex((i) => i.id === item.id);
      if (idx >= 0) itens[idx] = item; else itens.push(item);
      salvar(); fecharDialogo();
      // garante que o compromisso salvo apareça na lista (sem sumir atrás de filtro/busca)
      $("#busca").value = ""; filtroStatus = null; filtroDia = null;
      const hojeIso = isoLocal(new Date());
      filtro = item.data === hojeIso ? "hoje" : (item.data > hojeIso && item.data <= somarDias(new Date(), 6) ? "semana" : "todos");
      sincronizarFiltros();
      render();
      toast(idx >= 0 ? "Compromisso atualizado." : "Compromisso criado.");
    };
    if (motion) motion.comCarregamento(btnSalvar, "Salvando…", executar);
    else executar();
  });

  $("#lista").addEventListener("click", (e) => {
    if (!e.target.closest("button, select, a, input")) {
      const cartao = e.target.closest("[data-item]");
      if (cartao) {
        abrir(itens.find((i) => i.id === cartao.dataset.item), cartao.querySelector("[data-editar]"));
        return;
      }
    }
    const editar = e.target.closest("[data-editar]");
    const excluir = e.target.closest("[data-excluir]");
    if (editar) abrir(itens.find((i) => i.id === editar.dataset.editar), editar);
    if (excluir) {
      const item = itens.find((i) => i.id === excluir.dataset.excluir);
      if (confirm(`Excluir o compromisso de ${item.nome}?`)) {
        itens = itens.filter((i) => i.id !== item.id);
        salvar(); render(); toast("Compromisso excluído.");
      }
    }
  });
  $("#lista").addEventListener("change", (e) => {
    const sel = e.target.closest("[data-status]");
    if (!sel) return;
    const item = itens.find((i) => i.id === sel.dataset.status);
    if (sel.value !== "falta" && conflito(itens, { ...item, status: sel.value })) {
      render();
      toast("Já existe outro compromisso neste horário. Status não alterado.");
      return;
    }
    item.status = sel.value;
    salvar(); render();
    toast(`${item.nome}: ${STATUS[item.status]}.`);
  });
  document.querySelectorAll("[data-filtro]").forEach((b) =>
    b.addEventListener("click", () => {
      filtro = b.dataset.filtro; filtroStatus = null; filtroDia = null;
      sincronizarFiltros();
      render();
    }));
  $("#busca").addEventListener("input", render);
  $("#btn-restaurar").addEventListener("click", () => {
    if (confirm("Voltar aos dados de exemplo? Suas alterações serão apagadas.")) {
      itens = exemplos(); filtro = "hoje"; filtroStatus = null; filtroDia = null; $("#busca").value = "";
      sincronizarFiltros();
      salvar(); render(); toast("Dados de exemplo restaurados.");
    }
  });

  $("#btn-testar").addEventListener("click", (e) => {
    abrir(null, e.currentTarget);
    // escolhe o primeiro horário livre de hoje (ou de amanhã) para o teste nunca cair em conflito
    let dataTeste = isoLocal(new Date());
    let horaTeste = ["17:00","18:00","19:00","08:00","11:30","13:00"].find(
      (h) => !conflito(itens, { id: "", data: dataTeste, hora: h }));
    if (!horaTeste) { dataTeste = somarDias(new Date(), 1); horaTeste = "09:00"; }
    $("#campo-data").value = dataTeste;
    $("#campo-nome").value = "Visitante Teste";
    $("#campo-servico").value = "Avaliação de demonstração";
    $("#campo-hora").value = horaTeste;
    $("#campo-status").value = "confirmado";
    $("#campo-obs").value = "Criado pelo botão Testar fluxo.";
  });
  $("#btn-exportar").addEventListener("click", (e) => {
    const executar = () => {
      const blob = new Blob(["\ufeff" + paraCSV(itens)], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "diacerto-agenda.csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast("CSV exportado.");
    };
    if (motion) motion.comCarregamento(e.currentTarget, "Exportando…", executar);
    else executar();
  });

  /* --- menu, navegação, resumo, semana, legenda, toast, diálogo --- */
  function aplicarFiltro(novoFiltro, status, dia) {
    filtro = novoFiltro; filtroStatus = status || null; filtroDia = dia || null;
    sincronizarFiltros();
    render();
  }
  const btnMenu = $("#btn-menu"), menu = $("#menu-principal");
  function fecharMenu() { menu.classList.remove("aberto"); btnMenu.setAttribute("aria-expanded", "false"); btnMenu.setAttribute("aria-label", "Abrir menu"); }
  btnMenu.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    btnMenu.setAttribute("aria-expanded", String(aberto));
    btnMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
  });
  document.querySelectorAll("[data-nav-filtro]").forEach((a) =>
    a.addEventListener("click", () => { aplicarFiltro(a.dataset.navFiltro); fecharMenu(); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharMenu(); });
  $("#resumo").addEventListener("click", (e) => {
    const b = e.target.closest("[data-resumo]"); if (!b) return;
    const mapa = { total: ["hoje", null], confirmados: ["hoje", "confirmado"], faltas: ["hoje", "falta"], retornos: ["retornos", null] };
    const [f, s] = mapa[b.dataset.resumo]; aplicarFiltro(f, s);
    rolarPara($("#titulo-lista"));
  });
  $("#semana").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dia]"); if (!b) return;
    if (filtroDia === b.dataset.dia) aplicarFiltro("hoje");
    else aplicarFiltro("todos", null, b.dataset.dia);
    rolarPara($("#titulo-lista"));
  });
  document.querySelectorAll("[data-status-filtro]").forEach((b) =>
    b.addEventListener("click", () => {
      const s = b.dataset.statusFiltro;
      aplicarFiltro(filtro === "retornos" && s !== "retorno" ? "todos" : filtro, filtroStatus === s ? null : s, filtroDia);
    }));
  $("#btn-limpar-busca").addEventListener("click", () => { $("#busca").value = ""; aplicarFiltro("hoje"); });
  $("#toast-fechar").addEventListener("click", () => { $("#toast").hidden = true; });
  $("#toast").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) fecharDialogo(); });

  /* ----- início ----- */
  if (a11y) a11y.atalhoBusca($("#busca"));
  sincronizarFiltros();
  render();
  salvar(); // grava já no formato versionado (migra a v1 e cria o backup)
  if (motion) motion.iniciarReveal(document);
  if (recuperado) {
    toast("Os dados salvos estavam danificados e foram recuperados da cópia de segurança.");
  }
}
