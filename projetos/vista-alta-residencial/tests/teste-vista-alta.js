/* Testes de unidade do núcleo (js/core.js via app.js). Sem DOM. */
const assert = require("assert");
const L = require("../app.js");
let total = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); total++; };
const igual = (a, b, msg) => { assert.strictEqual(a, b, msg); total++; };

/* --- Unidades: 12 andares x 4 = 48, status dos três tipos --- */
const u = L.gerarUnidades();
igual(u.length, 48, "48 unidades");
igual(new Set(u.map((x) => x.id)).size, 48, "ids únicos");
for (let andar = 1; andar <= 12; andar++) {
  igual(u.filter((x) => x.andar === andar).length, 4, `4 unidades no ${andar}º andar`);
}
["disponivel", "reservada", "vendida"].forEach((s) =>
  ok(u.some((x) => x.status === s), `existe unidade ${s}`));
ok(u.every((x) => x.quartos === 2 || x.quartos === 3), "2 ou 3 quartos");
ok(u.every((x) => x.preco > 0 && x.area > 0), "preço e área positivos");
igual(JSON.stringify(L.gerarUnidades()), JSON.stringify(u), "geração determinística");

/* --- Filtros --- */
igual(L.filtrarUnidades(u, { andar: 8 }).length, 4);
ok(L.filtrarUnidades(u, { quartos: "3" }).every((x) => x.quartos === 3));
ok(L.filtrarUnidades(u, { quartos: "2" }).every((x) => x.quartos === 2));
ok(L.filtrarUnidades(u, { valorMax: "450000" }).every((x) => x.preco <= 450000));
igual(L.filtrarUnidades(u, {}).length, 48, "sem filtro = tudo");
igual(L.filtrarUnidades(u, { andar: 8, quartos: "3", valorMax: "1" }).length, 0, "filtro impossível = vazio");
igual(L.filtrarUnidades(null, {}).length, 0, "lista nula não quebra");
ok(L.filtrarUnidades(u, { quartos: "abc", valorMax: "xyz" }).length >= 0, "filtro inválido não quebra");

/* --- Simulação: matemática e limites --- */
const s = L.simular(500000, 20, 240);
igual(s.entrada, 100000);
igual(s.financiado, 400000);
ok(s.parcela > 3000 && s.parcela < 5000, "parcela plausível");
ok(L.simular(500000, 60, 240).parcela < L.simular(500000, 10, 240).parcela, "entrada maior, parcela menor");
ok(L.simular(500000, 20, 360).parcela < L.simular(500000, 20, 120).parcela, "prazo maior, parcela menor");
igual(L.simular(0, 20, 240).parcela, 0, "preço zero = zeros");
igual(L.simular("lixo", 20, 240).entrada, 0, "preço inválido = zeros");
igual(L.simular(500000, 999, 240).entradaPct, 60, "entrada limitada a 60%");
igual(L.simular(500000, -5, 240).entradaPct, 10, "entrada limitada a 10%");
igual(L.simular(500000, 20, 999).meses, 240, "prazo fora da lista volta a 240");
ok(isFinite(L.simular(500000, NaN, NaN).parcela), "NaN não vaza para a tela");

/* --- Telefone --- */
igual(L.mascaraTelefone("35999990000"), "(35) 99999-0000");
igual(L.mascaraTelefone("3533334444"), "(35) 3333-4444");
igual(L.mascaraTelefone(""), "");
igual(L.mascaraTelefone("359999900001234"), "(35) 99999-0000", "corta excedente");
igual(L.mascaraTelefone(null), "");

/* --- Validação da visita --- */
const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
const valida = { nome: "Marina Costa", telefone: "(35) 99999-0000", data: amanha, hora: "10:30", unidadeId: "801" };
igual(L.validarVisita(valida), "");
igual(L.validarVisita({ ...valida, nome: "A" }), "", "nome curto continua aceito");
ok(L.validarVisita({ ...valida, nome: "  " }).includes("nome"));
ok(L.validarVisita({ ...valida, telefone: "123" }).includes("telefone"));
ok(L.validarVisita({ ...valida, telefone: "(05) 99999-0000" }).includes("telefone"), "DDD inválido");
ok(L.validarVisita({ ...valida, telefone: "(35) 89999-0000" }).includes("telefone"), "celular sem 9");
ok(L.validarVisita({ ...valida, data: "" }).includes("data"));
ok(L.validarVisita({ ...valida, data: "2020-01-01" }).includes("passou"));
ok(L.validarVisita({ ...valida, data: "2099-02-31" }).includes("inválida"), "31/02 rejeitado");
const daquiAUmAno = new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10);
ok(L.validarVisita({ ...valida, data: daquiAUmAno }).includes("6 meses"), "data longe demais");
ok(L.validarVisita({ ...valida, hora: "" }).includes("horário"));
ok(L.validarVisita({ ...valida, hora: "23:59" }).includes("Horário"), "horário fora da agenda");
ok(L.validarVisita({ ...valida, unidadeId: "" }).includes("unidade"));
igual(L.validarVisitaDetalhada({ ...valida, telefone: "123" }).campo, "telefone", "campo do erro p/ aria-invalid");
igual(L.validarVisitaDetalhada(valida).campo, "");
ok(L.dataValida("2026-02-28") && !L.dataValida("2026-02-30") && !L.dataValida("28/02/2026"));

