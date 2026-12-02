import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    target: 'esnext',
    wasm: true,
    rollupOptions: {
      output: {
        manualChunks: {
          qemu: ['src/core/qemu.js'],
          storage: ['src/storage/index.js'],
          input: ['src/input/index.js'],
          swap: ['src/swap/index.js']
        }
      }
    }
  },
  server: {
    port: 8080,
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin'
    }
  },
  optimizeDeps: {
    exclude: ['@qemu/wasm']
  },
  worker: {
    format: 'es'
  }
});