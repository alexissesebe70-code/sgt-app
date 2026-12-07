import { Hono } from 'hono'
import type { Bindings, Variables, Utilisateur, Role } from './types'
import { verifierIdToken, lirePorteur } from './auth'
import {
  lister,
  lire,
  creer,
  mettreAJour,
  supprimer,
  tableValide,
  viderTables,
  TABLES_AUTORISEES
} from './donnees'
import { assurerSchema } from './schema'

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

const PROJET_DEFAUT = 'sgt-app-5bc86'

/* ---------------- Utilitaires ---------------- */
function projetId(env: Bindings) {
  return env.FIREBASE_PROJECT_ID || PROJET_DEFAUT
}

function reponseErreur(c: any, statut: number, code: string, message: string) {
  return c.json({ erreur: code, message }, statut as any)
}

async function utilisateurParUid(db: D1Database, uid: string) {
  return db
    .prepare('SELECT * FROM utilisateurs WHERE uid = ?')
    .bind(uid)
    .first<Utilisateur>()
}

async function utilisateurParEmail(db: D1Database, email: string) {
  return db
    .prepare('SELECT * FROM utilisateurs WHERE email = ? COLLATE NOCASE')
    .bind(email)
    .first<Utilisateur>()
}

/* ---------------- Middleware d'authentification ----------------
   Vérifie le jeton Firebase à chaque requête protégée, puis recharge
   le compte dans D1 : un compte désactivé perd l'accès immédiatement,
   même si son jeton Firebase est encore valide. */
app.use('/api/*', async (c, next) => {
  const chemin = c.req.path
  const ouverte =
    chemin === '/api/sante' || (chemin === '/api/session' && c.req.method === 'POST')
  if (ouverte) return next()

  const token = lirePorteur(c.req.header('authorization') || null)
  if (!token) return reponseErreur(c, 401, 'non_authentifie', 'Connexion requise.')

  let claims
  try {
    claims = await verifierIdToken(token, projetId(c.env))
  } catch (e) {
    return reponseErreur(c, 401, 'jeton_invalide', 'Session expirée, reconnectez-vous.')
  }

  const compte = await utilisateurParUid(c.env.DB, claims.sub)
  if (!compte) return reponseErreur(c, 403, 'compte_inconnu', 'Ce compte n’a pas accès à l’application.')
  if (!compte.actif) return reponseErreur(c, 403, 'compte_desactive', 'Ce compte a été désactivé.')

  c.set('utilisateur', compte)
  await next()
})

/* Le schéma est garanti avant toute lecture/écriture applicative. */
app.use('/api/*', async (c, next) => {
  await assurerSchema(c.env.DB)
  await next()
})

function roleDe(c: any): Role {
  const u = c.get('utilisateur') as Utilisateur
  return u.role
}

function peutEcrire(c: any): boolean {
  const role = roleDe(c)
  return role === 'admin' || role === 'gestionnaire'
}

function estAdmin(c: any): boolean {
  return roleDe(c) === 'admin'
}

/* ---------------- Racine ----------------
   Normalement la plateforme sert index.html directement. Cette route
   ne sert que de filet de sécurité si le Worker est appelé sur « / ». */
app.get('/', (c) => c.redirect('/index.html', 302))

/* ---------------- Santé ---------------- */
app.get('/api/sante', (c) => c.json({ ok: true, service: 'sgt-app', heure: new Date().toISOString() }))

/* ---------------- Session ----------------
   Ouverte sans jeton : elle sert justement à échanger un jeton Firebase
   frais contre un compte applicatif (et à créer le premier admin). */
