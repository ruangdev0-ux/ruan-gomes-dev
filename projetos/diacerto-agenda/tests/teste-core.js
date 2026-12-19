"use strict";
/* Testes do núcleo (js/core.js): validação completa, saneamento,
   persistência versionada, migração v1, backup, recuperação de
   corrupção e cota cheia — com um localStorage falso em memória. */
const assert = require("node:assert");
let total = 0;
const ok = (fn) => { fn(); total++; };

const core = require("../js/core.js");
const CHAVE = "diacerto-agenda-v1";

function storageFalso(opcoes = {}) {
  const dados = new Map(Object.entries(opcoes.inicial || {}));
  return {
    dados,
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => {
      if (opcoes.cotaEm && opcoes.cotaEm(k, v, dados)) {
        const e = new Error("cheio"); e.name = "QuotaExceededError"; throw e;
      }
      dados.set(k, String(v));
    },
    removeItem: (k) => dados.delete(k),
  };
}
const item = (extra = {}) => ({
  id: "a1", nome: "Marina Costa", servico: "Avaliação", data: "2026-12-19",
  hora: "09:00", status: "confirmado", obs: "", ...extra,
});

/* --- validação completa (erros por campo) --- */
ok(() => assert.strictEqual(core.validarCompleto(item()).ok, true));
ok(() => assert.ok(core.validarCompleto(item({ nome: "" })).erros.nome));
ok(() => assert.ok(core.validarCompleto(item({ nome: "A" })).erros.nome));
ok(() => assert.ok(core.validarCompleto(item({ nome: "x".repeat(81) })).erros.nome));
ok(() => assert.ok(core.validarCompleto(item({ data: "2026-02-30" })).erros.data));
ok(() => assert.ok(core.validarCompleto(item({ hora: "24:00" })).erros.hora));
ok(() => assert.ok(core.validarCompleto(item({ status: "x" })).erros.status));
ok(() => assert.ok(core.validarCompleto(item({ obs: "x".repeat(301) })).erros.obs));
const varios = core.validarCompleto({ nome: "", data: "", hora: "", status: "x" });
ok(() => assert.strictEqual(Object.keys(varios.erros).length, 4));
ok(() => assert.strictEqual(varios.mensagem, varios.erros.nome));
ok(() => assert.strictEqual(core.dataValida("2024-02-29"), true));  // ano bissexto
ok(() => assert.strictEqual(core.dataValida("2026-02-29"), false));
ok(() => assert.strictEqual(core.horaValida("23:59"), true));
ok(() => assert.strictEqual(core.horaValida("23:60"), false));

/* --- saneamento --- */
ok(() => assert.strictEqual(core.sanearItem(null), null));
ok(() => assert.strictEqual(core.sanearItem(item({ status: "x" })), null));
ok(() => assert.strictEqual(core.sanearItem(item({ data: "ontem" })), null));
ok(() => assert.strictEqual(core.sanearItem(item({ nome: "  Ana  " })).nome, "Ana"));
const saneados = core.sanearItens([item(), item(), item({ id: "a2" }), "lixo", null]);
ok(() => assert.strictEqual(saneados.length, 2)); // duplicado e lixo fora
ok(() => assert.strictEqual(core.sanearItens("não é lista"), null));

/* --- salvar/carregar no formato versionado --- */
const st = storageFalso();
ok(() => assert.deepStrictEqual(core.salvar(st, CHAVE, [item()]), { ok: true, erro: null }));
const envelope = JSON.parse(st.dados.get(CHAVE));
ok(() => assert.strictEqual(envelope.versao, 2));
ok(() => assert.ok(envelope.salvoEm));
let carga = core.carregar(st, CHAVE, () => []);
ok(() => assert.strictEqual(carga.origem, "principal"));
ok(() => assert.strictEqual(carga.itens[0].nome, "Marina Costa"));
ok(() => assert.strictEqual(carga.recuperado, false));

