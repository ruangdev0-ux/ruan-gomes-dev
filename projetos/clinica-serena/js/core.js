"use strict";
/* Clínica Serena — núcleo (script clássico, sem ES modules: abre via file://).
   Responsabilidades: persistência versionada com backup/recuperação e
   validação complementar de nome/telefone. Não conhece o DOM da página;
   app.js continua dono do fluxo e usa este módulo quando ele está presente.
   Sem backend: tudo continua só no navegador de quem abre a página. */
(function (global) {
  var VERSAO_SCHEMA = 2;
  var CHAVE = "clinica-serena-agendamentos-v2";
  var CHAVE_BACKUP = "clinica-serena-agendamentos-v2-backup";
  var CHAVE_LEGADA = "clinica-serena-agendamentos-v1"; // formato antigo: array puro
  var LIMITE_AGENDAMENTOS = 60; // teto defensivo contra storage inflado/adulterado

  /* ---------- Sanitização ---------- */

  function textoSeguro(valor, limite) {
    return typeof valor === "string" ? valor.slice(0, limite || 120) : "";
  }

  /* Aceita só o formato que o próprio app grava; qualquer item fora do
     formato é descartado em vez de quebrar a renderização depois. */
  function sanitizarAgendamento(item) {
    if (!item || typeof item !== "object") return null;
    var id = textoSeguro(item.id, 80);
    var data = textoSeguro(item.data, 10);
    var horario = textoSeguro(item.horario, 5);
    var profissionalId = textoSeguro(item.profissionalId, 60);
    if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
    if (!/^\d{2}:\d{2}$/.test(horario) || !profissionalId) return null;
    return {
      id: id,
      protocolo: textoSeguro(item.protocolo, 20) || "SER-00000",
      especialidadeId: textoSeguro(item.especialidadeId, 60),
      especialidadeNome: textoSeguro(item.especialidadeNome, 80),
      profissionalId: profissionalId,
      profissionalNome: textoSeguro(item.profissionalNome, 80),
      data: data,
      horario: horario,
      nome: textoSeguro(item.nome, 80),
      telefone: textoSeguro(item.telefone, 20),
      convenio: textoSeguro(item.convenio, 40) || "Particular",
    };
  }

  /* Remove duplicados (mesmo id ou mesmo profissional+dia+horário) e
     aplica o teto, mantendo os mais recentes no fim da lista. */
  function sanitizarLista(lista) {
    if (!Array.isArray(lista)) return [];
    var vistos = {};
    var limpa = [];
    lista.forEach(function (item) {
      var a = sanitizarAgendamento(item);
      if (!a) return;
      var chave = a.profissionalId + "|" + a.data + "|" + a.horario;
      if (vistos[a.id] || vistos[chave]) return;
      vistos[a.id] = true;
      vistos[chave] = true;
      limpa.push(a);
    });
    return limpa.slice(-LIMITE_AGENDAMENTOS);
  }

  /* ---------- Persistência versionada ----------
     Envelope v2: { versao, atualizadoEm, agendamentos }.
     A cada gravação válida, a anterior vira backup; se a principal
     corromper (edição manual, escrita interrompida), o backup assume.
     A chave v1 (array puro) é migrada na primeira leitura. */

  function interpretar(texto) {
    if (!texto || typeof texto !== "string") return null;
    try {
      var dados = JSON.parse(texto);
      if (Array.isArray(dados)) return sanitizarLista(dados); // formato v1
      if (dados && dados.versao === VERSAO_SCHEMA && Array.isArray(dados.agendamentos)) {
        return sanitizarLista(dados.agendamentos);
      }
      return null; // versão desconhecida ou formato estranho: não confiar
    } catch (e) {
      return null;
    }
  }

  function envelope(agendamentos) {
    return JSON.stringify({
      versao: VERSAO_SCHEMA,
      atualizadoEm: new Date().toISOString(),
      agendamentos: sanitizarLista(agendamentos),
    });
  }

  function armazenamentoPadrao() {
    try {
      return global.localStorage || null;
    } catch (e) {
      return null; // file:// restrito / modo privado: segue em memória
    }
  }

  /* Retorna { agendamentos, origem } — origem ajuda a diagnosticar:
     "principal" | "backup" | "legado" | "vazio" | "indisponivel". */
  function carregar(storage) {
    var store = storage || armazenamentoPadrao();
    if (!store) return { agendamentos: [], origem: "indisponivel" };
    var principal = null;
    var backup = null;
    var legado = null;
    try { principal = interpretar(store.getItem(CHAVE)); } catch (e) { /* segue */ }
    if (principal) return { agendamentos: principal, origem: "principal" };
    try { backup = interpretar(store.getItem(CHAVE_BACKUP)); } catch (e) { /* segue */ }
    if (backup) return { agendamentos: backup, origem: "backup" };
    try { legado = interpretar(store.getItem(CHAVE_LEGADA)); } catch (e) { /* segue */ }
    if (legado) return { agendamentos: legado, origem: "legado" };
    return { agendamentos: [], origem: "vazio" };
  }

  function ehErroQuota(erro) {
    return !!erro && (erro.name === "QuotaExceededError" ||
      erro.name === "NS_ERROR_DOM_QUOTA_REACHED" || erro.code === 22 || erro.code === 1014);
  }

  /* Grava com backup da versão anterior. Em quota cheia, sacrifica o
     backup e tenta de novo uma vez; se ainda falhar, devolve o motivo
     para a interface avisar (o agendamento segue em memória na sessão).
     Retorna { ok, motivo? } e nunca lança. */
  function salvar(agendamentos, storage) {
    var store = storage || armazenamentoPadrao();
    if (!store) return { ok: false, motivo: "indisponivel" };
    var texto = envelope(agendamentos);
    try {
      var anterior = store.getItem(CHAVE);
      if (anterior && interpretar(anterior)) {
        try { store.setItem(CHAVE_BACKUP, anterior); } catch (e) { /* backup é bônus */ }
      }
      store.setItem(CHAVE, texto);
      return { ok: true };
    } catch (erro) {
      if (!ehErroQuota(erro)) return { ok: false, motivo: "erro" };
      try {
        store.removeItem(CHAVE_BACKUP);
        store.removeItem(CHAVE_LEGADA);
        store.setItem(CHAVE, texto);
        return { ok: true, motivo: "quota-recuperada" };
      } catch (erro2) {
        return { ok: false, motivo: ehErroQuota(erro2) ? "quota" : "erro" };
      }
    }
  }

  /* ---------- Validação complementar ----------
     app.js já valida formato básico; aqui entram as regras que um
     formulário real cobraria: nome e sobrenome, DDD existente e
     faixa válida de celular/fixo. Mensagens prontas para a tela. */

  var PARTICULAS = { de: 1, da: 1, do: 1, das: 1, dos: 1, e: 1 };

  function validarNomeCompleto(nome) {
    var limpo = String(nome || "").trim().replace(/\s+/g, " ");
    if (limpo.length < 5) {
      return { ok: false, campo: "nome", erro: "Informe seu nome e sobrenome, ex.: Maria Silva." };
    }
    if (!/^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/.test(limpo)) {
      return { ok: false, campo: "nome", erro: "O nome deve conter apenas letras, espaços, hífen ou apóstrofo." };
    }
    var partes = limpo.split(" ").filter(function (p) { return !PARTICULAS[p.toLowerCase()]; });
    if (partes.length < 2) {
      return { ok: false, campo: "nome", erro: "Informe também o sobrenome, ex.: Maria Silva." };
    }
    var curta = partes.some(function (p) { return p.replace(/['-]/g, "").length < 2; });
    if (curta) {
      return { ok: false, campo: "nome", erro: "Confira o nome: cada parte precisa de pelo menos 2 letras." };
    }
    if (/(.)\1{3,}/i.test(limpo.replace(/\s/g, ""))) {
      return { ok: false, campo: "nome", erro: "Confira o nome digitado, parece haver letras repetidas demais." };
    }
    return { ok: true, valor: limpo };
  }

  /* DDDs em uso no Brasil (faixas oficiais da Anatel, resumidas). */
  var DDDS_VALIDOS = {};
  [11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,
   41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,
   71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99
  ].forEach(function (ddd) { DDDS_VALIDOS[ddd] = true; });

  function validarTelefoneBR(telefone) {
    var digitos = String(telefone || "").replace(/\D/g, "");
    if ((digitos.length === 13 || digitos.length === 12) && digitos.indexOf("55") === 0) digitos = digitos.slice(2); // +55
    if (digitos.length < 10 || digitos.length > 11) {
      return { ok: false, campo: "telefone", erro: "Informe um telefone válido com DDD, ex.: (35) 99999-0000." };
    }
    var ddd = digitos.slice(0, 2);
    if (!DDDS_VALIDOS[ddd]) {
      return { ok: false, campo: "telefone", erro: "O DDD " + ddd + " não existe. Confira o número, ex.: (35) 99999-0000." };
    }
    var resto = digitos.slice(2);
    if (digitos.length === 11) {
      if (resto[0] !== "9") {
        return { ok: false, campo: "telefone", erro: "Celular com 11 dígitos deve começar com 9 depois do DDD." };
      }
      if (!/[6-9]/.test(resto[1])) {
        return { ok: false, campo: "telefone", erro: "Confira o celular: depois do 9, o número começa entre 6 e 9." };
      }
    } else if (!/[2-5]/.test(resto[0])) {
      return { ok: false, campo: "telefone", erro: "Telefone fixo começa com dígito de 2 a 5 depois do DDD. Para celular, informe os 11 dígitos." };
    }
    if (/^(\d)\1+$/.test(resto)) {
      return { ok: false, campo: "telefone", erro: "Confira o telefone: os dígitos estão todos repetidos." };
    }
    var corte = resto.length - 4;
    return { ok: true, valor: "(" + ddd + ") " + resto.slice(0, corte) + "-" + resto.slice(corte) };
  }

  /* Valida os dois campos de uma vez; devolve o primeiro erro com o
     campo culpado, para a interface marcar aria-invalid e focar nele. */
  function validarDadosPaciente(dados) {
    dados = dados || {};
    var nome = validarNomeCompleto(dados.nome);
    if (!nome.ok) return nome;
    var telefone = validarTelefoneBR(dados.telefone);
    if (!telefone.ok) return telefone;
    return { ok: true, nome: nome.valor, telefone: telefone.valor };
  }

  var api = {
    VERSAO_SCHEMA: VERSAO_SCHEMA,
    CHAVE: CHAVE,
    CHAVE_BACKUP: CHAVE_BACKUP,
    CHAVE_LEGADA: CHAVE_LEGADA,
    LIMITE_AGENDAMENTOS: LIMITE_AGENDAMENTOS,
    sanitizarAgendamento: sanitizarAgendamento,
    sanitizarLista: sanitizarLista,
    interpretar: interpretar,
    carregar: carregar,
    salvar: salvar,
    ehErroQuota: ehErroQuota,
    validarNomeCompleto: validarNomeCompleto,
    validarTelefoneBR: validarTelefoneBR,
    validarDadosPaciente: validarDadosPaciente,
  };

  global.SerenaCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
