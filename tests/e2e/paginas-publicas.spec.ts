import { expect, test } from '@playwright/test'

// Dado alguém sem conta, quando abre documentação, planos, termos e privacidade, então lê sem precisar entrar.
for (const viewport of [{width:1280,height:600},{width:390,height:640}]) {
  test('links publicos e rolagem '+viewport.width,async({page})=>{
    await page.setViewportSize(viewport)
    for(const [nome,rota] of [['Como funciona','documentacao'],['Planos','planos'],['Termos','termos'],['Privacidade','privacidade']]){
      await page.goto('/')
      await page.locator('.inicio-credito').getByRole('link',{name:nome,exact:true}).click()
      await expect(page).toHaveURL(new RegExp('/'+rota+'$'))
      const pagina=page.locator('.institucional')
      await expect(pagina).toBeVisible()
      await expect.poll(()=>pagina.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
      const temRolagem=await pagina.evaluate(el=>el.scrollHeight>el.clientHeight+1)
      if(temRolagem){
        await pagina.focus()
        await page.keyboard.press('End')
        await expect.poll(()=>pagina.evaluate(el=>Math.abs(el.scrollHeight-el.clientHeight-el.scrollTop))).toBeLessThanOrEqual(2)
      }else{
        expect(rota).toBe('planos')
      }
      await expect(pagina.locator('.institucional__rodape')).toBeInViewport()
    }
  })
}

test('documentação pública explica a ferramenta e fica acessível pelo login', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Entender como funciona' }).click()
  await expect(page).toHaveURL(/\/documentacao$/)
  await expect(page.getByRole('heading', { name: 'Entenda o Prumo' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Do cadastro ao site publicado' })).toBeVisible()
  await expect(page.getByText('Rascunho e publicação são separados')).toBeVisible()
  await expect(page.getByText(/token|JWT_SECRET|DATABASE_URL/i)).toHaveCount(0)
})

test('a página de planos mostra só planos pagos disponíveis, sem login', async ({ page, request }) => {
  const resposta = await request.get('/api/v1/planos')
  expect(resposta.status()).toBe(200)
  const planos = await resposta.json() as Array<{ valorCentavos: number; disponivel: boolean }>
  expect(planos.every((plano) => plano.disponivel && plano.valorCentavos > 0)).toBe(true)

  await page.goto('/planos')
  await expect(page.getByRole('heading', { name: 'Planos e preços' })).toBeVisible()
  await expect(page.locator('.institucional__plano')).toHaveCount(planos.length)
  await expect(page.getByRole('link', { name: 'Termos de uso' }).first()).toBeVisible()
})

test('termos e privacidade abrem sem login e ficam ligados na tela inicial', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Termos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Termos de uso' })).toBeVisible()
  await page.getByRole('link', { name: 'Política de privacidade' }).click()
  await expect(page.getByRole('heading', { name: 'Política de privacidade' })).toBeVisible()
})
