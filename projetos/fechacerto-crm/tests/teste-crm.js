/*
 * FechaCerto CRM — testes unitários do núcleo (js/core.js)
 * Rodam com `npm test` (junto dos testes de DOM). Sem dependências.
 */
"use strict";
const assert = require("assert");
const core = require("../js/core.js");
const viaApp = require("../app.js"); // compatibilidade: app.js reexporta o núcleo

let total = 0;
function ok(condicao, mensagem) {
  total++;
  assert.ok(condicao, mensagem);
}
function igual(atual, esperado, mensagem) {
  total++;
  assert.strictEqual(atual, esperado, mensagem);
}
function profundo(atual, esperado, mensagem) {
  total++;
  assert.deepStrictEqual(atual, esperado, mensagem);
}

/* ---------- Compatibilidade com a API antiga ---------- */
igual(typeof viaApp.validarLead, "function", "app.js continua exportando validarLead");
igual(viaApp.ETAPAS.length, 5, "funil tem 5 etapas");
profundo(
  viaApp.ETAPAS.map((e) => e[0]),
  ["novo", "contato", "proposta", "fechado", "perdido"],
  "ordem das etapas preservada"
);
ok(viaApp.validarLead({ nome: "", empresa: "X", valor: 1, etapa: "novo" }).includes("nome"), "nome vazio é rejeitado");
ok(viaApp.validarLead({ nome: "Ana", empresa: "Loja", valor: -1, etapa: "novo" }).includes("negativo"), "valor negativo é rejeitado");
igual(viaApp.validarLead({ nome: "Ana", empresa: "Loja", valor: 0, etapa: "novo" }), "", "valor zero é válido");

/* ---------- Parsing robusto de valor ---------- */
igual(core.analisarValor(2500).valor, 2500, "número puro");
igual(core.analisarValor("2500").valor, 2500, "string numérica");
igual(core.analisarValor("2.500").valor, 2500, "ponto de milhar brasileiro");
igual(core.analisarValor("2.500,00").valor, 2500, "formato brasileiro completo");
igual(core.analisarValor("R$ 1.234,56").valor, 1234.56, "com símbolo de moeda");
igual(core.analisarValor("2500.50").valor, 2500.5, "decimal com ponto");
igual(core.analisarValor("0").valor, 0, "zero em string");
ok(!core.analisarValor("").ok, "vazio rejeitado");
ok(!core.analisarValor(null).ok, "null rejeitado");
ok(!core.analisarValor(undefined).ok, "undefined rejeitado");
ok(!core.analisarValor("abc").ok, "texto rejeitado");
ok(!core.analisarValor("1.2.3,4,5").ok, "formato quebrado rejeitado");
ok(!core.analisarValor(-10).ok, "negativo numérico rejeitado");
ok(!core.analisarValor("-10").ok, "negativo em string rejeitado");
ok(!core.analisarValor(Infinity).ok, "infinito rejeitado");
ok(!core.analisarValor(NaN).ok, "NaN rejeitado");
ok(!core.analisarValor(10000001).ok, "acima do teto rejeitado");
ok(core.analisarValor(10000000).ok, "no teto é aceito");
ok(core.analisarValor("999999999").erro.includes("teto"), "erro de teto explica o problema");

/* ---------- Validação de contato ---------- */
ok(core.analisarContato("").ok, "contato vazio é opcional");
igual(core.analisarContato("ana@loja.com.br").tipo, "email", "e-mail válido");
igual(core.analisarContato("ANA@Loja.COM").valor, "ana@loja.com", "e-mail normalizado");
ok(!core.analisarContato("ana@loja").ok, "e-mail sem domínio rejeitado");
ok(!core.analisarContato("ana loja@x.com").ok, "e-mail com espaço rejeitado");
igual(core.analisarContato("(35) 99999-0000").tipo, "telefone", "celular com máscara");
igual(core.analisarContato("35999990000").tipo, "telefone", "celular só dígitos");
igual(core.analisarContato("+55 35 99999-0000").tipo, "telefone", "celular com +55");
igual(core.analisarContato("(35) 3222-0000").tipo, "telefone", "fixo com DDD");
ok(!core.analisarContato("99999-0000").ok, "sem DDD rejeitado");
ok(!core.analisarContato("(05) 99999-0000").ok, "DDD começando com zero rejeitado");
ok(!core.analisarContato("(35) 89999-0000").ok, "celular sem 9 na frente rejeitado");
ok(!core.analisarContato("123").ok, "telefone curto rejeitado");
ok(!core.analisarContato("x".repeat(81)).ok, "contato longo demais rejeitado");

