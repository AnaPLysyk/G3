import { useEffect, useState } from 'react'
import { buscarMinhaAssinatura, formatarReais, informarPagamento, solicitarPagamento, type ConfiguracaoPix, type PagamentoDaConta, type PixBrCode, type Plano } from './assinatura'
import './assinatura.css'

interface Props {
  // Tenta publicar de novo (usado depois que a pessoa contratou e o pagamento foi confirmado).
  aoTentarPublicarNovamente: () => void
  aoFechar: () => void
  publicando: boolean
}

// Aparece quando a API recusa publicar por falta de assinatura. O rascunho já foi salvo antes de abrir isto.
// O Pix é conferido manualmente; informar o pagamento nunca libera a publicação sozinho.
export default function ContratarParaPublicar({ aoTentarPublicarNovamente, aoFechar, publicando }: Props) {
  const [oferta, setOferta] = useState<Plano | null>(null)
  const [ofertas, setOfertas] = useState<Plano[]>([])
  const [planoId, setPlanoId] = useState('')
  const [contratacaoDisponivel, setContratacaoDisponivel] = useState(true)
  const [erro, setErro] = useState('')
  const [ocupada, setOcupada] = useState(false)
  const [pix, setPix] = useState<ConfiguracaoPix | null>(null)
  const [brCode, setBrCode] = useState<PixBrCode | null>(null)
  const [pagamento, setPagamento] = useState<PagamentoDaConta | null>(null)

  useEffect(() => {
    buscarMinhaAssinatura()
      .then((dados) => {
        setOferta(dados.oferta)
        setOfertas(dados.ofertas ?? (dados.oferta ? [dados.oferta] : []))
        setPlanoId(dados.oferta?.id ?? '')
        setPix(dados.pix)
        setBrCode(dados.brCode ?? null)
        setContratacaoDisponivel(dados.contratacaoDisponivel)
        setPagamento(dados.pagamentos.find((item) => item.status === 'pendente' || item.status === 'informado') ?? null)
      })
      .catch((falha) => setErro(falha instanceof Error ? falha.message : 'Não foi possível consultar o plano.'))
  }, [])

  const escolhido = ofertas.find((plano) => plano.id === planoId) ?? oferta

  async function contratar() {
    if (!escolhido) return
    setOcupada(true)
    setErro('')
    try {
      const solicitacao = await solicitarPagamento(escolhido.id)
      setPagamento(solicitacao.pagamento)
      setPix(solicitacao.pix)
      setBrCode(solicitacao.brCode ?? null)
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível iniciar a contratação.')
      setOcupada(false)
    }
  }

  async function informar() {
    if (!pagamento) return
    setOcupada(true)
    setErro('')
    try {
      setPagamento(await informarPagamento(pagamento.id))
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível informar o pagamento.')
    } finally {
      setOcupada(false)
    }
  }

  const periodo = escolhido?.periodicidade === 'anual' ? 'ano' : 'mês'
  const incluiCriacaoPersonalizada = escolhido?.servicosInclusos?.some((servico) => /criação personalizada/i.test(servico)) ?? false
  return (
    <div className="contratacao__fundo" role="presentation">
      <section className="contratacao" role="dialog" aria-modal="true" aria-labelledby="contratacao-titulo">
        <h2 id="contratacao-titulo">{escolhido ? `Para publicar, contrate o plano ${escolhido.nome}` : 'Para publicar, contrate um plano'}</h2>
        <p className="contratacao__aviso">Seu rascunho foi salvo. Você continua editando normalmente.</p>
        {escolhido ? (
          <>
            {ofertas.length > 1 && (
              <label>Plano
                <select value={escolhido.id} disabled={Boolean(pagamento)} onChange={(evento) => setPlanoId(evento.target.value)}>
                  {ofertas.map((plano) => <option key={plano.id} value={plano.id}>{plano.nome} · {formatarReais(plano.valorCentavos)}/{plano.periodicidade === 'anual' ? 'ano' : 'mês'}</option>)}
                </select>
              </label>
            )}
            <p className="contratacao__preco"><strong>{formatarReais(escolhido.valorCentavos)}</strong> / {periodo}</p>
            {escolhido.descricao && <p className="contratacao__aviso">{escolhido.descricao}</p>}
            {incluiCriacaoPersonalizada && (
              <p className="contratacao__aviso">Criação inicial pela equipe G3: {(escolhido.valorCriacaoCentavos ?? 0) > 0 ? `${formatarReais(escolhido.valorCriacaoCentavos!)} — cobrada à parte.` : 'orçamento combinado e cobrado à parte.'}</p>
            )}
            <ul className="contratacao__beneficios">
              <li>Publicação de {escolhido.limiteSitesPublicados === 1 ? 'um site' : `até ${escolhido.limiteSitesPublicados} sites`}</li>
              {(escolhido.servicosInclusos?.length ? escolhido.servicosInclusos : ['Hospedagem incluída', 'Endereço público exclusivo', 'Editar e republicar quando quiser']).map((servico) => <li key={servico}>{servico}</li>)}
              {(escolhido.limiteManutencao ?? 0) > 0 && <li>Até {escolhido.limiteManutencao} solicitações de manutenção por período</li>}
            </ul>
          </>
        ) : !erro && <p>Consultando o plano…</p>}
        {erro && <p className="contratacao__erro" role="alert">{erro}</p>}
        {!contratacaoDisponivel && <p className="contratacao__aviso">O Pix ainda não foi configurado pela administradora.</p>}
        {pagamento && pix && (
          <div className="minha-assinatura__pix">
            {brCode
              ? <img src={brCode.qrDataUrl} alt="QR Code Pix com o valor da cobrança" />
              : pix.qrCode ? <img src={pix.qrCode} alt="QR Code Pix" /> : null}
            <p>Recebedor: <strong>{pix.nomeRecebedor}</strong></p>
            {brCode && (
              <>
                <label>Pix copia e cola<input readOnly value={brCode.copiaECola} /></label>
                <button type="button" onClick={() => navigator.clipboard.writeText(brCode.copiaECola)}>Copiar código Pix</button>
              </>
            )}
            <label>Chave Pix<input readOnly value={pix.chave} /></label>
            <button type="button" onClick={() => navigator.clipboard.writeText(pix.chave)}>Copiar chave Pix</button>
            <p className="contratacao__aviso">Não há cobrança automática. Após o Pix, informe o pagamento e aguarde a conferência bancária.</p>
          </div>
        )}
        <div className="contratacao__acoes">
          <button type="button" className="contratacao__principal" onClick={pagamento ? informar : contratar} disabled={!escolhido || ocupada || !contratacaoDisponivel || pagamento?.status === 'informado'}>
            {ocupada ? 'Aguarde…' : pagamento?.status === 'informado' ? 'Aguardando conferência' : pagamento ? 'Já fiz o Pix' : 'Ver dados do Pix'}
          </button>
          <button type="button" onClick={aoTentarPublicarNovamente} disabled={publicando}>{publicando ? 'Verificando…' : 'Já contratei — publicar'}</button>
          <button type="button" onClick={aoFechar}>Agora não</button>
        </div>
      </section>
    </div>
  )
}
