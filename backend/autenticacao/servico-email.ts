export type TipoEmailAutenticacao =
  | 'confirmar-cadastro'
  | 'codigo-login'
  | 'redefinir-senha'
  | 'senha-alterada'
  | 'novo-contato'

export interface EmailAutenticacao {
  para: string
  tipo: TipoEmailAutenticacao
  codigo?: string
  /** Só em 'novo-contato': dados do visitante e da mensagem, já sem HTML. */
  contato?: { nome: string; email: string; mensagem: string; site: string }
}

/** O que o provedor devolveu ao aceitar o envio. Aceito não significa entregue na caixa de entrada. */
export interface ResultadoEnvioEmail {
  identificadorProvedor?: string
}

/** Por que o envio não aconteceu. Cada categoria aponta para uma ação de correção diferente. */
export type CategoriaFalhaEmail =
  | 'configuracao'
  | 'validacao'
  | 'rejeitado'
  | 'rede'
  | 'tempo-esgotado'
  | 'inesperado'

export interface DetalhesFalhaEmail {
  provedor: 'brevo'
  categoria: CategoriaFalhaEmail
  statusHttp?: number
  codigoProvedor?: string
  mensagemSanitizada?: string
}

/** Erro de envio que carrega apenas campos seguros para log e banco. */
export class ErroEnvioEmail extends Error {
  constructor(
    public readonly categoria: CategoriaFalhaEmail,
    public readonly statusHttp?: number,
    public readonly codigoProvedor?: string,
    public readonly mensagemSanitizada?: string,
  ) {
    super(`EMAIL_FALHOU_${categoria.toUpperCase()}`)
  }

  get detalhes(): DetalhesFalhaEmail {
    return {
      provedor: 'brevo',
      categoria: this.categoria,
      statusHttp: this.statusHttp,
      codigoProvedor: this.codigoProvedor,
      mensagemSanitizada: this.mensagemSanitizada,
    }
  }
}

export interface EnviadorEmail {
  estaConfigurado(): boolean
  enviar(email: EmailAutenticacao): Promise<ResultadoEnvioEmail>
}

