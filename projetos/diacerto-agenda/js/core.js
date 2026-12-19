"use strict";
/*
 * DiaCerto Agenda — núcleo (js/core.js)
 *
 * Camada clássica, sem ES modules: funciona abrindo o index.html via
 * file:// e também é carregável no Node (module.exports) para testes.
 * Responsabilidades:
 *   1. Persistência segura e versionada no localStorage, com backup da
 *      última versão boa, recuperação de dado corrompido e tratamento
 *      de cota cheia (quota) sem derrubar a tela.
 *   2. Validação robusta complementar (a validação simples continua em
 *      app.js; aqui entram formato real de data/hora, limites de tamanho
 *      e erros por campo para acessibilidade).
 *   3. Normalização de texto para busca sem acento/caixa.
 *
 * Formato salvo (versão 2):
 *   { versao: 2, salvoEm: "ISO", itens: [ ... ] }
 * A versão 1 era só o array de itens; ela é migrada na leitura.
 */
(function (global) {
  var VERSAO_ATUAL = 2;
  var STATUS_VALIDOS = ["confirmado", "aguardando", "falta", "retorno"];
  var LIMITES = { nome: 80, servico: 80, obs: 300 };

  /* ---------- texto ---------- */

  function normalizarTexto(s) {
    return String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function textoLimpo(s, max) {
    return String(s == null ? "" : s).trim().slice(0, max);
  }

  /* ---------- validação ---------- */

  function dataValida(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return false;
    var p = iso.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    // Round-trip: rejeita 2026-02-30, 2026-13-01 etc.
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }

  function horaValida(hora) {
    if (!/^\d{2}:\d{2}$/.test(hora || "")) return false;
    var p = hora.split(":").map(Number);
    return p[0] >= 0 && p[0] <= 23 && p[1] >= 0 && p[1] <= 59;
  }

  /*
   * Validação completa: devolve erros por campo (para aria-invalid /
   * aria-describedby) e uma mensagem única resumida.
   * Retorna { ok, erros: { campo: mensagem }, mensagem }.
   */
  function validarCompleto(c) {
    c = c || {};
    var erros = {};
    var nome = String(c.nome || "").trim();
    if (!nome) erros.nome = "Informe o nome para salvar o compromisso.";
    else if (nome.length < 2) erros.nome = "O nome precisa de pelo menos 2 letras.";
    else if (nome.length > LIMITES.nome) erros.nome = "O nome pode ter no máximo " + LIMITES.nome + " caracteres.";

    if (!c.data) erros.data = "Escolha a data do compromisso.";
    else if (!dataValida(c.data)) erros.data = "Essa data não existe. Confira o dia e o mês.";

    if (!c.hora) erros.hora = "Escolha o horário do compromisso.";
    else if (!horaValida(c.hora)) erros.hora = "Horário inválido. Use o formato HH:MM.";

    if (STATUS_VALIDOS.indexOf(c.status) === -1) erros.status = "Escolha um status válido.";
    if (String(c.servico || "").length > LIMITES.servico)
      erros.servico = "O serviço pode ter no máximo " + LIMITES.servico + " caracteres.";
    if (String(c.obs || "").length > LIMITES.obs)
      erros.obs = "A observação pode ter no máximo " + LIMITES.obs + " caracteres.";

    var campos = Object.keys(erros);
    return {
      ok: campos.length === 0,
      erros: erros,
      mensagem: campos.length ? erros[campos[0]] : null,
    };
  }

  /* ---------- saneamento de itens vindos do armazenamento ---------- */

  function sanearItem(i) {
    if (!i || typeof i !== "object") return null;
    var item = {
      id: String(i.id || ""),
      nome: textoLimpo(i.nome, LIMITES.nome),
      servico: textoLimpo(i.servico, LIMITES.servico),
      data: String(i.data || ""),
      hora: String(i.hora || ""),
      status: String(i.status || ""),
      obs: textoLimpo(i.obs, LIMITES.obs),
    };
    if (!item.id || !item.nome) return null;
    if (!dataValida(item.data) || !horaValida(item.hora)) return null;
    if (STATUS_VALIDOS.indexOf(item.status) === -1) return null;
    return item;
  }

  function sanearItens(lista) {
    if (!Array.isArray(lista)) return null;
    var vistos = {};
    var saida = [];
    for (var k = 0; k < lista.length; k++) {
      var item = sanearItem(lista[k]);
      if (!item || vistos[item.id]) continue; // descarta inválido e id duplicado
      vistos[item.id] = true;
      saida.push(item);
    }
    return saida;
  }

  /* ---------- persistência versionada com backup/recuperação ---------- */

  function chaveBackup(chave) { return chave + ":backup"; }

  function serializar(itens, agora) {
    return JSON.stringify({
      versao: VERSAO_ATUAL,
      salvoEm: (agora || new Date()).toISOString(),
      itens: itens,
    });
  }

  /*
   * Interpreta o texto salvo. Aceita o envelope v2 e o array puro da v1
   * (migração). Devolve { itens, versao } ou null se estiver corrompido.
   */
  function interpretar(texto) {
    if (typeof texto !== "string" || !texto) return null;
    var dados;
    try { dados = JSON.parse(texto); } catch (e) { return null; }
    if (Array.isArray(dados)) {
      var migrados = sanearItens(dados);
      return migrados ? { itens: migrados, versao: 1 } : null;
    }
    if (dados && typeof dados === "object" && Array.isArray(dados.itens)) {
      var itens = sanearItens(dados.itens);
      return itens ? { itens: itens, versao: Number(dados.versao) || VERSAO_ATUAL } : null;
    }
    return null;
  }

  function lerBruto(storage, chave) {
    try { return storage.getItem(chave); } catch (e) { return null; }
  }

  /*
   * Carrega os itens com recuperação em camadas:
   *   1. chave principal -> 2. backup -> 3. itens de exemplo (seed).
   * Retorna { itens, origem: "principal"|"backup"|"exemplos",
   *           recuperado: bool, migrado: bool }.
   * "recuperado" indica que o dado principal estava corrompido/ausente
   * de forma inesperada e a tela deve avisar a pessoa.
   */
  function carregar(storage, chave, seed) {
    var principal = interpretar(lerBruto(storage, chave));
    if (principal) {
      return { itens: principal.itens, origem: "principal", recuperado: false, migrado: principal.versao < VERSAO_ATUAL };
    }
    var backup = interpretar(lerBruto(storage, chaveBackup(chave)));
    if (backup) {
      return { itens: backup.itens, origem: "backup", recuperado: true, migrado: backup.versao < VERSAO_ATUAL };
    }
    var exemplos = typeof seed === "function" ? seed() : seed;
    var haviaAlgo = lerBruto(storage, chave) !== null || lerBruto(storage, chaveBackup(chave)) !== null;
    return { itens: sanearItens(exemplos) || [], origem: "exemplos", recuperado: haviaAlgo, migrado: false };
  }

  function ehErroDeCota(e) {
    return !!e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" || e.code === 22 || e.code === 1014);
  }

  /*
   * Salva com backup da última versão boa:
   *   - antes de sobrescrever, copia o conteúdo atual válido p/ backup;
   *   - se a cota estourar, apaga o backup e tenta de novo (a agenda
   *     atual vale mais que o backup);
   *   - nunca lança exceção: devolve { ok, erro: null|"quota"|"indisponivel" }.
   */
  function salvar(storage, chave, itens, agora) {
    var texto = serializar(sanearItens(itens) || [], agora);
    try {
      var atual = lerBruto(storage, chave);
      if (atual && interpretar(atual)) {
        try { storage.setItem(chaveBackup(chave), atual); } catch (e) { /* backup é best-effort */ }
      }
      storage.setItem(chave, texto);
      return { ok: true, erro: null };
    } catch (e) {
      if (ehErroDeCota(e)) {
        try {
          storage.removeItem(chaveBackup(chave));
          storage.setItem(chave, texto);
          return { ok: true, erro: null, semBackup: true };
        } catch (e2) {
          return { ok: false, erro: ehErroDeCota(e2) ? "quota" : "indisponivel" };
        }
      }
      return { ok: false, erro: "indisponivel" };
    }
  }

  var api = {
    VERSAO_ATUAL: VERSAO_ATUAL,
    STATUS_VALIDOS: STATUS_VALIDOS,
    LIMITES: LIMITES,
    normalizarTexto: normalizarTexto,
    dataValida: dataValida,
    horaValida: horaValida,
    validarCompleto: validarCompleto,
    sanearItem: sanearItem,
    sanearItens: sanearItens,
    serializar: serializar,
    interpretar: interpretar,
    carregar: carregar,
    salvar: salvar,
    chaveBackup: chaveBackup,
  };

  global.DiaCertoCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
