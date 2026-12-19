"use strict";
const assert = require("node:assert");
const { exemplos, validar, filtrar, resumo, escapar } = require("../app.js");

const hoje = new Date(2026, 11, 19); // sábado, data fixa p/ teste determinístico
const itens = exemplos(hoje);

// Validação: sem nome / sem data / sem horário barra com mensagem
assert.match(validar({ nome: "", data: "2026-12-19", hora: "09:00", status: "confirmado" }), /nome/);
assert.match(validar({ nome: "Ana", data: "", hora: "09:00", status: "confirmado" }), /data/);
assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "", status: "confirmado" }), /horário/);
assert.match(validar({ nome: "Ana", data: "2026-12-19", hora: "09:00", status: "x" }), /status/);
assert.strictEqual(validar({ nome: "Ana", data: "2026-12-19", hora: "09:00", status: "confirmado" }), null);

// Filtros
assert.strictEqual(filtrar(itens, "hoje", "", hoje).length, 4);
assert.strictEqual(filtrar(itens, "semana", "", hoje).length, 6);
assert.strictEqual(filtrar(itens, "retornos", "", hoje).length, 1);
assert.strictEqual(filtrar(itens, "todos", "", hoje).length, 7);
// Ordenação por data+hora
const horas = filtrar(itens, "hoje", "", hoje).map((i) => i.hora);
assert.deepStrictEqual(horas, [...horas].sort());

// Busca: existe e não existe
assert.strictEqual(filtrar(itens, "todos", "marina", hoje).length, 1);
assert.strictEqual(filtrar(itens, "todos", "ninguém", hoje).length, 0);
assert.strictEqual(filtrar(itens, "todos", "retorno", hoje).length, 2); // por serviço

// Resumo acompanha mudança de status
let r = resumo(itens, hoje);
assert.deepStrictEqual(r, { total: 4, confirmados: 2, faltas: 1, retornos: 1 });
itens.find((i) => i.id === "ex2").status = "falta";
itens.find((i) => i.id === "ex3").status = "retorno";
r = resumo(itens, hoje);
assert.deepStrictEqual(r, { total: 4, confirmados: 1, faltas: 2, retornos: 2 });
assert.strictEqual(filtrar(itens, "retornos", "", hoje).length, 2);

// Criar válido aparece na lista e no resumo
itens.push({ id: "novo", nome: "Teste Novo", servico: "Avaliação", data: "2026-12-19", hora: "18:00", status: "confirmado", obs: "" });
assert.strictEqual(resumo(itens, hoje).total, 5);
assert.strictEqual(filtrar(itens, "hoje", "teste novo", hoje).length, 1);

// Escape de HTML (nome malicioso não quebra a tela)
assert.strictEqual(escapar('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");

// Persistência: serializar/restaurar mantém os dados (mesmo formato do localStorage)
const restaurado = JSON.parse(JSON.stringify(itens));
assert.deepStrictEqual(restaurado, itens);

console.log("OK — todos os testes da agenda passaram.");
// v2: conflito, taxa e CSV
const { conflito, taxaConfirmacao, paraCSV } = require("../app.js");
assert.strictEqual(conflito(itens, { id:"x", data:"2026-12-19", hora:"09:00" }), true);
assert.strictEqual(conflito(itens, { id:"ex1", data:"2026-12-19", hora:"09:00" }), false);
assert.strictEqual(taxaConfirmacao(itens, hoje), 40);
assert.match(paraCSV(itens), /"Nome";"Serviço"/);
console.log("OK v2 agenda: conflito, taxa e CSV.");
