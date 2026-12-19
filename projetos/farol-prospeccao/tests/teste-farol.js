/*
 * Testes de unidade do Farol Prospecção (js/core.js).
 * Rodam com `npm test`, sem nenhuma dependência instalada.
 */
"use strict";
const assert = require("assert");
const Core = require("../js/core.js");
const ViaApp = require("../app.js"); /* compatibilidade: app.js reexporta o núcleo */

let total = 0;
function ok(condicao, nome) {
  total++;
  assert.ok(condicao, nome);
}
function igual(atual, esperado, nome) {
  total++;
  assert.strictEqual(atual, esperado, nome);
}

/* --- compatibilidade com a API antiga --- */
igual(typeof ViaApp.nota, "function", "app.js continua exportando nota()");
igual(ViaApp.nota(Core.exemplos()[0]), Core.nota(Core.exemplos()[0]), "app.js e core.js concordam");

/* --- nota de prioridade --- */
const lista = Core.exemplos();
ok(Core.nota(lista[1]) > Core.nota(lista[7]), "respondeu vale mais que descartado");
igual(Core.nota(lista[7]), 5, "descartado tem nota mínima");
ok(Core.nota({ status: "novo", sinais: "sem-site", retornoEm: 0 }) <= 100, "nota nunca passa de 100");
ok(Core.nota({ status: "novo", sinais: "desconhecido", retornoEm: 9 }) >= 0, "sinal desconhecido não quebra a nota");
igual(Core.faixaNota(90), "alta", "faixa alta");
igual(Core.faixaNota(60), "media", "faixa média");
igual(Core.faixaNota(10), "baixa", "faixa baixa");

/* --- ordenação da lista do dia --- */
const ordenada = Core.ordenar(lista);
igual(ordenada[0].retornoEm, 0, "retorno de hoje vem primeiro");
ok(Core.retornoHoje(ordenada[0]), "primeiro da lista vence hoje");
const copia = lista.slice();
Core.ordenar(lista);
igual(lista[0].id, copia[0].id, "ordenar não muta a lista original");
const empate = Core.ordenar([
  { id: "b", empresa: "Beta", segmento: "X", status: "novo", retornoEm: 2, sinais: "sem-site" },
  { id: "a", empresa: "Alfa", segmento: "X", status: "novo", retornoEm: 2, sinais: "sem-site" }
]);
igual(empate[0].empresa, "Alfa", "empate desempata pelo nome (ordem estável)");

/* --- filtros e busca --- */
ok(Core.filtrar(lista, { status: "retorno" }).every(p => Core.retornoHoje(p)), "filtro retorno só traz quem vence hoje");
igual(Core.filtrar(lista, { busca: "padaria" }).length, 1, "busca por empresa");
igual(Core.filtrar(lista, { busca: "FRANCA" }).length, 1, "busca ignora caixa e acha cidade");
igual(Core.filtrar(lista, { busca: "@lojavestbem" }).length, 1, "busca também acha pelo contato");
igual(Core.filtrar(lista, { segmento: "Clínica" }).length, 1, "filtro por segmento");
igual(Core.filtrar(lista, { status: "descartado" }).length, 1, "filtro por status");
igual(Core.filtrar(lista, { busca: "inexistente-xyz" }).length, 0, "busca sem resultado é lista vazia");
igual(Core.filtrar(null, {}).length, 0, "filtrar(null) não quebra");

