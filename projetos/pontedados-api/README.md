# PonteDados API

Projeto pessoal de Ruan Gomes. Importa CSV bagunçado de vendas/financeiro,
valida e limpa linha a linha, rejeita duplicados com motivo legível, grava com
**SQL explícito** (sem ORM), entrega métricas por categoria/mês e exporta o
CSV limpo. Dados de demonstração são fictícios e declarados.

## Stack
- **Python + FastAPI** (API REST, OpenAPI em `/docs`)
- **PostgreSQL** em produção via `DATABASE_URL` (psycopg, SQL parametrizado);
  SQLite local/teste com o mesmo SQL
- **React + Vite** (`frontend/`) consumindo a API
- **pytest** (10 testes) + CI GitHub Actions no repositório de origem
- **Docker** + docker-compose com PostgreSQL e healthcheck

## Rodar
```bash
pip install -r requirements-dev.txt
uvicorn app.main:app --reload        # http://localhost:8000/docs
# ou tudo junto:
docker compose up --build            # API + PostgreSQL
python -m pytest -q                  # testes
```
Demo sem instalar nada: https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/pontedados-api/
(mesmas regras de limpeza/métricas, tudo clicável, arquivo único `index.html`).

## Fluxo
1. `POST /imports` — upload `.csv` com `data,descricao,categoria,valor[,external_id]`.
   Aceita `05/01/2026` e `1.234,56`. Retorna válidas/rejeitadas e erros por linha.
2. `GET /imports/{id}/metrics` — saldo, entradas, saídas, por categoria e por mês (SQL `GROUP BY`).
3. `GET /imports/{id}/records?category=&q=` — registros limpos com filtro/busca.
4. `GET /imports/{id}/export.csv` — CSV limpo para baixar.
5. `GET /health` — healthcheck.

Exemplo pronto para importar: `exemplo.csv`.

## Decisões
- **Dinheiro em centavos (inteiro)**: nunca float para valor monetário.
- **SQL explícito**: métricas são consultas legíveis (`SUM`, `CASE`, `GROUP BY`),
  prova de SQL forte em vez de ORM escondendo a consulta.
- **Rejeitar sem perder o lote**: linha ruim entra no relatório de erros,
  o resto importa. Duplicado por `external_id` é rejeitado.
- **SQLite só local/teste**: mesmo código roda em PostgreSQL trocando
  `DATABASE_URL`; placeholder traduzido numa camada fina (`app/db.py`).

## Segurança e QA
- Upload limitado a 5 MB / 10 mil linhas, só `.csv` UTF-8, colunas validadas.
- SQL sempre parametrizado (sem concatenar entrada do usuário).
- Headers `nosniff`/`DENY`/`no-referrer`; CORS restrito por `CORS_ORIGINS`.
- API key opcional: defina `PONTEDADOS_API_KEY` e envie `X-API-Key` no upload.
- Container roda como usuário sem privilégio; segredos só por variável de ambiente.
- Testes cobrem parsing BR/US, limpeza, importação com erros/duplicado,
  métricas, filtro, exportação, rejeições e headers.

## Limitações honestas
- Sem autenticação de usuário/multi-tenant (API key única opcional).
- Importação síncrona; arquivo gigante pediria fila/job assíncrono.
- Demo do celular replica as regras no navegador; a fonte da verdade é a API.

## Decisões técnicas

**Problema:** planilha de vendas/financeiro chega bagunçada, com data e valor no formato brasileiro, linha duplicada e linha errada no meio do lote.

**Decisões:**
- Dinheiro em centavos, como número inteiro. Valor monetário em float acumula erro de arredondamento; centavo inteiro não.
- SQL explícito, sem ORM. As métricas são consultas legíveis com SUM, CASE e GROUP BY, e a consulta fica visível para quem lê o código.
- Linha ruim não derruba o lote. Ela entra no relatório de erros com o motivo, o resto importa. Duplicado por identificador externo é rejeitado.
- Mesmo SQL em PostgreSQL e em SQLite local/teste, trocando só a conexão. Teste roda sem subir banco.

**Resultado:** importação com erros por linha, métricas por categoria e mês, exportação do CSV limpo. 10 testes pytest cobrindo parsing brasileiro, limpeza, duplicado, métricas, filtro, exportação e rejeições, rodando no CI.
