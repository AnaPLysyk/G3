import type {
  AssistantConfig,
  AssistantConnectionCondition,
  AssistantContext,
  AssistantFlow,
  AssistantFlowBlock,
  AssistantFlowConnection,
  AssistantIdentity,
  AssistantMessageResponse,
  AssistantTestCase,
  PortfolioDocument,
  PublishedAssistantConfig,
} from '../domain/types.js'

interface RascunhoAssistente {
  identity: AssistantIdentity
  contexts: AssistantContext[]
  flows: AssistantFlow[]
  testCases: AssistantTestCase[]
  enabled: boolean
  usePortfolioKnowledge: boolean
}

interface Candidato {
  flow: AssistantFlow
  block: AssistantFlowBlock
  score: number
}

const TIPOS_VALIDOS = new Set(['pergunta', 'resposta', 'condicao', 'ligacao'])
const CONDICOES_VALIDAS = new Set<AssistantConnectionCondition>(['proximo', 'sim', 'nao'])
const PALAVRAS_IGNORADAS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na',
  'nos', 'nas', 'por', 'para', 'com', 'sem', 'que', 'qual', 'quais', 'como', 'onde', 'quando',
  'fale', 'fala', 'conte', 'conta', 'explica', 'explique', 'pode', 'poderia', 'me', 'seu', 'sua',
  'voce', 'você', 'eu', 'ela', 'ele', 'sobre', 'mais', 'isso', 'esta', 'este',
])

export const normalizarTexto = (value: string) =>
  value
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const distancia = (a: string, b: string) => {
  const custos = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    let anterior = custos[0]
    custos[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const atual = custos[j]
      custos[j] = Math.min(
        custos[j] + 1,
        custos[j - 1] + 1,
        anterior + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      anterior = atual
    }
  }
  return custos[b.length]
}

const listaTexto = (value: unknown): string[] => {
  const itens = Array.isArray(value) ? value : String(value ?? '').split(/\n|,|;/)
  return [...new Set(itens.map((item) => String(item).trim()).filter(Boolean))]
}

const normalizarContexto = (contexto: AssistantContext): AssistantContext => ({
  ...contexto,
  title: String(contexto.title ?? '').trim(),
  category: String(contexto.category ?? '').trim(),
  keywords: listaTexto(contexto.keywords),
  content: String(contexto.content ?? '').trim(),
  enabled: contexto.enabled !== false,
  questions: listaTexto(contexto.questions),
  variations: listaTexto(contexto.variations),
  synonyms: listaTexto(contexto.synonyms),
  references: listaTexto(contexto.references),
})

const identidadePadrao = (portfolio: PortfolioDocument): AssistantIdentity => ({
  name: `Assistente de ${portfolio.profile.name.split(' ')[0] || 'Portfólio'}`,
  avatarUrl: portfolio.profile.photoUrl ?? '',
  welcomeMessage:
    portfolio.assistant.greeting ||
    `Olá! Sou o assistente virtual de ${portfolio.profile.name}. Posso responder sobre este portfólio.`,
  tone: 'profissional',
  suggestions: listaTexto(portfolio.assistant.suggestions),
  unknownMessage:
    'Não encontrei essa informação no conteúdo público deste portfólio. Tente perguntar sobre experiência, projetos, competências ou contato.',
  visible: true,
})

