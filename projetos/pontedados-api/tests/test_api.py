import os, tempfile
os.environ["PONTEDADOS_DB"] = tempfile.mktemp(suffix=".db")
from fastapi.testclient import TestClient
from app import db
from app.cleaning import clean_row, parse_amount, parse_date
from app.main import app
import pytest

db.init_db(); client = TestClient(app)
CSV = ("data,descricao,categoria,valor,external_id\n"
       "05/01/2026,  Venda   balcão ,vendas,\"1.234,56\",a1\n"
       "2026-01-06,Aluguel,fixo,\"-800,00\",a2\n"
       "32/13/2026,Quebrada,vendas,10,a3\n"
       "2026-01-07,Duplicada,vendas,10,a1\n"
       "2026-01-08,,vendas,10,a4\n")

def upload():
    return client.post("/imports", files={"file": ("demo.csv", CSV, "text/csv")})

def test_health(): assert client.get("/health").json()["status"] == "ok"
def test_parse_amount_br(): assert parse_amount("R$ 1.234,56") == 123456
def test_parse_amount_us(): assert parse_amount("1234.56") == 123456
def test_parse_date_br(): assert parse_date("05/01/2026") == "2026-01-05"
def test_clean_row_normalizes():
    r = clean_row({"data": "2026-01-05", "descricao": " a  b ", "categoria": "vendas", "valor": "10,00"}, 2)
    assert r["description"] == "a b" and r["category"] == "Vendas" and r["amount_cents"] == 1000

def test_import_flow_metrics_records_export():
    r = upload(); assert r.status_code == 201, r.text
    body = r.json(); assert body["valid_rows"] == 2 and body["rejected_rows"] == 3
    assert len(body["errors"]) == 3
    iid = body["id"]
    m = client.get(f"/imports/{iid}/metrics").json()
    assert m["records"] == 2 and m["total_cents"] == 43456
    assert m["income_cents"] == 123456 and m["expense_cents"] == -80000
    assert {c["category"] for c in m["by_category"]} == {"Vendas", "Fixo"}
    assert m["by_month"][0]["month"] == "2026-01"
    recs = client.get(f"/imports/{iid}/records", params={"category": "Vendas"}).json()
    assert len(recs) == 1 and recs[0]["description"] == "Venda balcão"
    exp = client.get(f"/imports/{iid}/export.csv")
    assert exp.status_code == 200 and "1234.56" in exp.text and "external_id" in exp.text

def test_rejects_non_csv():
    assert client.post("/imports", files={"file": ("x.txt", "a", "text/plain")}).status_code == 422
def test_rejects_missing_columns():
    r = client.post("/imports", files={"file": ("x.csv", "a,b\n1,2", "text/csv")})
    assert r.status_code == 422 and "ausentes" in r.text
def test_metrics_404(): assert client.get("/imports/99999/metrics").status_code == 404
def test_security_headers():
    assert client.get("/health").headers["x-content-type-options"] == "nosniff"
