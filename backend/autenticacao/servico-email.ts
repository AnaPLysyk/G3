export type TipoEmailAutenticacao =
  | 'confirmar-cadastro'
  | 'codigo-login'
  | 'redefinir-senha'
  | 'senha-alterada'

export interface EmailAutenticacao {
  para: string
  tipo: TipoEmailAutenticacao
  codigo?: string
}

export interface EnviadorEmail {
  estaConfigurado(): boolean
  enviar(email: EmailAutenticacao): Promise<void>
}

const conteudoEmail = (email: EmailAutenticacao) => {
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

export const montarEmailAutenticacao = (email: EmailAutenticacao) => {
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
    return Boolean(this.apiKey && this.senderEmail)
  }

  async enviar(email: EmailAutenticacao) {
    if (!this.estaConfigurado()) throw new Error('EMAIL_NAO_CONFIGURADO')
    const conteudo = montarEmailAutenticacao(email)
    const resposta = await this.enviarRequisicao('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': this.apiKey!,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: { email: this.senderEmail, name: this.senderName },
        to: [{ email: email.para }],
        subject: conteudo.assunto,
        textContent: conteudo.texto,
        htmlContent: conteudo.html,
      }),
      signal: AbortSignal.timeout(10_000),
    })

    if (!resposta.ok) {
      const detalhes = (await resposta.text()).slice(0, 500)
      throw new Error(`BREVO_ENVIO_FALHOU_${resposta.status}: ${detalhes}`)
    }
  }
}
