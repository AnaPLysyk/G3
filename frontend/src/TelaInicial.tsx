import { useState, type FormEvent } from 'react'
import { criarConta, entrar } from './sessao'

interface Props {
  aoEntrar: () => void
}

export default function TelaInicial({ aoEntrar }: Props) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  const criando = modo === 'criar'

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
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

  return (
    <main className="inicio">
      <section className="inicio-marca" aria-label="Apresentação do Prumo Portfolio">
        <div className="inicio-estrelas" aria-hidden="true" />
        <a className="inicio-logo" href="/">
          <span className="inicio-simbolo" aria-hidden="true" />
          Prumo <strong>Portfolio</strong>
        </a>

        <div className="inicio-texto">
          <p className="inicio-etiqueta">Portfólio profissional</p>
          <h1>
            Monte seu portfólio e <span>publique em um link.</span>
          </h1>
          <p className="inicio-descricao">
            Edite textos, cores e projetos em um só lugar. Quando estiver pronto, publique e compartilhe com quem
            precisa ver o seu trabalho.
          </p>
          <ul className="inicio-lista">
            <li>Editor visual completo, com tema claro e escuro</li>
            <li>Endereço público só seu, sem login para quem visita</li>
            <li>Você escolhe quando publicar e quando tirar do ar</li>
          </ul>
        </div>

        <div className="inicio-orbita" aria-hidden="true">
          <span className="inicio-anel inicio-anel-a" />
          <span className="inicio-anel inicio-anel-b" />
          <span className="inicio-esfera" />
        </div>
      </section>

      <section className="inicio-acesso">
        <form className="inicio-form" onSubmit={enviar} noValidate>
          <div className="inicio-abas" role="tablist" aria-label="Acesso">
            <button type="button" role="tab" aria-selected={!criando} onClick={() => escolherModo('entrar')}>
              Entrar
            </button>
            <button type="button" role="tab" aria-selected={criando} onClick={() => escolherModo('criar')}>
              Criar conta
            </button>
          </div>

          <h2>{criando ? 'Crie seu portfólio' : 'Bem-vindo de volta'}</h2>
          <p className="inicio-subtitulo">
            {criando
              ? 'Leva menos de um minuto. Você só publica quando quiser.'
              : 'Entre para editar e publicar o seu portfólio.'}
          </p>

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
            Quer ver um exemplo? <a href="/p/ana">Abra o portfólio da Ana</a>
          </p>
        </form>
      </section>
    </main>
  )
}
