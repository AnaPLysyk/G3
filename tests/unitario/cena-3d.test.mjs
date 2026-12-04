import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FORMAS_3D,normalizarCena3D} from '../../frontend/compartilhado/cena-3d.ts'
import {criarComponente,TIPOS_DE_COMPONENTE} from '../../frontend/compartilhado/modelo-site.ts'
test('cena 3D possui padrão válido e limites de recursos',()=>{
 const c=normalizarCena3D({forma:'desconhecida',cor:'javascript:',quantidade:100,metal:-1,distancia:Infinity,interativo:false})
 assert.equal(c.forma,'cubo');assert.equal(c.cor,'#005862');assert.equal(c.quantidade,5);assert.equal(c.metal,0);assert.equal(c.distancia,6);assert.equal(c.interativo,false)
 for(const forma of FORMAS_3D)assert.equal(normalizarCena3D({forma}).forma,forma)
 const novo=criarComponente('cena-3d');assert.equal(novo.exemplo,false);assert.deepEqual(novo.cena3d,normalizarCena3D(undefined));assert.ok(TIPOS_DE_COMPONENTE.includes(novo.tipo))
})
