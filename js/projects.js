/* ==================================================================
   PROJETOS · Ruan Gomes.dev
   ------------------------------------------------------------------
   Esta é a única lista que você precisa editar para mostrar novos
   projetos. A seção "Projetos" é montada automaticamente a partir
   dela, na mesma ordem (a numeração 01, 02, 03... também é automática).

   COMO ADICIONAR O PRÓXIMO PROJETO
   1. Copie o bloco MODELO que está no fim deste arquivo.
   2. Cole dentro da lista PROJECTS, depois do último projeto.
   3. Preencha os campos e faça o commit. O site se atualiza sozinho.

   CAMPOS
   name          Nome do projeto                              (obrigatório)
   category      Tipo de aplicação
   status        Situação: "Publicado", "Em desenvolvimento"...
   description   Resumo em 1 a 3 frases
   highlights    Funcionalidades principais (lista)            (opcional)
   technologies  Tecnologias utilizadas (lista)
   image         Caminho da captura de tela em assets/images/  (opcional)
   imageAlt      Descrição da imagem, para acessibilidade
   demoUrl       Endereço do projeto publicado  → botão "Ver demonstração"
   demoLabel     Texto do botão do demoUrl, se não for "Ver demonstração" (opcional)
   githubUrl     Endereço do repositório        → botão "Ver código"
   links         Botões extras: [{ label, url, ghost }]          (opcional)
   featured      true destaca o card como projeto principal      (opcional)
   count         Quantos projetos o card reúne (padrão 1); usado
                 no contador "projetos publicados" do início     (opcional)

   REGRA: use em demoUrl e githubUrl somente endereços reais, que você
   já abriu e funcionam. Se ainda não existirem, deixe "" (vazio): o
   botão correspondente simplesmente não aparece.
   ================================================================== */

