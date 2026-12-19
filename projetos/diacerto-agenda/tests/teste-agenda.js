"use strict";
/* Testes unitários das regras puras da agenda (app.js, sem DOM). */
const assert = require("node:assert");
let total = 0;
const ok = (fn) => { fn(); total++; };

const { exemplos, validar, filtrar, resumo, escapar, conflito, taxaConfirmacao, paraCSV, normalizar } = require("../app.js");

const hoje = new Date(2026, 11, 19); // data fixa p/ teste determinístico
const itens = exemplos(hoje);

// Validação: sem nome / sem data / sem horário / status inválido barra
ok(() => assert.match(validar({ nome: "", data: "2026-12-19", hora: "09:00", status: "confirmado" }), /nome/));
ok(() => assert.match(validar({ nome: "Ana", data: "", hora: "09:00", status: "confirmado" }), /data/));
ok(() => assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "", status: "confirmado" }), /horário/));
ok(() => assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "09:00", status: "x" }), /status/));
ok(() => assert.strictEqual(validar({ nome: "Ana", data: "2026-12-19", hora: "09:00", status: "confirmado" }), null));
// Validação reforçada: data inexistente e hora fora do relógio
ok(() => assert.match(validar({ nome: "Ana", data: "2026-02-30", hora: "09:00", status: "confirmado" }), /data/));
ok(() => assert.match(validar({ nome: "Ana", data: "2026-13-01", hora: "09:00", status: "confirmado" }), /data/));
ok(() => assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "25:00", status: "confirmado" }), /Horário/));
ok(() => assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "9h30", status: "confirmado" }), /Horário/));

// Filtros e ordenação
ok(() => assert.strictEqual(filtrar(itens, "hoje", "", hoje).length, 4));
ok(() => assert.strictEqual(filtrar(itens, "semana", "", hoje).length, 6));
ok(() => assert.strictEqual(filtrar(itens, "retornos", "", hoje).length, 1));
ok(() => assert.strictEqual(filtrar(itens, "todos", "", hoje).length, 7));
const horas = filtrar(itens, "hoje", "", hoje).map((i) => i.hora);
ok(() => assert.deepStrictEqual(horas, [...horas].sort()));

// Busca: nome, serviço, inexistente e sem acento/caixa
ok(() => assert.strictEqual(filtrar(itens, "todos", "marina", hoje).length, 1));
ok(() => assert.strictEqual(filtrar(itens, "todos", "ninguém", hoje).length, 0));
ok(() => assert.strictEqual(filtrar(itens, "todos", "retorno", hoje).length, 2));
ok(() => assert.strictEqual(filtrar(itens, "todos", "avaliacao", hoje).length, 3)); // "Avaliação" sem acento
ok(() => assert.strictEqual(filtrar(itens, "todos", "SESSÃO", hoje).length, 2));
ok(() => assert.strictEqual(normalizar("  Avaliação ÇÃ "), "avaliacao ca"));

// Resumo acompanha mudança de status
ok(() => assert.deepStrictEqual(resumo(itens, hoje), { total: 4, confirmados: 2, faltas: 1, retornos: 1 }));
itens.find((i) => i.id === "ex2").status = "falta";
itens.find((i) => i.id === "ex3").status = "retorno";
ok(() => assert.deepStrictEqual(resumo(itens, hoje), { total: 4, confirmados: 1, faltas: 2, retornos: 2 }));
ok(() => assert.strictEqual(filtrar(itens, "retornos", "", hoje).length, 2));

// Criar válido aparece na lista e no resumo
itens.push({ id: "novo", nome: "Teste Novo", servico: "Avaliação", data: "2026-12-19", hora: "18:00", status: "confirmado", obs: "" });
ok(() => assert.strictEqual(resumo(itens, hoje).total, 5));
ok(() => assert.strictEqual(filtrar(itens, "hoje", "teste novo", hoje).length, 1));

// Escape de HTML (nome malicioso não quebra a tela)
ok(() => assert.strictEqual(escapar('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;"));

// Conflito: mesmo horário bloqueia, o próprio item não, falta libera o horário
ok(() => assert.strictEqual(conflito(itens, { id: "x", data: "2026-12-19", hora: "09:00" }), true));
ok(() => assert.strictEqual(conflito(itens, { id: "ex1", data: "2026-12-19", hora: "09:00" }), false));
ok(() => assert.strictEqual(conflito(itens, { id: "x", data: "2026-12-19", hora: "15:30" }), false)); // ex4 é falta
ok(() => assert.strictEqual(conflito(itens, { id: "x", data: "2026-12-20", hora: "09:00" }), false));

// Taxa de confirmação e CSV (cabeçalho, aspas escapadas, uma linha por item)
ok(() => assert.strictEqual(taxaConfirmacao(itens, hoje), 40));
ok(() => assert.match(paraCSV(itens), /"Nome";"Serviço"/));
const csv = paraCSV([{ nome: 'Ana "Beta"', servico: "Corte; barba", data: "2026-12-19", hora: "09:00", status: "confirmado", obs: "linha1" }]);
ok(() => assert.ok(csv.includes('"Ana ""Beta"""')));
ok(() => assert.strictEqual(csv.split("\n").length, 2));

console.log(`OK teste-agenda: ${total} asserções passaram.`);
