"use strict";
/* Testes dos módulos clássicos js/core.js, js/a11y.js e js/motion.js.
   Rodar: node tests/teste-modulos.js (ou npm test, que roda tudo). */
const assert = require("assert");
const core = require("../js/core.js");
const a11y = require("../js/a11y.js");
const motion = require("../js/motion.js");

let passaram = 0;
function teste(nome, fn) {
  fn();
  passaram++;
  console.log("ok - " + nome);
}

const AGENDAMENTO = {
  id: "2026-12-21-1030-helena-prado",
  protocolo: "SER-12345",
  especialidadeId: "dermatologia",
  especialidadeNome: "Dermatologia",
  profissionalId: "helena-prado",
  profissionalNome: "Dra. Helena Prado",
  data: "2026-12-21",
  horario: "10:30",
  nome: "Maria Silva",
  telefone: "(35) 99999-0000",
  convenio: "Particular",
};

/* Storage falso em memória, com falhas injetáveis. */
function storageFalso(inicial) {
  const dados = Object.assign({}, inicial || {});
  return {
    dados,
    falharQuota: 0, // quantas próximas gravações estouram a quota
    getItem(chave) { return chave in dados ? dados[chave] : null; },
    setItem(chave, valor) {
      if (this.falharQuota > 0) {
        this.falharQuota--;
        const erro = new Error("quota");
        erro.name = "QuotaExceededError";
        throw erro;
      }
      dados[chave] = String(valor);
    },
    removeItem(chave) { delete dados[chave]; },
  };
}

/* ---------- core: sanitização ---------- */
teste("sanitizarLista descarta lixo, duplicados e aplica teto", () => {
  const lista = core.sanitizarLista([
    AGENDAMENTO,
    { ...AGENDAMENTO, id: "outro-id" }, // mesmo profissional+dia+horário
    { id: "x", data: "21/12/2026", horario: "10:30", profissionalId: "helena-prado" },
    null, "lixo", 42,
  ]);
  assert.strictEqual(lista.length, 1);
  assert.strictEqual(lista[0].protocolo, "SER-12345");
  const muitos = Array.from({ length: 80 }, (_, i) => ({
    ...AGENDAMENTO,
    id: "id-" + i,
    data: "2026-12-" + String(1 + (i % 28)).padStart(2, "0"),
    horario: String(8 + (i % 10)).padStart(2, "0") + ":00",
    profissionalId: "prof-" + i,
  }));
  assert.strictEqual(core.sanitizarLista(muitos).length, core.LIMITE_AGENDAMENTOS);
  assert.deepStrictEqual(core.sanitizarLista("não é lista"), []);
});

teste("sanitizarAgendamento corta textos longos e preenche padrão", () => {
  const a = core.sanitizarAgendamento({ ...AGENDAMENTO, nome: "x".repeat(500), convenio: undefined });
  assert.strictEqual(a.nome.length, 80);
  assert.strictEqual(a.convenio, "Particular");
  assert.strictEqual(core.sanitizarAgendamento({ id: "a" }), null);
});

/* ---------- core: persistência versionada ---------- */
teste("salvar/carregar faz ida e volta no envelope v2 com backup", () => {
  const store = storageFalso();
  assert.deepStrictEqual(core.salvar([AGENDAMENTO], store), { ok: true });
  const envelope = JSON.parse(store.dados[core.CHAVE]);
  assert.strictEqual(envelope.versao, 2);
  assert.ok(envelope.atualizadoEm);
  const leitura = core.carregar(store);
  assert.strictEqual(leitura.origem, "principal");
  assert.strictEqual(leitura.agendamentos[0].id, AGENDAMENTO.id);
  // Segunda gravação guarda a anterior como backup.
  core.salvar([], store);
  assert.ok(store.dados[core.CHAVE_BACKUP].includes(AGENDAMENTO.id));
  assert.deepStrictEqual(core.carregar(store).agendamentos, []);
});

