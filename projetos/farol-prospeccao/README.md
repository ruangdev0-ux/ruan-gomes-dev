# Farol Prospecção

> Quem abordar primeiro, hoje.

Projeto pessoal de portfólio de Ruan Gomes: um radar de prospecção que calcula a **nota de prioridade (0–100)** de cada empresa pelos sinais observados, organiza a **lista do dia** com retornos em **2, 4 ou 7 dias**, controla o **status** de cada abordagem e gera a **mensagem pronta para copiar** — o envio é sempre manual, feito por quem usa.

Marca, empresas, pessoas e contatos são fictícios e declarados na interface. Sem backend, sem conta, sem rastreamento: os dados ficam no navegador de quem abre (`localStorage`).

![Capa do Farol Prospecção](assets/capa.svg)

## Como testar (30 segundos)

Abra `index.html` direto no navegador — funciona em `file://`, sem servidor e sem instalar nada — ou sirva a pasta:

```bash
npm start   # opcional: npx serve .
```

Fluxo guiado na própria página: **Testar fluxo** preenche um prospecto de exemplo → salve → copie a mensagem pronta dele → **Marcar como enviado** e veja o retorno pular para daqui a 2 dias. Tudo que aparece na tela funciona: busca (atalho `/` ou `Ctrl+K`), filtro por segmento e status, KPIs clicáveis, trocar status no card, adiar retorno, editar, excluir, exportar CSV e restaurar os exemplos.

## O que o projeto demonstra

- **Priorização explicável**: nota = base + peso do sinal (sem site, site antigo, Instagram ativo, indicação) + bônus de status/retorno vencendo. Quem vence retorno hoje vem primeiro; empate desempata por nota, retorno e nome — ordem estável, sem a lista "pular" a cada render.
- **Cadência de retorno**: hoje ou em 2/4/7 dias; marcar como contatado agenda o retorno em 2 dias; adiar soma 2 dias.
- **Mensagem pronta com trava de qualidade**: o texto é gerado a partir de segmento, cidade e sinal, é editável, tem contagem de caracteres e só copia/marca enviado se passar na validação (nem vazia, nem curta demais, nem com placeholder esquecido).
- **Contato opcional validado**: WhatsApp/telefone (com ou sem máscara/DDI), e-mail ou `@` do Instagram. Vazio é válido — prospecto salvo antes desse campo continua funcionando.
- **Cópia robusta**: Clipboard API → `execCommand` com seleção preservada → texto selecionado com instrução de cópia manual. Sucesso e erro têm feedback visual e anunciado para leitor de tela.

## Arquitetura

Scripts **clássicos** de propósito (sem ES modules, sem bundler): é o que permite abrir o `index.html` do disco e tudo funcionar. Cada arquivo tem uma responsabilidade e expõe um namespace global:

| Arquivo | Papel |
|---|---|
| `index.html` | Estrutura semântica, hero, diálogo, regiões `aria-live`, esqueleto de carregamento |
| `styles.css` | Design tokens, componentes, cards de prioridade, responsivo, `prefers-reduced-motion`, impressão |
| `js/core.js` | Domínio puro e testável: nota, ordenação, filtros, validação (prospecto/contato/mensagem), mensagem, CSV, persistência versionada. Não toca no DOM |
| `js/a11y.js` | Foco do diálogo (guardar/restaurar, Esc), anúncios `aria-live`, atalho de busca, campo inválido |
| `js/motion.js` | Reveal ao rolar, contagem dos KPIs, fim do carregamento — tudo desligado com movimento reduzido |
| `app.js` | Camada fina de interface: render, eventos e ligação dos módulos. No Node, reexporta o núcleo (compatibilidade com testes antigos) |
| `tests/` | Unidade do núcleo + interface com jsdom clicando em tudo |

### Persistência versionada

- **v2 (atual)**: chave `farol-prospeccao-v2` com envelope `{ versao, salvoEm, dados }` e cópia de segurança em `farol-prospeccao-v2-backup` (o último estado bom antes de cada gravação).
- **Migração**: a chave antiga `farol-prospeccao-v1` (array puro) é lida e migrada automaticamente.
- **Corrupção**: JSON quebrado cai para o backup; se tudo estiver quebrado, volta aos exemplos e avisa — nunca trava a página. Registros irrecuperáveis são descartados, tipos são coagidos e ids duplicados são desempatados.
- **Quota**: se o navegador estiver sem espaço, o salvamento tenta de novo liberando o backup; se ainda assim falhar, avisa para exportar o CSV em vez de fingir que salvou.
- **Sem `localStorage`** (contexto restrito): o app roda em memória e avisa que vale só para a sessão.

### Acessibilidade

Skip-link para a lista, `:focus-visible` desenhado em tudo que é interativo, alvos de toque de no mínimo 44px, contraste de texto pensado para leitura (coral escurecido em texto pequeno), badges que não dependem só de cor, toast e resumo da lista em `aria-live`, diálogo com Esc/clique fora e retorno de foco para quem abriu, erro de formulário com `aria-invalid` e foco no campo culpado, atalho `/` ou `Ctrl+K` para a busca e respeito a `prefers-reduced-motion`.

## Testes

```bash
npm test            # unidade + interface
npm run test:unidade
npm run test:dom
```

- **Unidade** (`tests/teste-farol.js`): sem dependências. Cobre nota, ordenação, filtros, validações, mensagem, CSV, escape anti-XSS e toda a persistência (migração, corrupção, backup, quota, storage negado).
- **Interface** (`tests/teste-dom.js`): carrega o `index.html` real no jsdom, executa os scripts na ordem e clica em tudo — menu, KPIs, busca e atalhos, filtros, status, adiar, mensagem, copiar nos três caminhos (API, fallback e manual), diálogo (salvar, erro, contato inválido, editar, Esc, cancelar), guia de teste, excluir, CSV e restaurar.

O jsdom **não** é dependência do projeto (o site não precisa instalar nada). Para rodar a parte de interface, instale fora da pasta do projeto:

```bash
mkdir -p /tmp/farol-jsdom && cd /tmp/farol-jsdom && npm init -y && npm i jsdom
```

Sem jsdom, `npm test` roda a unidade e avisa que a parte de interface foi pulada — sem fingir que passou.

## Decisões e limites

- **Sem backend por escolha**: é uma demonstração de portfólio; sincronizar entre aparelhos, login e envio automático estão fora do escopo — e o envio manual é parte do conceito (quem aborda revisa e envia).
- **Foto do hero** vem do Unsplash (rede); sem internet, o hero cai para o fundo petróleo da marca e o restante funciona igual. Fontes também têm fallback local.
- **Retorno em dias corridos relativos** ("em 2 dias"), sem calendário de datas: simples de entender na demonstração; um produto real guardaria a data alvo.
- **Nota é heurística transparente**, não modelo estatístico: os pesos estão em `js/core.js` (`SINAIS`) e podem ser ajustados sem tocar na interface.
- Os dados de exemplo podem ser restaurados a qualquer momento pelo rodapé; exportar CSV é a forma de levar a lista para fora do navegador.
