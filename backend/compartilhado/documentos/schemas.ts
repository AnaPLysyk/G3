import type { FastifyInstance } from 'fastify'
import { writeBody } from './documentos-openapi.js'

// Fragmentos metálicos animados (fundo do site ou de uma seção). Ausente = desligado.
const SCHEMA_FRAGMENTOS = {
  type: 'object',
  description: 'Fragmentos metálicos 3D animados no fundo, com reação ao cursor.',
  properties: {
    ativo: { type: 'boolean' },
    quantidade: { type: 'integer', minimum: 10, maximum: 200 },
    tamanhoMinimo: { type: 'number', minimum: 2, maximum: 30 },
    tamanhoMaximo: { type: 'number', minimum: 6, maximum: 60 },
    cor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'Cor do material, #rrggbb.' },
    intensidadeMetalica: { type: 'number', minimum: 0, maximum: 100 },
    velocidade: { type: 'number', minimum: 0, maximum: 100 },
    profundidade: { type: 'number', minimum: 0, maximum: 100 },
    transparencia: { type: 'number', minimum: 0, maximum: 100 },
    comportamento: { type: 'string', enum: ['repulsao', 'atracao', 'nenhum'] },
    raio: { type: 'integer', minimum: 40, maximum: 400 },
    forca: { type: 'number', minimum: 0, maximum: 100 },
    protegerConteudo: { type: 'boolean', description: 'Não desenha fragmentos sobre textos, botões e imagens.' },
    orbita: { type: 'integer', minimum: 0, maximum: 100, description: 'Quantos fragmentos giram em volta do centro da área (halo da marca).' },
  },
} as const


// Exemplos fictícios, reutilizados nos schemas e nas rotas.
export const examples = {
  profile: {
    name: 'Maria Exemplo',
    area: 'Qualidade de Software',
    role: 'QA Analyst',
    level: 'Pleno',
    company: 'Empresa Exemplo',
    cep: '00000-000',
    address: 'Rua Exemplo, 123',
    location: 'São Paulo, SP',
    email: 'maria@exemplo.com',
    whatsapp: '+55 11 90000-0000',
    github: 'https://github.com/exemplo',
    linkedin: 'https://www.linkedin.com/in/exemplo',
  },
  hero: {
    title: 'Qualidade de software com método e curiosidade',
    intro: 'Sou QA e ajudo times a entregar produtos confiáveis.',
  },
  about: {
    title: 'Sobre mim',
    body: 'Trabalho com testes funcionais, automação e análise de falhas.',
  },
  competency: {
    id: 'automacao-testes',
    title: 'Automação de testes',
    description: 'Criação de testes automatizados para web e API.',
    tags: ['Playwright', 'TypeScript'],
  },
  project: {
    id: 'projeto-exemplo',
    name: 'Projeto Exemplo',
    description: 'Aplicação de demonstração com testes automatizados.',
    stack: ['React', 'TypeScript', 'Fastify'],
    href: 'https://github.com/exemplo/projeto-exemplo',
    status: 'Em andamento',
    visibility: 'public',
    linked: true,
  },
  experience: {
    id: 'empresa-exemplo',
    period: '2024 — 2025',
    company: 'Empresa Exemplo',
    role: 'QA Analyst',
    summary: 'Atuação com testes funcionais e automação.',
    details:
      'Execução de testes, análise de falhas e automação com Playwright.',
  },
  education: {
    id: 'curso-exemplo',
    title: 'Curso de Teste de Software',
    institution: 'Instituição Exemplo',
    status: 'Concluído',
    period: '2023',
    description: 'Fundamentos de testes, técnicas e boas práticas.',
    href: 'https://exemplo.com/curso',
  },
  highlight: {
    id: 'destaque-exemplo',
    title: 'Redução de falhas em produção',
    description: 'Testes automatizados reduziram erros após cada entrega.',
    href: 'https://exemplo.com/case',
    label: 'Ver case',
  },
  appearance: {
    theme: 'dark',
    language: 'pt',
    accent: '#7C3AED',
    intensity: 60,
    spacing: 50,
    pageFormat: 'balanced',
    footerText: '© 2025 Maria Exemplo',
  },
  sectionIcon: {
    icon: 'briefcase',
    size: 24,
    position: 'before',
    system: true,
    color: '#7C3AED',
  },
  textStyle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#FFFFFF',
    textAlign: 'left',
  },
  freeElement: {
    id: 'badge-1',
    section: 'hero',
    type: 'badge',
    text: 'Disponível',
    x: 10,
    y: 20,
    size: 16,
    useSystemColor: true,
  },
  assistantContext: {
    id: 'contato',
    title: 'Como entrar em contato',
    category: 'Contato',
    keywords: ['contato', 'email'],
    content: 'O contato pode ser feito pelo e-mail ou LinkedIn do portfólio.',
    enabled: true,
  },
  assistant: {
    greeting: 'Olá! Pergunte sobre projetos, experiência ou contato.',
    suggestions: ['Quais são os projetos?', 'Como entrar em contato?'],
    contexts: [
      {
        id: 'contato',
        title: 'Como entrar em contato',
        category: 'Contato',
        keywords: ['contato', 'email'],
        content: 'O contato pode ser feito pelo e-mail ou LinkedIn do portfólio.',
        enabled: true,
      },
    ],
  },
  assistantIdentity: {
    name: 'Assistente do portfólio',
    avatarUrl: '',
    welcomeMessage: 'Olá! Pergunte sobre projetos, experiência ou contato.',
    tone: 'profissional',
    suggestions: ['Quais são os projetos?'],
    unknownMessage: 'Não encontrei essa informação nos fluxos publicados.',
    visible: true,
  },
  assistantFlow: {
    id: 'fluxo-contato',
    name: 'Contato',
    enabled: true,
    blocks: [
      {
        id: 'pergunta-contato',
        type: 'pergunta',
        title: 'Como entrar em contato',
        content: '',
        x: 80,
        y: 80,
        questions: ['Qual é o e-mail?', 'Como falar com você?'],
        minMatch: 60,
      },
      {
        id: 'resposta-contato',
        type: 'resposta',
        title: 'E-mail e LinkedIn',
        content: 'Use o e-mail e o LinkedIn exibidos na seção Contato.',
        x: 80,
        y: 230,
        questions: [],
        minMatch: 70,
      },
    ],
    connections: [
      { id: 'contato-resposta', from: 'pergunta-contato', to: 'resposta-contato', condition: 'proximo' },
    ],
  },
  assistantTestCase: {
    id: 'teste-contato',
    question: 'Qual é o e-mail?',
    expectedContains: 'e-mail',
  },
  assistantLayout: { robot: { x: 85, y: 80 }, cta: { x: 70, y: 85 } },
  sectionLayouts: { hero: 'balanced', about: 'editorial' },
  contentBlocks: { 'hero.cta': 'Fale comigo', 'footer.note': 'Obrigada pela visita!' },
}

const id = (what: string, example: string) => ({
  type: 'string',
  minLength: 1,
  maxLength: 100,
  description: `Identificador único d${what}, em texto simples (ex.: "${example}"). Não pode repetir.`,
  examples: [example],
})

