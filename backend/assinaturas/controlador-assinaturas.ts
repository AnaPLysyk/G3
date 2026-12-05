import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import type { DadosSessao, CampanhaComercial, CupomComercial, RegraComunicacaoComercial } from '../compartilhado/contratos.js'
import { err400, err401, privateDoc, publicDoc, secured } from '../compartilhado/documentos/documentos-openapi.js'
import { ErroAssinatura, type ServicoAssinaturas } from './servico-assinaturas.js'

const err403 = { $ref: 'ErrorResponse#' }
const vitrineSchema = {type:'object',additionalProperties:false,required:['ordem','destaque','cor','textoBotao'],properties:{ordem:{type:'integer',minimum:0,maximum:1000},destaque:{type:'string',maxLength:40},cor:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},textoBotao:{type:'string',minLength:2,maxLength:40}}}
const planoSchema = {
  type: 'object',
  required: ['id', 'nome', 'descricao', 'valorCentavos', 'periodicidade', 'limiteSitesPublicados', 'valorCriacaoCentavos', 'limiteManutencao', 'servicosInclusos', 'disponivel'],
  properties: {
    id: { type: 'string', examples: ['essencial'] },
    nome: { type: 'string', examples: ['Site no ar'] },
    descricao: { type: 'string' },
    valorCentavos: { type: 'integer', description: 'Valor mensal em centavos (1990 = R$ 19,90). Editável pela administração.', examples: [1990] },
    periodicidade: { type: 'string', enum: ['mensal', 'anual'] },
    limiteSitesPublicados: { type: 'integer', description: 'Quantos sites a conta pode ter publicados ao mesmo tempo.', examples: [1] },
    valorCriacaoCentavos: { type: 'integer', description: 'Criação inicial pela equipe G3, combinada e cobrada à parte do valor mensal (0 = sem criação).', examples: [0] },
    limiteManutencao: { type: 'integer', description: 'Limite de solicitações de manutenção por período de assinatura (0 = sem manutenção).', examples: [4] },
    servicosInclusos: { type: 'array', items: { type: 'string' }, description: 'Serviços inclusos no plano, editáveis pela administração.' },
    designDisponivel: { type: 'boolean', description: 'Permissão explícita para solicitar criação e design.' },
    cardapioDisponivel: { type: 'boolean', description: 'Permite publicar páginas com cardápio interativo.' },
    whatsappDisponivel: { type: 'boolean', description: 'Permite publicar páginas com o componente WhatsApp.' },
    gamificacaoDisponivel: { type: 'boolean', description: 'Permite publicar missões.' },
    cena3dDisponivel: { type: 'boolean', description: 'Permite publicar cenas 3D.' },
    efeitosDisponiveis: { type: 'boolean', description: 'Permite publicar cascatas, marcas animadas e partículas.' },
    limiteGeracoesIA: { type: 'integer', minimum: 0, maximum: 100, description: 'Cota mensal UTC de tentativas de geração por IA; zero desativa.' },
    disponivel: { type: 'boolean', description: 'Se novas pessoas podem contratar este plano.' },
    vitrine: vitrineSchema,
    atualizadoEm: { type: 'string', format: 'date-time' },
  },
} as const

