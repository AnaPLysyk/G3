import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { criarSiteGunzelBarber, SERVICOS_GUNZEL, AGENDA_GUNZEL } from '../../frontend/telas/editor/modelo-gunzel-barber.ts'
import { obterSite, TIPOS_DE_COMPONENTE } from '../../frontend/compartilhado/modelo-site.ts'
import { camposDoComponente } from '../../frontend/telas/editor/catalogo-de-componentes.ts'

test('Gunzel preserva os 23 serviços, valores e durações públicos', () => {
  const site = criarSiteGunzelBarber()
  const elementos = site.paginas[0].secoes.flatMap(s=>s.componentes)
  const catalogo = elementos.find(c=>c.tipo==='catalogo')
  assert.equal(catalogo.itens.length,23)
  assert.deepEqual(catalogo.itens,[...SERVICOS_GUNZEL])
  assert.equal(new Set(catalogo.itens.map(s=>s.split('|')[0].trim())).size,23)
  assert.ok(catalogo.itens.every(s=>/\d+ min$/.test(s)))
  assert.ok(catalogo.itens.includes('Corte Degradê + Sobrancelha | Consultar | 45 min'))
  assert.deepEqual(elementos.find(c=>c.tipo==='equipe').itens.map(s=>s.split('|')[0].trim()),['Gustavo','Jonathan','Yuri'])
  assert.ok(elementos.every(c=>TIPOS_DE_COMPONENTE.includes(c.tipo)))
  assert.equal(site.chamada.link,AGENDA_GUNZEL)
  assert.equal(elementos.find(c=>c.tipo==='mapa').subtitulo,'Horário não informado')
  assert.match(site.rodape.direita,/não oficial/)
})
test('modelo Gunzel é selecionável e editável sem alterar outros modelos', () => {
  const site = criarSiteGunzelBarber()
  const painel = readFileSync(new URL('../../frontend/telas/editor/PainelDeConteudo.tsx',import.meta.url),'utf8')
  assert.match(painel,/onClick=\{aplicarModeloGunzelBarber\}/)
  assert.ok(camposDoComponente('catalogo','servicos').some(c=>c.chave==='itens'))
  assert.ok(camposDoComponente('equipe','servicos').some(c=>c.chave==='itens'))
  const catalogo = site.paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.tipo==='catalogo')
  catalogo.itens[0]='Novo serviço | R$ 90,00 | 45 min'
  const recuperado = obterSite(JSON.parse(JSON.stringify(site)),undefined)
  assert.equal(recuperado.paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.id===catalogo.id).itens[0],catalogo.itens[0])
  assert.equal(criarSiteGunzelBarber().paginas[0].secoes.flatMap(s=>s.componentes).find(c=>c.tipo==='catalogo').itens[0],SERVICOS_GUNZEL[0])
})
