# FechaCerto CRM

> Quem chamou, não se perde.

Projeto pessoal de portfólio de Ruan Gomes: um CRM de interessados com funil
arrastável em 5 etapas, cadastro completo, filtros, busca, indicadores que
recalculam na hora e exportação CSV — tudo funcionando de verdade no
navegador, sem backend.

Marca, pessoas, empresas, contatos e valores são **fictícios** (demonstração).
Os dados ficam só no `localStorage` do navegador de quem abre a página.
Foto do hero: Unsplash.

## Como testar

Abra `index.html` direto no navegador (funciona em `file://`) ou sirva a pasta:

```bash
npm start   # npx serve .
```

Roteiro de 30 segundos, também descrito na própria página:

1. Clique em **Testar fluxo** e salve o interessado já preenchido.
2. Mova o card para **Proposta** (arrastando, pelas setas do card ou focando
   o card e apertando `←`/`→`) e veja os indicadores mudarem.
3. Busque por um nome que não existe e limpe o filtro no estado vazio.
4. Exporte o CSV e abra no Excel/Planilhas: acentos e colunas chegam certos.

## O que funciona

- **Funil em 5 etapas** (Novo → Em contato → Proposta → Fechado → Perdido)
  com arrastar e soltar, setas no card e teclado (`←`/`→` no card focado,
  `Enter` edita, `Esc` fecha o formulário).
- **Cadastrar, editar e excluir** interessados com nome, empresa, segmento,
  valor estimado, contato (e-mail ou telefone com DDD), origem, etapa e
  próxima ação.
- **Validação robusta**: valor aceita `2500`, `2.500`, `2.500,00` e
  `R$ 2.500,00`, rejeita negativo, texto, infinito e valores acima do teto
  de sanidade; contato, se preenchido, precisa ser e-mail válido ou telefone
  brasileiro plausível. Erros aparecem junto ao campo (`aria-invalid` +
  mensagem) e o foco vai para o primeiro campo inválido.
- **Filtros por etapa e origem, busca** por nome, empresa, segmento, contato
  e próxima ação (ignora acento e caixa) e **indicadores clicáveis** que
  filtram o funil e recalculam a cada mudança.
- **Exportação CSV** com BOM e separador `;` para o Excel pt-BR, aspas
  escapadas e proteção contra injeção de fórmula em planilha.
- **Persistência versionada** no `localStorage` (detalhes abaixo), com
  backup automático, recuperação de corrupção, migração do formato antigo
  e tratamento de quota cheia sem derrubar a interface.
- **Estados de interface**: skeleton discreto na partida, carregamento em
  salvar/exportar (`aria-busy`), estado vazio com ações, alerta de erro de
  armazenamento com atalho para exportar CSV e toast de confirmação.

## Acessibilidade

- `:focus-visible` em todos os elementos interativos (botões, links, cards,
  campos, toast) — a versão anterior não tinha nenhum estilo de foco.
- Skip-link para o funil, regiões `aria-live` para indicadores, resumo da
  lista e anúncios de movimentação/cadastro, `aria-pressed` nos filtros.
- Diálogo com foco inicial no primeiro campo, `Esc` fecha, clique no fundo
  fecha e o foco **retorna** para quem abriu (com fallback manual de
  armadilha de foco quando `<dialog>` nativo não existe).
- Alternativa completa ao arrastar pelo teclado, alvos de toque de no
  mínimo 44px e contraste de texto pensado para leitura (≥ 4.5:1 nos textos
  principais e secundários sobre papel/cartão).
- `prefers-reduced-motion` respeitado no CSS e no JavaScript: reveal,
  contagem dos indicadores, skeleton e rolagem suave viram estado final
  direto.

## Arquitetura

Site estático, sem build e sem dependências em tempo de execução. Scripts
**clássicos** (não ES modules) em ordem fixa, para a página abrir direto do
disco em `file://`, onde módulos são bloqueados por CORS:

```
index.html          estrutura, hero, painel, diálogo, regiões aria-live
styles.css          sistema visual: tokens, tipografia, colunas/cards,
                    estados de arrasto, skeleton, mobile com snap
js/core.js          núcleo puro, sem DOM: etapas, validação de valor e
                    contato, indicadores, filtros, movimentação, CSV,
                    exemplos e persistência versionada
js/a11y.js          anunciador aria-live, controle do diálogo (foco, Esc,
                    retorno), botão com estado de carregamento
js/motion.js        reveal ao rolar, contagem dos indicadores, skeleton,
                    rolagem suave — tudo com movimento reduzido
app.js              interface: renderização do funil/indicadores, eventos,
                    arrastar e soltar, formulário, exportação
tests/teste-crm.js  testes unitários do núcleo (Node, sem dependências)
tests/teste-dom.js  testes de interface com jsdom clicando em tudo
assets/capa.svg     capa do projeto
```

