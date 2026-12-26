import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { devApi } from './server/dev.ts'

export default defineConfig({ plugins: [react(), devApi()] })