/* ---------- Validação completa ---------- */
const valido = core.validarInteressado({
  nome: "  Marina   Costa ",
  empresa: " Studio Costa ",
  segmento: "Beleza",
  valor: "2.500,00",
  contato: "(35) 99999-0000",
  origem: "Instagram",
  etapa: "novo",
  acao: "Responder hoje"
});
ok(valido.ok, "interessado completo é válido");
igual(valido.dados.nome, "Marina Costa", "nome normalizado sem espaços duplicados");
igual(valido.dados.valor, 2500, "valor convertido para número");

const invalido = core.validarInteressado({
  nome: "A",
  empresa: "",
  valor: "abc",
  contato: "123",
  origem: "Pombo-correio",
  etapa: "limbo"
});
ok(!invalido.ok, "interessado inválido é detectado");
ok(invalido.erros.nome, "erro de nome presente");
ok(invalido.erros.empresa, "erro de empresa presente");
ok(invalido.erros.valor, "erro de valor presente");
ok(invalido.erros.contato, "erro de contato presente");
ok(invalido.erros.origem, "erro de origem presente");
ok(invalido.erros.etapa, "erro de etapa presente");
ok(invalido.primeiroErro.length > 0, "primeiro erro resumido para o alerta");
ok(!core.validarInteressado({ nome: "Ana", empresa: "Loja", valor: 10, etapa: "novo", acao: "x".repeat(121) }).ok, "próxima ação longa demais rejeitada");
ok(core.validarInteressado(null).ok === false, "entrada null não quebra a validação");

/* ---------- Indicadores ---------- */
const leads = core.exemplos();
const ind = core.indicadores(leads);
igual(ind.total, 8, "total de exemplos");
igual(ind.abertos, 6, "abertos = novo+contato+proposta");
igual(ind.valorAberto, 28800, "valor em aberto soma certo");
igual(ind.fechados, 1, "um fechado");
igual(ind.valorFechado, 1500, "valor fechado");
igual(ind.conversao, 50, "conversão 1 de 2 decididos");
igual(ind.propostas, 2, "duas propostas");
igual(ind.porEtapa.length, 5, "resumo por etapa cobre o funil");
igual(ind.porEtapa[2].valor, 12500, "valor da etapa proposta");
igual(core.indicadores([]).conversao, 0, "conversão sem decididos é zero, sem dividir por zero");
igual(core.indicadores(null).total, 0, "indicadores toleram null");
igual(core.indicadores([{ etapa: "novo", valor: "lixo" }]).valorAberto, 0, "valor lixo não contamina a soma");

/* ---------- Filtros e busca ---------- */
igual(core.filtrarLeads(leads, { busca: "marina" }).length, 2, "busca por nome");
igual(core.filtrarLeads(leads, { busca: "FABIO" }).length, 1, "busca ignora caixa e acento");
igual(core.filtrarLeads(leads, { busca: "odontologia" }).length, 1, "busca por segmento/empresa");
igual(core.filtrarLeads(leads, { busca: "99999-0103" }).length, 1, "busca por contato");
igual(core.filtrarLeads(leads, { etapa: "proposta" }).length, 2, "filtro por etapa");
igual(core.filtrarLeads(leads, { origem: "Google" }).length, 2, "filtro por origem");
igual(core.filtrarLeads(leads, { etapa: "proposta", origem: "Google" }).length, 1, "filtros combinados");
igual(core.filtrarLeads(leads, { busca: "ninguem-aqui" }).length, 0, "busca sem resultado");
igual(core.filtrarLeads(leads).length, 8, "sem filtros mostra tudo");

