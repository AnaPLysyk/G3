import assert from 'node:assert/strict'
import test from 'node:test'
import { FRAGMENTOS_PADRAO, normalizarFragmentos } from '../../frontend/compartilhado/fragmentos-metalicos.ts'

test('dado um site sem configuração, os fragmentos ficam desligados', () => {
  assert.equal(normalizarFragmentos(undefined).ativo, false)
  assert.equal(normalizarFragmentos(null).comportamento, 'repulsao')
})

test('dado valores fora do limite, a configuração é corrigida', () => {
  const c = normalizarFragmentos({ ativo: true, quantidade: 9999, raio: 1, forca: -5, cor: 'url(x)', comportamento: 'explodir' })
  assert.equal(c.ativo, true)
  assert.equal(c.quantidade, 200)
  assert.equal(c.raio, 40)
  assert.equal(c.forca, 0)
  assert.equal(c.cor, FRAGMENTOS_PADRAO.cor)
  assert.equal(c.comportamento, 'repulsao')
})

test('o tamanho máximo nunca fica menor que o mínimo', () => {
  const c = normalizarFragmentos({ tamanhoMinimo: 30, tamanhoMaximo: 6 })
  assert.ok(c.tamanhoMaximo > c.tamanhoMinimo)
})

test('proteger conteúdo vem ligado por padrão', () => {
  assert.equal(normalizarFragmentos({}).protegerConteudo, true)
  assert.equal(normalizarFragmentos({ protegerConteudo: false }).protegerConteudo, false)
})
