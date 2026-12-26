import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base relatif supaya bisa ditaruh di hosting statis mana pun
export default defineConfig({ plugins: [react()], base: './' })
