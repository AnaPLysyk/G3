import { useEffect, useState, type FormEvent } from 'react'
import { criarConta, entrar } from './sessao'

interface Props {
  aoEntrar: () => void
}

// Espelha o schema de backend/autenticacao/controlador.ts: o handler global devolve mensagem genérica.
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validarAcesso(criando: boolean, nome: string, email: string, senha: string) {
  const nomeLimpo = nome.trim()
  const emailLimpo = email.trim().toLowerCase()
  if (criando) {
    if (nomeLimpo.length < 2) return 'Informe seu nome completo.'
    if (nomeLimpo.length > 120) return 'Nome muito longo (máximo 120 caracteres).'
  }
  if (!emailLimpo) return 'Informe seu e-mail.'
  if (!EMAIL_VALIDO.test(emailLimpo)) return 'Digite um e-mail válido.'
  if (emailLimpo.length > 254) return 'E-mail muito longo (máximo 254 caracteres).'
  if (!senha) return 'Informe sua senha.'
  if (criando && senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (senha.length > 128) return 'Senha muito longa (máximo 128 caracteres).'
  return ''
}

export default function TelaInicial({ aoEntrar }: Props) {
  const [tema, setTema] = useState<'claro' | 'escuro'>(() => {
    try {
      const salvo = localStorage.getItem('prumo-tema')
      if (salvo === 'claro' || salvo === 'escuro') return salvo
    } catch {
      // Sem armazenamento, o tema ainda acompanha a preferência do navegador.
    }
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro'
  })
  const [modo, setModo] = useState<'entrar' | 'criar'>(() =>
    new URLSearchParams(window.location.search).get('criar') === 'conta' ? 'criar' : 'entrar',
  )
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  // A aba inicial é do Prumo; cada site publicado define o próprio título ao carregar.
  useEffect(() => {
    document.title = 'Prumo | G3'
    if (new URLSearchParams(window.location.search).get('criar') === 'conta') {
      document.querySelector('.inicio-acesso')?.scrollIntoView({ block: 'center' })
    }
  }, [])

  const criando = modo === 'criar'

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    const invalido = validarAcesso(criando, nome, email, senha)
    if (invalido) {
      setErro(invalido)
      return
    }
    setErro('')
    setEnviando(true)
    try {
      if (criando) await criarConta(nome, email, senha)
      else await entrar(email, senha)
      aoEntrar()
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível concluir.')
    } finally {
      setEnviando(false)
    }
  }

  function escolherModo(novo: 'entrar' | 'criar') {
    setModo(novo)
    setErro('')
  }

  function alternarTema() {
    const novoTema = tema === 'claro' ? 'escuro' : 'claro'
    setTema(novoTema)
    try {
      localStorage.setItem('prumo-tema', novoTema)
    } catch {
      // O tema continua válido durante esta visita.
    }
  }

  return (
    <main className="inicio" data-tema={tema}>
      <div className="inicio-estrelas" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <header className="inicio-topo">
        <button
          className="inicio-tema"
          type="button"
          onClick={alternarTema}
          aria-label="Alternar entre tema claro e escuro"
          aria-pressed={tema === 'claro'}
          title={tema === 'claro' ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'}
        >
          <svg className="inicio-icone-sol" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
          </svg>
          <svg className="inicio-icone-lua" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
          </svg>
        </button>
      </header>
      <section className="inicio-marca" aria-label="Apresentação do Prumo">
        <div className="inicio-texto">
          <p className="inicio-etiqueta">Plataforma de criação de sites</p>
          <h1>Crie. Personalize. Publique.</h1>
          <p className="inicio-descricao">
            Transforme suas ideias em páginas na internet, sem precisar programar.
          </p>
          <p className="inicio-possibilidades-titulo">Um espaço para apresentar</p>
          <ul className="inicio-possibilidades" aria-label="Possibilidades de criação">
            <li>Portfólios</li>
            <li>Produtos</li>
            <li>Softwares</li>
            <li>Empresas</li>
            <li>Projetos</li>
          </ul>
        </div>

        <div className="inicio-lockup">
          <div
            className="inicio-orbita"
            role="img"
            aria-label="A esfera do Prumo cercada por três órbitas"
          >
            <svg className="inicio-orbitas" viewBox="57 -1.5 506 365" aria-hidden="true">
              <g transform="rotate(-5.73 310 181)">
                <ellipse className="trilha orbita-azul" cx="310" cy="181" rx="254.2" ry="61.54" />
                <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
                <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
                <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="254.2" ry="61.54" pathLength="100" />
                <circle className="eletron eletron-a orbita-azul" cx="0" cy="0" r="5" />
              </g>
              <g transform="rotate(-59.01 310 181)">
                <ellipse className="trilha orbita-branca" cx="310" cy="181" rx="204.6" ry="97.74" />
                <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
                <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
                <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="204.6" ry="97.74" pathLength="100" />
                <circle className="eletron eletron-b orbita-branca" cx="0" cy="0" r="5" />
              </g>
              <g transform="rotate(46.98 310 181)">
                <ellipse className="trilha orbita-azul" cx="310" cy="181" rx="226.3" ry="77.83" />
                <ellipse className="arco arco-c orbita-vermelha" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
                <ellipse className="arco arco-a orbita-azul" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
                <ellipse className="arco arco-b orbita-branca" cx="310" cy="181" rx="226.3" ry="77.83" pathLength="100" />
                <circle className="eletron eletron-c orbita-vermelha" cx="0" cy="0" r="5" />
              </g>
            </svg>
            <span className="inicio-orbe">
              <img src="/portfolio-social.png" alt="" />
            </span>
          </div>

          <a className="inicio-logo" href="/" aria-label="Prumo — início">
            <strong>Prumo</strong>
          </a>
        </div>

        <footer className="inicio-credito">Prumo · Desenvolvido pela G3</footer>
      </section>

      <section className="inicio-acesso">
        <form
          className="inicio-form"
          onSubmit={enviar}
          noValidate
          role="tabpanel"
          id="painel-acesso"
          aria-labelledby={criando ? 'aba-criar' : 'aba-entrar'}
        >
          <div className="inicio-abas" role="tablist" aria-label="Acesso">
            <button id="aba-entrar" type="button" role="tab" aria-controls="painel-acesso" aria-selected={!criando} onClick={() => escolherModo('entrar')}>
              Entrar
            </button>
            <button id="aba-criar" type="button" role="tab" aria-controls="painel-acesso" aria-selected={criando} onClick={() => escolherModo('criar')}>
              Criar conta
            </button>
          </div>

          <h2>{criando ? 'Crie seu espaço no Prumo' : 'Bem-vindo de volta'}</h2>

          {criando && (
            <label>
              Nome completo
              <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
            </label>
          )}

          <label>
            E-mail
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="seu@email.com"
            />
          </label>

          <label>
            Senha
            <span className="inicio-senha">
              <input
                type={mostrarSenha ? 'text' : 'password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete={criando ? 'new-password' : 'current-password'}
                placeholder={criando ? 'Mínimo de 8 caracteres' : 'Sua senha'}
              />
              <button type="button" onClick={() => setMostrarSenha(!mostrarSenha)} aria-pressed={mostrarSenha}>
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </button>
            </span>
          </label>

          <p className="inicio-erro" role="alert">
            {erro}
          </p>

          <button className="inicio-enviar" type="submit" disabled={enviando}>
            {enviando ? 'Aguarde…' : criando ? 'Criar conta e começar' : 'Entrar'}
          </button>

          <p className="inicio-rodape">
            <a href="/exemplos">Ver exemplos de sites</a>
          </p>
        </form>
      </section>
    </main>
  )
}