/* --- validação de prospecto e contato --- */
ok(Core.validar({ empresa: "", segmento: "X", status: "novo" }).includes("empresa"), "empresa vazia é erro");
ok(Core.validar({ empresa: "Loja X", segmento: "", status: "novo" }).includes("segmento"), "segmento vazio é erro");
ok(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "voando" }).includes("status"), "status inválido é erro");
ok(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", retornoEm: 3 }).includes("2, 4 ou 7"), "retorno fora da cadência é erro");
igual(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", retornoEm: 2 }), "", "prospecto válido sem contato passa (dados antigos)");
igual(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "(35) 99999-0000" }), "", "telefone com máscara passa");
igual(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "+55 35 99999-0000" }), "", "telefone com DDI passa");
igual(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "@loja.boa" }), "", "@ do Instagram passa");
igual(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "oi@loja.com.br" }), "", "e-mail passa");
ok(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "123" }).length > 0, "contato curto demais é erro");
ok(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "não é contato!!" }).length > 0, "contato sem formato é erro");
ok(Core.validar({ empresa: "Loja Boa", segmento: "Varejo", status: "novo", contato: "@in válido" }).length > 0, "@ com espaço é erro");
ok(Core.validar({ empresa: "a".repeat(200), segmento: "Varejo", status: "novo" }).length > 0, "empresa gigante é erro");

/* --- validação de mensagem --- */
ok(Core.validarMensagem("").length > 0, "mensagem vazia não copia");
ok(Core.validarMensagem("oi").length > 0, "mensagem curta demais não copia");
ok(Core.validarMensagem("Olá {empresa}, tudo bem? Quero te mostrar uma página profissional.").length > 0, "placeholder esquecido não copia");
ok(Core.validarMensagem("x".repeat(1200)).length > 0, "mensagem gigante não copia");
igual(Core.validarMensagem(Core.mensagemPara(lista[0])), "", "mensagem gerada é válida");

/* --- mensagem pronta --- */
const msg = Core.mensagemPara(lista[0]);
ok(msg.includes("Padaria Trigo Real") && msg.includes("Sem compromisso"), "mensagem cita a empresa e fecha sem compromisso");
ok(Core.mensagemPara({ empresa: "Loja X", segmento: "Varejo", sinais: "indicacao" }).includes("indicaram"), "gancho de indicação entra na mensagem");
ok(Core.mensagemPara({}).length > 20, "mensagem sem dados não quebra");

/* --- CSV --- */
const csv = Core.paraCSV(lista);
ok(csv.includes("Clínica Sorriso Pleno"), "CSV traz as empresas");
ok(csv.split("\n")[0].includes("contato"), "CSV tem coluna de contato");
ok(Core.paraCSV([{ empresa: 'Loja "Boa"', segmento: "V", cidade: "", status: "novo", retornoEm: 0, sinais: "sem-site" }]).includes('""Boa""'), "CSV escapa aspas");