/* ---------- Movimentação ---------- */
const copia = JSON.parse(JSON.stringify(leads));
igual(core.moverLead(copia, "l1", 1).etapa, "contato", "avança uma etapa");
igual(core.moverLead(copia, "l1", -5).etapa, "novo", "clamp no início do funil");
igual(core.moverLead(copia, "l1", 99).etapa, "perdido", "clamp no fim do funil");
igual(core.moverLead(copia, "l1", 0).etapa, "perdido", "direção zero não move");
igual(core.moverLead(copia, "nao-existe", 1), null, "id inexistente devolve null");
igual(core.moverParaEtapa(copia, "l2", "fechado").etapa, "fechado", "move direto para a etapa (drag-drop)");
igual(core.moverParaEtapa(copia, "l2", "limbo"), null, "etapa inválida não move");

/* ---------- CSV ---------- */
const csv = core.paraCSV(leads);
ok(csv.startsWith("nome;empresa;segmento;valor;contato;origem;etapa;proxima_acao"), "cabeçalho do CSV");
ok(csv.includes('"Marina Costa"'), "nome no CSV");
ok(csv.includes('"Proposta"'), "etapa com rótulo legível no CSV");
igual(csv.split("\r\n").length, 9, "cabeçalho + 8 linhas");
const csvPerigoso = core.paraCSV([
  { nome: "=2+2", empresa: 'Loja "Boa"', segmento: "", valor: 10, contato: "", origem: "Site", etapa: "novo", acao: "@todos" }
]);
ok(csvPerigoso.includes("\"'=2+2\""), "fórmula em planilha é neutralizada");
ok(csvPerigoso.includes('"Loja ""Boa"""'), "aspas internas escapadas");
igual(core.paraCSV([]).split("\r\n").length, 1, "CSV vazio só tem cabeçalho");

