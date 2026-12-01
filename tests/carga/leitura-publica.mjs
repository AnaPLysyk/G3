// Teste de carga da parte que muita gente vai usar ao mesmo tempo: quem VISITA sites publicados.
// Sem dependência nova: usa fetch do Node. Uso:
//   npm run test:carga                       (sobe a API local em memória e mede)
//   BASE_URL=https://g3-api-hml.onrender.com npm run test:carga   (mede um ambiente já no ar)
// Variáveis: DURACAO_S (padrão 8 por etapa), CONCORRENCIAS (padrão 10,50,150),
//            LIMITE_P95_MS (padrão 400), LIMITE_ERROS (padrão 0.01 = 1%).
import { spawn } from 'node:child_process'
import { setTimeout as esperar } from 'node:timers/promises'

const duracaoMs = Number(process.env.DURACAO_S ?? 8) * 1000
const concorrencias = (process.env.CONCORRENCIAS ?? '10,50,150').split(',').map(Number)
const limiteP95 = Number(process.env.LIMITE_P95_MS ?? 400)
const limiteErros = Number(process.env.LIMITE_ERROS ?? 0.01)

let base = process.env.BASE_URL
let servidor
if (!base) {
  const porta = 3399
  base = `http://127.0.0.1:${porta}`
  servidor = spawn(process.execPath, ['dist-server/compartilhado/servidor.js'], {
    env: {
      ...process.env, API_HOST: '127.0.0.1', API_PORT: String(porta),
      ADMIN_EMAIL: 'admin-carga@teste.local', ADMIN_PASSWORD: 'senha-da-admin-da-carga',
      JWT_SECRET: 'segredo-da-carga-com-mais-de-trinta-e-dois-caracteres',
      AUTH_LIMITE_TENTATIVAS: '1000', LOG_LEVEL: 'silent',
    },
    stdio: 'ignore',
  })
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    try { if ((await fetch(`${base}/api/v1/health`)).ok) break } catch {}
    await esperar(200)
  }
}

// Cada cenário é uma rota que um visitante acessa. O site da Ana sempre existe e está publicado.
const cenarios = [
  { nome: 'API: ler site publicado', caminho: '/api/v1/portfolios/ana', tipo: 'json' },
  { nome: 'API: lista de exemplos', caminho: '/api/v1/exemplos', tipo: 'json' },
  { nome: 'Página: abrir /p/ana (casca do site)', caminho: '/p/ana', tipo: 'html' },
  { nome: 'Página: abrir /exemplos', caminho: '/exemplos', tipo: 'html' },
  { nome: 'API: health', caminho: '/api/v1/health', tipo: 'json' },
]

const percentil = (ordenado, p) => ordenado[Math.min(ordenado.length - 1, Math.floor(ordenado.length * p))] ?? 0

async function medir(cenario, concorrencia) {
  const latencias = []
  let erros = 0
  const fim = Date.now() + duracaoMs
  async function trabalhador() {
    while (Date.now() < fim) {
      const inicio = performance.now()
      try {
        const resposta = await fetch(base + cenario.caminho)
        await resposta.arrayBuffer()
        if (!resposta.ok) erros++
      } catch {
        erros++
      }
      latencias.push(performance.now() - inicio)
    }
  }
  const comeco = Date.now()
  await Promise.all(Array.from({ length: concorrencia }, trabalhador))
  const segundos = (Date.now() - comeco) / 1000
  latencias.sort((a, b) => a - b)
  return {
    requisicoes: latencias.length,
    porSegundo: Math.round(latencias.length / segundos),
    p50: Math.round(percentil(latencias, 0.5)),
    p95: Math.round(percentil(latencias, 0.95)),
    p99: Math.round(percentil(latencias, 0.99)),
    taxaDeErro: latencias.length ? erros / latencias.length : 1,
  }
}

console.log(`Alvo: ${base} | ${duracaoMs / 1000}s por etapa | limites: p95 <= ${limiteP95}ms, erros <= ${limiteErros * 100}%\n`)
let reprovou = false
for (const cenario of cenarios) {
  console.log(cenario.nome)
  for (const concorrencia of concorrencias) {
    const r = await medir(cenario, concorrencia)
    const ok = r.p95 <= limiteP95 && r.taxaDeErro <= limiteErros
    if (!ok) reprovou = true
    console.log(
      `  ${String(concorrencia).padStart(4)} simultâneos  ${String(r.porSegundo).padStart(6)} req/s  p50 ${String(r.p50).padStart(4)}ms  p95 ${String(r.p95).padStart(4)}ms  p99 ${String(r.p99).padStart(4)}ms  erros ${(r.taxaDeErro * 100).toFixed(2)}%  ${ok ? 'OK' : 'ACIMA DO LIMITE'}`,
    )
  }
}

servidor?.kill()
console.log(reprovou ? '\nCARGA_REPROVADA' : '\nCARGA_OK')
process.exit(reprovou ? 1 : 0)
