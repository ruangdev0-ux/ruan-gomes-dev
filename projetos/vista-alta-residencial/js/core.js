/*
 * Vista Alta Residencial — núcleo puro (sem DOM).
 * Script clássico (file:// ok): no navegador expõe window.VistaAltaCore;
 * no Node exporta via module.exports para os testes. Sem ES modules.
 */
(function (raiz, fabrica) {
  "use strict";
  var api = fabrica();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (raiz) raiz.VistaAltaCore = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var HORARIOS_VISITA = ["09:00", "10:30", "14:00", "15:30", "17:00"];
  var PRAZOS_SIMULACAO = [120, 240, 360];
  var TAXA_MENSAL_FICTICIA = 0.0095;
  var MAX_VISITAS = 50;

  function dinheiro(v) {
    var n = Number(v);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString("pt-BR", {
      style: "currency", currency: "BRL", maximumFractionDigits: 0
    });
  }

  function escapar(s) {
    return String(s === null || s === undefined ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* 12 andares x 4 unidades = 48, determinístico (mesma demo sempre). */
  function gerarUnidades() {
    var u = [];
    for (var andar = 1; andar <= 12; andar++) {
      for (var n = 1; n <= 4; n++) {
        var quartos = (andar + n) % 3 === 0 ? 3 : 2;
        var area = quartos === 3 ? 92 + ((andar * 3 + n) % 14) : 64 + ((andar + n * 2) % 12);
        var preco = Math.round((area * 6800 + andar * 9000) / 1000) * 1000;
        var resto = (andar * 4 + n) % 7;
        var status = resto === 0 ? "vendida" : resto === 3 ? "reservada" : "disponivel";
        u.push({
          id: andar + "0" + n, andar: andar, numero: andar + "0" + n,
          quartos: quartos, area: area, preco: preco, status: status,
          vista: andar >= 9 ? "Vista panorâmica" : andar >= 5 ? "Vista para a praça" : "Vista para o jardim"
        });
      }
    }
    return u;
  }

  function filtrarUnidades(unidades, filtros) {
    var f = filtros || {};
    var andar = f.andar === undefined ? null : f.andar;
    var quartos = f.quartos === undefined ? "" : f.quartos;
    var valorMax = f.valorMax === undefined ? "" : f.valorMax;
    var q = Number(quartos), vmax = Number(valorMax);
    return (unidades || []).filter(function (u) {
      return (andar === null || u.andar === Number(andar)) &&
        (!quartos || (isFinite(q) && u.quartos === q)) &&
        (!valorMax || (isFinite(vmax) && vmax > 0 && u.preco <= vmax));
    });
  }

  /*
   * Simulação demonstrativa (Price, taxa fictícia).
   * Valores fora da faixa são limitados, nunca quebram a tela:
   * preço inválido -> zeros; entrada 10–60%; prazo só 120/240/360.
   */
  function simular(preco, entradaPct, meses) {
    var p = Number(preco);
    if (!isFinite(p) || p <= 0) return { entrada: 0, financiado: 0, parcela: 0, taxa: TAXA_MENSAL_FICTICIA };
    var pct = Number(entradaPct);
    if (!isFinite(pct)) pct = 20;
    pct = Math.min(60, Math.max(10, pct));
    var m = Number(meses);
    if (PRAZOS_SIMULACAO.indexOf(m) === -1) m = 240;
    var entrada = p * pct / 100;
    var financiado = p - entrada;
    var parcela = financiado * TAXA_MENSAL_FICTICIA / (1 - Math.pow(1 + TAXA_MENSAL_FICTICIA, -m));
    return { entrada: entrada, financiado: financiado, parcela: parcela, taxa: TAXA_MENSAL_FICTICIA, entradaPct: pct, meses: m };
  }

  function mascaraTelefone(v) {
    var d = String(v === null || v === undefined ? "" : v).replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 6) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    if (d.length <= 10) return "(" + d.slice(0, 2) + ") " + d.slice(2, 6) + "-" + d.slice(6);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, 7) + "-" + d.slice(7);
  }

  /* Data real de calendário (rejeita 31/02) a partir de "AAAA-MM-DD". */
  function dataValida(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return false;
    var p = String(iso).split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }

  /*
   * Validação da visita. Retorna "" se ok, ou a mensagem do primeiro erro.
   * `campo` opcional: validarVisitaDetalhada devolve {campo, mensagem}
   * para a interface marcar aria-invalid e focar o campo certo.
   */
  function validarVisitaDetalhada(d, hoje) {
    d = d || {};
    hoje = hoje || new Date();
    var nome = String(d.nome || "").trim().replace(/\s+/g, " ");
    if (!nome) return { campo: "nome", mensagem: "Informe seu nome." };
    if (nome.length > 80) return { campo: "nome", mensagem: "Nome muito longo: confira e tente de novo." };
    var tel = String(d.telefone || "").replace(/\D/g, "");
    if (tel.length < 10 || tel.length > 11) return { campo: "telefone", mensagem: "Informe um telefone válido com DDD." };
    var ddd = Number(tel.slice(0, 2));
    if (!(ddd >= 11 && ddd <= 99)) return { campo: "telefone", mensagem: "Informe um telefone válido com DDD." };
    if (tel.length === 11 && tel[2] !== "9") return { campo: "telefone", mensagem: "Celular com 11 dígitos começa com 9 depois do DDD: confira o telefone." };
    if (!d.data) return { campo: "data", mensagem: "Escolha a data da visita." };
    if (!dataValida(d.data)) return { campo: "data", mensagem: "Data inválida: escolha um dia real no calendário." };
    var escolhida = new Date(d.data + "T12:00:00");
    var base = new Date(hoje); base.setHours(0, 0, 0, 0);
    if (escolhida < base) return { campo: "data", mensagem: "A data da visita já passou: escolha um dia futuro." };
    var limite = new Date(base); limite.setDate(limite.getDate() + 180);
    if (escolhida > limite) return { campo: "data", mensagem: "Escolha uma data dentro dos próximos 6 meses." };
    if (!d.hora) return { campo: "hora", mensagem: "Escolha o horário da visita." };
    if (HORARIOS_VISITA.indexOf(d.hora) === -1) return { campo: "hora", mensagem: "Horário fora da agenda de visitas: escolha um dos horários da lista." };
    if (!d.unidadeId) return { campo: "unidade", mensagem: "Escolha uma unidade disponível na fachada." };
    return { campo: "", mensagem: "" };
  }

  function validarVisita(d, hoje) {
    return validarVisitaDetalhada(d, hoje).mensagem;
  }

  function gerarProtocolo(aleatorio) {
    var r = typeof aleatorio === "function" ? aleatorio : Math.random;
    return "VA-" + r().toString(36).slice(2, 8).toUpperCase().padEnd(6, "0");
  }

  /* ---- Persistência versionada (localStorage) ---- */
  var CHAVE_V1 = "vista-alta-visitas-v1";
  var CHAVE = "vista-alta-visitas-v2";
  var CHAVE_BACKUP = "vista-alta-visitas-v2-backup";
  var VERSAO = 2;

  /* Só aceita visitas com formato íntegro; o resto é descartado, não quebra. */
  function sanitizarVisitas(lista) {
    if (!Array.isArray(lista)) return [];
    var vistas = {};
    return lista.filter(function (v) {
      if (!v || typeof v !== "object") return false;
      var ok = typeof v.id === "string" && v.id.length > 0 && !vistas[v.id] &&
        typeof v.nome === "string" && v.nome.trim().length > 0 &&
        typeof v.telefone === "string" &&
        dataValida(v.data) && HORARIOS_VISITA.indexOf(v.hora) !== -1 &&
        typeof v.unidadeId === "string" && v.unidadeId.length > 0 &&
        typeof v.unidadeNumero === "string" &&
        typeof v.protocolo === "string" && /^VA-[A-Z0-9]{6}$/.test(v.protocolo);
      if (ok) vistas[v.id] = true;
      return ok;
    }).slice(0, MAX_VISITAS).map(function (v) {
      return {
        id: v.id, nome: v.nome.trim().slice(0, 80), telefone: mascaraTelefone(v.telefone),
        data: v.data, hora: v.hora, unidadeId: v.unidadeId,
        unidadeNumero: v.unidadeNumero, protocolo: v.protocolo
      };
    });
  }

  function lerBruto(storage, chave) {
    try {
      var bruto = storage.getItem(chave);
      return bruto === null || bruto === undefined ? null : JSON.parse(bruto);
    } catch (e) {
      return undefined; /* corrompido */
    }
  }

  /*
   * Carrega as visitas migrando v1 (array puro) e recuperando do backup
   * se o registro principal estiver corrompido. Nunca lança.
   * Retorna {visitas, origem: "v2"|"backup"|"v1"|"vazio"|"corrompido"}.
   */
  function carregarVisitas(storage) {
    if (!storage) return { visitas: [], origem: "vazio" };
    var atual = lerBruto(storage, CHAVE);
    if (atual && atual.versao === VERSAO && Array.isArray(atual.visitas)) {
      return { visitas: sanitizarVisitas(atual.visitas), origem: "v2" };
    }
    if (atual === undefined || (atual !== null && atual.versao !== VERSAO)) {
      var backup = lerBruto(storage, CHAVE_BACKUP);
      if (backup && backup.versao === VERSAO && Array.isArray(backup.visitas)) {
        return { visitas: sanitizarVisitas(backup.visitas), origem: "backup" };
      }
      if (atual === undefined) return { visitas: [], origem: "corrompido" };
    }
    var antigo = lerBruto(storage, CHAVE_V1);
    if (Array.isArray(antigo)) return { visitas: sanitizarVisitas(antigo), origem: "v1" };
    return { visitas: [], origem: "vazio" };
  }

  /*
   * Salva com envelope versionado + cópia de backup do estado anterior.
   * Retorna {ok:true} ou {ok:false, motivo:"quota"|"indisponivel"} — a
   * interface avisa sem perder o que está na tela (estado em memória).
   */
  function salvarVisitas(storage, visitas) {
    if (!storage) return { ok: false, motivo: "indisponivel" };
    var envelope = JSON.stringify({
      versao: VERSAO, atualizadoEm: new Date().toISOString(),
      visitas: sanitizarVisitas(visitas)
    });
    try {
      var anterior = storage.getItem(CHAVE);
      if (anterior) { try { storage.setItem(CHAVE_BACKUP, anterior); } catch (e) { /* backup é best-effort */ } }
      storage.setItem(CHAVE, envelope);
      return { ok: true };
    } catch (e) {
      var quota = e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014);
      return { ok: false, motivo: quota ? "quota" : "indisponivel" };
    }
  }

  return {
    HORARIOS_VISITA: HORARIOS_VISITA, PRAZOS_SIMULACAO: PRAZOS_SIMULACAO,
    TAXA_MENSAL_FICTICIA: TAXA_MENSAL_FICTICIA, MAX_VISITAS: MAX_VISITAS,
    CHAVE: CHAVE, CHAVE_V1: CHAVE_V1, CHAVE_BACKUP: CHAVE_BACKUP, VERSAO: VERSAO,
    dinheiro: dinheiro, escapar: escapar, gerarUnidades: gerarUnidades,
    filtrarUnidades: filtrarUnidades, simular: simular,
    mascaraTelefone: mascaraTelefone, dataValida: dataValida,
    validarVisita: validarVisita, validarVisitaDetalhada: validarVisitaDetalhada,
    gerarProtocolo: gerarProtocolo, sanitizarVisitas: sanitizarVisitas,
    carregarVisitas: carregarVisitas, salvarVisitas: salvarVisitas
  };
});