const normalizarBloco = (
  bloco: AssistantFlowBlock,
  contextos: Map<string, AssistantContext>,
  indice: number,
): AssistantFlowBlock => {
  const antigo = bloco as AssistantFlowBlock & {
    knowledgeId?: string
    questions?: string[]
    minMatch?: number
    targetFlowId?: string
  }
  const tipos: Record<string, AssistantFlowBlock['type']> = {
    inicio: 'pergunta',
    mensagem: 'resposta',
    pergunta: 'pergunta',
    intencao: 'condicao',
    condicao: 'condicao',
    conhecimento: 'resposta',
    resposta: 'resposta',
    link: 'ligacao',
    encerramento: 'resposta',
  }
  const tipo = TIPOS_VALIDOS.has(bloco.type) ? bloco.type : tipos[bloco.type] ?? 'resposta'
  const questions = listaTexto(antigo.questions)
  const content = String(bloco.content ?? '').trim() ||
    (antigo.knowledgeId ? contextos.get(antigo.knowledgeId)?.content ?? '' : '')
  if (tipo === 'pergunta' && !questions.length && content.endsWith('?')) questions.push(content)
  const minMatch = Number(antigo.minMatch ?? 60)
  return {
    id: String(bloco.id ?? `bloco-${indice + 1}`),
    type: tipo,
    title: String(bloco.title ?? '').trim() || 'Bloco sem título',
    content,
    x: Number.isFinite(Number(bloco.x)) ? Number(bloco.x) : 80 + indice * 40,
    y: Number.isFinite(Number(bloco.y)) ? Number(bloco.y) : 80 + indice * 110,
    questions,
    minMatch: Number.isFinite(minMatch) ? Math.max(0, Math.min(100, minMatch)) : 60,
    ...(antigo.targetFlowId ? { targetFlowId: String(antigo.targetFlowId) } : {}),
  }
}

const normalizarFluxo = (fluxo: AssistantFlow, contextos: Map<string, AssistantContext>): AssistantFlow => ({
  id: String(fluxo.id),
  name: String(fluxo.name ?? '').trim() || 'Fluxo sem nome',
  enabled: fluxo.enabled !== false,
  blocks: (fluxo.blocks ?? []).map((bloco, indice) => normalizarBloco(bloco, contextos, indice)),
  connections: (fluxo.connections ?? []).map((conexao) => ({
    id: String(conexao.id),
    from: String(conexao.from),
    to: String(conexao.to),
    condition: CONDICOES_VALIDAS.has(conexao.condition as AssistantConnectionCondition)
      ? conexao.condition
      : 'proximo',
  })),
})

export const normalizarFluxosAssistente = (flows: AssistantFlow[], contexts: AssistantContext[]) => {
  const contextosPorId = new Map(contexts.map((contexto) => [contexto.id, contexto]))
  return flows.map((fluxo) => normalizarFluxo(fluxo, contextosPorId))
}

const fluxosDosContextos = (contextos: AssistantContext[]): AssistantFlow[] =>
  contextos.map((contexto) => {
    const id = `fluxo-${contexto.id}`
    const perguntas = [
      contexto.title,
      contexto.category,
      ...contexto.keywords,
      ...(contexto.questions ?? []),
      ...(contexto.variations ?? []),
      ...(contexto.synonyms ?? []),
    ].filter(Boolean)
    return {
      id,
      name: contexto.title,
      enabled: contexto.enabled,
      blocks: [
        {
          id: `${contexto.id}-pergunta`,
          type: 'pergunta',
          title: contexto.title,
          content: '',
          x: 80,
          y: 80,
          questions: listaTexto(perguntas),
          minMatch: 55,
        },
        {
          id: `${contexto.id}-resposta`,
          type: 'resposta',
          title: `Resposta · ${contexto.title}`,
          content: contexto.content,
          x: 80,
          y: 230,
          questions: [],
          minMatch: 70,
        },
      ],
      connections: [{
        id: `conexao-${contexto.id}`,
        from: `${contexto.id}-pergunta`,
        to: `${contexto.id}-resposta`,
        condition: 'proximo',
      }],
    }
  })

const contextosDoRascunho = (portfolio: PortfolioDocument): AssistantContext[] => {
  const contextos = new Map<string, AssistantContext>()
  const salvos = portfolio.prototypeState?.['ana_portfolio_ai_contexts_v1']
  if (salvos) {
    try {
      const itens = JSON.parse(salvos)
      if (Array.isArray(itens)) {
        itens.forEach((item) => {
          if (item?.id) contextos.set(String(item.id), normalizarContexto(item))
        })
      }
    } catch {}
  }
  ;(portfolio.assistant.contexts ?? []).forEach((contexto) => {
    contextos.set(contexto.id, normalizarContexto(contexto))
  })
  return [...contextos.values()]
}