const EMAIL_SEGURO = /^[A-Z0-9._%+-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\.[A-Z]{2,}$/i

// A mensagem de erro do provedor pode ecoar o endereço, a chave ou o código enviado.
// Nada disso pode chegar ao log ou ao banco: o texto é mascarado antes de qualquer registro.
export const sanitizarMensagemProvedor = (texto: string) =>
  texto
    .replace(/xkeysib-[A-Za-z0-9-]+/gi, '[chave-oculta]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email-oculto]')
    .replace(/\b[A-Fa-f0-9]{32,}\b/g, '[hash-oculto]')
    .replace(/\b\d{4,}\b/g, '[numero-oculto]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)

const lerErroProvedor = async (resposta: Response) => {
  const texto = (await resposta.text().catch(() => '')).slice(0, 2_000)
  let codigoProvedor: string | undefined
  let mensagem = texto
  try {
    const corpo = JSON.parse(texto) as { code?: unknown; message?: unknown }
    if (typeof corpo.code === 'string') codigoProvedor = corpo.code.slice(0, 80)
    if (typeof corpo.message === 'string') mensagem = corpo.message
  } catch {
    // Resposta fora do JSON esperado: o texto bruto, já sanitizado, ainda serve de evidência.
  }
  return { codigoProvedor, mensagemSanitizada: sanitizarMensagemProvedor(mensagem) }
}

const categoriaDaFalhaDeTransporte = (erro: unknown): CategoriaFalhaEmail => {
  const nome = erro instanceof Error ? erro.name : ''
  return nome === 'TimeoutError' || nome === 'AbortError' ? 'tempo-esgotado' : 'rede'
}

const conteudoEmail = (email: EmailAutenticacao) => {
  if (email.tipo === 'novo-contato') {
    return {
      assunto: 'Nova mensagem pelo formulário do seu site',
      titulo: 'Você recebeu uma mensagem',
      texto: 'Alguém escreveu pelo formulário de contato do seu site. Para responder, use o e-mail de resposta desta mensagem.',
    }
  }
  if (email.tipo === 'senha-alterada') {
    return {
      assunto: 'Sua senha do Prumo foi alterada',
      titulo: 'Senha alterada',
      texto: 'A senha da sua conta Prumo foi alterada. Se você não fez essa alteração, redefina sua senha imediatamente.',
    }
  }

  const conteudos = {
    'confirmar-cadastro': {
      assunto: 'Confirme seu cadastro no Prumo',
      titulo: 'Confirme seu e-mail',
      texto: 'Use o código abaixo para confirmar seu cadastro no Prumo.',
    },
    'codigo-login': {
      assunto: 'Seu código de acesso ao Prumo',
      titulo: 'Acesse sua conta',
      texto: 'Use o código abaixo para entrar no Prumo.',
    },
    'redefinir-senha': {
      assunto: 'Redefina sua senha do Prumo',
      titulo: 'Redefina sua senha',
      texto: 'Use o código abaixo para criar uma nova senha.',
    },
  }
  return conteudos[email.tipo]
}

const escaparHtml = (valor: string) =>
  valor.replace(/[&<>"']/g, (caractere) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[caractere]!)

const montarEmailDeContato = (email: EmailAutenticacao) => {
  const conteudo = conteudoEmail(email)
  const contato = email.contato!
  const campo = (rotulo: string, valor: string) =>
    `<p style="margin:12px 0 0;color:#9aa8c2;font-size:13px">${rotulo}</p><p style="margin:4px 0 0;color:#f3f6fc;font-size:16px;line-height:1.6;white-space:pre-wrap">${escaparHtml(valor)}</p>`
  return {
    assunto: conteudo.assunto,
    texto: `${conteudo.titulo}

Site: ${contato.site}
Nome: ${contato.nome}
E-mail para resposta: ${contato.email}

Mensagem:
${contato.mensagem}`,
    html: [
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"></head>',
      '<body style="margin:0;padding:32px 16px;background:#040712;color:#f3f6fc;font-family:Arial,sans-serif">',
      '<main style="max-width:520px;margin:0 auto;padding:32px;border:1px solid #1c2742;border-radius:20px;background:#0a1122">',
      '<p style="margin:0 0 24px;color:#6ea8ff;font-size:14px;font-weight:700;letter-spacing:3px">PRUMO · G3</p>',
      `<h1 style="margin:0 0 16px;font-size:24px">${conteudo.titulo}</h1>`,
      `<p style="color:#c3cee0;font-size:16px;line-height:1.6">${conteudo.texto}</p>`,
      campo('Site', contato.site),
      campo('Nome', contato.nome),
      campo('E-mail para resposta', contato.email),
      campo('Mensagem', contato.mensagem),
      '</main></body></html>',
    ].join(''),
  }
}

export const montarEmailAutenticacao = (email: EmailAutenticacao) => {
  if (email.tipo === 'novo-contato') return montarEmailDeContato(email)
  const conteudo = conteudoEmail(email)
  const codigo = email.codigo ? `<p style="margin:24px 0;padding:16px;border:1px solid #263957;border-radius:12px;background:#070d1d;color:#f3f6fc;font-size:30px;font-weight:700;letter-spacing:8px;text-align:center">${escaparHtml(email.codigo)}</p>` : ''
  const orientacao = email.codigo
    ? '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">O código expira em 10 minutos e só pode ser usado uma vez. Se você não pediu este código, ignore esta mensagem.</p>'
    : '<p style="color:#9aa8c2;font-size:14px;line-height:1.6">Se você não fez esta alteração, redefina sua senha e entre em contato com a equipe do Prumo.</p>'

  return {
    assunto: conteudo.assunto,
    texto: `${conteudo.titulo}\n\n${conteudo.texto}${email.codigo ? `\n\nCódigo: ${email.codigo}\n\nO código expira em 10 minutos e só pode ser usado uma vez.` : ''}`,
    html: [
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"></head>',
      '<body style="margin:0;padding:32px 16px;background:#040712;color:#f3f6fc;font-family:Arial,sans-serif">',
      '<main style="max-width:520px;margin:0 auto;padding:32px;border:1px solid #1c2742;border-radius:20px;background:#0a1122">',
      '<p style="margin:0 0 24px;color:#6ea8ff;font-size:14px;font-weight:700;letter-spacing:3px">PRUMO · G3</p>',
      `<h1 style="margin:0 0 16px;font-size:24px">${conteudo.titulo}</h1>`,
      `<p style="color:#c3cee0;font-size:16px;line-height:1.6">${conteudo.texto}</p>`,
      codigo,
      orientacao,
      '</main></body></html>',
    ].join(''),
  }
}

export class BrevoEmailSender implements EnviadorEmail {
  constructor(
    private readonly apiKey = process.env.BREVO_API_KEY,
    private readonly senderEmail = process.env.EMAIL_FROM,
    private readonly senderName = process.env.EMAIL_FROM_NAME ?? 'Prumo | G3',
    private readonly enviarRequisicao: typeof fetch = fetch,
  ) {}

  estaConfigurado() {
    const remetente = this.senderEmail?.trim() ?? ''
    return Boolean(this.apiKey?.trim() && EMAIL_SEGURO.test(remetente))
  }

  async enviar(email: EmailAutenticacao): Promise<ResultadoEnvioEmail> {
    if (!this.estaConfigurado()) throw new ErroEnvioEmail('configuracao')

    // Validação antes de chamar o provedor: pedido inválido não gasta cota nem gera erro externo.
    const destinatario = String(email.para ?? '').trim()
    if (!EMAIL_SEGURO.test(destinatario) || destinatario.length > 254) throw new ErroEnvioEmail('validacao')
    const conteudo = montarEmailAutenticacao(email)
    if (!conteudo.assunto || conteudo.assunto.length > 200 || /[\r\n]/.test(conteudo.assunto)) {
      throw new ErroEnvioEmail('validacao')
    }
    if (!conteudo.texto || !conteudo.html || conteudo.texto.length > 150_000 || conteudo.html.length > 150_000) {
      throw new ErroEnvioEmail('validacao')
    }

    let resposta: Response
    try {
      resposta = await this.enviarRequisicao('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        // Um redirecionamento levaria a chave da API para outro destino; melhor falhar.
        redirect: 'error',
        headers: {
          'api-key': this.apiKey!.trim(),
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: { email: this.senderEmail!.trim(), name: this.senderName },
          to: [{ email: destinatario }],
          // Responder o aviso responde ao visitante, não ao remetente do Prumo.
          ...(email.contato ? { replyTo: { email: email.contato.email, name: email.contato.nome } } : {}),
          subject: conteudo.assunto,
          textContent: conteudo.texto,
          htmlContent: conteudo.html,
        }),
        signal: AbortSignal.timeout(15_000),
      })
    } catch (erro) {
      throw new ErroEnvioEmail(
        categoriaDaFalhaDeTransporte(erro),
        undefined,
        undefined,
        sanitizarMensagemProvedor(erro instanceof Error ? erro.message : 'falha de transporte'),
      )
    }

    if (!resposta.ok) {
      const { codigoProvedor, mensagemSanitizada } = await lerErroProvedor(resposta)
      throw new ErroEnvioEmail('rejeitado', resposta.status, codigoProvedor, mensagemSanitizada)
    }

    const corpo = await resposta.json().catch(() => ({})) as { messageId?: unknown }
    return {
      identificadorProvedor: typeof corpo.messageId === 'string' ? corpo.messageId.slice(0, 120) : undefined,
    }
  }
}
