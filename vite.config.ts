import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': { target: 'http://127.0.0.1:4397', changeOrigin: false } },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1100,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'graphics', test: /[\\/]src[\\/]inspiration[\\/](glyphs|legal)\.ts$/ },
            { name: 'editorial', test: /[\\/]src[\\/]inspiration[\\/]editorialCatalog\.ts$/ },
            { name: 'calendar', test: /[\\/]node_modules[\\/]lunar-typescript[\\/]/ },
            // A new layout can ship without invalidating the cached editor engine.
            { name: 'editor', test: /[\\/]node_modules[\\/](@tiptap|prosemirror-[^\\/]+)[\\/]/ },
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
          ],
        },
      },
    },
  },
})
