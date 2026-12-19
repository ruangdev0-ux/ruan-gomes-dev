/*
 * Farol Prospecção — núcleo de domínio (js/core.js)
 *
 * Script clássico de propósito: funciona abrindo o index.html direto do
 * disco (file://), sem servidor, sem bundler e sem ES modules.
 * No navegador expõe `window.FarolCore`; no Node (testes) usa module.exports.
 * Nenhuma função daqui toca no DOM: tudo é puro e testável isolado.
 */
(function (global) {
  "use strict";

  /* ------------------------------------------------------------------ *
   * Catálogos do domínio
   * ------------------------------------------------------------------ */

  var STATUS = [
    ["novo", "Novo"],
    ["contatado", "Contatado"],
    ["respondeu", "Respondeu"],
    ["reuniao", "Reunião marcada"],
    ["descartado", "Descartado"]
  ];

  /* Sinal observado -> [rótulo legível, peso na nota de prioridade] */
  var SINAIS = {
    "sem-site": ["Sem site próprio", 38],
    "site-antigo": ["Site antigo / difícil no celular", 30],
    "instagram-ativo": ["Instagram ativo, sem catálogo", 26],
    "indicacao": ["Indicação de conhecido", 34]
  };

  /* Cadência de retorno do fluxo: hoje ou em 2, 4 ou 7 dias. */
  var RETORNOS = [0, 2, 4, 7];

  var LIMITES = {
    empresa: { min: 2, max: 80 },
    segmento: { min: 2, max: 40 },
    cidade: { max: 60 },
    contato: { max: 80 },
    mensagem: { min: 20, max: 1000 }
  };

  function rotuloStatus(status) {
    for (var i = 0; i < STATUS.length; i++) {
      if (STATUS[i][0] === status) return STATUS[i][1];
    }
    return String(status || "");
  }

  function statusValido(status) {
    return STATUS.some(function (s) { return s[0] === status; });
  }

  function sinalValido(sinal) {
    return Object.prototype.hasOwnProperty.call(SINAIS, sinal);
  }

  /* Escapa texto do usuário antes de interpolar em HTML (anti-XSS). */
  function escapar(valor) {
    return String(valor == null ? "" : valor).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function texto(valor) {
    return String(valor == null ? "" : valor).trim();
  }

  /* ------------------------------------------------------------------ *
   * Nota de prioridade (0–100) e ordenação da lista do dia
   * ------------------------------------------------------------------ */

  function nota(p) {
    if (!p || p.status === "descartado") return 5;
    var n = 30 + (sinalValido(p.sinais) ? SINAIS[p.sinais][1] : 10);
    if (p.status === "respondeu") n += 18;
    if (p.status === "reuniao") n += 10;
    if (Number(p.retornoEm) <= 0) n += 8;
    return Math.max(0, Math.min(100, n));
  }

  /* Faixa visual da nota: alta / media / baixa (hierarquia do card). */
  function faixaNota(n) {
    if (n >= 75) return "alta";
    if (n >= 55) return "media";
    return "baixa";
  }

  function retornoHoje(p) {
    return Number(p && p.retornoEm) <= 0 && p.status !== "descartado";
  }

  /*
   * Ordem da lista do dia:
   * 1) quem vence retorno hoje vem primeiro;
   * 2) dentro do grupo, maior nota primeiro;
   * 3) desempate pelo retorno mais próximo e depois pelo nome
   *    (ordenação estável e previsível, sem "pular" a cada render).
   */
  function ordenar(lista) {
    return (lista || []).slice().sort(function (a, b) {
      var grupo = (retornoHoje(a) ? 0 : 1) - (retornoHoje(b) ? 0 : 1);
      if (grupo !== 0) return grupo;
      var porNota = nota(b) - nota(a);
      if (porNota !== 0) return porNota;
      var porRetorno = Number(a.retornoEm) - Number(b.retornoEm);
      if (porRetorno !== 0) return porRetorno;
      return texto(a.empresa).localeCompare(texto(b.empresa), "pt-BR");
    });
  }

  function filtrar(lista, opcoes) {
    var o = opcoes || {};
    var busca = texto(o.busca).toLowerCase();
    var status = o.status || "";
    var segmento = o.segmento || "";
    return ordenar((lista || []).filter(function (p) {
      if (status === "retorno" && !retornoHoje(p)) return false;
      if (status && status !== "retorno" && p.status !== status) return false;
      if (segmento && p.segmento !== segmento) return false;
      if (!busca) return true;
      var alvo = [p.empresa, p.segmento, p.cidade, p.contato].join(" ").toLowerCase();
      return alvo.indexOf(busca) !== -1;
    }));
  }

  /* ------------------------------------------------------------------ *
   * Validação (contato e mensagem inclusos, sem quebrar dados antigos:
   * contato é opcional — prospecto salvo antes desta versão continua válido)
   * ------------------------------------------------------------------ */

  /*
   * Contato opcional. Aceita os três formatos reais de abordagem manual:
   * e-mail, telefone/WhatsApp (8 a 15 dígitos, com ou sem máscara/DDI)
   * ou @ do Instagram. Vazio é válido; preenchido e inválido, não.
   */
  function validarContato(contato) {
    var c = texto(contato);
    if (!c) return "";
    if (c.length > LIMITES.contato.max) {
      return "O contato passou de " + LIMITES.contato.max + " caracteres.";
    }
    if (c.charAt(0) === "@") {
      return /^@[A-Za-z0-9._]{2,30}$/.test(c)
        ? ""
        : "Confira o @ do Instagram: use letras, números, ponto ou underline.";
    }
    if (c.indexOf("@") !== -1) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c)
        ? ""
        : "Confira o e-mail do contato.";
    }
    var digitos = c.replace(/\D/g, "");
    if (/^[+()\-.\s\d]+$/.test(c) && digitos.length >= 8 && digitos.length <= 15) return "";
    return "Confira o contato: use telefone/WhatsApp, e-mail ou @ do Instagram.";
  }

  function validar(p) {
    p = p || {};
    var empresa = texto(p.empresa);
    var segmento = texto(p.segmento);
    if (!empresa) return "Informe a empresa.";
    if (empresa.length < LIMITES.empresa.min) return "O nome da empresa está muito curto.";
    if (empresa.length > LIMITES.empresa.max) {
      return "O nome da empresa passou de " + LIMITES.empresa.max + " caracteres.";
    }
    if (!segmento) return "Informe o segmento.";
    if (segmento.length > LIMITES.segmento.max) {
      return "O segmento passou de " + LIMITES.segmento.max + " caracteres.";
    }
    if (texto(p.cidade).length > LIMITES.cidade.max) {
      return "A cidade passou de " + LIMITES.cidade.max + " caracteres.";
    }
    if (!statusValido(p.status)) return "Escolha um status válido.";
    if (p.sinais != null && p.sinais !== "" && !sinalValido(p.sinais)) {
      return "Escolha um sinal observado válido.";
    }
    if (p.retornoEm != null && RETORNOS.indexOf(Number(p.retornoEm)) === -1) {
      return "O retorno precisa ser hoje ou em 2, 4 ou 7 dias.";
    }
    return validarContato(p.contato);
  }

  /*
   * Mensagem pronta: antes de copiar/marcar enviado, garante que há texto
   * de verdade (nem vazio, nem placeholder esquecido, nem gigante).
   */
  function validarMensagem(mensagem) {
    var m = texto(mensagem);
    if (!m) return "A mensagem está vazia. Gere de novo ou escreva o texto antes de copiar.";
    if (m.length < LIMITES.mensagem.min) {
      return "A mensagem está muito curta para uma abordagem. Revise o texto.";
    }
    if (m.length > LIMITES.mensagem.max) {
      return "A mensagem passou de " + LIMITES.mensagem.max + " caracteres. Encurte antes de enviar.";
    }
    if (/\{[a-zA-Z_]+\}|\[[A-Z_]{3,}\]/.test(m)) {
      return "A mensagem ainda tem um trecho para preencher (entre chaves/colchetes). Revise antes de copiar.";
    }
    return "";
  }

  /* ------------------------------------------------------------------ *
   * Mensagem pronta e CSV
   * ------------------------------------------------------------------ */

  function mensagemPara(p) {
    p = p || {};
    var ganchos = {
      "sem-site": "vi que vocês ainda não têm um site próprio para apresentar o trabalho e receber pedidos",
      "site-antigo": "vi que o site de vocês está difícil de usar no celular, e é por lá que a maioria dos clientes chega",
      "instagram-ativo": "vi o Instagram de vocês bem ativo, mas sem um catálogo organizado para o cliente pedir",
      "indicacao": "me indicaram vocês como referência no segmento"
    };
    var gancho = ganchos[p.sinais] || "conheci o trabalho de vocês";
    var segmento = texto(p.segmento).toLowerCase() || "empresas como a de vocês";
    var cidade = texto(p.cidade) || "sua cidade";
    var empresa = texto(p.empresa) || "sua empresa";
    return "Olá, tudo bem? Sou o Ruan, trabalho com sites e soluções web para empresas. " +
      "Pesquisando " + segmento + " em " + cidade + ", " + gancho + ".\n\n" +
      "Posso te mostrar em 2 minutos como a " + empresa + " ficaria com uma página " +
      "profissional e pedidos chegando direto no WhatsApp? Sem compromisso.";
  }

  function paraCSV(lista) {
    function celula(v) {
      return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    }
    var linhas = ["empresa;segmento;cidade;contato;status;nota;retorno_em_dias;sinal"];
    (lista || []).forEach(function (p) {
      linhas.push([
        p.empresa, p.segmento, p.cidade, p.contato || "", rotuloStatus(p.status),
        nota(p), p.retornoEm, sinalValido(p.sinais) ? SINAIS[p.sinais][0] : p.sinais
      ].map(celula).join(";"));
    });
    return linhas.join("\n");
  }

  /* ------------------------------------------------------------------ *
   * Dados de exemplo (fictícios, declarados na interface)
   * ------------------------------------------------------------------ */

  function exemplos() {
    return [
      { id: "p1", empresa: "Padaria Trigo Real", segmento: "Alimentação", cidade: "Passos/MG", contato: "@padariatrigo.real", status: "novo", retornoEm: 0, sinais: "sem-site" },
      { id: "p2", empresa: "Clínica Sorriso Pleno", segmento: "Clínica", cidade: "Passos/MG", contato: "(35) 99999-0102", status: "respondeu", retornoEm: 0, sinais: "site-antigo" },
      { id: "p3", empresa: "Loja Vest Bem", segmento: "Varejo", cidade: "Franca/SP", contato: "@lojavestbem", status: "contatado", retornoEm: 2, sinais: "instagram-ativo" },
      { id: "p4", empresa: "Oficina do Zé", segmento: "Automotivo", cidade: "Passos/MG", contato: "", status: "novo", retornoEm: 4, sinais: "sem-site" },
      { id: "p5", empresa: "Imobiliária Horizonte", segmento: "Imobiliária", cidade: "Ribeirão Preto/SP", contato: "contato@horizonte.example", status: "reuniao", retornoEm: 1, sinais: "indicacao" },
      { id: "p6", empresa: "Salão Bela Forma", segmento: "Beleza", cidade: "Passos/MG", contato: "@salaobelaforma", status: "contatado", retornoEm: 0, sinais: "instagram-ativo" },
      { id: "p7", empresa: "Mercado Bom Preço", segmento: "Mercado", cidade: "São Sebastião do Paraíso/MG", contato: "", status: "novo", retornoEm: 7, sinais: "site-antigo" },
      { id: "p8", empresa: "Academia Corpo Livre", segmento: "Academia", cidade: "Passos/MG", contato: "", status: "descartado", retornoEm: 7, sinais: "sem-site" }
    ];
  }

  /* ------------------------------------------------------------------ *
   * Persistência versionada
   *
   * v1 (legado): chave "farol-prospeccao-v1" com o array puro.
   * v2 (atual):  chave "farol-prospeccao-v2" com envelope
   *              { versao: 2, salvoEm: ISO, dados: [...] }
   *              + cópia de segurança em "farol-prospeccao-v2-backup"
   *              (o último estado bom antes da gravação atual).
   *
   * Leitura nunca lança: JSON corrompido cai para o backup, depois para
   * a migração do v1, depois para os exemplos — e o motivo volta em
   * `origem` para a interface avisar sem travar.
   * ------------------------------------------------------------------ */

  var CHAVES = {
    atual: "farol-prospeccao-v2",
    backup: "farol-prospeccao-v2-backup",
    legado: "farol-prospeccao-v1"
  };
  var VERSAO = 2;

  /* Normaliza um registro vindo do disco: coage tipos, corta excessos e
   * descarta o que não tem conserto (sem empresa/segmento). Retorna null
   * para registro irrecuperável. */
  function sanitizarProspecto(bruto, indice) {
    if (!bruto || typeof bruto !== "object") return null;
    var empresa = texto(bruto.empresa).slice(0, LIMITES.empresa.max);
    var segmento = texto(bruto.segmento).slice(0, LIMITES.segmento.max);
    if (!empresa || !segmento) return null;
    var retorno = Number(bruto.retornoEm);
    if (!isFinite(retorno) || retorno < 0) retorno = 0;
    return {
      id: texto(bruto.id) || "p-recuperado-" + (indice || 0),
      empresa: empresa,
      segmento: segmento,
      cidade: texto(bruto.cidade).slice(0, LIMITES.cidade.max),
      contato: texto(bruto.contato).slice(0, LIMITES.contato.max),
      status: statusValido(bruto.status) ? bruto.status : "novo",
      /* retornoEm fora da cadência (ex.: adiado +2) é legítimo: mantém. */
      retornoEm: Math.round(retorno),
      sinais: sinalValido(bruto.sinais) ? bruto.sinais : "sem-site"
    };
  }

  function sanitizarLista(bruta) {
    if (!Array.isArray(bruta)) return null;
    var vistos = {};
    var limpa = [];
    bruta.forEach(function (item, i) {
      var p = sanitizarProspecto(item, i);
      if (!p) return;
      if (vistos[p.id]) p.id = p.id + "-" + i; /* id duplicado ganha sufixo */
      vistos[p.id] = true;
      limpa.push(p);
    });
    return limpa;
  }

  function serializar(lista, agora) {
    return JSON.stringify({
      versao: VERSAO,
      salvoEm: (agora || new Date()).toISOString(),
      dados: sanitizarLista(lista) || []
    });
  }

  /*
   * Interpreta o conteúdo bruto de uma chave.
   * Aceita envelope v2 e array puro v1 (migração transparente).
   * Retorna { lista, versao } ou null se estiver corrompido/irreconhecível.
   */
  function desserializar(bruto) {
    if (bruto == null || bruto === "") return null;
    var parsed;
    try { parsed = JSON.parse(bruto); } catch (e) { return null; }
    if (Array.isArray(parsed)) {
      var migrada = sanitizarLista(parsed);
      return migrada ? { lista: migrada, versao: 1 } : null;
    }
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.dados)) {
      var lista = sanitizarLista(parsed.dados);
      return lista ? { lista: lista, versao: Number(parsed.versao) || VERSAO } : null;
    }
    return null;
  }

  /*
   * Carrega do storage (qualquer objeto com getItem/setItem, o que torna
   * a função testável sem navegador). Nunca lança.
   * Retorna { lista, origem } onde origem é:
   * "atual" | "backup" | "legado" | "exemplos"
   */
  function carregar(storage) {
    function ler(chave) {
      try { return storage.getItem(chave); } catch (e) { return null; }
    }
    var atual = desserializar(ler(CHAVES.atual));
    if (atual) return { lista: atual.lista, origem: "atual" };
    var backup = desserializar(ler(CHAVES.backup));
    if (backup) return { lista: backup.lista, origem: "backup" };
    var legado = desserializar(ler(CHAVES.legado));
    if (legado) return { lista: legado.lista, origem: "legado" };
    return { lista: exemplos(), origem: "exemplos" };
  }

  function erroDeQuota(e) {
    return !!e && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      e.code === 22 || e.code === 1014);
  }

  /*
   * Salva com backup do estado anterior. Nunca lança.
   * - Antes de gravar, copia o conteúdo atual válido para a chave de backup.
   * - Se estourar a quota, tenta de novo sem o backup (libera espaço) e,
   *   se ainda assim falhar, devolve { ok:false, motivo:"quota" } para a
   *   interface avisar que a alteração ficou só na memória.
   * Retorna { ok: boolean, motivo?: "quota" | "indisponivel" }
   */
  function salvar(storage, lista) {
    var payload = serializar(lista);
    try {
      var anterior = null;
      try { anterior = storage.getItem(CHAVES.atual); } catch (e) { /* segue sem backup */ }
      if (anterior && desserializar(anterior)) {
        try { storage.setItem(CHAVES.backup, anterior); } catch (e) { /* backup é best-effort */ }
      }
      storage.setItem(CHAVES.atual, payload);
      return { ok: true };
    } catch (e) {
      if (!erroDeQuota(e)) return { ok: false, motivo: "indisponivel" };
      try {
        storage.removeItem(CHAVES.backup);
        storage.setItem(CHAVES.atual, payload);
        return { ok: true, motivo: "sem-backup" };
      } catch (e2) {
        return { ok: false, motivo: erroDeQuota(e2) ? "quota" : "indisponivel" };
      }
    }
  }

  var api = {
    STATUS: STATUS,
    SINAIS: SINAIS,
    RETORNOS: RETORNOS,
    LIMITES: LIMITES,
    CHAVES: CHAVES,
    VERSAO: VERSAO,
    rotuloStatus: rotuloStatus,
    statusValido: statusValido,
    sinalValido: sinalValido,
    escapar: escapar,
    nota: nota,
    faixaNota: faixaNota,
    retornoHoje: retornoHoje,
    ordenar: ordenar,
    filtrar: filtrar,
    validar: validar,
    validarContato: validarContato,
    validarMensagem: validarMensagem,
    mensagemPara: mensagemPara,
    paraCSV: paraCSV,
    exemplos: exemplos,
    sanitizarProspecto: sanitizarProspecto,
    sanitizarLista: sanitizarLista,
    serializar: serializar,
    desserializar: desserializar,
    carregar: carregar,
    salvar: salvar,
    erroDeQuota: erroDeQuota
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.FarolCore = api;
})(typeof window !== "undefined" ? window : globalThis);
