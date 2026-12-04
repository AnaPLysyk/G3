import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import Fastify from 'fastify'
import jwt from '@fastify/jwt'
import {validarPlanoGerado} from '../../backend/editor/contrato-geracao-ia.ts'
import {configGeracaoIA,gerarPlanoIA} from '../../backend/editor/servico-geracao-ia.ts'
import {registerGeracaoIARoutes} from '../../backend/editor/controlador-geracao-ia.ts'
import {aplicarPlanoGerado} from '../../frontend/telas/editor/geracao-de-layout.ts'
const plano={titulo:'Proposta',corFundo:'#ffffff',corTexto:'#222222',corDestaque:'#005862',paginas:[{titulo:'Serviços',secoes:[{titulo:'Abertura',elementos:[{tipo:'titulo',titulo:'Título gerado',texto:'',itens:[]}]}]}]}
const base={nome:'Original',paginas:[{id:'p1',titulo:'Original',slug:'/',secoes:[{id:'s1',titulo:'Preservada',componentes:[]}]}],aparencia:{corDeFundo:'#000000'}}
test('contratos frontend e backend permanecem idênticos',()=>assert.equal(readFileSync(new URL('../../backend/editor/contrato-geracao-ia.ts',import.meta.url),'utf8').replace(/\r/g,''),readFileSync(new URL('../../frontend/telas/editor/contrato-geracao-ia.ts',import.meta.url),'utf8').replace(/\r/g,'')))
test('valida proposta e rejeita tipos e propriedades arbitrárias',()=>{
 assert.ok(validarPlanoGerado(plano,'componente'))
 const ruim=structuredClone(plano);ruim.paginas[0].secoes[0].elementos[0].tipo='script'
 assert.equal(validarPlanoGerado(ruim,'site'),false)
 assert.equal(validarPlanoGerado({...plano,url:'https://example.com'},'site'),false)
})
test('provedor desativado por padrão; chamada estruturada não armazena resposta',async()=>{
 assert.equal(configGeracaoIA({OPENAI_API_KEY:'teste',PRUMO_IA_MODELO:'teste'}),null)
 const result=await gerarPlanoIA('site','Criar uma página de teste',{chave:'fake',modelo:'fake'},async(url,req)=>{
 assert.equal(url,'https://api.openai.com/v1/responses')
 const body=JSON.parse(req.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true)
 return new Response(JSON.stringify({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(plano)}]}]}))
 })
 assert.deepEqual(result,plano)
 await assert.rejects(gerarPlanoIA('site','teste',{chave:'fake',modelo:'fake'},async()=>new Response('{}')))
})
test('rota exige autenticação, papel administrativo e ativação explícita',async()=>{
 const app=Fastify();await app.register(jwt,{secret:'teste-segredo-local'})
 app.addSchema({$id:'ErrorResponse',type:'object',properties:{code:{type:'string'},message:{type:'string'}}})
 await registerGeracaoIARoutes(app)
 const anterior=process.env.PRUMO_IA_GERACAO_ATIVA;process.env.PRUMO_IA_GERACAO_ATIVA='false'
 try{
 const enviar=(papel)=>app.inject({method:'POST',url:'/api/v1/editor/geracao-ia',headers:papel?{authorization:'Bearer '+app.jwt.sign({papel})}:{},payload:{modo:'site',pedido:'Crie uma página de teste'}})
 assert.equal((await enviar()).statusCode,401)
 assert.equal((await enviar('usuario')).statusCode,403)
 assert.equal((await enviar('administradora')).statusCode,503)
 }finally{if(anterior===undefined)delete process.env.PRUMO_IA_GERACAO_ATIVA;else process.env.PRUMO_IA_GERACAO_ATIVA=anterior;await app.close()}
})
test('aplicação preserva páginas, aparência e conteúdo anterior; gera IDs próprios',()=>{
 const r=aplicarPlanoGerado(base,plano,'site','p1')
 assert.equal(r.site.paginas.length,2);assert.deepEqual(r.site.paginas[0],base.paginas[0]);assert.equal(r.site.aparencia,base.aparencia)
 const c=aplicarPlanoGerado(base,plano,'componente','p1','s1')
 assert.equal(c.site.paginas[0].secoes[0].componentes[0].titulo,'Título gerado')
 assert.equal(base.paginas[0].secoes[0].componentes.length,0)
 assert.ok(aplicarPlanoGerado({...base,paginas:Array(50).fill(base.paginas[0])},plano,'site','p1').erro)
})
