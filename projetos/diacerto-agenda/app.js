"use strict";
/* DiaCerto Agenda — projeto pessoal, dados fictícios salvos no navegador. */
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
function validar(c) {
  if (!c.nome || !c.nome.trim()) return "Informe o nome para salvar o compromisso.";
  if (!c.data) return "Escolha a data do compromisso.";
  if (!c.hora) return "Escolha o horário do compromisso.";
  if (!STATUS[c.status]) return "Escolha um status válido.";
  return null;
}
function filtrar(itens, filtro, busca, hoje = new Date()) {
  const h = isoLocal(hoje);
  const fimSemana = somarDias(hoje, 6);
  const termo = (busca || "").trim().toLowerCase();
  return itens
    .filter((i) => {
      if (filtro === "hoje" && i.data !== h) return false;
      if (filtro === "semana" && (i.data < h || i.data > fimSemana)) return false;
      if (filtro === "retornos" && i.status !== "retorno") return false;
      if (termo && !(i.nome + " " + i.servico).toLowerCase().includes(termo)) return false;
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
  module.exports = { STATUS, exemplos, validar, filtrar, resumo, escapar, isoLocal, somarDias, conflito, taxaConfirmacao, paraCSV };
}

if (typeof document !== "undefined") {
  const $ = (s) => document.querySelector(s);
  let itens;
  try {
    const salvos = JSON.parse(localStorage.getItem(CHAVE));
    itens = Array.isArray(salvos)
      ? salvos.filter((i) => i && i.id && i.nome && i.data && i.hora && STATUS[i.status])
      : exemplos();
  } catch { itens = exemplos(); }
  let filtro = "hoje";
  let filtroStatus = null;
  let filtroDia = null;

  const salvar = () => {
    try { localStorage.setItem(CHAVE, JSON.stringify(itens)); } catch { /* sem armazenamento: segue em memória */ }
  };
  salvar();

  function toast(msg) {
    const t = $("#toast");
    $("#toast-texto").textContent = msg; t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 3200);
  }
  function dataBonita(iso) {
    const [a, m, d] = iso.split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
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

    const taxa = taxaConfirmacao(itens, hoje);
    $("#taxa-confirmacao").textContent = taxa + "%";
    $("#trilho-preenchimento").style.width = taxa + "%";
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
          <button type="button" data-editar="${i.id}">Editar</button>
          <button type="button" class="excluir" data-excluir="${i.id}">Excluir</button>
        </div>
      </article>`).join("");

    const vazio = visiveis.length === 0;
    $("#vazio").hidden = !vazio;
    if (vazio) {
      $("#vazio-texto").textContent = $("#busca").value.trim()
        ? `Nenhum resultado para “${$("#busca").value.trim()}”. Tente outro nome ou limpe a busca.`
        : "Nenhum compromisso neste filtro. Que tal criar um?";
    }
  }

  const dialogo = $("#dialogo");
  function abrir(item) {
    $("#dialogo-titulo").textContent = item ? "Editar compromisso" : "Novo compromisso";
    $("#campo-id").value = item?.id || "";
    $("#campo-nome").value = item?.nome || "";
    $("#campo-servico").value = item?.servico || "";
    $("#campo-data").value = item?.data || isoLocal(new Date());
    $("#campo-hora").value = item?.hora || "";
    $("#campo-status").value = item?.status || "aguardando";
    $("#campo-obs").value = item?.obs || "";
    $("#erro").hidden = true;
    if (!dialogo.open) dialogo.showModal();
    $("#campo-nome").focus();
  }
  $("#btn-novo").addEventListener("click", () => abrir());
  $("#btn-vazio-novo").addEventListener("click", () => abrir());
  $("#btn-fechar").addEventListener("click", () => dialogo.close());
  $("#btn-cancelar").addEventListener("click", () => dialogo.close());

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
    const erro = validar(item);
    if (erro) {
      const el = $("#erro");
      el.textContent = erro; el.hidden = false;
      return;
    }
    if (conflito(itens, item)) {
      const el = $("#erro");
      el.textContent = "Já existe compromisso neste dia e horário. Escolha outro horário para não duplicar a agenda.";
      el.hidden = false; return;
    }
    const idx = itens.findIndex((i) => i.id === item.id);
    if (idx >= 0) itens[idx] = item; else itens.push(item);
    salvar(); dialogo.close();
    // garante que o compromisso salvo apareça na lista (sem sumir atrás de filtro/busca)
    $("#busca").value = ""; filtroStatus = null; filtroDia = null;
    const hojeIso = isoLocal(new Date());
    filtro = item.data === hojeIso ? "hoje" : (item.data > hojeIso && item.data <= somarDias(new Date(), 6) ? "semana" : "todos");
    document.querySelectorAll("[data-filtro]").forEach((x) => x.classList.toggle("ativo", x.dataset.filtro === filtro));
    render();
    toast(idx >= 0 ? "Compromisso atualizado." : "Compromisso criado.");
  });

  $("#lista").addEventListener("click", (e) => {
    if (!e.target.closest("button, select, a, input")) {
      const cartao = e.target.closest("[data-item]");
      if (cartao) { abrir(itens.find((i) => i.id === cartao.dataset.item)); return; }
    }
    const editar = e.target.closest("[data-editar]");
    const excluir = e.target.closest("[data-excluir]");
    if (editar) abrir(itens.find((i) => i.id === editar.dataset.editar));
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
      document.querySelectorAll("[data-filtro]").forEach((x) =>
        x.classList.toggle("ativo", x === b));
      render();
    }));
  $("#busca").addEventListener("input", render);
  $("#btn-restaurar").addEventListener("click", () => {
    if (confirm("Voltar aos dados de exemplo? Suas alterações serão apagadas.")) {
      itens = exemplos(); filtro = "hoje"; filtroStatus = null; filtroDia = null; $("#busca").value = "";
      document.querySelectorAll("[data-filtro]").forEach((x) => x.classList.toggle("ativo", x.dataset.filtro === "hoje"));
      salvar(); render(); toast("Dados de exemplo restaurados.");
    }
  });

  $("#btn-testar").addEventListener("click", () => {
    abrir();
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
  $("#btn-exportar").addEventListener("click", () => {
    const blob = new Blob(["\ufeff" + paraCSV(itens)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "diacerto-agenda.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast("CSV exportado.");
  });
  // --- Auditoria de cliques: menu, navegação, resumo, semana, legenda, toast, diálogo ---
  function aplicarFiltro(novoFiltro, status, dia) {
    filtro = novoFiltro; filtroStatus = status || null; filtroDia = dia || null;
    document.querySelectorAll("[data-filtro]").forEach((x) =>
      x.classList.toggle("ativo", x.dataset.filtro === filtro && !filtroDia));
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
    $("#titulo-lista").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  $("#semana").addEventListener("click", (e) => {
    const b = e.target.closest("[data-dia]"); if (!b) return;
    if (filtroDia === b.dataset.dia) aplicarFiltro("hoje");
    else aplicarFiltro("todos", null, b.dataset.dia);
    $("#titulo-lista").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.querySelectorAll("[data-status-filtro]").forEach((b) =>
    b.addEventListener("click", () => {
      const s = b.dataset.statusFiltro;
      aplicarFiltro(filtro === "retornos" && s !== "retorno" ? "todos" : filtro, filtroStatus === s ? null : s, filtroDia);
    }));
  $("#btn-limpar-busca").addEventListener("click", () => { $("#busca").value = ""; aplicarFiltro("hoje"); });
  $("#toast-fechar").addEventListener("click", () => { $("#toast").hidden = true; });
  $("#toast").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
  dialogo.addEventListener("click", (e) => { if (e.target === dialogo) dialogo.close(); });
  render();
}
