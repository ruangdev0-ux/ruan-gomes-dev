# Clínica Serena — agendamento simulado

![Capa do projeto](assets/capa.png)

Projeto pessoal de portfólio de **Ruan Gomes**: página de uma clínica
**fictícia** com fluxo completo de agendamento de consulta, funcionando
só no navegador — sem backend, sem build e sem framework.

## O que faz

- Hero cinematográfico com foto real, apresentação da clínica,
  4 especialidades e 5 profissionais fictícios.
- Agendamento guiado em passos clicáveis, com resumo ao vivo:
  especialidade → profissional (filtrado pela especialidade) →
  dia (próximos 10 dias úteis, segunda a sexta) → horário
  (grade de 8h às 17h40, ocupados riscados, passados bloqueados) →
  nome e telefone com máscara e validação em duas camadas.
- Atalho **“Primeiro horário livre”** que já seleciona dia e horário.
- Confirmação com resumo completo, número de protocolo e download do
  arquivo **.ics** para o calendário do celular.
- **“Meus agendamentos”**: lista persistida no navegador, com
  **remarcar** (a consulta antiga só cai depois da confirmação do novo
  horário), **cancelar** (libera o horário na hora) e .ics por item.
- Convênios fictícios selecionáveis, que aparecem no resumo e na
  confirmação, e FAQ em acordeão nativo.
- Estados vazios, de erro e de sucesso desenhados; loading discreto no
  botão de confirmar, com trava contra duplo clique.

## Arquitetura

Scripts clássicos (sem ES modules), para abrir direto via `file://`
ou qualquer servidor estático. Cada módulo tem uma responsabilidade e
é opcional: se um não carregar, `app.js` usa o fallback e o fluxo
continua.

```text
consultorio/
├── index.html              # estrutura semântica, ARIA, skip-link
├── styles.css              # sistema visual único (tokens → componentes)
├── app.js                  # dados fictícios, lógica pura testável e fluxo
├── js/
│   ├── core.js             # persistência versionada + validação complementar
│   ├── a11y.js             # teclado nos chips, foco, anúncios aria-live
│   └── motion.js           # reveal suave, loading, rolagem respeitosa
├── assets/capa.png         # capa do portfólio/GitHub
├── tests/
│   ├── teste-consultorio.js  # lógica pura (datas, horários, conflito, ICS…)
│   └── teste-modulos.js      # storage, validação, teclado e loading
├── package.json
└── README.md
```

### Decisões

- **Lógica pura separada da tela.** Datas, ocupação simulada
  determinística, validações, conflito, cancelamento e geração do
  .ics são funções sem DOM em `app.js`, testáveis em Node.
- **Persistência versionada com rede de segurança** (`js/core.js`):
  envelope `{ versao: 2, atualizadoEm, agendamentos }`, backup da
  gravação anterior, recuperação automática se a cópia principal
  corromper, migração do formato antigo (v1, array puro), sanitização
  com deduplicação e teto de itens, e tratamento de quota cheia
  (sacrifica backup/legado e tenta de novo; se falhar, a interface
  avisa que o agendamento vale só na sessão — nunca quebra em silêncio).
- **Validação em duas camadas.** `app.js` valida o formato básico;
  `core.js` complementa com nome e sobrenome, DDD existente e faixa
  válida de celular/fixo. O erro marca o campo com `aria-invalid` e
  move o foco até ele.
- **Acessibilidade como comportamento, não enfeite** (`js/a11y.js`):
  setas/Home/End dentro dos grupos de dias, horários, especialidades,
  convênios e passos; foco restaurado quando a lista re-renderiza e
  destruiria o botão focado; `Esc` fecha menu/confirmação devolvendo
  o foco; região `aria-live` anuncia seleções e resultados;
  `aria-pressed` coerente em tudo que alterna; skip-link; alvos de
  toque ≥ 44px; contraste AA conferido por cálculo.
- **Movimento com consentimento** (`js/motion.js`): reveal suave via
  `IntersectionObserver`, mas sem JS, sem suporte ou com
  `prefers-reduced-motion`, o conteúdo aparece direto — animação
  nunca esconde informação. A rolagem suave também respeita a
  preferência, e o loading do confirmar encurta com movimento reduzido.
- **Identidade própria.** Ameixa, rosa e pêssego com gradientes,
  sombras em camadas tingidas de ameixa e tipografia Inter + Fraunces
  (itálico de destaque). Nenhuma marca real por trás.

## Como rodar

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# depois acesse http://localhost:8000
```

## Testes

```bash
npm test
```

Roda as duas suítes em Node, sem dependências:

- `tests/teste-consultorio.js` — 21 testes da lógica pura: dias úteis,
  grade e ocupação determinística, horário passado, conflito,
  cancelamento que libera, primeiro horário livre, .ics com virada de
  hora, serialização tolerante a lixo e escape de HTML.
- `tests/teste-modulos.js` — 15 testes dos módulos: sanitização,
  ida e volta do envelope v2 com backup, migração v1, recuperação de
  corrupção, quota cheia, storage indisponível, validação de
  nome/telefone, navegação por setas e estado de loading.

Além disso, o fluxo inteiro foi exercitado em simulação de DOM
(jsdom, fora do repositório): menu e `Esc`, cartões de especialidade
e profissional, passos, teclado nos chips, primeiro horário livre,
convênios, erros de validação, loading, confirmação com protocolo,
download .ics, remarcar, cancelar, FAQ, persistência entre aberturas,
recuperação de corrupção e migração do formato legado.

## Limites honestos

- Clínica, profissionais, registros, convênios e horários ocupados são
  **fictícios**; a ocupação é simulada de forma determinística no
  código (mesma combinação sempre dá o mesmo resultado).
- **Sem backend**: nada é enviado para servidor nenhum. Os
  agendamentos ficam no `localStorage` do navegador, são por aparelho/
  navegador e somem se os dados do site forem apagados. Não há
  sincronização entre dispositivos nem trava real contra dois usuários
  no mesmo horário — isso exigiria API com banco de dados.
- Não confirma consulta real, não envia WhatsApp/e-mail, não verifica
  cobertura de convênio e não tem login.
- A foto do hero e as fontes vêm de CDN (Unsplash/Google Fonts);
  offline, a página continua funcional com fundo ameixa e fontes do
  sistema.
- Próxima evolução natural, se um dia virar produto: API com agenda
  real por profissional, confirmação por WhatsApp/e-mail e lembretes.

Projeto pessoal de **Ruan Gomes**, com marca e dados fictícios. Feito
para demonstrar fluxo completo, validação, acessibilidade,
persistência local resiliente e acabamento visual — sem cliente real
por trás.
