export interface ConfigPassarela3D {
 modelos: string[]
 movimento: 'automatico'|'rolagem'
 velocidade: number
 altura: number
 fundo: string
 luz: string
}
export const LIMITE_GLB=12*1024*1024
// URLs nunca são buscadas pelo servidor. Não aceitar protocolos executáveis,
// referências de rede local explícitas ou credenciais na URL.
export function urlModelo3D(valor:unknown):string{
 if(typeof valor!=='string'||valor.length>2048)return ''
 const s=valor.trim()
 if(!s||/[\s"'<>\\]/.test(s))return ''
 if(/^\/(?!\/)[^?#]+\.glb$/i.test(s))return s
 try{
  const u=new URL(s)
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||!u.pathname.toLowerCase().endsWith('.glb'))return ''
  if(!/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(u.hostname)||/\.(?:local|localhost|internal|test)$/i.test(u.hostname))return ''
  return u.href
 }catch{return ''}
}
const numero=(v:unknown,min:number,max:number,padrao:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):padrao
const cor=(v:unknown,padrao:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:padrao
export function normalizarPassarela(v:Partial<ConfigPassarela3D>|null|undefined):ConfigPassarela3D{
 return {modelos:Array.isArray(v?.modelos)?v.modelos.slice(0,3).map(urlModelo3D):[],movimento:v?.movimento==='rolagem'?'rolagem':'automatico',velocidade:numero(v?.velocidade,20,160,75),altura:numero(v?.altura,320,1000,620),fundo:cor(v?.fundo,'#221a19'),luz:cor(v?.luz,'#f6d5a6')}
}
// O GLB deve ser autocontido; não permitir que o parser carregue URIs externas.
export function validarGlb(buffer:ArrayBuffer){
 if(buffer.byteLength<20||buffer.byteLength>LIMITE_GLB)throw Error('Arquivo GLB fora do limite de 12 MB.')
 const v=new DataView(buffer)
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==buffer.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('GLB 2.0 inválido.')
 const n=v.getUint32(12,true)
 if(n<2||n>buffer.byteLength-20||n%4!==0)throw Error('Cabeçalho GLB inválido.')
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)))
 if(!json||json.asset?.version!=='2.0'||!Array.isArray(json.nodes)||json.nodes.length>2000||!Array.isArray(json.meshes)||json.meshes.length>256)throw Error('Cena GLB inválida ou muito complexa.')
 if([...(json.buffers??[]),...(json.images??[])].some(o=>o.uri!==undefined))throw Error('Exporte o GLB com texturas e buffers incorporados.')
 if((json.images?.length??0)>32||(json.animations?.length??0)>64||(json.accessors??[]).some((a:{count:number})=>!Number.isSafeInteger(a.count)||a.count<0||a.count>500000))throw Error('Modelo acima dos limites de complexidade.')
 return json
}
export async function baixarGlb(url:string,signal:AbortSignal){
 const segura=urlModelo3D(url);if(!segura)throw Error('Endereço de modelo inválido.')
 const r=await fetch(segura,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
 if(!r.ok||!r.body)throw Error('Não foi possível carregar o GLB.')
 if(Number(r.headers.get('content-length'))>LIMITE_GLB)throw Error('GLB acima de 12 MB.')
 const leitor=r.body.getReader(),partes:Uint8Array[]=[];let tamanho=0
 try{for(;;){const {done,value}=await leitor.read();if(done)break;tamanho+=value.byteLength;if(tamanho>LIMITE_GLB)throw Error('GLB acima de 12 MB.');partes.push(value)}}finally{await leitor.cancel().catch(()=>{});leitor.releaseLock()}
 const bytes=new Uint8Array(tamanho);let offset=0;for(const parte of partes){bytes.set(parte,offset);offset+=parte.byteLength}
 validarGlb(bytes.buffer);return bytes.buffer
}
