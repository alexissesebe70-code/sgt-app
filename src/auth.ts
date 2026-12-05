/* =========================================================
   Vérification des ID tokens Firebase — sans Admin SDK
   ---------------------------------------------------------
   Un ID token Firebase est un JWT RS256 signé par Google.
   On vérifie la signature avec les clés publiques publiées par
   Google, puis on contrôle aud / iss / exp / sub.
   Aucune clé privée n'est nécessaire côté Worker : le compte de
   service ne doit JAMAIS être déployé avec l'application.
   ========================================================= */
import type { Claims } from './types'

const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

type ClePublique = { kid: string; cle: CryptoKey }

/* Cache mémoire de l'instance Worker (survit entre les requêtes chaudes) */
let cache: { cles: ClePublique[]; expire: number } | null = null

function b64urlToBytes(segment: string): Uint8Array {
  const b64 = segment.replace(/-/g, '+').replace(/_/g, '/')
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4))
  const bin = atob(b64 + pad)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function decodeJson(segment: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(segment)))
}

async function chargerCles(): Promise<ClePublique[]> {
  const maintenant = Date.now()
  if (cache && cache.expire > maintenant) return cache.cles

  const reponse = await fetch(JWKS_URL, { cf: { cacheTtl: 3600 } } as RequestInit)
  if (!reponse.ok) throw new Error('Clés publiques Firebase indisponibles')

  const jwks = (await reponse.json()) as { keys?: Array<JsonWebKey & { kid?: string }> }
  const cles: ClePublique[] = []
  for (const jwk of jwks.keys || []) {
    if (!jwk.kid) continue
    try {
      const cle = await crypto.subtle.importKey(
        'jwk',
        { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      )
      cles.push({ kid: jwk.kid, cle })
    } catch {
      /* une clé illisible ne doit pas bloquer les autres */
    }
  }
  if (!cles.length) throw new Error('Aucune clé publique exploitable')

  cache = { cles, expire: maintenant + 55 * 60 * 1000 }
  return cles
}

export async function verifierIdToken(
  token: string,
  projectId: string
): Promise<Claims> {
  const parties = token.split('.')
  if (parties.length !== 3) throw new Error('Jeton mal formé')

  const entete = decodeJson(parties[0]) as { alg?: string; kid?: string }
  if (entete.alg !== 'RS256' || !entete.kid) throw new Error('Algorithme de jeton refusé')

  const cles = await chargerCles()
  let candidate = cles.find((k) => k.kid === entete.kid)
  if (!candidate) {
    cache = null // rotation de clés possible : on retente une fois
    candidate = (await chargerCles()).find((k) => k.kid === entete.kid)
  }
  if (!candidate) throw new Error('Clé de signature inconnue')

  const signataire = new TextEncoder().encode(`${parties[0]}.${parties[1]}`)
  const signature = b64urlToBytes(parties[2])
  const valide = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    candidate.cle,
    signature,
    signataire
  )
  if (!valide) throw new Error('Signature invalide')

  const claims = decodeJson(parties[1]) as Claims & { aud?: string; iss?: string; email_verified?: boolean }
  const maintenant = Math.floor(Date.now() / 1000)

  if (claims.aud !== projectId) throw new Error('Jeton destiné à un autre projet')
  if (claims.iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Émetteur inattendu')
  if (!claims.sub) throw new Error('Sujet du jeton absent')
  if (claims.exp <= maintenant) throw new Error('Jeton expiré')
  if (claims.iat > maintenant + 300) throw new Error('Jeton émis dans le futur')

  return claims
}

export function lirePorteur(entete: string | null): string | null {
  if (!entete) return null
  const m = entete.match(/^Bearer\s+(.+)$/i)
  return m ? m[1].trim() : null
}
