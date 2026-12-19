"use strict";
/* Clínica Serena — projeto pessoal de portfólio.
   Clínica, profissionais e horários são fictícios. Sem backend:
   os agendamentos ficam só no localStorage do navegador.
   Módulos clássicos carregados antes (todos opcionais, com fallback):
   js/core.js persistência/validação, js/a11y.js teclado/anúncios,
   js/motion.js reveal/loading/rolagem. Este arquivo é dono do fluxo. */

const ESPECIALIDADES = [
  { id: "clinica-geral", nome: "Clínica Geral", icone: "🩺", descricao: "Check-up, prevenção e acompanhamento da saúde no dia a dia." },
  { id: "dermatologia", nome: "Dermatologia", icone: "✨", descricao: "Pele, cabelo e unhas: diagnóstico, tratamento e estética." },
  { id: "pediatria", nome: "Pediatria", icone: "🧸", descricao: "Cuidado com bebês e crianças, do crescimento às vacinas." },
  { id: "fisioterapia", nome: "Fisioterapia", icone: "🌿", descricao: "Reabilitação, postura e alívio de dores com plano personalizado." },
];

const PROFISSIONAIS = [
  { id: "marina-duarte", nome: "Dra. Marina Duarte", especialidadeId: "clinica-geral", registro: "CRM fictício 000.001", bio: "Medicina preventiva e acompanhamento de doenças crônicas." },
  { id: "rafael-pires", nome: "Dr. Rafael Pires", especialidadeId: "clinica-geral", registro: "CRM fictício 000.002", bio: "Clínica médica com foco em check-up anual e hábitos saudáveis." },
  { id: "helena-prado", nome: "Dra. Helena Prado", especialidadeId: "dermatologia", registro: "CRM fictício 000.003", bio: "Dermatologia clínica e estética, com avaliação individual." },
  { id: "sofia-mendes", nome: "Dra. Sofia Mendes", especialidadeId: "pediatria", registro: "CRM fictício 000.004", bio: "Puericultura e acompanhamento do desenvolvimento infantil." },
  { id: "lucas-teixeira", nome: "Lucas Teixeira", especialidadeId: "fisioterapia", registro: "CREFITO fictício 000.005", bio: "Reabilitação ortopédica e correção postural." },
];

const HORARIOS_BASE = ["08:00", "08:50", "09:40", "10:30", "11:20", "13:30", "14:20", "15:10", "16:00", "16:50", "17:40"];
const CHAVE_STORAGE = "clinica-serena-agendamentos-v1";

/* ---------- Lógica pura (testável) ---------- */

function escapeHtml(texto) {
  return String(texto == null ? "" : texto)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function paraISO(data) {
  const a = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, "0");
  const d = String(data.getDate()).padStart(2, "0");
  return a + "-" + m + "-" + d;
}