/* --- backup guarda a versão anterior boa --- */
core.salvar(st, CHAVE, [item(), item({ id: "a2", nome: "Paulo" })]);
const backup = JSON.parse(st.dados.get(core.chaveBackup(CHAVE)));
ok(() => assert.strictEqual(backup.itens.length, 1)); // versão de antes
carga = core.carregar(st, CHAVE, () => []);
ok(() => assert.strictEqual(carga.itens.length, 2));

/* --- migração da v1 (array puro) --- */
const stV1 = storageFalso({ inicial: { [CHAVE]: JSON.stringify([item()]) } });
carga = core.carregar(stV1, CHAVE, () => []);
ok(() => assert.strictEqual(carga.itens.length, 1));
ok(() => assert.strictEqual(carga.migrado, true));

/* --- corrupção: cai para o backup e avisa --- */
const stCorrompido = storageFalso({
  inicial: {
    [CHAVE]: "{json quebrado!!!",
    [core.chaveBackup(CHAVE)]: core.serializar([item({ nome: "Do Backup" })]),
  },
});
carga = core.carregar(stCorrompido, CHAVE, () => [item({ nome: "Exemplo" })]);
ok(() => assert.strictEqual(carga.origem, "backup"));
ok(() => assert.strictEqual(carga.recuperado, true));
ok(() => assert.strictEqual(carga.itens[0].nome, "Do Backup"));

/* --- corrupção total: volta aos exemplos, marcando recuperação --- */
const stRuim = storageFalso({ inicial: { [CHAVE]: "###", [core.chaveBackup(CHAVE)]: "%%%" } });
carga = core.carregar(stRuim, CHAVE, () => [item({ nome: "Exemplo" })]);
ok(() => assert.strictEqual(carga.origem, "exemplos"));
ok(() => assert.strictEqual(carga.recuperado, true));
ok(() => assert.strictEqual(carga.itens[0].nome, "Exemplo"));

/* --- primeira visita: exemplos sem marcar recuperação --- */
carga = core.carregar(storageFalso(), CHAVE, () => [item()]);
ok(() => assert.strictEqual(carga.origem, "exemplos"));
ok(() => assert.strictEqual(carga.recuperado, false));

/* --- cota cheia: sacrifica o backup e salva mesmo assim --- */
const stCota = storageFalso({
  inicial: { [CHAVE]: core.serializar([item()]), [core.chaveBackup(CHAVE)]: "x".repeat(50) },
  // estoura enquanto o backup existir; sem backup, cabe
  cotaEm: (k, v, dados) => k === CHAVE && dados.has(core.chaveBackup(CHAVE)) && v.length > 10,
});
const rCota = core.salvar(stCota, CHAVE, [item(), item({ id: "a2" })]);
ok(() => assert.strictEqual(rCota.ok, true));
ok(() => assert.strictEqual(stCota.dados.has(core.chaveBackup(CHAVE)), false));
ok(() => assert.strictEqual(JSON.parse(stCota.dados.get(CHAVE)).itens.length, 2));

/* --- cota impossível: devolve erro, nunca lança --- */
const stSemEspaco = storageFalso({ cotaEm: () => true });
const rSem = core.salvar(stSemEspaco, CHAVE, [item()]);
ok(() => assert.deepStrictEqual(rSem, { ok: false, erro: "quota" }));

/* --- armazenamento indisponível (ex.: bloqueado): erro tratado --- */
const stBloqueado = {
  getItem: () => { throw new Error("bloqueado"); },
  setItem: () => { throw new Error("bloqueado"); },
  removeItem: () => {},
};
ok(() => assert.deepStrictEqual(core.salvar(stBloqueado, CHAVE, [item()]), { ok: false, erro: "indisponivel" }));
carga = core.carregar(stBloqueado, CHAVE, () => [item()]);
ok(() => assert.strictEqual(carga.itens.length, 1));

/* --- interpretar rejeita lixo --- */
ok(() => assert.strictEqual(core.interpretar(""), null));
ok(() => assert.strictEqual(core.interpretar('{"versao":2}'), null));
ok(() => assert.strictEqual(core.interpretar("42"), null));

console.log(`OK teste-core: ${total} asserções passaram.`);
