/* =========================================================
   API de données — stockage générique sur D1
   ---------------------------------------------------------
   Chaque ligne est un document JSON rattaché à une table logique.
   On garde la souplesse de l'ancienne API `tables/*` tout en
   contrôlant l'accès, les tables autorisées et la taille.
   ========================================================= */
import type { Bindings } from './types'

export const TABLES_AUTORISEES = [
  'clients',
  'factures',
  'paiements',
  'commandes',
  'livraisons',
  'vehicules',
  'conteneurs',
  'transactions',
  'parametres',
  'visas',
  'actes_vente',
  'employes',
  'rh_documents',
  'finances',
  'finances_ops',
  'banques'
] as const

export type NomTable = (typeof TABLES_AUTORISEES)[number]

export function tableValide(nom: string): nom is NomTable {
  return (TABLES_AUTORISEES as readonly string[]).includes(nom)
}

export type Ligne = Record<string, unknown> & { id: string }

function versLigne(brut: { id: string; data: string; created_at: number; updated_at: number }): Ligne {
  let parse: Record<string, unknown> = {}
  try {
    parse = JSON.parse(brut.data) as Record<string, unknown>
  } catch {
    parse = {}
  }
  /* created_at est renvoyé au client : plusieurs opérations du même jour
     doivent pouvoir être ordonnées (soldes des relevés, journal). Le champ
     du document prime s'il existe, sinon on reprend l'horodatage en base. */
  return {
    ...parse,
    id: brut.id,
    created_at: (parse as { created_at?: unknown }).created_at ?? brut.created_at
  } as Ligne
}

const COLONNES_INDEXEES = new Set(['id', 'created_at', 'updated_at'])

/* Trie en mémoire : le volume reste celui d'une PME, cela évite de
   construire du SQL dynamique avec des noms de colonnes JSON. */
function trier(lignes: Ligne[], tri?: string | null): Ligne[] {
  if (!tri) return lignes
  const descendant = tri.startsWith('-')
  const champ = descendant ? tri.slice(1) : tri
  const copie = lignes.slice()
  copie.sort((a, b) => {
    const va = a[champ] as unknown
    const vb = b[champ] as unknown
    if (va == null && vb == null) return 0
    if (va == null) return 1
    if (vb == null) return -1
    if (typeof va === 'number' && typeof vb === 'number') return va - vb
    return String(va).localeCompare(String(vb), 'fr', { numeric: true })
  })
  return descendant ? copie.reverse() : copie
}

export async function lister(
  db: D1Database,
  table: NomTable,
  params: { page?: number; limit?: number; search?: string | null; sort?: string | null }
) {
  const page = Math.max(1, params.page || 1)
  const limit = Math.min(500, Math.max(1, params.limit || 100))
  const recherche = (params.search || '').trim()

  const conditions = ['table_name = ?']
  const valeurs: unknown[] = [table]

  if (recherche) {
    conditions.push('data LIKE ?')
    valeurs.push(`%${recherche}%`)
  }

  const where = conditions.join(' AND ')
  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS n FROM records WHERE ${where}`)
    .bind(...valeurs)
    .first<{ n: number }>()

  /* Avec une recherche, le tri et la pagination doivent se faire après
     filtrage : on charge alors l'ensemble filtré. */
  if (recherche) {
    const { results } = await db
      .prepare(`SELECT id, data, created_at, updated_at FROM records WHERE ${where}`)
      .bind(...valeurs)
      .all<{ id: string; data: string; created_at: number; updated_at: number }>()
    const toutes = trier((results || []).map(versLigne), params.sort)
    const debut = (page - 1) * limit
    return {
      data: toutes.slice(debut, debut + limit),
      total: toutes.length,
      page,
      limit
    }
  }

  const offset = (page - 1) * limit
  const { results } = await db
    .prepare(
      `SELECT id, data, created_at, updated_at FROM records
       WHERE ${where}
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`
    )
    .bind(...valeurs, limit, offset)
    .all<{ id: string; data: string; created_at: number; updated_at: number }>()

  return {
    data: trier((results || []).map(versLigne), params.sort),
    total: totalRow?.n || 0,
    page,
    limit
  }
}

export async function lire(db: D1Database, table: NomTable, id: string): Promise<Ligne | null> {
  const row = await db
    .prepare(`SELECT id, data, created_at, updated_at FROM records WHERE table_name = ? AND id = ?`)
    .bind(table, id)
    .first<{ id: string; data: string; created_at: number; updated_at: number }>()
  return row ? versLigne(row) : null
}

function nettoyer(payload: Record<string, unknown>): Record<string, unknown> {
  const sortie: Record<string, unknown> = {}
  for (const [cle, valeur] of Object.entries(payload)) {
    if (cle === 'id' || COLONNES_INDEXEES.has(cle)) continue
    if (valeur === undefined) continue
    sortie[cle] = valeur
  }
  return sortie
}

export async function creer(
  db: D1Database,
  table: NomTable,
  payload: Record<string, unknown>,
  idForce?: string
) {
  const id = idForce || (typeof payload.id === 'string' && payload.id ? payload.id : crypto.randomUUID())
  const maintenant = Date.now()
  const donnees = nettoyer(payload)
  await db
    .prepare(
      `INSERT INTO records (table_name, id, data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(table, id, JSON.stringify(donnees), maintenant, maintenant)
    .run()
  return { ...donnees, id } as Ligne
}

export async function mettreAJour(
  db: D1Database,
  table: NomTable,
  id: string,
  payload: Record<string, unknown>
) {
  const existante = await lire(db, table, id)
  if (!existante) return null
  const donnees = { ...(existante as Record<string, unknown>), ...nettoyer(payload) }
  delete (donnees as { created_at?: unknown }).created_at
  await db
    .prepare(`UPDATE records SET data = ?, updated_at = ? WHERE table_name = ? AND id = ?`)
    .bind(JSON.stringify(nettoyer(donnees)), Date.now(), table, id)
    .run()
  return { ...nettoyer(donnees), id } as Ligne
}

export async function supprimer(db: D1Database, table: NomTable, id: string) {
  const res = await db
    .prepare(`DELETE FROM records WHERE table_name = ? AND id = ?`)
    .bind(table, id)
    .run()
  return (res.meta.changes || 0) > 0
}

/* =========================================================
   Purge globale — « zone dangereuse » des paramètres
   ---------------------------------------------------------
   Efface le contenu métier de l'application. Les comptes
   utilisateurs et le journal de connexions ne sont jamais
   touchés : supprimer les comptes couperait l'accès à tous.
   ========================================================= */
export async function viderTables(db: D1Database, tables: readonly NomTable[]) {
  const detail: Record<string, number> = {}
  let total = 0
  for (const table of tables) {
    const res = await db
      .prepare('DELETE FROM records WHERE table_name = ?')
      .bind(table)
      .run()
    const n = Number(res.meta.changes || 0)
    detail[table] = n
    total += n
  }
  return { total, detail }
}
