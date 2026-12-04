import type {FastifyInstance} from 'fastify'
import type {DadosSessao} from '../compartilhado/contratos.js'
import {secured} from '../compartilhado/documentos/documentos-openapi.js'
import {configGeracaoIA,gerarPlanoIA,schemaPlanoIA} from './servico-geracao-ia.js'
import type {ModoGeracao} from './contrato-geracao-ia.js'
export async function registerGeracaoIARoutes(app:FastifyInstance){
 let inicio=0,usos=0,ocupado=false
 const erro={$ref:'ErrorResponse#'}
 app.post<{Body:{modo:ModoGeracao;pedido:string}}>('/api/v1/editor/geracao-ia',{schema:{tags:['Editor'],summary:'Gera proposta editável por IA (piloto administrativo)',security:secured,body:{type:'object',additionalProperties:false,required:['modo','pedido'],properties:{modo:{type:'string',enum:['componente','site']},pedido:{type:'string',minLength:10,maxLength:2000}}},response:{200:schemaPlanoIA,400:erro,401:erro,403:erro,429:erro,502:erro,503:erro}}},async(request,reply)=>{
  const sessao=await request.jwtVerify<DadosSessao>()
  if(sessao.papel!=='administradora')return reply.code(403).send({code:'FORBIDDEN',message:'Geração por IA disponível inicialmente apenas para administração.'})
  const config=configGeracaoIA()
  if(!config)return reply.code(503).send({code:'IA_DESATIVADA',message:'Geração por IA ainda não habilitada neste ambiente.'})
  if(request.body.pedido.trim().length<10)return reply.code(400).send({code:'PEDIDO_INVALIDO',message:'Descreva a criação em pelo menos 10 caracteres.'})
  const agora=Date.now()
  if(agora-inicio>=3600000){inicio=agora;usos=0}
  if(ocupado||usos>=5)return reply.code(429).send({code:'LIMITE_IA',message:'Limite do piloto atingido. Tente novamente mais tarde.'})
  ocupado=true;usos++
  try{return await gerarPlanoIA(request.body.modo,request.body.pedido.trim(),config)}
  catch{return reply.code(502).send({code:'IA_INDISPONIVEL',message:'Não foi possível gerar uma proposta válida. Nenhum conteúdo foi alterado.'})}
  finally{ocupado=false}
 })
}
