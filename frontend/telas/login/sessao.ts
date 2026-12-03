import type { WebsiteDocument } from '../../compartilhado/modelo-site'

// Fala com a API e guarda a sessão na mesma chave que o editor (frontend/compartilhado/ponte-api.js) já usa.
const emLocalhost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)
const origemApi = emLocalhost && window.location.port === '5173' ? 'http://127.0.0.1:3333' : ''
const api = (caminho: string) => `${origemApi}/api/v1${caminho}`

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
  // Sites com o mesmo dono aparecem juntos, num carrossel.
  dono: string
  atualizadoEm: string
}

export interface SessaoAtiva {
  id: string
  criadoEm: string
  expiraEm: string
  atual: boolean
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

const solicitar = async (caminho: string, dados: Record<string, string>, autenticada = false) => {
  let resposta: Response
  try {
    resposta = await fetch(api(caminho), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(autenticada ? cabecalho() : {}),
      },
      body: JSON.stringify(dados),
    })
  } catch {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  }
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta
}

interface SessaoDaApi {
  accessToken: string
  usuario: { email: string }
}

const guardarSessao = async (resposta: Response): Promise<SessaoDaApi> => {
  const sessao = await resposta.json() as SessaoDaApi
  // As chaves do protótipo ainda são compartilhadas pelo navegador. Remove o
  // perfil anterior antes de montar o iframe da nova sessão.
  limparCacheDoPortfolio()
  sessionStorage.setItem('portfolio_access_token', sessao.accessToken)
  sessionStorage.setItem('portfolio_user', JSON.stringify(sessao.usuario ?? {}))
  return sessao
}

export async function entrar(email: string, senha: string) {
  const resposta = await solicitar('/auth/login', { email: email.trim().toLowerCase(), password: senha })
  await guardarSessao(resposta)
}

export async function criarConta(nome: string, email: string, senha: string) {
  await solicitar('/auth/register', {
    nome: nome.trim(),
    email: email.trim().toLowerCase(),
    password: senha,
  })
}

export async function confirmarCadastro(email: string, codigo: string) {
  const resposta = await solicitar('/auth/register/verify', { email: email.trim().toLowerCase(), codigo })
  await guardarSessao(resposta)
}

export async function solicitarCodigoLogin(email: string) {
  await solicitar('/auth/login/code', { email: email.trim().toLowerCase() })
}

export async function entrarComCodigo(email: string, codigo: string) {
  const resposta = await solicitar('/auth/login/code/verify', { email: email.trim().toLowerCase(), codigo })
  await guardarSessao(resposta)
}

export async function solicitarRedefinicaoSenha(email: string) {
  await solicitar('/auth/password/forgot', { email: email.trim().toLowerCase() })
}

export async function redefinirSenha(email: string, codigo: string, senhaNova: string) {
  const resposta = await solicitar('/auth/password/reset', {
    email: email.trim().toLowerCase(),
    codigo,
    senhaNova,
  })
  return resposta.json() as Promise<{ message: string; notificationSent: boolean }>
}

export async function trocarTicketGoogle(ticket: string) {
  const resposta = await solicitar('/auth/google/session', { ticket })
  const sessao = await guardarSessao(resposta)
  return sessao.usuario
}

export async function iniciarLoginGoogle() {
  const resposta = await solicitar('/auth/google/start', {})
  const corpo = await resposta.json()
  if (typeof corpo.authorizationUrl !== 'string') {
    throw new Error('O serviço não retornou o endereço de autorização Google.')
  }
  return corpo.authorizationUrl
}