/* ---------- Formatação e escape ---------- */
ok(core.dinheiro(2500).includes("2.500"), "moeda formatada em pt-BR");
igual(core.escapar('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;", "escape de HTML");
igual(core.iniciais("Marina Costa"), "MC", "iniciais do avatar");
igual(core.iniciais("Ana"), "A", "inicial única");
igual(core.rotuloEtapa("proposta"), "Proposta", "rótulo da etapa");

/* ---------- Persistência versionada ---------- */
function storageFalso(inicial) {
  const dados = Object.assign({}, inicial || {});
  return {
    dados,
    getItem: (k) => (k in dados ? dados[k] : null),
    setItem: (k, v) => { dados[k] = String(v); },
    removeItem: (k) => { delete dados[k]; }
  };
}

{ // ida e volta no envelope v2
  const storage = storageFalso();
  const caixa = core.criarArmazenamento(storage);
  igual(caixa.carregar().fonte, "exemplos", "primeira visita usa exemplos");
  ok(caixa.salvar(leads).ok, "salva sem erro");
  const envelope = JSON.parse(storage.dados[core.CHAVE]);
  igual(envelope.versao, 2, "envelope versionado");
  ok(typeof envelope.salvoEm === "string", "envelope registra quando salvou");
  const relido = caixa.carregar();
  igual(relido.fonte, "atual", "relê do envelope atual");
  igual(relido.leads.length, 8, "relê todos os interessados");
}

{ // backup do estado anterior íntegro
  const storage = storageFalso();
  const caixa = core.criarArmazenamento(storage);
  caixa.salvar(leads);
  caixa.salvar(leads.slice(0, 3));
  const backup = JSON.parse(storage.dados[core.CHAVE_BACKUP]);
  igual(backup.leads.length, 8, "backup guarda o estado anterior");
  igual(caixa.carregar().leads.length, 3, "atual guarda o estado novo");
}

{ // corrupção do principal recupera do backup
  const storage = storageFalso();
  const caixa = core.criarArmazenamento(storage);
  caixa.salvar(leads);
  caixa.salvar(leads.slice(0, 3));
  storage.dados[core.CHAVE] = "{json quebrado!!!";
  const recuperado = caixa.carregar();
  igual(recuperado.fonte, "backup", "corrupção cai para o backup");
  ok(recuperado.corrompido, "corrupção é sinalizada para a interface avisar");
  igual(recuperado.leads.length, 8, "backup devolve os dados íntegros");
}

{ // corrupção total volta aos exemplos, sem quebrar
  const storage = storageFalso({
    [core.CHAVE]: "lixo",
    [core.CHAVE_BACKUP]: "mais lixo",
    [core.CHAVE_LEGADA]: "[[["
  });
  const resultado = core.criarArmazenamento(storage).carregar();
  igual(resultado.fonte, "exemplos", "corrupção total restaura exemplos");
  ok(resultado.corrompido, "corrupção total também é sinalizada");
}

{ // migração do formato v1 (array solto)
  const legado = [
    { id: "a1", nome: "Ana Souza", empresa: "Souza Loja", segmento: "Loja", valor: 900, origem: "Google", etapa: "contato", acao: "Ligar" }
  ];
  const storage = storageFalso({ [core.CHAVE_LEGADA]: JSON.stringify(legado) });
  const migrado = core.criarArmazenamento(storage).carregar();
  igual(migrado.fonte, "legado-v1", "formato antigo é reconhecido");
  igual(migrado.leads[0].nome, "Ana Souza", "dados legados preservados");
  igual(migrado.leads[0].contato, "", "campo novo nasce vazio na migração");
}

{ // sanitização: inválidos fora, ids duplicados regenerados
  const sujos = [
    { id: "x", nome: "Ana Souza", empresa: "Souza", valor: 100, origem: "Site", etapa: "novo" },
    { id: "x", nome: "Bia Lima", empresa: "Lima", valor: 200, origem: "Site", etapa: "novo" },
    { id: "y", nome: "", empresa: "", valor: -5, origem: "???", etapa: "limbo" },
    "não é objeto",
    null,
    { nome: "Caio Reis", empresa: "Reis", valor: "1.500,00", origem: "Google", etapa: "proposta", contato: "inválido" }
  ];
  const limpos = core.sanitizarLista(sujos);
  igual(limpos.length, 3, "registros inválidos são descartados");
  ok(limpos[0].id !== limpos[1].id, "id duplicado é regenerado");
  igual(limpos[2].valor, 1500, "valor em texto brasileiro é convertido");
  igual(limpos[2].contato, "", "contato inválido legado não derruba o lead");
}

{ // quota cheia: tenta sem backup, depois devolve erro sem lançar
  let chamadas = 0;
  const storageQuota = {
    getItem: () => null,
    removeItem: () => {},
    setItem: () => {
      chamadas++;
      const erro = new Error("cheio");
      erro.name = "QuotaExceededError";
      throw erro;
    }
  };
  const resultado = core.criarArmazenamento(storageQuota).salvar(leads);
  ok(!resultado.ok, "quota cheia devolve falha tratada");
  ok(resultado.quota, "falha de quota é identificada");
  ok(resultado.erro.includes("CSV"), "mensagem orienta exportar CSV");
  ok(chamadas >= 2, "tentou de novo liberando o backup antes de desistir");
}

{ // quota só no backup: gravação principal ainda passa
  const dados = {};
  const storage = {
    getItem: (k) => dados[k] || null,
    removeItem: (k) => { delete dados[k]; },
    setItem: (k, v) => {
      if (k === core.CHAVE_BACKUP) {
        const erro = new Error("cheio");
        erro.name = "QuotaExceededError";
        throw erro;
      }
      dados[k] = v;
    }
  };
  const caixa = core.criarArmazenamento(storage);
  ok(caixa.salvar(leads).ok, "primeira gravação ok");
  ok(caixa.salvar(leads).ok, "backup cheio não impede salvar o atual");
}

console.log("OK — " + total + " verificações unitárias do FechaCerto CRM passaram.");