export const prepararRascunhoAssistente = (portfolio: PortfolioDocument): RascunhoAssistente => {
  const contexts = contextosDoRascunho(portfolio)
  const flows = Array.isArray(portfolio.assistant.flows)
    ? normalizarFluxosAssistente(portfolio.assistant.flows, contexts)
    : fluxosDosContextos(contexts)
  return {
    identity: structuredClone(portfolio.assistant.identity ?? identidadePadrao(portfolio)),
    contexts,
    flows,
    testCases: structuredClone(portfolio.assistant.testCases ?? []),
    enabled: portfolio.assistant.enabled !== false,
    usePortfolioKnowledge: portfolio.assistant.usePortfolioKnowledge !== false,
  }
}

const blocoEntrada = (fluxo: AssistantFlow) =>
  fluxo.blocks.find((bloco) => bloco.type === 'pergunta') ?? fluxo.blocks[0]

export const validarFluxosAssistente = (flows: AssistantFlow[], _contexts: AssistantContext[] = []) => {
  const erros: string[] = []
  const fluxosPorId = new Map<string, AssistantFlow>()
  const blocosUtilizados = new Set<string>()
  const grafo = new Map<string, string[]>()
  const chave = (fluxoId: string, blocoId: string) => `${fluxoId}:${blocoId}`

  for (const fluxo of flows) {
    if (!fluxo.id || fluxosPorId.has(fluxo.id)) erros.push(`ID de fluxo duplicado ou vazio: ${fluxo.id || '(vazio)'}.`)
    fluxosPorId.set(fluxo.id, fluxo)
    if (!fluxo.name.trim()) erros.push(`O fluxo ${fluxo.id || '(sem id)'} precisa de um nome.`)
    if (!fluxo.blocks.length) erros.push(`${fluxo.name || fluxo.id}: adicione pelo menos um bloco.`)
    if (fluxo.enabled && !fluxo.blocks.some((bloco) => bloco.type === 'pergunta')) {
      erros.push(`${fluxo.name || fluxo.id}: o fluxo ativo precisa de um bloco de pergunta.`)
    }

    const blocosPorId = new Map<string, AssistantFlowBlock>()
    for (const bloco of fluxo.blocks) {
      if (!bloco.id || blocosUtilizados.has(bloco.id)) erros.push(`ID de bloco duplicado ou vazio: ${bloco.id || '(vazio)'}.`)
      blocosUtilizados.add(bloco.id)
      if (!bloco.id || blocosPorId.has(bloco.id)) erros.push(`${fluxo.name || fluxo.id}: bloco duplicado ${bloco.id || '(vazio)'}.`)
      blocosPorId.set(bloco.id, bloco)
      grafo.set(chave(fluxo.id, bloco.id), [])
      if (!TIPOS_VALIDOS.has(bloco.type)) erros.push(`${fluxo.name || fluxo.id}: tipo de bloco inválido ${bloco.type}.`)
      if (!bloco.title.trim()) erros.push(`${fluxo.name || fluxo.id}: o bloco ${bloco.id || '(vazio)'} precisa de título.`)
      if (bloco.content.length > 5000) erros.push(`${fluxo.name || fluxo.id}: a resposta do bloco ${bloco.title} excede 5000 caracteres.`)
      if (!Number.isFinite(bloco.minMatch) || bloco.minMatch < 0 || bloco.minMatch > 100) {
        erros.push(`${fluxo.name || fluxo.id}: a correspondência de ${bloco.title} deve ficar entre 0 e 100%.`)
      }
      if (!Number.isFinite(bloco.x) || !Number.isFinite(bloco.y)) erros.push(`${fluxo.name || fluxo.id}: posição inválida no bloco ${bloco.title}.`)
      if (bloco.type === 'ligacao' && !bloco.targetFlowId) erros.push(`${fluxo.name || fluxo.id}: selecione o fluxo destino da ligação ${bloco.title}.`)
    }

    const conexoesPorId = new Set<string>()
    const saidas = new Map<string, AssistantFlowConnection[]>()
    for (const conexao of fluxo.connections) {
      if (!conexao.id || conexoesPorId.has(conexao.id)) erros.push(`${fluxo.name || fluxo.id}: conexão duplicada ${conexao.id || '(vazio)'}.`)
      conexoesPorId.add(conexao.id)
      if (!blocosPorId.has(conexao.from) || !blocosPorId.has(conexao.to)) {
        erros.push(`${fluxo.name || fluxo.id}: conexão ${conexao.id} referencia bloco inexistente.`)
        continue
      }
      if (conexao.from === conexao.to) erros.push(`${fluxo.name || fluxo.id}: um bloco não pode conectar a si mesmo.`)
      const origem = blocosPorId.get(conexao.from)!
      const condicao = conexao.condition ?? 'proximo'
      if (!CONDICOES_VALIDAS.has(condicao)) erros.push(`${fluxo.name || fluxo.id}: condição de conexão inválida.`)
      if (origem.type === 'condicao' && condicao === 'proximo') {
        erros.push(`${fluxo.name || fluxo.id}: a condição ${origem.title} precisa de saídas Sim e Não.`)
      }
      if (origem.type !== 'condicao' && condicao !== 'proximo') {
        erros.push(`${fluxo.name || fluxo.id}: somente condições podem usar saídas Sim e Não.`)
      }
      const lista = saidas.get(conexao.from) ?? []
      lista.push(conexao)
      saidas.set(conexao.from, lista)
      grafo.get(chave(fluxo.id, conexao.from))?.push(chave(fluxo.id, conexao.to))
    }

    for (const bloco of fluxo.blocks) {
      const lista = saidas.get(bloco.id) ?? []
      if (bloco.type === 'condicao' && fluxo.enabled) {
        if (!lista.some((conexao) => conexao.condition === 'sim') || !lista.some((conexao) => conexao.condition === 'nao')) {
          erros.push(`${fluxo.name || fluxo.id}: a condição ${bloco.title} precisa de saídas Sim e Não.`)
        }
      }
      if (bloco.type !== 'condicao' && lista.length > 1) erros.push(`${fluxo.name || fluxo.id}: o bloco ${bloco.title} só pode ter uma próxima conexão.`)
    }
  }

  for (const fluxo of flows) {
    for (const bloco of fluxo.blocks) {
      if (bloco.type !== 'ligacao' || !bloco.targetFlowId) continue
      const destino = fluxosPorId.get(bloco.targetFlowId)
      const entrada = destino ? blocoEntrada(destino) : undefined
      if (!destino || !entrada) erros.push(`${fluxo.name || fluxo.id}: fluxo destino inexistente para ${bloco.title}.`)
      else grafo.get(chave(fluxo.id, bloco.id))?.push(chave(destino.id, entrada.id))
    }
  }

  const visitando = new Set<string>()
  const visitados = new Set<string>()
  const possuiCiclo = (id: string): boolean => {
    if (visitando.has(id)) return true
    if (visitados.has(id)) return false
    visitando.add(id)
    if ((grafo.get(id) ?? []).some(possuiCiclo)) return true
    visitando.delete(id)
    visitados.add(id)
    return false
  }
  if ([...grafo.keys()].some(possuiCiclo)) erros.push('Os fluxos contêm um ciclo de conexões ou ligações.')
  return erros
}