app.post('/api/session', async (c) => {
  const token = lirePorteur(c.req.header('authorization') || null)
  if (!token) return reponseErreur(c, 401, 'non_authentifie', 'Connexion requise.')

  let claims
  try {
    claims = await verifierIdToken(token, projetId(c.env))
  } catch (e) {
    return reponseErreur(c, 401, 'jeton_invalide', 'Identifiants refusés. Reconnectez-vous.')
  }

  const email = (claims.email || '').toLowerCase().trim()
  if (!email) return reponseErreur(c, 403, 'email_absent', 'Le compte Firebase doit posséder une adresse e-mail.')

  const db = c.env.DB
  let compte = await utilisateurParUid(db, claims.sub)

  /* Le même e-mail peut exister avec un autre uid (compte recréé dans
     Firebase) : on rattache alors l'ancien enregistrement. */
  if (!compte) {
    const parEmail = await utilisateurParEmail(db, email)
    if (parEmail) {
      await db
        .prepare('UPDATE utilisateurs SET uid = ? WHERE uid = ?')
        .bind(claims.sub, parEmail.uid)
        .run()
      compte = await utilisateurParUid(db, claims.sub)
    }
  }

  if (!compte) {
    const total = await db.prepare('SELECT COUNT(*) AS n FROM utilisateurs').first<{ n: number }>()
    const autorises = (c.env.ADMIN_EMAILS || '')
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean)
    const premier = (total?.n || 0) === 0
    const estAutorise = premier || autorises.includes(email)

    if (!estAutorise) {
      await db
        .prepare('INSERT INTO journal_connexions (uid, email, action, at) VALUES (?, ?, ?, ?)')
        .bind(claims.sub, email, 'refus', Date.now())
        .run()
      return reponseErreur(
        c,
        403,
        'compte_non_autorise',
        'Ce compte n’est pas autorisé. Demandez à un administrateur de vous ajouter.'
      )
    }

    const maintenant = Date.now()
    await db
      .prepare(
        `INSERT INTO utilisateurs (uid, email, nom, role, actif, created_at, derniere_connexion)
         VALUES (?, ?, ?, 'admin', 1, ?, ?)`
      )
      .bind(claims.sub, email, claims.name || '', maintenant, maintenant)
      .run()
    compte = await utilisateurParUid(db, claims.sub)
    if (!compte) return reponseErreur(c, 500, 'creation_impossible', 'Création du compte impossible.')
  }

  if (!compte.actif) return reponseErreur(c, 403, 'compte_desactive', 'Ce compte a été désactivé.')

  await db
    .prepare('UPDATE utilisateurs SET derniere_connexion = ?, nom = CASE WHEN nom = "" THEN ? ELSE nom END WHERE uid = ?')
    .bind(Date.now(), claims.name || '', claims.sub)
    .run()

  await db
    .prepare('INSERT INTO journal_connexions (uid, email, action, at) VALUES (?, ?, ?, ?)')
    .bind(claims.sub, email, 'connexion', Date.now())
    .run()

  return c.json({
    utilisateur: {
      ...compte,
      derniere_connexion: Date.now()
    }
  })
})

app.get('/api/session', async (c) => {
  const u = c.get('utilisateur') as Utilisateur
  return c.json({ utilisateur: u })
})

app.post('/api/deconnexion', async (c) => {
  const u = c.get('utilisateur') as Utilisateur
  await c.env.DB.prepare('INSERT INTO journal_connexions (uid, email, action, at) VALUES (?, ?, ?, ?)')
    .bind(u.uid, u.email, 'deconnexion', Date.now())
    .run()
  return c.json({ ok: true })
})

/* ---------------- Utilisateurs (administration) ---------------- */
app.get('/api/utilisateurs', async (c) => {
  if (!estAdmin(c)) return reponseErreur(c, 403, 'reserve_admin', 'Réservé aux administrateurs.')
  const { results } = await c.env.DB.prepare(
    'SELECT uid, email, nom, role, actif, created_at, derniere_connexion FROM utilisateurs ORDER BY created_at ASC'
  ).all<Utilisateur>()
  return c.json({ data: results || [] })
})

app.patch('/api/utilisateurs/:uid', async (c) => {
  if (!estAdmin(c)) return reponseErreur(c, 403, 'reserve_admin', 'Réservé aux administrateurs.')
  const uid = c.req.param('uid')
  const courant = c.get('utilisateur') as Utilisateur
  const corps = await c.req
    .json<{ role?: string; actif?: boolean; nom?: string }>()
    .catch(() => ({}) as { role?: string; actif?: boolean; nom?: string })

  const cible = await utilisateurParUid(c.env.DB, uid)
  if (!cible) return reponseErreur(c, 404, 'introuvable', 'Utilisateur inconnu.')

  if (uid === courant.uid && corps.actif === false) {
    return reponseErreur(c, 400, 'auto_verrouillage', 'Vous ne pouvez pas désactiver votre propre compte.')
  }

  const roles: Role[] = ['admin', 'gestionnaire', 'lecteur']
  const role = corps.role && roles.includes(corps.role as Role) ? corps.role : cible.role
  const actif = typeof corps.actif === 'boolean' ? (corps.actif ? 1 : 0) : cible.actif
  const nom = typeof corps.nom === 'string' ? corps.nom.slice(0, 80) : cible.nom

  await c.env.DB.prepare('UPDATE utilisateurs SET role = ?, actif = ?, nom = ? WHERE uid = ?')
    .bind(role, actif, nom, uid)
    .run()

  const maj = await utilisateurParUid(c.env.DB, uid)
  return c.json({ utilisateur: maj })
})

