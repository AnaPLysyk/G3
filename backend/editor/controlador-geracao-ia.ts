import type {FastifyInstance} from 'fastify'
import type {DadosSessao} from '../compartilhado/contratos.js'
import type {RepositorioPlataforma} from '../compartilhado/banco/repositorio-plataforma.js'
import {secured} from '../compartilhado/documentos/documentos-openapi.js'
import {configGeracaoIA,gerarPlanoIA,schemaPlanoIA} from './servico-geracao-ia.js'
import type {ModoGeracao} from './contrato-geracao-ia.js'

type RepositorioIA = Pick<RepositorioPlataforma,'buscarUsuarioPorId'|'buscarAssinatura'|'buscarPlano'|'contarGeracoesIA'|'reservarGeracaoIA'>

export async function registerGeracaoIARoutes(app:FastifyInstance,repo:RepositorioIA,opcoes:{gerar?:typeof gerarPlanoIA; ambiente?:NodeJS.ProcessEnv; relogio?:()=>Date}={}){
 const ambiente=opcoes.ambiente??process.env
 const agora=opcoes.relogio??(()=>new Date())
 let ocupado=false
 const erro={$ref:'ErrorResponse#'}
 async function acesso(sessao:DadosSessao,data:Date){
  const usuario=await repo.buscarUsuarioPorId(sessao.usuarioId)
  if(!usuario||usuario.status!=='ativo'||usuario.papel!==sessao.papel)return 0
  if(usuario.papel==='administradora')return 100
  if(ambiente.PRUMO_IA_CLIENTES_ATIVA!=='true')return 0
  const assinatura=await repo.buscarAssinatura(usuario.id)
  if(!assinatura||assinatura.status==='pendente'||!(new Date(assinatura.proximoVencimento??'')>data)||assinatura.planoId==='gratuito')return 0
  const plano=await repo.buscarPlano(assinatura.planoId)
  return Math.min(100,Math.max(0,plano?.limiteGeracoesIA??0))
 }
 function chaves(usuarioId:string,data:Date){
  const iso=data.toISOString()
  return {usuario:'usuario:'+usuarioId+':'+iso.slice(0,7),dia:'dia:'+iso.slice(0,10),hora:'hora:'+iso.slice(0,13)}
 }
 app.get('/api/v1/editor/geracao-ia',{schema:{tags:['Editor'],summary:'Consulta disponibilidade e cota mensal UTC de geração por IA',security:secured,response:{200:{type:'object',required:['disponivel','limite','usadas','restantes'],properties:{disponivel:{type:'boolean'},limite:{type:'integer'},usadas:{type:'integer'},restantes:{type:'integer'}}},401:erro,503:erro}}},async(request,reply)=>{
  const sessao=await request.jwtVerify<DadosSessao>()
  try {
   const data=agora(),limite=await acesso(sessao,data)
   const usadas=limite?await repo.contarGeracoesIA(chaves(sessao.usuarioId,data).usuario):0
   return {disponivel:Boolean(limite&&configGeracaoIA(ambiente)),limite,usadas,restantes:Math.max(0,limite-usadas)}
  }catch{return reply.code(503).send({code:'IA_INDISPONIVEL',message:'Não foi possível consultar a cota de IA.'})}
 })
 app.post<{Body:{modo:ModoGeracao;pedido:string}}>('/api/v1/editor/geracao-ia',{schema:{tags:['Editor'],summary:'Gera proposta editável por IA respeitando as cotas do plano e do ambiente',security:secured,body:{type:'object',additionalProperties:false,required:['modo','pedido'],properties:{modo:{type:'string',enum:['componente','site']},pedido:{type:'string',minLength:10,maxLength:2000}}},response:{200:schemaPlanoIA,400:erro,401:erro,403:erro,429:erro,502:erro,503:erro}}},async(request,reply)=>{
  const sessao=await request.jwtVerify<DadosSessao>()
  if(request.body.pedido.trim().length<10)return reply.code(400).send({code:'PEDIDO_INVALIDO',message:'Descreva a criação em pelo menos 10 caracteres.'})
  const data=agora()
  let limite:number
  try{limite=await acesso(sessao,data)}catch{return reply.code(503).send({code:'IA_INDISPONIVEL',message:'Não foi possível verificar sua permissão de IA.'})}
  if(!limite)return reply.code(403).send({code:'FORBIDDEN',message:'Geração por IA não liberada para sua conta ou plano.'})
  const config=configGeracaoIA(ambiente)
  if(!config)return reply.code(503).send({code:'IA_DESATIVADA',message:'Geração por IA ainda não habilitada neste ambiente.'})
  if(ocupado)return reply.code(429).send({code:'LIMITE_IA',message:'Outra geração está em andamento. Tente novamente mais tarde.'})
  ocupado=true
  try{
   const chave=chaves(sessao.usuarioId,data)
   // Reservar antes do provedor evita exceder a cota mesmo com falha ou reinício.
   let reservou:boolean
   try{reservou=await repo.reservarGeracaoIA([{chave:chave.usuario,limite},{chave:chave.hora,limite:5},{chave:chave.dia,limite:30}])}
   catch{return reply.code(503).send({code:'IA_INDISPONIVEL',message:'Não foi possível reservar a cota de IA.'})}
   if(!reservou)return reply.code(429).send({code:'LIMITE_IA',message:'Limite mensal da conta ou limite de segurança do ambiente atingido.'})
   try{return await (opcoes.gerar??gerarPlanoIA)(request.body.modo,request.body.pedido.trim(),config)}
   catch{return reply.code(502).send({code:'IA_INDISPONIVEL',message:'Não foi possível gerar uma proposta válida. Nenhum conteúdo foi alterado.'})}
  }finally{ocupado=false}
 })
}
