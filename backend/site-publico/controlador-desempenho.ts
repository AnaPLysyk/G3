import {acoesDoComponente,rotulosDeEvento,tipoDaAcao,linkWhatsappDoSite,type AcaoMonitorada,type ComponenteMonitorado} from './contrato-monitoramento.js'
import {csvDosPedidos,csvDosContatos} from './desempenho-exportacao.js'
import {periodoSite,type ConsultaPeriodo} from './desempenho-periodo.js'
import {calcularEncaminhamento,type ItemEncaminhado} from './desempenho-pedido.js'
import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { DadosSessao } from '../compartilhado/contratos.js'
import type { ComponenteDoSite } from '../compartilhado/tipos.js'
import type { RepositorioPlataforma } from '../compartilhado/banco/repositorio-plataforma.js'
import type { ServicoAssinaturas } from '../assinaturas/servico-assinaturas.js'
import { PortfolioUsuarioService, ErroPortfolioUsuario } from './servico-usuario.js'
import { type EventoSite, type TipoEventoSite } from './desempenho-tipos.js'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const origens = ['Direto / desconhecido','Redes sociais','WhatsApp','Busca','Outros']
type Entrada = {id:string;visita:string;tipo:TipoEventoSite;pagina:string;origem:string;componente?:string;itens?:ItemEncaminhado[];entrega?:'entrega'|'retirada';bairroEntregaId?:string;whatsappId?:string;duracaoMs?:number;acao?:AcaoMonitorada}
type Consulta = ConsultaPeriodo & {endereco?:string}
const campos={type:'object',additionalProperties:false,properties:{endereco:{type:'string',maxLength:80},dias:{type:'integer',enum:[1,7,30]},horaInicio:{type:'string',maxLength:5},horaFim:{type:'string',maxLength:5},data:{type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}}}
const canalWhatsapp=(c:ComponenteDoSite)=>Boolean(c.whatsapp?.ativo&&/^55[1-9]\d{9,10}$/.test(c.whatsapp.numero.replace(/\D/g,'')))
const componenteDeClique=(c:ComponenteDoSite,linkPadrao:string)=>acoesDoComponente(c,linkPadrao).some(a=>tipoDaAcao(a)==='interacao')
function componentes(lista:ComponenteDoSite[],colecoes:{id:string;itens:string[]}[]=[]):ComponenteDoSite[]{return lista.filter(c=>!c.exemplo).flatMap(c=>{const f=colecoes.find(x=>x.id===c.colecaoId);return [f?{...c,itens:f.itens}:c,...componentes(c.filhos??[],colecoes)]})}
export async function registerDesempenhoRoutes(app:FastifyInstance,repo:RepositorioPlataforma,assinaturas?:ServicoAssinaturas){
 const servico=new PortfolioUsuarioService(repo,assinaturas)
 const limites=new Map<string,{ate:number;n:number}>()
 const limitesIp=new Map<string,{ate:number;n:number}>()
 // Sites independentes não competem pela mesma cota de telemetria.
 // Mantém teto global por IP e limite de memória contra abuso entre endereços.
 function excedeu(mapa:Map<string,{ate:number;n:number}>,chave:string,agora:number,maximo:number){
   if(mapa.size>=10000){for(const [k,v] of mapa)if(v.ate<=agora)mapa.delete(k);if(mapa.size>=10000&&!mapa.has(chave))return true}
   let limite=mapa.get(chave)
   if(!limite||limite.ate<=agora){limite={ate:agora+60000,n:0};mapa.set(chave,limite)}
   return ++limite.n>maximo
 }
 app.post<{Params:{endereco:string};Body:Entrada}>('/api/v1/portfolios/:endereco/eventos',{bodyLimit:8192,schema:{tags:['Desempenho'],summary:'Registra interação anônima de site publicado',params:{type:'object',required:['endereco'],properties:{endereco:{type:'string',minLength:1,maxLength:80}}},body:{type:'object',additionalProperties:false,required:['id','visita','tipo','pagina','origem'],properties:{id:{type:'string',maxLength:36},visita:{type:'string',maxLength:36},tipo:{type:'string',enum:['acesso','interacao','pedido','whatsapp','permanencia','observacao']},pagina:{type:'string',maxLength:160},origem:{type:'string',enum:origens},acao:{type:'string',enum:Object.keys(rotulosDeEvento)},duracaoMs:{type:'integer',minimum:1,maximum:30000},componente:{type:'string',maxLength:160},whatsappId:{type:'string',maxLength:160},entrega:{type:'string',enum:['entrega','retirada']},bairroEntregaId:{type:'string',maxLength:160},itens:{type:'array',maxItems:50,items:{type:'object',additionalProperties:false,required:['produtoId','quantidade'],properties:{produtoId:{type:'string',maxLength:160},quantidade:{type:'integer',minimum:1,maximum:99},complementoIds:{type:'array',maxItems:50,items:{type:'string',maxLength:160}},copos:{type:'array',maxItems:20,items:{type:'object',additionalProperties:false,required:['produtoId','complementoIds'],properties:{produtoId:{type:'string',maxLength:160},complementoIds:{type:'array',maxItems:50,items:{type:'string',maxLength:160}}}}}}}}}}}},async(req,reply)=>{
   const b=req.body
   if(!uuid.test(b.id)||!uuid.test(b.visita))return reply.code(400).send({code:'EVENTO_INVALIDO',message:'Evento inválido.'})
   const agora=Date.now(), ip=createHash('sha256').update(req.ip).digest('hex')
   const chave=ip+':'+req.params.endereco.trim().toLowerCase()
   if(excedeu(limitesIp,ip,agora,1800)||excedeu(limites,chave,agora,180))return reply.header('Retry-After','60').code(429).send({code:'LIMITE',message:'Limite de eventos.'})
   let p;try{p=await servico.buscarPublicado(req.params.endereco)}catch(e){if(e instanceof ErroPortfolioUsuario)return reply.code(404).send({code:'SITE_INDISPONIVEL',message:'Site indisponível.'});throw e}
   const pagina=p.conteudo.website?.paginas.find(x=>x.id===b.pagina&&x.visivel!==false)
   if(!pagina)return reply.code(400).send({code:'PAGINA_INVALIDA',message:'Página inválida.'})
   const cs=pagina.secoes.filter(s=>s.visivel).flatMap(s=>componentes(s.componentes,p.conteudo.website?.colecoes))
   const linkPadrao=linkWhatsappDoSite(p.conteudo.website?.whatsapp)
   let rotulo=pagina.titulo||'Página',detalhe:EventoSite['detalhe'],canalId:string|undefined
   const exigeTempo=b.tipo==='permanencia'||(b.tipo==='observacao'&&b.acao==='video_tempo')
   if(exigeTempo!==Boolean(b.duracaoMs))return reply.code(400).send({code:'TEMPO_INVALIDO',message:'Tempo invalido.'})
   let acao:AcaoMonitorada|undefined,componenteId:string|undefined
   if(b.tipo==='interacao'||b.tipo==='observacao'){
     const c=cs.find(x=>x.id===b.componente)
     if(!c)return reply.code(400).send({code:'COMPONENTE_INVALIDO',message:'Componente invalido.'})
     acao=b.acao??(b.tipo==='interacao'?'clique':undefined)
     if(!acao||tipoDaAcao(acao)!==b.tipo||!acoesDoComponente(c,linkPadrao).includes(acao)){
       // Compatibilidade com clientes antigos que enviavam cliques de qualquer elemento.
       if(!b.acao&&b.tipo==='interacao')return reply.code(204).send()
       return reply.code(400).send({code:'ACAO_INVALIDA',message:'Acao nao suportada pelo componente publicado.'})
     }
     componenteId=c.id
     rotulo=acao==='clique'?(c.titulo||c.tipo):(c.titulo||c.tipo)+' - '+rotulosDeEvento[acao]
   }else if(b.acao&&!(b.tipo==='whatsapp'&&b.acao==='whatsapp_link'))return reply.code(400).send({code:'ACAO_INVALIDA',message:'Acao invalida.'})
   if(b.tipo==='whatsapp'){
     const canal=cs.find(c=>c.id===b.whatsappId&&(b.acao==='whatsapp_link'?acoesDoComponente(c,linkPadrao).includes('whatsapp_link'):canalWhatsapp(c)))
     if(!canal)return reply.code(400).send({code:'CANAL_INVALIDO',message:'Canal WhatsApp invalido.'})
     canalId=canal.id
     if(b.acao==='whatsapp_link'){acao=b.acao;componenteId=canal.id}
     rotulo='WhatsApp aberto'
   }
   if(b.tipo==='pedido'){
     const itens=b.itens??[]
     const cardapios=cs.filter(c=>c.cardapio&&(!b.componente||c.id===b.componente))
     const canais=cs.filter(c=>c.whatsapp?.ativo&&c.whatsapp.incluirPedido&&(!b.whatsappId||c.id===b.whatsappId))
     if(cardapios.length===1&&canais.length===1)detalhe=calcularEncaminhamento(cardapios[0].cardapio!,canais[0].whatsapp!,{itens,entrega:b.entrega,bairroEntregaId:b.bairroEntregaId})??undefined
     if(!detalhe)return reply.code(400).send({code:'PEDIDO_INVALIDO',message:'Pedido invalido ou ambiguo.'})
     canalId=canais[0].id
     rotulo='Pedido encaminhado'
   }
   await repo.registrarEventoSite({id:b.id,portfolioId:p.id,visita:b.visita,tipo:b.tipo,rotulo:rotulo.slice(0,160),origem:b.origem,criadoEm:new Date().toISOString(),detalhe,canalId,duracaoMs:b.duracaoMs,componenteId,paginaId:componenteId?pagina.id:undefined,acao})
   return reply.code(204).send()
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho',{schema:{tags:['Desempenho'],summary:'Indicadores do próprio site',security:[{bearerAuth:[]}],querystring:campos}},async(req,reply)=>{
   const s=await req.jwtVerify<DadosSessao>(), q=req.query, intervalo=periodoSite(q)
   if(!intervalo||!q.endereco)return reply.code(400).send({code:'FILTRO_INVALIDO',message:'Selecione site e período válidos.'})
   const p=await repo.buscarPortfolioPorUsuario(s.usuarioId,q.endereco)
   if(!p)return reply.code(404).send({code:'SITE_NAO_ENCONTRADO',message:'Site não encontrado.'})
   const doc=p.publicado?p.conteudoPublicado?.website:undefined, paginas=doc?.paginas.filter(x=>x.visivel!==false).map(x=>x.secoes.filter(y=>y.visivel).flatMap(y=>componentes(y.componentes,doc?.colecoes)))??[], cs=paginas.flat()
   const resumo=await repo.resumoEventoSite([p.id],intervalo,true)
   const linkPadrao=linkWhatsappDoSite(doc?.whatsapp)
   const monitorados:ComponenteMonitorado[]=doc?.paginas.filter(x=>x.visivel!==false).flatMap(pagina=>pagina.secoes.filter(s=>s.visivel).flatMap(s=>componentes(s.componentes,doc?.colecoes)).map(c=>({paginaId:pagina.id,paginaNome:pagina.titulo||pagina.slug||pagina.id,id:c.id,nome:c.titulo||c.tipo,tipo:c.tipo,acoes:acoesDoComponente(c,linkPadrao)})).filter(c=>c.acoes.length))??[]
   const chaves=new Set(monitorados.flatMap(c=>c.acoes.map(a=>JSON.stringify([c.paginaId,c.id,a]))))
   return {...resumo,medicoes:resumo.medicoes.filter(m=>chaves.has(JSON.stringify([m.paginaId,m.componenteId,m.acao]))),monitorados,publicado:p.publicado,tipo:doc?.tipo??p.conteudo.website?.tipo??'',temWhatsapp:cs.some(canalWhatsapp)||monitorados.some(c=>c.acoes.includes('whatsapp_link')),temPedidos:paginas.some(cs=>cs.some(c=>c.cardapio)&&cs.some(c=>canalWhatsapp(c)&&c.whatsapp?.incluirPedido)),temInteracoes:cs.some(c=>componenteDeClique(c,linkPadrao))}
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho/exportar',{schema:{tags:['Desempenho'],summary:'Exporta os pedidos encaminhados do proprio site em CSV',security:[{bearerAuth:[]}],querystring:campos}},async(req,reply)=>{
   const sessao=await req.jwtVerify<DadosSessao>(),q=req.query,intervalo=periodoSite(q)
   if(!intervalo||!q.endereco)return reply.code(400).send({code:'FILTRO_INVALIDO',message:'Selecione site e periodo validos.'})
   const p=await repo.buscarPortfolioPorUsuario(sessao.usuarioId,q.endereco)
   if(!p)return reply.code(404).send({code:'SITE_NAO_ENCONTRADO',message:'Site nao encontrado.'})
   const resumo=await repo.resumoEventoSite([p.id],intervalo,true,10001)
   if(resumo.registros.length>10000)return reply.code(413).send({code:'EXPORTACAO_GRANDE',message:'Reduza o periodo para exportar ate 10 mil registros.'})
   return reply.header('Cache-Control','private, no-store').header('Content-Disposition','attachment; filename="pedidos-prumo.csv"').type('text/csv; charset=utf-8').send(csvDosPedidos(resumo.registros))
 })
 app.get<{Querystring:Consulta}>('/api/v1/me/desempenho/contatos/exportar',{schema:{tags:['Desempenho'],summary:'Exporta encaminhamentos WhatsApp do proprio site',security:[{bearerAuth:[]}],querystring:campos}},async(req,reply)=>{
   const sessao=await req.jwtVerify<DadosSessao>(),q=req.query,intervalo=periodoSite(q)
   if(!intervalo||!q.endereco)return reply.code(400).send({code:'FILTRO_INVALIDO',message:'Selecione site e periodo validos.'})
   const p=await repo.buscarPortfolioPorUsuario(sessao.usuarioId,q.endereco)
   if(!p)return reply.code(404).send({code:'SITE_NAO_ENCONTRADO',message:'Site nao encontrado.'})
   const resumo=await repo.resumoEventoSite([p.id],intervalo,true,10001)
   if(resumo.contatos.length>10000)return reply.code(413).send({code:'EXPORTACAO_GRANDE',message:'Reduza o periodo para exportar ate 10 mil registros.'})
   return reply.header('Cache-Control','private, no-store').header('Content-Disposition','attachment; filename="contatos-prumo.csv"').type('text/csv; charset=utf-8').send(csvDosContatos(p.endereco,resumo.contatos))
 })
 app.get<{Querystring:Consulta}>('/api/v1/admin/desempenho',{schema:{tags:['Desempenho'],summary:'Indicadores agregados da plataforma',security:[{bearerAuth:[]}],querystring:campos}},async(req,reply)=>{
   const s=await req.jwtVerify<DadosSessao>()
   if(s.papel!=='administradora')return reply.code(403).send({code:'ACESSO_NEGADO',message:'Acesso negado.'})
   const intervalo=periodoSite(req.query);if(!intervalo)return reply.code(400).send({code:'FILTRO_INVALIDO',message:'Período inválido.'})
   const sites=await repo.listarSitesAdministrativos()
   const selecionados=req.query.endereco?sites.filter(x=>x.endereco===req.query.endereco):sites
   return {...await repo.resumoEventoSite(selecionados.map(x=>x.id),intervalo,false),sites:sites.map(x=>({endereco:x.endereco,nome:x.nome,tipo:x.tipo,publicado:x.publicado})),totalSites:sites.length,publicados:sites.filter(x=>x.publicado).length}
 })
}