export const publicarAssistente = (portfolio: PortfolioDocument): PublishedAssistantConfig => {
  const rascunho = prepararRascunhoAssistente(portfolio)
  const erros = validarFluxosAssistente(rascunho.flows, rascunho.contexts)
  if (erros.length) throw new Error(`FLUXO_INVALIDO:${erros.join('|')}`)
  return {
    identity: rascunho.identity,
    contexts: rascunho.contexts.filter((contexto) => contexto.enabled),
    flows: rascunho.flows.filter((fluxo) => fluxo.enabled),
    enabled: rascunho.enabled,
    usePortfolioKnowledge: rascunho.usePortfolioKnowledge,
    publishedAt: new Date().toISOString(),
  }
}

export const prepararAssistentePublicado = (
  portfolio: PortfolioDocument,
): PublishedAssistantConfig | undefined => {
  const publicado = portfolio.assistant.published
  if (!publicado) return undefined
  const contextos = (publicado.contexts ?? []).map(normalizarContexto).filter((contexto) => contexto.enabled)
  const contextosPorId = new Map(contextos.map((contexto) => [contexto.id, contexto]))
  const identidade = publicado.identity ?? {
    ...identidadePadrao(portfolio),
    welcomeMessage: 'Olá! Sou o assistente virtual deste portfólio.',
    suggestions: [],
    unknownMessage: 'Não encontrei essa informação no conteúdo público deste portfólio.',
  }
  const flows = Array.isArray(publicado.flows)
    ? normalizarFluxosAssistente(publicado.flows, contextos)
    : fluxosDosContextos(contextos)
  return {
    ...publicado,
    identity: structuredClone(identidade),
    contexts: contextos,
    flows: flows.filter((fluxo) => fluxo.enabled),
    enabled: publicado.enabled !== false,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge !== false,
  }
}

