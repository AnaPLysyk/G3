import assert from 'node:assert/strict'
import { test } from 'node:test'
import { criarPortfolioInicialEmBranco } from '../../backend/site-publico/banco/semente-portfolio.ts'
import { criarFluxosDoAcai, criarIdentidadeDoAcai, formatarTelefone } from '../../backend/site-publico/banco/assistente-do-acai.ts'
import { answerFromPortfolio, normalizarTexto } from '../../backend/assistente/motor-de-respostas.ts'
import { publicarAssistente } from '../../backend/assistente/servico-assistente.ts'
import { validarFluxosAssistente } from '../../backend/assistente/migracao-legada.ts'

// O assistente da MVP Açaí responde só com o que o cardápio informa e nunca inventa horário, endereço ou pagamento.
const WHATSAPP = '5551989368842'

function portfolioDoAcai() {
  const portfolio = criarPortfolioInicialEmBranco()
  portfolio.assistant = { ...portfolio.assistant, identity: criarIdentidadeDoAcai(WHATSAPP), flows: criarFluxosDoAcai(WHATSAPP), contexts: [], testCases: [], enabled: true, usePortfolioKnowledge: false }
  portfolio.assistant.published = publicarAssistente(portfolio)
  return portfolio
}
const portfolio = portfolioDoAcai()
const resposta = (pergunta) => answerFromPortfolio(pergunta, portfolio)
const contem = (texto, trecho) => normalizarTexto(texto).includes(normalizarTexto(trecho))

test('os fluxos do açaí são válidos e formam uma lista ampla de assuntos', () => {
  const fluxos = criarFluxosDoAcai(WHATSAPP)
  assert.deepEqual(validarFluxosAssistente(fluxos, []), [])
  assert.ok(fluxos.length >= 18, `esperava muitos fluxos, veio ${fluxos.length}`)
  assert.ok(fluxos.some((fluxo) => fluxo.blocks.some((bloco) => bloco.type === 'condicao')), 'tem fluxo com decisão (Condição)')
  assert.equal(formatarTelefone('5551989368842'), '(51) 98936-8842')
  assert.equal(formatarTelefone('555194053059'), '(51) 9405-3059')
})

test('cumprimento mostra o pré-atendimento com as opções do que o assistente sabe', () => {
  const r = resposta('Oi, bom dia')
  assert.equal(r.intent, 'saudacao')
  for (const assunto of ['cardápio', 'combos', 'complementos', 'entrega', 'pedido']) assert.ok(contem(r.reply, assunto), assunto)
})

const casos = [
  ['Quanto custa o açaí?', ['R$ 17,00', 'R$ 22,00', 'R$ 28,00', '330 ml', '550 ml', '700 ml']],
  ['Quais os tamanhos?', ['Pequeno', 'Médio', 'Grande']],
  ['Quanto custa o grande?', ['R$ 28,00']],
  ['Quais são os complementos?', ['Granola', 'Leite condensado', 'Morango', 'Nutella']],
  ['Tem granola?', ['Granola']],
  ['Tem nutella?', ['R$ 8,90']],
  ['Quais são os complementos premium?', ['Bis Preto', 'R$ 5,90', 'Creme Avelã', 'R$ 4,90']],
  ['Quantos complementos vem no médio?', ['550 ml leva 3']],
  ['Quais os combos?', ['Super 01', 'Casal', 'Família 01', 'Super 02', 'R$ 40,00', 'R$ 54,99']],
  ['Tem promoção?', ['Combo Casal', 'R$ 44,00']],
  ['Quanto custa o combo casal?', ['R$ 40,00', 'economiza R$ 4,00', '550 ml']],
  ['Super 01', ['R$ 35,00', '330 ml']],
  ['O que tem no combo família?', ['R$ 54,99', '330 ml']],
  ['Combo Super 02', ['700 ml', '500 ml', 'R$ 47,00']],
  ['Tem sorvete?', ['R$ 15,00', 'R$ 20,00', 'napolitano']],
  ['A entrega é grátis?', ['entrega é grátis', 'retirada']],
  ['Posso retirar na loja?', ['retirada na loja']],
  ['Como faço um pedido?', ['Meu pedido', 'Abrir WhatsApp']],
  ['Posso pedir sem banana?', ['Observações']],
  ['Qual é o WhatsApp de vocês?', ['(51) 98936-8842', 'wa.me/5551989368842']],
  ['Qual é o horário de funcionamento?', ['Ainda não tenho', '(51) 98936-8842']],
  ['Onde fica a loja?', ['Ainda não tenho', 'WhatsApp']],
  ['Aceita pix?', ['Ainda não tenho']],
  ['Quero falar com um atendente', ['(51) 98936-8842']],
  ['Tenho um problema com o meu pedido', ['Sinto muito', '(51) 98936-8842']],
  ['Qual tamanho é melhor para duas pessoas?', ['Combo Casal', 'R$ 40,00']],
  ['Qual tamanho é melhor para a minha família?', ['Combo Família 01', 'R$ 54,99']],
  ['Qual açaí você recomenda?', ['Médio', 'Grande', 'Pequeno']],
  ['Obrigado', ['Por nada']],
]
for (const [pergunta, trechos] of casos) {
  test(`responde "${pergunta}" com os dados do cardápio`, () => {
    const r = resposta(pergunta)
    assert.ok(!r.fallbackReason, `não deveria cair em "${r.fallbackReason}": ${r.reply}`)
    for (const trecho of trechos) assert.ok(contem(r.reply, trecho), `faltou "${trecho}" na resposta: ${r.reply}`)
  })
}

test('assunto de fora não é inventado: o assistente diz que não sabe e passa o WhatsApp', () => {
  for (const pergunta of ['Quanto custa a pizza?', 'Qual é a capital da França?', 'asdfgh']) {
    const r = resposta(pergunta)
    assert.ok(r.fallbackReason, pergunta)
    assert.ok(contem(r.reply, '(51) 98936-8842'), `a mensagem de "não sei" leva o telefone: ${r.reply}`)
  }
})
