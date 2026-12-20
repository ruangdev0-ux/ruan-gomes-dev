import React, { useState } from "react";
import { createRoot } from "react-dom/client";
const API = import.meta.env.VITE_API_URL || "http://localhost:8000";
const brl = c => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function App() {
  const [result, setResult] = useState(null), [metrics, setMetrics] = useState(null), [err, setErr] = useState("");
  async function upload(e) {
    setErr(""); const fd = new FormData(); fd.append("file", e.target.files[0]);
    const r = await fetch(`${API}/imports`, { method: "POST", body: fd });
    const body = await r.json();
    if (!r.ok) return setErr(body.detail || "Erro na importação");
    setResult(body);
    setMetrics(await (await fetch(`${API}/imports/${body.id}/metrics`)).json());
  }
  return <main style={{ fontFamily: "system-ui", maxWidth: 860, margin: "2rem auto", padding: 16 }}>
    <h1>PonteDados</h1><p>Importe um CSV (data, descricao, categoria, valor). Dados fictícios de demonstração.</p>
    <input type="file" accept=".csv" onChange={upload} aria-label="Enviar CSV" />
    {err && <p role="alert">{err}</p>}
    {result && <section><h2>Importação #{result.id}</h2>
      <p>{result.valid_rows} válidas · {result.rejected_rows} rejeitadas</p>
      {result.errors.map((e, i) => <p key={i}>⚠ {e}</p>)}
      <a href={`${API}/imports/${result.id}/export.csv`}>Exportar CSV limpo</a></section>}
    {metrics && <section><h2>Métricas</h2><p>Saldo {brl(metrics.total_cents)} · Entradas {brl(metrics.income_cents)} · Saídas {brl(metrics.expense_cents)}</p>
      {metrics.by_category.map(c => <p key={c.category}>{c.category}: {brl(c.total_cents)} ({c.records})</p>)}</section>}
  </main>;
}
createRoot(document.getElementById("root")).render(<App />);