/* Próximos dias úteis (seg–sex), começando de hoje se for dia útil. */
function gerarDatas(hoje, quantidade) {
  const total = quantidade == null ? 10 : quantidade;
  const datas = [];
  const cursor = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  while (datas.length < total) {
    const diaSemana = cursor.getDay();
    if (diaSemana >= 1 && diaSemana <= 5) datas.push(paraISO(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return datas;
}

/* Ocupação simulada determinística: mesma data+profissional+horário
   sempre dá o mesmo resultado, sem precisar de servidor. */
function horarioOcupadoSimulado(dataISO, profissionalId, horario) {
  const texto = dataISO + "|" + profissionalId + "|" + horario;
  let soma = 0;
  for (let i = 0; i < texto.length; i++) soma = (soma * 31 + texto.charCodeAt(i)) >>> 0;
  return soma % 10 < 3; // cerca de 30% dos horários ocupados
}

function gerarHorarios(dataISO, profissionalId, agendamentos, agora) {
  const lista = Array.isArray(agendamentos) ? agendamentos : [];
  const agoraTxt = agora ? String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0") : null;
  return HORARIOS_BASE.map(function (horario) {
    const meu = lista.some(function (a) {
      return a.data === dataISO && a.profissionalId === profissionalId && a.horario === horario;
    });
    const passado = !!(agora && (dataISO < paraISO(agora) || (dataISO === paraISO(agora) && horario <= agoraTxt)));
    const ocupado = meu || passado || horarioOcupadoSimulado(dataISO, profissionalId, horario);
    return { horario: horario, ocupado: ocupado, meuAgendamento: meu, passado: passado };
  });
}

function validarNome(nome) {
  const limpo = String(nome || "").trim().replace(/\s+/g, " ");
  if (limpo.length < 3) return { ok: false, erro: "Informe seu nome completo (pelo menos 3 letras)." };
  if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/.test(limpo)) return { ok: false, erro: "O nome deve conter apenas letras, espaços, hífen ou apóstrofo." };
  return { ok: true, valor: limpo };
}

function validarTelefone(telefone) {
  const digitos = String(telefone || "").replace(/\D/g, "");
  if (digitos.length < 10 || digitos.length > 11) {
    return { ok: false, erro: "Informe um telefone válido com DDD, ex.: (35) 99999-0000." };
  }
  if (digitos.length === 11 && digitos[2] !== "9") {
    return { ok: false, erro: "Celular com 11 dígitos deve começar com 9 depois do DDD." };
  }
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  const corte = resto.length - 4;
  return { ok: true, valor: "(" + ddd + ") " + resto.slice(0, corte) + "-" + resto.slice(corte) };
}

function gerarProtocolo(dataISO, horario, profissionalId) {
  const texto = dataISO + horario + profissionalId + Date.now();
  let soma = 0;
  for (let i = 0; i < texto.length; i++) soma = (soma * 33 + texto.charCodeAt(i)) >>> 0;
  return "SER-" + String(soma % 100000).padStart(5, "0");
}

function criarAgendamento(entrada, agendamentos) {
  const lista = Array.isArray(agendamentos) ? agendamentos : [];
  const especialidade = ESPECIALIDADES.find(function (e) { return e.id === entrada.especialidadeId; });
  if (!especialidade) return { ok: false, erro: "Escolha uma especialidade." };
  const profissional = PROFISSIONAIS.find(function (p) { return p.id === entrada.profissionalId; });
  if (!profissional) return { ok: false, erro: "Escolha um profissional." };
  if (profissional.especialidadeId !== especialidade.id) {
    return { ok: false, erro: profissional.nome + " não atende " + especialidade.nome + ". Escolha outro profissional." };
  }
  if (!entrada.data) return { ok: false, erro: "Escolha um dia para a consulta." };
  const diaSemana = new Date(entrada.data + "T12:00:00").getDay();
  if (diaSemana === 0 || diaSemana === 6) return { ok: false, erro: "A clínica atende de segunda a sexta. Escolha um dia útil." };
  if (!entrada.horario) return { ok: false, erro: "Escolha um horário." };
  if (HORARIOS_BASE.indexOf(entrada.horario) === -1) return { ok: false, erro: "Horário inválido. Escolha um dos horários da lista." };
  if (entrada.agora) {
    const quando = new Date(entrada.data + "T" + entrada.horario + ":00");
    if (quando <= entrada.agora) return { ok: false, erro: "Esse horário já passou. Escolha um horário futuro." };
  }

  const nome = validarNome(entrada.nome);
  if (!nome.ok) return nome;
  const telefone = validarTelefone(entrada.telefone);
  if (!telefone.ok) return telefone;

  const conflito = lista.some(function (a) {
    return a.data === entrada.data && a.profissionalId === entrada.profissionalId && a.horario === entrada.horario;
  });
  if (conflito) return { ok: false, erro: "Você já tem esse horário reservado com " + profissional.nome + ". Escolha outro." };
  if (horarioOcupadoSimulado(entrada.data, entrada.profissionalId, entrada.horario)) {
    return { ok: false, erro: "Esse horário acabou de ser ocupado. Escolha outro, por favor." };
  }

  return {
    ok: true,
    agendamento: {
      id: entrada.data + "-" + entrada.horario.replace(":", "") + "-" + entrada.profissionalId,
      protocolo: gerarProtocolo(entrada.data, entrada.horario, entrada.profissionalId),
      especialidadeId: especialidade.id,
      especialidadeNome: especialidade.nome,
      profissionalId: profissional.id,
      profissionalNome: profissional.nome,
      data: entrada.data,
      horario: entrada.horario,
      nome: nome.valor,
      telefone: telefone.valor,
    },
  };
}

/* Retorna nova lista sem o agendamento; o horário volta a ficar livre. */
function cancelarAgendamento(agendamentos, id) {
  const lista = Array.isArray(agendamentos) ? agendamentos : [];
  return lista.filter(function (a) { return a.id !== id; });
}

function serializar(agendamentos) {
  return JSON.stringify(Array.isArray(agendamentos) ? agendamentos : []);
}

function desserializar(texto) {
  try {
    const dados = JSON.parse(texto);
    if (!Array.isArray(dados)) return [];
    return dados.filter(function (a) {
      return a && typeof a.id === "string" && typeof a.data === "string" &&
        typeof a.horario === "string" && typeof a.profissionalId === "string";
    });
  } catch (e) {
    return [];
  }
}

function primeiroHorarioLivre(profissionalId, agendamentos, hoje) {
  const datas = gerarDatas(hoje || new Date(), 10);
  for (const data of datas) {
    const livre = gerarHorarios(data, profissionalId, agendamentos, hoje || new Date()).find((h) => !h.ocupado);
    if (livre) return { data: data, horario: livre.horario };
  }
  return null;
}
function gerarICS(a) {
  const dt = a.data.replace(/-/g, "") + "T" + a.horario.replace(":", "") + "00";
  const fim = new Date(a.data + "T" + a.horario + ":00"); fim.setMinutes(fim.getMinutes() + 50);
  const dtFim = a.data.replace(/-/g, "") + "T" + String(fim.getHours()).padStart(2, "0") + String(fim.getMinutes()).padStart(2, "0") + "00";
  const carimbo = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Clinica Serena Demo//PT-BR","BEGIN:VEVENT",
    "UID:" + a.protocolo + "@clinica-serena-demo","DTSTAMP:" + carimbo,"DTSTART:" + dt,"DTEND:" + dtFim,
    "SUMMARY:Consulta " + a.especialidadeNome + " com " + a.profissionalNome,
    "DESCRIPTION:Protocolo " + a.protocolo + " (demonstração fictícia)","END:VEVENT","END:VCALENDAR"].join("\r\n");
}
function formatarData(dataISO) {
  const data = new Date(dataISO + "T12:00:00");
  return data.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    ESPECIALIDADES, PROFISSIONAIS, HORARIOS_BASE,
    escapeHtml, paraISO, gerarDatas, horarioOcupadoSimulado, gerarHorarios,
    validarNome, validarTelefone, gerarProtocolo, criarAgendamento,
    cancelarAgendamento, serializar, desserializar, formatarData, primeiroHorarioLivre, gerarICS,
  };
}

