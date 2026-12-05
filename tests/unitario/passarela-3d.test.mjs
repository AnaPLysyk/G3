import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizarPassarela,urlModelo3D,validarGlb,LIMITE_GLB} from '../../frontend/compartilhado/passarela-3d.ts'
import {normalizarCena3D} from '../../frontend/compartilhado/cena-3d.ts'
function glb(json){const s=Buffer.from(JSON.stringify(json));const n=Math.ceil(s.length/4)*4;const b=Buffer.alloc(20+n,32);b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(b.length,8);b.writeUInt32LE(n,12);b.writeUInt32LE(0x4e4f534a,16);s.copy(b,20);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
const base={asset:{version:'2.0'},nodes:[{}],meshes:[{}],accessors:[{count:3}]}
test('passarela preserva configuração de movimento e limita modelos e dimensões',()=>{
 const c=normalizarPassarela({modelos:['https://example.com/look.glb','javascript:alert(1)','/modelo.glb','/extra.glb'],movimento:'rolagem',velocidade:1000,altura:1,fundo:'javascript:'})
 assert.deepEqual(c.modelos,['https://example.com/look.glb','','/modelo.glb'])
 assert.equal(c.movimento,'rolagem');assert.equal(c.velocidade,160);assert.equal(c.altura,320);assert.equal(c.fundo,'#221a19')
 assert.deepEqual(normalizarCena3D({passarela:c}).passarela,c);assert.equal(normalizarCena3D(undefined).passarela,undefined)
})
test('endereços GLB não permitem protocolos perigosos, rede privada explícita ou credenciais',()=>{
 for(const v of ['javascript:x','data:model/gltf-binary;base64,x','//example.com/a.glb','http://example.com/a.glb','https://u:p@example.com/a.glb','https://127.0.0.1/a.glb','https://localhost/a.glb','https://example.com:444/a.glb','https://example.com/a.png','https://a.internal/a.glb','https://example.com/a.glb#x'])assert.equal(urlModelo3D(v),'',v)
 assert.equal(urlModelo3D('https://example.com/a.glb?v=2'),'https://example.com/a.glb?v=2')
})
test('GLB aceita estrutura autocontida e rejeita dados externos, tamanho e complexidade',()=>{
 assert.deepEqual(validarGlb(glb(base)),base)
 for(const v of [{...base,images:[{uri:'https://example.com/t.png'}]},{...base,buffers:[{uri:'external.bin'}]},{...base,accessors:[{count:500001}]},{...base,nodes:Array.from({length:2001},()=>({}))}])assert.throws(()=>validarGlb(glb(v)))
 assert.throws(()=>validarGlb(new ArrayBuffer(19)));assert.throws(()=>validarGlb(new ArrayBuffer(LIMITE_GLB+1)))
 const adulterado=glb(base);new DataView(adulterado).setUint32(8,0,true);assert.throws(()=>validarGlb(adulterado))
})