export async function iniciarVinculacaoGoogle() {
  const resposta = await fetch(api('/auth/google/link'), {
    method: 'POST',
    headers: cabecalho(),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  const corpo = await resposta.json()
  if (typeof corpo.authorizationUrl !== 'string') {
    throw new Error('O serviço não retornou o endereço de autorização Google.')
  }
  return corpo.authorizationUrl
}

export async function listarSessoes(): Promise<SessaoAtiva[]> {
  const resposta = await fetch(api('/auth/sessions'), { headers: cabecalho(), cache: 'no-store' }).catch(() => {
    throw new Error('Não foi possível consultar as sessões. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function revogarSessao(id: string) {
  const resposta = await fetch(api(`/auth/sessions/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: cabecalho(),
  }).catch(() => {
    throw new Error('Não foi possível encerrar a sessão. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

export async function alterarSenha(senhaAtual: string, senhaNova: string) {
  const resposta = await fetch(api('/auth/password'), {
    method: 'PUT',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ senhaAtual, senhaNova }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json() as Promise<{ message: string; notificationSent: boolean }>
}

export interface MinhaConta { nome: string; email: string; papel: string }

export async function buscarMinhaConta(): Promise<MinhaConta> {
  const resposta = await fetch(api('/auth/me'), { headers: cabecalho(), cache: 'no-store' }).catch(() => {
    throw new Error('Não foi possível consultar os dados da conta. Tente novamente.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function atualizarNomeDaConta(nome: string): Promise<MinhaConta> {
  const resposta = await fetch(api('/auth/account'), {
    method: 'PATCH',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

export async function excluirMinhaConta(confirmacaoEmail: string) {
  const resposta = await fetch(api('/auth/account'), {
    method: 'DELETE',
    headers: { ...cabecalho(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmacaoEmail }),
  }).catch(() => {
    throw new Error('Serviço indisponível neste ambiente. Tente novamente em instantes.')
  })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

export function limparSessaoLocal() {
  sessionStorage.removeItem('portfolio_access_token')
  sessionStorage.removeItem('portfolio_user')
  limparCacheDoPortfolio()
}

export function sair() {
  const cabecalhoAtual = temSessao() ? cabecalho() : undefined
  if (!cabecalhoAtual) {
    limparSessaoLocal()
    return Promise.resolve(true)
  }
  return fetch(api('/auth/logout'), { method: 'POST', headers: cabecalhoAtual })
    .then((resposta) => {
      limparSessaoLocal()
      return resposta.ok
    })
    .catch(() => {
      limparSessaoLocal()
      return false
    })
}

// Sem endereço, a API devolve o site principal (o mais antigo) da conta.
const consultaDoSite = (endereco?: string) => (endereco ? `?endereco=${encodeURIComponent(endereco)}` : '')

export async function buscarMeuPortfolio(endereco?: string): Promise<MeuPortfolio | null> {
  try {
    const resposta = await fetch(api(`/me/portfolio${consultaDoSite(endereco)}`), { headers: cabecalho(), cache: 'no-store' })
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
    // Sem 'no-store': o servidor manda ETag + must-revalidate, então conteúdo repetido
    // volta como 304 (sem corpo) e publicação nova muda o ETag — nunca fica velho.
    const resposta = await fetch(api(`/portfolios/${encodeURIComponent(endereco)}`))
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
  const resposta = await fetch(api(`/me/portfolio${consultaDoSite(portfolio.endereco)}`), {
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
export async function definirEmExemplos(mostrar: boolean, endereco?: string) {
  try {
    const resposta = await fetch(api(`/me/exemplo${consultaDoSite(endereco)}`), {
      method: 'PUT',
      headers: { ...cabecalho(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ mostrar }),
    })
    return resposta.ok
  } catch {
    return false
  }
}

export interface ResumoDeSite {
  endereco: string
  nome: string
  publicado: boolean
  alteracoesNaoPublicadas: boolean
  emExemplos: boolean
  atualizadoEm: string
}

export async function listarMeusSites(): Promise<ResumoDeSite[]> {
  const resposta = await fetch(api('/me/portfolios'), { headers: cabecalho(), cache: 'no-store' })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return resposta.json()
}

// Cria um site em branco (rascunho) e devolve o endereço dele.
export async function criarMeuSite(): Promise<string> {
  const resposta = await fetch(api('/me/portfolios'), { method: 'POST', headers: cabecalho() })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
  return (await resposta.json()).endereco
}

export async function excluirMeuSite(endereco: string) {
  const resposta = await fetch(api(`/me/portfolios/${encodeURIComponent(endereco)}`), { method: 'DELETE', headers: cabecalho() })
  if (!resposta.ok) throw new Error(await mensagemDeErro(resposta))
}

// Sem API (site estático), a página de exemplos mostra só o site da Ana, que vive no protótipo.
export async function buscarExemplos(): Promise<ExemploDeSite[]> {
  const soAna: ExemploDeSite[] = [
    { endereco: 'ana', titulo: 'Ana Paula Lysyk', tipo: 'portfolio', destaque: true, dono: 'ana', atualizadoEm: '' },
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
    // HEAD responde só os cabeçalhos: a existência do site não precisa baixar o conteúdo
    // inteiro (sites com imagens embutidas passam de 300 kB) antes de abrir o quadro.
    const resposta = await fetch(api(`/portfolios/${encodeURIComponent(endereco)}`), { method: 'HEAD' })
    // Num site estático, /api/... devolve HTML: isso não é resposta da API.
    if (!resposta.headers.get('content-type')?.includes('json')) return 'sem-api'
    return resposta.ok ? 'existe' : 'nao-existe'
  } catch {
    return 'sem-api'
  }
}