/* --- Protocolo --- */
ok(/^VA-[A-Z0-9]{6}$/.test(L.gerarProtocolo()), "formato VA-XXXXXX");
ok(/^VA-[A-Z0-9]{6}$/.test(L.gerarProtocolo(() => 0.0000001)), "aleatório extremo mantém formato");

/* --- Persistência versionada: salvar, migrar, corromper, quota --- */
function storageFalso(inicial) {
  const dados = { ...(inicial || {}) };
  return {
    dados,
    getItem: (k) => (k in dados ? dados[k] : null),
    setItem: (k, v) => { dados[k] = String(v); },
    removeItem: (k) => { delete dados[k]; }
  };
}
const visita = {
  id: "v1", nome: "Marina Costa", telefone: "35999990000", data: amanha,
  hora: "10:30", unidadeId: "801", unidadeNumero: "801", protocolo: "VA-ABC123"
};

let st = storageFalso();
igual(L.carregarVisitas(st).origem, "vazio");
igual(L.salvarVisitas(st, [visita]).ok, true);
const envelope = JSON.parse(st.dados[L.CHAVE]);
igual(envelope.versao, 2, "envelope versionado");
ok(envelope.atualizadoEm, "carimbo de atualização");
let carga = L.carregarVisitas(st);
igual(carga.origem, "v2");
igual(carga.visitas.length, 1);
igual(carga.visitas[0].telefone, "(35) 99999-0000", "telefone sanitizado com máscara");

/* backup guarda o estado anterior a cada salvamento */
L.salvarVisitas(st, []);
ok(st.dados[L.CHAVE_BACKUP].includes("VA-ABC123"), "backup com estado anterior");
igual(L.carregarVisitas(st).visitas.length, 0);

/* principal corrompido -> recupera do backup */
st.dados[L.CHAVE] = "{quebrado";
carga = L.carregarVisitas(st);
igual(carga.origem, "backup");
igual(carga.visitas.length, 1, "visita recuperada do backup");

/* tudo corrompido -> recomeça limpo, sem lançar */
st = storageFalso({ [L.CHAVE]: "###", [L.CHAVE_BACKUP]: "###" });
carga = L.carregarVisitas(st);
igual(carga.origem, "corrompido");
igual(carga.visitas.length, 0);

/* migração da v1 (array puro da versão anterior) */
st = storageFalso({ [L.CHAVE_V1]: JSON.stringify([visita]) });
carga = L.carregarVisitas(st);
igual(carga.origem, "v1");
igual(carga.visitas.length, 1);

/* sanitização descarta lixo e duplicados, limita a 50 */
const lixo = [visita, visita, null, "x", { id: "v2" },
  { ...visita, id: "v3", protocolo: "errado" }, { ...visita, id: "v4", data: "2026-02-31" }];
igual(L.sanitizarVisitas(lixo).length, 1, "só a visita íntegra sobrevive");
igual(L.sanitizarVisitas("não é lista").length, 0);
const muitas = Array.from({ length: 80 }, (_, i) => ({ ...visita, id: "v" + i }));
igual(L.sanitizarVisitas(muitas).length, L.MAX_VISITAS, "teto de visitas salvas");

/* quota estourada -> {ok:false, motivo:quota}, sem lançar */
const stQuota = {
  getItem: () => null,
  setItem: () => { const e = new Error("cheio"); e.name = "QuotaExceededError"; throw e; }
};
const rQuota = L.salvarVisitas(stQuota, [visita]);
igual(rQuota.ok, false);
igual(rQuota.motivo, "quota");
igual(L.salvarVisitas(null, [visita]).motivo, "indisponivel");
igual(L.carregarVisitas(null).visitas.length, 0);

/* --- Escape e moeda --- */
igual(L.escapar('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
ok(L.dinheiro(500000).includes("500.000"));
ok(L.dinheiro("lixo").includes("0"), "moeda inválida vira R$ 0");

console.log(`OK — ${total} verificações de unidade do Vista Alta passaram.`);
