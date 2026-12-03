import type { AssistantFlow, PortfolioDocument } from '../compartilhado/tipos.js'

// Cria os fluxos de conversa (Pergunta -> Resposta) a partir dos dados do próprio portfólio:
// perfil, experiência, competências, projetos, formação, destaques e contato.
// Assunto sem dados no portfólio não gera fluxo, para o assistente nunca inventar resposta.

const umFluxo = (id: string, nome: string, perguntas: string[], resposta: string): AssistantFlow => ({
  id: `fluxo-${id}`,
  name: nome,
  enabled: true,
  blocks: [
    { id: `pergunta-${id}`, type: 'pergunta', title: nome, content: '', x: 80, y: 80, questions: perguntas, minMatch: 60 },
    { id: `resposta-${id}`, type: 'resposta', title: nome, content: resposta, x: 360, y: 80, questions: [], minMatch: 70 },
  ],
  connections: [{ id: `${id}-resposta`, from: `pergunta-${id}`, to: `resposta-${id}`, condition: 'proximo' }],
})

const lista = (itens: string[]) => itens.join('\n')

export const criarFluxosDoPortfolio = (portfolio: PortfolioDocument): AssistantFlow[] => {
  const { profile, competencies, projects, experience, education, highlights } = portfolio
  const fluxos: AssistantFlow[] = []
  const primeiroNome = profile.name.split(' ')[0]

  if (profile.name) {
    const cargo = [profile.role, profile.level].filter(Boolean).join(' ')
    const area = profile.area ? ` na área de ${profile.area}` : ''
    const local = profile.location ? ` Moro em ${profile.location}.` : ''
    fluxos.push(umFluxo(
      'perfil',
      'Quem sou eu',
      ['Quem é você?', `Quem é ${primeiroNome}?`, 'Fale sobre você', 'Qual é a sua profissão?', 'O que você faz?'],
      `Eu sou ${profile.name}${cargo ? `, ${cargo}` : ''}${area}. ${portfolio.hero.intro}${local}`.trim(),
    ))
  }

  if (experience.length > 0) {
    fluxos.push(umFluxo(
      'trajetoria',
      'Trajetória profissional',
      ['Qual é a sua trajetória?', 'Onde você já trabalhou?', 'Qual é a sua experiência?', 'Experiência profissional'],
      lista(experience.map((item) => `• ${item.role} — ${item.company} (${item.period}). ${item.summary}`)),
    ))
  }

  const automacao = competencies.find((item) => /automa/i.test(item.title))
  if (automacao) {
    fluxos.push(umFluxo(
      'automacao',
      'Automação de testes',
      ['Você trabalha com automação?', 'Qual ferramenta de automação você usa?', 'Playwright', 'Automação de testes'],
      `${automacao.description} Tecnologias: ${automacao.tags.join(', ')}.`,
    ))
  }

  const api = competencies.find((item) => /api/i.test(item.title))
  if (api) {
    fluxos.push(umFluxo(
      'api',
      'API e integrações',
      ['Você testa API?', 'Você conhece Postman?', 'Experiência com API', 'Testes de integração'],
      `${api.description} Tecnologias: ${api.tags.join(', ')}.`,
    ))
  }

  if (competencies.length > 0) {
    fluxos.push(umFluxo(
      'competencias',
      'Competências',
      ['Quais são suas competências?', 'Quais são suas habilidades?', 'No que você é boa?', 'Habilidades técnicas'],
      lista(competencies.map((item) => `• ${item.title}: ${item.description}`)),
    ))
  }

  const projetosPublicos = projects.filter((item) => item.visibility === 'public')
  if (projetosPublicos.length > 0) {
    fluxos.push(umFluxo(
      'projetos',
      'Projetos',
      ['Quais são seus projetos?', 'Você tem algum projeto?', 'Projetos pessoais', 'O que você já construiu?'],
      lista(projetosPublicos.map((item) => `• ${item.name}: ${item.description}${item.href ? ` ${item.href}` : ''}`)),
    ))
  }

  if (education.length > 0) {
    fluxos.push(umFluxo(
      'formacao',
      'Formação e cursos',
      ['Qual é a sua formação?', 'Onde você estuda?', 'Você tem faculdade?', 'Cursos e extensões'],
      lista(education.map((item) => `• ${item.title} — ${item.institution} (${item.status})`)),
    ))
  }

  if (highlights.length > 0) {
    fluxos.push(umFluxo(
      'destaques',
      'Destaques e reconhecimentos',
      ['Quais são seus destaques?', 'Você ganhou algum prêmio?', 'Reconhecimentos', 'Palestras e eventos'],
      lista(highlights.map((item) => `• ${item.title}. ${item.description}`)),
    ))
  }

  const contatos = [
    profile.email && `E-mail: ${profile.email}`,
    profile.whatsapp && `WhatsApp: ${profile.whatsapp}`,
    profile.linkedin && `LinkedIn: ${profile.linkedin}`,
    profile.github && `GitHub: ${profile.github}`,
  ].filter((item): item is string => Boolean(item))
  if (contatos.length > 0) {
    fluxos.push(umFluxo(
      'contato',
      'Como falar comigo',
      ['Como entrar em contato?', 'Qual é o seu e-mail?', 'Qual é o seu WhatsApp?', 'Como falar com você?', 'Como falo com você?', 'Quero falar com você', 'Como te contatar?', 'Qual é o seu LinkedIn?', 'Qual é o seu GitHub?'],
      lista(contatos),
    ))
  }

  return fluxos
}
