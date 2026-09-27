import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      // dev 下剥离 CSP meta：HMR/react-refresh 需要内联脚本与 eval；
      // 生产构建保留完整 CSP
      name: 'strip-csp-in-dev',
      apply: 'serve',
      transformIndexHtml(html) {
        return html.replace(/<meta http-equiv="Content-Security-Policy"[\s\S]*?\/>/, '<!-- CSP disabled in dev -->');
      },
    },
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react-dom') || id.includes('react-router')) return 'vendor-react';
            if (id.includes('@mui')) return 'vendor-mui';
            if (id.includes('three') || id.includes('@react-three')) return 'vendor-three';
            if (id.includes('gsap') || id.includes('@gsap')) return 'vendor-gsap';
            if (id.includes('@tanstack')) return 'vendor-query';
          }
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
})
