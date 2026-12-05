import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  buscarInfraestrutura, salvarInfraestrutura, urlDaDocumentacaoApi,
  type ConfiguracaoInfraestrutura, type Estado, type Infraestrutura, type ItemInfraestrutura,
} from '../assinatura/assinatura'
import { dataEHora, mensagemDe } from './rotulos'

const ROTULO: Record<Estado, string> = { ok: 'Funcionando', falha: 'Com falha', nao_verificado: 'Não verificado' }
const SIMBOLO: Record<Estado, string> = { ok: '✓', falha: '!', nao_verificado: '?' }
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
      {([
        ['estado', 'Estado atual', 'Saúde e desempenho'],
        ['inventario', 'Infraestrutura editável', 'Componentes e provedores'],
        ['tecnica', 'Documentação técnica', 'Arquitetura do sistema'],
        ['api', 'Swagger da API', 'Contrato dos endpoints'],
      ] as Array<[Secao, string, string]>).map(([id, rotulo, descricao]) => (
        <button type="button" key={id} aria-label={rotulo} aria-current={secao === id ? 'page' : undefined} onClick={() => setSecao(id)}><strong>{rotulo}</strong><small>{descricao}</small></button>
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
  const verificacoes: Array<{ titulo: string; estado: Estado; detalhe: string; metrica?: string }> = [
    { titulo: 'Aplicação (liveness)', estado: aplicacao.liveness, detalhe: 'Confirma que o processo da API está em execução.', metrica: `No ar há ${duracao(aplicacao.uptimeSegundos)}` },
    { titulo: 'Pronta para atender (readiness)', estado: aplicacao.readiness, detalhe: 'Confirma que a API consegue responder usando o banco.' },
    { titulo: 'Banco de dados', estado: banco.estado, detalhe: banco.estado === 'ok' ? (banco.tipo === 'postgres' ? 'PostgreSQL conectado e consultável.' : 'Repositório em memória deste ambiente.') : (banco.erro ?? 'O banco não respondeu.'), metrica: banco.estado === 'ok' ? `${banco.latenciaMs} ms` : undefined },
    { titulo: 'Serviço de e-mails', estado: email.estado, detalhe: email.detalhe },
    { titulo: 'Entrega real dos e-mails', estado: email.entregaReal.estado, detalhe: 'Exige consulta ao provedor; configuração sozinha não comprova a entrega.' },
    { titulo: 'Leitura das publicações', estado: leituraPublica.estado, detalhe: 'Executa a mesma consulta usada para abrir um site público.', metrica: `${leituraPublica.latenciaMs} ms` },
    { titulo: 'Backups', estado: backups.estado, detalhe: backups.detalhe },
    { titulo: 'Último deploy', estado: aplicacao.ultimoDeploy.estado, detalhe: 'A aplicação não recebe do provedor a data do último deploy.' },
  ]
  const funcionando = verificacoes.filter((item) => item.estado === 'ok').length
  const falhas = verificacoes.filter((item) => item.estado === 'falha').length
  const naoVerificadas = verificacoes.filter((item) => item.estado === 'nao_verificado').length
  const taxaDeErros = requisicoes.taxaDeErros === null ? '—' : `${(requisicoes.taxaDeErros * 100).toFixed(1)}%`
  const cartao = ({ titulo, estado, detalhe, metrica }: typeof verificacoes[number]) => <li key={titulo} data-estado={estado}>
    <div className="comercial__status-topo"><span className={`comercial__status-icone comercial__estado-${estado}`} aria-hidden="true">{SIMBOLO[estado]}</span><strong>{titulo}</strong>{metrica && <code>{metrica}</code>}</div>
    <p>{detalhe}</p>
    <strong className={`comercial__status-rotulo comercial__estado-${estado}`}>{ROTULO[estado]}</strong>
  </li>
  return <section className="comercial__infra-secao" aria-labelledby="infra-estado">
    <header className="comercial__infra-resumo">
      <div><span className="comercial__sobretitulo">MONITORAMENTO INTERNO</span><h3 id="infra-estado">Estado da infraestrutura</h3><p>Diagnóstico técnico do processo, das dependências e da rota pública.</p></div>
      <div className="comercial__saude" data-estado={falhas > 0 ? 'falha' : 'ok'}><strong>{falhas > 0 ? `${falhas} ${falhas === 1 ? 'falha exige' : 'falhas exigem'} atenção` : 'Serviços medidos operacionais'}</strong><small>{funcionando} de {verificacoes.length} verificações funcionando</small></div>
    </header>
    <div className="comercial__infra-atualizacao">
      <span><b aria-hidden="true" /> Atualização automática a cada 30 segundos</span><time dateTime={dados.verificadoEm}>Última leitura: {dataEHora(dados.verificadoEm)}</time>
      {erro && <span className="comercial__infra-alerta" role="alert">A última atualização falhou: {erro}</span>}
    </div>
    <div className="comercial__infra-legenda" aria-label="Significado dos estados">
      <span><i data-estado="ok" />Funcionando: medido agora</span><span><i data-estado="falha" />Com falha: a verificação falhou</span><span><i data-estado="nao_verificado" />Não verificado: sem integração de consulta</span>
    </div>
    <div className="comercial__infra-titulo"><div><h4>Componentes monitorados</h4><p>{funcionando} funcionando, {falhas} com falha e {naoVerificadas} sem verificação automática.</p></div><span>8 verificadores</span></div>
    <ul className="comercial__cartoes comercial__status-grid" aria-label="Estado da infraestrutura">
      {verificacoes.map(cartao)}
    </ul>
    <div className="comercial__infra-duas-colunas">
      <section className="comercial__infra-bloco" aria-labelledby="infra-desempenho"><div className="comercial__infra-titulo"><div><h4 id="infra-desempenho">Desempenho da API</h4><p>Janela móvel dos últimos {requisicoes.janelaMinutos} minutos.</p></div><span>tempo real</span></div>
        <dl className="comercial__metricas"><div><dt>Requisições</dt><dd>{requisicoes.total}</dd><small>volume recebido</small></div><div><dt>Erros 5xx</dt><dd>{requisicoes.errosDeServidor}</dd><small>{taxaDeErros} do total</small></div><div><dt>Latência média</dt><dd>{ms(requisicoes.latenciaMediaMs)}</dd><small>tempo médio</small></div><div><dt>Latência p95</dt><dd>{ms(requisicoes.latenciaP95Ms)}</dd><small>95% abaixo deste valor</small></div></dl>
      </section>
      <section className="comercial__infra-bloco" aria-labelledby="infra-versao"><div className="comercial__infra-titulo"><div><h4 id="infra-versao">Versão em execução</h4><p>Identifica o processo que respondeu a esta leitura.</p></div><span>{aplicacao.ambiente}</span></div>
        <dl className="comercial__implantacao"><div><dt>Ambiente</dt><dd>{aplicacao.ambiente}</dd></div><div><dt>Versão</dt><dd><code>{aplicacao.versao ?? 'Não verificado'}</code></dd></div><div><dt>Commit</dt><dd><code>{aplicacao.commit ? aplicacao.commit.slice(0, 7) : 'Não verificado'}</code></dd></div><div><dt>Processo iniciado</dt><dd>{dataEHora(aplicacao.iniciadoEm)}</dd></div></dl>
      </section>
    </div>
    <section className="comercial__infra-bloco comercial__incidentes" aria-labelledby="infra-incidentes"><div className="comercial__infra-titulo"><div><h4 id="infra-incidentes">Incidentes desde a inicialização</h4><p>Registro local do processo atual; reiniciar o serviço zera esta lista.</p></div><span>{incidentes.length} {incidentes.length === 1 ? 'registro' : 'registros'}</span></div>
    <p className="comercial__infra-aviso"><strong>Limite do monitoramento:</strong> uma indisponibilidade total precisa de monitor externo, pois um processo parado não consegue registrar a própria queda.</p>
    {incidentes.length === 0 ? <p>Nenhum incidente registrado.</p> : <ul className="comercial__clientes" aria-label="Incidentes">{incidentes.map((incidente) => <li className="comercial__plano" key={incidente.id}><strong>{incidente.tipo.replaceAll('_', ' ')}</strong><span>{dataEHora(incidente.em)}</span><small>{incidente.descricao}</small></li>)}</ul>}
    </section>
  </section>
}

function Inventario({ configuracao, aoSalvar }: { configuracao: ConfiguracaoInfraestrutura; aoSalvar: (configuracao: ConfiguracaoInfraestrutura) => void }) {
  const [itens, setItens] = useState(configuracao.itens)
  const [observacoes, setObservacoes] = useState(configuracao.observacoes)
  const [mensagem, setMensagem] = useState('')
  const [salvando, setSalvando] = useState(false)
  // A consulta periódica não deve sobrescrever alterações ainda não salvas.
  useEffect(() => { setItens(configuracao.itens); setObservacoes(configuracao.observacoes) }, [configuracao.atualizadoEm])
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
  const ambientes = [
    ['Navegador', 'React + TypeScript', 'Exibe login, editor, Comercial e sites. Mantém somente a sessão e caches locais; a fonte oficial dos dados é a API.'],
    ['Render', 'Node.js + Fastify', 'Executa a API, serve o frontend compilado, valida requisições e aplica autenticação e regras de negócio.'],
    ['Neon', 'PostgreSQL', 'Persiste contas, sessões, sites, revisões, planos, pagamentos, configurações e auditoria.'],
    ['Serviços externos', 'Brevo + Google', 'Brevo envia e-mails; Google participa do OAuth. As chaves ficam no servidor e nunca são enviadas ao navegador.'],
  ]
  const fluxos = [
    { titulo: 'Entrar na conta', passos: ['O navegador envia e-mail e senha por HTTPS.', 'A route valida o formato e chama o serviço de autenticação.', 'O serviço confere senha, situação da conta e regras de acesso.', 'O repository registra uma sessão revogável no PostgreSQL.', 'A API devolve o JWT; cada chamada privada confere token e sessão novamente.'] },
    { titulo: 'Salvar e publicar um site', passos: ['O editor envia o documento do site e a revisão que carregou.', 'A route autentica a pessoa e valida o contrato HTTP.', 'O service confirma propriedade, plano, limites e conflito de revisão.', 'O repository grava o rascunho; publicar cria a versão pública validada.', 'Outro navegador lê a versão publicada da API, nunca o cache local do editor.'] },
    { titulo: 'Abrir um site público', passos: ['A visita chega em /p/endereco sem exigir login.', 'O servidor resolve o endereço e entrega HTML com título, descrição e metadados.', 'O frontend consulta o portfólio publicado pelo endereço.', 'O repository verifica site, conta, suspensão e disponibilidade no PostgreSQL.', 'Somente o documento publicado é renderizado; rascunhos permanecem privados.'] },
  ]
  const responsabilidades = [
    ['Route / controlador', 'Contrato HTTP', 'Autenticação, parâmetros, body, status, resposta e Swagger. Não concentra regra de negócio.'],
    ['Service / serviço', 'Decisão de negócio', 'Isolamento por conta, permissões, revisão, publicação, planos e demais regras.'],
    ['Repository / repositório', 'Persistência', 'Lê e grava em PostgreSQL ou memória nos testes. SQL fica aqui, não nas routes.'],
    ['Domain / contratos', 'Forma dos dados', 'Tipos de usuária, sessão, site, assinatura e documentos compartilhados pelo fluxo.'],
  ]
  const diagnosticos = [
    ['A página inteira não abre', 'Liveness e Render', 'Confirme se o processo responde. Em plano Free, a primeira visita pode aguardar a partida a frio.'],
    ['Login funciona, mas dados não carregam', 'Readiness e banco', 'Readiness testa o PostgreSQL. Falha indica que a API está viva, mas não consegue usar o banco.'],
    ['Site abre fora do ar', 'Site, conta e assinatura', 'Confira publicação, suspensão administrativa, situação da conta e validade de acesso.'],
    ['E-mail não chegou', 'Brevo e eventos de envio', 'Configuração confirma apenas que existe uma chave. Entrega real precisa ser verificada no provedor.'],
    ['Erro ao salvar', 'Resposta da API e revisão', '401 indica sessão; 400 contrato; 403 permissão; 409 conflito porque os dados mudaram.'],
    ['Lentidão', 'Latência média e p95', 'Compare API, banco e leitura pública. O p95 mostra o limite abaixo do qual ficaram 95% das chamadas.'],
  ]
  return <section className="comercial__infra-secao comercial__tecnica" aria-labelledby="infra-tecnica">
    <header className="comercial__doc-cabecalho"><span className="comercial__sobretitulo">MAPA TÉCNICO</span><h3 id="infra-tecnica">Como o sistema é construído</h3><p>Como ele funciona de verdade: da ação no navegador até a regra de negócio e o dado salvo. Esta documentação descreve responsabilidades e operação sem expor credenciais ou dados pessoais.</p></header>

    <section className="comercial__doc-secao" aria-labelledby="doc-onde-roda"><div className="comercial__infra-titulo"><div><h4 id="doc-onde-roda">Onde cada parte roda</h4><p>Os quatro limites principais da plataforma.</p></div><span>visão geral</span></div>
      <div className="comercial__doc-ambientes">{ambientes.map(([titulo, tecnologia, texto], indice) => <article key={titulo}><b>{String(indice + 1).padStart(2, '0')}</b><div><h5>{titulo}</h5><code>{tecnologia}</code><p>{texto}</p></div></article>)}</div>
    </section>

    <section className="comercial__doc-secao" aria-labelledby="doc-fluxos"><div className="comercial__infra-titulo"><div><h4 id="doc-fluxos">O caminho das operações principais</h4><p>Cada etapa mostra quem recebe, decide e persiste.</p></div><span>ponta a ponta</span></div>
      <div className="comercial__doc-fluxos">{fluxos.map((fluxo, indice) => <article key={fluxo.titulo}><header><b>{indice + 1}</b><h5>{fluxo.titulo}</h5></header><ol>{fluxo.passos.map((passo) => <li key={passo}>{passo}</li>)}</ol></article>)}</div>
    </section>

    <section className="comercial__doc-secao" aria-labelledby="doc-camadas"><div className="comercial__infra-titulo"><div><h4 id="doc-camadas">Como o backend separa responsabilidades</h4><p>Uma chamada percorre estas camadas na ordem; cada uma responde por uma coisa.</p></div><span>arquitetura</span></div>
      <div className="comercial__arquitetura comercial__arquitetura--explicada" aria-label="Fluxo de uma requisição"><span>Navegador</span><b>HTTP / JSON →</b><span>Route</span><b>chama →</b><span>Service</span><b>decide →</b><span>Repository</span><b>SQL →</b><span>PostgreSQL</span></div>
      <div className="comercial__doc-tabela" role="table" aria-label="Responsabilidades das camadas"><div className="comercial__doc-tabela-cabecalho" role="row"><span role="columnheader">Camada</span><span role="columnheader">Responsabilidade</span><span role="columnheader">O que faz</span></div>{responsabilidades.map(([camada, responsabilidade, descricao]) => <div role="row" key={camada}><strong role="cell">{camada}</strong><span role="cell">{responsabilidade}</span><p role="cell">{descricao}</p></div>)}</div>
    </section>

    <div className="comercial__doc-duas-colunas">
      <section className="comercial__doc-secao" aria-labelledby="doc-deploy"><div className="comercial__infra-titulo"><div><h4 id="doc-deploy">Do código ao ambiente</h4><p>Como uma alteração chega à homologação.</p></div><span>CI/CD</span></div>
        <ol className="comercial__doc-pipeline"><li><b>GitHub</b><span>O código é enviado para a branch <code>dev</code>.</span></li><li><b>Build</b><span>TypeScript e Vite compilam frontend e API.</span></li><li><b>Migrations</b><span>O start executa migrations SQL aditivas usando a conexão sem pool.</span></li><li><b>Render</b><span>O Web Service inicia o Fastify e serve API e arquivos do frontend.</span></li><li><b>Health check</b><span>O Render usa liveness; readiness confirma separadamente a conexão com o banco.</span></li></ol>
        <p className="comercial__infra-aviso"><strong>Rollback:</strong> a aplicação pode voltar ao deploy anterior no Render. O banco não volta junto; por isso migrations devem ser aditivas e compatíveis.</p>
      </section>
      <section className="comercial__doc-secao" aria-labelledby="doc-dados"><div className="comercial__infra-titulo"><div><h4 id="doc-dados">Onde os dados ficam</h4><p>Persistência oficial e dados temporários.</p></div><span>dados</span></div>
        <dl className="comercial__doc-dados"><div><dt>PostgreSQL / Neon</dt><dd>Fonte oficial: contas, sessões, sites, rascunhos, publicações, cobranças e auditoria.</dd></div><div><dt>localStorage</dt><dd>Cache de prévia e preferências do navegador. Não substitui o salvamento na API.</dd></div><div><dt>Memória do processo</dt><dd>Métricas recentes e incidentes. Reiniciar o serviço zera esses dados operacionais.</dd></div><div><dt>Segredos do ambiente</dt><dd>URLs, senhas e chaves ficam nas variáveis privadas do servidor, nunca no frontend ou nesta tela.</dd></div></dl>
      </section>
    </div>

    <section className="comercial__doc-secao" aria-labelledby="doc-diagnostico"><div className="comercial__infra-titulo"><div><h4 id="doc-diagnostico">Guia rápido de diagnóstico</h4><p>Comece pelo sintoma e confira o ponto indicado antes de alterar o código.</p></div><span>operação</span></div>
      <div className="comercial__doc-diagnostico">{diagnosticos.map(([sintoma, verificar, explicacao]) => <article key={sintoma}><h5>{sintoma}</h5><b>Verificar: {verificar}</b><p>{explicacao}</p></article>)}</div>
    </section>

    <section className="comercial__doc-secao" aria-labelledby="doc-modulos"><div className="comercial__infra-titulo"><div><h4 id="doc-modulos">Mapa dos módulos no código</h4><p>Onde procurar cada responsabilidade.</p></div><span>pastas</span></div>
      <dl className="comercial__modulos comercial__modulos--documentacao">
        <div><dt><code>backend/autenticacao/</code></dt><dd>cadastro, login, sessões, senha, códigos e Google.</dd></div><div><dt><code>backend/editor/</code></dt><dd>salvamento do conteúdo editável e controle de revisão.</dd></div><div><dt><code>backend/site-publico/</code></dt><dd>sites, publicação, endereços, exemplos e leitura pública.</dd></div><div><dt><code>backend/assistente/</code></dt><dd>rascunho, publicação e execução dos fluxos do chat.</dd></div><div><dt><code>backend/assinaturas/</code></dt><dd>planos, Pix, assinatura, pagamentos, serviços e auditoria comercial.</dd></div><div><dt><code>backend/compartilhado/</code></dt><dd>servidor, contratos, banco, migrations, monitoramento e OpenAPI.</dd></div>
      </dl>
    </section>
  </section>
}

function Swagger() {
  const url = urlDaDocumentacaoApi()
  return <section className="comercial__infra-secao" aria-labelledby="infra-swagger">
    <div className="comercial__swagger-topo"><div><h3 id="infra-swagger">Swagger / OpenAPI</h3><p className="comercial__nota">Contrato vivo da API, gerado pelas rotas do backend.</p></div><a href={url} target="_blank" rel="noreferrer">Abrir em nova aba</a></div>
    <iframe className="comercial__swagger" title="Documentação Swagger da API" src={url} />
  </section>
}
