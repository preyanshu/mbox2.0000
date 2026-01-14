import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { saveFilePlugin } from './vite-plugin-save-file'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), saveFilePlugin()],
  resolve: {
    alias: {
      'next/navigation': path.resolve(__dirname, './src/mocks/next-navigation.ts'),
      buffer: 'buffer',
      process: 'process/browser',
    },
  },
  define: {
    'global': 'globalThis',
    'process.env': {},
  },
  optimizeDeps: {
    include: ['@coral-xyz/anchor', '@solana/web3.js', '@solana/spl-token', 'buffer', 'process'],
    exclude: [],
  },
})