const mensagens: Record<string, [number, string]> = {
  PLANO_INDISPONIVEL: [400, 'Este plano não está disponível para contratação.'],
  ACEITE_ASSINATURA_OBRIGATORIO: [400, 'Aceite a proposta da assinatura antes de abrir a cobrança.'],
  NOME_PAGADOR_INVALIDO: [400, 'Informe o nome da pessoa que realizou o Pix (2 a 120 caracteres).'],
  SOLICITACAO_ABERTA: [409, 'Já existe uma solicitação de pagamento em aberto para outro plano. Aguarde a conferência ou fale com a administração antes de trocar.'],
  CONTA_NAO_PERMITIDA: [400, 'Esta conta não pode contratar planos.'],
  PAGAMENTO_INDISPONIVEL: [503, 'O Pix ainda não foi configurado pela administradora.'],
  PAGAMENTO_NAO_ENCONTRADO: [404, 'Solicitação de pagamento não encontrada.'],
  PAGAMENTO_NAO_PENDENTE: [409, 'Esta solicitação não está pendente.'],
  PAGAMENTO_NAO_INFORMADO: [409, 'A pessoa ainda não informou que realizou este pagamento.'],
  PAGAMENTO_JA_CONFIRMADO: [409, 'Este pagamento já foi confirmado.'],
  PIX_INVALIDO: [400, 'Informe chave Pix, nome e cidade do recebedor. O QR Code personalizado é opcional (URL HTTPS ou imagem).'],
  REFERENCIA_BANCARIA_INVALIDA: [400, 'Informe a referência bancária do Pix (3 a 120 caracteres), conferida no banco.'],
  REFERENCIA_BANCARIA_EM_USO: [409, 'Esta referência bancária já confirmou outro pagamento. Confira o extrato e use a referência correta.'],
  SEM_ASSINATURA_PARA_CANCELAR: [404, 'Não há assinatura para cancelar.'],
  CONTA_NAO_ENCONTRADA: [404, 'Conta não encontrada.'],
  JUSTIFICATIVA_INVALIDA: [400, 'Informe uma justificativa de 5 a 300 caracteres.'],
  LIMITE_INVALIDO: [400, 'O limite de sites publicados deve ir de 1 a 5.'],
  CORTESIA_JA_ATIVA: [409, 'Esta conta já tem uma cortesia ativa.'],
  CORTESIA_NAO_ENCONTRADA: [404, 'Esta conta não tem cortesia ativa.'],
  CONTA_JA_SUSPENSA: [409, 'Esta conta já está suspensa.'],
  CONTA_NAO_SUSPENSA: [409, 'Esta conta não está suspensa.'],
  PLANO_NAO_ENCONTRADO: [404, 'Plano não encontrado.'],
  PLANO_INVALIDO: [400, 'Dados do plano inválidos.'],
  CAMPANHA_INVALIDA: [400, 'Revise o conteúdo, os locais e o período da campanha.'],
  COMUNICACAO_INVALIDA: [400, 'Revise eventos, dias, assunto e variáveis das mensagens.'],
  CUPOM_INVALIDO: [400, 'Cupom inválido, indisponível ou não elegível para esta compra.'],
  PRECO_ALTERADO: [409, 'A oferta mudou. Revise o valor atualizado e confirme novamente; se houver cupom, reaplique-o.'],
}

