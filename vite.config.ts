import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/rive-menu-demo/',
  build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'rive', test: /@rive-app/ }] } } } },
  plugins: [react()],
})
