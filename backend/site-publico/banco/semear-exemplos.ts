// Cria (ou atualiza) as nove contas demonstrativas e publica um site de exemplo em cada uma, pela API real.
// É idempotente: reexecutar só atualiza o site das contas de exemplo; nunca duplica nem toca em outras contas.
//
//   npm run seed:exemplos
//
// Variáveis: BASE_URL (padrão http://127.0.0.1:3333), EXEMPLOS_SENHA (obrigatória fora do ambiente local),
// EXEMPLOS_DOMINIO (padrão exemplos.g3.invalid).
import { pathToFileURL } from 'node:url'
import { DOMINIO_DAS_CONTAS_DE_EXEMPLO } from '../../compartilhado/contratos.ts'
import { EXEMPLOS_DE_SITES } from './exemplos-de-sites.ts'

export interface OpcoesDaSemeadura {
  baseUrl: string
  senha: string
  dominio?: string
  codigoConfirmacao?: string
}

export interface ExemploSemeado {
  chave: string
  email: string
  endereco: string
}

async function chamar(baseUrl: string, caminho: string, opcoes: { metodo?: string; token?: string; corpo?: unknown } = {}) {
  const resposta = await fetch(`${baseUrl}/api/v1${caminho}`, {
    method: opcoes.metodo ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}),
    },
    body: opcoes.corpo === undefined ? undefined : JSON.stringify(opcoes.corpo),
  })
  const texto = await resposta.text()
  let dados: any = {}
  try { dados = texto ? JSON.parse(texto) : {} } catch { dados = { message: texto.slice(0, 200) } }
  return { status: resposta.status, dados }
}

async function entrar(baseUrl: string, email: string, senha: string) {
  const login = await chamar(baseUrl, '/auth/login', { metodo: 'POST', corpo: { email, password: senha } })
  return login.status === 200 ? String(login.dados.accessToken) : null
}

export async function semearExemplos({
  baseUrl,
  senha,
  dominio = DOMINIO_DAS_CONTAS_DE_EXEMPLO,
  codigoConfirmacao,
}: OpcoesDaSemeadura): Promise<ExemploSemeado[]> {
  const semeados: ExemploSemeado[] = []
  for (const exemplo of EXEMPLOS_DE_SITES) {
    const email = `exemplo-${exemplo.chave}@${dominio}`
    // Entrar primeiro: quem já existe não consome o limite de cadastros da API.
    let token = await entrar(baseUrl, email, senha)
    if (!token) {
      const cadastro = await chamar(baseUrl, '/auth/register', { metodo: 'POST', corpo: { nome: exemplo.conta, email, password: senha } })
      if (cadastro.status === 429) {
        throw new Error('A API limitou os cadastros. Aguarde 15 minutos ou aumente AUTH_LIMITE_TENTATIVAS no servidor e rode de novo (as contas já criadas serão reaproveitadas).')
      }
      if (cadastro.status === 409) {
        throw new Error(`O e-mail ${email} já existe com outra senha. Use a senha original em EXEMPLOS_SENHA.`)
      }
      if (cadastro.status !== 202) throw new Error(`Cadastro de ${email} falhou (${cadastro.status}): ${cadastro.dados.message ?? ''}`)
      if (!codigoConfirmacao) {
        throw new Error(`A conta ${email} precisa ser confirmada por e-mail antes de semear os exemplos.`)
      }
      const confirmacao = await chamar(baseUrl, '/auth/register/verify', {
        metodo: 'POST',
        corpo: { email, codigo: codigoConfirmacao },
      })
      if (confirmacao.status !== 200) {
        throw new Error(`Confirmação de ${email} falhou (${confirmacao.status}): ${confirmacao.dados.message ?? ''}`)
      }
      token = String(confirmacao.dados.accessToken)
    }
    if (!token) throw new Error(`Não foi possível entrar com ${email}.`)

    const atual = await chamar(baseUrl, '/me/portfolio', { token })
    if (atual.status !== 200) throw new Error(`Não foi possível ler o portfólio de ${email} (${atual.status}).`)
    const salvo = await chamar(baseUrl, '/me/portfolio', {
      metodo: 'PUT',
      token,
      corpo: {
        revisaoEsperada: atual.dados.revisao,
        conteudo: { ...atual.dados.conteudo, website: exemplo.documento() },
        publicado: true,
      },
    })
    if (salvo.status !== 200) throw new Error(`Publicação de ${exemplo.chave} falhou (${salvo.status}): ${salvo.dados.message ?? ''}`)
    const exposto = await chamar(baseUrl, '/me/exemplo', { metodo: 'PUT', token, corpo: { mostrar: true } })
    if (exposto.status !== 200) throw new Error(`Não foi possível marcar ${exemplo.chave} em Exemplos (${exposto.status}).`)
    semeados.push({ chave: exemplo.chave, email, endereco: String(salvo.dados.endereco) })
  }
  return semeados
}

function executarPelaLinhaDeComando() {
  const baseUrl = (process.env.BASE_URL ?? 'http://127.0.0.1:3333').replace(/\/$/, '')
  const local = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(baseUrl)
  const senha = process.env.EXEMPLOS_SENHA ?? (local ? 'exemplo-demonstrativo-123' : '')
  if (!senha) {
    console.error('Defina EXEMPLOS_SENHA (senha das contas demonstrativas) para semear fora do ambiente local.')
    process.exit(1)
  }
  semearExemplos({ baseUrl, senha, dominio: process.env.EXEMPLOS_DOMINIO })
    .then((lista) => {
      for (const item of lista) console.log(`${item.chave.padEnd(14)} ${baseUrl}/p/${item.endereco}`)
      console.log(`${lista.length} sites de exemplo publicados em ${baseUrl}/exemplos`)
    })
    .catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : erro)
      process.exit(1)
    })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) executarPelaLinhaDeComando()
