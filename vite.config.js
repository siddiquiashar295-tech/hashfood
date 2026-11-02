import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:demo` makes one self-contained HTML file that runs in demo mode
// (no Firebase, data kept in the browser). `npm run build` is the real Vercel build.
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'demo' ? [viteSingleFile()] : [])],
  define: {
    __DEMO__: JSON.stringify(mode === 'demo'),
  },
}))
