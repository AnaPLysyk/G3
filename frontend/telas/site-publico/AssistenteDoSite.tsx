import { useState, type FormEvent } from 'react'
import { api } from '../login/sessao'

// Assistente do site publicado: um ícone no canto escolhido pela dona do site e um chat simples.
// Os dados (nome, ícone, posição, boas-vindas) vêm da versão publicada; as respostas vêm da API pública.

export interface IdentidadeDoAssistente {
  name?: string
  avatarUrl?: string
  welcomeMessage?: string
  suggestions?: string[]
  visible?: boolean
  position?: 'inferior-direita' | 'inferior-esquerda' | 'superior-direita' | 'superior-esquerda'
}

export interface AssistentePublicado {
  enabled?: boolean
  identity?: IdentidadeDoAssistente
  flows?: unknown[]
  contexts?: unknown[]
}

interface Mensagem { de: 'visitante' | 'assistente'; texto: string }

// Só aparece quando a dona ativou, não escondeu e publicou algo que o assistente possa responder.
export function assistenteDeveAparecer(assistente?: AssistentePublicado) {
  if (!assistente || assistente.enabled === false || assistente.identity?.visible === false) return false
  return Boolean(assistente.identity) && (Boolean(assistente.flows?.length) || Boolean(assistente.contexts?.length))
}

function IconeDoAssistente({ url, nome }: { url: string; nome: string }) {
  if (!url) return <span aria-hidden="true">IA</span>
  const ehVideo = /^data:video\//.test(url) || /\.(mp4|webm)(\?|$)/i.test(url)
  return ehVideo
    ? <video src={url} muted loop autoPlay playsInline aria-hidden="true" />
    : <img src={url} alt={nome} />
}

export default function AssistenteDoSite({ endereco, assistente }: { endereco: string; assistente: AssistentePublicado }) {
  const identidade = assistente.identity ?? {}
  const nome = identidade.name || 'Assistente'
  const [aberto, setAberto] = useState(false)
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensagens, setMensagens] = useState<Mensagem[]>([
    { de: 'assistente', texto: identidade.welcomeMessage || 'Olá! Como posso ajudar?' },
  ])
  const [ultimo, setUltimo] = useState<{ flowId?: string; blockId?: string }>({})

  async function perguntar(pergunta: string) {
    const limpa = pergunta.trim()
    if (!limpa || enviando) return
    setMensagens((atuais) => [...atuais, { de: 'visitante', texto: limpa }])
    setTexto('')
    setEnviando(true)
    try {
      const resposta = await fetch(api(`/portfolios/${encodeURIComponent(endereco)}/assistant/messages`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: limpa, ...(ultimo.blockId ? { recentBlockId: ultimo.blockId } : {}) }),
      })
      if (!resposta.ok) throw new Error('indisponivel')
      const dados = await resposta.json() as { reply: string; flowId?: string; blockId?: string }
      setUltimo({ flowId: dados.flowId, blockId: dados.blockId })
      setMensagens((atuais) => [...atuais, { de: 'assistente', texto: dados.reply }])
    } catch {
      setMensagens((atuais) => [...atuais, { de: 'assistente', texto: 'Não consegui responder agora. Tente de novo em instantes.' }])
    } finally {
      setEnviando(false)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    void perguntar(texto)
  }

  return (
    <div className={`assistente-do-site assistente-do-site--${identidade.position || 'inferior-direita'}`}>
      {aberto && (
        <section className="assistente-do-site__chat" aria-label={`Chat com ${nome}`}>
          <header><strong>{nome}</strong><button type="button" onClick={() => setAberto(false)} aria-label="Fechar chat">✕</button></header>
          <div className="assistente-do-site__mensagens" role="log" aria-live="polite">
            {mensagens.map((mensagem, indice) => (
              <p key={indice} className={`assistente-do-site__mensagem assistente-do-site__mensagem--${mensagem.de}`}>{mensagem.texto}</p>
            ))}
          </div>
          {mensagens.length === 1 && Boolean(identidade.suggestions?.length) && (
            <div className="assistente-do-site__sugestoes">
              {identidade.suggestions!.slice(0, 4).map((sugestao) => (
                <button key={sugestao} type="button" onClick={() => void perguntar(sugestao)}>{sugestao}</button>
              ))}
            </div>
          )}
          <form onSubmit={enviar}>
            <input value={texto} onChange={(evento) => setTexto(evento.target.value)} placeholder="Escreva sua pergunta" aria-label="Sua pergunta" maxLength={1000} />
            <button type="submit" disabled={enviando || !texto.trim()}>Enviar</button>
          </form>
        </section>
      )}
      <button type="button" className="assistente-do-site__icone" onClick={() => setAberto((valor) => !valor)} aria-label={aberto ? `Fechar ${nome}` : `Abrir ${nome}`} aria-expanded={aberto}>
        <IconeDoAssistente url={identidade.avatarUrl || ''} nome={nome} />
      </button>
    </div>
  )
}
