"""Validação e limpeza de linhas CSV. Regras puras e testáveis."""
import re
from datetime import datetime
from decimal import Decimal, InvalidOperation

REQUIRED = ("data", "descricao", "categoria", "valor")
ALIASES = {"date": "data", "description": "descricao", "category": "categoria",
           "amount": "valor", "id": "external_id", "external_id": "external_id"}

def normalize_header(h):
    h = (h or "").strip().lower()
    return ALIASES.get(h, h)

def parse_amount(raw):
    """Aceita 1.234,56 / 1234.56 / R$ 99,90 -> centavos (int)."""
    s = re.sub(r"[R$\s]", "", str(raw or ""))
    if not s: raise ValueError("valor vazio")
    if "," in s: s = s.replace(".", "").replace(",", ".")
    try: v = Decimal(s)
    except InvalidOperation: raise ValueError(f"valor inválido: {raw!r}")
    if v == 0: raise ValueError("valor zero")
    return int((v * 100).to_integral_value())

def parse_date(raw):
    s = str(raw or "").strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y"):
        try: return datetime.strptime(s, fmt).date().isoformat()
        except ValueError: pass
    raise ValueError(f"data inválida: {raw!r}")

def clean_row(row, line):
    """Retorna dict limpo ou levanta ValueError com motivo legível."""
    r = {normalize_header(k): (v.strip() if isinstance(v, str) else v) for k, v in row.items() if k}
    for f in REQUIRED:
        if not r.get(f): raise ValueError(f"linha {line}: campo '{f}' vazio")
    desc = re.sub(r"\s+", " ", r["descricao"])[:200]
    cat = re.sub(r"\s+", " ", r["categoria"]).title()[:60]
    return {"occurred_on": parse_date(r["data"]), "description": desc,
            "category": cat, "amount_cents": parse_amount(r["valor"]),
            "external_id": (r.get("external_id") or f"linha-{line}")[:80]}
