/* =========================================================
   Schéma D1 — création idempotente
   ---------------------------------------------------------
   Les migrations restent la référence pour la production, mais le
   Worker s'assure lui-même que les tables existent. Cela évite les
   échecs « no such table » quand la base locale simulée par
   `wrangler pages dev` diffère de celle des migrations.
   ========================================================= */
let schemaPret = false

export async function assurerSchema(db: D1Database): Promise<void> {
  if (schemaPret) return
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS records (
      table_name TEXT NOT NULL,
      id         TEXT NOT NULL,
      data       TEXT NOT NULL DEFAULT '{}',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      PRIMARY KEY (table_name, id)
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_records_table_maj ON records (table_name, updated_at DESC)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS utilisateurs (
      uid                TEXT PRIMARY KEY,
      email              TEXT NOT NULL UNIQUE,
      nom                TEXT NOT NULL DEFAULT '',
      role               TEXT NOT NULL DEFAULT 'lecteur',
      actif              INTEGER NOT NULL DEFAULT 1,
      created_at         INTEGER NOT NULL,
      derniere_connexion INTEGER
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_utilisateurs_email ON utilisateurs (email)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS journal_connexions (
      id     INTEGER PRIMARY KEY AUTOINCREMENT,
      uid    TEXT NOT NULL,
      email  TEXT NOT NULL,
      action TEXT NOT NULL,
      at     INTEGER NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_journal_at ON journal_connexions (at DESC)`)
  ])
  schemaPret = true
}
