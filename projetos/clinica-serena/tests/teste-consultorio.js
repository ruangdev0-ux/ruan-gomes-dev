"use strict";
/* Testes da lógica pura. Rodar: node tests/teste-consultorio.js */
const assert = require("assert");
const app = require("../app.js");

let passaram = 0;
function teste(nome, fn) {
  fn();
  passaram++;
  console.log("ok - " + nome);
}

/* Datas: só dias úteis, quantidade certa, começa hoje se for dia útil */
teste("gerarDatas pula sábado e domingo", () => {
  // 2026-12-19 é sábado; próximos dias úteis começam segunda 21/12
  const datas = app.gerarDatas(new Date(2026, 11, 19), 5);
  assert.deepStrictEqual(datas, ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25"]);
});
teste("gerarDatas inclui hoje quando é dia útil", () => {
  const datas = app.gerarDatas(new Date(2026, 11, 21), 3); // segunda
  assert.deepStrictEqual(datas, ["2026-12-21", "2026-12-22", "2026-12-23"]);
});

/* Horários: grade completa, ocupação determinística, meu agendamento bloqueia */
teste("gerarHorarios retorna a grade inteira", () => {
  const horarios = app.gerarHorarios("2026-12-21", "helena-prado", []);
  assert.strictEqual(horarios.length, app.HORARIOS_BASE.length);
  horarios.forEach((h) => assert.strictEqual(typeof h.ocupado, "boolean"));
});
teste("ocupação simulada é determinística e parcial", () => {
  const a = app.gerarHorarios("2026-12-21", "helena-prado", []);
  const b = app.gerarHorarios("2026-12-21", "helena-prado", []);
  assert.deepStrictEqual(a, b);
  const ocupados = a.filter((h) => h.ocupado).length;
  assert.ok(ocupados < a.length, "precisa sobrar horário livre");
});
teste("horário já agendado pelo usuário fica indisponível", () => {
  const livre = app.gerarHorarios("2026-12-21", "helena-prado", []).find((h) => !h.ocupado);
  const meu = [{ id: "x", data: "2026-12-21", horario: livre.horario, profissionalId: "helena-prado" }];
  const depois = app.gerarHorarios("2026-12-21", "helena-prado", meu)
    .find((h) => h.horario === livre.horario);
  assert.strictEqual(depois.ocupado, true);
  assert.strictEqual(depois.meuAgendamento, true);
});

/* Validações */
teste("validarNome aceita nome com acento e rejeita curto/número", () => {
  assert.strictEqual(app.validarNome("  Maria   José Silva ").valor, "Maria José Silva");
  assert.strictEqual(app.validarNome("Al").ok, false);
  assert.strictEqual(app.validarNome("Maria123").ok, false);
  assert.strictEqual(app.validarNome("").ok, false);
});
teste("validarTelefone formata celular e fixo, rejeita inválido", () => {
  assert.strictEqual(app.validarTelefone("35999990000").valor, "(35) 99999-0000");
  assert.strictEqual(app.validarTelefone("(35) 3521-0000").valor, "(35) 3521-0000");
  assert.strictEqual(app.validarTelefone("9999").ok, false);
  assert.strictEqual(app.validarTelefone("35899990000").ok, false); // 11 dígitos sem 9
});

/* Criação de agendamento */
function horarioLivre(data, profissionalId) {
  return app.gerarHorarios(data, profissionalId, []).find((h) => !h.ocupado).horario;
}
teste("criarAgendamento válido gera protocolo e resumo", () => {
  const r = app.criarAgendamento({
    especialidadeId: "dermatologia", profissionalId: "helena-prado",
    data: "2026-12-21", horario: horarioLivre("2026-12-21", "helena-prado"),
    nome: "Maria Silva", telefone: "35999990000",
  }, []);
  assert.strictEqual(r.ok, true);
  assert.ok(/^SER-\d{5}$/.test(r.agendamento.protocolo));
  assert.strictEqual(r.agendamento.telefone, "(35) 99999-0000");
});
teste("criarAgendamento barra fim de semana, sem horário e profissional trocado", () => {
  const base = {
    especialidadeId: "dermatologia", profissionalId: "helena-prado",
    data: "2026-12-21", horario: horarioLivre("2026-12-21", "helena-prado"),
    nome: "Maria Silva", telefone: "35999990000",
  };
  assert.strictEqual(app.criarAgendamento({ ...base, data: "2026-12-20" }, []).ok, false); // domingo
  assert.strictEqual(app.criarAgendamento({ ...base, horario: null }, []).ok, false);
  assert.strictEqual(app.criarAgendamento({ ...base, profissionalId: "sofia-mendes" }, []).ok, false);
  assert.strictEqual(app.criarAgendamento({ ...base, nome: "" }, []).ok, false);
  assert.strictEqual(app.criarAgendamento({ ...base, telefone: "123" }, []).ok, false);
});
teste("conflito: segundo agendamento no mesmo horário é barrado", () => {
  const entrada = {
    especialidadeId: "pediatria", profissionalId: "sofia-mendes",
    data: "2026-12-22", horario: horarioLivre("2026-12-22", "sofia-mendes"),
    nome: "Maria Silva", telefone: "35999990000",
  };
  const primeiro = app.criarAgendamento(entrada, []);
  assert.strictEqual(primeiro.ok, true);
  const segundo = app.criarAgendamento(entrada, [primeiro.agendamento]);
  assert.strictEqual(segundo.ok, false);
});

/* Cancelamento libera o horário */
teste("cancelarAgendamento remove e libera o horário", () => {
  const entrada = {
    especialidadeId: "fisioterapia", profissionalId: "lucas-teixeira",
    data: "2026-12-23", horario: horarioLivre("2026-12-23", "lucas-teixeira"),
    nome: "João Souza", telefone: "35988887777",
  };
  const criado = app.criarAgendamento(entrada, []).agendamento;
  const depois = app.cancelarAgendamento([criado], criado.id);
  assert.deepStrictEqual(depois, []);
  const horario = app.gerarHorarios(entrada.data, entrada.profissionalId, depois)
    .find((h) => h.horario === entrada.horario);
  assert.strictEqual(horario.ocupado, false);
  // cancelar id inexistente não quebra nem remove os outros
  assert.strictEqual(app.cancelarAgendamento([criado], "nao-existe").length, 1);
});

/* Serialização e escape */
teste("serializar/desserializar faz ida e volta e tolera lixo", () => {
  const lista = [{ id: "a", data: "2026-12-21", horario: "08:00", profissionalId: "helena-prado" }];
  assert.deepStrictEqual(app.desserializar(app.serializar(lista)), lista);
  assert.deepStrictEqual(app.desserializar("não é json"), []);
  assert.deepStrictEqual(app.desserializar('{"a":1}'), []);
  assert.deepStrictEqual(app.desserializar('[{"id":1},null]'), []);
  assert.deepStrictEqual(app.desserializar(null), []);
});
teste("escapeHtml neutraliza tags e aspas", () => {
  assert.strictEqual(
    app.escapeHtml('<script>alert("x")</script>'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"
  );
});

console.log("\n" + passaram + " testes passaram.");
// v2: primeiro horário livre e ICS
const { primeiroHorarioLivre, gerarICS } = require("../app.js");
const livre = primeiroHorarioLivre("helena-prado", [], new Date(2026,11,19));
assert.ok(livre && livre.data && livre.horario);
assert.match(gerarICS({data:"2026-12-21",horario:"10:30",protocolo:"SER-00001",especialidadeNome:"Dermatologia",profissionalNome:"Dra. Helena Prado"}), /BEGIN:VCALENDAR[\s\S]*DTSTART:20261221T103000/);
console.log("OK v2 clínica: primeiro horário livre e ICS.");

/* ---------- Ampliação sênior: bordas da lógica pura ---------- */
teste("horário passado de hoje fica indisponível e o futuro livre segue livre", () => {
  const agora = new Date(2026, 11, 21, 10, 0); // segunda, 10h
  const horarios = app.gerarHorarios("2026-12-21", "helena-prado", [], agora);
  horarios.filter((h) => h.horario <= "10:00").forEach((h) => {
    assert.strictEqual(h.ocupado, true, h.horario);
    assert.strictEqual(h.passado, true, h.horario);
  });
  assert.ok(horarios.some((h) => h.horario > "10:00" && !h.passado));
});
teste("criarAgendamento barra passado, especialidade inexistente e horário fora da grade", () => {
  const base = {
    especialidadeId: "dermatologia", profissionalId: "helena-prado",
    data: "2026-12-21", horario: horarioLivre("2026-12-21", "helena-prado"),
    nome: "Maria Silva", telefone: "35999990000",
  };
  assert.strictEqual(app.criarAgendamento({ ...base, especialidadeId: "x" }, []).ok, false);
  assert.strictEqual(app.criarAgendamento({ ...base, horario: "07:00" }, []).ok, false);
  assert.strictEqual(app.criarAgendamento({ ...base, data: null }, []).ok, false);
  const passado = app.criarAgendamento({ ...base, agora: new Date(2027, 0, 1) }, []);
  assert.strictEqual(passado.ok, false);
  assert.match(passado.erro, /já passou/);
});
teste("criarAgendamento barra horário ocupado simulado", () => {
  const ocupado = app.gerarHorarios("2026-12-21", "helena-prado", []).find((h) => h.ocupado);
  assert.ok(ocupado, "grade precisa de algum ocupado para o teste");
  const r = app.criarAgendamento({
    especialidadeId: "dermatologia", profissionalId: "helena-prado",
    data: "2026-12-21", horario: ocupado.horario,
    nome: "Maria Silva", telefone: "35999990000",
  }, []);
  assert.strictEqual(r.ok, false);
});
teste("primeiroHorarioLivre respeita agendamentos e pula fim de semana", () => {
  const sabado = new Date(2026, 11, 19, 9, 0);
  const livre = app.primeiroHorarioLivre("sofia-mendes", [], sabado);
  assert.strictEqual(livre.data, "2026-12-21"); // segunda
  const ocupado = { id: "x", data: livre.data, horario: livre.horario, profissionalId: "sofia-mendes" };
  const proximo = app.primeiroHorarioLivre("sofia-mendes", [ocupado], sabado);
  assert.ok(proximo.data + proximo.horario > livre.data + livre.horario);
});
teste("gerarICS cruza a hora no DTEND e escapa o essencial", () => {
  const ics = app.gerarICS({
    data: "2026-12-21", horario: "17:40", protocolo: "SER-00002",
    especialidadeNome: "Pediatria", profissionalNome: "Dra. Sofia Mendes",
  });
  assert.match(ics, /DTSTART:20261221T174000/);
  assert.match(ics, /DTEND:20261221T183000/); // +50 min
  assert.match(ics, /UID:SER-00002@clinica-serena-demo/);
  assert.ok(ics.includes("\r\n"), "ICS usa CRLF");
});
teste("validarTelefone aceita fixo e celular formatados, rejeita letras a mais", () => {
  assert.strictEqual(app.validarTelefone("(35) 3521-0000").ok, true);
  assert.strictEqual(app.validarTelefone("35 99999-0000").valor, "(35) 99999-0000");
  assert.strictEqual(app.validarTelefone("359999900000").ok, false); // 12 dígitos
  assert.strictEqual(app.validarTelefone("").ok, false);
});
teste("formatarData devolve dia da semana em pt-BR", () => {
  assert.match(app.formatarData("2026-12-21"), /segunda-feira/);
});
teste("desserializar descarta itens incompletos mantendo os válidos", () => {
  const texto = JSON.stringify([
    { id: "a", data: "2026-12-21", horario: "08:00", profissionalId: "helena-prado" },
    { id: "b", data: "2026-12-21" },
    "lixo",
  ]);
  assert.strictEqual(app.desserializar(texto).length, 1);
});
console.log("\nTotal com ampliação: " + passaram + " testes da lógica passaram.");
