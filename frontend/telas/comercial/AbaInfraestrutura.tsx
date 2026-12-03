import { useCallback, useEffect, useState } from 'react'
import { buscarInfraestrutura, type Estado, type Infraestrutura } from '../assinatura/assinatura'
import { dataEHora, mensagemDe } from './rotulos'

const ROTULO: Record<Estado, string> = { ok: 'Funcionando', falha: 'Com falha', nao_verificado: 'Não verificado' }
const duracao = (segundos: number) => (segundos >= 3600 ? `${Math.floor(segundos / 3600)} h ${Math.floor((segundos % 3600) / 60)} min` : `${Math.floor(segundos / 60)} min`)
const ms = (valor: number | null) => (valor === null ? 'Não verificado' : `${valor} ms`)

// Só mostra o que a API mediu de verdade. O que ela não consegue consultar aparece como "Não verificado".
export default function AbaInfraestrutura() {
  const [dados, setDados] = useState<Infraestrutura | null>(null)
  const [erro, setErro] = useState('')
  const carregar = useCallback(() => {
    setErro('')
    buscarInfraestrutura().then(setDados).catch((falha) => setErro(mensagemDe(falha, 'Não foi possível consultar a infraestrutura.')))
  }, [])
  useEffect(() => {
    carregar()
    const repeticao = setInterval(carregar, 30_000)
    return () => clearInterval(repeticao)
  }, [carregar])

  if (erro && !dados) {
    return (
      <div>
        <p className="comercial__erro" role="alert">{erro}</p>
        <p className="comercial__nota">Se a API estiver fora do ar, esta tela não consegue se consultar. Use o monitor externo descrito em docs/INFRAESTRUTURA.md.</p>
        <button type="button" onClick={carregar}>Tentar de novo</button>
      </div>
    )
  }
  if (!dados) return <p>Carregando…</p>
  const { aplicacao, banco, email, leituraPublica, requisicoes, incidentes, backups } = dados
  const cartao = (titulo: string, estado: Estado, detalhe?: string) => (
    <li key={titulo}><span>{titulo}</span><strong className={`comercial__estado-${estado}`}>{ROTULO[estado]}</strong>{detalhe && <small>{detalhe}</small>}</li>
  )
  return (
    <div className="comercial__infra">
      <p className="comercial__nota">Última verificação: {dataEHora(dados.verificadoEm)} (atualiza a cada 30 segundos). {erro && <span role="alert">A última atualização falhou: {erro}</span>}</p>
      <ul className="comercial__cartoes" aria-label="Estado da infraestrutura">
        {cartao('Aplicação (liveness)', aplicacao.liveness, `Processo no ar há ${duracao(aplicacao.uptimeSegundos)}.`)}
        {cartao('Pronta para atender (readiness)', aplicacao.readiness, 'Só fica "Funcionando" quando o banco responde.')}
        {cartao('Banco de dados', banco.estado, banco.estado === 'ok' ? `${banco.tipo === 'postgres' ? 'PostgreSQL' : 'Memória (ambiente local)'} · ${banco.latenciaMs} ms` : banco.erro)}
        {cartao('Serviço de e-mails', email.estado, email.detalhe)}
        {cartao('Entrega real dos e-mails', email.entregaReal.estado, 'A aplicação não consegue confirmar a entrega no provedor.')}
        {cartao('Leitura das publicações', leituraPublica.estado, `Consulta usada pelo visitante em /p/:endereco · ${leituraPublica.latenciaMs} ms`)}
        {cartao('Backups', backups.estado, backups.detalhe)}
        {cartao('Último deploy', aplicacao.ultimoDeploy.estado, 'O Render não informa a hora do deploy à aplicação.')}
      </ul>
      <h3>Versão implantada</h3>
      <p>Ambiente: {aplicacao.ambiente} · Versão: {aplicacao.versao ?? 'Não verificado'} · Commit: {aplicacao.commit ? aplicacao.commit.slice(0, 7) : 'Não verificado'} · Processo iniciado em {dataEHora(aplicacao.iniciadoEm)}</p>
      <h3>Requisições (últimos {requisicoes.janelaMinutos} min, desde a última inicialização)</h3>
      <p>{requisicoes.total} requisições · erros de servidor: {requisicoes.errosDeServidor}{requisicoes.taxaDeErros !== null ? ` (${(requisicoes.taxaDeErros * 100).toFixed(1)}%)` : ''} · tempo médio {ms(requisicoes.latenciaMediaMs)} · p95 {ms(requisicoes.latenciaP95Ms)}</p>
      <h3>Incidentes desde a última inicialização</h3>
      <p className="comercial__nota">O histórico fica na memória do processo: reiniciar o serviço o zera. Para saber se o serviço inteiro caiu é preciso um monitor externo.</p>
      {incidentes.length === 0 ? <p>Nenhum incidente registrado.</p> : (
        <ul className="comercial__clientes" aria-label="Incidentes">
          {incidentes.map((incidente) => <li className="comercial__plano" key={incidente.id}><strong>{incidente.tipo.replaceAll('_', ' ')}</strong><span>{dataEHora(incidente.em)}</span><small>{incidente.descricao}</small></li>)}
        </ul>
      )}
    </div>
  )
}
