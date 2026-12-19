# DiaCerto Agenda

![Capa do projeto](assets/capa.png)

Projeto pessoal de portfólio: uma agenda enxuta para acompanhar o dia —
quem vem, quem confirmou, quem faltou e quem precisa de retorno.

**Dados fictícios.** Nomes e compromissos de exemplo são inventados e ficam
salvos apenas no navegador de quem abre a página. Sem login, sem servidor.

## O que funciona

- **CRUD completo**: criar, editar (botão ou clique no cartão) e excluir
  compromissos, com validação por campo (nome, data real, horário válido,
  limites de tamanho) e erro ligado ao campo via `aria-invalid`.
- **Bloqueio de conflito**: dois compromissos no mesmo dia e horário não
  salvam; compromisso marcado como falta libera o horário.
- **Status** por compromisso (confirmado, aguardando confirmação, falta,
  retorno pendente), trocável direto na lista, com resumo do dia, taxa de
  confirmação e visão dos próximos 7 dias recalculando na hora.
- **Filtros combináveis**: hoje / semana / retornos / todos, por status,
  por dia da semana e pelos cartões do resumo.
- **Busca sem acento nem caixa** (“avaliacao” encontra “Avaliação”), com
  estado vazio tratado e botão para limpar busca e filtros.
- **Exportação CSV** (separador `;`, aspas escapadas, BOM para o Excel).
- **Persistência segura** no `localStorage`: formato versionado, backup da
  última versão boa, recuperação automática de dado corrompido e
  tratamento de cota cheia sem quebrar a tela.
- **Acessibilidade**: skip-link, foco visível forte, diálogo com foco
  preso e retorno do foco, `Esc` fecha, atalho `/` foca a busca,
  `prefers-reduced-motion` respeitado, alvos de toque ≥ 44px e contraste
  AA nos textos (≥ 4,5:1).
- **Responsivo**: hero com foto real, painéis empilhados e ações em largura
  total no celular.

## Arquitetura

HTML, CSS e JavaScript puro, **sem framework, sem build e sem ES
modules** — abre direto pelo `index.html` (`file://`) ou por qualquer
servidor estático. A separação é em camadas clássicas, carregadas em
ordem por `<script>` comum:

```text
agenda/
├── index.html          # estrutura, skeleton inicial, skip-link, aria
├── styles.css          # design system: tokens, escala, estados, responsivo
├── js/
│   ├── core.js         # persistência versionada/backup/recuperação/quota
│   │                   # + validação completa + saneamento de dados
│   ├── a11y.js         # diálogo (foco preso/retorno/Esc), atalho "/",
│   │                   # erros por campo, anúncios p/ leitor de tela
│   └── motion.js       # reveal suave + loading em botões (salvar/exportar)
├── app.js              # regras puras da agenda (testáveis) + ligação c/ a tela
├── tests/
│   ├── teste-agenda.js # regras: validação, filtros, busca, conflito, CSV
│   ├── teste-core.js   # core: migração v1, backup, corrupção, quota
│   └── teste-dom.js    # simulação jsdom clicando nos fluxos da tela
├── assets/capa.png     # capa do portfólio/GitHub
└── package.json        # só scripts (test/start); zero dependências
```

Cada camada de `js/` expõe um objeto global (`DiaCertoCore`,
`DiaCertoA11y`, `DiaCertoMotion`) e também `module.exports`, para ser
testável no Node sem mudar o código do navegador. O `app.js` usa as
camadas quando presentes e mantém fallbacks simples se alguma faltar —
a agenda nunca depende de uma única peça para abrir.

### Decisões

- **Formato salvo versionado** (`{ versao: 2, salvoEm, itens }`) na mesma
  chave de sempre (`diacerto-agenda-v1`). O formato antigo (array puro) é
  migrado na leitura, sem perder dados de quem já tinha usado a página.
- **Backup antes de sobrescrever**: a versão anterior válida vai para
  `diacerto-agenda-v1:backup`. Se o dado principal corromper, a agenda
  volta do backup e avisa na tela. Se a cota do navegador encher, o
  backup é sacrificado primeiro e, se ainda assim não couber, a pessoa é
  avisada e a agenda segue funcionando em memória.
- **Saneamento na entrada**: item vindo do armazenamento só entra se tiver
  id único, nome, data e hora reais e status válido — dado adulterado ou
  de versão antiga não quebra a renderização.
- **Diálogo nativo com reforço**: usa `showModal()` quando existe e cai
  para atributo `open` + trap de foco manual quando não existe, sempre
  devolvendo o foco a quem abriu.
- **Movimento com freio**: reveal e microinterações desligam com
  `prefers-reduced-motion`; o skeleton inicial é discreto e some na
  primeira renderização.

## Como rodar

Abra `index.html` no navegador, ou sirva a pasta:

```bash
npm start            # python3 -m http.server 8000
# depois abra http://localhost:8000
```

## Como testar

```bash
npm test
```

Roda três suítes em Node, sem instalar nada no projeto:

1. `teste-agenda.js` — regras puras (validação, filtros, busca sem
   acento, resumo, conflito, taxa, CSV).
2. `teste-core.js` — persistência com `localStorage` falso: migração,
   backup, recuperação de corrupção, cota cheia, armazenamento bloqueado.
3. `teste-dom.js` — simulação de navegador com jsdom clicando nos fluxos
   (criar, conflito, editar, status, filtros, busca, vazio, Esc/foco,
   atalho `/`, menu, exportar com loading, excluir, restaurar e
   recuperação de backup). O jsdom **não** é dependência do projeto;
   sem ele a suíte avisa e é pulada. Para rodá-la, instale fora da pasta:

```bash
mkdir -p /tmp/diacerto-test-deps && cd /tmp/diacerto-test-deps
npm install --no-save jsdom
cd - && NODE_PATH=/tmp/diacerto-test-deps/node_modules npm test
```

## Limites honestos

- Sem login, sem backend e sem banco de dados: cada navegador tem sua
  própria cópia dos dados; limpar os dados do navegador apaga a agenda.
- Sem envio de mensagens, lembretes automáticos ou sincronização entre
  aparelhos.
- A foto do hero vem do Unsplash (precisa de internet); sem conexão, o
  fundo verde da identidade segura a tela.
- Próxima evolução planejada: API com autenticação e lembretes.

## Autor

Ruan Gomes — projeto de estudo e portfólio, construído como parte da
transição para a área de tecnologia. Marca e dados fictícios, sem cliente
real por trás.
