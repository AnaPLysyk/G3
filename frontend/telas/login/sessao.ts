import type { WebsiteDocument } from '../../compartilhado/modelo-site'

// Fala com a API e guarda a sessão na mesma chave que o editor (frontend/compartilhado/ponte-api.js) já usa.
const emLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
const api = (caminho: string) => `${emLocalhost ? 'http://127.0.0.1:3333' : ''}/api/v1${caminho}`

export interface MeuPortfolio {
  endereco: string
  publicado: boolean
  emExemplos: boolean
  revisao: number
  // O rascunho já difere da versão que o visitante vê?
  alteracoesNaoPublicadas: boolean
  conteudo: PortfolioConteudo
}

export interface PortfolioConteudo extends Record<string, unknown> {
  website?: WebsiteDocument
  profile?: { name?: string }
  prototypeState?: Record<string, string>
}

export interface ExemploDeSite {
  endereco: string
  titulo: string
  tipo: string | null
  destaque: boolean
  atualizadoEm: string
}

export const temSessao = () => Boolean(sessionStorage.getItem('portfolio_access_token'))

const cabecalho = () => ({ Authorization: `Bearer ${sessionStorage.getItem('portfolio_access_token')}` })

const limparCacheDoPortfolio = () => {
  for (let indice = localStorage.length - 1; indice >= 0; indice -= 1) {
    const chave = localStorage.key(indice)
    if (chave?.startsWith('ana_portfolio_') || chave?.startsWith('ana-portfolio:')) {
      localStorage.removeItem(chave)
    }
  }
}

const mensagemDeErro = async (resposta: Response) => {
  const corpo = await resposta.json().catch(() => ({}))
  return corpo.message || 'Não foi possível concluir. Tente novamente.'
}

export async function entrar(email: string, senha: string) {
  let resposta: Response
  try {
    resposta = await fetch(api('/auth/login'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim().toLowerCase(), password: senha }),
    })
  } catch {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  }
  if (resposta.status === 503) throw new Error('Serviço indisponível neste ambiente.')
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const sessao = await resposta.json()
  // As chaves do protótipo ainda são compartilhadas pelo navegador. Remove o
  // perfil anterior antes de montar o iframe da nova sessão.
  limparCacheDoPortfolio()
  sessionStorage.setItem('portfolio_access_token', sessao.accessToken)
  sessionStorage.setItem('portfolio_user', JSON.stringify(sessao.usuario ?? {}))
}

export async function criarConta(nome: string, email: string, senha: string) {
  let resposta: Response
  try {
    resposta = await fetch(api('/auth/register'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nome.trim(), email: email.trim().toLowerCase(), password: senha }),
    })
  } catch {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  }
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  await entrar(email, senha)
}

export function sair() {
  const cabecalhoAtual = temSessao() ? cabecalho() : undefined
  if (cabecalhoAtual) fetch(api('/auth/logout'), { method: 'POST', headers: cabecalhoAtual }).catch(() => {})
  sessionStorage.removeItem('portfolio_access_token')
  sessionStorage.removeItem('portfolio_user')
  limparCacheDoPortfolio()
}

export async function buscarMeuPortfolio(): Promise<MeuPortfolio | null> {
  try {
    const resposta = await fetch(api('/me/portfolio'), { headers: cabecalho(), cache: 'no-store' })
    if (!resposta.ok) return null
    const portfolio = await resposta.json()
    return {
      endereco: portfolio.endereco,
      publicado: portfolio.publicado,
      emExemplos: portfolio.emExemplos !== false,
      revisao: portfolio.revisao,
      alteracoesNaoPublicadas: portfolio.alteracoesNaoPublicadas !== false,
      conteudo: portfolio.conteudo,
    }
  } catch {
    return null
  }
}

export async function buscarPortfolioPublicado(endereco: string): Promise<MeuPortfolio | null> {
  try {
    const resposta = await fetch(api(`/portfolios/${encodeURIComponent(endereco)}`), { cache: 'no-store' })
    if (!resposta.ok) return null
    const portfolio = await resposta.json()
    return {
      endereco: portfolio.endereco,
      publicado: portfolio.publicado,
      emExemplos: portfolio.emExemplos !== false,
      revisao: portfolio.revisao,
      alteracoesNaoPublicadas: false,
      conteudo: portfolio.conteudo,
    }
  } catch {
    return null
  }
}

// publicar=false grava só o rascunho; publicar=true também atualiza o site que os visitantes veem.
export async function salvarMeuPortfolio(portfolio: MeuPortfolio, website: WebsiteDocument, publicar: boolean): Promise<MeuPortfolio> {
  const resposta = await fetch(api('/me/portfolio'), {
    method: 'PUT',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      revisaoEsperada: portfolio.revisao,
      conteudo: { ...portfolio.conteudo, website },
      publicado: publicar,
    }),
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const salvo = await resposta.json()
  return {
    endereco: salvo.endereco,
    publicado: salvo.publicado,
    emExemplos: salvo.emExemplos !== false,
    revisao: salvo.revisao,
    alteracoesNaoPublicadas: salvo.alteracoesNaoPublicadas !== false,
    conteudo: salvo.conteudo,
  }
}

// Liga ou desliga a presença do próprio site na página de exemplos. Devolve false se falhar.
export async function definirEmExemplos(mostrar: boolean) {
  try {
    const resposta = await fetch(api('/me/exemplo'), {
      method: 'PUT',
      headers: { ...cabecalho(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ mostrar }),
    })
    return resposta.ok
  } catch {
    return false
  }
}

// Sem API (site estático), a página de exemplos mostra só o site da Ana, que vive no protótipo.
export async function buscarExemplos(): Promise<ExemploDeSite[]> {
  const soAna: ExemploDeSite[] = [
    { endereco: 'ana', titulo: 'Ana Paula Lysyk', tipo: 'portfolio', destaque: true, atualizadoEm: '' },
  ]
  try {
    const resposta = await fetch(api('/exemplos'), { cache: 'no-store' })
    if (!resposta.ok || !resposta.headers.get('content-type')?.includes('json')) return soAna
    return await resposta.json()
  } catch {
    return soAna
  }
}

// 'existe' | 'nao-existe' | 'sem-api' (ambiente estático, sem API para consultar)
export async function portfolioPublicadoExiste(endereco: string) {
  try {
    const resposta = await fetch(api(`/portfolios/${encodeURIComponent(endereco)}`), { cache: 'no-store' })
    // Num site estático, /api/... devolve HTML: isso não é resposta da API.
    if (!resposta.headers.get('content-type')?.includes('json')) return 'sem-api'
    return resposta.ok ? 'existe' : 'nao-existe'
  } catch {
    return 'sem-api'
  }
}