export const assistenteParaVisitante = (portfolio: PortfolioDocument): AssistantConfig => {
  const publicado = prepararAssistentePublicado(portfolio)
  if (!publicado) {
    return {
      greeting: 'Este portfólio ainda não publicou um assistente.',
      suggestions: [],
      contexts: [],
      enabled: false,
      usePortfolioKnowledge: false,
    }
  }
  return {
    greeting: publicado.identity.welcomeMessage,
    suggestions: publicado.identity.suggestions,
    contexts: publicado.contexts,
    identity: publicado.identity,
    flows: publicado.flows,
    enabled: publicado.enabled,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge,
    published: publicado,
  }
}

const contextosDoPortfolio = (portfolio: PortfolioDocument): AssistantContext[] => {
  const projetos = portfolio.projects.filter((item) => item.visibility === 'public' && item.linked)
  return [
    {
      id: 'portfolio-perfil',
      title: `Perfil profissional de ${portfolio.profile.name}`,
      category: 'perfil',
      keywords: ['perfil', 'quem e', 'profissional', portfolio.profile.role],
      content: `${portfolio.profile.name} atua como ${portfolio.profile.role}. ${portfolio.about.body}`,
      enabled: true,
    },
    {
      id: 'portfolio-projetos',
      title: 'Projetos publicados',
      category: 'projetos',
      keywords: ['projeto', 'github', 'repositorio', 'tecnologia'],
      content: projetos.length
        ? projetos.map((item) => `${item.name}: ${item.description}${item.href ? ` (${item.href})` : ''}`).join(' ')
        : 'Este portfólio ainda não apresenta projetos publicados.',
      enabled: true,
    },
    {
      id: 'portfolio-experiencia',
      title: 'Experiência profissional',
      category: 'experiência',
      keywords: ['experiencia', 'trajetoria', 'carreira', 'trabalho', 'empresa'],
      content: portfolio.experience.map((item) => `${item.role} em ${item.company}: ${item.summary}`).join(' ') || 'Nenhuma experiência cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-competencias',
      title: 'Competências profissionais',
      category: 'competências',
      keywords: ['competencia', 'habilidade', 'ferramenta', 'tecnologia'],
      content: portfolio.competencies.map((item) => `${item.title}: ${item.description}`).join(' ') || 'Nenhuma competência cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-formacao',
      title: 'Formação acadêmica',
      category: 'formação',
      keywords: ['formacao', 'curso', 'faculdade', 'estudo'],
      content: portfolio.education.map((item) => `${item.title} - ${item.institution} (${item.status})`).join(' ') || 'Nenhuma formação cadastrada.',
      enabled: true,
    },
    {
      id: 'portfolio-contato',
      title: 'Contato público',
      category: 'contato',
      keywords: ['contato', 'email', 'linkedin', 'github', 'falar'],
      content: `Contato: ${portfolio.profile.email}. LinkedIn: ${portfolio.profile.linkedin}. GitHub: ${portfolio.profile.github}.`,
      enabled: true,
    },
  ]
}

const pontuarExpressao = (pergunta: string, expressao: string) => {
  const recebida = normalizarTexto(expressao)
  if (!recebida || !pergunta) return 0
  if (pergunta === recebida) return 100
  if (pergunta.includes(recebida)) return Math.round(82 + 18 * Math.min(1, recebida.length / pergunta.length))
  if (recebida.includes(pergunta) && pergunta.length >= 4) return 78

  const palavrasRecebidas = pergunta.split(' ').filter((palavra) => !PALAVRAS_IGNORADAS.has(palavra))
  const palavrasEsperadas = recebida.split(' ').filter((palavra) => !PALAVRAS_IGNORADAS.has(palavra))
  if (!palavrasEsperadas.length || !palavrasRecebidas.length) return 0
  let correspondidas = 0
  for (const esperada of palavrasEsperadas) {
    const encontrou = palavrasRecebidas.some((recebidaPalavra) =>
      recebidaPalavra === esperada ||
      (esperada.length >= 4 && recebidaPalavra.length >= 4 && distancia(recebidaPalavra, esperada) <= 1),
    )
    if (encontrou) correspondidas += 1
  }
  if (!correspondidas) return 0
  const cobertura = correspondidas / palavrasEsperadas.length
  const precisao = correspondidas / Math.max(1, palavrasRecebidas.length)
  if (cobertura === 1) return Math.round(70 + 30 * precisao)
  if (cobertura >= 0.5) return Math.round(cobertura * 80 + precisao * 10)
  return 0
}

