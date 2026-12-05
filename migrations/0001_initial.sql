-- =========================================================
-- SELEX GÉNÉRAL TRADING — schéma D1
-- =========================================================

-- Documents JSON par table logique (clients, factures, vehicules…)
CREATE TABLE IF NOT EXISTS records (
  table_name TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (table_name, id)
);

CREATE INDEX IF NOT EXISTS idx_records_table_maj ON records (table_name, updated_at DESC);

-- Comptes autorisés à entrer dans l'application.
-- L'identité et le mot de passe vivent dans Firebase Authentication ;
-- cette table ne porte que le rôle et l'état d'activation.
CREATE TABLE IF NOT EXISTS utilisateurs (
  uid                TEXT PRIMARY KEY,
  email              TEXT NOT NULL UNIQUE,
  nom                TEXT NOT NULL DEFAULT '',
  role               TEXT NOT NULL DEFAULT 'lecteur',
  actif              INTEGER NOT NULL DEFAULT 1,
  created_at         INTEGER NOT NULL,
  derniere_connexion INTEGER
);

CREATE INDEX IF NOT EXISTS idx_utilisateurs_email ON utilisateurs (email);

-- Journal des connexions : traçabilité simple, sans données sensibles
CREATE TABLE IF NOT EXISTS journal_connexions (
  id     INTEGER PRIMARY KEY AUTOINCREMENT,
  uid    TEXT NOT NULL,
  email  TEXT NOT NULL,
  action TEXT NOT NULL,
  at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_journal_at ON journal_connexions (at DESC);