Cada módulo expõe `window.FechaCerto.<módulo>` no navegador e
`module.exports` no Node, o que permite testar o núcleo sem DOM.
`app.js` reexporta o núcleo no Node, então `require("./app.js")` continua
funcionando como na primeira versão.

### Persistência

Envelope versionado em `fechacerto-crm-v2`:

```json
{ "versao": 2, "salvoEm": "2026-12-19T00:00:00.000Z", "leads": [ ... ] }
```

- Antes de gravar, o conteúdo anterior **íntegro** vira backup em
  `fechacerto-crm-v2-backup`.
- Leitura tolerante, nesta ordem: envelope atual → backup → formato legado
  `fechacerto-crm-v1` (array solto, migrado automaticamente) → exemplos
  fictícios. Corrupção é sinalizada na tela com alerta e orientação.
- Cada registro lido é sanitizado: inválidos são descartados, ids
  duplicados/ausentes são regenerados e contato inválido de versões
  antigas não derruba o interessado.
- Quota cheia (`QuotaExceededError`): tenta gravar liberando o backup e,
  se ainda assim falhar, avisa na tela orientando exportar o CSV. Salvar
  nunca lança exceção para a interface.

## Testes

```bash
npm test          # unitários + interface
npm run test:unit # só o núcleo
npm run test:dom  # só a interface (jsdom)
```

- **Unitários** (`tests/teste-crm.js`): parsing de valor, validação de
  contato e do interessado, indicadores, filtros/busca, movimentação com
  limites, CSV (incl. anti-fórmula), persistência (ida e volta, backup,
  corrupção, migração, sanitização, quota).
- **Interface** (`tests/teste-dom.js`): jsdom carregando a página real e
  clicando em tudo — menu, navegação por etapa, testar fluxo, cadastro
  válido/inválido, edição, exclusão (confirmando e desistindo), setas,
  teclado, arrastar e soltar, filtros, busca, estado vazio, indicadores,
  CSV, restaurar, diálogo (Esc, fundo, foco de retorno), toast, alerta de
  corrupção, migração e recarregamento com os mesmos dados.

O jsdom é só ferramenta de teste (não é dependência do site): o teste
procura em `node_modules` local e, se não encontrar, em `/tmp/jsdomtest`.
Para rodar em outra máquina: `npm install --no-save jsdom && npm test`.

## Decisões e limites

- **Sem backend de propósito**: é um projeto de portfólio testável em
  qualquer lugar. Não há login, sincronização entre aparelhos nem
  compartilhamento; limpar os dados do navegador apaga o funil (o CSV é a
  forma de guardar uma cópia).
- **Scripts clássicos em vez de ES modules**: troca a sintaxe moderna de
  módulos pela garantia de abrir em `file://` sem servidor. A modularidade
  é mantida por arquivo e namespace.
- **Arrastar e soltar é HTML5 nativo**: funciona com mouse; no toque, as
  setas do card e o campo Etapa do formulário cobrem a movimentação (o
  funil mobile rola com snap entre colunas).
- **Confirmação de exclusão usa `confirm()` nativo**: simples e acessível
  o bastante para a demonstração; um produto real trocaria por diálogo
  próprio com desfazer.
- **Fontes e foto vêm de CDN** (Google Fonts/Unsplash): sem internet, a
  página cai para fontes do sistema e fundo em gradiente, sem quebrar.
- **Teto de valor** de R$ 10 milhões e limites de tamanho nos campos são
  sanidade contra digitação errada, não regra de negócio.

## Estrutura de dados de um interessado

```js
{
  id: "l1",
  nome: "Marina Costa",
  empresa: "Studio Costa",
  segmento: "Beleza",
  valor: 1800,                    // número, em reais
  contato: "(35) 99999-0101",     // e-mail ou telefone com DDD (opcional)
  origem: "Instagram",            // Instagram | Indicação | Google | WhatsApp | Site
  etapa: "novo",                  // novo | contato | proposta | fechado | perdido
  acao: "Responder hoje"          // próxima ação
}
```
