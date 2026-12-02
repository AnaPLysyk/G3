import { defineConfig } from '@playwright/test'
export default defineConfig({ testDir: '.', testMatch: 'p.spec.ts', timeout: 60000 })
