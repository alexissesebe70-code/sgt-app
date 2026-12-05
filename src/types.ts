export type Bindings = {
  DB: D1Database
  /** Adresses e-mail autorisées à s'auto-enregistrer, séparées par des virgules */
  ADMIN_EMAILS?: string
  FIREBASE_PROJECT_ID?: string
}

export type Role = 'admin' | 'gestionnaire' | 'lecteur'

export type Utilisateur = {
  uid: string
  email: string
  nom: string
  role: Role
  actif: number
  created_at: number
  derniere_connexion: number | null
}

export type Claims = {
  sub: string
  email?: string
  name?: string
  auth_time?: number
  exp: number
  iat: number
}

export type Variables = {
  utilisateur: Utilisateur
}
