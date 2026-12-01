import { useEffect, useState } from 'react'
import { buscarExemplos, type ExemploDeSite } from '../login/sessao'

const rotuloDoTipo: Record<string, string> = {
  portfolio: 'Portfólio',
  produto: 'Produto',
  cardapio: 'Cardápio',
  apresentacao: 'Apresentação',
  projeto: 'Projeto',
}

// Página pública com os sites que as donas escolheram mostrar. O da Ana vem sempre primeiro.
export default function ExemplosDeSites() {
  const [exemplos, setExemplos] = useState<ExemploDeSite[] | null>(null)

  useEffect(() => {
    document.title = 'Exemplos de sites | Prumo'
    buscarExemplos().then(setExemplos)
  }, [])

  return (
    <main className="exemplos">
      <header className="exemplos-topo">
        <a className="exemplos-voltar" href="/">
          ← Prumo
        </a>
        <h1>Exemplos de sites</h1>
        <p>Sites feitos por pessoas no Prumo. Toque em um para ver como ficou.</p>
      </header>

      {exemplos === null ? (
        <p className="exemplos-aviso" role="status">
          Carregando exemplos…
        </p>
      ) : (
        <ul className="exemplos-lista">
          {exemplos.map((exemplo) => (
            <li key={exemplo.endereco}>
              <a className="exemplo-cartao" href={`/p/${encodeURIComponent(exemplo.endereco)}`}>
                <span className="exemplo-tipo">
                  {exemplo.destaque ? 'Site da equipe' : (exemplo.tipo && rotuloDoTipo[exemplo.tipo]) || 'Site'}
                </span>
                <strong>{exemplo.titulo}</strong>
                <span className="exemplo-ver">Ver site ↗</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <p className="exemplos-rodape">
        Quer aparecer aqui? Crie o seu site, publique e marque <strong>Em exemplos</strong> na barra do editor.
      </p>
    </main>
  )
}
