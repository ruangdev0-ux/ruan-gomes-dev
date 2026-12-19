# Clínica Serena — agendamento simulado

![Capa do projeto](assets/capa.svg)

Projeto pessoal de portfólio: página de uma clínica **fictícia** com fluxo
completo de agendamento de consulta, funcionando só no navegador.

**Demonstração testável:** https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/clinica-serena/

## O que faz

- Apresentação da clínica, 4 especialidades e 5 profissionais fictícios.
- Agendamento em 5 passos: especialidade → profissional (filtrado pela
  especialidade) → dia (próximos 10 dias úteis, segunda a sexta) → horário
  (grade de 8h às 17h40, com horários ocupados riscados) → nome e telefone
  com validação.
- Confirmação com resumo completo e número de protocolo.
- "Meus agendamentos": lista salva no navegador, com cancelamento que
  libera o horário na hora.
- Horário já agendado pelo próprio usuário fica indisponível (sem conflito).
- Estados vazios e mensagens de erro claras; acessível (labels, foco
  visível, botões reais com `aria-pressed`/`aria-label`); responsivo.

## Tecnologias

HTML, CSS e JavaScript puro, sem framework e sem build. A lógica
(datas, horários, validações, conflito, cancelamento, serialização)
fica em funções puras testáveis em `app.js`.

## Como rodar

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

Testes da lógica (Node):

```bash
node tests/teste-consultorio.js
```

## Limites honestos

- Clínica, profissionais, registros e horários ocupados são **fictícios**;
  a ocupação é simulada de forma determinística no código.
- **Sem backend**: nada é enviado para servidor nenhum. Os agendamentos
  ficam no `localStorage` do navegador e somem se os dados do site forem
  apagados.
- Não confirma consulta real, não envia WhatsApp/e-mail e não tem login.
  Próxima evolução natural: API com banco de dados e confirmação real.

## Estrutura

```text
consultorio/
├── index.html          # tela
├── styles.css          # identidade visual própria
├── app.js              # lógica separada e testável
├── assets/capa.svg     # capa do portfólio/GitHub
├── tests/              # testes da lógica em Node
└── README.md
```

## Testes

```bash
npm test
```

Projeto pessoal de **Ruan Gomes**, com marca e dados fictícios. Feito para
demonstrar fluxo completo, validação, estados vazios e persistência local —
sem backend e sem cliente real por trás.

## v2 (19/12/2026)
Visual premium, passos do agendamento, resumo ao vivo, botão “Primeiro horário livre”, download .ics, convênios e FAQ. Fluxo completo testável no navegador, dados fictícios no localStorage.