const text = (description: string, example: string, max: number, min = 1) => ({
  type: 'string',
  ...(min ? { minLength: min } : {}),
  maxLength: max,
  description,
  examples: [example],
})

const list = (description: string, example: string[], maxItems = 50) => ({
  type: 'array',
  maxItems,
  description,
  items: { type: 'string', minLength: 1, maxLength: 80 },
  examples: [example],
})

const optionalUri = (description: string, example: string) => ({
  // Só http e https: format 'uri' sozinho aceitaria "javascript:..." como link.
  anyOf: [{ type: 'string', format: 'uri', pattern: '^https?://' }, { type: 'string', const: '' }],
  description,
  examples: [example],
})

const revisionWrite = (data: object, example: unknown) =>
  writeBody(data, example, 'Corpo de escrita: versão atual + os dados novos.')

export const registerOpenApiSchemas = (app: FastifyInstance) => {
  app.addSchema({
    $id: 'ErrorResponse',
    type: 'object',
    description: 'Formato padrão de erro da API.',
    required: ['code', 'message'],
    properties: {
      code: { type: 'string', description: 'Código do erro.' },
      message: { type: 'string', description: 'Explicação do erro.' },
      details: {
        type: 'object',
        additionalProperties: true,
        description: 'Informações extras (opcional).',
      },
    },
  })

  app.addSchema({
    $id: 'Profile',
    type: 'object',
    description: 'Identidade e contatos exibidos no portfólio.',
    required: [
      'name',
      'area',
      'role',
      'level',
      'company',
      'cep',
      'address',
      'location',
      'email',
      'whatsapp',
      'github',
      'linkedin',
    ],
    additionalProperties: false,
    properties: {
      name: text('Nome completo (pode ficar vazio durante a criação).', 'Maria Exemplo', 120, 0),
      area: text('Área de atuação (pode ficar vazia durante a criação).', 'Qualidade de Software', 100, 0),
      role: text('Cargo ou função (pode ficar vazio durante a criação).', 'QA Analyst', 80, 0),
      level: text('Nível de senioridade (pode ficar vazio durante a criação).', 'Pleno', 40, 0),
      company: text('Empresa atual (pode ficar vazio).', 'Empresa Exemplo', 120, 0),
      cep: text('CEP (pode ficar vazio).', '00000-000', 20, 0),
      address: text('Endereço (pode ficar vazio).', 'Rua Exemplo, 123', 240, 0),
      location: text('Cidade e estado (pode ficar vazio durante a criação).', 'São Paulo, SP', 160, 0),
      email: {
        anyOf: [{ type: 'string', format: 'email' }, { type: 'string', const: '' }],
        description: 'E-mail de contato (pode ficar vazio durante a criação).',
        examples: ['maria@exemplo.com'],
      },
      whatsapp: text('WhatsApp com DDD (pode ficar vazio).', '+55 11 90000-0000', 40, 0),
      github: optionalUri('Link completo do GitHub (pode ficar vazio).', 'https://github.com/exemplo'),
      linkedin: optionalUri('Link completo do LinkedIn (pode ficar vazio).', 'https://www.linkedin.com/in/exemplo'),
      photoUrl: {
        type: 'string',
        maxLength: 3000000,
        description:
          'Foto (opcional): URL pública ou data URL de imagem. Para trocar só a foto, use PUT /api/v1/profile/photo.',
        examples: ['https://exemplo.com/foto.jpg'],
      },
    },
    examples: [examples.profile],
  })

  app.addSchema({
    $id: 'HeroContent',
    type: 'object',
    description: 'Texto principal da Home.',
    required: ['title', 'intro'],
    additionalProperties: false,
    properties: {
      title: text('Título da Home (pode ficar vazio durante a criação).', examples.hero.title, 300, 0),
      intro: text('Texto de apresentação (pode ficar vazio durante a criação).', examples.hero.intro, 3000, 0),
    },
    examples: [examples.hero],
  })

  app.addSchema({
    $id: 'AboutContent',
    type: 'object',
    description: 'Texto da seção Sobre.',
    required: ['title', 'body'],
    additionalProperties: false,
    properties: {
      title: text('Título da seção (pode ficar vazio durante a criação).', examples.about.title, 300, 0),
      body: text('Texto completo da seção (pode ficar vazio durante a criação).', examples.about.body, 5000, 0),
    },
    examples: [examples.about],
  })

  app.addSchema({
    $id: 'CompetencyItem',
    type: 'object',
    description: 'Uma competência (habilidade) do portfólio.',
    required: ['id', 'title', 'description', 'tags'],
    additionalProperties: false,
    properties: {
      id: id('a competência', 'automacao-testes'),
      title: text('Nome da competência.', 'Automação de testes', 160),
      description: text(
        'Explicação curta da competência.',
        examples.competency.description,
        2000,
      ),
      tags: list('Palavras-chave ligadas à competência.', ['Playwright', 'TypeScript']),
    },
    examples: [examples.competency],
  })

  app.addSchema({
    $id: 'Project',
    type: 'object',
    description: 'Um projeto exibido no portfólio.',
    required: [
      'id',
      'name',
      'description',
      'stack',
      'href',
      'status',
      'visibility',
      'linked',
    ],
    additionalProperties: false,
    properties: {
      id: id('o projeto', 'projeto-exemplo'),
      name: text('Nome do projeto.', 'Projeto Exemplo', 160),
      description: text('O que o projeto faz.', examples.project.description, 3000),
      stack: list('Tecnologias usadas.', ['React', 'TypeScript', 'Fastify']),
      href: optionalUri('Link do projeto (pode ficar vazio).', 'https://github.com/exemplo/projeto-exemplo'),
      status: text('Situação do projeto.', 'Em andamento', 80),
      visibility: {
        type: 'string',
        enum: ['public', 'private'],
        description: '`public` aparece para todos; `private` fica restrito.',
        examples: ['public'],
      },
      linked: {
        type: 'boolean',
        description: '`true` se o projeto tem link clicável.',
        examples: [true],
      },
    },
    examples: [examples.project],
  })

  app.addSchema({
    $id: 'ExperienceItem',
    type: 'object',
    description: 'Um item da trajetória profissional.',
    required: ['id', 'period', 'company', 'role', 'summary', 'details'],
    additionalProperties: false,
    properties: {
      id: id('a experiência', 'empresa-exemplo'),
      period: text('Período em texto livre.', '2024 — 2025', 120),
      company: text('Nome da empresa.', 'Empresa Exemplo', 160),
      role: text('Cargo exercido.', 'QA Analyst', 160),
      summary: text('Resumo em uma frase.', examples.experience.summary, 1600),
      details: text('Detalhes do que foi feito.', examples.experience.details, 5000),
    },
    examples: [examples.experience],
  })

  app.addSchema({
    $id: 'EducationItem',
    type: 'object',
    description: 'Um curso ou formação.',
    required: ['id', 'title', 'institution', 'status'],
    additionalProperties: false,
    properties: {
      id: id('a formação', 'curso-exemplo'),
      title: text('Nome do curso ou formação.', examples.education.title, 200),
      institution: text('Instituição de ensino.', 'Instituição Exemplo', 160),
      status: text('Situação.', 'Concluído', 80),
      period: text('Período (opcional).', '2023', 120, 0),
      description: text('Descrição (opcional).', examples.education.description, 3000, 0),
      href: {
        type: 'string',
        format: 'uri',
        pattern: '^https?://',
        description: 'Link do curso ou certificado (opcional). Só http ou https.',
        examples: ['https://exemplo.com/curso'],
      },
    },
    examples: [examples.education],
  })

  app.addSchema({
    $id: 'HighlightItem',
    type: 'object',
    description: 'Um destaque ou conquista.',
    required: ['id', 'title', 'description'],
    additionalProperties: false,
    properties: {
      id: id('o destaque', 'destaque-exemplo'),
      title: text('Título do destaque.', examples.highlight.title, 200),
      description: text('Explicação do destaque.', examples.highlight.description, 3000),
      href: {
        type: 'string',
        format: 'uri',
        pattern: '^https?://',
        description: 'Link relacionado (opcional). Só http ou https.',
        examples: ['https://exemplo.com/case'],
      },
      label: text('Texto do botão do link (opcional).', 'Ver case', 100, 0),
    },
    examples: [examples.highlight],
  })

  app.addSchema({
    $id: 'Appearance',
    type: 'object',
    description: 'Aparência geral do portfólio.',
    required: [
      'theme',
      'language',
      'accent',
      'intensity',
      'spacing',
      'pageFormat',
      'footerText',
    ],
    additionalProperties: false,
    properties: {
      theme: {
        type: 'string',
        enum: ['dark', 'light'],
        description: 'Tema: `dark` (escuro) ou `light` (claro).',
        examples: ['dark'],
      },
      language: {
        type: 'string',
        enum: ['pt', 'en', 'es'],
        description: 'Idioma: `pt`, `en` ou `es`.',
        examples: ['pt'],
      },
      accent: {
        type: 'string',
        pattern: '^#[0-9A-Fa-f]{6}$',
        description: 'Cor de destaque em hexadecimal, com 6 dígitos.',
        examples: ['#7C3AED'],
      },
      intensity: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Intensidade dos efeitos visuais (0 a 100).',
        examples: [60],
      },
      spacing: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Espaçamento entre elementos (0 a 100).',
        examples: [50],
      },
      pageFormat: {
        type: 'string',
        enum: ['balanced', 'editorial', 'panoramic'],
        description: 'Formato da página: `balanced`, `editorial` ou `panoramic`.',
        examples: ['balanced'],
      },
      footerText: text('Texto do rodapé (pode ficar vazio).', '© 2025 Maria Exemplo', 500, 0),
    },
    examples: [examples.appearance],
  })

  app.addSchema({
    $id: 'SectionIconConfig',
    type: 'object',
    description: 'Ícone de uma seção.',
    required: ['icon', 'size', 'position', 'system', 'color'],
    additionalProperties: false,
    properties: {
      icon: text('Nome do ícone.', 'briefcase', 100),
      size: {
        type: 'number',
        minimum: 8,
        maximum: 256,
        description: 'Tamanho em pixels (8 a 256).',
        examples: [24],
      },
      position: {
        type: 'string',
        enum: ['before', 'after'],
        description: 'Posição em relação ao título: `before` (antes) ou `after` (depois).',
        examples: ['before'],
      },
      system: {
        type: 'boolean',
        description: '`true` usa a cor do sistema; `false` usa a cor do campo `color`.',
        examples: [true],
      },
      color: text('Cor do ícone (ex.: "#7C3AED").', '#7C3AED', 40, 0),
    },
    examples: [examples.sectionIcon],
  })

  app.addSchema({
    $id: 'TextStyle',
    type: 'object',
    description: 'Estilo de um texto. Todos os campos são opcionais.',
    additionalProperties: false,
    properties: {
      fontFamily: text('Fonte.', 'Inter, sans-serif', 200, 0),
      fontSize: {
        type: 'number',
        minimum: 8,
        maximum: 160,
        description: 'Tamanho da fonte em pixels (8 a 160).',
        examples: [18],
      },
      fontWeight: {
        type: 'number',
        minimum: 100,
        maximum: 900,
        description: 'Peso da fonte (100 a 900). 400 = normal, 700 = negrito.',
        examples: [600],
      },
      color: text('Cor do texto.', '#FFFFFF', 40, 0),
      textAlign: {
        type: 'string',
        enum: ['left', 'center', 'right'],
        description: 'Alinhamento: `left`, `center` ou `right`.',
        examples: ['left'],
      },
      width: text('Largura (ex.: "80%").', '80%', 30, 0),
      paddingInline: text('Margem interna lateral (ex.: "16px").', '16px', 30, 0),
    },
    examples: [examples.textStyle],
  })

  app.addSchema({
    $id: 'FreeElement',
    type: 'object',
    description: 'Elemento livre posicionado na página.',
    required: ['id', 'section', 'type'],
    additionalProperties: false,
    properties: {
      id: id('o elemento', 'badge-1'),
      section: text('Seção onde o elemento aparece.', 'hero', 100),
      type: {
        type: 'string',
        enum: ['icon', 'badge', 'divider', 'layout'],
        description: 'Tipo: `icon`, `badge`, `divider` ou `layout`.',
        examples: ['badge'],
      },
      icon: text('Nome do ícone (para `icon`).', 'star', 100, 0),
      text: text('Texto exibido (para `badge`).', 'Disponível', 500, 0),
      x: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Posição horizontal em % (0 a 100).',
        examples: [10],
      },
      y: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Posição vertical em % (0 a 100).',
        examples: [20],
      },
      size: {
        type: 'number',
        minimum: 8,
        maximum: 256,
        description: 'Tamanho em pixels (8 a 256).',
        examples: [16],
      },
      color: text('Cor do elemento.', '#7C3AED', 40, 0),
      useSystemColor: {
        type: 'boolean',
        description: '`true` usa a cor de destaque do portfólio.',
        examples: [true],
      },
      layout: text('Nome do layout (para `layout`).', 'balanced', 100, 0),
    },
    examples: [examples.freeElement],
  })

  app.addSchema({
    $id: 'AssistantContext',
    type: 'object',
    description: 'Um assunto que o assistente sabe responder.',
    required: ['id', 'title', 'category', 'keywords', 'content', 'enabled'],
    additionalProperties: false,
    properties: {
      id: id('o contexto', 'contato'),
      title: text('Título do assunto.', 'Como entrar em contato', 160),
      category: text('Categoria.', 'Contato', 100),
      keywords: list('Palavras que ativam este assunto.', ['contato', 'email']),
      questions: list('Perguntas conhecidas para este assunto.', ['Como entrar em contato?']),
      variations: list('Variações das perguntas.', ['Onde encontro o contato?']),
      synonyms: list('Sinônimos usados na identificação.', ['falar', 'conversar']),
      references: list('Referências públicas relacionadas.', ['Seção Contato']),
      content: text('Texto usado na resposta.', examples.assistantContext.content, 5000),
      enabled: {
        type: 'boolean',
        description: '`true` = o assistente usa este assunto.',
        examples: [true],
      },
    },
    examples: [examples.assistantContext],
  })

  app.addSchema({
    $id: 'AssistantIdentity',
    type: 'object',
    description: 'Identidade e mensagens do assistente publicado.',
    required: ['name', 'avatarUrl', 'welcomeMessage', 'tone', 'suggestions', 'unknownMessage', 'visible'],
    additionalProperties: false,
    properties: {
      name: text('Nome exibido no chat (pode ficar vazio enquanto estiver desativado).', 'Assistente do portfólio', 120, 0),
      avatarUrl: text('URL ou data URL do avatar.', '', 3000000, 0),
      welcomeMessage: text('Mensagem de boas-vindas (pode ficar vazia enquanto estiver desativado).', 'Olá! Como posso ajudar?', 1200, 0),
      tone: { type: 'string', enum: ['profissional', 'acolhedor', 'direto', 'informal'] },
      suggestions: {
        type: 'array',
        maxItems: 20,
        items: { type: 'string', minLength: 1, maxLength: 120 },
      },
      unknownMessage: text('Resposta quando nenhum fluxo corresponde (pode ficar vazia enquanto estiver desativado).', 'Não encontrei essa informação.', 1200, 0),
      visible: { type: 'boolean', description: 'Exibe o acesso ao chat no portfólio.' },
    },
    examples: [examples.assistantIdentity],
  })

  app.addSchema({
    $id: 'AssistantFlowBlock',
    type: 'object',
    description: 'Bloco visual de pergunta, resposta, condição ou ligação.',
    required: ['id', 'type', 'title', 'content', 'x', 'y', 'questions', 'minMatch'],
    additionalProperties: false,
    properties: {
      id: id('o bloco', 'pergunta-contato'),
      type: { type: 'string', enum: ['pergunta', 'resposta', 'condicao', 'ligacao'] },
      title: text('Título do bloco.', 'Como entrar em contato', 160),
      content: text('Expressão da condição ou resposta registrada.', '', 5000, 0),
      x: { type: 'number', description: 'Posição horizontal no editor.' },
      y: { type: 'number', description: 'Posição vertical no editor.' },
      questions: {
        type: 'array',
        maxItems: 50,
        description: 'Perguntas ou expressões equivalentes usadas na correspondência.',
        items: { type: 'string', minLength: 1, maxLength: 300 },
      },
      minMatch: {
        type: 'integer',
        minimum: 0,
        maximum: 100,
        description: 'Percentual mínimo da pontuação determinística de correspondência.',
        examples: [60],
      },
      targetFlowId: id('o fluxo destino', 'fluxo-contato'),
    },
    examples: [examples.assistantFlow.blocks[0]],
  })

  app.addSchema({
    $id: 'AssistantFlowConnection',
    type: 'object',
    description: 'Conexão entre blocos do mesmo fluxo.',
    required: ['id', 'from', 'to'],
    additionalProperties: false,
    properties: {
      id: id('a conexão', 'contato-resposta'),
      from: id('o bloco de origem', 'pergunta-contato'),
      to: id('o bloco de destino', 'resposta-contato'),
      condition: {
        type: 'string',
        enum: ['proximo', 'sim', 'nao'],
        default: 'proximo',
        description: 'Condições usadas somente em blocos de condição.',
      },
    },
    examples: [examples.assistantFlow.connections[0]],
  })

  app.addSchema({
    $id: 'AssistantFlow',
    type: 'object',
    description: 'Fluxo visual do assistente.',
    required: ['id', 'name', 'enabled', 'blocks', 'connections'],
    additionalProperties: false,
    properties: {
      id: id('o fluxo', 'fluxo-contato'),
      name: text('Nome do fluxo.', 'Contato', 160),
      enabled: { type: 'boolean', description: 'Somente fluxos ativos participam das respostas.' },
      blocks: { type: 'array', maxItems: 200, items: { $ref: 'AssistantFlowBlock#' } },
      connections: { type: 'array', maxItems: 500, items: { $ref: 'AssistantFlowConnection#' } },
    },
    examples: [examples.assistantFlow],
  })

  app.addSchema({
    $id: 'AssistantTestCase',
    type: 'object',
    description: 'Cenário privado executado no editor do assistente.',
    required: ['id', 'question', 'expectedContains'],
    additionalProperties: false,
    properties: {
      id: id('o cenário', 'teste-contato'),
      question: text('Pergunta enviada ao teste.', 'Qual é o e-mail?', 1000),
      expectedContains: text('Trecho esperado na resposta.', 'e-mail', 300),
    },
    examples: [examples.assistantTestCase],
  })

  app.addSchema({
    $id: 'PublishedAssistantConfig',
    type: 'object',
    description: 'Cópia imutável do assistente usada pelo chat público.',
    required: ['identity', 'contexts', 'flows', 'enabled', 'usePortfolioKnowledge', 'publishedAt'],
    additionalProperties: false,
    properties: {
      identity: { $ref: 'AssistantIdentity#' },
      contexts: { type: 'array', items: { $ref: 'AssistantContext#' } },
      flows: { type: 'array', items: { $ref: 'AssistantFlow#' } },
      enabled: { type: 'boolean' },
      usePortfolioKnowledge: { type: 'boolean' },
      publishedAt: { type: 'string', format: 'date-time' },
    },
  })

  app.addSchema({
    $id: 'AssistantConfig',
    type: 'object',
    description: 'Configuração do assistente do portfólio.',
    required: ['greeting', 'suggestions', 'contexts'],
    additionalProperties: false,
    properties: {
      greeting: text('Mensagem de boas-vindas (pode ficar vazia enquanto o assistente estiver desativado).', examples.assistant.greeting, 1200, 0),
      suggestions: {
        type: 'array',
        maxItems: 20,
        description: 'Perguntas sugeridas ao visitante.',
        items: { type: 'string', minLength: 1, maxLength: 120 },
        examples: [examples.assistant.suggestions],
      },
      contexts: {
        type: 'array',
        maxItems: 100,
        description: 'Conhecimentos preservados para migração; a execução pública usa fluxos.',
        items: { $ref: 'AssistantContext#' },
      },
      identity: { $ref: 'AssistantIdentity#' },
      flows: {
        type: 'array',
        description: 'Fluxos visuais do assistente.',
        items: { $ref: 'AssistantFlow#' },
      },
      testCases: {
        type: 'array',
        description: 'Cenários privados executados dentro do editor.',
        items: { $ref: 'AssistantTestCase#' },
      },
      enabled: {
        type: 'boolean',
        default: true,
        description: 'Liga ou desliga o assistente.',
      },
      usePortfolioKnowledge: {
        type: 'boolean',
        default: true,
        description: 'Permite responder com conteúdo público do portfólio além dos fluxos.',
      },
      published: { $ref: 'PublishedAssistantConfig#' },
    },
    examples: [examples.assistant],
  })

  app.addSchema({
    $id: 'Position',
    type: 'object',
    description: 'Posição na tela, em porcentagem.',
    required: ['x', 'y'],
    additionalProperties: false,
    properties: {
      x: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Horizontal (0 a 100).',
        examples: [85],
      },
      y: {
        type: 'number',
        minimum: 0,
        maximum: 100,
        description: 'Vertical (0 a 100).',
        examples: [80],
      },
    },
  })

  app.addSchema({
    $id: 'EditorState',
    type: 'object',
    description: 'Estado visual do editor (layouts, ícones, estilos e elementos).',
    required: [
      'sectionLayouts',
      'sectionIcons',
      'textStyles',
      'freeElements',
      'assistantLayout',
    ],
    additionalProperties: false,
    properties: {
      sectionLayouts: {
        type: 'object',
        description: 'Layout de cada seção. Chave = nome da seção.',
        additionalProperties: { type: 'string', maxLength: 100 },
        examples: [examples.sectionLayouts],
      },
      sectionIcons: {
        type: 'object',
        description: 'Ícone de cada seção. Chave = nome da seção.',
        additionalProperties: { $ref: 'SectionIconConfig#' },
      },
      textStyles: {
        type: 'object',
        description: 'Estilo de cada texto editável. Chave = nome do texto.',
        additionalProperties: { $ref: 'TextStyle#' },
      },
      freeElements: {
        type: 'array',
        maxItems: 500,
        description: 'Elementos livres da página.',
        items: { $ref: 'FreeElement#' },
      },
      assistantLayout: {
        type: 'object',
        description: 'Posição do robô e do botão de chamada (CTA).',
        required: ['robot', 'cta'],
        additionalProperties: false,
        properties: {
          robot: { $ref: 'Position#' },
          cta: { $ref: 'Position#' },
        },
      },
    },
    examples: [
      {
        sectionLayouts: examples.sectionLayouts,
        sectionIcons: { experience: examples.sectionIcon },
        textStyles: { 'hero.title': examples.textStyle },
        freeElements: [examples.freeElement],
        assistantLayout: examples.assistantLayout,
      },
    ],
  })

  app.addSchema({
    $id: 'PortfolioDocument',
    type: 'object',
    description:
      'Portfólio completo. Cada bloco tem endpoint próprio; veja os schemas de cada um.',
    required: [
      'profile',
      'hero',
      'about',
      'competencies',
      'projects',
      'experience',
      'education',
      'highlights',
      'contentBlocks',
      'appearance',
      'assistant',
      'editor',
    ],
    additionalProperties: false,
    properties: {
      profile: { $ref: 'Profile#' },
      hero: { $ref: 'HeroContent#' },
      about: { $ref: 'AboutContent#' },
      competencies: {
        type: 'array',
        maxItems: 100,
        items: { $ref: 'CompetencyItem#' },
      },
      projects: {
        type: 'array',
        maxItems: 100,
        items: { $ref: 'Project#' },
      },
      experience: {
        type: 'array',
        maxItems: 100,
        items: { $ref: 'ExperienceItem#' },
      },
      education: {
        type: 'array',
        maxItems: 100,
        items: { $ref: 'EducationItem#' },
      },
      highlights: {
        type: 'array',
        maxItems: 100,
        items: { $ref: 'HighlightItem#' },
      },
      contentBlocks: {
        type: 'object',
        description: 'Textos editáveis. Chave = nome do texto, valor = conteúdo.',
        additionalProperties: { type: 'string', maxLength: 10000 },
      },
      appearance: { $ref: 'Appearance#' },
      assistant: { $ref: 'AssistantConfig#' },
      editor: { $ref: 'EditorState#' },
      website: {
        type: 'object',
        description: 'Documento declarativo usado para renderizar e editar sites que não pertencem ao portfólio legado.',
        additionalProperties: false,
        required: ['versao', 'nome', 'tipo', 'segmento', 'paginas', 'aparencia'],
        properties: {
          versao: { type: 'integer', const: 1 },
          nome: { type: 'string', maxLength: 120 },
          logo: { type: 'string', maxLength: 700000, description: 'Logotipo: endereço https ou imagem importada.' },
          whatsapp: { type: 'string', maxLength: 30, description: 'Número com DDD; vira o botão flutuante do WhatsApp.' },
          legenda: { type: 'string', maxLength: 80, description: 'Texto pequeno ao lado do logotipo.' },
          chamada: { type: 'object', additionalProperties: false, required: ['texto', 'link'], properties: { texto: { type: 'string', maxLength: 60 }, link: { type: 'string', maxLength: 2048 } } },
          rodape: { type: 'object', additionalProperties: false, required: ['esquerda', 'direita'], properties: { esquerda: { type: 'string', maxLength: 80 }, direita: { type: 'string', maxLength: 80 } } },
          tipo: {
            type: 'string',
            enum: ['portfolio', 'produto', 'cardapio', 'loja', 'software', 'apresentacao', 'projeto', 'servicos', 'institucional', 'branco'],
          },
          segmento: { type: 'string', maxLength: 100 },
          paginas: {
            type: 'array',
            maxItems: 50,
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['id', 'titulo', 'slug', 'secoes'],
              properties: {
                id: { type: 'string', minLength: 1, maxLength: 100 },
                titulo: { type: 'string', maxLength: 120 },
                slug: { type: 'string', maxLength: 160 },
                visivel: { type: 'boolean' },
                inicial: { type: 'boolean' },
                noMenu: { type: 'boolean' },
                secoes: {
                  type: 'array',
                  maxItems: 100,
                  items: {
                    type: 'object',
                    additionalProperties: false,
                    required: ['id', 'titulo', 'visivel', 'componentes'],
                    properties: {
                      id: { type: 'string', minLength: 1, maxLength: 100 },
                      titulo: { type: 'string', maxLength: 120 },
                      visivel: { type: 'boolean' },
                      noMenu: { type: 'boolean', description: 'false tira a seção do menu do cabeçalho.' },
                      rotuloDoMenu: { type: 'string', maxLength: 40, description: 'Nome curto no menu do cabeçalho.' },
                      componentes: {
                        type: 'array',
                        maxItems: 100,
                        items: {
                          type: 'object',
                          additionalProperties: false,
                          required: ['id', 'tipo', 'titulo', 'texto', 'link', 'midia', 'itens', 'preco'],
                          properties: {
                            id: { type: 'string', minLength: 1, maxLength: 100 },
                            tipo: {
                              type: 'string',
                              enum: ['titulo', 'texto', 'imagem', 'gif', 'video', 'botao', 'link', 'icone', 'forma', 'cartao', 'container', 'colunas', 'grade', 'galeria', 'carrossel', 'tabela', 'grafico', 'lista', 'divisor', 'formulario', 'produto', 'preco', 'catalogo', 'projeto', 'experiencia', 'linha-do-tempo', 'contato', 'depoimento', 'equipe', 'mapa', 'cta-fixo', 'planos', 'faq', 'indicadores', 'marca-animada', 'cardapio', 'whatsapp', 'fluxo'],
                            },
                            titulo: { type: 'string', maxLength: 160 },
                            texto: { type: 'string', maxLength: 10000 },
                            link: { type: 'string', maxLength: 2048 },
                            midia: { type: 'string', maxLength: 700000, description: 'Endereço https ou imagem importada (data:image) já reduzida pelo editor.' },
                            formato: { type: 'string', enum: ['grade', 'lista', 'destaque', 'carrossel'] },
                            marca: {
                              type: 'object',
                              description: 'Só para marca-animada: sequência de abertura, ruptura e repulsão do logotipo fragmentado.',
                              properties: {
                                abertura: { type: 'boolean' },
                                repulsao: { type: 'boolean' },
                                ruptura: { type: 'boolean' },
                                forca: { type: 'number', minimum: 0, maximum: 100 },
                                raio: { type: 'integer', minimum: 40, maximum: 300 },
                                malha: { type: 'array', maxItems: 12000, items: { type: 'number' }, description: 'Triângulos próprios da marca: 6 números por triângulo.' },
                                malhaLargura: { type: 'number', minimum: 100, maximum: 8000 },
                              },
                            },
                            cardapio: {
                              type: 'object',
                              description: 'Só para cardapio: categorias, produtos e complementos. Preços em centavos (inteiros).',
                              additionalProperties: false,
                              required: ['categorias', 'produtos', 'complementos'],
                              properties: {
                                categorias: { type: 'array', maxItems: 20, items: { type: 'object', additionalProperties: false, required: ['id', 'nome'], properties: { id: { type: 'string', minLength: 1, maxLength: 100 }, nome: { type: 'string', maxLength: 80 } } } },
                                produtos: {
                                  type: 'array',
                                  maxItems: 200,
                                  items: {
                                    type: 'object',
                                    additionalProperties: false,
                                    required: ['id', 'categoriaId', 'nome', 'precoCentavos'],
                                    properties: {
                                      id: { type: 'string', minLength: 1, maxLength: 100 },
                                      categoriaId: { type: 'string', maxLength: 100 },
                                      nome: { type: 'string', maxLength: 120 },
                                      descricao: { type: 'string', maxLength: 500 },
                                      tamanho: { type: 'string', maxLength: 40 },
                                      precoCentavos: { type: 'integer', minimum: 0, maximum: 100000000 },
                                      imagem: { type: 'string', maxLength: 700000 },
                                      disponivel: { type: 'boolean' },
                                      visivel: { type: 'boolean' },
                                      quantidadeMaxima: { type: 'integer', minimum: 1, maximum: 99 },
                                    },
                                  },
                                },
                                complementos: { type: 'array', maxItems: 100, items: { type: 'object', additionalProperties: false, required: ['id', 'nome', 'precoCentavos'], properties: { id: { type: 'string', minLength: 1, maxLength: 100 }, nome: { type: 'string', maxLength: 80 }, precoCentavos: { type: 'integer', minimum: 0, maximum: 100000000 }, disponivel: { type: 'boolean' } } } },
                              },
                            },
                            whatsapp: {
                              type: 'object',
                              description: 'Só para whatsapp. Um componente ativo exige número válido: 55 + DDD + telefone, só dígitos.',
                              additionalProperties: false,
                              required: ['numero', 'ativo'],
                              properties: {
                                numero: { type: 'string', maxLength: 20, pattern: '^(55[1-9][0-9]{9,10})?$' },
                                textoDoBotao: { type: 'string', maxLength: 60 },
                                mensagemInicial: { type: 'string', maxLength: 500 },
                                posicao: { type: 'string', enum: ['resumo', 'secao'] },
                                incluirPedido: { type: 'boolean' },
                                incluirQuantidades: { type: 'boolean' },
                                incluirComplementos: { type: 'boolean' },
                                incluirObservacoes: { type: 'boolean' },
                                incluirSubtotais: { type: 'boolean' },
                                incluirTotal: { type: 'boolean' },
                                ativo: { type: 'boolean' },
                              },
                              if: { properties: { ativo: { const: true } }, required: ['ativo'] },
                              then: { properties: { numero: { type: 'string', minLength: 12 } } },
                            },
                            fluxo: {
                              type: 'object',
                              description: 'Só para fluxo: cascata contínua ou mídia animada que atravessa o site inteiro.',
                              additionalProperties: false,
                              properties: {
                                ativo: { type: 'boolean' },
                                modo: { type: 'string', enum: ['cascata', 'midia'] },
                                velocidade: { type: 'number', minimum: 0, maximum: 300 },
                                imagemEstatica: { type: 'string', maxLength: 700000 },
                                texturaLiquido: { type: 'string', maxLength: 700000 },
                                corte: { type: 'number', minimum: 0, maximum: 2000 },
                                limitesInicio: { type: 'number', minimum: 0, maximum: 2000 },
                                limites: { type: 'array', maxItems: 2000, items: { type: 'number' } },
                                gotas: { type: 'boolean' },
                                posicaoHorizontal: { type: 'number', minimum: 0, maximum: 100 },
                                largura: { type: 'number', minimum: 5, maximum: 100 },
                                opacidade: { type: 'number', minimum: 0, maximum: 100 },
                                camada: { type: 'string', enum: ['fundo', 'frente'] },
                                comportamento: { type: 'string', enum: ['fixa', 'acompanha'] },
                                movimentoPorRolagem: { type: 'number', minimum: 0, maximum: 100 },
                                movimentoPorCursor: { type: 'number', minimum: 0, maximum: 100 },
                              },
                            },
                            itens: { type: 'array', maxItems: 100, items: { type: 'string', maxLength: 700000 } },
                            preco: { type: 'string', maxLength: 80 },
                            subtitulo: { type: 'string', maxLength: 300, description: 'Cargo, função, endereço ou horários, conforme o tipo.' },
                            nota: { type: 'integer', minimum: 1, maximum: 5, description: 'Nota do depoimento.' },
                            alt: { type: 'string', maxLength: 300, description: 'Texto alternativo da imagem.' },
                            decorativa: { type: 'boolean', description: 'Imagem só decorativa: leitores de tela a ignoram.' },
                            exemplo: { type: 'boolean', description: 'Texto de modelo ainda não editado; não aparece no site publicado.' },
                            estilo: {
                              type: 'object',
                              additionalProperties: false,
                              properties: {
                                corDeFundo: { type: 'string', maxLength: 30 },
                                corDoTexto: { type: 'string', maxLength: 30 },
                                corDosTitulos: { type: 'string', maxLength: 30 },
                                corDeDestaque: { type: 'string', maxLength: 30 },
                                corDoBotao: { type: 'string', maxLength: 30 },
                                corDoLink: { type: 'string', maxLength: 30 },
                                corDaBorda: { type: 'string', maxLength: 30 },
                                corDoCard: { type: 'string', maxLength: 30 },
                                fonte: { type: 'string', maxLength: 120 },
                                raioDaBorda: { type: 'number', minimum: 0, maximum: 64 },
                                sombra: { type: 'string', enum: ['nenhuma', 'suave', 'forte'] },
                                espacamento: { type: 'number', minimum: 0, maximum: 120 },
                                opacidade: { type: 'number', minimum: 0, maximum: 1 },
                                camada: { type: 'integer', minimum: 0, maximum: 20 },
                                animacaoDeEntrada: { type: 'string', enum: ['nenhuma', 'suave', 'deslizar', 'zoom'] },
                                efeitoAoPassar: { type: 'string', enum: ['nenhum', 'elevar', 'ampliar', 'brilho'] },
                                varianteDoHero: { type: 'string', enum: ['dividido', 'centralizado', 'fundo-cheio', 'minimalista', 'cartao', 'editorial'] },
                                estiloDosCards: { type: 'string', enum: ['borda', 'sombra', 'vidro', 'plano', 'contornado'] },
                                estiloDosBotoes: { type: 'string', enum: ['cheio', 'contorno', 'pilula', 'quadrado', 'sublinhado', 'gradiente'] },
                                divisorDeSecao: { type: 'string', enum: ['reto', 'onda', 'diagonal', 'curva'] },
                                posicaoLivre: { type: 'boolean' },
                                deslocamentoX: { type: 'number', minimum: -800, maximum: 800 },
                                deslocamentoY: { type: 'number', minimum: -800, maximum: 800 },
                                larguraPercentual: { type: 'number', minimum: 10, maximum: 100 },
                                altura: { type: 'number', minimum: 0, maximum: 900 },
                                alinhamento: { type: 'string', enum: ['esquerda', 'centro', 'direita'] },
                                tamanhoDoTexto: { type: 'number', minimum: 50, maximum: 250 },
                                filtroDaImagem: { type: 'string', enum: ['nenhum', 'cinza', 'sepia', 'desfoque'] },
                                proporcaoDaImagem: { type: 'string', enum: ['auto', '1/1', '4/3', '16/9', '3/4'] },
                                textoEmDegrade: { type: 'boolean' },
                                tipoDeFundo: { type: 'string', enum: ['solido', 'degrade', 'degrade-radial', 'imagem', 'gif', 'video', 'textura', 'padrao', 'estrelas', 'animado', 'malha', 'pontos', 'grade', 'ondas', 'papel', 'granulado', 'aurora', 'mesh'] },
                                imagemDeFundo: { type: 'string', maxLength: 700000 },
                                inicioDoDegrade: { type: 'string', maxLength: 30 },
                                fimDoDegrade: { type: 'string', maxLength: 30 },
                                corSobreposta: { type: 'string', maxLength: 30 },
                                opacidadeSobreposta: { type: 'number', minimum: 0, maximum: 1 },
                                posicaoDoFundo: { type: 'string', enum: ['centro', 'topo', 'base'] },
                                ajusteDoFundo: { type: 'string', enum: ['cobrir', 'conter'] },
                              },
                            },
                          },
                        },
                      },
                      estilo: {
                        type: 'object',
                        additionalProperties: false,
                        properties: {
                          corDeFundo: { type: 'string', maxLength: 30 },
                          corDoTexto: { type: 'string', maxLength: 30 },
                          corDosTitulos: { type: 'string', maxLength: 30 },
                          corDeDestaque: { type: 'string', maxLength: 30 },
                          corDoBotao: { type: 'string', maxLength: 30 },
                          corDoLink: { type: 'string', maxLength: 30 },
                          corDaBorda: { type: 'string', maxLength: 30 },
                          corDoCard: { type: 'string', maxLength: 30 },
                          fonte: { type: 'string', maxLength: 120 },
                          raioDaBorda: { type: 'number', minimum: 0, maximum: 64 },
                          sombra: { type: 'string', enum: ['nenhuma', 'suave', 'forte'] },
                          espacamento: { type: 'number', minimum: 0, maximum: 120 },
                          opacidade: { type: 'number', minimum: 0, maximum: 1 },
                          camada: { type: 'integer', minimum: 0, maximum: 20 },
                          animacaoDeEntrada: { type: 'string', enum: ['nenhuma', 'suave', 'deslizar', 'zoom'] },
                          efeitoAoPassar: { type: 'string', enum: ['nenhum', 'elevar', 'ampliar', 'brilho'] },
                          varianteDoHero: { type: 'string', enum: ['dividido', 'centralizado', 'fundo-cheio', 'minimalista', 'cartao', 'editorial'] },
                          estiloDosCards: { type: 'string', enum: ['borda', 'sombra', 'vidro', 'plano', 'contornado'] },
                          estiloDosBotoes: { type: 'string', enum: ['cheio', 'contorno', 'pilula', 'quadrado', 'sublinhado', 'gradiente'] },
                          divisorDeSecao: { type: 'string', enum: ['reto', 'onda', 'diagonal', 'curva'] },
                          barraInferior: { type: 'string', maxLength: 80 },
                          alturaDaSecao: { type: 'string', enum: ['auto', 'tela'] },
                          alinhamentoVertical: { type: 'string', enum: ['topo', 'centro', 'base'] },
                          disposicao: { type: 'string', enum: ['empilhado', 'duas-colunas', 'rotulo-e-conteudo', 'vitrine', 'a-direita'] },
                          posicaoLivre: { type: 'boolean' },
                          deslocamentoX: { type: 'number', minimum: -800, maximum: 800 },
                          deslocamentoY: { type: 'number', minimum: -800, maximum: 800 },
                          larguraPercentual: { type: 'number', minimum: 10, maximum: 100 },
                          altura: { type: 'number', minimum: 0, maximum: 900 },
                          alinhamento: { type: 'string', enum: ['esquerda', 'centro', 'direita'] },
                          tamanhoDoTexto: { type: 'number', minimum: 50, maximum: 250 },
                          filtroDaImagem: { type: 'string', enum: ['nenhum', 'cinza', 'sepia', 'desfoque'] },
                          proporcaoDaImagem: { type: 'string', enum: ['auto', '1/1', '4/3', '16/9', '3/4'] },
                          textoEmDegrade: { type: 'boolean' },
                          tipoDeFundo: { type: 'string', enum: ['solido', 'degrade', 'degrade-radial', 'imagem', 'gif', 'video', 'textura', 'padrao', 'estrelas', 'animado', 'malha', 'pontos', 'grade', 'ondas', 'papel', 'granulado', 'aurora', 'mesh'] },
                          imagemDeFundo: { type: 'string', maxLength: 700000 },
                          inicioDoDegrade: { type: 'string', maxLength: 30 },
                          fimDoDegrade: { type: 'string', maxLength: 30 },
                          corSobreposta: { type: 'string', maxLength: 30 },
                          opacidadeSobreposta: { type: 'number', minimum: 0, maximum: 1 },
                          posicaoDoFundo: { type: 'string', enum: ['centro', 'topo', 'base'] },
                          ajusteDoFundo: { type: 'string', enum: ['cobrir', 'conter'] },
                          fragmentos: SCHEMA_FRAGMENTOS,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          aparencia: {
            type: 'object',
            additionalProperties: false,
            required: ['tipoDeFundo', 'corDeFundo', 'imagemDeFundo', 'corSobreposta', 'opacidadeSobreposta', 'corDoTexto', 'corDosTitulos', 'corDeDestaque', 'inicioDoDegrade', 'fimDoDegrade', 'fonte', 'larguraMaxima', 'espacamento', 'colunasCelular', 'colunasTablet', 'colunasComputador', 'raioDaBorda', 'movimento'],
            properties: {
              tipoDeFundo: { type: 'string', enum: ['solido', 'degrade', 'degrade-radial', 'imagem', 'gif', 'video', 'textura', 'padrao', 'estrelas', 'animado', 'malha', 'pontos', 'grade', 'ondas', 'papel', 'granulado', 'aurora', 'mesh'] },
              corDeFundo: { type: 'string', maxLength: 30 },
              imagemDeFundo: { type: 'string', maxLength: 700000, description: 'Endereço https ou imagem importada (data:image) já reduzida pelo editor.' },
              posicaoDoFundo: { type: 'string', enum: ['centro', 'topo', 'base'] },
              ajusteDoFundo: { type: 'string', enum: ['cobrir', 'conter'] },
              fragmentos: SCHEMA_FRAGMENTOS,
              corSobreposta: { type: 'string', maxLength: 30 },
              opacidadeSobreposta: { type: 'number', minimum: 0, maximum: 1 },
              corDoTexto: { type: 'string', maxLength: 30 },
              corDosTitulos: { type: 'string', maxLength: 30 },
              corDeDestaque: { type: 'string', maxLength: 30 },
              corDoBotao: { type: 'string', maxLength: 30 },
              corDoLink: { type: 'string', maxLength: 30 },
              corDaBorda: { type: 'string', maxLength: 30 },
              corDoCard: { type: 'string', maxLength: 30 },
              sombra: { type: 'string', enum: ['nenhuma', 'suave', 'forte'] },
              inicioDoDegrade: { type: 'string', maxLength: 30 },
              fimDoDegrade: { type: 'string', maxLength: 30 },
              anguloDoDegrade: { type: 'integer', minimum: 0, maximum: 360 },
              sobreposicao: { type: 'string', enum: ['uniforme', 'degrade'] },
              corFinalDaSobreposicao: { type: 'string', maxLength: 30 },
              composicao: { type: 'string', enum: ['editorial', 'centralizada', 'dividida', 'panoramica', 'minimalista', 'grade'] },
              fonte: { type: 'string', maxLength: 120 },
              fonteDosTitulos: { type: 'string', maxLength: 120 },
              larguraMaxima: { type: 'integer', minimum: 320, maximum: 2400 },
              espacamento: { type: 'integer', minimum: 0, maximum: 120 },
              colunasCelular: { type: 'integer', minimum: 1, maximum: 2 },
              colunasTablet: { type: 'integer', minimum: 1, maximum: 4 },
              colunasComputador: { type: 'integer', minimum: 1, maximum: 6 },
              raioDaBorda: { type: 'integer', minimum: 0, maximum: 64 },
              movimento: { type: 'string', enum: ['nenhum', 'suave'] },
              animacaoDeEntrada: { type: 'string', enum: ['nenhuma', 'suave', 'deslizar', 'zoom'], description: 'Como seções e elementos aparecem ao rolar a página.' },
              efeitoAoPassar: { type: 'string', enum: ['nenhum', 'elevar', 'ampliar', 'brilho'], description: 'Efeito ao passar o mouse sobre cards e botões.' },
              varianteDoHero: { type: 'string', enum: ['dividido', 'centralizado', 'fundo-cheio', 'minimalista', 'cartao', 'editorial'] },
              estiloDosCards: { type: 'string', enum: ['borda', 'sombra', 'vidro', 'plano', 'contornado'] },
              estiloDosBotoes: { type: 'string', enum: ['cheio', 'contorno', 'pilula', 'quadrado', 'sublinhado', 'gradiente'] },
              divisorDeSecao: { type: 'string', enum: ['reto', 'onda', 'diagonal', 'curva'] },
              larguraDaPagina: { type: 'string', enum: ['contida', 'total'], description: 'contida: o site fica numa coluna; total: fundos e cabeçalho ocupam a tela inteira e só o conteúdo é limitado.' },
              direcaoDeRolagem: { type: 'string', enum: ['vertical', 'horizontal'], description: 'Para onde a página rola: para baixo ou de lado, uma seção por vez.' },
              contornos: { type: 'string', enum: ['padrao', 'suaves', 'nenhum'], description: 'O quanto aparecem linhas, bordas e barras de destaque.' },
              fundoUniforme: { type: 'boolean', description: 'Sem a faixa alternada entre as seções.' },
              estiloEditorial: { type: 'boolean', description: 'Tipografia editorial: títulos grandes e justos, rótulos em caixa-alta.' },
              corDoPadrao: { type: 'string', maxLength: 30 },
              escalaDoFundo: { type: 'number', minimum: 40, maximum: 300 },
              escalaDeTexto: { type: 'string', enum: ['pequena', 'media', 'grande'] },
              pesoDosTitulos: { type: 'integer', minimum: 300, maximum: 900 },
              pesoDoTexto: { type: 'integer', minimum: 300, maximum: 700 },
              espacoEntreLetras: { type: 'number', minimum: -5, maximum: 15 },
              alturaDaLinha: { type: 'integer', minimum: 110, maximum: 220 },
              caixaDosTitulos: { type: 'string', enum: ['normal', 'maiusculas'] },
              caixaDoTexto: { type: 'string', enum: ['normal', 'maiusculas'] },
              titulosEmItalico: { type: 'boolean' },
              varianteDoCabecalho: { type: 'string', enum: ['solido', 'transparente', 'centralizado', 'minimo', 'lateral'] },
              varianteDoRodape: { type: 'string', enum: ['simples', 'colunas', 'centralizado', 'navegacao'] },
              flutuacao: { type: 'boolean', description: 'Ícones e fotos do destaque flutuam suavemente.' },
              paralaxe: { type: 'boolean', description: 'O destaque se move um pouco mais devagar que a rolagem.' },
              duracaoDaAnimacao: { type: 'integer', minimum: 200, maximum: 1500, description: 'Duração das animações, em milissegundos.' },
              intensidadeDoMovimento: { type: 'integer', minimum: 0, maximum: 100, description: 'Força dos movimentos, de 0 a 100.' },
            },
          },
          legacyBackup: { type: 'string', maxLength: 5000000 },
        },
      },
      prototypeState: {
        type: 'object',
        description:
          'Estado visual consolidado do protótipo. O servidor é a fonte definitiva; o navegador usa estes valores apenas como cache de renderização.',
        additionalProperties: { type: 'string', maxLength: 5000000 },
      },
    },
  })

  app.addSchema({
    $id: 'PortfolioSnapshot',
    type: 'object',
    description: 'Portfólio completo + controle de versão.',
    required: ['revision', 'updatedAt', 'data'],
    properties: {
      revision: {
        type: 'integer',
        minimum: 1,
        description: 'Versão atual dos dados.',
        examples: [5],
      },
      updatedAt: {
        type: 'string',
        format: 'date-time',
        description: 'Data da última alteração.',
        examples: ['2025-01-15T12:00:00.000Z'],
      },
      data: { $ref: 'PortfolioDocument#' },
    },
  })

  app.addSchema({
    $id: 'ProfileWrite',
    ...revisionWrite({ $ref: 'Profile#' }, examples.profile),
  })

  app.addSchema({
    $id: 'HeroWrite',
    ...revisionWrite({ $ref: 'HeroContent#' }, examples.hero),
  })

  app.addSchema({
    $id: 'AboutWrite',
    ...revisionWrite({ $ref: 'AboutContent#' }, examples.about),
  })

  app.addSchema({
    $id: 'AppearanceWrite',
    ...revisionWrite({ $ref: 'Appearance#' }, examples.appearance),
  })

  app.addSchema({
    $id: 'AssistantWrite',
    ...revisionWrite({ $ref: 'AssistantConfig#' }, examples.assistant),
  })

  app.addSchema({
    $id: 'EditorWrite',
    ...revisionWrite({ $ref: 'EditorState#' }, {
      sectionLayouts: examples.sectionLayouts,
      sectionIcons: { experience: examples.sectionIcon },
      textStyles: { 'hero.title': examples.textStyle },
      freeElements: [examples.freeElement],
      assistantLayout: examples.assistantLayout,
    }),
  })
}