teste("migra o formato legado v1 (array puro)", () => {
  const store = storageFalso({ [core.CHAVE_LEGADA]: JSON.stringify([AGENDAMENTO]) });
  const leitura = core.carregar(store);
  assert.strictEqual(leitura.origem, "legado");
  assert.strictEqual(leitura.agendamentos.length, 1);
});

teste("corrupção na cópia principal recupera do backup", () => {
  const store = storageFalso();
  core.salvar([AGENDAMENTO], store);
  core.salvar([AGENDAMENTO], store); // gera backup válido
  store.dados[core.CHAVE] = "{json quebrado!!!";
  const leitura = core.carregar(store);
  assert.strictEqual(leitura.origem, "backup");
  assert.strictEqual(leitura.agendamentos[0].protocolo, "SER-12345");
});

teste("tudo corrompido ou versão desconhecida cai para vazio sem lançar", () => {
  const store = storageFalso({
    [core.CHAVE]: JSON.stringify({ versao: 99, agendamentos: [AGENDAMENTO] }),
    [core.CHAVE_BACKUP]: "não é json",
    [core.CHAVE_LEGADA]: "também não",
  });
  assert.deepStrictEqual(core.carregar(store), { agendamentos: [], origem: "vazio" });
  assert.deepStrictEqual(core.carregar(storageFalso()), { agendamentos: [], origem: "vazio" });
});

teste("quota cheia sacrifica backup/legado e tenta de novo", () => {
  const store = storageFalso({
    [core.CHAVE_BACKUP]: "backup velho",
    [core.CHAVE_LEGADA]: "legado velho",
  });
  store.falharQuota = 1; // primeira gravação (a principal) estoura
  const resultado = core.salvar([AGENDAMENTO], store);
  assert.strictEqual(resultado.ok, true);
  assert.strictEqual(resultado.motivo, "quota-recuperada");
  assert.strictEqual(store.dados[core.CHAVE_BACKUP], undefined);
  assert.ok(store.dados[core.CHAVE].includes(AGENDAMENTO.id));
});

teste("quota persistente devolve motivo sem lançar", () => {
  const store = storageFalso();
  store.falharQuota = 99;
  assert.deepStrictEqual(core.salvar([AGENDAMENTO], store), { ok: false, motivo: "quota" });
});

teste("storage indisponível não quebra carregar nem salvar", () => {
  const quebrado = {
    getItem() { throw new Error("bloqueado"); },
    setItem() { throw new Error("bloqueado"); },
    removeItem() { throw new Error("bloqueado"); },
  };
  assert.deepStrictEqual(core.carregar(quebrado), { agendamentos: [], origem: "vazio" });
  assert.strictEqual(core.salvar([AGENDAMENTO], quebrado).ok, false);
});

/* ---------- core: validação complementar ---------- */
teste("validarNomeCompleto exige nome e sobrenome de verdade", () => {
  assert.strictEqual(core.validarNomeCompleto("Maria Silva").ok, true);
  assert.strictEqual(core.validarNomeCompleto("Maria da Silva").ok, true);
  assert.strictEqual(core.validarNomeCompleto("João Pedro de Souza").ok, true);
  assert.strictEqual(core.validarNomeCompleto("Maria").ok, false); // sem sobrenome
  assert.strictEqual(core.validarNomeCompleto("M Silva").ok, false); // parte curta
  assert.strictEqual(core.validarNomeCompleto("Mariaaaa Silva").ok, false); // repetição
  assert.strictEqual(core.validarNomeCompleto("Maria123 Silva").ok, false);
  assert.strictEqual(core.validarNomeCompleto("").campo, "nome");
});