const PROJECTS = [
  // ---------------------------------------------------------------
  // Projeto 01 · StockCore API (projeto principal)
  // ---------------------------------------------------------------
  {
    name: "StockCore API",
    featured: true,
    category: "API REST de controle de estoque · C# e .NET 8",
    status: "Publicado",
    description:
      "Projeto próprio de back-end: API de estoque com entradas e saídas, estornos, estoque mínimo, " +
      "alertas e relatórios, em arquitetura em camadas com Entity Framework Core e PostgreSQL.",
    highlights: [
      "Saldo nunca negativo, com a regra no domínio e no banco",
      "Controle de concorrência com SELECT ... FOR UPDATE",
      "Estorno em transação, sem apagar o histórico",
      "Autenticação JWT com papéis e validação com FluentValidation",
      "Migrations do Entity Framework Core checadas no CI",
      "90 testes (44 unitários e 46 de integração) no GitHub Actions",
      "Documentação da API publicada automaticamente no GitHub Pages",
    ],
    technologies: ["C#", ".NET 8", "ASP.NET Core", "EF Core", "PostgreSQL", "xUnit", "GitHub Actions"],
    image: "assets/images/stockcore-api.webp",
    imageAlt: "Documentação Swagger da StockCore API com as rotas de alertas, autenticação e categorias",
    demoUrl: "https://ruangdev0-ux.github.io/stockcore-api/",
    demoLabel: "Ver documentação da API",
    githubUrl: "https://github.com/ruangdev0-ux/stockcore-api",
  },

  // ---------------------------------------------------------------
  // Projeto 02 · TeamTasks API (projeto principal)
  // ---------------------------------------------------------------
  {
    name: "TeamTasks API",
    featured: true,
    category: "API REST de tarefas e equipes · TypeScript e Node.js",
    status: "Publicado",
    description:
      "Projeto próprio de back-end: API com usuários, equipes, projetos e tarefas, papéis e permissões, " +
      "fluxo de status e histórico, com Express e PostgreSQL.",
    highlights: [
      "Autenticação com JWT e senhas com bcrypt",
      "Papéis e permissões por equipe",
      "Fluxo de status validado e histórico de alterações",
      "Filtros e paginação",
      "Validação com Zod e documentação Swagger/OpenAPI",
      "70 testes (35 unitários e 35 de integração) no GitHub Actions",
    ],
    technologies: ["TypeScript", "Node.js", "Express", "PostgreSQL", "Drizzle ORM", "Vitest", "GitHub Actions"],
    image: "assets/images/teamtasks-api.webp",
    imageAlt: "Documentação Swagger da TeamTasks API com as rotas de autenticação e equipes",
    demoUrl: "https://ruangdev0-ux.github.io/teamtasks-api/",
    demoLabel: "Ver documentação da API",
    githubUrl: "https://github.com/ruangdev0-ux/teamtasks-api",
  },

{
  name: "PonteDados API",
    image: "assets/images/pontedados-api.svg",
    imageAlt: "Capa do PonteDados API, CSV bagunçado conferido linha a linha com carimbo verde",    featured: true,
  category: "Projeto pessoal · dados com Python, FastAPI e SQL",
  status: "Publicado",
  description: "Planilha bagunçada entra, registro conferido sai: importação de CSV com validação linha a linha, duplicados rejeitados com motivo, métricas por categoria e mês com SQL explícito e exportação do CSV limpo. Demo clicável no navegador e API Python completa no código.",
  highlights: ["Upload de CSV com erros por linha, sem perder o lote", "Aceita data e valor no formato brasileiro (05/01/2026, 1.234,56)", "Métricas com SQL explícito: SUM, CASE e GROUP BY, sem ORM", "Dinheiro em centavos, SQL parametrizado e limite de upload", "10 testes pytest, Docker com PostgreSQL e React no front"],
  technologies: ["Python", "FastAPI", "PostgreSQL", "SQL", "React", "Docker", "pytest"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/pontedados-api/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/pontedados-api" },

{
  name: "Farol Prospecção",
    image: "assets/images/farol-prospeccao.svg",
    imageAlt: "Capa do Farol Prospecção, projeto pessoal de radar de prospecção testável",    featured: false,
  category: "Projeto pessoal · radar de prospecção testável",
  status: "Publicado",
  description: "Radar de prospecção criado por mim, com marca e dados fictícios: nota de prioridade, lista do dia, retornos em 2, 4 e 7 dias, status e mensagem pronta para copiar e enviar manualmente.",
  highlights: ["Nota de prioridade calculada pelos sinais", "Retornos em 2, 4 e 7 dias e lista do dia", "Mensagem pronta por segmento, com cópia em um clique", "Cadastrar, editar, filtrar, buscar e exportar CSV", "Código modular, acessibilidade e 140 testes automatizados"],
  technologies: ["HTML", "CSS", "JavaScript", "Node.js (testes)"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/farol-prospeccao/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/farol-prospeccao" },


  // ---------------------------------------------------------------
  {
  name: "Vista Alta Residencial",
    image: "assets/images/vista-alta-residencial.svg",
    imageAlt: "Capa do Vista Alta Residencial, projeto pessoal de construtora fictícia testável",    featured: false,
  category: "Projeto pessoal · construtora fictícia interativa",
  status: "Publicado",
  description: "Empreendimento fictício criado por mim: fachada clicável andar por andar, unidades com status, planta esquemática, simulação de entrada e parcela e agendamento de visita com protocolo.",
  highlights: ["Fachada interativa com 12 andares clicáveis", "Unidades com filtro por quartos e valor", "Planta, detalhes e simulação de financiamento", "Agendar visita com validação e protocolo", "Código modular, acessibilidade e 177 testes automatizados"],
  technologies: ["HTML", "CSS", "JavaScript", "Node.js (testes)"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/vista-alta-residencial/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/vista-alta-residencial" },
{
  name: "DiaCerto Agenda",
    image: "assets/images/diacerto-agenda.svg",
    imageAlt: "Capa do DiaCerto Agenda, projeto pessoal de agenda testável no navegador",    featured: true,
  category: "Projeto pessoal · agenda testável no navegador",
  status: "Publicado",
  description: "Agenda criada por mim com marca e dados fictícios: compromissos do dia, confirmações, faltas, retornos, bloqueio de conflito de horário e exportação CSV. Dá para testar tudo no navegador.",
  highlights: ["Criar, editar e excluir compromissos com validação", "Status, filtros, busca e resumo do dia", "Bloqueio de conflito no mesmo horário", "Exportação CSV e dados salvos no navegador", "Código modular, acessibilidade e 142 testes automatizados"],
  technologies: ["HTML", "CSS", "JavaScript", "Node.js (testes)"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/diacerto-agenda/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/diacerto-agenda" },
{
  name: "Clínica Serena",
    image: "assets/images/clinica-serena.svg",
    imageAlt: "Capa da Clínica Serena, projeto pessoal de agendamento testável no navegador",    featured: false,
  category: "Projeto pessoal · agendamento de clínica fictícia",
  status: "Publicado",
  description: "Página de clínica fictícia criada por mim, com agendamento completo testável: especialidade, profissional, dia e horário, confirmação com protocolo, arquivo de calendário e remarcação.",
  highlights: ["Agendamento em passos com resumo ao vivo", "Primeiro horário livre em um clique", "Confirmação com protocolo e download .ics", "Cancelar libera o horário e remarcar não duplica", "Código modular, acessibilidade e 93 testes automatizados"],
  technologies: ["HTML", "CSS", "JavaScript", "Node.js (testes)"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/clinica-serena/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/clinica-serena" },
{
  name: "FechaCerto CRM",
    image: "assets/images/fechacerto-crm.svg",
    imageAlt: "Capa do FechaCerto CRM, projeto pessoal de painel de interessados testável",    featured: true,
  category: "Projeto pessoal · painel de interessados (CRM)",
  status: "Publicado",
  description: "Painel de interessados criado por mim, com marca e dados fictícios: funil em 5 etapas com arrastar e soltar, cadastro, filtros, busca e indicadores que recalculam na hora.",
  highlights: ["Funil com arrastar e soltar ou setas de etapa", "Cadastrar, editar e excluir interessados", "Indicadores de valor aberto, fechado e conversão", "Filtros por etapa e origem, busca e CSV", "Código modular, acessibilidade e 217 testes automatizados"],
  technologies: ["HTML", "CSS", "JavaScript", "Node.js (testes)"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/fechacerto-crm/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/fechacerto-crm" },
{
  name: "Estante Viva — diário de decisões",
    image: "assets/images/estante-viva.svg",
    imageAlt: "Capa da Estante Viva, livros coloridos numa estante de madeira",    featured: true,
  category: "Projeto pessoal · diário de decisões fullstack",
  status: "Publicado",
  description: "A gente decide e esquece o porquê. Na Estante Viva, cada decisão vira um livro numa estante: contexto, escolha, motivo e confiança. Depois você volta, registra o que aconteceu e aprende com a própria história.",
  highlights: ["Demo guiada em 3 toques, tudo clicável no navegador", "Criar, buscar, filtrar, revisar e excluir decisões", "React + Vite no front, API REST Node e SQLite no back", "Login demo, validação no servidor e testes automatizados", "Mobile-first, acessível e contraste AA"],
  technologies: ["React", "Vite", "Node.js", "SQLite", "Testes automatizados"],
  demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/estante-viva/",
  demoLabel: "Testar o projeto",
  githubUrl: "https://github.com/ruangdev0-ux/ruan-gomes-dev/tree/main/projetos/estante-viva" },
// Projeto 05 · SalesFlow (projeto principal)
  // ---------------------------------------------------------------
  {
    name: "SalesFlow",
    featured: true,
    category: "Sistema web de gestão comercial · JavaScript puro",
    status: "Publicado",
    description:
      "Sistema com cadastro de clientes e produtos, vendas com vários itens e baixa automática do " +
      "estoque. Feito em JavaScript puro, sem frameworks, com o código organizado em camadas " +
      "(dados, regras de negócio, interface e telas), testes unitários e deploy automático no GitHub Pages só quando os testes passam.",
    highlights: [
      "CRUD completo de clientes e produtos, com busca",
      "Vendas com vários itens e baixa automática do estoque",
      "Regras de negócio: status da venda, estoque insuficiente e exclusões protegidas",
      "Validação de formulários e tratamento de erros",
      "Código em camadas: dados, serviços, interface e telas",
      "Testes unitários com node:test, rodando no GitHub Actions antes de cada deploy",
    ],
    technologies: ["JavaScript", "HTML", "CSS", "localStorage", "node:test", "GitHub Actions"],
    image: "assets/images/salesflow.webp",
    imageAlt: "Dashboard do SalesFlow com faturamento, valores a receber, vendas, clientes e produtos",
    demoUrl: "https://ruangdev0-ux.github.io/salesflow/",
    githubUrl: "https://github.com/ruangdev0-ux/salesflow",
  },

  // ---------------------------------------------------------------
  // Projeto 04 · Ordena e Prateleira (Vortyx) — conta como 2 projetos
  // ---------------------------------------------------------------
  {
    name: "Ordena e Prateleira",
    count: 2,
    category: "Ordena + Prateleira — 2 protótipos SaaS · dados fictícios declarados",
    status: "Demonstração",
    description:
      "Dois protótipos de SaaS que rodam inteiramente no navegador, com empresas, pessoas e números " +
      "fictícios. O Ordena é uma central de atendimento; o Prateleira faz a gestão de pedidos e estoque " +
      "de várias unidades. São demonstrações, não sistemas de cliente em produção.",
    highlights: [
      "Perfis de acesso: cada perfil vê telas e ações diferentes",
      "Pedidos, estoque com alertas de mínimo e quadro Kanban",
      "Relatórios e indicadores por período",
      "Ordena: classificação de mensagens por “IA” simulada por regras no navegador",
      "Layout responsivo",
      "Acessibilidade: navegação por teclado e ARIA",
    ],
    technologies: ["JavaScript", "HTML", "CSS", "localStorage", "Acessibilidade"],
    image: "assets/images/ordena-prateleira.webp",
    imageAlt: "Telas dos protótipos Ordena, com a caixa de entrada de atendimento, e Prateleira, com o painel de pedidos e estoque",
    links: [
      { label: "Ver Ordena", url: "https://somosvortyx.com.br/demonstracoes/saas/central-atendimento/" },
      { label: "Ver Prateleira", url: "https://somosvortyx.com.br/demonstracoes/saas/pedidos-estoque/", ghost: true },
    ],
  },

  // ---------------------------------------------------------------
  // Projeto 05 · SkyCast
  // ---------------------------------------------------------------
  {
    name: "SkyCast",
    category: "Aplicação web de previsão do tempo · API REST",
    status: "Publicado",
    description:
      "Painel com as condições atuais e a previsão de 7 dias para qualquer cidade, consumindo a API " +
      "REST Open-Meteo. Build com Vite e deploy automático com GitHub Actions e GitHub Pages.",
    highlights: [
      "Consumo da API REST Open-Meteo com fetch e async/await",
      "Busca por cidade e localização pela Geolocation API",
      "Tratamento de erros com mensagens claras",
      "Previsão de 7 dias com ícone e descrição",
      "Build com Vite e deploy pelo GitHub Actions",
      "Layout adaptado para telas menores",
    ],
    technologies: ["JavaScript", "API REST", "fetch", "Geolocation API", "Vite", "GitHub Actions"],
    image: "assets/images/skycast.webp",
    imageAlt: "Painel do SkyCast com as condições atuais e a previsão de 7 dias para São Paulo",
    demoUrl: "https://ruangdev0-ux.github.io/skycast/",
    githubUrl: "https://github.com/ruangdev0-ux/skycast",
  },

  // ---------------------------------------------------------------
  // Projeto 06 · Trilha Devs — Login
  // ---------------------------------------------------------------
  {
    name: "Trilha Devs — Login",
    category: "Projeto acadêmico · do Figma ao código",
    status: "Publicado",
    description:
      "Tela de login que desenhei no Figma em atividades de UI/UX da graduação e depois reconstruí em " +
      "HTML, CSS e JavaScript, mantendo a identidade visual. O login é simulado apenas no front-end, " +
      "sem autenticação real.",
    highlights: [
      "Protótipo original no Figma, reconstruído em código",
      "Validação dos campos em tempo real",
      "Acesso de demonstração e aviso de credenciais incorretas",
      "Mostrar/ocultar senha e mensagens acessíveis",
      "Navegação por teclado e foco visível",
      "Layout responsivo de 320 px a 1920 px",
    ],
    technologies: ["Figma", "HTML", "CSS", "JavaScript", "Acessibilidade"],
    image: "assets/images/trilha-devs-login.webp",
    imageAlt: "Dois smartphones com o app Trilha Devs: a tela de login com o acesso de demonstração e a tela de login de demonstração realizado com sucesso",
    demoUrl: "https://ruangdev0-ux.github.io/trilha-devs-login/",
    githubUrl: "https://github.com/ruangdev0-ux/trilha-devs-login",
  },

  // ---------------------------------------------------------------
  // Projeto 07 · Demo PDV — Lanchonete Demo
  // ---------------------------------------------------------------
  {
    name: "Demo PDV — Lanchonete Demo",
    category: "Demonstração fictícia de frente de caixa",
    status: "Publicado",
    description:
      "Demonstração fictícia de PDV para lanchonete com vendas, adicionais, pagamentos simulados, " +
      "comprovante, caixa do dia, delivery e relatórios, usando HTML, CSS, JavaScript e localStorage.",
    highlights: [
      "Vendas com adicionais e cálculo de troco",
      "Pagamentos, gaveta e pedidos de delivery simulados",
      "Comprovante em 80 mm com impressão pelo navegador",
      "Caixa do dia, fechamento e relatórios por período",
    ],
    technologies: ["JavaScript", "HTML", "CSS", "localStorage"],
    image: "assets/images/demo-pdv.webp",
    imageAlt: "Tela de venda da Demo PDV com categorias, produtos fictícios e o pedido atual",
    demoUrl: "https://ruangdev0-ux.github.io/demo-pdv-lanchonete/",
    githubUrl: "https://github.com/ruangdev0-ux/demo-pdv-lanchonete",
  },
  // ---------------------------------------------------------------
  // Serra Alta Móveis Rústicos (projeto pessoal, marca fictícia)
  // ---------------------------------------------------------------
  {
    name: "Serra Alta Móveis Rústicos",
    image: "assets/images/serra-alta-moveis.svg",
    imageAlt: "Capa da Serra Alta Móveis Rústicos, catálogo digital com vitrine 3D giratória",
    category: "Catálogo digital com vitrine 3D · HTML, CSS, JavaScript e Three.js",
    status: "Publicado",
    description:
      "Projeto pessoal de catálogo digital para loja de móveis rústicos de marca fictícia, " +
      "com vitrine 3D em que o cliente gira cada móvel para ver de todos os ângulos, " +
      "orçamento montável e painel de gestão demonstrativo. Fotos ilustrativas e preços sob consulta.",
    highlights: [
      "6 móveis selecionáveis girando em 3D com o dedo, zoom e troca de acabamento",
      "Catálogo com filtro por categoria e orçamento copiável para o WhatsApp",
      "Painel de gestão demonstrativo de pedidos, estoque e clientes",
      "Marca fictícia declarada, sem cliente, preço ou resultado inventado",
    ],
    technologies: ["HTML", "CSS", "JavaScript", "Three.js"],
    demoUrl: "https://ruangdev0-ux.github.io/ruan-gomes-dev/projetos/serra-alta-moveis/",
    demoLabel: "Testar o projeto",
    githubUrl: "",
  },
  // ---------------------------------------------------------------
  // Projeto 04 · Site institucional e 24 demonstrações (projeto principal)
  // ---------------------------------------------------------------
  {
    name: "Site institucional e demonstrações interativas — projeto próprio",
    image: "https://somosvortyx.com.br/images/og-vortyx-v4.jpg",
    imageAlt: "Imagem oficial do site da Vortyx, projeto próprio de site institucional e demonstrações interativas",
    featured: true,
    category: "Site e demonstrações interativas · HTML, CSS, JavaScript e Three.js",
    status: "Publicado",
    description:
      "Site institucional responsivo e 24 demonstrações interativas de sistemas, " +
      "com dados fictícios declarados, sem clientes ou resultados inventados.",
    highlights: [
      "24 demonstrações interativas com dados fictícios",
      "Protótipos SaaS Ordena e Prateleira",
    "Construtora interativa com maquete 3D, aplicativo de agenda, clínica e painel de interessados",
      "HTML, CSS e JavaScript sem frameworks e sem build",
      "Three.js servido localmente, com fallback sem WebGL",
      "Responsivo e acessível",
    ],
    technologies: ["HTML", "CSS", "JavaScript", "Three.js"],
    demoUrl: "https://somosvortyx.com.br",
    demoLabel: "Ver site e demonstrações",
    githubUrl: "",
  },
];

/* ------------------------------ MODELO ------------------------------
   Copie da chave { até a vírgula depois de }, cole na lista acima e
   preencha.

  {
    name: "Nome do projeto",
    category: "Tipo de aplicação",
    status: "Em desenvolvimento",
    description: "Resumo do projeto em poucas frases.",
    highlights: ["Funcionalidade 1", "Funcionalidade 2"],
    technologies: ["JavaScript", "HTML5", "CSS3"],
    image: "",
    imageAlt: "",
    demoUrl: "",
    githubUrl: "",
  },
--------------------------------------------------------------------- */

/* Ordem visual dos cards: destaques primeiro (StockCore, TeamTasks,
   Dashboard/Agenda e SalesFlow), site e demonstrações por último
   entre os destaques; Radar e SkyCast fora dos destaques. */
const PROJECT_DISPLAY_ORDER = [
  "StockCore",
  "TeamTasks",
  "PonteDados",
  "FechaCerto",
  "DiaCerto",
  "Estante Viva",
  "SalesFlow",
  "Vista Alta",
  "Clínica Serena",
  "Farol",
  "Ordena",
  "SkyCast",
  "Trilha",
  "Demo PDV",
  "Serra Alta",
  "Site institucional",
];
PROJECTS.sort((a, b) => {
  const rank = (project) => {
    const index = PROJECT_DISPLAY_ORDER.findIndex((key) =>
      project.name.includes(key)
    );
    return index === -1 ? PROJECT_DISPLAY_ORDER.length : index;
  };
  return rank(a) - rank(b);
});
