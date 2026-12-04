import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarInfraestrutura, salvarInfraestrutura, urlDaDocumentacaoApi,
  type ConfiguracaoInfraestrutura, type Estado, type Infraestrutura, type ItemInfraestrutura,
} from '../assinatura/assinatura'
import { dataEHora, mensagemDe } from './rotulos'

const ROTULO: Record<Estado, string> = { ok: 'Funcionando', falha: 'Com falha', nao_verificado: 'Não verificado' }
const duracao = (segundos: number) => (segundos >= 3600 ? `${Math.floor(segundos / 3600)} h ${Math.floor((segundos % 3600) / 60)} min` : `${Math.floor(segundos / 60)} min`)
const ms = (valor: number | null) => (valor === null ? 'Não verificado' : `${valor} ms`)
type Secao = 'estado' | 'inventario' | 'tecnica' | 'api'

export default function AbaInfraestrutura() {
  const [secao, setSecao] = useState<Secao>('estado')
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
  if (erro && !dados) return <div><p className="comercial__erro" role="alert">{erro}</p><button type="button" onClick={carregar}>Tentar de novo</button></div>
  if (!dados) return <p>Carregando…</p>
  return <div className="comercial__infra">
    <nav className="comercial__infra-nav" aria-label="Infraestrutura e documentação">
      {([['estado', 'Estado atual'], ['inventario', 'Infraestrutura editável'], ['tecnica', 'Documentação técnica'], ['api', 'Swagger da API']] as Array<[Secao, string]>).map(([id, rotulo]) => (
        <button type="button" key={id} aria-current={secao === id ? 'page' : undefined} onClick={() => setSecao(id)}>{rotulo}</button>
      ))}
    </nav>
    {secao === 'estado' && <EstadoAtual dados={dados} erro={erro} />}
    {secao === 'inventario' && <Inventario configuracao={dados.configuracao} aoSalvar={(configuracao) => setDados({ ...dados, configuracao })} />}
    {secao === 'tecnica' && <DocumentacaoTecnica />}
    {secao === 'api' && <Swagger />}
  </div>
}

function EstadoAtual({ dados, erro }: { dados: Infraestrutura; erro: string }) {
  const { aplicacao, banco, email, leituraPublica, requisicoes, incidentes, backups } = dados
  const cartao = (titulo: string, estado: Estado, detalhe?: string) => <li key={titulo}><span>{titulo}</span><strong className={`comercial__estado-${estado}`}>{ROTULO[estado]}</strong>{detalhe && <small>{detalhe}</small>}</li>
  return <section className="comercial__infra-secao" aria-labelledby="infra-estado">
    <h3 id="infra-estado">Estado medido agora</h3>
    <p className="comercial__nota">Última verificação: {dataEHora(dados.verificadoEm)} (atualiza a cada 30 segundos). {erro && <span role="alert">A última atualização falhou: {erro}</span>}</p>
    <ul className="comercial__cartoes" aria-label="Estado da infraestrutura">
      {cartao('Aplicação (liveness)', aplicacao.liveness, `Processo no ar há ${duracao(aplicacao.uptimeSegundos)}.`)}
      {cartao('Pronta para atender (readiness)', aplicacao.readiness, 'Só funciona quando o banco responde.')}
      {cartao('Banco de dados', banco.estado, banco.estado === 'ok' ? `${banco.tipo === 'postgres' ? 'PostgreSQL' : 'Memória (ambiente local)'} · ${banco.latenciaMs} ms` : banco.erro)}
      {cartao('Serviço de e-mails', email.estado, email.detalhe)}
      {cartao('Entrega real dos e-mails', email.entregaReal.estado, 'A aplicação não confirma a entrega no provedor.')}
      {cartao('Leitura das publicações', leituraPublica.estado, `Consulta usada pelo visitante · ${leituraPublica.latenciaMs} ms`)}
      {cartao('Backups', backups.estado, backups.detalhe)}
      {cartao('Último deploy', aplicacao.ultimoDeploy.estado, 'O provedor não informa essa hora à aplicação.')}
    </ul>
    <h3>Versão implantada</h3>
    <p>Ambiente: {aplicacao.ambiente} · Versão: {aplicacao.versao ?? 'Não verificado'} · Commit: {aplicacao.commit ? aplicacao.commit.slice(0, 7) : 'Não verificado'} · Processo iniciado em {dataEHora(aplicacao.iniciadoEm)}</p>
    <h3>Requisições (últimos {requisicoes.janelaMinutos} min)</h3>
    <p>{requisicoes.total} requisições · erros: {requisicoes.errosDeServidor}{requisicoes.taxaDeErros !== null ? ` (${(requisicoes.taxaDeErros * 100).toFixed(1)}%)` : ''} · média {ms(requisicoes.latenciaMediaMs)} · p95 {ms(requisicoes.latenciaP95Ms)}</p>
    <h3>Incidentes desde a inicialização</h3>
    <p className="comercial__nota">Este histórico fica na memória do processo. Reiniciar o serviço o zera; uma indisponibilidade total exige monitor externo.</p>
    {incidentes.length === 0 ? <p>Nenhum incidente registrado.</p> : <ul className="comercial__clientes" aria-label="Incidentes">{incidentes.map((incidente) => <li className="comercial__plano" key={incidente.id}><strong>{incidente.tipo.replaceAll('_', ' ')}</strong><span>{dataEHora(incidente.em)}</span><small>{incidente.descricao}</small></li>)}</ul>}
  </section>
}

