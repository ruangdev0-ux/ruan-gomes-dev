"""PonteDados API — importa CSV bagunçado, valida, limpa, mede e exporta.

Segurança: upload limitado (5 MB / 10 mil linhas), extensão .csv, SQL
parametrizado, headers de segurança, API key opcional via PONTEDADOS_API_KEY.
Dados de demonstração são fictícios e declarados.
"""
import csv, io, os
from datetime import datetime, timezone
from fastapi import FastAPI, File, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from . import db
from .cleaning import REQUIRED, clean_row, normalize_header

MAX_BYTES, MAX_ROWS = 5 * 1024 * 1024, 10_000
from contextlib import asynccontextmanager
@asynccontextmanager
async def lifespan(_app):
    db.init_db(); yield
app = FastAPI(title="PonteDados API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173").split(","),
                   allow_methods=["GET", "POST"], allow_headers=["*"])

@app.middleware("http")
async def security_headers(request, call_next):
    r = await call_next(request)
    r.headers.update({"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY",
                      "Referrer-Policy": "no-referrer"})
    return r

def require_key(x_api_key: str | None):
    expected = os.getenv("PONTEDADOS_API_KEY")
    if expected and x_api_key != expected:
        raise HTTPException(401, "API key inválida ou ausente")

@app.get("/health")
def health(): return {"status": "ok", "service": "pontedados-api"}

@app.post("/imports", status_code=201)
async def create_import(file: UploadFile = File(...), x_api_key: str | None = Header(None)):
    require_key(x_api_key)
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(422, "envie um arquivo .csv")
    raw = await file.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES: raise HTTPException(413, "arquivo acima de 5 MB")
    try: text = raw.decode("utf-8-sig")
    except UnicodeDecodeError: raise HTTPException(422, "CSV precisa estar em UTF-8")
    reader = csv.DictReader(io.StringIO(text))
    headers = {normalize_header(h) for h in (reader.fieldnames or [])}
    missing = [f for f in REQUIRED if f not in headers]
    if missing: raise HTTPException(422, f"colunas obrigatórias ausentes: {', '.join(missing)}")
    valid, errors, seen = [], [], set()
    rows = list(reader)
    if len(rows) > MAX_ROWS: raise HTTPException(413, "máximo de 10 mil linhas por importação")
    for i, row in enumerate(rows, start=2):
        try:
            rec = clean_row(row, i)
            if rec["external_id"] in seen: raise ValueError(f"linha {i}: id duplicado '{rec['external_id']}'")
            seen.add(rec["external_id"]); valid.append(rec)
        except ValueError as e:
            errors.append(str(e))
    with db.conn() as c:
        imp_id = c.insert_id(
            "INSERT INTO imports(filename,total_rows,valid_rows,rejected_rows,created_at) VALUES(%s,%s,%s,%s,%s)",
            (file.filename, len(rows), len(valid), len(errors), datetime.now(timezone.utc).isoformat()))
        for r in valid:
            c.execute("INSERT INTO records(import_id,occurred_on,description,category,amount_cents,external_id) VALUES(%s,%s,%s,%s,%s,%s)",
                      (imp_id, r["occurred_on"], r["description"], r["category"], r["amount_cents"], r["external_id"]))
    return {"id": imp_id, "filename": file.filename, "total_rows": len(rows),
            "valid_rows": len(valid), "rejected_rows": len(errors), "errors": errors[:50]}

@app.get("/imports")
def list_imports():
    with db.conn() as c:
        return c.query("SELECT * FROM imports ORDER BY id DESC LIMIT 50")

@app.get("/imports/{import_id}/metrics")
def metrics(import_id: int):
    with db.conn() as c:
        if not c.one("SELECT id FROM imports WHERE id=%s", (import_id,)):
            raise HTTPException(404, "importação não encontrada")
        total = c.one("""SELECT COUNT(*) AS records, COALESCE(SUM(amount_cents),0) AS total_cents,
            COALESCE(SUM(CASE WHEN amount_cents>0 THEN amount_cents ELSE 0 END),0) AS income_cents,
            COALESCE(SUM(CASE WHEN amount_cents<0 THEN amount_cents ELSE 0 END),0) AS expense_cents,
            MIN(occurred_on) AS first_date, MAX(occurred_on) AS last_date
            FROM records WHERE import_id=%s""", (import_id,))
        by_cat = c.query("""SELECT category, COUNT(*) AS records, SUM(amount_cents) AS total_cents
            FROM records WHERE import_id=%s GROUP BY category ORDER BY ABS(SUM(amount_cents)) DESC""", (import_id,))
        by_month = c.query("""SELECT substr(occurred_on,1,7) AS month, COUNT(*) AS records,
            SUM(amount_cents) AS total_cents FROM records WHERE import_id=%s
            GROUP BY substr(occurred_on,1,7) ORDER BY month""", (import_id,))
    return {"import_id": import_id, **total, "by_category": by_cat, "by_month": by_month}

@app.get("/imports/{import_id}/records")
def records(import_id: int, category: str | None = None, q: str | None = None,
            limit: int = Query(100, ge=1, le=500)):
    sql, params = "SELECT * FROM records WHERE import_id=%s", [import_id]
    if category: sql += " AND category=%s"; params.append(category)
    if q: sql += " AND description LIKE %s"; params.append(f"%{q}%")
    sql += " ORDER BY occurred_on DESC, id DESC LIMIT %s"; params.append(limit)
    with db.conn() as c: return c.query(sql, tuple(params))

@app.get("/imports/{import_id}/export.csv")
def export(import_id: int):
    with db.conn() as c:
        rows = c.query("""SELECT occurred_on,description,category,amount_cents,external_id
            FROM records WHERE import_id=%s ORDER BY occurred_on,id""", (import_id,))
    if not rows: raise HTTPException(404, "sem registros para exportar")
    out = io.StringIO(); w = csv.writer(out)
    w.writerow(["data", "descricao", "categoria", "valor", "external_id"])
    for r in rows:
        w.writerow([r["occurred_on"], r["description"], r["category"],
                    f"{r['amount_cents']/100:.2f}", r["external_id"]])
    return PlainTextResponse(out.getvalue(), media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="pontedados-{import_id}.csv"'})