/* ---------- Interface (só no navegador) ---------- */
if (typeof document !== "undefined") {
  const core = typeof SerenaCore !== "undefined" ? SerenaCore : null;
  const a11y = typeof SerenaA11y !== "undefined" ? SerenaA11y : null;
  const motion = typeof SerenaMotion !== "undefined" ? SerenaMotion : null;
  /* core.carregar migra o formato v1 e recupera do backup se a cópia
     principal estiver corrompida; sem o módulo, lê a chave antiga. */
  let salvos = null;
  if (!core) {
    try { salvos = localStorage.getItem(CHAVE_STORAGE); } catch (e) { salvos = null; }
  }
  const estado = {
    agendamentos: core ? core.carregar().agendamentos : desserializar(salvos),
    dataSelecionada: null,
    horarioSelecionado: null,
    convenio: "Particular",
    remarcarId: null,
  };

  const el = function (id) { return document.getElementById(id); };
  const selEspecialidade = el("campo-especialidade");
  const selProfissional = el("campo-profissional");

  /* Retorna { ok, motivo? }: quem chama decide se avisa a pessoa
     (ex.: quota cheia = agendamento vale só nesta sessão). */
  function salvar() {
    if (core) return core.salvar(estado.agendamentos);
    try {
      localStorage.setItem(CHAVE_STORAGE, serializar(estado.agendamentos));
      return { ok: true };
    } catch (e) {
      return { ok: false, motivo: "indisponivel" };
    }
  }

  function rolarPara(elemento, opcoes) {
    if (motion) motion.rolarPara(elemento, opcoes);
    else if (elemento) elemento.scrollIntoView({ behavior: "smooth", block: (opcoes && opcoes.block) || "start" });
  }

  function anunciar(mensagem) {
    if (a11y) a11y.anunciar(mensagem);
  }

  function iniciais(nome) {
    const partes = nome.replace(/^(Dra?\.)\s+/, "").split(" ");
    return (partes[0][0] + (partes[partes.length - 1][0] || "")).toUpperCase();
  }

  function renderEspecialidades() {
    el("lista-especialidades").innerHTML = ESPECIALIDADES.map(function (e) {
      return '<button type="button" class="card-especialidade" data-especialidade="' + e.id + '" aria-pressed="false">' +
        '<span class="icone" aria-hidden="true">' + e.icone + "</span>" +
        "<strong>" + escapeHtml(e.nome) + "</strong>" +
        "<span>" + escapeHtml(e.descricao) + "</span>" +
        '<span class="card-cta">Agendar →</span></button>';
    }).join("");
    document.querySelectorAll("[data-especialidade]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        selEspecialidade.value = botao.getAttribute("data-especialidade");
        aoTrocarEspecialidade();
        rolarPara(el("agendar"));
        selProfissional.focus({ preventScroll: true });
      });
    });
  }

  function renderProfissionais() {
    el("lista-profissionais").innerHTML = PROFISSIONAIS.map(function (p) {
      const esp = ESPECIALIDADES.find(function (e) { return e.id === p.especialidadeId; });
      return '<article class="card-profissional">' +
        '<span class="avatar" aria-hidden="true">' + escapeHtml(iniciais(p.nome)) + "</span>" +
        "<div><strong>" + escapeHtml(p.nome) + "</strong>" +
        '<span class="prof-esp">' + escapeHtml(esp.nome) + " · " + escapeHtml(p.registro) + "</span>" +
        "<p>" + escapeHtml(p.bio) + "</p>" +
        '<button type="button" class="botao botao-secundario botao-profissional" data-profissional-card="' + p.id + '">Agendar com ' + escapeHtml(p.nome) + "</button></div></article>";
    }).join("");
  }

  function sincronizarEspecialidades() {
    document.querySelectorAll("[data-especialidade]").forEach(function (b) {
      const ativa = b.getAttribute("data-especialidade") === selEspecialidade.value;
      b.classList.toggle("selecionada", ativa);
      b.setAttribute("aria-pressed", String(ativa));
    });
  }
  function preencherEspecialidades() {
    selEspecialidade.innerHTML = ESPECIALIDADES.map(function (e) {
      return '<option value="' + e.id + '">' + escapeHtml(e.nome) + "</option>";
    }).join("");
  }

  function preencherProfissionais() {
    const daEspecialidade = PROFISSIONAIS.filter(function (p) {
      return p.especialidadeId === selEspecialidade.value;
    });
    selProfissional.innerHTML = daEspecialidade.map(function (p) {
      return '<option value="' + p.id + '">' + escapeHtml(p.nome) + "</option>";
    }).join("");
  }

  function renderDatas() {
    const datas = gerarDatas(new Date(), 10);
    if (!estado.dataSelecionada || datas.indexOf(estado.dataSelecionada) === -1) {
      estado.dataSelecionada = datas[0];
    }
    el("lista-datas").innerHTML = datas.map(function (iso) {
      const data = new Date(iso + "T12:00:00");
      const diaSemana = data.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
      const rotulo = formatarData(iso);
      return '<button type="button" class="chip-data" data-data="' + iso + '" aria-pressed="' +
        (iso === estado.dataSelecionada) + '" aria-label="' + escapeHtml(rotulo) + '">' +
        "<small>" + escapeHtml(diaSemana) + "</small><strong>" + data.getDate() + "</strong>" +
        "<small>" + escapeHtml(data.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")) + "</small></button>";
    }).join("");
    document.querySelectorAll("[data-data]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        estado.dataSelecionada = botao.getAttribute("data-data");
        estado.horarioSelecionado = null;
        renderDatas();
        renderHorarios(); atualizarResumo();
      });
    });
  }

  function renderHorarios() {
    const horarios = gerarHorarios(estado.dataSelecionada, selProfissional.value, estado.agendamentos, new Date());
    el("lista-horarios").innerHTML = horarios.map(function (h) {
      const rotulo = h.horario + (h.meuAgendamento ? " (seu agendamento)" : h.passado ? " (já passou)" : h.ocupado ? " (ocupado)" : " (livre)");
      return '<button type="button" class="chip-horario" data-horario="' + h.horario + '"' +
        ' aria-pressed="' + (estado.horarioSelecionado === h.horario) + '"' +
        ' aria-label="' + rotulo + '"' + (h.ocupado ? " disabled" : "") + ">" + h.horario + "</button>";
    }).join("");
    const livres = horarios.filter(function (h) { return !h.ocupado; }).length;
    el("aviso-horarios").textContent = livres === 0
      ? "Nenhum horário livre neste dia com este profissional. Tente outro dia."
      : livres + (livres === 1 ? " horário livre" : " horários livres") + " em " + formatarData(estado.dataSelecionada) + ".";
    document.querySelectorAll("[data-horario]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        estado.horarioSelecionado = botao.getAttribute("data-horario");
        renderHorarios(); atualizarResumo();
      });
    });
  }

  function renderAgendamentos() {
    const caixa = el("lista-agendamentos");
    if (estado.agendamentos.length === 0) {
      caixa.innerHTML = '<div class="estado-vazio"><p>Você ainda não tem consultas agendadas.</p>' +
        '<a class="botao botao-principal" href="#agendar">Agendar a primeira</a></div>';
      return;
    }
    const ordenados = estado.agendamentos.slice().sort(function (a, b) {
      return (a.data + a.horario).localeCompare(b.data + b.horario);
    });
    caixa.innerHTML = ordenados.map(function (a) {
      return '<article class="agendamento"><div>' +
        "<strong>" + escapeHtml(a.especialidadeNome) + " com " + escapeHtml(a.profissionalNome) + "</strong>" +
        "<p>" + escapeHtml(formatarData(a.data)) + " às " + escapeHtml(a.horario) +
        " · " + escapeHtml(a.nome) + " · " + escapeHtml(a.telefone) + "</p>" +
        "<p>Protocolo " + escapeHtml(a.protocolo) + "</p></div>" +
        '<span class="agendamento-acoes">' +
        '<button type="button" class="botao botao-secundario" data-ics="' + escapeHtml(a.id) + '">Calendário (.ics)</button>' +
        '<button type="button" class="botao botao-secundario" data-remarcar="' + escapeHtml(a.id) + '">Remarcar</button>' +
        '<button type="button" class="botao botao-cancelar" data-cancelar="' + escapeHtml(a.id) +
        '" aria-label="Cancelar consulta de ' + escapeHtml(a.especialidadeNome) + " em " +
        escapeHtml(formatarData(a.data)) + " às " + escapeHtml(a.horario) + '">Cancelar</button></span></article>';
    }).join("");
    caixa.querySelectorAll("[data-cancelar]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        const alvo = estado.agendamentos.find(function (a) { return a.id === botao.getAttribute("data-cancelar"); });
        if (ultimoAgendamento && ultimoAgendamento.id === botao.getAttribute("data-cancelar")) {
          ultimoAgendamento = null; el("confirmacao").hidden = true;
        }
        if (estado.remarcarId === botao.getAttribute("data-cancelar")) {
          estado.remarcarId = null; el("aviso-remarcar").hidden = true;
        }
        estado.agendamentos = cancelarAgendamento(estado.agendamentos, botao.getAttribute("data-cancelar"));
        salvar(); renderAgendamentos(); renderHorarios();
        el("aviso-agendamentos").textContent = alvo
          ? "Consulta de " + alvo.especialidadeNome + " em " + formatarData(alvo.data) + " às " + alvo.horario + " cancelada. O horário foi liberado."
          : "Consulta cancelada. O horário foi liberado.";
      });
    });
    caixa.querySelectorAll("[data-ics]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        const alvo = estado.agendamentos.find(function (a) { return a.id === botao.getAttribute("data-ics"); });
        if (alvo) baixarICS(alvo);
      });
    });
    caixa.querySelectorAll("[data-remarcar]").forEach(function (botao) {
      botao.addEventListener("click", function () {
        const alvo = estado.agendamentos.find(function (a) { return a.id === botao.getAttribute("data-remarcar"); });
        if (!alvo) return;
        estado.remarcarId = alvo.id;
        selEspecialidade.value = alvo.especialidadeId; preencherProfissionais();
        selProfissional.value = alvo.profissionalId;
        el("campo-nome").value = alvo.nome; el("campo-telefone").value = alvo.telefone;
        estado.horarioSelecionado = null;
        const aviso = el("aviso-remarcar");
        aviso.textContent = "Remarcando a consulta de " + alvo.especialidadeNome + " (" + formatarData(alvo.data) + " às " + alvo.horario + "). Escolha o novo dia e horário e confirme: a consulta antiga só é cancelada depois da confirmação.";
        aviso.hidden = false;
        renderHorarios(); atualizarResumo();
        rolarPara(el("agendar"));
      });
    });
  }

  let ultimoAgendamento = null;
  function atualizarResumo() {
    const esp = ESPECIALIDADES.find((e) => e.id === selEspecialidade.value);
    const prof = PROFISSIONAIS.find((p) => p.id === selProfissional.value);
    el("resumo-especialidade").textContent = esp ? esp.nome : "—";
    el("resumo-profissional").textContent = prof ? prof.nome : "—";
    el("resumo-quando").textContent = estado.dataSelecionada
      ? formatarData(estado.dataSelecionada) + (estado.horarioSelecionado ? " às " + estado.horarioSelecionado : " · escolha o horário")
      : "Escolha dia e horário";
    el("resumo-paciente").textContent = el("campo-nome").value.trim() || "—";
    el("resumo-telefone").textContent = el("campo-telefone").value.trim() || "—";
    el("resumo-convenio").textContent = estado.convenio;
    sincronizarEspecialidades();
    const feitos = [true, !!prof, !!estado.horarioSelecionado, el("campo-nome").value.trim().length >= 3];
    document.querySelectorAll("#passos li").forEach((li, i) => li.classList.toggle("feito", !!feitos[i]));
  }
  function aoTrocarEspecialidade() {
    preencherProfissionais();
    estado.horarioSelecionado = null;
    renderHorarios(); atualizarResumo();
  }

  function mostrarErro(mensagem) {
    const caixa = el("erro-formulario");
    caixa.textContent = mensagem;
    caixa.hidden = !mensagem;
  }

  /* Marca o campo culpado (aria-invalid) e leva o foco até ele:
     erro sem foco é erro que quem usa teclado não encontra. */
  function sinalizarCampo(campoId) {
    ["campo-nome", "campo-telefone"].forEach(function (id) {
      const campo = el(id);
      if (a11y) a11y.marcarInvalido(campo, id === campoId);
      else if (id === campoId) campo.setAttribute("aria-invalid", "true");
      else campo.removeAttribute("aria-invalid");
    });
    const alvo = campoId ? el(campoId) : null;
    if (alvo) { rolarPara(alvo, { block: "center" }); alvo.focus({ preventScroll: true }); }
  }

  function campoDoErro(mensagem) {
    const texto = String(mensagem || "").toLowerCase();
    if (texto.indexOf("nome") !== -1) return "campo-nome";
    if (texto.indexOf("telefone") !== -1 || texto.indexOf("celular") !== -1 || texto.indexOf("ddd") !== -1) return "campo-telefone";
    if (texto.indexOf("profissional") !== -1) return "campo-profissional";
    if (texto.indexOf("especialidade") !== -1) return "campo-especialidade";
    return null; // dia/horário: a mensagem em role=alert já anuncia
  }

  selEspecialidade.addEventListener("change", aoTrocarEspecialidade);
  selProfissional.addEventListener("change", function () {
    estado.horarioSelecionado = null;
    renderHorarios(); atualizarResumo();
  });
  el("campo-nome").addEventListener("input", atualizarResumo);
  el("btn-primeiro-livre").addEventListener("click", function () {
    const livre = primeiroHorarioLivre(selProfissional.value, estado.agendamentos, new Date());
    if (!livre) { mostrarErro("Nenhum horário livre nos próximos dias úteis."); return; }
    estado.dataSelecionada = livre.data; estado.horarioSelecionado = livre.horario;
    mostrarErro(""); renderDatas(); renderHorarios(); atualizarResumo();
    anunciar("Primeiro horário livre selecionado: " + formatarData(livre.data) + " às " + livre.horario + ".");
  });
  function baixarICS(agendamento) {
    const blob = new Blob([gerarICS(agendamento)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "consulta-" + agendamento.protocolo + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  el("btn-baixar-ics").addEventListener("click", function () {
    if (ultimoAgendamento) baixarICS(ultimoAgendamento);
  });

  let confirmando = false;
  el("form-agendamento").addEventListener("submit", function (evento) {
    evento.preventDefault();
    if (confirmando) return; // duplo clique/Enter não duplica agendamento
    const resultado = criarAgendamento({
      especialidadeId: selEspecialidade.value,
      profissionalId: selProfissional.value,
      data: estado.dataSelecionada,
      horario: estado.horarioSelecionado,
      nome: el("campo-nome").value,
      telefone: el("campo-telefone").value,
      agora: new Date(),
    }, estado.agendamentos);

    if (!resultado.ok) {
      mostrarErro(resultado.erro);
      sinalizarCampo(campoDoErro(resultado.erro));
      el("confirmacao").hidden = true;
      return;
    }
    /* Validação complementar (core.js): nome e sobrenome, DDD existente,
       faixa de celular/fixo. Roda depois da básica para não mascarar
       erros de dia/horário/profissional. */
    if (core) {
      const dados = core.validarDadosPaciente({
        nome: el("campo-nome").value,
        telefone: el("campo-telefone").value,
      });
      if (!dados.ok) {
        mostrarErro(dados.erro);
        sinalizarCampo(dados.campo === "telefone" ? "campo-telefone" : "campo-nome");
        el("confirmacao").hidden = true;
        return;
      }
      resultado.agendamento.nome = dados.nome;
      resultado.agendamento.telefone = dados.telefone;
    }
    mostrarErro("");
    sinalizarCampo(null);

    /* Loading discreto: confirmação simulada curta, com o botão travado.
       Movimento reduzido encurta a espera; nada aqui chama servidor. */
    confirmando = true;
    const btnConfirmar = el("btn-confirmar");
    if (motion && btnConfirmar) motion.definirCarregando(btnConfirmar, true, "Confirmando…");
    else if (btnConfirmar) btnConfirmar.disabled = true;
    const espera = motion && motion.movimentoReduzido() ? 120 : 450;
    setTimeout(function () {
      confirmando = false;
      if (motion && btnConfirmar) motion.definirCarregando(btnConfirmar, false);
      else if (btnConfirmar) btnConfirmar.disabled = false;
      concluirAgendamento(resultado.agendamento);
    }, espera);
  });

  function concluirAgendamento(agendamento) {
    agendamento.convenio = estado.convenio;
    if (estado.remarcarId) {
      estado.agendamentos = cancelarAgendamento(estado.agendamentos, estado.remarcarId);
    }
    estado.remarcarId = null; el("aviso-remarcar").hidden = true;
    /* Nunca duas cópias do mesmo horário, mesmo em remarcação para o
       próprio slot ou clique repetido. */
    estado.agendamentos = estado.agendamentos.filter(function (a) { return a.id !== agendamento.id; });
    estado.agendamentos.push(agendamento); ultimoAgendamento = agendamento;
    const gravacao = salvar();
    const a = agendamento;
    el("confirmacao-resumo").innerHTML =
      "<dl>" +
      "<dt>Protocolo</dt><dd>" + escapeHtml(a.protocolo) + "</dd>" +
      "<dt>Especialidade</dt><dd>" + escapeHtml(a.especialidadeNome) + "</dd>" +
      "<dt>Profissional</dt><dd>" + escapeHtml(a.profissionalNome) + "</dd>" +
      "<dt>Quando</dt><dd>" + escapeHtml(formatarData(a.data)) + " às " + escapeHtml(a.horario) + "</dd>" +
      "<dt>Paciente</dt><dd>" + escapeHtml(a.nome) + " · " + escapeHtml(a.telefone) + "</dd>" +
      "<dt>Convênio</dt><dd>" + escapeHtml(a.convenio || "Particular") + " (demonstração)</dd>" +
      "</dl>";
    const nota = document.querySelector(".confirmacao-nota");
    if (nota) {
      nota.textContent = gravacao.ok
        ? "Guarde o protocolo. Você pode cancelar quando quiser em \u201cMeus agendamentos\u201d."
        : "Atenção: o navegador não conseguiu salvar (armazenamento cheio ou indisponível). Este agendamento vale só nesta sessão; guarde o protocolo.";
    }
    el("confirmacao").hidden = false;
    el("confirmacao").focus();
    anunciar("Consulta agendada. Protocolo " + a.protocolo + ", " +
      formatarData(a.data) + " às " + a.horario + " com " + a.profissionalNome + ".");
    estado.horarioSelecionado = null;
    renderHorarios();
    renderAgendamentos();
    atualizarResumo();
  }

  // --- Auditoria de cliques: menu, profissionais, passos, convênios, confirmação, telefone ---
  const btnMenu = el("btn-menu"), menu = el("menu-principal");
  function fecharMenu() { menu.classList.remove("aberto"); btnMenu.setAttribute("aria-expanded", "false"); btnMenu.setAttribute("aria-label", "Abrir menu"); }
  btnMenu.addEventListener("click", function () {
    const aberto = menu.classList.toggle("aberto");
    btnMenu.setAttribute("aria-expanded", String(aberto));
    btnMenu.setAttribute("aria-label", aberto ? "Fechar menu" : "Abrir menu");
  });
  menu.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", fecharMenu); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") fecharMenu(); });
  el("lista-profissionais").addEventListener("click", function (e) {
    const b = e.target.closest("[data-profissional-card]"); if (!b) return;
    const prof = PROFISSIONAIS.find(function (p) { return p.id === b.getAttribute("data-profissional-card"); });
    if (!prof) return;
    selEspecialidade.value = prof.especialidadeId; preencherProfissionais();
    selProfissional.value = prof.id; estado.horarioSelecionado = null;
    renderHorarios(); atualizarResumo();
    rolarPara(el("agendar"));
  });
  document.querySelectorAll("[data-passo]").forEach(function (b) {
    b.addEventListener("click", function () {
      const alvos = { especialidade: selEspecialidade, profissional: selProfissional,
        horario: el("lista-datas").querySelector("button"), dados: el("campo-nome") };
      const alvo = alvos[b.getAttribute("data-passo")];
      if (alvo) { rolarPara(alvo, { block: "center" }); alvo.focus({ preventScroll: true }); }
    });
  });
  document.querySelectorAll("[data-convenio]").forEach(function (b) {
    b.addEventListener("click", function () {
      estado.convenio = b.getAttribute("data-convenio");
      document.querySelectorAll("[data-convenio]").forEach(function (x) {
        const ativo = x === b;
        x.classList.toggle("selecionado", ativo); x.setAttribute("aria-pressed", String(ativo));
      });
      el("convenio-aviso").textContent = estado.convenio === "Particular"
        ? "Particular selecionado nesta demonstração. Ele aparece no resumo e na confirmação."
        : estado.convenio + " selecionado (convênio fictício de demonstração). Ele aparece no resumo e na confirmação; nenhuma cobertura real é verificada.";
      atualizarResumo();
    });
  });
  el("btn-fechar-confirmacao").addEventListener("click", function () { el("confirmacao").hidden = true; });
  el("btn-agendar-outra").addEventListener("click", function () {
    el("confirmacao").hidden = true; ultimoAgendamento = null;
    el("campo-nome").value = ""; el("campo-telefone").value = "";
    estado.horarioSelecionado = null; mostrarErro(""); sinalizarCampo(null);
    renderHorarios(); atualizarResumo();
    rolarPara(el("agendar"));
    selEspecialidade.focus({ preventScroll: true });
  });
  el("campo-telefone").addEventListener("input", function () {
    const d = this.value.replace(/\D/g, "").slice(0, 11);
    this.value = d.length <= 2 ? (d ? "(" + d : "")
      : "(" + d.slice(0, 2) + ") " + (d.length <= 6 ? d.slice(2)
        : d.slice(2, d.length - 4) + "-" + d.slice(d.length - 4));
    atualizarResumo();
  });
  renderEspecialidades();
  renderProfissionais();
  preencherEspecialidades();
  preencherProfissionais();
  renderDatas();
  renderHorarios();
  renderAgendamentos();
  atualizarResumo();
}