/* ---------------- Données : /api/tables/:table ---------------- */
app.get('/api/tables/:table', async (c) => {
  const table = c.req.param('table')
  if (!tableValide(table)) return reponseErreur(c, 404, 'table_inconnue', 'Table inconnue.')

  const res = await lister(c.env.DB, table, {
    page: Number(c.req.query('page') || 1),
    limit: Number(c.req.query('limit') || 100),
    search: c.req.query('search') || null,
    sort: c.req.query('sort') || null
  })
  return c.json(res)
})

app.get('/api/tables/:table/:id', async (c) => {
  const table = c.req.param('table')
  if (!tableValide(table)) return reponseErreur(c, 404, 'table_inconnue', 'Table inconnue.')
  const ligne = await lire(c.env.DB, table, c.req.param('id'))
  if (!ligne) return reponseErreur(c, 404, 'introuvable', 'Enregistrement introuvable.')
  return c.json(ligne)
})

app.post('/api/tables/:table', async (c) => {
  const table = c.req.param('table')
  if (!tableValide(table)) return reponseErreur(c, 404, 'table_inconnue', 'Table inconnue.')
  if (!peutEcrire(c)) return reponseErreur(c, 403, 'lecture_seule', 'Votre profil est en lecture seule.')

  const corps = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!corps || typeof corps !== 'object') return reponseErreur(c, 400, 'charge_invalide', 'Requête invalide.')

  const ligne = await creer(c.env.DB, table, corps)
  return c.json(ligne, 201)
})

app.put('/api/tables/:table/:id', async (c) => {
  const table = c.req.param('table')
  if (!tableValide(table)) return reponseErreur(c, 404, 'table_inconnue', 'Table inconnue.')
  if (!peutEcrire(c)) return reponseErreur(c, 403, 'lecture_seule', 'Votre profil est en lecture seule.')

  const corps = await c.req.json<Record<string, unknown>>().catch(() => null)
  if (!corps || typeof corps !== 'object') return reponseErreur(c, 400, 'charge_invalide', 'Requête invalide.')

  const ligne = await mettreAJour(c.env.DB, table, c.req.param('id'), corps)
  if (!ligne) return reponseErreur(c, 404, 'introuvable', 'Enregistrement introuvable.')
  return c.json(ligne)
})

app.delete('/api/tables/:table/:id', async (c) => {
  const table = c.req.param('table')
  if (!tableValide(table)) return reponseErreur(c, 404, 'table_inconnue', 'Table inconnue.')
  if (!peutEcrire(c)) return reponseErreur(c, 403, 'lecture_seule', 'Votre profil est en lecture seule.')

  const ok = await supprimer(c.env.DB, table, c.req.param('id'))
  if (!ok) return reponseErreur(c, 404, 'introuvable', 'Enregistrement introuvable.')
  return c.json({ ok: true })
})

/* ---------------- Purge globale — zone dangereuse ----------------
   Efface définitivement toutes les données métier. Réservée aux admins :
   c'est une opération sans retour, elle ne doit pas être à portée d'un
   profil gestionnaire. Les comptes restent intacts, sinon plus personne
   ne pourrait se reconnecter. La confirmation est vérifiée ici aussi :
   le client demande de saisir un mot, le serveur l'exige à nouveau. */
app.post('/api/purge', async (c) => {
  if (!estAdmin(c)) {
    return reponseErreur(c, 403, 'admin_requis', 'Seul un administrateur peut vider les données.')
  }

  const corps = await c.req.json<Record<string, unknown>>().catch(() => null)
  const mot = String((corps && corps.confirmation) || '').trim().toUpperCase()
  if (mot !== 'SUPPRIMER') {
    return reponseErreur(c, 400, 'confirmation_invalide', 'Confirmation incorrecte.')
  }

  const resultat = await viderTables(
    c.env.DB,
    /* `parametres` est volontairement exclue : la zone dangereuse annonce
       conserver l'identité de l'entreprise, et l'effacer obligerait à tout
       ressaisir (adresses imprimées, RCCM, devise…) sur chaque document. */
    TABLES_AUTORISEES.filter(t => t !== 'parametres')
  )
  return c.json({ ok: true, total: resultat.total, detail: resultat.detail })
})

/* ---------------- Compatibilité anciens appels `tables/...` ---------------- */
app.all('/tables/*', (c) => {
  const url = new URL(c.req.url)
  url.pathname = '/api' + url.pathname
  return c.redirect(url.toString(), 307)
})

app.notFound((c) => {
  if (c.req.path.startsWith('/api/')) {
    return reponseErreur(c, 404, 'route_inconnue', 'Route inconnue.')
  }
  return c.text('Introuvable', 404)
})

app.onError((err, c) => {
  console.error('Erreur serveur', err)
  if (c.req.path.startsWith('/api/')) {
    return reponseErreur(c, 500, 'erreur_serveur', 'Erreur interne. Réessayez.')
  }
  return c.text('Erreur interne', 500)
})

export default app