teste("validarTelefoneBR confere DDD e faixa de celular/fixo", () => {
  assert.strictEqual(core.validarTelefoneBR("(35) 99999-0000").valor, "(35) 99999-0000");
  assert.strictEqual(core.validarTelefoneBR("+55 35 99999-0000").valor, "(35) 99999-0000");
  assert.strictEqual(core.validarTelefoneBR("(35) 3521-0000").valor, "(35) 3521-0000"); // fixo
  assert.strictEqual(core.validarTelefoneBR("(00) 99999-0000").ok, false); // DDD inexistente
  assert.strictEqual(core.validarTelefoneBR("(20) 99999-0000").ok, false); // DDD inexistente
  assert.strictEqual(core.validarTelefoneBR("(35) 89999-0000").ok, false); // 11 sem 9
  assert.strictEqual(core.validarTelefoneBR("(35) 91999-0000").ok, false); // faixa inválida
  assert.strictEqual(core.validarTelefoneBR("(35) 9521-0000").ok, false); // fixo começando 9
  assert.strictEqual(core.validarTelefoneBR("(35) 99999-9999").ok, false); // tudo repetido
  assert.strictEqual(core.validarTelefoneBR("123").campo, "telefone");
});

teste("validarDadosPaciente devolve o campo culpado", () => {
  assert.deepStrictEqual(
    core.validarDadosPaciente({ nome: "Maria Silva", telefone: "35999990000" }),
    { ok: true, nome: "Maria Silva", telefone: "(35) 99999-0000" }
  );
  assert.strictEqual(core.validarDadosPaciente({ nome: "Maria", telefone: "35999990000" }).campo, "nome");
  assert.strictEqual(core.validarDadosPaciente({ nome: "Maria Silva", telefone: "00999990000" }).campo, "telefone");
});

/* ---------- a11y: navegação por setas ---------- */
teste("proximoIndice navega com setas, volta nas pontas, Home/End", () => {
  assert.strictEqual(a11y.proximoIndice(0, 5, "ArrowRight"), 1);
  assert.strictEqual(a11y.proximoIndice(4, 5, "ArrowRight"), 0);
  assert.strictEqual(a11y.proximoIndice(0, 5, "ArrowLeft"), 4);
  assert.strictEqual(a11y.proximoIndice(2, 5, "ArrowDown"), 3);
  assert.strictEqual(a11y.proximoIndice(2, 5, "ArrowUp"), 1);
  assert.strictEqual(a11y.proximoIndice(3, 5, "Home"), 0);
  assert.strictEqual(a11y.proximoIndice(1, 5, "End"), 4);
  assert.strictEqual(a11y.proximoIndice(1, 5, "Tab"), -1);
  assert.strictEqual(a11y.proximoIndice(0, 0, "ArrowRight"), -1);
});

/* ---------- motion: loading e movimento reduzido ---------- */
teste("definirCarregando trava, anuncia busy e restaura o rótulo", () => {
  const classes = new Set();
  const botao = {
    innerHTML: "Confirmar agendamento",
    disabled: false,
    dataset: {},
    atributos: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
    },
    setAttribute(nome, valor) { this.atributos[nome] = valor; },
    removeAttribute(nome) { delete this.atributos[nome]; },
  };
  motion.definirCarregando(botao, true, "Confirmando…");
  assert.strictEqual(botao.disabled, true);
  assert.strictEqual(botao.atributos["aria-busy"], "true");
  assert.ok(classes.has("is-loading"));
  assert.match(botao.innerHTML, /spinner/);
  assert.match(botao.innerHTML, /Confirmando/);
  motion.definirCarregando(botao, false);
  assert.strictEqual(botao.disabled, false);
  assert.strictEqual(botao.atributos["aria-busy"], undefined);
  assert.strictEqual(botao.innerHTML, "Confirmar agendamento");
  motion.definirCarregando(null, true); // não lança
});

teste("movimentoReduzido é falso sem matchMedia (Node)", () => {
  assert.strictEqual(motion.movimentoReduzido(), false);
});

console.log("\n" + passaram + " testes dos módulos passaram.");
