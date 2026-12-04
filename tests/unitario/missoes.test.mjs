import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lerMissoes,concluirMissao,progressoMissoes} from '../../frontend/compartilhado/missoes.ts'
test('missões válidas preservam índices e rejeitam pontuação inválida',()=>{
 const m=lerMissoes(['Explorar | 100','Inválido | -1','Criar | 250','X | 1001','  | 80','X | 3.5','X | 1e2','X |'])
 assert.deepEqual(m,[{id:0,titulo:'Explorar',pontos:100},{id:2,titulo:'Criar',pontos:250}])
 assert.equal(lerMissoes(Array(101).fill('A | 1')).length,100)
})
test('uma missão concede pontos apenas uma vez e ids desconhecidos não pontuam',()=>{
 const m=lerMissoes(['Explorar | 100','Criar | 250'])
 const feitas=concluirMissao(m,[],0)
 assert.strictEqual(concluirMissao(m,feitas,0),feitas)
 assert.strictEqual(concluirMissao(m,feitas,99),feitas)
 assert.deepEqual(progressoMissoes(m,[0,0,99]),{pontos:100,maximo:350,feitas:1,total:2,conquista:false})
})
test('conquista exige todas as missões e não existe para lista vazia',()=>{
 const m=lerMissoes(['A | 10','B | 20'])
 const feitas=concluirMissao(m,concluirMissao(m,[],0),1)
 assert.deepEqual(progressoMissoes(m,feitas),{pontos:30,maximo:30,feitas:2,total:2,conquista:true})
 assert.equal(progressoMissoes(m,[]).conquista,false)
 assert.equal(progressoMissoes([],[]).conquista,false)
})

test('editar título da jornada funcional preserva as missões configuradas',async()=>{
 const {criarComponente,atualizarConteudoDoComponente}=await import('../../frontend/compartilhado/modelo-site.ts')
 const inicial=criarComponente('missoes')
 assert.equal(inicial.exemplo,false)
 const editado=atualizarConteudoDoComponente(inicial,{titulo:'Nova jornada'})
 assert.deepEqual(editado.itens,inicial.itens)
 assert.equal(progressoMissoes(lerMissoes(editado.itens),[0,1,2]).pontos,500)
})
