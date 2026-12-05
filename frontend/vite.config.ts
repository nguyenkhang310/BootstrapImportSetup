/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The seed folder is served as static files, so `image: "images/x.jpg"`
// from seed-products.json resolves to `/images/x.jpg`, the same path the
// future backend will serve.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: '../seed',
  server: {
    port: process.env.FIGMA ? Number(process.env.PORT) : 5173,
  },
  test: {
    environment: 'node',
  },
})
