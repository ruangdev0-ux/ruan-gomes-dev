"""Camada de dados com SQL explícito.

Produção: PostgreSQL via DATABASE_URL=postgresql://... (psycopg).
Local/teste: SQLite (mesmo SQL, placeholders traduzidos %s -> ?).
Nenhum ORM: as consultas de métricas são SQL legível, como pedido no plano.
"""
import os, sqlite3
from contextlib import contextmanager

DATABASE_URL = os.getenv("DATABASE_URL", "")
SQLITE_PATH = os.getenv("PONTEDADOS_DB", "pontedados.db")

SCHEMA = [
    """CREATE TABLE IF NOT EXISTS imports(
        id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL,
        total_rows INTEGER NOT NULL, valid_rows INTEGER NOT NULL,
        rejected_rows INTEGER NOT NULL, created_at TEXT NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS records(
        id INTEGER PRIMARY KEY AUTOINCREMENT, import_id INTEGER NOT NULL,
        occurred_on TEXT NOT NULL, description TEXT NOT NULL,
        category TEXT NOT NULL, amount_cents INTEGER NOT NULL,
        external_id TEXT NOT NULL, UNIQUE(import_id, external_id))""",
    "CREATE INDEX IF NOT EXISTS idx_records_category ON records(category)",
    "CREATE INDEX IF NOT EXISTS idx_records_date ON records(occurred_on)",
]
# PostgreSQL: SERIAL em vez de AUTOINCREMENT
SCHEMA_PG = [s.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY") for s in SCHEMA]

def _is_pg(): return DATABASE_URL.startswith(("postgres://", "postgresql://"))

@contextmanager
def conn():
    if _is_pg():
        import psycopg
        from psycopg.rows import dict_row
        c = psycopg.connect(DATABASE_URL, row_factory=dict_row)
        try:
            yield Pg(c); c.commit()
        except Exception:
            c.rollback(); raise
        finally: c.close()
    else:
        c = sqlite3.connect(SQLITE_PATH); c.row_factory = sqlite3.Row
        try:
            yield Sq(c); c.commit()
        except Exception:
            c.rollback(); raise
        finally: c.close()

class Sq:
    def __init__(self, c): self.c = c
    def execute(self, sql, params=()):
        return self.c.execute(sql.replace("%s", "?"), params)
    def query(self, sql, params=()):
        return [dict(r) for r in self.execute(sql, params).fetchall()]
    def one(self, sql, params=()):
        r = self.execute(sql, params).fetchone()
        return dict(r) if r else None
    def insert_id(self, sql, params=()):
        return self.execute(sql, params).lastrowid

class Pg:
    def __init__(self, c): self.c = c
    def execute(self, sql, params=()): return self.c.execute(sql, params)
    def query(self, sql, params=()): return self.execute(sql, params).fetchall()
    def one(self, sql, params=()): return self.execute(sql, params).fetchone()
    def insert_id(self, sql, params=()):
        return self.execute(sql + " RETURNING id", params).fetchone()["id"]

def init_db():
    with conn() as db:
        for stmt in (SCHEMA_PG if _is_pg() else SCHEMA):
            db.execute(stmt)