/* --- escape anti-XSS --- */
igual(Core.escapar('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;", "escapar neutraliza HTML");

/* --- persistência versionada --- */
function storageFalso(inicial) {
  const dados = Object.assign({}, inicial || {});
  return {
    dados,
    getItem: k => (k in dados ? dados[k] : null),
    setItem: (k, v) => { dados[k] = String(v); },
    removeItem: k => { delete dados[k]; }
  };
}

const s1 = storageFalso();
igual(Core.salvar(s1, lista).ok, true, "salvar v2 funciona");
const envelope = JSON.parse(s1.dados[Core.CHAVES.atual]);
igual(envelope.versao, 2, "envelope carrega a versão 2");
ok(typeof envelope.salvoEm === "string" && envelope.salvoEm.includes("T"), "envelope carrega a data do salvamento");
const lido1 = Core.carregar(s1);
igual(lido1.origem, "atual", "lê do salvamento atual");
igual(lido1.lista.length, lista.length, "ida e volta preserva a lista");

/* backup: segundo salvamento guarda o estado anterior */
const menor = lista.slice(0, 3);
Core.salvar(s1, menor);
ok(s1.dados[Core.CHAVES.backup], "backup foi gravado");
igual(JSON.parse(s1.dados[Core.CHAVES.backup]).dados.length, lista.length, "backup guarda o estado anterior");

/* corrupção: atual quebrado cai para o backup */
s1.dados[Core.CHAVES.atual] = "{json quebrado!!!";
const lido2 = Core.carregar(s1);
igual(lido2.origem, "backup", "JSON corrompido cai para o backup");
igual(lido2.lista.length, lista.length, "backup recupera a lista inteira");

/* corrupção total: cai para exemplos, sem lançar */
const s2 = storageFalso({
  [Core.CHAVES.atual]: "lixo",
  [Core.CHAVES.backup]: "lixo também",
  [Core.CHAVES.legado]: "]["
});
const lido3 = Core.carregar(s2);
igual(lido3.origem, "exemplos", "tudo corrompido cai para os exemplos");
ok(lido3.lista.length > 0, "exemplos não são vazios");

/* migração v1: array puro da chave antiga */
const s3 = storageFalso({
  [Core.CHAVES.legado]: JSON.stringify([
    { id: "velho1", empresa: "Empresa Antiga", segmento: "Varejo", cidade: "Passos/MG", status: "novo", retornoEm: 0, sinais: "sem-site" }
  ])
});
const lido4 = Core.carregar(s3);
igual(lido4.origem, "legado", "chave v1 é migrada");
igual(lido4.lista[0].empresa, "Empresa Antiga", "dado migrado preserva a empresa");
igual(lido4.lista[0].contato, "", "dado migrado ganha contato vazio");

/* sanitização: registro quebrado não derruba os bons */
const s4 = storageFalso({
  [Core.CHAVES.atual]: JSON.stringify({
    versao: 2,
    dados: [
      null, "texto", { empresa: "" },
      { id: "ok1", empresa: "Boa Loja", segmento: "Varejo", status: "status-malucos", retornoEm: "abc", sinais: "???" },
      { id: "ok1", empresa: "Outra Loja", segmento: "Beleza", status: "novo", retornoEm: 4, sinais: "indicacao" }
    ]
  })
});
const lido5 = Core.carregar(s4);
igual(lido5.lista.length, 2, "registros irrecuperáveis são descartados");
igual(lido5.lista[0].status, "novo", "status inválido vira novo");
igual(lido5.lista[0].retornoEm, 0, "retorno inválido vira hoje");
ok(lido5.lista[0].id !== lido5.lista[1].id, "ids duplicados são desempatados");

/* quota: estouro tenta sem backup e, se não der, avisa sem lançar */
const sQuota = {
  dados: {},
  getItem(k) { return this.dados[k] || null; },
  setItem(k) {
    const e = new Error("cheio"); e.name = "QuotaExceededError"; throw e;
  },
  removeItem(k) { delete this.dados[k]; }
};
const resultadoQuota = Core.salvar(sQuota, lista);
igual(resultadoQuota.ok, false, "quota estourada não finge sucesso");
igual(resultadoQuota.motivo, "quota", "quota é reportada como quota");

let tentativas = 0;
const sQuotaRecuperavel = {
  dados: { [Core.CHAVES.backup]: "x".repeat(10) },
  getItem(k) { return this.dados[k] || null; },
  setItem(k, v) {
    tentativas++;
    if (this.dados[Core.CHAVES.backup]) {
      const e = new Error("cheio"); e.name = "QuotaExceededError"; throw e;
    }
    this.dados[k] = v;
  },
  removeItem(k) { delete this.dados[k]; }
};
igual(Core.salvar(sQuotaRecuperavel, lista).ok, true, "quota se recupera liberando o backup");
ok(tentativas >= 2, "houve nova tentativa após liberar espaço");

/* storage que lança em tudo: carregar/salvar nunca lançam */
const sQuebrado = {
  getItem() { throw new Error("negado"); },
  setItem() { throw new Error("negado"); },
  removeItem() { throw new Error("negado"); }
};
igual(Core.carregar(sQuebrado).origem, "exemplos", "storage negado cai para exemplos");
igual(Core.salvar(sQuebrado, lista).ok, false, "storage negado reporta falha sem lançar");

console.log("OK — " + total + " verificações de unidade do Farol Prospecção passaram.");