const pontuarBloco = (pergunta: string, bloco: AssistantFlowBlock) =>
  Math.max(0, ...[bloco.title, ...bloco.questions].map((expressao) => pontuarExpressao(pergunta, expressao)))

const pontuarContexto = (pergunta: string, contexto: AssistantContext) =>
  Math.max(0, ...[
    contexto.title,
    contexto.category,
    ...contexto.keywords,
    ...(contexto.questions ?? []),
    ...(contexto.variations ?? []),
    ...(contexto.synonyms ?? []),
  ].map((expressao) => pontuarExpressao(pergunta, expressao)))

const ehContinuacao = (pergunta: string) =>
  /^(sim|nao|n|claro|certo|correto|verdadeiro|continuar|continuando|conte mais|fale mais|mais|e ai|e so|isso|proximo)\b/.test(pergunta)

const configuracaoPublicada = (
  portfolio: PortfolioDocument,
  rascunho: RascunhoAssistente,
): RascunhoAssistente => {
  const publicado = prepararAssistentePublicado(portfolio)
  if (!publicado) {
    return { ...rascunho, contexts: [], flows: [], enabled: false, usePortfolioKnowledge: false }
  }
  return {
    identity: structuredClone(publicado.identity),
    contexts: publicado.contexts,
    flows: publicado.flows,
    testCases: [],
    enabled: publicado.enabled,
    usePortfolioKnowledge: publicado.usePortfolioKnowledge,
  }
}

const encontrarBloco = (flows: AssistantFlow[], id?: string) => {
  if (!id) return undefined
  for (const flow of flows) {
    const block = flow.blocks.find((item) => item.id === id)
    if (block) return { flow, block }
  }
  return undefined
}

const continuidadeRecente = (
  pergunta: string,
  configuracao: RascunhoAssistente,
  recentBlockId?: string,
  recentContextId?: string,
): Candidato | undefined => {
  const flows = configuracao.flows.filter((fluxo) => fluxo.enabled)
  let recente = encontrarBloco(flows, recentBlockId)
  if (!recente && recentContextId) {
    const fluxo = flows.find((item) => item.id === recentContextId)
    const entrada = fluxo ? blocoEntrada(fluxo) : undefined
    if (fluxo && entrada) recente = { flow: fluxo, block: entrada }
  }
  if (!recente) return undefined
  const saidas = recente.flow.connections.filter((conexao) => conexao.from === recente.block.id)
  if (recente.block.type === 'condicao') {
    const explicito = /^(sim|claro|certo|correto|verdadeiro)\b/.test(pergunta) ? 'sim'
      : /^(nao|n|negativo|incorreto)\b/.test(pergunta) ? 'nao'
        : undefined
    const condicao = explicito ?? (pontuarExpressao(pergunta, recente.block.content) >= recente.block.minMatch ? 'sim' : 'nao')
    const conexao = saidas.find((item) => item.condition === condicao)
    const destino = conexao ? recente.flow.blocks.find((item) => item.id === conexao.to) : undefined
    return destino ? { flow: recente.flow, block: destino, score: 100 } : undefined
  }
  if (saidas.length === 1 && ehContinuacao(pergunta)) {
    const destino = recente.flow.blocks.find((item) => item.id === saidas[0].to)
    return destino ? { flow: recente.flow, block: destino, score: Math.max(1, destino.minMatch) } : undefined
  }
  const candidatos = saidas.map((conexao) => {
    const destino = recente!.flow.blocks.find((item) => item.id === conexao.to)
    return destino ? { flow: recente!.flow, block: destino, score: pontuarBloco(pergunta, destino) } : undefined
  }).filter((item): item is Candidato => Boolean(item) && item!.score >= item!.block.minMatch)
  return candidatos.sort((a, b) => b.score - a.score)[0]
}

