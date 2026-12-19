# Estante Viva — diário de decisões fullstack

> **A gente decide. E esquece o porquê.**
> Estante Viva registra cada decisão importante como um **livro numa estante** — contexto, escolha, motivo e confiança. Depois, você volta, registra o que aconteceu e aprende com a própria história.

Projeto pessoal original de **Ruan Gomes**, feito para demonstrar construção fullstack com clareza de produto: quem abre entende problema, solução e stack em segundos, e testa tudo sem pedir ajuda.

## O problema → a solução

| | |
|---|---|
| **Problema** | Decisão sem registro vira achismo. Meses depois, ninguém lembra por que escolheu aquilo — nem se funcionou. |
| **Solução** | Registrar em 1 minuto, revisar depois com o resultado real e enxergar padrões nas próprias escolhas. |
| **Diferencial visual** | Nada de painel genérico: a interface é uma estante. A lombada mostra categoria, título, confiança e status; ao clicar, o livro abre em duas páginas. |

## Testar em 30 segundos (sem instalar nada)

Abra **`teste-celular/index.html`** no celular ou no navegador. É um arquivo único, sem dependência externa, com:

- **Hero que explica** problema, solução e stack logo na primeira tela;
- **Demo guiada em 3 toques** — abrir um livro, registrar uma decisão, revisar o resultado (cada passo executa a ação de verdade);
- **Prova técnica visível** na página, com botão de verificação ao vivo da demo;
- Busca, filtros, criação, revisão, exclusão e restauração da demonstração — tudo clicável.

## Stack e arquitetura

```
┌────────────────────┐   JSON/REST    ┌────────────────────┐   SQL    ┌──────────┐
│  React + Vite      │ ─────────────► │  Node (API REST)   │ ───────► │  SQLite  │
│  src/main.jsx      │ ◄───────────── │  server/index.js   │ ◄─────── │ decisões │
│  src/styles.css    │                │  auth demo + CRUD  │          │ sessões  │
└────────────────────┘                └────────────────────┘          └──────────┘
```

- **Frontend:** React + Vite, componentes com estado previsível, design tokens em CSS, mobile-first.
- **Backend:** Node.js com API REST JSON — `POST /api/login`, `GET/POST /api/decisions`, `PATCH/DELETE /api/decisions/:id`, `POST /api/decisions/:id/review`, `GET /api/metrics`.
- **Banco:** SQLite local (`node:sqlite`), criado ao rodar.
- **Validação no servidor:** decisão sem título, contexto ou escolha é rejeitada — regra de negócio não depende do front.
- **Auth:** login demonstrativo com token de sessão persistido no banco.

## O que funciona

- Login demo já preenchido (`demo@estante.local` / `demo1234`)
- CRUD completo de decisões + revisão de resultado (aberta → revisar → concluída)
- Busca textual e filtros por status e categoria, com estado vazio e recuperação
- Métricas ao vivo: total, para revisar, concluídos e confiança média
- Feedback em toda ação (toast), erro claro com caminho de volta
- Acessibilidade: foco visível, alvo de toque ≥ 48px, contraste forte, `aria-live`, `prefers-reduced-motion`, link de pular conteúdo

## Qualidade e testes

```bash
npm test        # 4/4 — health/login, seed/métricas/busca, CRUD/revisão, validação
npm run build   # build Vite de produção
npm start       # sobe API + front em http://127.0.0.1:4173
```

- **API:** suíte `node:test` exercitando o servidor real (sem mock de banco).
- **Demo celular:** QA automatizado clicando nos elementos da versão visual premium — hero, demo guiada, busca, filtros, formulário, revisão, exclusão, verificação ao vivo e restauração (**23/23 verificações** na entrega de 19/12/2026).
- **Regra da casa:** nenhum botão decorativo. Se está na tela, funciona.

## Decisões de construção (o porquê)

1. **Clareza antes de efeito:** a primeira tela responde “o que é, para quem, com o que foi feito” antes de qualquer animação.
2. **Metáfora com função:** a estante não é enfeite — lombada = resumo escaneável; livro aberto = detalhe completo.
3. **Demo sem fricção:** arquivo único testável no celular, porque recrutador não instala projeto para avaliar.
4. **Honestidade de escopo:** dados fictícios declarados; nada de cliente, métrica ou resultado inventado.

## Limites honestos

Login e dados são demonstrativos, banco é local e não há multiusuário. Para produção real faltariam: senha com hash forte, HTTPS, backup, isolamento por usuário e deploy. **Nada publicado sem aprovação do Ruan.**
