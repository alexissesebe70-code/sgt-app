import { defineConfig } from 'vite'
import pages from '@hono/vite-cloudflare-pages'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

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

/* =========================================================
   Versionnement des assets (js/ et css/)
   ---------------------------------------------------------
   Cloudflare Pages sert les .js et .css avec « max-age=14400 » :
   le navigateur garde l'ancienne version pendant 4 heures, même
   après un déploiement. Les pages HTML, elles, ne sont jamais
   mises en cache (max-age=0) — elles sont donc toujours à jour.

   On appose donc sur chaque référence d'asset un ?v=<empreinte>
   calculée à partir du contenu du fichier. Quand un fichier
   change, son empreinte change, l'URL change, et le navigateur
   récupère immédiatement la nouvelle version. Les fichiers
   inchangés gardent la même URL et restent en cache.
   ========================================================= */
function versionnerAssets() {
  return {
    name: 'sgt-version-assets',
    enforce: 'post' as const,
    closeBundle() {
      const racine = path.resolve(process.cwd(), 'dist')
      const empreintes = new Map<string, string>()

      const empreinte = (rel: string) => {
        if (empreintes.has(rel)) return empreintes.get(rel)!
        const abs = path.join(racine, rel)
        let h = ''
        try {
          h = crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('hex').slice(0, 10)
        } catch {
          h = ''
        }
        empreintes.set(rel, h)
        return h
      }

      /* Toutes les pages HTML du site */
      const pages = fs.readdirSync(racine).filter(f => f.endsWith('.html'))
      let remplacements = 0

      for (const page of pages) {
        const abs = path.join(racine, page)
        const avant = fs.readFileSync(abs, 'utf8')

        /* src="js/x.js" · href="css/x.css" — on ignore les URL externes
           (http, //, data:) et les fichiers déjà versionnés. */
        const apres = avant.replace(
          /(\b(?:src|href)=")((?:\.\/)?(?:js|css)\/[^"?#]+?\.(?:js|css))(")/g,
          (tout, p1: string, rel: string, p3: string) => {
            const propre = rel.replace(/^\.\//, '')
            const h = empreinte(propre)
            if (!h) return tout
            remplacements++
            return `${p1}${rel}?v=${h}${p3}`
          }
        )

        if (apres !== avant) fs.writeFileSync(abs, apres)
      }

      console.log(`✓ assets versionnés — ${remplacements} référence(s) sur ${pages.length} page(s)`)
    }
  }
}

export default defineConfig({
  plugins: [pages(), routesApiSeulement(), versionnerAssets()],
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