function Inventario({ configuracao, aoSalvar }: { configuracao: ConfiguracaoInfraestrutura; aoSalvar: (configuracao: ConfiguracaoInfraestrutura) => void }) {
  const [itens, setItens] = useState(configuracao.itens)
  const [observacoes, setObservacoes] = useState(configuracao.observacoes)
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { setItens(configuracao.itens); setObservacoes(configuracao.observacoes) }, [configuracao])
  const alterar = (id: string, campo: keyof Omit<ItemInfraestrutura, 'id'>, valor: string) => setItens((atuais) => atuais.map((item) => item.id === id ? { ...item, [campo]: valor } : item))
  const adicionar = () => setItens((atuais) => [...atuais, { id: `componente-${Date.now()}`, categoria: 'Categoria', nome: 'Novo componente', provedor: 'A definir', descricao: 'Descreva a responsabilidade deste componente.' }])
  async function salvar(evento: FormEvent) {
    evento.preventDefault(); setSalvando(true); setMensagem('')
    try { const salvo = await salvarInfraestrutura({ itens, observacoes }); aoSalvar(salvo); setMensagem('Infraestrutura atualizada e registrada no histórico.') }
    catch (falha) { setMensagem(mensagemDe(falha, 'Não foi possível salvar a infraestrutura.')) }
    finally { setSalvando(false) }
  }
  return <section className="comercial__infra-secao" aria-labelledby="infra-inventario">
    <h3 id="infra-inventario">Infraestrutura declarada</h3>
    <p className="comercial__nota">Este inventário descreve o desenho atual. Não informe senhas, tokens, chaves, URLs privadas ou dados de clientes.</p>
    <form className="comercial__infra-form" onSubmit={salvar}>
      <div className="comercial__infra-itens">{itens.map((item) => <fieldset key={item.id}>
        <legend>{item.nome}</legend>
        <label>Categoria<input value={item.categoria} minLength={2} maxLength={60} onChange={(e) => alterar(item.id, 'categoria', e.target.value)} required /></label>
        <label>Componente<input value={item.nome} minLength={2} maxLength={100} onChange={(e) => alterar(item.id, 'nome', e.target.value)} required /></label>
        <label>Provedor ou solução<input value={item.provedor} minLength={2} maxLength={120} onChange={(e) => alterar(item.id, 'provedor', e.target.value)} required /></label>
        <label>Responsabilidade<textarea value={item.descricao} minLength={2} maxLength={300} onChange={(e) => alterar(item.id, 'descricao', e.target.value)} required /></label>
        <button type="button" className="comercial__botao-perigo" disabled={itens.length === 1} onClick={() => setItens((atuais) => atuais.filter((atual) => atual.id !== item.id))}>Remover componente</button>
      </fieldset>)}</div>
      <button type="button" onClick={adicionar} disabled={itens.length >= 20}>Adicionar componente</button>
      <label>Observações gerais<textarea rows={4} maxLength={1000} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} /></label>
      <p className="comercial__nota">Última edição: {dataEHora(configuracao.atualizadoEm)}</p>
      <button type="submit" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar infraestrutura'}</button>
      {mensagem && <p role="status">{mensagem}</p>}
    </form>
  </section>
}

