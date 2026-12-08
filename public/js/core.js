/* =========================================================
   SELEX GÉNÉRAL TRADING — noyau applicatif
   Utilitaires, accès aux tables, shell de navigation, UI
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- Configuration société (valeurs par défaut) ---------------- */
  const SOCIETE_DEFAUT = {
    id: 'societe',
    cle: 'societe',
    nom: 'SELEX GÉNÉRAL TRADING',
    rccm: 'KNM/RCCM/ 23-A - 02183',
    id_nat: '01-G4701-N33298G',
    impot: 'A2400628K',
    adresse1: '33 Bis, Av. Ubangi, Q/ Salongo — Lemba',
    adresse2: 'Gombe / Rond-point Forescom, Av. de la Paix, Immeuble SEDEC, Shop 4 — Kinshasa',
    ville_pays: 'Kinshasa — RDC',
    telephone: '+243 836 698 982',
    email1: 'SelexgeneralTrading@gamail.com',
    email2: 'alexissesebe70@gmail.com',
    devise: 'USD',
    tva_taux: 0,
    taux_cdf: 2800,
    conditions: 'Paiement à la commande. Acompte de 50 % à la validation, solde à la livraison. Les marchandises voyagent aux risques du client après enlèvement.',
    banque: 'Coordonnées bancaires communiquées sur demande.',
    prefixe_facture: 'SGT'
  };

  /* Logo officiel — URL absolue pour survivre à l'export PDF et à l'impression */
  const LOGO = new URL('images/logo-selex.png', document.baseURI).href;

  const DEVISES = { USD: '$', CDF: 'FC', EUR: '€' };
  const DEVISE_LABEL = { USD: 'Dollar américain', CDF: 'Franc congolais', EUR: 'Euro' };

  /* ---------------- Banques & institutions de microfinance (RDC) ----------------
     Liste de saisie rapide : elle ne limite rien, un nom libre reste toujours possible.
     Le champ « code » correspond au code établissement utilisé dans les relevés. */
  const BANQUES = [
    { nom: 'EQUITY BCDC', code: 'BCDC', sigle: 'EQUITY', couleur: '#0f6b3f', type: 'Banque', logo: 'images/banques/equity-bcdc.svg' },
    { nom: 'RAWBANK', code: 'RAW', sigle: 'RAW', couleur: '#8c1220', type: 'Banque', logo: 'images/banques/rawbank.svg' },
    { nom: 'TMB — Trust Merchant Bank', code: 'TMB', sigle: 'TMB', couleur: '#d1232a', type: 'Banque', logo: 'images/banques/tmb.svg' },
    { nom: 'FBNBank RDC', code: 'FBN', sigle: 'FBN', couleur: '#12325c', type: 'Banque', logo: 'images/banques/fbnbank.svg' },
    { nom: 'Stanbic Bank Congo', code: 'STB', sigle: 'STB', couleur: '#00539b', type: 'Banque', logo: 'images/banques/stanbic.svg' },
    { nom: 'Standard Bank RDC', code: 'STD', sigle: 'STD', couleur: '#1560bd', type: 'Banque', logo: 'images/banques/standard-bank.svg' },
    { nom: 'Ecobank RDC', code: 'ECO', sigle: 'ECO', couleur: '#00a0af', type: 'Banque', logo: 'images/banques/ecobank.svg' },
    { nom: 'UBA RDC — United Bank for Africa', code: 'UBA', sigle: 'UBA', couleur: '#e4002b', type: 'Banque', logo: 'images/banques/uba.svg' },
    { nom: 'Access Bank RDC', code: 'ACC', sigle: 'ACC', couleur: '#e07b00', type: 'Banque', logo: 'images/banques/access-bank.svg' },
    { nom: 'Citibank RDC', code: 'CIT', sigle: 'CITI', couleur: '#003b70', type: 'Banque', logo: 'images/banques/citibank.svg' },
    { nom: 'SofiBanque', code: 'SOF', sigle: 'SOF', couleur: '#6b4f9e', type: 'Banque', logo: 'images/banques/sofibanque.svg' },
    { nom: 'BIAC — Banque Internationale pour l’Afrique au Congo', code: 'BIA', sigle: 'BIAC', couleur: '#0d6b4f', type: 'Banque', logo: 'images/banques/biac.svg' },
    { nom: 'Afriland First Bank RDC', code: 'AFR', sigle: 'AFR', couleur: '#115c2e', type: 'Banque', logo: 'images/banques/afriland.svg' },
    { nom: 'Bank of Africa RDC — BOA', code: 'BOA', sigle: 'BOA', couleur: '#a01b2b', type: 'Banque', logo: 'images/banques/bank-of-africa.svg' },
    { nom: 'Illicocash Bank', code: 'ILC', sigle: 'ILC', couleur: '#c68a00', type: 'Banque', logo: 'images/banques/illicocash.svg' },
    { nom: 'Keystone Bank RDC', code: 'KEY', sigle: 'KEY', couleur: '#1f4e79', type: 'Banque', logo: 'images/banques/keystone.svg' },
    { nom: 'Vista Bank RDC', code: 'VIS', sigle: 'VISTA', couleur: '#0e7490', type: 'Banque', logo: 'images/banques/vista-bank.svg' },
    { nom: 'FirstBank RDC', code: 'FBK', sigle: 'FIRST', couleur: '#0b2e59', type: 'Banque', logo: 'images/banques/firstbank.svg' },
    { nom: 'Banque Commerciale du Congo (ancien)', code: 'BCC', sigle: 'BCC', couleur: '#5c6b7a', type: 'Banque', logo: 'images/banques/bcc.svg' },
    { nom: 'Banque Centrale du Congo', code: 'BCC-CDC', sigle: 'CDC', couleur: '#2c4a6b', type: 'Banque', logo: 'images/banques/bcc-cdc.svg' },
    { nom: 'Coopec / COOPEC', code: 'CPC', sigle: 'CPC', couleur: '#2f7d4f', type: 'Microfinance', logo: 'images/banques/coopec.svg' },
    { nom: 'Hope Microfinance', code: 'HMF', sigle: 'HOPE', couleur: '#7a3f9e', type: 'Microfinance', logo: 'images/banques/hope.svg' },
    { nom: 'Microfinance Tujenge', code: 'TUJ', sigle: 'TUJ', couleur: '#b45309', type: 'Microfinance', logo: 'images/banques/tujenge.svg' },
    { nom: 'Hearts & Hands Microfinance', code: 'HHM', sigle: 'H&H', couleur: '#9d174d', type: 'Microfinance', logo: 'images/banques/hearts-hands.svg' },
    { nom: 'Vision Fund RDC', code: 'VFR', sigle: 'VFR', couleur: '#0f5f7a', type: 'Microfinance', logo: 'images/banques/vision-fund.svg' },
    { nom: 'Finca RDC', code: 'FIN', sigle: 'FINCA', couleur: '#166534', type: 'Microfinance', logo: 'images/banques/finca.svg' },
    { nom: 'Microcred RDC', code: 'MCR', sigle: 'MCR', couleur: '#c2410c', type: 'Microfinance', logo: 'images/banques/microcred.svg' },
    { nom: 'Micro Finance MBM', code: 'MBM', sigle: 'MBM', couleur: '#475569', type: 'Microfinance', logo: 'images/banques/mbm.svg' },
    { nom: 'SIDI Microfinance', code: 'SID', sigle: 'SIDI', couleur: '#7c2d12', type: 'Microfinance', logo: 'images/banques/sidi.svg' },
    { nom: 'Autre banque (préciser)', code: '', sigle: '?', couleur: '#64748b', type: 'Banque', logo: 'images/banques/autre-banque.svg' },
    { nom: 'Autre microfinance (préciser)', code: '', sigle: '?', couleur: '#64748b', type: 'Microfinance' }
  ];

  /* ================= Écussons des banques =================
     Les logos officiels des établissements sont des marques déposées :
     on n'embarque pas leurs fichiers graphiques. Chaque banque reçoit à la
     place un écusson portant son sigle sur sa couleur, lisible à l'écran
     comme à l'impression. Si un logo officiel est fourni par la direction,
     il suffit de le déposer dans public/images/banques/ et de renseigner
     son chemin dans le champ `logo` de la banque concernée. */
  const sansAccent = v => String(v == null ? '' : v)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();

  /* Distance d'édition : sert uniquement à reconnaître une banque dont le
     nom a été saisi avec une faute (« EQUITY BCBC » → « EQUITY BCDC »). */
  function distance(a, b) {
    const s = String(a || ''), t = String(b || '');
    if (s === t) return 0;
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    let avant = Array.from({ length: t.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s.length; i++) {
      const courant = [i];
      for (let j = 1; j <= t.length; j++) {
        courant[j] = Math.min(
          avant[j] + 1,
          courant[j - 1] + 1,
          avant[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)
        );
      }
      avant = courant;
    }
    return avant[t.length];
  }

  const Banque = {
    liste: BANQUES,

    /* Banques ajoutées depuis l'application (table `banques`).
       Elles se comportent exactement comme celles du référentiel. */
    perso: [],

    toutes() { return BANQUES.concat(Banque.perso) },

    /* Charge les banques créées par l'utilisateur. Appelée par
       Settings.load(), donc disponible sur toutes les pages. */
    async charger() {
      try {
        const rows = await DB.all('banques');
        /* Un même nom ne doit apparaître qu'une fois, même si la fiche
           a été enregistrée deux fois (double clic, ancien essai). */
        const vues = new Set();
        Banque.perso = (rows || []).filter(b => {
          if (!b || !b.nom) return false;
          const cle = sansAccent(b.nom);
          if (vues.has(cle)) return false;
          vues.add(cle);
          return true;
        });
      } catch (e) {
        Banque.perso = [];
      }
      return Banque.perso;
    },

    /* Retrouve une banque à partir d'un nom saisi ou enregistré. Le nom
       peut venir d'une ancienne saisie libre : on accepte le sigle seul
       (« TMB ») comme une portion du nom complet. */
    trouver(nom) {
      const n = sansAccent(nom);
      if (!n) return null;
      const toutes = Banque.toutes();
      let b = toutes.find(x => sansAccent(x.nom) === n);
      if (b) return b;
      b = toutes.find(x => x.code && sansAccent(x.code) === n);
      if (b) return b;
      b = toutes.find(x => x.sigle && sansAccent(x.sigle) === n);
      if (b) return b;
      /* Portion significative : « equity », « rawbank », « tmb »… */
      if (n.length >= 3) {
        b = toutes.find(x => sansAccent(x.code) && n.includes(sansAccent(x.code))
          && sansAccent(x.code).length >= 3);
        if (b) return b;
        b = toutes.find(x => sansAccent(x.nom).startsWith(n) && n.length >= 4);
        if (b) return b;
        b = toutes.find(x => sansAccent(x.nom).includes(n) && n.length >= 5);
        if (b) return b;
      }
      /* Faute de frappe : « EQUITY BCBC » au lieu de « EQUITY BCDC ».
         On compare mot à mot ; un mot de 3 lettres et plus qui diffère
         d'une seule lettre suffit à reconnaître l'établissement. */
      const mots = n.split(/[^A-Z0-9]+/).filter(m => m.length >= 3);
      for (const m of mots) {
        const candidat = toutes.find(x => {
          if (!x.code || sansAccent(x.code).length < 3) return false;
          return distance(m, sansAccent(x.code)) <= 1;
        });
        if (candidat) return candidat;
      }
      return b || null;
    },

    sigle(nom) {
      const b = Banque.trouver(nom);
      if (b && b.sigle) return b.sigle;
      const mots = String(nom || '').trim().split(/[\s—–-]+/).filter(Boolean);
      if (!mots.length) return 'BNQ';
      if (mots.length === 1) return mots[0].slice(0, 4).toUpperCase();
      return mots.slice(0, 3).map(m => m[0]).join('').toUpperCase();
    },

    /* Couleur de l'écusson : celle de la banque, sinon une teinte stable
       déduite du nom — une même banque garde toujours la même couleur. */
    couleur(nom) {
      const b = Banque.trouver(nom);
      if (b && b.couleur) return b.couleur;
      const s = sansAccent(nom) || 'BANQUE';
      let h = 0;
      for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
      return 'hsl(' + h + ' 46% 34%)';
    },

    /* Écusson. `taille` : sm (22 px), md (30 px), lg (44 px).
       La couleur est posée en style en ligne (doublée d'une variable CSS)
       pour survivre à l'impression et à l'export PDF. */
    badge(nom, taille) {
      const t = String(nom || '').trim();
      const b = Banque.trouver(t);
      const logo = b && b.logo ? b.logo : '';
      const titre = U.esc(t || 'Banque');
      const cls = 'bk-logo bk-' + (taille || 'md');
      if (logo) {
        return `<span class="${cls} bk-img" title="${titre}" style="background:#fff">`
          + `<img src="${U.esc(logo)}" alt="${titre}" loading="lazy"></span>`;
      }
      const texte = Banque.sigle(t);
      const petit = texte.length > 3 ? ' bk-txt-mini' : '';
      const coul = Banque.couleur(t);
      return `<span class="${cls}${petit}" style="--bk:${coul};background:${coul}" `
        + `title="${titre}">${U.esc(texte)}</span>`;
    },

    /* Écusson + nom, sur une seule ligne : listes, en-têtes, pieds de KPI. */
    puce(nom, taille) {
      const t = String(nom || '').trim();
      return `<span class="bk-ligne">${Banque.badge(t, taille || 'sm')}`
        + `<span class="bk-nom">${U.esc(t || 'Aucune banque')}</span></span>`;
    },

    /* ================= Logo d'une nouvelle banque =================
       Une banque créée depuis l'application reçoit aussitôt son propre
       logo : un SVG autonome aux couleurs choisies, au même format que
       les enseignes du référentiel. Il est enregistré en data-URI dans
       la fiche de la banque, donc il la suit partout (journal, comptes,
       relevés, PDF) sans aucun fichier à déposer sur le serveur. */
    logoSvg(nom, opts) {
      const o = opts || {};
      const sigle = (o.sigle || Banque.sigle(nom) || 'BNQ').toUpperCase().slice(0, 5);
      const fond = o.couleur || Banque.couleur(nom);
      const sous = String(o.sous_titre || '').trim();
      /* Taille du texte adaptée au nombre de caractères du sigle */
      const taille = sigle.length <= 2 ? 42 : sigle.length === 3 ? 34 : sigle.length === 4 ? 27 : 22;
      const base = sous ? 54 : 60;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">`
        + `<rect width="96" height="96" rx="18" fill="${fond}"/>`
        + `<circle cx="48" cy="40" r="30" fill="#ffffff" opacity="0.1"/>`
        + `<text x="48" y="${base}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"`
        + ` font-size="${taille}" font-weight="800" fill="#ffffff" letter-spacing="0.8">${U.esc(sigle)}</text>`
        + `<rect x="30" y="${base + 8}" width="36" height="4" rx="2" fill="#ffffff" opacity="0.6"/>`
        + (sous ? `<text x="48" y="${base + 24}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"`
          + ` font-size="6.6" font-weight="700" fill="#ffffff" opacity="0.85"`
          + ` letter-spacing="0.5">${U.esc(sous.toUpperCase().slice(0, 22))}</text>` : '')
        + `</svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    },

    /* Crée une banque : elle apparaît immédiatement dans toutes les
       listes, avec son logo, sans redémarrage ni redéploiement. */
    async creer(row) {
      const nom = String((row && row.nom) || '').trim();
      if (!nom) throw new Error('Le nom de la banque est obligatoire.');
      if (Banque.trouver(nom)) throw new Error('Cette banque existe déjà.');
      const fiche = {
        id: U.uid(),
        nom,
        sigle: String(row.sigle || Banque.sigle(nom)).toUpperCase().slice(0, 5),
        couleur: row.couleur || Banque.couleur(nom),
        code: String(row.code || '').trim().toUpperCase().slice(0, 8),
        type: row.type === 'Microfinance' ? 'Microfinance' : 'Banque',
        sous_titre: String(row.sous_titre || '').trim(),
        logo: row.logo || Banque.logoSvg(nom, row)
      };
      const enregistre = await DB.save('banques', fiche);
      Banque.perso.push(enregistre || fiche);
      return enregistre || fiche;
    },

    async supprimer(id) {
      await DB.remove('banques', id);
      Banque.perso = Banque.perso.filter(b => String(b.id) !== String(id));
    },

    /* Sélecteur visuel : une grille d'écussons cliquables. La valeur
       choisie est déposée dans un champ caché (id `w_banque` par défaut),
       donc l'appelant lit `.value` exactement comme avec un <select>.
       Les entrées « Autre banque (préciser) » sont écartées : le champ
       de saisie libre reste là pour les établissements non listés. */
    select(nom, opts) {
      const o = opts || {};
      const valeur = sansAccent(nom);
      const id = o.id || 'bk_pick';
      const estChoisi = b => valeur && sansAccent(b.nom) === valeur;
      const carte = b => `<button type="button" class="bk-card${estChoisi(b) ? ' on' : ''}"`
        + ` data-bk="${U.esc(b.nom)}" title="${U.esc(b.nom)}">`
        + Banque.badge(b.nom, 'md')
        + `<span class="bk-card-nom">${U.esc(b.nom.split(' — ')[0])}</span></button>`;
      const groupes = ['Banque', 'Microfinance'];
      let html = `<div class="bk-pick" id="${id}">`;
      html += `<div class="bk-pick-grid"><button type="button"`
        + ` class="bk-card bk-card-none${valeur ? '' : ' on'}" data-bk="" title="Aucune banque">`
        + `<span class="bk-logo bk-md" style="--bk:#9aa7b6;background:#9aa7b6">—</span>`
        + `<span class="bk-card-nom">Aucune</span></button></div>`;
      groupes.forEach(g => {
        const items = Banque.toutes().filter(b => b.type === g);
        if (!items.length) return;
        html += `<div class="bk-pick-lbl">${g === 'Banque' ? 'Banques' : 'Institutions de microfinance'}</div>`
          + `<div class="bk-pick-grid">${items.map(carte).join('')}</div>`;
      });
      if (o.creation !== false) {
        html += `<div class="bk-pick-lbl">Ajouter</div><div class="bk-pick-grid">`
          + `<button type="button" class="bk-card bk-card-new" data-bk-new="1" title="Créer une banque">`
          + `<span class="bk-logo bk-md" style="--bk:#c9a227;background:#c9a227">+</span>`
          + `<span class="bk-card-nom">Nouvelle banque</span></button></div>`;
      }
      html += `</div>`;
      return html;
    },

    /* Branche la grille : `sortie` est le champ caché (élément ou sélecteur).
       `opts.rafraichir` est rappelé après la création d'une banque. */
    lier(root, sortie, opts) {
      const o = opts || {};
      const boite = typeof root === 'string' ? document.querySelector(root) : root;
      if (!boite) return;
      const cible = typeof sortie === 'string' ? boite.querySelector(sortie) : sortie;
      const cartes = Array.from(boite.querySelectorAll('.bk-card'));
      cartes.forEach(c => {
        c.onclick = async () => {
          if (c.dataset.bkNew) {
            Banque.formulaireIntegre(boite, cible, o);
            return;
          }
          cartes.forEach(x => x.classList.toggle('on', x === c));
          if (cible) {
            cible.value = c.dataset.bk || '';
            cible.dispatchEvent(new Event('change', { bubbles: true }));
          }
        };
      });
    },

    /* Formulaire de création d'une banque, inséré DANS la grille.
       Il ne remplace pas le formulaire du compte en cours : pas de
       second modal, donc aucune saisie perdue. Le logo est dessiné à
       la volée pendant la frappe, puis enregistré avec la banque. */
    formulaireIntegre(boite, cible, opts) {
      const o = opts || {};
      const ancien = boite.querySelector('.bk-nouvelle');
      if (ancien) ancien.remove();

      const etat = { nom: '', sigle: '', code: '', couleur: '#12203a', sous_titre: '', type: 'Banque' };
      const panneau = document.createElement('div');
      panneau.className = 'bk-nouvelle';
      panneau.innerHTML = `
        <div class="bk-nouvelle-tete">
          <i class="fa-solid fa-building-columns"></i>
          <strong>Nouvelle banque</strong>
          <button type="button" class="modal-close" data-nb-annuler aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="form-grid" style="gap:8px">
          <div class="field span-2"><label>Nom <span class="req">*</span></label>
            <input type="text" data-nb="nom" placeholder="Ex. Banque Commerciale du Kivu"></div>
          <div class="field"><label>Sigle</label>
            <input type="text" data-nb="sigle" maxlength="5" placeholder="Auto"></div>
          <div class="field"><label>Type</label>
            <select data-nb="type">
              <option value="Banque">Banque</option>
              <option value="Microfinance">Microfinance</option>
            </select></div>
          <div class="field"><label>Couleur</label>
            <input type="color" data-nb="couleur" value="#12203a" style="height:34px;padding:2px"></div>
          <div class="field"><label>Mention sous le sigle</label>
            <input type="text" data-nb="sous" maxlength="22" placeholder="Facultatif"></div>
          <div class="span-2"><div class="bk-nouvelle-apercu" data-nb="apercu"></div></div>
        </div>
        <div class="bk-nouvelle-pied">
          <button class="btn btn-sm" type="button" data-nb-annuler>Annuler</button>
          <button class="btn btn-sm btn-gold" type="button" data-nb-creer>
            <i class="fa-solid fa-plus"></i> Créer avec son logo</button>
        </div>`;
      boite.appendChild(panneau);
      boite.scrollTop = boite.scrollHeight;

      const q = s => panneau.querySelector(s);
      const nomEl = q('[data-nb=nom]');
      const sigleEl = q('[data-nb=sigle]');
      const typeEl = q('[data-nb=type]');
      const coulEl = q('[data-nb=couleur]');
      const sousEl = q('[data-nb=sous]');
      const apercu = q('[data-nb=apercu]');
      let couleurChoisie = false;

      const majApercu = () => {
        etat.nom = nomEl.value.trim();
        etat.sigle = sigleEl.value.trim();
        etat.type = typeEl.value;
        etat.couleur = coulEl.value;
        etat.sous_titre = sousEl.value.trim();
        if (!etat.nom) {
          apercu.innerHTML = `<span class="bk-logo bk-md" style="--bk:${coulEl.value};background:${coulEl.value}">BNQ</span>`
            + `<span class="hint" style="margin:0">Le logo apparaîtra ici dès le nom saisi.</span>`;
          return;
        }
        const logo = Banque.logoSvg(etat.nom, etat);
        apercu.innerHTML = `<span class="bk-logo bk-md bk-img" style="background:#fff">`
          + `<img src="${logo}" alt="Aperçu du logo"></span>`
          + `<div style="min-width:0"><div style="font-weight:700;color:#12203a;font-size:12px">${U.esc(etat.nom)}</div>`
          + `<div class="hint" style="margin:0">Sigle ${U.esc((etat.sigle || Banque.sigle(etat.nom)).toUpperCase())}`
          + `${etat.type === 'Microfinance' ? ' · microfinance' : ''}</div></div>`;
      };

      nomEl.oninput = () => {
        /* La couleur suit le nom tant que l'utilisateur n'a pas choisi. */
        if (!couleurChoisie && nomEl.value.trim()) {
          const c = Banque.couleur(nomEl.value.trim());
          if (c.charAt(0) === '#') coulEl.value = c;
        }
        majApercu();
      };
      [sigleEl, sousEl].forEach(el => { el.oninput = majApercu; });
      [typeEl].forEach(el => { el.onchange = majApercu; });
      coulEl.onchange = () => { couleurChoisie = true; majApercu(); };
      majApercu();
      setTimeout(() => nomEl.focus(), 60);

      const fermer = () => panneau.remove();
      panneau.querySelectorAll('[data-nb-annuler]').forEach(b => { b.onclick = fermer; });

      q('[data-nb-creer]').onclick = async (ev) => {
        const btn = ev.currentTarget;
        btn.disabled = true;
        try {
          const creee = await Banque.creer(etat);
          UI.toast('Banque « ' + creee.nom + ' » créée avec son logo');
          fermer();
          if (typeof o.rafraichir === 'function') { o.rafraichir(creee); return; }
          /* Sans redessin par l'appelant : on reconstruit la grille ici. */
          const hote = boite.parentElement;
          if (hote) {
            const neuf = document.createElement('div');
            neuf.innerHTML = Banque.select(creee.nom);
            boite.replaceWith(neuf.firstElementChild);
            if (cible) cible.value = creee.nom;
            Banque.lier(neuf.firstElementChild, cible, o);
          }
        } catch (err) {
          UI.toast(err.message, 'err', 5200);
          btn.disabled = false;
        }
      };
    }
  };


  /* Modes de règlement du journal de caisse */
  const MODES = ['Espèces', 'Banque', 'Mobile Money', 'Chèque', 'Autre'];

  /* ---------------- Mode démonstration (données en mémoire, jamais enregistrées) ---------------- */
  const DEMO = /[?&]demo=1/.test(location.search);

  /* ---------------- Utilitaires ---------------- */
  const U = {
    esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    n(v) { const x = Number(v); return isFinite(x) ? x : 0; },
    fmt(v, dec = 2) {
      return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
        .format(U.n(v));
    },
    money(v, devise) {
      const d = devise || (window.SELEX && SELEX.settings && SELEX.settings.devise) || 'USD';
      return U.fmt(v) + ' ' + (DEVISES[d] || '$');
    },
    money0(v, devise) { return U.fmt(v, 0) + ' ' + (DEVISES[devise || 'USD'] || '$'); },
    today() { return new Date().toISOString().slice(0, 10); },
    addDays(iso, days) {
      const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    },
    date(iso) {
      if (!iso) return '—';
      const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso);
      if (isNaN(d)) return '—';
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    },
    dateLong(iso) {
      if (!iso) return '—';
      const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso);
      if (isNaN(d)) return '—';
      return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    },
    uid() {
      if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
      return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    },
    debounce(fn, ms = 260) { let t; return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); }; },
    pct(a, b) { return b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0; },
    deviseSym(d) { return DEVISES[d] || '$'; },
    deviseLabel(d) { return DEVISE_LABEL[d] || d; },
    parseArray(v) {
      if (Array.isArray(v)) return v;
      if (!v) return [];
      if (typeof v === 'string') { try { const p = JSON.parse(v); return Array.isArray(p) ? p : []; } catch (e) { return []; } }
      return [];
    },
    download(filename, content, mime) {
      const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1200);
    }
  };

  /* ---------------- Montant en lettres (français) ---------------- */
  const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix',
    'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
  const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];

  function centaines(n) { // 0..999
    let out = '';
    const c = Math.floor(n / 100), r = n % 100;
    if (c > 0) out += (c === 1 ? 'cent' : UNITS[c] + ' cent') + (c > 1 && r === 0 ? 's' : '');
    if (r > 0) {
      if (out) out += ' ';
      if (r < 20) out += UNITS[r];
      else {
        const t = Math.floor(r / 10), u = r % 10;
        if (t === 7 || t === 9) {
          const base = t === 7 ? 'soixante' : 'quatre-vingt';
          const rest = r - (t === 7 ? 60 : 80);
          if (rest === 0) out += base + (t === 9 ? 's' : '');
          else if (rest === 1 && t === 7) out += 'soixante et onze';
          else out += base + '-' + UNITS[rest];
        } else {
          out += TENS[t];
          if (u === 1 && t !== 8) out += ' et un';
          else if (u > 0) out += '-' + UNITS[u];
          else if (t === 8) out += 's';
        }
      }
    }
    return out;
  }

  function enLettres(n) {
    n = Math.floor(Math.abs(U.n(n)));
    if (n === 0) return 'zéro';
    const parts = [];
    const millions = Math.floor(n / 1000000);
    const milliers = Math.floor((n % 1000000) / 1000);
    const reste = n % 1000;
    if (millions > 0) parts.push(millions === 1 ? 'un million' : centaines(millions) + ' millions');
    if (milliers > 0) parts.push(milliers === 1 ? 'mille' : centaines(milliers) + ' mille');
    if (reste > 0) parts.push(centaines(reste));
    return parts.join(' ');
  }

  function montantEnLettres(v, devise) {
    const d = devise || 'USD';
    const entier = Math.floor(U.n(v));
    const cents = Math.round((U.n(v) - entier) * 100);
    const unit = d === 'CDF' ? ['franc congolais', 'francs congolais']
      : d === 'EUR' ? ['euro', 'euros'] : ['dollar américain', 'dollars américains'];
    const sub = d === 'CDF' ? ['centime', 'centimes'] : ['cent', 'cents'];
    let txt = enLettres(entier) + ' ' + (entier > 1 ? unit[1] : unit[0]);
    if (cents > 0) txt += ' et ' + enLettres(cents) + ' ' + (cents > 1 ? sub[1] : sub[0]);
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  }

  /* ---------------- Mode démonstration : magasin mémoire ---------------- */
  const mem = { data: {}, ready: false };

  async function loadDemo() {
    if (mem.ready) return;
    mem.ready = true;
    if (!window.buildDemoData) {
      await new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'js/demo.js'; s.onload = resolve; s.onerror = resolve;
        document.head.appendChild(s);
      });
    }
    try {
      mem.data = window.buildDemoData ? window.buildDemoData() : {};
    } catch (e) {
      console.warn('Données de démonstration indisponibles', e);
      mem.data = {};
    }
  }

  /* ---------------- Couche d'accès aux tables ---------------- */
  const T = 8000; // garde-fou appels réseau

  function withTimeout(promise) {
    return Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout réseau')), T))]);
  }

  /* Tous les appels passent par la couche authentifiée : elle ajoute le
     jeton Firebase et renvoie l'utilisateur vers l'écran de connexion si
     la session a expiré. */
  function api(path, options) {
    if (!window.SGT_AUTH) return Promise.reject(new Error('Session indisponible'));
    return window.SGT_AUTH.appelApi(path, options);
  }

  /* Session expirée ou compte révoqué : on ne laisse pas un écran vide. */
  function gererRefus(res) {
    if (res.status === 401 || res.status === 403) {
      return res.json().catch(() => ({})).then((j) => {
        if (res.status === 401 && window.SGT_AUTH) window.SGT_AUTH.ecranConnexion('Votre session a expiré. Reconnectez-vous.');
        throw new Error(j.message || 'Accès refusé');
      });
    }
    return null;
  }

  const DB = {
    async list(table, opts) {
      opts = opts || {};
      if (DEMO) {
        await loadDemo();
        let rows = (mem.data[table] || []).slice();
        if (opts.search) {
          const q = opts.search.toLowerCase();
          rows = rows.filter(r => Object.values(r).some(v => String(v == null ? '' : v).toLowerCase().includes(q)));
        }
        if (opts.filter) rows = rows.filter(opts.filter);
        return { data: rows, total: rows.length };
      }
      const out = [];
      let page = 1, total = null;
      const limit = 100;
      while (page <= 20) {
        const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
        if (opts.sort) qs.set('sort', opts.sort);
        if (opts.search) qs.set('search', opts.search);
        const res = await withTimeout(api(`api/tables/${encodeURIComponent(table)}?${qs.toString()}`));
        if (res.status === 401 || res.status === 403) { await gererRefus(res); }
        if (!res.ok) throw new Error(`Lecture ${table} impossible (${res.status})`);
        const json = await res.json();
        const rows = Array.isArray(json.data) ? json.data : [];
        out.push(...rows);
        total = Number(json.total || 0);
        if (rows.length < limit || out.length >= total) break;
        page++;
      }
      let rows = out;
      if (opts.filter) rows = rows.filter(opts.filter);
      return { data: rows, total: rows.length };
    },
    async all(table, opts) { return (await DB.list(table, opts)).data; },
    async get(table, id) {
      if (DEMO) { await loadDemo(); return (mem.data[table] || []).find(r => String(r.id) === String(id)) || null; }
      const res = await withTimeout(api(`api/tables/${encodeURIComponent(table)}/${encodeURIComponent(id)}`));
      if (res.status === 404) return null;
      if (res.status === 401 || res.status === 403) await gererRefus(res);
      if (!res.ok) throw new Error(`Lecture impossible (${res.status})`);
      return res.json();
    },
    async create(table, row) {
      row = Object.assign({}, row);
      if (!row.id) row.id = U.uid();
      if (DEMO) {
        await loadDemo();
        mem.data[table] = mem.data[table] || [];
        mem.data[table].unshift(Object.assign({ created_at: Date.now() }, row));
        return row;
      }
      const res = await withTimeout(api(`api/tables/${encodeURIComponent(table)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(row)
      }));
      if (res.status === 401 || res.status === 403) await gererRefus(res);
      if (!res.ok) throw new Error(`Enregistrement impossible (${res.status})`);
      const saved = await res.json();
      /* On conserve l'identifiant réellement attribué par la base */
      return Object.assign({}, row, saved && saved.id ? { id: saved.id } : {});
    },
    async update(table, id, row) {
      const payload = Object.assign({}, row); delete payload.id;
      if (DEMO) {
        await loadDemo();
        const arr = mem.data[table] || (mem.data[table] = []);
        const i = arr.findIndex(r => String(r.id) === String(id));
        if (i >= 0) arr[i] = Object.assign({}, arr[i], payload, { id }); else arr.unshift(Object.assign({ id }, payload));
        return Object.assign({ id }, payload);
      }
      const res = await withTimeout(api(`api/tables/${encodeURIComponent(table)}/${encodeURIComponent(id)}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      }));
      if (res.status === 401 || res.status === 403) await gererRefus(res);
      if (res.status === 404) return DB.create(table, Object.assign({ id }, payload));
      if (!res.ok) throw new Error(`Mise à jour impossible (${res.status})`);
      return res.json();
    },
    async save(table, row) {
      if (row.id) return DB.update(table, row.id, row);
      return DB.create(table, row);
    },
    async remove(table, id) {
      if (DEMO) {
        await loadDemo();
        mem.data[table] = (mem.data[table] || []).filter(r => String(r.id) !== String(id));
        return true;
      }
      const res = await withTimeout(api(`api/tables/${encodeURIComponent(table)}/${encodeURIComponent(id)}`, { method: 'DELETE' }));
      if (res.status === 401 || res.status === 403) await gererRefus(res);
      if (!res.ok && res.status !== 404) throw new Error(`Suppression impossible (${res.status})`);
      return true;
    }
  };

  /* ---------------- Paramètres société ---------------- */
  const Settings = {
    current: Object.assign({}, SOCIETE_DEFAUT),
    async load(force) {
      /* Les banques ajoutées par l'utilisateur sont chargées en même temps
         que les paramètres : elles sont disponibles dès l'affichage. */
      const chargerBanques = () => Banque.charger().catch(() => {});
      if (DEMO) {
        await loadDemo();
        await chargerBanques();
        const row = (mem.data.parametres || [])[0];
        Settings.current = Object.assign({}, SOCIETE_DEFAUT, row || {});
        return Settings.current;
      }
      try {
        const rows = await DB.all('parametres');
        const row = rows.find(r => r.cle === 'societe') || rows[0];
        if (row) {
          Settings.current = Object.assign({}, SOCIETE_DEFAUT, row);
          try { localStorage.setItem('sgt.societe', JSON.stringify(Settings.current)); } catch (e) { }
        } else if (!force) {
          try {
            const cached = JSON.parse(localStorage.getItem('sgt.societe') || 'null');
            if (cached) Settings.current = Object.assign({}, SOCIETE_DEFAUT, cached);
          } catch (e) { }
        }
      } catch (e) {
        console.warn('Paramètres non chargés', e.message);
        try {
          const cached = JSON.parse(localStorage.getItem('sgt.societe') || 'null');
          if (cached) Settings.current = Object.assign({}, SOCIETE_DEFAUT, cached);
        } catch (e2) { }
      }
      /* Les banques créées dans l'application doivent être disponibles
         sur toutes les pages, pas seulement en démonstration. */
      await chargerBanques();
      return Settings.current;
    },
    async save(data) {
      const row = Object.assign({}, Settings.current, data, { id: Settings.current.id || 'societe', cle: 'societe' });
      const saved = await DB.save('parametres', row);
      Settings.current = Object.assign({}, row, saved && saved.id ? { id: saved.id } : {});
      try { localStorage.setItem('sgt.societe', JSON.stringify(Settings.current)); } catch (e) { }
      return Settings.current;
    }
  };

  /* ---------------- Adresses imprimées sur les documents ----------------
     Une adresse est un lieu réel (siège, bureau, dépôt…). Chaque adresse
     précise sur quels documents elle s'imprime ; l'une d'elles est la
     principale : elle ouvre l'en-tête et reste en pied de page.
     Les anciens champs adresse1 / adresse2 restent alimentés pour tout code
     qui les lirait encore : aucune donnée existante n'est perdue. */
  const DOC_KEYS = [
    { key: 'facture', label: 'Factures (proforma, acompte, finale)', court: 'Factures' },
    { key: 'cotation', label: 'Cotations véhicule', court: 'Cotations' },
    { key: 'vehicule', label: 'Bons de commande véhicule', court: 'BC véhicule' },
    { key: 'livraison', label: 'Bons de livraison', court: 'Bons de livraison' },
    { key: 'commande', label: 'Bons de commande marchandises', court: 'BC marchandises' },
    { key: 'conteneur', label: 'Fiches conteneurs', court: 'Conteneurs' },
    { key: 'visa', label: 'Dossiers de visa (rapport et facture)', court: 'Visas' },
    { key: 'acte', label: 'Actes de vente de véhicules', court: 'Actes de vente' },
    { key: 'travail', label: 'Contrats de travail', court: 'Contrats' },
    { key: 'attestation', label: 'Attestations de service et de congé', court: 'Attestations' },
    { key: 'finance', label: 'Relevés de compte SGT', court: 'Relevés SGT' },
    { key: 'journal', label: 'Journal comptable', court: 'Journal' }
  ];

  const ADR = {
    KEYS: DOC_KEYS,

    /* Reprise des anciens champs adresse1 / adresse2 en deux adresses */
    depuisAnciens(s) {
      s = s || Settings.current;
      const arr = [];
      const a1 = String(s.adresse1 || '').trim();
      const a2 = String(s.adresse2 || '').trim();
      if (a1) {
        arr.push({
          id: 'adr-siege', libelle: 'Siège social', ligne1: a1, ligne2: '',
          telephone: String(s.telephone || '').trim(), email: String(s.email1 || '').trim(),
          documents: ['tous'], principal: true
        });
      }
      if (a2) {
        arr.push({
          id: 'adr-bureau', libelle: 'Bureau', ligne1: a2, ligne2: '',
          telephone: String(s.telephone || '').trim(), email: String(s.email2 || '').trim(),
          documents: ['tous'], principal: false
        });
      }
      return arr;
    },

    normalize(a, i) {
      a = a || {};
      let docs = a.documents;
      if (Array.isArray(docs)) docs = docs.slice();
      else if (String(docs || 'tous') === 'tous') docs = ['tous'];
      else docs = String(docs || '').split(',').map(x => x.trim()).filter(Boolean);
      return {
        id: a.id || ('adr-' + (i + 1)),
        libelle: String(a.libelle || '').trim(),
        ligne1: String(a.ligne1 || '').trim(),
        ligne2: String(a.ligne2 || '').trim(),
        telephone: String(a.telephone || '').trim(),
        email: String(a.email || '').trim(),
        /* Une liste vide est conservée telle quelle : c'est l'état « aucun
           document coché » pendant la saisie. L'enregistrement refuse cet état. */
        documents: docs,
        principal: !!a.principal
      };
    },

    /* Liste courante : adresses enregistrées, sinon reprise des anciens champs */
    list() {
      const stored = U.parseArray(Settings.current.adresses);
      const src = stored.length ? stored : ADR.depuisAnciens();
      const arr = src.map(ADR.normalize);
      if (arr.length && !arr.some(a => a.principal)) arr[0].principal = true;
      return arr;
    },

    appliesTo(a, docKey) {
      if (!docKey) return true;
      const docs = (a && a.documents) || [];
      /* Aucun document coché : cette adresse ne s'imprime nulle part */
      if (!docs.length) return false;
      return docs.some(d => d === 'tous' || d === docKey);
    },

    /* Adresses retenues pour un document. Si aucune adresse ne le vise
       explicitement, on imprime la principale : un document sans adresse
       serait inutilisable. */
    forDoc(docKey) {
      const all = ADR.list();
      const sel = all.filter(a => ADR.appliesTo(a, docKey));
      if (sel.length) return sel;
      const p = all.find(a => a.principal) || all[0];
      return p ? [p] : [];
    },

    principale(docKey) {
      const sel = ADR.forDoc(docKey);
      return sel.find(a => a.principal) || sel[0] || null;
    },

    secondaires(docKey) {
      const p = ADR.principale(docKey);
      return ADR.forDoc(docKey).filter(a => a.id !== (p && p.id));
    },

    lignes(a) { return [a && a.ligne1, a && a.ligne2].filter(Boolean); },

    /* Adresse condensée sur une ligne (pied de page) */
    resume(a) { return a ? ADR.lignes(a).join(' — ') : ''; },

    /* Libellé lisible des documents visés */
    documentsLabel(a) {
      const docs = (a && a.documents) || ['tous'];
      if (docs.some(d => d === 'tous')) return 'Tous les documents';
      return docs.map(d => {
        const k = DOC_KEYS.find(x => x.key === d);
        return k ? k.court : d;
      }).join(', ');
    },

    /* Miroir des anciens champs : ne remplace que ce que l'adresse définit */
    syncLegacy(adresses) {
      const arr = (adresses || []).map(ADR.normalize);
      const p = arr.find(a => a.principal) || arr[0];
      const out = {};
      if (!p) return out;
      if (p.ligne1) out.adresse1 = p.ligne1;
      out.adresse2 = p.ligne2 || '';
      return out;
    },

    nouvelle() {
      return {
        id: U.uid(), libelle: '', ligne1: '', ligne2: '',
        telephone: Settings.current.telephone || '',
        email: Settings.current.email1 || '',
        documents: ['tous'], principal: false
      };
    }
  };

  /* ---------------- Numérotation des documents ---------------- */
  const NUM = {
    async next(table, prefix, year) {
      const y = year || new Date().getFullYear();
      const rows = await DB.all(table);
      const re = new RegExp('^' + prefix + '-' + y + '-(\\d{3,})$');
      let max = 0;
      rows.forEach(r => {
        const num = r.numero || '';
        const m = num.match(re);
        if (m) max = Math.max(max, parseInt(m[1], 10));
      });
      return `${prefix}-${y}-${String(max + 1).padStart(3, '0')}`;
    }
  };

  /* ---------------- UI : toasts, modales, confirmations ---------------- */
  const UI = {
    toast(msg, kind = 'ok', ms = 3600) {
      let wrap = document.getElementById('toasts');
      if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
      const el = document.createElement('div');
      el.className = 'toast ' + kind;
      const ic = kind === 'err' ? 'fa-circle-exclamation' : kind === 'info' ? 'fa-circle-info' : 'fa-circle-check';
      el.innerHTML = `<i class="fa-solid ${ic}"></i><div>${U.esc(msg)}</div>`;
      wrap.appendChild(el);
      setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = '.2s'; }, ms);
      setTimeout(() => el.remove(), ms + 260);
    },

    modal(opts) {
      const backdrop = document.getElementById('modalBackdrop');
      const box = document.getElementById('modal');
      box.className = 'modal ' + (opts.size || '');
      box.innerHTML = `
        <div class="modal-head">
          <div><h3>${U.esc(opts.title || '')}</h3>${opts.subtitle ? `<p>${U.esc(opts.subtitle)}</p>` : ''}</div>
          <button class="modal-close" type="button" aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="modal-body">${opts.body || ''}</div>
        ${opts.footer === false ? '' : `<div class="modal-foot">${opts.footer || ''}</div>`}`;
      backdrop.classList.add('show');
      document.body.style.overflow = 'hidden';
      const close = () => UI.closeModal();
      box.querySelector('.modal-close').onclick = close;
      backdrop.onclick = (e) => { if (e.target === backdrop && opts.dismissible !== false) close(); };
      const onKey = (e) => { if (e.key === 'Escape' && opts.dismissible !== false) { close(); document.removeEventListener('keydown', onKey); } };
      document.addEventListener('keydown', onKey);
      if (typeof opts.onMount === 'function') opts.onMount(box, close);
      return { box, close };
    },

    closeModal() {
      const backdrop = document.getElementById('modalBackdrop');
      if (!backdrop) return;
      backdrop.classList.remove('show');
      document.body.style.overflow = '';
      const box = document.getElementById('modal');
      if (box) box.innerHTML = '';
    },

    confirm(opts) {
      return new Promise(resolve => {
        const { close } = UI.modal({
          size: 'sm',
          title: opts.title || 'Confirmer',
          body: `<p class="small" style="color:#46586f">${U.esc(opts.message || '')}</p>`,
          footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
                   <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-act="yes">${U.esc(opts.confirm || 'Confirmer')}</button>`,
          onMount(box, closeFn) {
            box.querySelector('[data-act=no]').onclick = () => { closeFn(); resolve(false); };
            box.querySelector('[data-act=yes]').onclick = () => { closeFn(); resolve(true); };
          }
        });
        void close;
      });
    },

    empty(title, text, actionHtml) {
      return `<div class="empty"><i class="fa-regular fa-folder-open"></i><strong>${U.esc(title)}</strong>
        <p>${U.esc(text || '')}</p>${actionHtml || ''}</div>`;
    },

    loading(text) {
      return `<div style="padding:40px;text-align:center"><div class="loading-inline" style="justify-content:center">
        <span class="spinner" style="border-color:rgba(11,32,56,.2);border-top-color:#12203a"></span>${U.esc(text || 'Chargement…')}</div></div>`;
    },

    badgeForFacture(f) {
      const t = { proforma: ['b-proforma', 'Proforma'], acompte: ['b-acompte', 'Acompte'], finale: ['b-finale', 'Finale'] }[f.type] || ['b-brouillon', f.type];
      const s = { brouillon: 'b-brouillon', envoyee: 'b-envoyee', payee: 'b-payee', annulee: 'b-annulee' }[f.statut] || 'b-brouillon';
      const label = { brouillon: 'Brouillon', envoyee: 'Envoyée', payee: 'Payée', annulee: 'Annulée' }[f.statut] || f.statut;
      return `<span class="badge ${t[0]}">${t[1]}</span> <span class="badge ${s}">${label}</span>`;
    },

    statutClass(s) {
      return { Livré: 'b-livree', livree: 'b-livree', 'En transit': 'b-transit', Arrivé: 'b-envoyee', Dédouané: 'b-ok', Commande: 'b-brouillon', Cotation: 'b-cotation', Annulé: 'b-annulee', annulee: 'b-annulee', en_cours: 'b-en_cours', livree2: 'b-livree' }[s] || 'b-brouillon';
    }
  };

  /* ---------------- Message de bienvenue à la connexion ---------------- */
  const Bienvenue = {
    CLE: 'sgt.bienvenue',
    dejaVue() {
      try { return sessionStorage.getItem(Bienvenue.CLE) === '1'; } catch (e) { return false; }
    },
    marquer() { try { sessionStorage.setItem(Bienvenue.CLE, '1'); } catch (e) { } },
    /* Affiché une fois par session : la navigation entre les pages ne le réaffiche pas */
    afficher(force) {
      if (!force && Bienvenue.dejaVue()) return false;
      const s = Settings.current;
      const old = document.getElementById('welcome');
      if (old) old.remove();

      const el = document.createElement('div');
      el.className = 'welcome';
      el.id = 'welcome';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-labelledby', 'welcomeTitle');
      el.innerHTML = `
        <div class="welcome-card">
          <img class="welcome-logo" src="${LOGO}" alt="Logo SELEX GÉNÉRAL TRADING">
          <div class="welcome-eyebrow">Bienvenue dans</div>
          <h2 class="welcome-title" id="welcomeTitle">SELEX GÉNÉRAL TRADING</h2>
          <div class="welcome-tag">Commerce Général · Import-Export &amp; Logistique</div>
          <div class="welcome-slogan">« Plus qu’un fournisseur ! »</div>
          <button class="btn btn-gold welcome-btn" data-welcome="ok" type="button">
            <i class="fa-solid fa-arrow-right-to-bracket"></i> Entrer dans l’application
          </button>
          <div class="welcome-foot">
            ${U.esc(s.telephone || '')} · ${U.esc(s.email1 || '')}<br>
            Kinshasa — RDC
          </div>
        </div>`;
      document.body.appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));

      const fermer = () => {
        Bienvenue.marquer();
        el.classList.remove('show');
        setTimeout(() => el.remove(), 320);
        document.removeEventListener('keydown', onKey);
      };
      const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); fermer(); } };
      el.querySelector('[data-welcome=ok]').onclick = fermer;
      el.onclick = (e) => { if (e.target === el) fermer(); };
      document.addEventListener('keydown', onKey);
      setTimeout(() => { const b = el.querySelector('[data-welcome=ok]'); if (b) b.focus(); }, 360);
      return true;
    }
  };

  /* ---------------- Shell : navigation commune ---------------- */
  const NAV = [
    { group: 'Pilotage' },
    { href: 'index.html', key: 'dashboard', label: 'Tableau de bord', icon: 'fa-gauge-high' },
    { group: 'Ventes & documents' },
    { href: 'factures.html', key: 'factures', label: 'Factures', icon: 'fa-file-invoice-dollar' },
    { href: 'clients.html', key: 'clients', label: 'Clients', icon: 'fa-users' },
    { href: 'commandes.html', key: 'commandes', label: 'Commandes', icon: 'fa-boxes-stacked' },
    { href: 'livraisons.html', key: 'livraisons', label: 'Bons de livraison', icon: 'fa-truck-fast' },
    { href: 'visas.html', key: 'visas', label: 'Gestion des visas', icon: 'fa-passport' },
    { group: 'Import & trésorerie' },
    { href: 'vehicules.html', key: 'vehicules', label: 'Automobile', icon: 'fa-car-side' },
    { href: 'actes.html', key: 'actes', label: 'Actes de vente', icon: 'fa-file-contract' },
    { href: 'conteneurs.html', key: 'conteneurs', label: 'Conteneurs', icon: 'fa-ship' },
    { href: 'comptabilite.html', key: 'comptabilite', label: 'Comptabilité', icon: 'fa-scale-balanced' },
    { href: 'finances.html', key: 'finances', label: 'Finances SGT', icon: 'fa-piggy-bank' },
    { group: 'Administration' },
    { href: 'ressources-humaines.html', key: 'rh', label: 'Ressources humaines', icon: 'fa-users-gear' },
    { href: 'parametres.html', key: 'parametres', label: 'Paramètres', icon: 'fa-gear' }
  ];

  /* ---------------- Identité de la session affichée ---------------- */
  function utilisateurCourant() {
    return (window.SGT_AUTH && window.SGT_AUTH.utilisateur()) || null;
  }
  function nomUtilisateur() {
    const u = utilisateurCourant();
    if (!u) return 'Utilisateur';
    return u.nom || String(u.email || '').split('@')[0] || 'Utilisateur';
  }
  function initiales() {
    const nom = nomUtilisateur().replace(/[._-]+/g, ' ').trim();
    const mots = nom.split(/\s+/).filter(Boolean);
    if (!mots.length) return '?';
    if (mots.length === 1) return mots[0].slice(0, 2).toUpperCase();
    return (mots[0][0] + mots[mots.length - 1][0]).toUpperCase();
  }
  function libelleRole() {
    const u = utilisateurCourant();
    if (!u) return '';
    return { admin: 'Administrateur', gestionnaire: 'Gestionnaire', lecteur: 'Lecture seule' }[u.role] || u.role;
  }

  const Shell = {
    mount(opts) {
      const s = Settings.current;
      const navHtml = NAV.map(item => {
        if (item.group) return `<div class="nav-group">${item.group}</div>`;
        const active = item.key === opts.page ? ' active' : '';
        return `<a class="nav-link${active}" href="${item.href}"><i class="fa-solid ${item.icon}"></i><span>${item.label}</span></a>`;
      }).join('');

      document.body.innerHTML = `
        <div class="app">
          <aside class="sidebar" id="sidebar">
            <div class="brand">
              <img class="brand-logo" src="${LOGO}" alt="Logo SELEX GÉNÉRAL TRADING">
              <div>
                <div class="brand-name">SELEX<br>Général Trading</div>
                <div class="brand-sub">Commerce Général import - export &amp; Logistique</div>
                <div class="brand-tag">Plus qu’un fournisseur !</div>
              </div>
            </div>
            <nav class="nav">${navHtml}</nav>
            <div class="sidebar-user">
              <div class="sidebar-user-avatar" aria-hidden="true">${U.esc(initiales())}</div>
              <div class="sidebar-user-info">
                <div class="sidebar-user-name">${U.esc(nomUtilisateur())}</div>
                <div class="sidebar-user-role">${U.esc(libelleRole())}</div>
              </div>
              <button class="sidebar-user-out" id="btnLogout" type="button" title="Se déconnecter" aria-label="Se déconnecter">
                <i class="fa-solid fa-right-from-bracket"></i>
              </button>
            </div>
            <div class="sidebar-foot">
              <strong>Kinshasa — RDC</strong>
              ${U.esc(s.telephone)}<br>${U.esc(s.email1)}
            </div>
          </aside>
          <div class="backdrop" id="backdrop"></div>
          <div class="main">
            <header class="topbar">
              <button class="burger" id="burger" aria-label="Ouvrir le menu"><i class="fa-solid fa-bars"></i></button>
              <div>
                <div class="topbar-title">${U.esc(opts.title || '')}</div>
                <div class="topbar-sub">${U.esc(opts.subtitle || '')}</div>
              </div>
              <div class="topbar-actions">${opts.actions || ''}</div>
            </header>
            <main class="page-content" id="page"></main>
          </div>
        </div>
        <div class="toast-wrap" id="toasts"></div>
        <div class="modal-backdrop" id="modalBackdrop"><div class="modal" id="modal"></div></div>`;

      const sidebar = document.getElementById('sidebar');
      const backdrop = document.getElementById('backdrop');
      document.getElementById('burger').onclick = () => { sidebar.classList.toggle('open'); backdrop.classList.toggle('show'); };
      backdrop.onclick = () => { sidebar.classList.remove('open'); backdrop.classList.remove('show'); };

      const btnLogout = document.getElementById('btnLogout');
      if (btnLogout) {
        btnLogout.onclick = async () => {
          const ok = await UI.confirm({
            title: 'Se déconnecter',
            message: 'Voulez-vous fermer votre session ?',
            confirm: 'Se déconnecter',
            danger: true
          });
          if (!ok) return;
          btnLogout.disabled = true;
          window.SGT_AUTH.deconnexion();
        };
      }
      if (DEMO) {
        const bar = document.createElement('div');
        bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:300;background:#a9740a;color:#fff;font-size:11.5px;font-weight:600;text-align:center;padding:4px 8px';
        bar.textContent = 'Mode démonstration — données fictives, aucun enregistrement effectué';
        document.body.appendChild(bar);
      }

      /* Message de bienvenue : une fois par session, sur la première page ouverte.
         ?bienvenue=1 permet de le revoir volontairement. */
      Bienvenue.afficher(/[?&]bienvenue=1/.test(location.search));

      return document.getElementById('page');
    }
  };

  /* ---------------- Mise en page des documents (PDF) ---------------- */
  function refsSociete() {
    const s = Settings.current;
    const l1 = [s.adresse1].filter(Boolean).join(' · ');
    return { s, l1 };
  }

  window.SELEX = {
    DEMO, U, DB, Settings, NUM, UI, Shell, NAV, SOCIETE_DEFAUT, DEVISES, LOGO, Bienvenue,
    BANQUES, Banque, MODES, ADR,
    montantEnLettres, refsSociete,
    // raccourcis fréquents
    esc: U.esc, money: U.money, fmt: U.fmt
  };
})();
