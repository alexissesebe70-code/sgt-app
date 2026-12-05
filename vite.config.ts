import { defineConfig } from 'vite'
import pages from '@hono/vite-cloudflare-pages'
import fs from 'node:fs'
import path from 'node:path'

/* Le Worker ne doit traiter que l'API : les pages HTML, le CSS, les
   images et les scripts sont servis directement par la plateforme.
   Sans cela, le Worker répond aussi sur « / » et casse l'accueil. */
function routesApiSeulement() {
  return {
    name: 'sgt-routes-json',
    enforce: 'post' as const,
    closeBundle() {
      const cible = path.resolve(process.cwd(), 'dist/_routes.json')
      fs.writeFileSync(
        cible,
        JSON.stringify(
          { version: 1, include: ['/api/*', '/tables/*'], exclude: [] },
          null,
          2
        ) + '\n'
      )
      console.log('✓ dist/_routes.json — API uniquement')
    }
  }
}

export default defineConfig({
  plugins: [pages(), routesApiSeulement()],
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