const escolherMelhorBloco = (pergunta: string, flows: AssistantFlow[], flowId?: string) => {
  const candidatos = flows
    .filter((fluxo) => fluxo.enabled && (!flowId || fluxo.id === flowId))
    .flatMap((flow) => flow.blocks
      .filter((block) => block.type !== 'condicao')
      .map((block) => ({ flow, block, score: pontuarBloco(pergunta, block) }))
      .filter((candidato) => candidato.score > 0 && candidato.score >= candidato.block.minMatch))
    .sort((a, b) => b.score - a.score || Number(b.block.type === 'pergunta') - Number(a.block.type === 'pergunta'))
  const melhor = candidatos[0]
  const ambiguo = Boolean(melhor && candidatos[1] && candidatos[1].score === melhor.score && candidatos[1].flow.id !== melhor.flow.id)
  return { melhor, ambiguo, alternativas: candidatos.slice(0, 2) }
}

const executarCandidato = (
  pergunta: string,
  candidato: Candidato,
  configuracao: RascunhoAssistente,
  identity: AssistantIdentity,
): AssistantMessageResponse => {
  const respostas: string[] = []
  const path: string[] = []
  const visitados = new Set<string>()
  let flow = candidato.flow
  let bloco = candidato.block
  let blockId = bloco.id
  let fallbackReason: string | undefined

  for (let passo = 0; passo < 24; passo += 1) {
    const chave = `${flow.id}:${bloco.id}`
    if (visitados.has(chave)) {
      fallbackReason = 'ciclo_de_execucao'
      break
    }
    visitados.add(chave)
    blockId = bloco.id
    path.push(bloco.title)
    const conteudo = bloco.content.trim()
    const possuiSaida = flow.connections.some((conexao) => conexao.from === bloco.id)
    const prompt = bloco.type === 'pergunta' && (!conteudo || conteudo.endsWith('?')) && possuiSaida
    if (conteudo && !prompt && (bloco.type === 'pergunta' || bloco.type === 'resposta')) respostas.push(conteudo)

    if (bloco.type === 'condicao') {
      const explicito = /^(sim|claro|certo|correto|verdadeiro)\b/.test(pergunta) ? 'sim'
        : /^(nao|n|negativo|incorreto)\b/.test(pergunta) ? 'nao'
          : undefined
      const condicao = explicito ?? (pontuarExpressao(pergunta, conteudo) >= bloco.minMatch ? 'sim' : 'nao')
      const conexao = flow.connections.find((item) => item.from === bloco.id && item.condition === condicao)
      const destino = conexao ? flow.blocks.find((item) => item.id === conexao.to) : undefined
      if (!destino) break
      bloco = destino
      continue
    }

    if (bloco.type === 'ligacao') {
      const destino = configuracao.flows.find((item) => item.id === bloco.targetFlowId && item.enabled)
      const entrada = destino ? blocoEntrada(destino) : undefined
      if (!destino || !entrada) {
        fallbackReason = 'ligacao_invalida'
        break
      }
      flow = destino
      bloco = entrada
      continue
    }

    const saidas = flow.connections.filter((conexao) => conexao.from === bloco.id)
    if (!saidas.length) break
    if (saidas.length === 1) {
      const destino = flow.blocks.find((item) => item.id === saidas[0].to)
      if (!destino) break
      bloco = destino
      continue
    }

    const opcoes = saidas.map((conexao) => {
      const destino = flow.blocks.find((item) => item.id === conexao.to)
      return destino ? { block: destino, score: pontuarBloco(pergunta, destino) } : undefined
    }).filter((item): item is { block: AssistantFlowBlock; score: number } => Boolean(item))
      .sort((a, b) => b.score - a.score)
    if (opcoes[0] && opcoes[0].score >= opcoes[0].block.minMatch) {
      bloco = opcoes[0].block
      continue
    }
    fallbackReason = 'ramo_nao_definido'
    if (!respostas.length) {
      respostas.push(`Posso continuar com: ${opcoes.map((item) => item.block.title).join(', ')}. Qual você prefere?`)
    }
    break
  }

  const reply = [...new Set(respostas.map((item) => item.trim()).filter(Boolean))].join('\n\n') || identity.unknownMessage
  return {
    reply,
    source: 'portfolio',
    intent: flow.name,
    contextId: flow.id,
    path,
    flowId: flow.id,
    blockId,
    matchScore: candidato.score,
    ...(fallbackReason ? { fallbackReason } : {}),
  }
}

