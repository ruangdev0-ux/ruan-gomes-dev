# Vista Alta Residencial

Projeto pessoal de portfólio de Ruan Gomes: uma construtora fictícia com
fachada interativa por andar, 48 unidades com status, planta esquemática,
simulação de entrada e parcela e agendamento de visita com protocolo —
tudo testável no navegador, sem backend e sem etapa de build.

Marca, empreendimento, pessoas e valores são fictícios e declarados como
demonstração na própria página. Foto do topo: Unsplash.

## Como abrir

Abra `index.html` direto no navegador (funciona via `file://`) ou sirva a
pasta:

```bash
npm start        # npx serve .
```

Fluxo de teste em 30 segundos: clique em **Testar fluxo** (escolhe uma
unidade disponível de 3 quartos e preenche a visita), confira planta e
simulação, confirme e receba o protocolo. Depois cancele em
**Minhas visitas** ou use **Restaurar demonstração** no rodapé.

## O que funciona

- **Fachada clicável**: 12 andares com barra de disponibilidade, estado
  ativo/esgotado e navegação por teclado (setas, Home, End).
- **48 unidades** (12 × 4) com status disponível / reservada / vendida,
  filtro por quartos e valor máximo, estado vazio com limpar filtros.
- **Planta esquemática** em SVG que muda com a tipologia (2 quartos com
  home office; 3 quartos com terceiro quarto), com descrição acessível.
- **Simulação** de entrada (10–60%) e parcela (120/240/360 meses, tabela
  Price com taxa fictícia declarada de 0,95% a.m.), anunciada via
  `aria-live`.
- **Agendamento de visita** com validação completa (nome, telefone com
  DDD e máscara, data real dentro de 6 meses, horário da agenda,
  duplicidade), loading discreto no confirmar, protocolo `VA-XXXXXX`,
  listagem e cancelamento.
- **Persistência local** versionada (ver abaixo), sem envio para servidor.

## Arquitetura

Scripts clássicos, sem ES modules e sem bundler — decisão deliberada para
a página abrir via `file://` em qualquer máquina, sem servidor:

| Arquivo | Papel |
| --- | --- |
| `index.html` | Estrutura semântica, skip-link, regiões `aria-live`, formulário rotulado |
| `styles.css` | Sistema visual: tokens, tipografia editorial (Fraunces + Inter), fachada, cards, estados, mobile, `prefers-reduced-motion` |
| `js/core.js` | Núcleo puro sem DOM: unidades, filtros, simulação, validação, máscara, protocolo e persistência. Exporta `window.VistaAltaCore` no navegador e `module.exports` no Node |
| `js/a11y.js` | Teclado da fachada, Esc com devolução de foco, anúncios para leitor de tela, rolagem que respeita movimento reduzido |
| `js/motion.js` | Reveal ao rolar (IntersectionObserver) e loading do botão; desligado com `prefers-reduced-motion` |
| `app.js` | Interface: estado, renderização e eventos sobre o núcleo. No Node, reexporta o núcleo para os testes |
| `tests/` | Unidade (núcleo) + interface (jsdom clicando na página real) |
| `assets/capa.svg` | Capa do projeto para portfólio |

O núcleo ser puro e compartilhado entre navegador e Node é o que permite
testar a regra de negócio sem navegador, e a interface sem duplicar regra.

## Persistência e robustez

As visitas ficam no `localStorage` do navegador, num envelope versionado:

```json
{ "versao": 2, "atualizadoEm": "…", "visitas": [ … ] }
```

- Chave principal `vista-alta-visitas-v2` e cópia do estado anterior em
  `vista-alta-visitas-v2-backup` a cada salvamento.
- Registro principal corrompido → recupera do backup e avisa na tela.
- Dados da versão 1 (array puro em `vista-alta-visitas-v1`) são migrados.
- Tudo corrompido → a demonstração recomeça limpa, sem quebrar a página.
- Visitas com formato inválido ou duplicadas são descartadas na leitura
  (sanitização), com teto de 50 registros.
- `QuotaExceededError` ou storage indisponível → aviso claro e o estado
  continua na tela (memória), sem fingir que salvou.

## Acessibilidade

- `:focus-visible` forte em todos os interativos (anel azul no claro,
  âmbar sobre foto/fachada) e skip-link para a fachada.
- `aria-pressed` em andares, unidades e filtros; `aria-label` completo
  nas unidades (quartos, área, valor, status).
- Fachada navegável por setas/Home/End; Enter/Espaço nativos do botão;
  foco restaurado no elemento equivalente após cada re-render.
- Erros de formulário com `role="alert"`, `aria-invalid` e foco no campo.
- `aria-live` na simulação, na confirmação e nos avisos (toast).
- Esc fecha menu/toast devolvendo o foco; alvos de toque ≥ 44px;
  contraste de texto ≥ 4.5:1; `prefers-reduced-motion` desliga
  animações, reveal e rolagem suave.

## Testes

```bash
npm test            # unidade + interface
npm run test:unidade
npm run test:dom
```

Os testes de interface usam **jsdom** e clicam na página real: fachada,
teclado, filtros, estado vazio, escolha de unidade, simulador,
validações, loading, protocolo, duplicidade, cancelar, restaurar, menu,
Esc, recarregar do `localStorage`, recuperação de backup, migração da
v1, dados corrompidos e nome malicioso escapado (XSS).

Para rodar fora da pasta do projeto (sem `node_modules` aqui), instale o
jsdom em `/tmp` — o teste o encontra automaticamente:

```bash
mkdir -p /tmp/vista-alta-test && cd /tmp/vista-alta-test && npm i jsdom
```

Ou simplesmente `npm install` na raiz do projeto (jsdom é
`devDependency`).

## Limites conhecidos (declarados)

- **Sem backend**: visitas existem só neste navegador; não há envio,
  e-mail, confirmação real nem sincronização entre aparelhos.
- **Valores e taxa são fictícios**; a simulação não é proposta de
  financiamento e não inclui seguros, TR ou amortização SAC.
- **Planta esquemática** sem escala; áreas e preços são gerados por
  fórmula determinística para a demonstração ser sempre a mesma.
- **Foto do topo** vem do Unsplash (rede); sem internet, o hero usa o
  fundo escuro da identidade e o restante funciona igual.
- Testes de interface rodam em jsdom (sem layout real): medidas de
  toque, contraste e comportamento em aparelho físico foram conferidos
  por regra de CSS, não em dispositivo.