function DocumentacaoTecnica() {
  const grupos = [
    ['Frontend', 'React 19 e TypeScript formam as telas. Vite compila e entrega os arquivos. O editor preserva módulos JavaScript e CSS do protótipo aprovado enquanto a migração para React avança.'],
    ['Backend', 'Node.js, TypeScript e Fastify expõem a API REST, servem o frontend e aplicam autenticação, validação e regras de negócio.'],
    ['Persistência', 'PostgreSQL no Neon guarda contas, sessões, sites, planos, pagamentos e auditoria. Migrations SQL versionadas evoluem o esquema. Testes podem usar o mesmo contrato com repositório em memória.'],
    ['Autenticação', 'Sessões JWT revogáveis, senha protegida, códigos por e-mail e login Google. Cada requisição privada confere a identidade e o papel novamente no servidor.'],
    ['Comunicação', 'Brevo envia confirmações, códigos e avisos. Falhas de envio não expõem a chave do provedor e são tratadas pela API.'],
    ['Qualidade', 'TypeScript valida compilação; Node Test cobre regras e API; Playwright cobre fluxos reais de interface. O GitHub Actions executa a validação contínua.'],
    ['Operação', 'Render executa o Web Service de homologação. Liveness verifica o processo; readiness verifica o banco. Métricas locais registram latência, erros e incidentes desde a inicialização.'],
    ['Documentação da API', 'Fastify Swagger gera o contrato OpenAPI a partir das próprias rotas. A aba Swagger permite consultar endpoints, exemplos, autenticação e respostas.'],
  ]
  return <section className="comercial__infra-secao comercial__tecnica" aria-labelledby="infra-tecnica">
    <h3 id="infra-tecnica">Como o sistema é construído</h3><p className="comercial__nota">Visão técnica da aplicação sem credenciais, segredos ou dados pessoais.</p>
    <div className="comercial__arquitetura" aria-label="Fluxo de uma requisição"><span>Navegador</span><b>HTTP/JSON</b><span>Fastify</span><b>serviços</b><span>repositório</span><b>SQL</b><span>PostgreSQL</span></div>
    <div className="comercial__tecnica-grid">{grupos.map(([titulo, texto]) => <article key={titulo}><h4>{titulo}</h4><p>{texto}</p></article>)}</div>
    <h3>Organização por responsabilidade</h3>
    <dl className="comercial__modulos">
      <div><dt>Autenticação</dt><dd>cadastro, login, sessões, senha, códigos e Google.</dd></div><div><dt>Editor</dt><dd>conteúdo, aparência, perfil, projetos e experiência.</dd></div>
      <div><dt>Site público</dt><dd>publicação, endereços, exemplos, contato e leitura dos visitantes.</dd></div><div><dt>Assistente</dt><dd>fluxos configuráveis, publicação e respostas do chat.</dd></div>
      <div><dt>Comercial</dt><dd>planos, Pix, assinaturas, serviços, administração e auditoria.</dd></div><div><dt>Compartilhado</dt><dd>servidor, contratos, banco, migrations, monitoramento e OpenAPI.</dd></div>
    </dl>
  </section>
}

function Swagger() {
  const url = urlDaDocumentacaoApi()
  return <section className="comercial__infra-secao" aria-labelledby="infra-swagger">
    <div className="comercial__swagger-topo"><div><h3 id="infra-swagger">Swagger / OpenAPI</h3><p className="comercial__nota">Contrato vivo da API, gerado pelas rotas do backend.</p></div><a href={url} target="_blank" rel="noreferrer">Abrir em nova aba</a></div>
    <iframe className="comercial__swagger" title="Documentação Swagger da API" src={url} />
  </section>
}
