# DiaCerto Agenda

![Capa do projeto](assets/capa.svg)

Projeto pessoal de portfólio: uma agenda enxuta para acompanhar o dia —
quem vem, quem confirmou, quem faltou e quem precisa de retorno.

**Dados fictícios.** Nomes e compromissos de exemplo são inventados e ficam
salvos apenas no navegador de quem abre a página.

**Demonstração testável:** https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/diacerto-agenda/

## O que funciona

- Criar, editar e excluir compromissos, com validação (sem nome, data ou
  horário, não salva e mostra o erro).
- Status por compromisso: confirmado, aguardando confirmação, falta e
  retorno pendente — trocável direto na lista.
- Filtros: hoje, próximos 7 dias, retornos pendentes e todos.
- Busca por nome ou serviço, com estado vazio tratado.
- Resumo do dia no topo: total, confirmados, faltas e retornos.
- Persistência em `localStorage`: fechar e reabrir mantém os dados.
- Layout responsivo, utilizável no celular.

## Tecnologias

HTML, CSS e JavaScript puro, sem framework e sem etapa de build.
A lógica (validação, filtros, resumo) fica separada da tela e coberta por
testes em Node.

## Como rodar

Abra `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# depois abra http://localhost:8000
```

Testes da lógica:

```bash
node tests/teste-agenda.js
```

## Limites honestos

- Sem login, sem backend e sem banco de dados: cada navegador tem sua
  própria cópia dos dados.
- Sem envio de mensagens ou lembretes automáticos.
- Próxima evolução planejada: API com autenticação e lembretes.

## Autor

Ruan Gomes — projeto de estudo e portfólio, construído como parte da
transição para a área de tecnologia.

## Estrutura

```text
agenda/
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
Visual premium, guia “Teste em 30 segundos”, taxa de confirmação, semana, próximo atendimento, bloqueio de conflito de horário e exportação CSV. Testável de verdade no navegador, dados fictícios no localStorage.
