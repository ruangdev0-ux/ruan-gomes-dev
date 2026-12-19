/*
 * FechaCerto CRM — núcleo (js/core.js)
 * ---------------------------------------------------------------
 * Regras de negócio puras, sem DOM: etapas, validação, indicadores,
 * filtros, movimentação, CSV e persistência versionada.
 *
 * Script clássico de propósito (sem ES modules): o projeto precisa
 * abrir direto do disco (file://), onde `type="module"` é bloqueado
 * por CORS. No navegador expõe `window.FechaCerto.core`; no Node
 * exporta via CommonJS para os testes unitários.
 */
(function (global) {
  "use strict";

  /* ---------------- Constantes do domínio ---------------- */

  var ETAPAS = [
    ["novo", "Novo"],
    ["contato", "Em contato"],
    ["proposta", "Proposta"],
    ["fechado", "Fechado"],
    ["perdido", "Perdido"]
  ];

  var ORIGENS = ["Instagram", "Indicação", "Google", "WhatsApp", "Site"];

  var LIMITES = {
    nomeMin: 2,
    nomeMax: 80,
    empresaMin: 2,
    empresaMax: 100,
    segmentoMax: 60,
    acaoMax: 120,
    contatoMax: 80,
    valorMax: 10000000 // R$ 10 milhões: teto sanidade contra digitação errada
  };

  function rotuloEtapa(etapa) {
    for (var i = 0; i < ETAPAS.length; i++) {
      if (ETAPAS[i][0] === etapa) return ETAPAS[i][1];
    }
    return String(etapa || "");
  }

  function etapaValida(etapa) {
    return ETAPAS.some(function (e) { return e[0] === etapa; });
  }

  /* ---------------- Formatação e escape ---------------- */

  function dinheiro(valor) {
    var n = Number(valor);
    if (!isFinite(n)) n = 0;
    return n.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0
    });
  }

  function escapar(texto) {
    return String(texto == null ? "" : texto).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function normalizarTexto(texto) {
    return String(texto == null ? "" : texto).replace(/\s+/g, " ").trim();
  }

  function semAcento(texto) {
    return String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function iniciais(nome) {
    var partes = normalizarTexto(nome).split(" ").filter(Boolean);
    if (!partes.length) return "?";
    var primeira = partes[0][0] || "";
    var ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
    return (primeira + ultima).toUpperCase();
  }

  /* ---------------- Parsing robusto de valor ----------------
   * Aceita número, "2500", "2500.50", "2.500", "2.500,00",
   * "R$ 2.500,00". Rejeita vazio, texto, negativo, infinito e
   * valores acima do teto. Retorna { ok, valor, erro }.          */

  function analisarValor(entrada) {
    if (entrada === "" || entrada === null || entrada === undefined) {
      return { ok: false, valor: NaN, erro: "Informe o valor estimado." };
    }
    var numero;
    if (typeof entrada === "number") {
      numero = entrada;
    } else {
      var texto = String(entrada).trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
      if (!texto) return { ok: false, valor: NaN, erro: "Informe o valor estimado." };
      if (/^-/.test(texto)) {
        return { ok: false, valor: NaN, erro: "O valor estimado não pode ser negativo." };
      }
      // Formato brasileiro: ponto = milhar, vírgula = decimal.
      if (texto.indexOf(",") !== -1) {
        texto = texto.replace(/\./g, "").replace(",", ".");
      } else if (/^\d{1,3}(\.\d{3})+$/.test(texto)) {
        texto = texto.replace(/\./g, ""); // "2.500" é milhar, não decimal
      }
      if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
        return { ok: false, valor: NaN, erro: "Informe um valor estimado válido, como 2500 ou 2.500,00." };
      }
      numero = Number(texto);
    }
    if (!isFinite(numero) || isNaN(numero)) {
      return { ok: false, valor: NaN, erro: "Informe um valor estimado válido, como 2500 ou 2.500,00." };
    }
    if (numero < 0) {
      return { ok: false, valor: NaN, erro: "O valor estimado não pode ser negativo." };
    }
    if (numero > LIMITES.valorMax) {
      return {
        ok: false,
        valor: NaN,
        erro: "Valor acima do teto de " + dinheiro(LIMITES.valorMax) + ". Confira se não sobrou um zero."
      };
    }
    return { ok: true, valor: Math.round(numero * 100) / 100, erro: "" };
  }

  /* ---------------- Validação de contato ----------------
   * Opcional, mas se preenchido precisa ser e-mail válido ou
   * telefone brasileiro plausível (DDD + 8/9 dígitos, com ou
   * sem +55, máscara livre). Retorna { ok, tipo, erro }.        */

  function analisarContato(entrada) {
    var texto = normalizarTexto(entrada);
    if (!texto) return { ok: true, tipo: "", valor: "", erro: "" };
    if (texto.length > LIMITES.contatoMax) {
      return { ok: false, tipo: "", valor: texto, erro: "Contato muito longo (máximo de " + LIMITES.contatoMax + " caracteres)." };
    }
    if (texto.indexOf("@") !== -1) {
      var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(texto);
      return emailOk
        ? { ok: true, tipo: "email", valor: texto.toLowerCase(), erro: "" }
        : { ok: false, tipo: "", valor: texto, erro: "E-mail de contato inválido. Confira o @ e o domínio." };
    }
    var digitos = texto.replace(/\D/g, "");
    if (digitos.length === 13 && digitos.indexOf("55") === 0) digitos = digitos.slice(2);
    if (digitos.length === 12 && digitos.indexOf("55") === 0) digitos = digitos.slice(2);
    var telefoneOk =
      (digitos.length === 10 || digitos.length === 11) &&
      /^[1-9][0-9]/.test(digitos) && // DDD não começa com zero
      (digitos.length === 10 || digitos[2] === "9"); // celular tem 9 na frente
    return telefoneOk
      ? { ok: true, tipo: "telefone", valor: texto, erro: "" }
      : {
          ok: false,
          tipo: "",
          valor: texto,
          erro: "Contato inválido: informe um e-mail ou telefone com DDD, como (35) 99999-0000."
        };
  }

  /* ---------------- Validação completa do interessado ----------------
   * Retorna { ok, erros: {campo: msg}, primeiroErro, dados } com os
   * dados já normalizados. `validarLead` mantém a assinatura antiga
   * (string de erro ou "") para não quebrar quem já consumia.       */

  function validarInteressado(entrada) {
    var d = entrada || {};
    var erros = {};
    var nome = normalizarTexto(d.nome);
    var empresa = normalizarTexto(d.empresa);
    var segmento = normalizarTexto(d.segmento);
    var acao = normalizarTexto(d.acao);
    var origem = normalizarTexto(d.origem) || "Instagram";
    var valor = analisarValor(d.valor);
    var contato = analisarContato(d.contato);

    if (nome.length < LIMITES.nomeMin) erros.nome = "Informe o nome do interessado (pelo menos " + LIMITES.nomeMin + " letras).";
    else if (nome.length > LIMITES.nomeMax) erros.nome = "Nome muito longo (máximo de " + LIMITES.nomeMax + " caracteres).";

    if (empresa.length < LIMITES.empresaMin) erros.empresa = "Informe a empresa.";
    else if (empresa.length > LIMITES.empresaMax) erros.empresa = "Empresa muito longa (máximo de " + LIMITES.empresaMax + " caracteres).";

    if (segmento.length > LIMITES.segmentoMax) erros.segmento = "Segmento muito longo (máximo de " + LIMITES.segmentoMax + " caracteres).";
    if (acao.length > LIMITES.acaoMax) erros.acao = "Próxima ação muito longa (máximo de " + LIMITES.acaoMax + " caracteres).";
    if (!valor.ok) erros.valor = valor.erro;
    if (!contato.ok) erros.contato = contato.erro;
    if (ORIGENS.indexOf(origem) === -1) erros.origem = "Escolha uma origem válida.";
    if (!etapaValida(d.etapa)) erros.etapa = "Escolha uma etapa válida.";

    var campos = Object.keys(erros);
    return {
      ok: campos.length === 0,
      erros: erros,
      primeiroErro: campos.length ? erros[campos[0]] : "",
      dados: {
        id: d.id || "",
        nome: nome,
        empresa: empresa,
        segmento: segmento,
        valor: valor.ok ? valor.valor : 0,
        contato: contato.valor,
        origem: origem,
        etapa: etapaValida(d.etapa) ? d.etapa : "novo",
        acao: acao
      }
    };
  }

  function validarLead(d) {
    return validarInteressado(d).primeiroErro;
  }

  /* ---------------- Indicadores e filtros ---------------- */

  function indicadores(leads) {
    var lista = Array.isArray(leads) ? leads : [];
    var abertos = lista.filter(function (l) { return l.etapa !== "fechado" && l.etapa !== "perdido"; });
    var fechados = lista.filter(function (l) { return l.etapa === "fechado"; });
    var decididos = lista.filter(function (l) { return l.etapa === "fechado" || l.etapa === "perdido"; }).length;
    function soma(itens) {
      return itens.reduce(function (s, l) {
        var v = Number(l.valor);
        return s + (isFinite(v) ? v : 0);
      }, 0);
    }
    return {
      total: lista.length,
      abertos: abertos.length,
      valorAberto: soma(abertos),
      fechados: fechados.length,
      valorFechado: soma(fechados),
      conversao: decididos ? Math.round((fechados.length / decididos) * 100) : 0,
      propostas: lista.filter(function (l) { return l.etapa === "proposta"; }).length,
      porEtapa: ETAPAS.map(function (par) {
        var daEtapa = lista.filter(function (l) { return l.etapa === par[0]; });
        return { etapa: par[0], rotulo: par[1], quantidade: daEtapa.length, valor: soma(daEtapa) };
      })
    };
  }

  function filtrarLeads(leads, opcoes) {
    var o = opcoes || {};
    var busca = semAcento(normalizarTexto(o.busca));
    var etapa = o.etapa || "";
    var origem = o.origem || "";
    return (Array.isArray(leads) ? leads : []).filter(function (l) {
      if (etapa && l.etapa !== etapa) return false;
      if (origem && l.origem !== origem) return false;
      if (!busca) return true;
      var texto = semAcento([l.nome, l.empresa, l.segmento, l.contato, l.acao].join(" "));
      return texto.indexOf(busca) !== -1;
    });
  }

  function moverLead(leads, id, direcao) {
    var lead = (leads || []).find(function (x) { return x.id === id; });
    if (!lead) return null;
    var atual = ETAPAS.findIndex(function (e) { return e[0] === lead.etapa; });
    if (atual === -1) atual = 0;
    var destino = Math.min(ETAPAS.length - 1, Math.max(0, atual + (direcao < 0 ? -1 : 1) * Math.abs(direcao || 0)));
    // direcao 0 não move; passos maiores que 1 são respeitados com clamp.
    if (!direcao) destino = atual;
    lead.etapa = ETAPAS[destino][0];
    return lead;
  }

  function moverParaEtapa(leads, id, etapa) {
    if (!etapaValida(etapa)) return null;
    var lead = (leads || []).find(function (x) { return x.id === id; });
    if (!lead) return null;
    lead.etapa = etapa;
    return lead;
  }

  /* ---------------- CSV ----------------
   * Separador ";" e BOM (na exportação) para o Excel pt-BR abrir
   * sem quebrar acentos. Aspas duplicadas escapam o campo, e
   * prefixos perigosos (=, +, -, @) ganham apóstrofo contra
   * injeção de fórmula em planilha.                              */

  function celulaCSV(valor) {
    var texto = String(valor == null ? "" : valor);
    if (/^[=+\-@\t\r]/.test(texto)) texto = "'" + texto;
    return '"' + texto.replace(/"/g, '""') + '"';
  }

  function paraCSV(leads) {
    var linhas = ["nome;empresa;segmento;valor;contato;origem;etapa;proxima_acao"];
    (Array.isArray(leads) ? leads : []).forEach(function (l) {
      linhas.push(
        [l.nome, l.empresa, l.segmento, l.valor, l.contato || "", l.origem, rotuloEtapa(l.etapa), l.acao]
          .map(celulaCSV)
          .join(";")
      );
    });
    return linhas.join("\r\n");
  }

  /* ---------------- Dados de exemplo (fictícios) ---------------- */

  function exemplos() {
    return [
      { id: "l1", nome: "Marina Costa", empresa: "Studio Costa", segmento: "Beleza", valor: 1800, contato: "(35) 99999-0101", origem: "Instagram", etapa: "novo", acao: "Responder hoje" },
      { id: "l2", nome: "Carlos Prado", empresa: "Prado Arquitetura", segmento: "Arquitetura", valor: 5200, contato: "carlos@pradoarquitetura.exemplo", origem: "Indicação", etapa: "contato", acao: "Ligar amanhã às 10h" },
      { id: "l3", nome: "Carla Nunes", empresa: "Nunes Odontologia", segmento: "Clínica", valor: 4800, contato: "(35) 99999-0103", origem: "Google", etapa: "proposta", acao: "Cobrar retorno da proposta" },
      { id: "l4", nome: "Bruno Teixeira", empresa: "Teixeira Auto Peças", segmento: "Autopeças", valor: 2900, contato: "(35) 99999-0104", origem: "WhatsApp", etapa: "contato", acao: "Enviar demonstração" },
      { id: "l5", nome: "Joana Ribeiro", empresa: "Doce Ribeiro", segmento: "Alimentação", valor: 1500, contato: "joana@doceribeiro.exemplo", origem: "Instagram", etapa: "fechado", acao: "Iniciar implantação" },
      { id: "l6", nome: "Fábio Lemos", empresa: "Lemos Contabilidade", segmento: "Contabilidade", valor: 7700, contato: "(35) 99999-0106", origem: "Site", etapa: "proposta", acao: "Reunião sexta às 14h" },
      { id: "l7", nome: "Marina Alves", empresa: "Alves Pet", segmento: "Pet shop", valor: 9800, contato: "(35) 99999-0107", origem: "Indicação", etapa: "perdido", acao: "Retomar em 30 dias" },
      { id: "l8", nome: "Paulo Mendes", empresa: "Mendes Imóveis", segmento: "Imobiliária", valor: 6400, contato: "paulo@mendesimoveis.exemplo", origem: "Google", etapa: "novo", acao: "Qualificar orçamento" }
    ];
  }

  /* ---------------- Persistência versionada ----------------
   * Envelope v2: { versao, salvoEm, leads } em
   * "fechacerto-crm-v2". Antes de gravar, o conteúdo anterior
   * íntegro vira backup ("...-v2-backup"). Leitura tolerante:
   *   1. envelope v2 válido;
   *   2. backup v2 (se o principal corrompeu);
   *   3. array v1 legado ("fechacerto-crm-v1"), migrado;
   *   4. exemplos fictícios.
   * Cada lead lido é sanitizado; inválidos são descartados e ids
   * duplicados/ausentes são regenerados. Gravação devolve status
   * em vez de lançar: quota cheia não pode derrubar a interface. */

  var CHAVE = "fechacerto-crm-v2";
  var CHAVE_BACKUP = "fechacerto-crm-v2-backup";
  var CHAVE_LEGADA = "fechacerto-crm-v1";
  var VERSAO = 2;

  function gerarId() {
    return "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function sanitizarLead(bruto, idsUsados) {
    if (!bruto || typeof bruto !== "object") return null;
    var resultado = validarInteressado({
      id: bruto.id,
      nome: bruto.nome,
      empresa: bruto.empresa,
      segmento: bruto.segmento,
      // Legado pode ter contato inválido: não descartar o lead por isso.
      contato: analisarContato(bruto.contato).ok ? bruto.contato : "",
      valor: bruto.valor,
      origem: ORIGENS.indexOf(bruto.origem) !== -1 ? bruto.origem : "Site",
      etapa: etapaValida(bruto.etapa) ? bruto.etapa : "novo",
      acao: bruto.acao
    });
    if (!resultado.ok) return null;
    var lead = resultado.dados;
    if (!lead.id || typeof lead.id !== "string" || idsUsados[lead.id]) lead.id = gerarId();
    idsUsados[lead.id] = true;
    return lead;
  }

  function sanitizarLista(brutos) {
    if (!Array.isArray(brutos)) return null;
    var ids = {};
    var limpos = [];
    brutos.forEach(function (b) {
      var lead = sanitizarLead(b, ids);
      if (lead) limpos.push(lead);
    });
    return limpos;
  }

  function interpretarEnvelope(texto) {
    if (!texto) return null;
    var dados = JSON.parse(texto); // pode lançar: chamador trata
    if (Array.isArray(dados)) return sanitizarLista(dados); // formato v1 solto
    if (dados && typeof dados === "object" && Array.isArray(dados.leads)) {
      return sanitizarLista(dados.leads);
    }
    return null;
  }

  function criarArmazenamento(storage) {
    function ler(chave) {
      try {
        return storage.getItem(chave);
      } catch (e) {
        return null;
      }
    }

    function carregar() {
      var tentativas = [
        { chave: CHAVE, fonte: "atual" },
        { chave: CHAVE_BACKUP, fonte: "backup" },
        { chave: CHAVE_LEGADA, fonte: "legado-v1" }
      ];
      var houveCorrupcao = false;
      for (var i = 0; i < tentativas.length; i++) {
        var texto = ler(tentativas[i].chave);
        if (!texto) continue;
        try {
          var leads = interpretarEnvelope(texto);
          if (leads) {
            return {
              leads: leads,
              fonte: tentativas[i].fonte,
              recuperado: tentativas[i].fonte !== "atual" || houveCorrupcao,
              corrompido: houveCorrupcao
            };
          }
          houveCorrupcao = true;
        } catch (e) {
          houveCorrupcao = true;
        }
      }
      return { leads: exemplos(), fonte: "exemplos", recuperado: houveCorrupcao, corrompido: houveCorrupcao };
    }

    function salvar(leads) {
      var envelope = JSON.stringify({
        versao: VERSAO,
        salvoEm: new Date().toISOString(),
        leads: Array.isArray(leads) ? leads : []
      });
      try {
        var anterior = ler(CHAVE);
        if (anterior) {
          try {
            interpretarEnvelope(anterior); // só vira backup se estiver íntegro
            storage.setItem(CHAVE_BACKUP, anterior);
          } catch (e) { /* backup é best-effort */ }
        }
        storage.setItem(CHAVE, envelope);
        return { ok: true, erro: "" };
      } catch (e) {
        var quota = e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014);
        // Última tentativa sem backup: libera espaço e grava só o atual.
        if (quota) {
          try {
            storage.removeItem(CHAVE_BACKUP);
            storage.setItem(CHAVE, envelope);
            return { ok: true, erro: "", semBackup: true };
          } catch (e2) { /* cai no retorno de erro abaixo */ }
        }
        return {
          ok: false,
          quota: !!quota,
          erro: quota
            ? "O armazenamento do navegador está cheio. Exporte o CSV para não perder os dados."
            : "Não foi possível salvar neste navegador. Exporte o CSV para guardar os dados."
        };
      }
    }

    function limpar() {
      try {
        storage.removeItem(CHAVE);
        storage.removeItem(CHAVE_BACKUP);
        storage.removeItem(CHAVE_LEGADA);
        return { ok: true };
      } catch (e) {
        return { ok: false, erro: String(e && e.message || e) };
      }
    }

    return { carregar: carregar, salvar: salvar, limpar: limpar };
  }

  var api = {
    ETAPAS: ETAPAS,
    ORIGENS: ORIGENS,
    LIMITES: LIMITES,
    CHAVE: CHAVE,
    CHAVE_BACKUP: CHAVE_BACKUP,
    CHAVE_LEGADA: CHAVE_LEGADA,
    VERSAO: VERSAO,
    rotuloEtapa: rotuloEtapa,
    etapaValida: etapaValida,
    dinheiro: dinheiro,
    escapar: escapar,
    normalizarTexto: normalizarTexto,
    semAcento: semAcento,
    iniciais: iniciais,
    analisarValor: analisarValor,
    analisarContato: analisarContato,
    validarInteressado: validarInteressado,
    validarLead: validarLead,
    indicadores: indicadores,
    filtrarLeads: filtrarLeads,
    moverLead: moverLead,
    moverParaEtapa: moverParaEtapa,
    paraCSV: paraCSV,
    exemplos: exemplos,
    gerarId: gerarId,
    sanitizarLista: sanitizarLista,
    criarArmazenamento: criarArmazenamento
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  global.FechaCerto = global.FechaCerto || {};
  global.FechaCerto.core = api;
})(typeof window !== "undefined" ? window : globalThis);