export const answerFromPortfolio = (
  message: string,
  portfolio: PortfolioDocument,
  options: {
    useDraft?: boolean
    recentContextId?: string
    recentBlockId?: string
    flowId?: string
    ignorarAtivacao?: boolean
  } = {},
): AssistantMessageResponse => {
  const rascunho = prepararRascunhoAssistente(portfolio)
  const configuracao = options.useDraft ? rascunho : configuracaoPublicada(portfolio, rascunho)
  const pergunta = normalizarTexto(message)

  if (!configuracao.enabled && !options.ignorarAtivacao) {
    return {
      reply: 'Este assistente está desativado no momento.',
      source: 'portfolio',
      intent: 'desativada',
      path: [],
      fallbackReason: portfolio.assistant.published ? 'assistente_desativado' : 'assistente_nao_publicado',
    }
  }
  if (/^(oi|ola|bom dia|boa tarde|boa noite|e ai)\b/.test(pergunta)) {
    return { reply: configuracao.identity.welcomeMessage, source: 'portfolio', intent: 'saudacao', path: [] }
  }

  const recente = continuidadeRecente(
    pergunta,
    configuracao,
    options.recentBlockId,
    options.recentContextId,
  )
  if (recente && (!options.flowId || recente.flow.id === options.flowId)) return executarCandidato(pergunta, recente, configuracao, configuracao.identity)

  const selecao = escolherMelhorBloco(pergunta, configuracao.flows, options.flowId)
  if (selecao.ambiguo && selecao.alternativas.length === 2) {
    return {
      reply: `Encontrei mais de um assunto possível: ${selecao.alternativas[0].flow.name} ou ${selecao.alternativas[1].flow.name}. Sobre qual deles você quer saber?`,
      source: 'portfolio',
      intent: 'esclarecimento',
      path: [],
      fallbackReason: 'mais_de_um_fluxo',
    }
  }
  if (selecao.melhor) return executarCandidato(pergunta, selecao.melhor, configuracao, configuracao.identity)

  if (configuracao.usePortfolioKnowledge && !options.flowId) {
    const contextos = contextosDoPortfolio(portfolio)
      .map((contexto) => ({ contexto, score: pontuarContexto(pergunta, contexto) }))
      .filter((item) => item.score >= 50)
      .sort((a, b) => b.score - a.score)
    if (contextos.length > 1 && contextos[0].score === contextos[1].score) {
      return {
        reply: `Encontrei mais de um assunto possível: ${contextos[0].contexto.title} ou ${contextos[1].contexto.title}. Sobre qual deles você quer saber?`,
        source: 'portfolio',
        intent: 'esclarecimento',
        path: [],
        fallbackReason: 'mais_de_um_contexto',
      }
    }
    const escolhido = contextos[0]?.contexto
    if (escolhido) {
      return {
        reply: escolhido.content,
        source: 'portfolio',
        intent: escolhido.category || escolhido.title,
        contextId: escolhido.id,
        path: [escolhido.title],
        matchScore: contextos[0].score,
      }
    }
  }

  return {
    reply: configuracao.identity.unknownMessage,
    source: 'portfolio',
    intent: 'desconhecida',
    path: [],
    fallbackReason: pergunta.length < 4 ? 'pergunta_incompleta' : 'correspondencia_insuficiente',
  }
}

export const executarLaboratorio = (
  portfolio: PortfolioDocument,
  casos: AssistantTestCase[] = prepararRascunhoAssistente(portfolio).testCases,
) => casos.map((caso) => {
  const resultado = answerFromPortfolio(caso.question, portfolio, {
    useDraft: true,
    ignorarAtivacao: true,
  })
  const passou = normalizarTexto(resultado.reply).includes(normalizarTexto(caso.expectedContains))
  return { ...caso, passou, resultado }
})
