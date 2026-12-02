import { test } from '@playwright/test'
import fs from 'node:fs'
const D = 'C:/Users/DELL/AppData/Local/Temp/claude/d043dd2b0e556e5d/7307b7ea-a5bd-4b3c-b91a-3e8ddb2d683a/scratchpad/'
test('conv', async ({ page }) => {
  await page.goto('about:blank')
  for (const [nome, larg] of [['login-qa', 1280], ['login-g3', 1280], ['cardapio', 1280]] as const) {
    const png = fs.readFileSync(D + nome + '.png').toString('base64')
    const webp = await page.evaluate(async ([b64, w]) => {
      const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
      const c = document.createElement('canvas'); c.width = w; c.height = Math.round(img.naturalHeight * w / img.naturalWidth)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      return c.toDataURL('image/webp', 0.8)
    }, [png, larg] as const)
    fs.writeFileSync(D + nome + '.webp.txt', webp)
    console.log(nome, webp.length, webp.slice(0, 30))
  }
})