export const registerAssinaturasRoutes = async (
  app: FastifyInstance,
  assinaturas: ServicoAssinaturas,
) => {
  const responderErro = (erro: unknown, reply: FastifyReply) => {
    if (erro instanceof ErroAssinatura && mensagens[erro.codigo]) {
      const [status, mensagem] = mensagens[erro.codigo]
      return reply.code(status).send({ code: erro.codigo, message: erro.codigo === 'PLANO_INVALIDO' ? erro.message : mensagem })
    }
    throw erro
  }

  // A administradora é conferida no servidor a cada chamada: o papel vem do token, nunca do corpo.
  const exigirAdministradora = async (request: FastifyRequest, reply: FastifyReply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    if (sessao.papel !== 'administradora') {
      reply.code(403).send({ code: 'FORBIDDEN', message: 'Acesso exclusivo da administradora.' })
      return undefined
    }
    return sessao
  }

  // ---- Pública ----

  app.get('/api/v1/planos', {
    schema: {
      tags: ['Assinatura'],
      summary: 'Lista os planos pagos disponíveis para contratação',
      description: publicDoc('Alimenta a página pública /planos. Mostra só planos pagos que estão disponíveis; valores em centavos. Não traz dados de nenhuma conta.'),
      response: { 200: { type: 'array', items: planoSchema } },
    },
  }, async () => {
    const planos = await assinaturas.listarPlanos()
    return planos.filter((plano) => plano.disponivel && plano.valorCentavos > 0).sort((a,b)=>(a.vitrine?.ordem??1000)-(b.vitrine?.ordem??1000)||a.valorCentavos-b.valorCentavos||a.id.localeCompare(b.id))
  })

  const campanhaSchema = {
    type: 'object', additionalProperties: false,
    required: ['ativa','titulo','mensagem','cor','inicio','fim','exibirPlanos','exibirConta'],
    properties: {
      ativa: { type: 'boolean' }, titulo: { type: 'string', maxLength: 100 },
      mensagem: { type: 'string', maxLength: 500 }, cor: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
      inicio: { type: 'string', maxLength: 40 }, fim: { type: 'string', maxLength: 40 },
      exibirPlanos: { type: 'boolean' }, exibirConta: { type: 'boolean' },
    },
  }
  const avisoSchema = { type: 'object', required: ['titulo','mensagem','cor'], properties: { titulo: {type:'string'}, mensagem:{type:'string'}, cor:{type:'string'} } }
  app.get('/api/v1/planos/campanha', {
    schema: { tags:['Assinatura'], summary:'Banner público vigente da vitrine', response:{200:{type:'object',properties:{campanha:{anyOf:[avisoSchema,{type:'null'}]}}}} },
  }, async (_request, reply) => {
    return reply.header('Cache-Control','no-store').send({campanha:await assinaturas.campanhaVisivel('planos')})
  })
  app.get('/api/v1/me/assinatura/campanha', {
    schema: { tags:['Assinatura'], summary:'Aviso vigente na área da conta', security:secured, response:{200:{type:'object',properties:{campanha:{anyOf:[avisoSchema,{type:'null'}]}}},401:err401} },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    return reply.header('Cache-Control','no-store').send({campanha:sessao.papel==='administradora'?null:await assinaturas.campanhaVisivel('conta')})
  })
  app.get('/api/v1/admin/comercial/campanha', {
    schema: { tags:['Comercial'], summary:'Consulta configuração da campanha', security:secured, response:{200:{type:'object',properties:{campanha:{anyOf:[campanhaSchema,{type:'null'}]}}},401:err401,403:err403} },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return reply.header('Cache-Control','no-store').send({campanha:await assinaturas.buscarCampanha()})
  })
  app.put<{Body:CampanhaComercial}>('/api/v1/admin/comercial/campanha', {
    schema: { tags:['Comercial'], summary:'Configura campanha de banner e aviso da conta', security:secured, body:campanhaSchema, response:{200:campanhaSchema,400:err400,401:err401,403:err403} },
  }, async (request, reply) => {
    const sessao=await exigirAdministradora(request,reply)
    if (!sessao) return
    try { return await assinaturas.atualizarCampanha({id:sessao.usuarioId},request.body) } catch (erro) { return responderErro(erro,reply) }
  })

  const comunicacaoSchema={type:'object',additionalProperties:false,required:['evento','email','painel','dias','assunto','mensagem'],properties:{
    evento:{type:'string',enum:['boas-vindas','trial-vencendo','assinatura-vencendo','assinatura-vencida','pagamento-confirmado']},
    email:{type:'boolean'},painel:{type:'boolean'},dias:{type:'array',maxItems:10,items:{type:'integer',minimum:1,maximum:30}},assunto:{type:'string',minLength:1,maxLength:120},mensagem:{type:'string',minLength:1,maxLength:1500}
  }}
  const regrasSchema={type:'array',minItems:5,maxItems:5,items:comunicacaoSchema}
  app.get('/api/v1/admin/comercial/comunicacoes',{
    schema:{tags:['Comercial'],summary:'Consulta regras de comunicação comercial',security:secured,response:{200:regrasSchema,401:err401,403:err403}}
  },async(request,reply)=>{
    if(!(await exigirAdministradora(request,reply)))return
    return reply.header('Cache-Control','no-store').send(await assinaturas.buscarComunicacoes())
  })
  app.put<{Body:RegraComunicacaoComercial[]}>('/api/v1/admin/comercial/comunicacoes',{
    schema:{tags:['Comercial'],summary:'Configura eventos, mensagens e dias de envio',security:secured,body:regrasSchema,response:{200:regrasSchema,400:err400,401:err401,403:err403}}
  },async(request,reply)=>{
    const sessao=await exigirAdministradora(request,reply)
    if(!sessao)return
    try{return await assinaturas.atualizarComunicacoes({id:sessao.usuarioId},request.body)}catch(erro){return responderErro(erro,reply)}
  })

  const cupomSchema = {
    type:'object', additionalProperties:false,
    required:['codigo','ativo','tipo','valor','planoId','inicio','fim','primeiraCompra'],
    properties:{codigo:{type:'string',minLength:3,maxLength:32},ativo:{type:'boolean'},tipo:{type:'string',enum:['percentual','fixo']},valor:{type:'integer',minimum:1,maximum:10000000},
      planoId:{type:'string',maxLength:60},inicio:{type:'string',maxLength:40},fim:{type:'string',maxLength:40},primeiraCompra:{type:'boolean'}},
  }
  app.get('/api/v1/admin/comercial/cupons',{
    schema:{tags:['Comercial'],summary:'Lista cupons configurados',security:secured,response:{200:{type:'array',items:cupomSchema},401:err401,403:err403}},
  },async(request,reply)=>{
    if(!(await exigirAdministradora(request,reply))) return
    return reply.header('Cache-Control','no-store').send(await assinaturas.listarCupons())
  })
  app.put<{Body:CupomComercial}>('/api/v1/admin/comercial/cupons',{
    schema:{tags:['Comercial'],summary:'Cria ou atualiza cupom pelo código',security:secured,body:cupomSchema,response:{200:cupomSchema,400:err400,401:err401,403:err403}},
  },async(request,reply)=>{
    const sessao=await exigirAdministradora(request,reply)
    if(!sessao) return
    try{return await assinaturas.atualizarCupom({id:sessao.usuarioId},request.body)}catch(erro){return responderErro(erro,reply)}
  })
  app.post<{Body:{planoId:string;codigo:string}}>('/api/v1/me/assinatura/cupom',{
    schema:{tags:['Assinatura'],summary:'Simula desconto de um cupom sem criar cobrança',security:secured,
      body:{type:'object',additionalProperties:false,required:['planoId','codigo'],properties:{planoId:{type:'string',maxLength:60},codigo:{type:'string',minLength:1,maxLength:32}}},
      response:{200:{type:'object',additionalProperties:true},400:err400,401:err401,409:{ $ref:'ErrorResponse#' }}},
  },async(request,reply)=>{
    const sessao=await request.jwtVerify<DadosSessao>()
    try{return await assinaturas.simularCupom(sessao.usuarioId,request.body.planoId,request.body.codigo)}catch(erro){return responderErro(erro,reply)}
  })

  // ---- Conta autenticada ----

  app.get('/api/v1/me/assinatura', {
    schema: {
      tags: ['Assinatura'],
      summary: 'Mostra o plano, a situação e os pagamentos da própria conta',
      description: privateDoc('Alimenta "Minha assinatura". Mostra plano, Pix, histórico e vencimento somente da conta autenticada. Com cobrança aberta, `brCode` traz o QR gerado (payload com valor e txid, copia e cola e imagem PNG). Informar pagamento não ativa a assinatura; a confirmação é exclusiva da administradora. `periodoGratuito` traz as datas do trial de 30 dias (início na primeira publicação) e `diasRestantes`; é null para quem nunca publicou. `suspenso` indica suspensão manual pela administração.'),
      security: secured,
      response: { 200: { type: 'object', additionalProperties: true, examples: [{ plano: { id: 'gratuito', nome: 'Gratuito' }, valorCentavos: 0, periodicidade: 'mensal', situacao: 'sem_assinatura', acesso: { origem: 'nenhuma', limiteDeSitesPublicados: 0 }, sitesPublicados: 0, pagamentos: [], contratacaoDisponivel: false }] }, 401: err401 },
    },
  }, async (request) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    return assinaturas.minhaAssinatura(sessao.usuarioId)
  })

  app.post<{ Body: { planoId?: string; aceitouAssinatura: boolean; cupomCodigo?: string; valorAceitoCentavos?: number } }>('/api/v1/me/assinatura/pagamentos', {
    schema: {
      tags: ['Assinatura'],
      summary: 'Cria ou reutiliza uma solicitação de pagamento Pix',
      description: privateDoc('Registra o aceite explícito da proposta e devolve a solicitação, as instruções Pix e o `brCode` da cobrança. Aceitar a assinatura não confirma pagamento e não ativa o plano. Uma nova chamada reutiliza a solicitação ainda aberta do mesmo plano, evitando duplicidade.'),
      security: secured,
      body: {
        type: 'object',
        required: ['aceitouAssinatura'], additionalProperties: false,
        properties: {
          planoId: { type: 'string', examples: ['essencial'] },
          cupomCodigo: {type:'string',minLength:3,maxLength:32},
          valorAceitoCentavos: {type:'integer',minimum:1,maximum:10000000,description:'Total exibido e aceito em centavos; obrigatorio para cupom. Clientes atuais devem enviar tambem sem cupom.'},
          aceitouAssinatura: { type: 'boolean', const: true, description: 'Confirma que a pessoa leu e aceitou a proposta da assinatura antes de gerar o Pix.' },
        },
      },
      response: {
        200: { type: 'object', additionalProperties: true },
        400: err400, 401: err401, 409: { $ref: 'ErrorResponse#' }, 503: { $ref: 'ErrorResponse#' },
      },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      return await assinaturas.solicitarPagamento(sessao.usuarioId, request.body?.planoId, request.body?.aceitouAssinatura, undefined, request.body?.cupomCodigo, request.body?.valorAceitoCentavos)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string }; Body: { nomePagador: string } }>('/api/v1/me/assinatura/pagamentos/:id/informar', {
    schema: {
      tags: ['Assinatura'], summary: 'Informa que o Pix foi realizado', security: secured,
      description: privateDoc('Registra o nome da pessoa que fez o Pix e muda somente a cobrança da própria conta para "informado". Não ativa a assinatura: a administradora ainda precisa conferir o extrato e confirmar manualmente.'),
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      body: { type: 'object', required: ['nomePagador'], additionalProperties: false, properties: { nomePagador: { type: 'string', minLength: 2, maxLength: 120, examples: ['Maria da Silva'] } } },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try { return await assinaturas.informarPagamento(sessao.usuarioId, request.params.id, request.body.nomePagador) } catch (erro) { return responderErro(erro, reply) }
  })

  app.post('/api/v1/me/assinatura/cancelar', {
    schema: {
      tags: ['Assinatura'],
      summary: 'Cancela a assinatura da própria conta',
      description: privateDoc('O acesso continua até o fim do período já pago e os sites publicados não saem do ar. Devolve a assinatura atualizada (mesmo formato de GET /me/assinatura).'),
      security: secured,
      response: { 200: { type: 'object', additionalProperties: true }, 401: err401, 404: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await request.jwtVerify<DadosSessao>()
    try {
      await assinaturas.cancelar(sessao.usuarioId)
      return await assinaturas.minhaAssinatura(sessao.usuarioId)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  // ---- Administração comercial ----

  app.get('/api/v1/admin/comercial/visao-geral', {
    schema: {
      tags: ['Comercial'],
      summary: 'Indicadores comerciais',
      description: privateDoc('Somente administradora. Valores em centavos. Receita do mês = pagamentos efetivamente recebidos no mês (UTC); cortesia nunca entra. Receita recorrente = assinaturas ativas, com planos anuais divididos por 12.'),
      security: secured,
      response: { 200: { type: 'object', additionalProperties: true, examples: [{ mes: '2026-12', receitaDoMesCentavos: 0, receitaRecorrenteCentavos: 0, assinaturasAtivas: 0, pagamentosPendentes: 0, assinaturasVencidas: 0, sitesPublicados: 3 }] }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.visaoGeral()
  })

  app.get('/api/v1/admin/comercial/clientes', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lista as contas comuns com plano, situação, acesso e pagamentos',
      description: privateDoc('Somente administradora. Cada cliente traz `acesso.origem` (assinatura, cortesia, trial ou nenhuma), os pagamentos, o histórico de cortesias (quem concedeu/revogou e a justificativa), o `periodoGratuito` com dias restantes e o flag `suspenso`. Cortesia sem `concedidaPor` é a de transição criada para sites que já estavam publicados.'),
      security: secured,
      response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.listarClientes()
  })

  app.get('/api/v1/admin/comercial/pagamentos', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lista todas as cobranças e avisos de pagamento',
      description: privateDoc('Somente administradora. Inclui o histórico financeiro de contas promovidas ou removidas, sem confirmar cobranças automaticamente.'),
      security: secured,
      response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.listarPagamentosComerciais()
  })

  const paramConta = { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } } as const

  app.post<{ Params: { id: string }; Body: { justificativa: string; limiteSitesPublicados?: number } }>('/api/v1/admin/comercial/clientes/:id/cortesia', {
    schema: {
      tags: ['Comercial'],
      summary: 'Concede acesso cortesia para publicar',
      description: privateDoc('Somente administradora. Exige justificativa (5 a 300 caracteres) e fica registrado quem concedeu. Cortesia é autorização de acesso: não gera pagamento. Uma cortesia ativa por conta (409 se já existir).'),
      security: secured,
      params: paramConta,
      body: {
        type: 'object', required: ['justificativa'], additionalProperties: false,
        properties: {
          justificativa: { type: 'string', minLength: 5, maxLength: 300, examples: ['Parceria de lançamento'] },
          limiteSitesPublicados: { type: 'integer', minimum: 1, maximum: 5, default: 1 },
        },
      },
      response: { 201: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      const cortesia = await assinaturas.concederCortesia({ id: sessao.usuarioId }, request.params.id, request.body.justificativa, request.body.limiteSitesPublicados)
      return reply.code(201).send(cortesia)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>('/api/v1/admin/comercial/clientes/:id/cortesia/revogar', {
    schema: {
      tags: ['Comercial'],
      summary: 'Revoga o acesso cortesia',
      description: privateDoc('Somente administradora. Exige justificativa. O site publicado **não** é despublicado: a conta só deixa de poder publicar de novo sem outra autorização.'),
      security: secured,
      params: paramConta,
      body: { type: 'object', required: ['justificativa'], additionalProperties: false, properties: { justificativa: { type: 'string', minLength: 5, maxLength: 300 } } },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await assinaturas.revogarCortesia({ id: sessao.usuarioId }, request.params.id, request.body.justificativa)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>('/api/v1/admin/comercial/clientes/:id/suspender', {
    schema: {
      tags: ['Comercial'],
      summary: 'Suspende o acesso público aos sites da conta',
      description: privateDoc('Somente administradora. Exige justificativa (5 a 300 caracteres) e fica na auditoria. Os sites saem do ar para visitantes (página, API, assistente, contato e galeria), mas nada é apagado: conteúdo, endereço, rascunho e versão publicada ficam guardados e o editor continua acessível. 409 se a conta já estiver suspensa.'),
      security: secured,
      params: paramConta,
      body: { type: 'object', required: ['justificativa'], additionalProperties: false, properties: { justificativa: { type: 'string', minLength: 5, maxLength: 300 } } },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await assinaturas.suspenderConta({ id: sessao.usuarioId }, request.params.id, request.body.justificativa)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>('/api/v1/admin/comercial/clientes/:id/reativar', {
    schema: {
      tags: ['Comercial'],
      summary: 'Reativa uma conta suspensa',
      description: privateDoc('Somente administradora. Exige justificativa e fica na auditoria. Os sites voltam ao ar no mesmo endereço, com o mesmo conteúdo. A reativação não estende o período gratuito nem a assinatura: o acesso volta a valer pelas datas vigentes. 409 se a conta não estiver suspensa.'),
      security: secured,
      params: paramConta,
      body: { type: 'object', required: ['justificativa'], additionalProperties: false, properties: { justificativa: { type: 'string', minLength: 5, maxLength: 300 } } },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await assinaturas.reativarConta({ id: sessao.usuarioId }, request.params.id, request.body.justificativa)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })

  // Preparação somente administrativa: nenhum pedido é enviado ao Asaas nesta etapa.
  app.get('/api/v1/admin/comercial/modalidades-pagamento', {
    schema: {
      tags: ['Comercial'], summary: 'Consulta as modalidades de pagamento e preparação do Asaas', security: secured,
      description: privateDoc('Somente administradora. Pix manual permanece como modalidade operacional. O Asaas ainda não está integrado: informa apenas presença das variáveis privadas e ambiente selecionado, sem expor valores nem verificar credenciais.'),
      response: { 200: { type: 'object', additionalProperties: false, required: ['modalidadeAtiva','asaas'], properties: {
        modalidadeAtiva: { type: 'string', enum: ['manual'] },
        asaas: { type: 'object', additionalProperties: false, required: ['ambiente','chaveConfigurada','webhookConfigurado','integrado'], properties: {
          ambiente: { type: 'string', enum: ['sandbox','producao','nao_configurado'] },
          chaveConfigurada: { type: 'boolean' }, webhookConfigurado: { type: 'boolean' }, integrado: { type: 'boolean', enum: [false] }
        } }
      } }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    const ambiente=process.env.ASAAS_AMBIENTE
    return reply.header('Cache-Control','no-store').send({
      modalidadeAtiva:'manual',
      asaas:{ambiente:ambiente==='sandbox'||ambiente==='producao'?ambiente:'nao_configurado',
        chaveConfigurada:Boolean(process.env.ASAAS_API_KEY?.trim()),
        webhookConfigurado:Boolean(process.env.ASAAS_WEBHOOK_TOKEN?.trim()),
        integrado:false}
    })
  })

  app.get('/api/v1/admin/comercial/pix', {
    schema: {
      tags: ['Comercial'], summary: 'Lê a configuração do Pix semiautomático', security: secured,
      description: privateDoc('Somente administradora. A configuração contém chave, nome e cidade do recebedor (base do BR Code gerado por cobrança) e o QR Code personalizado legado, se houver.'),
      response: { 200: { type: 'object', additionalProperties: true }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.buscarConfiguracaoPix()
  })

  app.put<{ Body: { chave?: unknown; nomeRecebedor?: unknown; cidade?: unknown; qrCode?: unknown } }>('/api/v1/admin/comercial/pix', {
    schema: {
      tags: ['Comercial'], summary: 'Configura o Pix semiautomático', security: secured,
      description: privateDoc('Somente administradora. Chave (prefira aleatória), nome e cidade do recebedor alimentam o BR Code gerado por cobrança, com valor e txid. O QR Code personalizado (URL HTTPS ou data URL) é opcional e legado. A alteração entra na auditoria; a chave fica mascarada no histórico.'),
      body: {
        type: 'object', required: ['chave', 'nomeRecebedor', 'cidade'], additionalProperties: false,
        properties: {
          chave: { type: 'string', minLength: 3, maxLength: 200 },
          nomeRecebedor: { type: 'string', minLength: 2, maxLength: 120 },
          cidade: { type: 'string', minLength: 2, maxLength: 60, description: 'Cidade do recebedor; normalizada para o campo 59 do BR Code.', examples: ['Sao Paulo'] },
          qrCode: { type: 'string', maxLength: 1500000, description: 'QR personalizado legado, opcional. Vazio = usar o QR gerado por cobrança.' },
        },
      },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try { return await assinaturas.atualizarConfiguracaoPix({ id: sessao.usuarioId }, request.body) } catch (erro) { return responderErro(erro, reply) }
  })

  app.post<{ Params: { id: string }; Body: { referenciaBancaria: string } }>('/api/v1/admin/comercial/pagamentos/:id/confirmar', {
    schema: {
      tags: ['Comercial'], summary: 'Confirma um Pix recebido, registrando a referência bancária', security: secured,
      description: privateDoc('Somente administradora. Exige que a pessoa tenha informado o pagamento e que a administradora tenha conferido o recebimento no banco: a referência bancária (3 a 120 caracteres) é registrada junto e não pode aprovar outra cobrança (409). A confirmação do pagamento e a extensão da assinatura por um ciclo do plano são atômicas e não podem ser repetidas: planos mensais somam 30 dias e planos anuais somam 365 dias; antes do vencimento o ciclo soma ao período vigente e, depois, conta da confirmação. Site suspenso por vencimento volta ao ar no mesmo endereço.'),
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      body: {
        type: 'object', required: ['referenciaBancaria'], additionalProperties: false,
        properties: { referenciaBancaria: { type: 'string', minLength: 3, maxLength: 120, description: 'Referência/ID do Pix no extrato bancário.', examples: ['E12345678202612031200abcdef'] } },
      },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try { return await assinaturas.confirmarPagamento({ id: sessao.usuarioId }, request.params.id, request.body.referenciaBancaria) } catch (erro) { return responderErro(erro, reply) }
  })

  app.post<{ Params: { id: string }; Body: { justificativa: string } }>('/api/v1/admin/comercial/pagamentos/:id/recusar', {
    schema: {
      tags: ['Comercial'], summary: 'Recusa uma solicitação de pagamento', security: secured,
      description: privateDoc('Somente administradora. Não apaga a solicitação: ela permanece no histórico como não concluída, com justificativa na auditoria.'),
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', format: 'uuid' } } },
      body: { type: 'object', required: ['justificativa'], additionalProperties: false, properties: { justificativa: { type: 'string', minLength: 5, maxLength: 300 } } },
      response: { 200: { type: 'object', additionalProperties: true }, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' }, 409: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try { return await assinaturas.recusarPagamento({ id: sessao.usuarioId }, request.params.id, request.body.justificativa) } catch (erro) { return responderErro(erro, reply) }
  })

  app.get('/api/v1/admin/comercial/auditoria', {
    schema: {
      tags: ['Comercial'], summary: 'Lista o histórico das ações administrativas', security: secured,
      description: privateDoc('Somente administradora. Lista alterações de Pix e planos, confirmações/recusas e concessões/revogações de cortesia, da mais recente para a mais antiga.'),
      response: { 200: { type: 'array', items: { type: 'object', additionalProperties: true } }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.listarAuditoria()
  })

  app.get('/api/v1/admin/comercial/planos', {
    schema: {
      tags: ['Comercial'],
      summary: 'Lista os planos configuráveis',
      description: privateDoc('Somente administradora. Valores em centavos.'),
      security: secured,
      response: { 200: { type: 'array', items: planoSchema }, 401: err401, 403: err403 },
    },
  }, async (request, reply) => {
    if (!(await exigirAdministradora(request, reply))) return
    return assinaturas.listarPlanos()
  })

  app.post<{Body:{origemId:string;nome:string}}>('/api/v1/admin/comercial/planos',{
    schema:{tags:['Comercial'],summary:'Cria plano ou combo indisponível a partir de plano pago',security:secured,
      body:{type:'object',additionalProperties:false,required:['origemId','nome'],properties:{origemId:{type:'string',maxLength:30},nome:{type:'string',minLength:2,maxLength:60}}},
      response:{201:planoSchema,400:err400,401:err401,403:err403}},
  },async(request,reply)=>{
    const sessao=await exigirAdministradora(request,reply)
    if(!sessao)return
    try{return reply.code(201).send(await assinaturas.criarPlanoPersonalizado({id:sessao.usuarioId},request.body.origemId,request.body.nome))}catch(erro){return responderErro(erro,reply)}
  })

  app.put<{ Params: { id: string }; Body: Record<string, unknown> }>('/api/v1/admin/comercial/planos/:id', {
    schema: {
      tags: ['Comercial'],
      summary: 'Altera um plano',
      description: privateDoc('Somente administradora. Todos os campos são opcionais. Assinaturas existentes mantêm o valor, a periodicidade e o limite de sites contratados. Design e manutenção seguem as permissões atuais do plano. A alteração fica registrada na auditoria comercial. O plano Gratuito não pode ter valor, criação inicial nem manutenção.'),
      security: secured,
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', examples: ['essencial'] } } },
      body: {
        type: 'object', additionalProperties: false,
        properties: {
          nome: { type: 'string', minLength: 2, maxLength: 60 },
          descricao: { type: 'string', maxLength: 300 },
          valorCentavos: { type: 'integer', minimum: 0, examples: [2990] },
          periodicidade: { type: 'string', enum: ['mensal', 'anual'] },
          limiteSitesPublicados: { type: 'integer', minimum: 0, maximum: 5 },
          valorCriacaoCentavos: { type: 'integer', minimum: 0, description: 'Criação inicial cobrada à parte, em centavos.' },
          limiteManutencao: { type: 'integer', minimum: 0, maximum: 50, description: 'Solicitações de manutenção por período (0 = sem manutenção).' },
          servicosInclusos: { type: 'array', maxItems: 8, items: { type: 'string', minLength: 2, maxLength: 60 } },
          designDisponivel: { type: 'boolean' },
          cardapioDisponivel: { type: 'boolean' },
          whatsappDisponivel: { type: 'boolean' },
          gamificacaoDisponivel: { type: 'boolean' },
          cena3dDisponivel: { type: 'boolean' },
          efeitosDisponiveis: { type: 'boolean' },
          limiteGeracoesIA: { type: 'integer', minimum: 0, maximum: 100 },
          disponivel: { type: 'boolean' },
          vitrine: vitrineSchema,
        },
      },
      response: { 200: planoSchema, 400: err400, 401: err401, 403: err403, 404: { $ref: 'ErrorResponse#' } },
    },
  }, async (request, reply) => {
    const sessao = await exigirAdministradora(request, reply)
    if (!sessao) return
    try {
      return await assinaturas.atualizarPlano({ id: sessao.usuarioId }, request.params.id, request.body)
    } catch (erro) {
      return responderErro(erro, reply)
    }
  })
}
