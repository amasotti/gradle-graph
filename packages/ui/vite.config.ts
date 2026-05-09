import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: {
      '/api': 'http://localhost:7777',
    },
  },
  test: {
    environment: 'happy-dom',
    passWithNoTests: true,
  },
})
