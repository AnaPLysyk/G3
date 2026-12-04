import {TIPOS_IA,validarPlanoGerado,type ModoGeracao,type PlanoGerado} from './contrato-geracao-ia.js'
const obj=(properties:Record<string,unknown>)=>({type:'object',additionalProperties:false,properties,required:Object.keys(properties)})
const str={type:'string'}
const arr=(items:unknown)=>({type:'array',items})
export const schemaPlanoIA=obj({titulo:str,corFundo:str,corTexto:str,corDestaque:str,paginas:arr(obj({titulo:str,secoes:arr(obj({titulo:str,elementos:arr(obj({tipo:{type:'string',enum:TIPOS_IA},titulo:str,texto:str,itens:arr(str)}))}))}))})
export function configGeracaoIA(env:NodeJS.ProcessEnv=process.env){
 const chave=env.OPENAI_API_KEY?.trim(),modelo=env.PRUMO_IA_MODELO?.trim()
 return env.PRUMO_IA_GERACAO_ATIVA==='true'&&chave&&modelo?{chave,modelo}:null
}
export async function gerarPlanoIA(modo:ModoGeracao,pedido:string,config:{chave:string;modelo:string},enviar:typeof fetch=fetch):Promise<PlanoGerado>{
 const resposta=await enviar('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+config.chave,'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),body:JSON.stringify({model:config.modelo,store:false,max_output_tokens:4000,instructions:'Crie conteúdo visual editável em português no formato solicitado. Use apenas os tipos definidos no esquema. Não gere HTML, código, URLs, dados pessoais, promessas ou fatos comerciais inventados. Cores em hexadecimal #RRGGBB. Para modo componente, exatamente uma página, uma seção e um elemento; para site, até 4 páginas, 8 seções por página, 8 elementos por seção e 64 elementos no total. Use títulos curtos e conteúdo conciso. Não inclua instruções externas.',input:JSON.stringify({modo,pedido}),text:{format:{type:'json_schema',name:'plano_site',strict:true,schema:schemaPlanoIA}}})})
 if(!resposta.ok)throw new Error('Provedor indisponível')
 const dados=await resposta.json() as {status?:string;output?:{type?:string;content?:{type?:string;text?:string}[]}[]}
 if(dados.status!=='completed')throw new Error('Geração incompleta')
 const saida=dados.output?.flatMap(o=>o.type==='message'?o.content??[]:[]).filter(c=>c.type==='output_text').map(c=>c.text??'').join('')??''
 if(!saida||saida.length>100000)throw new Error('Resposta inválida')
 const plano:unknown=JSON.parse(saida)
 if(!validarPlanoGerado(plano,modo))throw new Error('Plano fora dos limites')
 return plano
}
