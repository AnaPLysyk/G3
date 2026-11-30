import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tudo do front mora em frontend/. O protótipo e seus módulos não são importados pelo React,
// então são copiados como estão para o dist (em desenvolvimento o Vite já os serve de frontend/).
const arquivosDoPrototipo = ['prototipo.html', 'portfolio-social.png', 'telas', 'compartilhado']

export default defineConfig({
  root: 'frontend',
  publicDir: false,
  build: { outDir: '../dist', emptyOutDir: true },
  plugins: [
    react(),
    {
      name: 'copiar-prototipo',
      closeBundle() {
        arquivosDoPrototipo.forEach((item) => cpSync(`frontend/${item}`, `dist/${item}`, { recursive: true }))
      },
    },
  ],
})
