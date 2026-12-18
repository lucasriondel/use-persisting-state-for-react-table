import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.E2E_PORT ?? 3000),
    strictPort: true,
    host: true
  },
  root: './e2e/test-app',
  build: {
    outDir: '../../dist-e2e',
  }
})