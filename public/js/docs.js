/* =========================================================
   SELEX — Moteur de documents & logique métier
   Calculs de factures/dossiers, rendu des documents, PDF
   ========================================================= */
(function () {
  'use strict';
  const { U, Settings, DB, NUM, UI } = window.SELEX;

  /* ================= Calculs ================= */
  const BIZ = {
    lignes(list) {
      return U.parseArray(list).map(l => ({
        designation: l.designation || '',
        quantite: U.n(l.quantite),
        unite: l.unite || 'U',
        prix: U.n(l.prix)
      }));
    },
    compute(f) {
      const lignes = BIZ.lignes(f.lignes);
      const sousTotal = lignes.reduce((s, l) => s + l.quantite * l.prix, 0);
      const remise = U.n(f.remise);
      const base = Math.max(0, sousTotal - remise);
      const tvaTaux = U.n(f.tva_taux);
      const tva = base * tvaTaux / 100;
      const total = base + tva;
      const dejaPaye = U.n(f.deja_paye);
      const net = Math.max(0, total - dejaPaye);
      return { lignes, sousTotal, remise, base, tvaTaux, tva, total, dejaPaye, net };
    },
    paidFor(paiements, factureId) {
      return (paiements || []).filter(p => String(p.facture_id) === String(factureId))
        .reduce((s, p) => s + U.n(p.montant), 0);
    },
    vehiclePaid(paiements, vehiculeId) {
      return (paiements || []).filter(p => String(p.vehicule_id) === String(vehiculeId))
        .reduce((s, p) => s + U.n(p.montant), 0);
    },
    /* Factures rattachées à un dossier véhicule.
       Le lien se fait par vehicule_id ; les factures anciennes, créées avant
       l'existence de ce champ, sont reconnues par le nom du client — comme
       dans la liste du dossier. */
    facturesVehicule(factures, v) {
      if (!v) return [];
      const id = String(v.id || '');
      const nom = String(v.client_nom || '').trim().toLowerCase();
      return (factures || []).filter(f => {
        if (f.vehicule_id) return String(f.vehicule_id) === id;
        return !!nom && String(f.client_nom || '').trim().toLowerCase() === nom;
      });
    },
    /* Montant encaissé sur un ensemble de factures. */
    encaisseFactures(docs, paiements) {
      return (docs || []).reduce((s, x) => s + BIZ.encaisseFacture(x, paiements), 0);
    },
    /* Montant encaissé sur une seule facture.
       L'argent reçu est porté par deux écritures :
         · le « déjà versé » de la facture (`deja_paye`) ;
         · les paiements enregistrés sur cette facture (`facture_id`).
       Elles s'additionnent : un acompte déjà versé, puis le règlement du net
       à payer, sont bien deux versements successifs.
       Exception sur une facture FINALE : son `deja_paye` ne représente aucun
       versement, il ne fait que déduire les acomptes déjà réglés. Leur argent
       est déjà porté par les factures d'acompte ; l'ajouter ici le compterait
       deux fois.
       Le montant retenu ne dépasse jamais le total de la facture. */
    encaisseFacture(f, paiements) {
      if (!f) return 0;
      const c = BIZ.compute(f);
      const paye = BIZ.paidFor(paiements, f.id);
      const recu = f.type === 'finale' ? paye : U.n(f.deja_paye) + paye;
      return Math.min(c.total, recu);
    },
    /* Montant réellement encaissé sur un dossier véhicule : ce que portent
       ses factures, plus les paiements rattachés au dossier lui-même et non
       déjà comptés par une de ses factures. */
    encaisseVehicule(factures, paiements, v) {
      if (!v) return 0;
      const docs = BIZ.facturesVehicule(factures, v);
      const idsDocs = new Set(docs.map(d => String(d.id)));
      const viaFactures = BIZ.encaisseFactures(docs, paiements);
      const viaDossier = (paiements || [])
        .filter(p => String(p.vehicule_id || '') === String(v.id)
          && !idsDocs.has(String(p.facture_id || '')))
        .reduce((s, p) => s + U.n(p.montant), 0);
      return viaFactures + viaDossier;
    },
    /* Frais de douane seuls (la TVA n'y est plus incluse).
       Compatibilité : les anciens dossiers stockaient « douane + TVA » dans douane_tva. */
    vehiculeDouane(v) {
      if (v.douane !== undefined && v.douane !== null && v.douane !== '') return U.n(v.douane);
      return U.n(v.douane_tva) + U.n(v.douane);
    },
    /* Frais de manutention — appliqués uniquement si vous les saisissez */
    vehiculeManutention(v) {
      return U.n(v.manutention);
    },
    /* Montant de la commande hors TVA (manutention incluse si saisie) */
    vehiculeSousTotal(v) {
      return U.n(v.prix_vehicule) + U.n(v.fret) + BIZ.vehiculeDouane(v)
        + U.n(v.autres_frais) + BIZ.vehiculeManutention(v);
    },
    vehiculeTvaTaux(v) {
      /* Aucun taux par défaut : la TVA n'existe que si vous la saisissez */
      return U.n(v.tva_taux);
    },
    /* TVA appliquée uniquement si vous l'activez ET saisissez un taux */
    vehiculeTva(v) {
      if (!v.tva_active) return 0;
      const taux = BIZ.vehiculeTvaTaux(v);
      if (taux <= 0) return 0;
      return BIZ.vehiculeSousTotal(v) * taux / 100;
    },
    vehiculeTotal(v) {
      return BIZ.vehiculeSousTotal(v) + BIZ.vehiculeTva(v);
    },
    /* Regroupe les factures d'un même dossier (proforma + acomptes + finale) */
    dossier(factures, f) {
      const rootId = f.parent_id || f.id;
      const all = (factures || []).filter(x => x.id === rootId || String(x.parent_id) === String(rootId));
      const root = (factures || []).find(x => x.id === rootId) || f;
      const acomptes = all.filter(x => x.type === 'acompte');
      const finale = all.find(x => x.type === 'finale');
      return { root, all, acomptes, finale };
    },
    /* Montant total du projet : proforma d'origine, sinon totale de la facture courante */
    projetTotal(factures, f) {
      const d = BIZ.dossier(factures, f);
      const base = BIZ.compute(d.root);
      return base.total;
    },
    /* Somme déjà facturée sur le dossier : acomptes + finale (hors proforma) */
    dejaFacture(factures, f) {
      const d = BIZ.dossier(factures, f);
      return d.all.filter(x => x.type === 'acompte' || x.type === 'finale')
        .reduce((s, x) => s + BIZ.compute(x).total, 0);
    },
    situation(factures, paiements, f) {
      const projet = BIZ.projetTotal(factures, f);
      const d = BIZ.dossier(factures, f);
      /* Les « déjà versés » portés par une facture comptent comme de l'argent
         reçu, au même titre que les paiements enregistrés. */
      const encaisse = BIZ.encaisseFactures(d.all, paiements);
      const facture = BIZ.dejaFacture(factures, f);
      return { projet, encaisse, facture, reste: Math.max(0, projet - encaisse), resteAffacturer: Math.max(0, projet - facture) };
    },
    statutPaiement(total, paye) {
      if (total <= 0) return 'brouillon';
      if (paye <= 0.009) return 'impayee';
      if (paye + 0.01 >= total) return 'solde';
      return 'b-envoyee';
    },
    /* Un dossier reste une cotation tant que le client ne l'a pas acceptée */
    estCotation(v) {
      return String((v && v.statut) || '') === 'Cotation';
    },
    /* Numéro lisible du dossier : bon de commande s'il existe, sinon la cotation */
    numeroVehicule(v) {
      if (!v) return '—';
      return v.numero_commande || v.numero || '—';
    },
    /* ---- Visas ----
       Le montant dû pour une demande de visa additionne trois postes :
       les frais consulaires (payés à l'ambassade), les frais de service
       SELEX (l'accompagnement) et d'éventuels frais annexes (traduction,
       légalisation, photos, rendez-vous). */
    visaTotal(v) {
      if (!v) return 0;
      return U.n(v.frais_consulaire) + U.n(v.frais_service) + U.n(v.autres_frais);
    },
    /* Montant réellement encaissé sur une demande de visa. */
    paidForVisa(paiements, visaId) {
      return (paiements || []).filter(p => String(p.visa_id) === String(visaId))
        .reduce((s, p) => s + U.n(p.montant), 0);
    },
    visaSolde(v, paiements) {
      return Math.max(0, BIZ.visaTotal(v) - BIZ.paidForVisa(paiements, v && v.id));
    },
    /* Lignes de facturation d'une demande de visa : chaque poste payant
       devient une ligne du document remis au client. */
    visaLignes(v) {
      if (!v) return [];
      const dest = String(v.destination || '').trim();
      const suffixe = dest ? ' — ' + dest : '';
      const out = [];
      if (U.n(v.frais_consulaire) > 0) out.push({ designation: 'Frais consulaires' + suffixe, quantite: 1, unite: 'Forfait', prix: U.n(v.frais_consulaire) });
      if (U.n(v.frais_service) > 0) out.push({ designation: 'Frais de service et accompagnement du dossier' + suffixe, quantite: 1, unite: 'Forfait', prix: U.n(v.frais_service) });
      if (U.n(v.autres_frais) > 0) out.push({ designation: 'Frais annexes (traduction, légalisation, photos, rendez-vous)' + suffixe, quantite: 1, unite: 'Forfait', prix: U.n(v.autres_frais) });
      if (!out.length) out.push({ designation: 'Frais de dossier visa' + suffixe, quantite: 1, unite: 'Forfait', prix: BIZ.visaTotal(v) });
      return out;
    }
  };

  /* ================= Rendu document ================= */
  const TITRES = {
    proforma: 'FACTURE PROFORMA',
    acompte: 'FACTURE D’ACOMPTE',
    finale: 'FACTURE FINALE',
    livraison: 'BON DE LIVRAISON',
    cotation: 'COTATION',
    vehicule: 'BON DE COMMANDE VÉHICULE',
    commande: 'BON DE COMMANDE',
    visa: 'FACTURE — FRAIS DE VISA'
  };

  /* Mode de règlement lisible : « Banque : EQUITY BCDC » quand l'opération
     a été passée par une banque ou une institution de microfinance. */
  function libelleModeDoc(t) {
    const mode = String((t && t.mode) || '').trim();
    const banque = String((t && t.banque) || '').trim();
    if (mode === 'Banque') return banque ? 'Banque : ' + banque : 'Banque';
    return mode || '—';
  }

  /* En-tête commun. `docKey` indique le type de document : il détermine
     quelles adresses de l'administration s'impriment ici. */
  function enteteDoc(titre, numero, extra, docKey) {
    const s = Settings.current;
    const logo = window.SELEX.LOGO;
    const ADR = window.SELEX.ADR;
    const main = ADR.principale(docKey);
    const autres = ADR.secondaires(docKey);
    const l1 = main ? ADR.lignes(main) : [s.adresse1, s.adresse2].filter(Boolean);
    const tel = (main && main.telephone) || s.telephone || '';
    const mail = (main && main.email) || s.email1 || '';
    const ville = s.ville_pays || 'Kinshasa — RDC';
    return `
      <div class="doc-band">
        <div class="doc-logo-wrap"><img class="doc-logo" src="${logo}" alt="Logo SELEX GÉNÉRAL TRADING"></div>
        <div class="doc-co">
          <div class="doc-co-name">${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</div>
          <div class="doc-co-tag">Commerce général · Import-Export & Logistique</div>
          <div class="doc-co-lines">
            ${l1.map(x => U.esc(x)).join('<br>')}${l1.length ? '<br>' : ''}
            Tél. ${U.esc(tel)} · ${U.esc(mail)}
            ${autres.length ? `<br><span class="doc-co-more">${autres.map(a => U.esc(a.libelle ? a.libelle + ' : ' : '') + U.esc(ADR.resume(a))).join(' · ')}</span>` : ''}
          </div>
        </div>
        <div class="doc-doc-title">
          <h2>${U.esc(titre)}</h2>
          <div class="no">N° ${U.esc(numero || '—')}</div>
          <div style="font-size:9px;color:#9fb2c8;margin-top:5px;letter-spacing:.1em">${U.esc(String(ville).toUpperCase())}</div>
          ${extra || ''}
        </div>
      </div>
      <div class="doc-gold-rule"></div>`;
  }

  function piedDoc(docKey) {
    const s = Settings.current;
    const ADR = window.SELEX.ADR;
    const main = ADR.principale(docKey);
    const adresse = main ? ADR.resume(main) : (s.adresse1 || '');
    const tel = (main && main.telephone) || s.telephone || '';
    const mail = (main && main.email) || s.email1 || '';
    return `<div class="doc-foot">
      <div class="doc-foot-brand">« Plus qu’un fournisseur »</div>
      ${U.esc(s.nom || '')} · RCCM ${U.esc(s.rccm || '')} · ID. NAT. ${U.esc(s.id_nat || '')} · N° IMPÔT ${U.esc(s.impot || '')}<br>
      ${U.esc(adresse)} — ${U.esc(tel)} — ${U.esc(mail)}
    </div>`;
  }

  /* ---------------- Signature et cachet officiels ----------------
     Le trait de signature et le cachet rond sont des images détourées
     (fond transparent) placées sur chaque document. Ils remplacent les
     anciens cadres vides « La Direction ». */
  const IMG_SIGNATURE = new URL('images/signature.png', document.baseURI).href;
  const IMG_CACHET = new URL('images/cachet.png', document.baseURI).href;

  /* Préchargement : html2canvas capture le document juste après sa
     création. Sans ce cache, l'image pouvait manquer sur le premier PDF. */
  function precharger() {
    [IMG_SIGNATURE, IMG_CACHET].forEach(src => {
      const i = new Image();
      i.src = src;
    });
  }
  precharger();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', precharger);
  }

  /* Bloc « Pour SELEX » : trait de signature manuscrite recouvert du
     cachet officiel, comme sur un document papier signé. */
  function signataire(role) {
    const s = Settings.current;
    return `<div class="doc-sign doc-sign-officiel">
      <strong>Pour ${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</strong>
      <div class="doc-sign-marque">
        <img class="doc-sign-trait" src="${IMG_SIGNATURE}" alt="" decoding="sync">
        <img class="doc-cachet" src="${IMG_CACHET}" alt="Cachet officiel SELEX GÉNÉRAL TRADING" decoding="sync">
      </div>
      <span class="doc-sign-role">${U.esc(role || 'La Direction')}</span>
    </div>`;
  }

  function blocClient(client, meta) {
    return `
      <div class="doc-parties">
        <div class="doc-party">
          <div class="doc-label">Client</div>
          <div class="pname">${U.esc(client.nom || 'Client non renseigné')}</div>
          <div class="pdet">
            ${client.adresse ? U.esc(client.adresse) + '<br>' : ''}
            ${client.telephone ? 'Tél. ' + U.esc(client.telephone) + '<br>' : ''}
            ${client.email ? U.esc(client.email) : ''}
          </div>
        </div>
        <div class="doc-party meta">
          <div class="doc-label">Détails du document</div>
          ${meta.map(m => `<div class="doc-meta-row"><span>${U.esc(m[0])}</span><span>${U.esc(m[1])}</span></div>`).join('')}
        </div>
      </div>`;
  }

  function tableLignes(lignes, devise, withPrix) {
    const rows = lignes.map((l, i) => `
      <tr>
        <td style="width:26px;color:#8b9ab0">${i + 1}</td>
        <td>${U.esc(l.designation || '—')}</td>
        <td class="r">${U.fmt(l.quantite, l.quantite % 1 === 0 ? 0 : 2)}${l.unite && l.unite !== 'U' ? ' ' + U.esc(l.unite) : ''}</td>
        ${withPrix ? `<td class="r">${U.fmt(l.prix)}</td><td class="r"><strong>${U.fmt(l.quantite * l.prix)}</strong></td>` : ''}
      </tr>`).join('');
    return `
      <div class="doc-table-wrap">
        <table class="doc-table">
          <thead><tr><th style="width:26px">#</th><th>Désignation</th><th class="r" style="width:74px">Qté</th>
          ${withPrix ? `<th class="r" style="width:92px">P.U. (${U.deviseSym(devise)})</th><th class="r" style="width:104px">Montant</th>` : ''}
          </tr></thead>
          <tbody>${rows || `<tr><td colspan="5" style="color:#8b9ab0">Aucune ligne</td></tr>`}</tbody>
        </table>
      </div>`;
  }

  function blocTotaux(f, c, extraRows) {
    const dev = f.devise || Settings.current.devise;
    const rows = [];
    rows.push(`<div class="dt"><span>Sous-total</span><span>${U.fmt(c.sousTotal)} ${U.deviseSym(dev)}</span></div>`);
    if (c.remise > 0) rows.push(`<div class="dt"><span>Remise</span><span>− ${U.fmt(c.remise)} ${U.deviseSym(dev)}</span></div>`);
    if (c.tvaTaux > 0) rows.push(`<div class="dt"><span>TVA ${U.fmt(c.tvaTaux, 0)} %</span><span>${U.fmt(c.tva)} ${U.deviseSym(dev)}</span></div>`);
    rows.push(`<div class="dt grand"><span>TOTAL ${f.type === 'acompte' ? 'DE L’ACOMPTE' : ''}</span><span>${U.fmt(c.total)} ${U.deviseSym(dev)}</span></div>`);
    if (c.dejaPaye > 0) rows.push(`<div class="dt paid"><span>Déjà versé</span><span>− ${U.fmt(c.dejaPaye)} ${U.deviseSym(dev)}</span></div>`);
    rows.push(`<div class="dt net"><span>${c.dejaPaye > 0 ? 'NET À PAYER' : 'MONTANT TOTAL'}</span><span>${U.fmt(c.net)} ${U.deviseSym(dev)}</span></div>`);
    if (extraRows) rows.push(extraRows);
    return `<div class="doc-totals">${rows.join('')}</div>`;
  }

  /* ================= Briques des documents RH =================
     Un modèle imprimé sans aucune saisie doit rester utilisable : chaque
     champ laissé vide s'imprime en pointillés, à compléter à la main. */
  function vp(v, n) {
    const t = String(v == null ? '' : v).trim();
    if (t) return U.esc(t);
    return `<span class="rh-vide">${'…'.repeat(n || 26)}</span>`;
  }

  /* Table libellé / valeur. Les lignes sans valeur restent affichées : sur un
     modèle vierge, le libellé et sa ligne de pointillés sont l'information. */
  function blocFiche(titre, rows) {
    const l = (rows || []).filter(Boolean);
    if (!l.length) return '';
    return `
      <div style="padding:12px 26px 0">
        <div class="doc-label">${U.esc(titre)}</div>
        <table class="doc-table" style="margin-top:2px">
          <tbody>${l.map(r => `<tr>
            <td style="width:40%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
            <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${r[1]}</td>
          </tr>`).join('')}</tbody>
        </table>
      </div>`;
  }

  /* Article de contrat : numéro, intitulé, texte. `texte` est déjà échappé
     par l'appelant, qui y insère les valeurs du formulaire. */
  function article(num, titre, texte) {
    return `<div class="rh-art">
      <div class="rh-art-t">${num ? U.esc(num) + '. ' : ''}${U.esc(titre)}</div>
      <p>${texte}</p>
    </div>`;
  }

  /* « Fait à …, le … » : clôt la rédaction avant les signatures. */
  function faitA(lieu, date) {
    return `<div class="rh-fait">Fait à ${vp(lieu, 14)}, le ${vp(date ? U.dateLong(date) : '', 16)}</div>`;
  }

  const DOC = {
    /* --- Facture (proforma / acompte / finale) --- */
    facture(f, opts) {
      opts = opts || {};
      const c = BIZ.compute(f);
      const dev = f.devise || Settings.current.devise;
      const meta = [
        ['Date', U.dateLong(f.date)],
        ['Échéance', f.echeance ? U.dateLong(f.echeance) : 'À réception'],
        ['Devise', dev],
        ['Statut', { brouillon: 'Brouillon', envoyee: 'Envoyée', payee: 'Payée', annulee: 'Annulée' }[f.statut] || 'Brouillon']
      ];
      const situation = opts.situation;
      if (situation) meta.push(['Total du dossier', U.money0(situation.projet, dev)]);

      const extraTotals = situation && f.type !== 'finale'
        ? `<div class="dt" style="font-size:9.6px;color:#7a8aa0;border-top:1px dashed #e6ebf2;margin-top:4px;padding-top:5px">
             <span>Solde du dossier après acompte</span><span>${U.fmt(situation.projet - situation.encaisse)} ${U.deviseSym(dev)}</span></div>`
        : '';

      return `
        ${enteteDoc(TITRES[f.type] || 'FACTURE', f.numero, '', 'facture')}
        ${blocClient({ nom: f.client_nom, adresse: f.client_adresse, telephone: f.client_telephone, email: f.client_email }, meta)}
        ${f.objet ? `<div style="padding:10px 26px 0"><div class="doc-label">Objet</div>
          <div style="font-size:11px;font-weight:600">${U.esc(f.objet)}</div></div>` : ''}
        ${tableLignes(c.lignes, dev, true)}
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Arrêté à la somme de</strong>
            ${U.esc(window.SELEX.montantEnLettres(c.net, dev))}
          </div>
          ${blocTotaux(f, c, extraTotals)}
        </div>
        <div class="doc-notes">
          <h4>Conditions de règlement</h4>
          ${U.esc(f.conditions || Settings.current.conditions || '')}
          ${f.notes ? `<h4 style="margin-top:9px">Observations</h4>${U.esc(f.notes)}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le client (lu et approuvé)</strong>Date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc()}`;
    },

    /* --- Bon de livraison --- */
    livraison(l, opts) {
      opts = opts || {};
      const lignes = BIZ.lignes(l.lignes);
      const dev = Settings.current.devise;
      const meta = [
        ['Date de livraison', U.dateLong(l.date)],
        ['Référence commande', l.commande_numero || '—'],
        ['Transporteur', l.transporteur || 'Enlèvement sur place'],
        ['Facture liée', l.facture_numero || '—']
      ];
      return `
        ${enteteDoc(TITRES.livraison, l.numero, '', 'livraison')}
        ${blocClient({ nom: l.client_nom, adresse: l.client_adresse }, meta)}
        ${l.objet ? `<div style="padding:10px 26px 0"><div class="doc-label">Objet</div>
          <div style="font-size:11px;font-weight:600">${U.esc(l.objet)}</div></div>` : ''}
        ${tableLignes(lignes, dev, false)}
        <div class="doc-notes" style="padding-top:14px">
          <h4>Mentions</h4>
          Les marchandises désignées ci-dessus ont été reçues en bon état et en quantité indiquée.
          Toute réclamation doit être formulée dans les 48 heures suivant la réception.
          ${l.notes ? `<h4 style="margin-top:9px">Observations</h4>${U.esc(l.notes)}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le réceptionnaire</strong>${l.receptionnaire ? U.esc(l.receptionnaire) + ' — ' : ''}Nom, date et signature</div>
          ${signataire('Le livreur')}
        </div>
        ${piedDoc()}`;
    },

    /* --- Cotation véhicule : proposition de prix soumise au client --- */
    cotation(v, paiements) { return DOC._vehicule(v, paiements, 'cotation'); },

    /* --- Bon de commande véhicule : émis une fois la cotation acceptée --- */
    vehicule(v, paiements) { return DOC._vehicule(v, paiements, 'commande'); },

    /* Rendu commun aux deux documents.
       La cotation n'affiche aucun versement : elle n'est pas encore une commande. */
    _vehicule(v, paiements, kind) {
      const estCotation = kind === 'cotation';
      const dev = v.devise || Settings.current.devise;
      const total = BIZ.vehiculeTotal(v);
      const paye = paiements || 0;
      const reste = Math.max(0, total - paye);
      const numero = estCotation
        ? (v.numero || '—')
        : (v.numero_commande || v.numero || '—');
      const validite = v.validite || U.addDays(v.date || U.today(), 15);
      const meta = [
        ['Date', U.dateLong(estCotation ? v.date : (v.date_commande || v.date))],
        estCotation ? ['Valable jusqu’au', U.dateLong(validite)] : ['Réf. cotation', v.numero || '—'],
        ['Origine', v.pays_origine || '—'],
        ['Statut', v.statut || 'Commande'],
        ['Devise', dev]
      ];
      const det = [
        ['Marque', v.marque], ['Modèle', v.modele], ['Année', v.annee],
        ['Couleur', v.couleur], ['Châssis / VIN', v.chassis]
      ].filter(r => r[1]);
      return `
        ${enteteDoc(estCotation ? TITRES.cotation : TITRES.vehicule, numero, '', estCotation ? 'cotation' : 'vehicule')}
        ${blocClient({ nom: v.client_nom, adresse: v.client_adresse, telephone: v.client_telephone, email: v.client_email }, meta)}
        <div style="padding:12px 26px 0">
          <div class="doc-label">${estCotation ? 'Véhicule proposé' : 'Véhicule commandé'}</div>
          <div style="font-size:12.5px;font-weight:800;margin-bottom:5px">
            ${U.esc([v.marque, v.modele, v.annee].filter(Boolean).join(' ') || 'Véhicule')}
          </div>
          <table class="doc-table" style="margin-top:2px">
            <tbody>
              ${det.map(r => `<tr><td style="width:34%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
                <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${U.esc(r[1])}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="doc-table-wrap" style="padding-top:12px">
          <table class="doc-table">
            <thead><tr><th>Désignation</th><th class="r" style="width:130px">Montant (${U.deviseSym(dev)})</th></tr></thead>
            <tbody>
              <tr><td>Prix du véhicule (${U.esc(v.pays_origine || 'origine')})</td><td class="r">${U.fmt(v.prix_vehicule)}</td></tr>
              <tr><td>Fret du véhicule rendu Kinshasa</td><td class="r">${U.fmt(v.fret)}</td></tr>
              <tr><td>Douane + Taxes</td><td class="r">${U.fmt(BIZ.vehiculeDouane(v))}</td></tr>
              ${U.n(v.autres_frais) ? `<tr><td>Autres frais (transit, immatriculation)</td><td class="r">${U.fmt(v.autres_frais)}</td></tr>` : ''}
              ${BIZ.vehiculeManutention(v) > 0 ? `<tr><td>Manutention</td><td class="r">${U.fmt(BIZ.vehiculeManutention(v))}</td></tr>` : ''}
              <tr style="background:#f8fafc"><td style="font-weight:700">SOUS-TOTAL (hors TVA)</td><td class="r" style="font-weight:700">${U.fmt(BIZ.vehiculeSousTotal(v))}</td></tr>
              ${(v.tva_active && BIZ.vehiculeTvaTaux(v) > 0) ? `<tr><td>TVA ${U.fmt(BIZ.vehiculeTvaTaux(v), BIZ.vehiculeTvaTaux(v) % 1 === 0 ? 0 : 2)} % (sur le montant total de la commande)</td><td class="r">${U.fmt(BIZ.vehiculeTva(v))}</td></tr>` : ''}
              <tr style="background:#f8fafc"><td style="font-weight:800">${estCotation ? 'COÛT GÉNÉRAL TTC' : 'COÛT GÉNÉRAL TTC — TOTAL À PAYER'}</td><td class="r" style="font-weight:800">${U.fmt(total)}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Arrêté à la somme de</strong>
            ${U.esc(window.SELEX.montantEnLettres(total, dev))}
          </div>
          <div class="doc-totals">
            <div class="dt${estCotation ? ' grand' : ''}"><span>Coût général TTC</span><span>${U.fmt(total)} ${U.deviseSym(dev)}</span></div>
            ${estCotation ? '' : `
              <div class="dt paid"><span>Montant avancé</span><span>− ${U.fmt(paye)} ${U.deviseSym(dev)}</span></div>
              <div class="dt net"><span>MONTANT RESTANT</span><span>${U.fmt(reste)} ${U.deviseSym(dev)}</span></div>`}
          </div>
        </div>
        <div class="doc-notes">
          <h4>${estCotation ? 'Conditions de la cotation' : 'Conditions'}</h4>
          ${U.esc(Settings.current.conditions || '')}
          ${estCotation ? `<div style="margin-top:7px">Cotation valable jusqu’au <strong>${U.esc(U.dateLong(validite))}</strong>. Elle ne vaut pas commande : le dossier devient une commande ferme après accord écrit du client et versement de l’acompte.</div>` : ''}
          ${v.notes ? `<h4 style="margin-top:9px">Observations</h4>${U.esc(v.notes)}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le client</strong>${estCotation ? 'Bon pour accord — date et signature' : 'Lu et approuvé — date et signature'}</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc(estCotation ? 'cotation' : 'vehicule')}`;
    },

    /* --- Bon de commande marchandises --- */
    commande(c) {
      const calc = BIZ.compute({ lignes: c.lignes, devise: c.devise });
      const dev = c.devise || Settings.current.devise;
      const meta = [
        ['Date', U.dateLong(c.date)],
        ['Statut', { en_cours: 'En cours', livree: 'Livrée', annulee: 'Annulée' }[c.statut] || 'En cours'],
        ['Devise', dev]
      ];
      return `
        ${enteteDoc(TITRES.commande, c.numero, '', 'commande')}
        ${blocClient({ nom: c.client_nom, adresse: c.client_adresse }, meta)}
        ${c.objet ? `<div style="padding:10px 26px 0"><div class="doc-label">Objet</div>
          <div style="font-size:11px;font-weight:600">${U.esc(c.objet)}</div></div>` : ''}
        ${tableLignes(calc.lignes, dev, true)}
        <div class="doc-totals-zone">
          <div class="doc-words"><strong>Arrêté à la somme de</strong>
            ${U.esc(window.SELEX.montantEnLettres(calc.total, dev))}</div>
          <div class="doc-totals">
            <div class="dt"><span>Sous-total</span><span>${U.fmt(calc.sousTotal)} ${U.deviseSym(dev)}</span></div>
            <div class="dt grand"><span>TOTAL</span><span>${U.fmt(calc.total)} ${U.deviseSym(dev)}</span></div>
          </div>
        </div>
        <div class="doc-notes">
          <h4>Conditions</h4>${U.esc(Settings.current.conditions || '')}
          ${c.notes ? `<h4 style="margin-top:9px">Observations</h4>${U.esc(c.notes)}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le client</strong>Lu et approuvé — date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc('commande')}`;
    },

    /* --- Fiche conteneur (suivi d'importation) --- */
    conteneur(c) {
      const s = Settings.current;
      const dev = c.devise || s.devise || 'USD';
      const nb = U.n(c.quantite) > 0 ? U.n(c.quantite) : 1;
      const valeur = U.n(c.prix_conteneur) * nb;
      const fraisT = U.n(c.frais_transit), fraisD = U.n(c.frais_douane), fraisA = U.n(c.autres_frais);
      const total = valeur + fraisT + fraisD + fraisA;
      const meta = [
        ['Référence dossier', c.reference || '—'],
        ['Date du dossier', U.dateLong(c.date)],
        ['Statut du suivi', c.statut || 'Réservé'],
        ['Devise', dev]
      ];
      const identification = [
        ['N° du conteneur', c.numero],
        ['Type / gabarit', c.type_conteneur],
        ['Nombre de conteneurs', nb > 1 ? String(nb) : '1'],
        ['Armateur', c.armateur],
        ['N° B/L (connaissement)', c.bl],
        ['Transitaire / agent', c.transitaire]
      ].filter(r => r[1]);
      const trajet = [
        ['Pays de provenance', c.pays_provenance],
        ['Port d’embarquement', c.port_embarquement],
        ['Port de débarquement', c.port_debarquement],
        ['Embarquement (ETD)', c.date_embarquement ? U.date(c.date_embarquement) : ''],
        ['Arrivée prévue (ETA)', c.date_arrivee_prevue ? U.date(c.date_arrivee_prevue) : ''],
        ['Arrivée réelle', c.date_arrivee ? U.date(c.date_arrivee) : '']
      ].filter(r => r[1]);
      const marchandise = [
        ['Nature de la marchandise', c.marchandise],
        ['Poids brut', c.poids],
        ['Colis', c.colis]
      ].filter(r => r[1]);

      const bloc = (titre, rows) => rows.length ? `
        <div style="padding:12px 26px 0">
          <div class="doc-label">${U.esc(titre)}</div>
          <table class="doc-table" style="margin-top:2px">
            <tbody>${rows.map(r => `<tr>
              <td style="width:42%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${U.esc(r[1])}</td>
            </tr>`).join('')}</tbody>
          </table>
        </div>` : '';

      return `
        ${enteteDoc('FICHE CONTENEUR', c.reference || c.numero || '—', '', 'conteneur')}
        ${blocClient({ nom: c.client_nom, telephone: c.client_telephone, email: c.client_email }, meta)}
        ${bloc('Identification du conteneur', identification)}
        ${bloc('Acheminement', trajet)}
        ${bloc('Marchandise transportée', marchandise)}
        <div class="doc-table-wrap" style="padding-top:12px">
          <table class="doc-table">
            <thead><tr><th>Poste de coût</th><th class="r" style="width:140px">Montant (${U.deviseSym(dev)})</th></tr></thead>
            <tbody>
              <tr><td>Prix du conteneur${nb > 1 ? ' × ' + nb : ''}</td><td class="r">${U.fmt(valeur)}</td></tr>
              ${fraisT ? `<tr><td>Transit et manutention</td><td class="r">${U.fmt(fraisT)}</td></tr>` : ''}
              ${fraisD ? `<tr><td>Douane — droits et taxes (DGDA)</td><td class="r">${U.fmt(fraisD)}</td></tr>` : ''}
              ${fraisA ? `<tr><td>Autres frais (magasinage, surestaries, transport)</td><td class="r">${U.fmt(fraisA)}</td></tr>` : ''}
              <tr style="background:#f8fafc"><td style="font-weight:800">COÛT DE REVIENT TOTAL</td>
                <td class="r" style="font-weight:800">${U.fmt(total)}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Arrêté à la somme de</strong>
            ${U.esc(window.SELEX.montantEnLettres(total, dev))}
          </div>
          <div class="doc-totals">
            <div class="dt"><span>Valeur du/des conteneur(s)</span><span>${U.fmt(valeur)} ${U.deviseSym(dev)}</span></div>
            <div class="dt"><span>Frais logistiques</span><span>${U.fmt(fraisT + fraisD + fraisA)} ${U.deviseSym(dev)}</span></div>
            <div class="dt net"><span>COÛT TOTAL</span><span>${U.fmt(total)} ${U.deviseSym(dev)}</span></div>
          </div>
        </div>
        <div class="doc-notes">
          <h4>Suivi de l’acheminement</h4>
          Étapes : Réservé → Embarqué → En mer → Arrivé → Dédouané → Livré.
          Statut actuel : <strong>${U.esc(c.statut || 'Réservé')}</strong>.
          ${c.notes ? `<h4 style="margin-top:9px">Observations</h4>${U.esc(c.notes)}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le transitaire</strong>Nom, date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc('conteneur')}`;
    },

    /* --- Journal des opérations (comptabilité) --- */
    journal(o) {
      o = o || {};
      const s = Settings.current;
      const dev = o.devise || s.devise || 'USD';
      const lignes = o.lignes || [];
      const meta = [
        ['Période', o.periode || 'Toutes les opérations'],
        ['Opérations', String(lignes.length)],
        ['Devise', dev],
        ['Édité le', U.dateLong(o.date || U.today())]
      ];
      const totE = lignes.filter(t => t.type === 'entree').reduce((a, t) => a + U.n(t.montant), 0);
      const totS = lignes.filter(t => t.type === 'sortie').reduce((a, t) => a + U.n(t.montant), 0);
      const solde = U.n(o.solde) || (totE - totS);

      const rows = lignes.map((t, i) => `
        <tr>
          <td style="width:20px;color:#8b9ab0">${i + 1}</td>
          <td class="nowrap" style="white-space:nowrap">${U.date(t.date)}</td>
          <td>
            <div>${U.esc(t.libelle || '—')}</div>
            ${t.note ? `<div style="color:#7a8aa0;font-size:9.3px;margin-top:2px">Motif : ${U.esc(t.note)}</div>` : ''}
          </td>
          <td>${U.esc(t.categorie || '—')}</td>
          <td>${U.esc(libelleModeDoc(t))}</td>
          <td class="r" style="color:#0f7a52;font-weight:700">${t.type === 'entree' ? U.fmt(t.montant) : ''}</td>
          <td class="r" style="color:#b0242d;font-weight:700">${t.type === 'sortie' ? U.fmt(t.montant) : ''}</td>
          <td class="r"><strong>${U.fmt(t.solde)}</strong></td>
        </tr>`).join('');

      return `
        ${enteteDoc('JOURNAL DES OPÉRATIONS', o.numero || '—', `<div style="font-size:9px;color:#9fb2c8;margin-top:5px;letter-spacing:.1em">CAISSE &amp; BANQUE</div>`)}
        <div class="doc-parties">
          <div class="doc-party">
            <div class="doc-label">Document</div>
            <div class="pname">Journal des opérations</div>
            <div class="pdet">Entrées et sorties de caisse<br>Solde général après chaque opération</div>
          </div>
          <div class="doc-party meta">
            <div class="doc-label">Détails</div>
            ${meta.map(r => `<div class="doc-meta-row"><span>${U.esc(r[0])}</span><span>${U.esc(r[1])}</span></div>`).join('')}
          </div>
        </div>
        <div class="doc-table-wrap">
          <table class="doc-table">
            <thead><tr>
              <th style="width:20px">#</th>
              <th style="width:62px">Date</th>
              <th>Libellé / motif</th>
              <th style="width:86px">Catégorie</th>
              <th style="width:92px">Mode</th>
              <th class="r" style="width:72px">Entrée</th>
              <th class="r" style="width:72px">Sortie</th>
              <th class="r" style="width:78px">Solde</th>
            </tr></thead>
            <tbody>
              ${rows || `<tr><td colspan="8" style="color:#8b9ab0">Aucune opération sur la période</td></tr>`}
              <tr style="background:#f8fafc">
                <td colspan="5" style="font-weight:800">TOTAL (${lignes.length})</td>
                <td class="r" style="font-weight:800;color:#0f7a52">${U.fmt(totE)}</td>
                <td class="r" style="font-weight:800;color:#b0242d">${U.fmt(totS)}</td>
                <td class="r" style="font-weight:800">${U.fmt(solde)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Solde général arrêté à</strong>
            ${U.esc(window.SELEX.montantEnLettres(solde, dev))}
          </div>
          <div class="doc-totals">
            <div class="dt"><span>Total des entrées</span><span>${U.fmt(totE)} ${U.deviseSym(dev)}</span></div>
            <div class="dt"><span>Total des sorties</span><span>− ${U.fmt(totS)} ${U.deviseSym(dev)}</span></div>
            <div class="dt net"><span>SOLDE GÉNÉRAL</span><span>${U.fmt(solde)} ${U.deviseSym(dev)}</span></div>
          </div>
        </div>
        <div class="doc-notes">
          <h4>Mention</h4>
          Journal extrait de la comptabilité directe de ${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')} — entrées moins sorties, solde cumulé opération par opération.
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le caissier</strong>Nom, date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc('journal')}`;
    },

    /* =========================================================
       VISAS — deux documents par demande :
         · visa()        → rapport de suivi remis au client
         · factureVisa() → facture des frais de dossier
       ========================================================= */

    /* --- Rapport / fiche de demande de visa --- */
    visa(v, paiements) {
      const s = Settings.current;
      const dev = v.devise || s.devise || 'USD';
      const total = BIZ.visaTotal(v);
      const paye = BIZ.paidForVisa(paiements, v.id);
      const reste = Math.max(0, total - paye);

      const meta = [
        ['Date de la demande', U.dateLong(v.date)],
        ['Destination', v.destination || '—'],
        ['Statut du dossier', v.statut || 'Nouvelle demande'],
        ['Devise', dev]
      ];

      /* Étapes suivies par un dossier de visa */
      const ETAPES = ['Nouvelle demande', 'En attente', 'Obtenu', 'Refusé'];
      const rangStatut = Math.max(0, ETAPES.indexOf(String(v.statut || 'Nouvelle demande')));

      const demandeur = [
        ['Nom et prénom(s)', v.demandeur_nom],
        ['Date de naissance', v.date_naissance ? U.date(v.date_naissance) : ''],
        ['Lieu de naissance', v.lieu_naissance],
        ['Nationalité', v.nationalite],
        ['Sexe', v.sexe],
        ['Profession', v.profession],
        ['Type de passeport', v.type_passeport],
        ['N° de passeport', v.passeport],
        ['Passeport délivré le', v.passeport_delivre ? U.date(v.passeport_delivre) : ''],
        ['Passeport expire le', v.passeport_expire ? U.date(v.passeport_expire) : ''],
        ['Situation matrimoniale', v.situation_famille]
      ].filter(r => r[1]);

      const contact = [
        ['Téléphone', v.telephone],
        ['WhatsApp', v.whatsapp],
        ['E-mail', v.email],
        ['Adresse', v.adresse],
        ['Ville / pays de résidence', v.ville_residence]
      ].filter(r => r[1]);

      const voyage = [
        ['Type de visa', v.type_visa],
        ['Motif du voyage', v.motif],
        ['Date de départ souhaitée', v.date_depart ? U.date(v.date_depart) : ''],
        ['Durée du séjour', v.duree_sejour],
        ['Rendez-vous ambassade', v.date_rendez_vous ? U.date(v.date_rendez_vous) : ''],
        ['Date de dépôt du dossier', v.date_depot ? U.date(v.date_depot) : ''],
        ['Date de décision', v.date_decision ? U.date(v.date_decision) : ''],
        ['N° de visa délivré', v.numero_visa],
        ['Validité du visa', v.validite_visa],
        ['Référence dossier ambassade', v.reference_ambassade]
      ].filter(r => r[1]);

      const bloc = (titre, rows) => rows.length ? `
        <div style="padding:12px 26px 0">
          <div class="doc-label">${U.esc(titre)}</div>
          <table class="doc-table" style="margin-top:2px">
            <tbody>${rows.map(r => `<tr>
              <td style="width:42%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${U.esc(r[1])}</td>
            </tr>`).join('')}</tbody>
          </table>
        </div>` : '';

      /* Suivi visuel des quatre états du dossier */
      const suivi = ETAPES.map((e, i) => {
        const fait = i < rangStatut;
        const ici = i === rangStatut;
        return `<div style="flex:1;text-align:center;padding:8px 4px;border-radius:8px;${ici ? 'background:#eef4fc;border:1px solid #c9dcf3' : ''}">
          <div style="font-size:15px;color:${fait ? '#0f7a52' : (ici ? '#1d5fa8' : '#b9c5d4')}">
            <i class="fa-solid ${fait ? 'fa-circle-check' : (e === 'Refusé' ? 'fa-circle-xmark' : 'fa-circle')}"></i></div>
          <div style="font-size:10px;font-weight:700;color:${fait ? '#0f7a52' : (ici ? '#12203a' : '#8b9ab0')};margin-top:3px">${U.esc(e)}</div>
        </div>`;
      }).join('<div style="width:10px"></div>');

      return `
        ${enteteDoc('RAPPORT DE DEMANDE DE VISA', v.numero, '', 'visa')}
        ${blocClient({ nom: v.demandeur_nom, adresse: v.adresse, telephone: v.telephone, email: v.email }, meta)}
        <div style="padding:12px 26px 0">
          <div class="doc-label">Suivi du dossier</div>
          <div style="display:flex;align-items:stretch;gap:0;margin-top:4px">${suivi}</div>
        </div>
        ${bloc('Identité du demandeur', demandeur)}
        ${bloc('Coordonnées', contact)}
        ${bloc('Voyage et démarches', voyage)}
        <div class="doc-table-wrap" style="padding-top:12px">
          <table class="doc-table">
            <thead><tr><th>Poste</th><th class="r" style="width:140px">Montant (${U.deviseSym(dev)})</th></tr></thead>
            <tbody>
              ${U.n(v.frais_consulaire) ? `<tr><td>Frais consulaires — ${U.esc(v.destination || '')}</td><td class="r">${U.fmt(v.frais_consulaire)}</td></tr>` : ''}
              ${U.n(v.frais_service) ? `<tr><td>Frais de service et accompagnement</td><td class="r">${U.fmt(v.frais_service)}</td></tr>` : ''}
              ${U.n(v.autres_frais) ? `<tr><td>Frais annexes (traduction, légalisation, photos)</td><td class="r">${U.fmt(v.autres_frais)}</td></tr>` : ''}
              <tr style="background:#f8fafc"><td style="font-weight:800">TOTAL DU DOSSIER</td>
                <td class="r" style="font-weight:800">${U.fmt(total)}</td></tr>
              ${paye > 0 ? `<tr><td>Déjà réglé</td><td class="r" style="color:#0f7a52">${U.fmt(paye)}</td></tr>` : ''}
              <tr><td style="font-weight:700">Reste à payer</td><td class="r" style="font-weight:700;color:${reste > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(reste)}</td></tr>
            </tbody>
          </table>
        </div>
        <div class="doc-notes">
          <h4>Observations</h4>
          ${v.notes ? U.esc(v.notes) : 'Dossier suivi par ' + U.esc(s.nom || 'SELEX GÉNÉRAL TRADING') + ' — destination ' + U.esc(v.destination || '—') + '.'}
          ${v.pieces && U.parseArray(v.pieces).length ? `<h4 style="margin-top:9px">Pièces du dossier</h4>${U.parseArray(v.pieces).map(p => '• ' + U.esc(p)).join('<br>')}` : ''}
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le demandeur</strong>Lu et approuvé — date et signature</div>
          ${signataire('Service Visas')}
        </div>
        ${piedDoc('visa')}`;
    },

    /* --- Facture des frais de dossier visa --- */
    factureVisa(v, paiements, numero) {
      const s = Settings.current;
      const dev = v.devise || s.devise || 'USD';
      const total = BIZ.visaTotal(v);
      const paye = BIZ.paidForVisa(paiements, v.id);
      const net = Math.max(0, total - paye);
      const lignes = BIZ.visaLignes(v);

      const meta = [
        ['Date', U.dateLong(v.date)],
        ['Échéance', 'À réception'],
        ['Destination', v.destination || '—'],
        ['Devise', dev]
      ];

      const rows = lignes.map((l, i) => `<tr>
        <td style="width:26px;color:#8b9ab0">${i + 1}</td>
        <td>${U.esc(l.designation)}</td>
        <td class="r">${U.fmt(l.quantite, 0)}</td>
        <td class="r">${U.fmt(l.prix)}</td>
        <td class="r"><strong>${U.fmt(l.quantite * l.prix)}</strong></td>
      </tr>`).join('');

      return `
        ${enteteDoc('FACTURE — FRAIS DE VISA', numero || ('VIS-' + (v.numero || '')), '', 'visa')}
        ${blocClient({ nom: v.demandeur_nom, adresse: v.adresse, telephone: v.telephone, email: v.email }, meta)}
        <div style="padding:10px 26px 0"><div class="doc-label">Objet</div>
          <div style="font-size:11px;font-weight:600">Frais de constitution et de suivi du dossier de visa — ${U.esc(v.destination || '—')}${v.passeport ? ' (passeport ' + U.esc(v.passeport) + ')' : ''}</div></div>
        <div class="doc-table-wrap">
          <table class="doc-table">
            <thead><tr><th style="width:26px">#</th><th>Désignation</th><th class="r" style="width:60px">Qté</th>
              <th class="r" style="width:92px">P.U. (${U.deviseSym(dev)})</th><th class="r" style="width:104px">Montant</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="5" style="color:#8b9ab0">Aucune ligne</td></tr>`}</tbody>
          </table>
        </div>
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Arrêté à la somme de</strong>
            ${U.esc(window.SELEX.montantEnLettres(net, dev))}
          </div>
          <div class="doc-totals">
            <div class="dt grand"><span>TOTAL</span><span>${U.fmt(total)} ${U.deviseSym(dev)}</span></div>
            ${paye > 0 ? `<div class="dt paid"><span>Déjà versé</span><span>− ${U.fmt(paye)} ${U.deviseSym(dev)}</span></div>` : ''}
            <div class="dt net"><span>NET À PAYER</span><span>${U.fmt(net)} ${U.deviseSym(dev)}</span></div>
          </div>
        </div>
        <div class="doc-notes">
          <h4>Conditions de règlement</h4>
          ${U.esc(v.conditions || s.conditions || '')}
          <h4 style="margin-top:9px">Mention</h4>
          Les frais consulaires sont reversés à la représentation diplomatique ; les frais de service rémunèrent la constitution et le suivi du dossier par ${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}. Un refus de visa n'ouvre pas droit au remboursement des frais consulaires.
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Le client (lu et approuvé)</strong>Date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc('visa')}`;
    },

    /* =========================================================
       ACTE DE VENTE — véhicule vendu par SELEX GÉNÉRAL TRADING
       Contrat de cession entre le vendeur (SELEX) et l'acheteur.
       ========================================================= */
    acteVente(a, v, factures) {
      const s = Settings.current;
      const dev = (a && a.devise) || (v && v.devise) || s.devise || 'USD';
      const prix = U.n(a && a.prix_vente != null ? a.prix_vente : (BIZ.vehiculeTotal(v) || 0));
      const paye = U.n(a && a.montant_paye);
      const reste = Math.max(0, prix - paye);

      const marque = (a && a.marque) || (v && v.marque) || '';
      const modele = (a && a.modele) || (v && v.modele) || '';
      const annee = (a && a.annee) || (v && v.annee) || '';
      const chassis = (a && a.chassis) || (v && v.chassis) || '';
      const couleur = (a && a.couleur) || (v && v.couleur) || '';
      const immat = (a && a.immatriculation) || '';
      const km = (a && a.kilometrage) || '';
      const carte = (a && a.carte_grise) || '';

      const meta = [
        ['Date de vente', U.dateLong((a && a.date) || U.today())],
        ['Devise', dev],
        ['Mode de règlement', (a && a.mode_reglement) || '—'],
        ['Lieu', (a && a.lieu) || s.ville_pays || 'Kinshasa']
      ];

      const identVeh = [
        ['Marque', marque], ['Modèle', modele], ['Année modèle', annee],
        ['Couleur', couleur], ['N° de châssis (VIN)', chassis],
        ['N° d’immatriculation', immat], ['Kilométrage', km],
        ['N° carte grise', carte]
      ].filter(r => r[1]);

      const identAcq = [
        ['Nom et prénom(s)', (a && a.acheteur_nom) || (v && v.client_nom)],
        ['Pièce d’identité', a && a.acheteur_piece],
        ['N° de la pièce', a && a.acheteur_piece_numero],
        ["Adresse", (a && a.acheteur_adresse) || (v && v.client_adresse)],
        ['Téléphone', (a && a.acheteur_telephone) || (v && v.client_telephone)],
        ['E-mail', (a && a.acheteur_email) || (v && v.client_email)]
      ].filter(r => r[1]);

      const bloc = (titre, rows) => rows.length ? `
        <div style="padding:12px 26px 0">
          <div class="doc-label">${U.esc(titre)}</div>
          <table class="doc-table" style="margin-top:2px">
            <tbody>${rows.map(r => `<tr>
              <td style="width:42%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${U.esc(r[1])}</td>
            </tr>`).join('')}</tbody>
          </table>
        </div>` : '';

      const txtVeh = [marque, modele, annee].filter(Boolean).join(' ') || 'le véhicule désigné ci-dessous';

      return `
        ${enteteDoc('ACTE DE VENTE DE VÉHICULE', a && a.numero || '—', '', 'acte')}
        <div class="doc-parties">
          <div class="doc-party">
            <div class="doc-label">Le vendeur</div>
            <div class="pname">${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</div>
            <div class="pdet">
              RCCM ${U.esc(s.rccm || '')}<br>
              ID. NAT. ${U.esc(s.id_nat || '')}<br>
              N° IMPÔT ${U.esc(s.impot || '')}<br>
              Tél. ${U.esc(s.telephone || '')}
            </div>
          </div>
          <div class="doc-party">
            <div class="doc-label">L’acheteur</div>
            <div class="pname">${U.esc((a && a.acheteur_nom) || (v && v.client_nom) || '—')}</div>
            <div class="pdet">
              ${((a && a.acheteur_adresse) || (v && v.client_adresse)) ? U.esc((a && a.acheteur_adresse) || v.client_adresse) + '<br>' : ''}
              ${((a && a.acheteur_telephone) || (v && v.client_telephone)) ? 'Tél. ' + U.esc((a && a.acheteur_telephone) || v.client_telephone) + '<br>' : ''}
              ${((a && a.acheteur_email) || (v && v.client_email)) ? U.esc((a && a.acheteur_email) || v.client_email) : ''}
            </div>
          </div>
        </div>
        <div style="padding:12px 26px 0">
          <div class="doc-label">Détails de l’acte</div>
          <table class="doc-table" style="margin-top:2px"><tbody>
            ${meta.map(r => `<tr><td style="width:42%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">${U.esc(r[0])}</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${U.esc(r[1])}</td></tr>`).join('')}
          </tbody></table>
        </div>
        ${bloc('Désignation du véhicule', identVeh)}
        ${bloc('Identité de l’acheteur', identAcq)}
        <div style="padding:14px 26px 0;font-size:11px;line-height:1.65;color:#33465e">
          <div class="doc-label" style="margin-bottom:5px">Objet de l’acte</div>
          <p style="margin:0 0 8px">
            Le vendeur, <strong>${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</strong>, déclare vendre et céder à l’acheteur,
            qui accepte, <strong>${U.esc(txtVeh)}</strong>${chassis ? ` immatriculé sous le châssis n° <strong>${U.esc(chassis)}</strong>` : ''}
            ${immat ? ` et portant l’immatriculation <strong>${U.esc(immat)}</strong>` : ''}, dans l’état où il se trouve,
            libre de tout gage et de toute opposition connue à ce jour.
          </p>
          <p style="margin:0 0 8px">
            Le prix de cession convenu est fixé à <strong>${U.money(prix, dev)}</strong>
            (${U.esc(window.SELEX.montantEnLettres(prix, dev))})${paye > 0
              ? `, dont <strong>${U.money(paye, dev)}</strong> déjà réglés${reste > 0.01 ? ` et <strong>${U.money(reste, dev)}</strong> restant à payer` : ', soit la totalité du prix'}`
              : ''}.
            ${(a && a.mode_reglement) ? `Le règlement est effectué par ${U.esc(String(a.mode_reglement).toLowerCase())}.` : ''}
          </p>
          <p style="margin:0 0 8px">
            L’acheteur déclare avoir examiné le véhicule, en connaître l’état et le prendre en charge à compter de la date de
            la présente. Les documents de bord (carte grise, certificat de conformité, facture) lui sont remis avec les clés.
          </p>
          <p style="margin:0">
            Le transfert de propriété et des risques s’opère à la remise du véhicule. Les formalités d’immatriculation
            incombent à l’acheteur ; le vendeur s’engage à fournir les pièces nécessaires à leur accomplissement.
          </p>
        </div>
        ${(a && a.notes) ? `<div class="doc-notes"><h4>Observations</h4>${U.esc(a.notes)}</div>` : ''}
        <div class="doc-signs">
          <div class="doc-sign"><strong>L’acheteur</strong>Lu et approuvé — date et signature</div>
          ${signataire('Le Vendeur — La Direction')}
        </div>
        ${piedDoc('acte')}`;
    },

    /* =========================================================
       CONTRAT DE TRAVAIL
       Le document est un modèle : tout champ non saisi s'imprime en
       pointillés, pour être complété à la main puis signé.
       ========================================================= */
    contratTravail(d) {
      d = d || {};
      const s = Settings.current;
      const dev = d.devise || s.devise || 'USD';
      const salaire = U.n(d.salaire) > 0
        ? `${U.money(U.n(d.salaire), dev)}${d.salaire_periode ? ' par ' + U.esc(String(d.salaire_periode).toLowerCase()) : ''}`
        : vp(d.salaire_texte, 22);

      const identite = [
        ['Nom et prénom(s)', vp(d.employe_nom)],
        ['Matricule', vp(d.matricule, 14)],
        ['Né(e) le', d.date_naissance ? U.dateLong(d.date_naissance) : vp('', 18)],
        ['Lieu de naissance', vp(d.lieu_naissance, 18)],
        ['Nationalité', vp(d.nationalite, 14)],
        ['État civil', vp(d.etat_civil, 14)],
        ["Pièce d'identité", vp(d.piece_identite, 18)],
        ['Adresse', vp(d.adresse, 30)],
        ['Téléphone', d.telephone ? U.esc(window.SELEX.Phone ? window.SELEX.Phone.pretty(d.telephone) : d.telephone) : vp('', 18)],
        ['E-mail', vp(d.email, 22)]
      ];

      const poste = [
        ['Fonction', vp(d.fonction, 20)],
        ['Service / Département', vp(d.service, 18)],
        ['Lieu de travail', vp(d.lieu_travail || s.ville_pays, 20)],
        ['Date d’embauche', d.date_debut ? U.dateLong(d.date_debut) : vp('', 18)],
        ['Type de contrat', vp(d.type_contrat, 16)],
        ['Durée', vp(d.duree, 16)],
        ['Période d’essai', vp(d.essai, 18)],
        ['Horaires de travail', vp(d.horaires, 22)],
        ['Rémunération', salaire]
      ];

      return `
        ${enteteDoc('CONTRAT DE TRAVAIL', d.numero || '—', '', 'travail')}
        <div class="doc-parties">
          <div class="doc-party">
            <div class="doc-label">L’employeur</div>
            <div class="pname">${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</div>
            <div class="pdet">
              RCCM ${U.esc(s.rccm || '')}<br>
              ID. NAT. ${U.esc(s.id_nat || '')}<br>
              N° IMPÔT ${U.esc(s.impot || '')}<br>
              ${U.esc(s.adresse1 || '')}${s.adresse1 ? '<br>' : ''}
              Tél. ${U.esc(s.telephone || '')}
            </div>
          </div>
          <div class="doc-party">
            <div class="doc-label">L’employé(e)</div>
            <div class="pname">${vp(d.employe_nom, 26)}</div>
            <div class="pdet">
              ${d.adresse ? U.esc(d.adresse) + '<br>' : ''}
              ${d.telephone ? 'Tél. ' + U.esc(d.telephone) + '<br>' : ''}
              ${d.email ? U.esc(d.email) : ''}
              ${(!d.adresse && !d.telephone && !d.email) ? 'Domicile, téléphone et e-mail à compléter' : ''}
            </div>
          </div>
        </div>
        <div style="padding:12px 26px 0">
          <div class="doc-label">Objet du contrat</div>
          <table class="doc-table" style="margin-top:2px"><tbody>
            <tr><td style="width:40%;color:#7a8aa0;border-bottom:1px solid #f2f5f9">Référence</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${vp(d.numero, 18)}</td></tr>
            <tr><td style="color:#7a8aa0;border-bottom:1px solid #f2f5f9">Date de signature</td>
              <td style="border-bottom:1px solid #f2f5f9;font-weight:600">${d.date_signature ? U.dateLong(d.date_signature) : vp(U.dateLong(U.today()), 18)}</td></tr>
          </tbody></table>
        </div>
        ${blocFiche('Identité de l’employé(e)', identite)}
        ${blocFiche('Emploi et conditions', poste)}

        <div class="rh-corps">
          ${article('Article 1', 'Engagement',
            `L’employeur engage <strong>${vp(d.employe_nom, 26)}</strong> en qualité de <strong>${vp(d.fonction, 20)}</strong>,
             au service <strong>${vp(d.service, 18)}</strong>, à compter du <strong>${d.date_debut ? U.dateLong(d.date_debut) : vp('', 18)}</strong>.`)}
          ${article('Article 2', 'Durée du contrat',
            `Le présent contrat est conclu pour une durée de <strong>${vp(d.duree, 16)}</strong>
             (${vp(d.type_contrat, 16)}). Il prend fin de plein droit à son terme ou selon les conditions prévues par la loi.
             ${d.essai ? `Une période d’essai de <strong>${U.esc(d.essai)}</strong> est prévue ; elle peut être rompue par l’une ou l’autre partie.` : ''}`)}
          ${article('Article 3', 'Fonctions et lieu de travail',
            `L’employé(e) exerce les fonctions attachées à son poste sous l’autorité de la Direction, au lieu de travail suivant :
             <strong>${vp(d.lieu_travail || s.ville_pays, 22)}</strong>. Toute affectation à un autre lieu requiert son accord écrit.`)}
          ${article('Article 4', 'Durée et horaires de travail',
            `La durée hebdomadaire de travail est fixée à <strong>${vp(d.heures, 12)}</strong> heures, réparties selon les horaires suivants :
             <strong>${vp(d.horaires, 24)}</strong>. Les heures supplémentaires éventuelles sont rémunérées ou récupérées conformément
             à la législation du travail en vigueur.`)}
          ${article('Article 5', 'Rémunération',
            `En contrepartie de son travail, l’employé(e) perçoit une rémunération de <strong>${salaire}</strong>,
             payable ${vp(d.mode_paie || 'au plus tard le 5 du mois suivant', 24)}. Les retenues légales (impôts, sécurité sociale)
             sont opérées à la source.`)}
          ${article('Article 6', 'Congés',
            `L’employé(e) bénéficie d’un congé annuel payé de <strong>${vp(d.conges ? d.conges + ' jours ouvrables' : '', 20)}</strong>,
             ainsi que des congés de circonstance prévus par la loi. Les dates de congé sont fixées d’un commun accord avec la Direction.`)}
          ${article('Article 7', 'Obligations et confidentialité',
            `L’employé(e) s’engage à exécuter sa prestation avec soin et loyauté, à respecter les consignes et le règlement intérieur
             de l’entreprise, et à garder strictement confidentielles les informations commerciales, financières et techniques dont il/elle
             aurait connaissance dans l’exercice de ses fonctions, pendant toute la durée du contrat et après son terme.`)}
          ${article('Article 8', 'Résiliation',
            `Le contrat peut être résilié par l’une ou l’autre partie dans le respect du préavis légal, notifié par écrit.
             La rupture pour faute grave, après procédure contradictoire, est régie par la législation du travail applicable.`)}
          ${article('Article 9', 'Litiges',
            `Tout différend relatif à l’exécution ou à l’interprétation du présent contrat sera d’abord réglé à l’amiable ;
             à défaut, il sera porté devant la juridiction compétente du lieu de travail.`)}
        </div>

        ${faitA(d.lieu_signature || s.ville_pays, d.date_signature)}
        <div class="doc-signs">
          <div class="doc-sign"><strong>L’employeur</strong>Nom, qualité, date et signature</div>
          <div class="doc-sign"><strong>L’employé(e)</strong>« Lu et approuvé » — date et signature</div>
        </div>
        <div style="padding:14px 26px 0">${signataire('La Direction')}</div>
        ${piedDoc('travail')}`;
    },

    /* =========================================================
       ATTESTATION DE SERVICE — modèle à compléter
       ========================================================= */
    attestationService(d) {
      d = d || {};
      const s = Settings.current;
      const nom = vp(d.employe_nom, 26);
      const fonction = vp(d.fonction, 20);
      const debut = d.date_debut ? U.dateLong(d.date_debut) : vp('', 18);
      const fin = d.date_fin ? U.dateLong(d.date_fin) : 'la date de la présente attestation';
      const lieu = d.lieu_signature || s.ville_pays || 'Kinshasa';

      return `
        ${enteteDoc('ATTESTATION DE SERVICE', d.numero || '—', '', 'attestation')}
        <div class="rh-entete-texte">
          <div class="doc-label">Attestation</div>
          <p>
            Je soussigné(e), agissant au nom et pour le compte de
            <strong>${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</strong>, société de commerce général,
            import-export et logistique, atteste par la présente que :
          </p>
        </div>
        <div class="rh-nom">${nom}</div>
        <div class="rh-entete-texte" style="padding-top:0">
          <p class="rh-suite">a travaillé au sein de notre entreprise aux conditions suivantes :</p>
        </div>
        ${blocFiche('Identification', [
          ['Nom et prénom(s)', nom],
          ['Date et lieu de naissance', d.date_naissance
            ? U.dateLong(d.date_naissance) + (d.lieu_naissance ? ' à ' + U.esc(d.lieu_naissance) : '')
            : vp('', 26)],
          ['Nationalité', vp(d.nationalite, 16)],
          ['Adresse', vp(d.adresse, 30)]
        ])}
        ${blocFiche('Service et fonctions', [
          ['Fonction occupée', fonction],
          ['Service / Département', vp(d.service, 20)],
          ['Type de contrat', vp(d.type_contrat, 16)],
          ['Date d’entrée en service', debut],
          ['Date de fin des services', d.date_fin ? U.dateLong(d.date_fin) : vp('', 18)],
          ['Motif du départ', vp(d.motif_fin, 22)]
        ])}
        <div class="rh-entete-texte" style="padding-top:10px">
          <p>
            Pendant cette période, <strong>${nom}</strong> a exercé les fonctions de <strong>${fonction}</strong>
            avec compétence, loyauté et ponctualité. Il/elle a fait preuve de
            ${vp(d.appreciation || 'sérieux, d’initiative et d’un bon esprit de collaboration', 34)}.
          </p>
          <p>
            Il/elle quitte libre de tout engagement envers notre société, tous les documents et matériels mis à sa disposition
            ayant été restitués. La présente attestation est délivrée à l’intéressé(e) pour servir et valoir ce que de droit.
          </p>
        </div>
        ${faitA(lieu, d.date_signature)}
        <div class="doc-signs">
          <div class="doc-sign"><strong>Signature de l’employé(e)</strong>Reçu remis ce jour — date et signature</div>
          ${signataire(d.signature_role || 'Le Service du Personnel')}
        </div>
        ${piedDoc('attestation')}`;
    },

    /* =========================================================
       ATTESTATION DE CONGÉ — modèle à compléter
       ========================================================= */
    attestationConge(d) {
      d = d || {};
      const s = Settings.current;
      const nom = vp(d.employe_nom, 26);
      const fonction = vp(d.fonction, 20);
      const lieu = d.lieu_signature || s.ville_pays || 'Kinshasa';
      const jours = U.n(d.jours) > 0 ? U.fmt(U.n(d.jours), 0) + ' jour' + (U.n(d.jours) > 1 ? 's' : '') : vp(d.jours_texte || '', 14);
      const du = d.date_debut ? U.dateLong(d.date_debut) : vp('', 18);
      const au = d.date_fin ? U.dateLong(d.date_fin) : vp('', 18);
      const reprise = d.date_reprise
        ? U.dateLong(d.date_reprise)
        : (d.date_fin ? U.dateLong(U.addDays(d.date_fin, 1)) : vp('', 18));

      return `
        ${enteteDoc('ATTESTATION DE CONGÉ', d.numero || '—', '', 'attestation')}
        <div class="rh-entete-texte">
          <div class="doc-label">Congé accordé</div>
          <p>
            Nous soussignés, <strong>${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</strong>,
            attestons par la présente que :
          </p>
        </div>
        <div class="rh-nom">${nom}</div>
        <div class="rh-entete-texte" style="padding-top:0">
          <p class="rh-suite">membre de notre personnel, a obtenu le congé détaillé ci-dessous :</p>
        </div>
        ${blocFiche('Identification', [
          ['Nom et prénom(s)', nom],
          ['Fonction', fonction],
          ['Service / Département', vp(d.service, 20)],
          ['Matricule', vp(d.matricule, 16)],
          ['Date d’embauche', d.date_embauche ? U.dateLong(d.date_embauche) : vp('', 18)]
        ])}
        ${blocFiche('Détail du congé', [
          ['Type de congé', vp(d.type_conge || 'Congé annuel payé', 22)],
          ['Motif / Justification', vp(d.motif, 26)],
          ['Période du', du],
          ['Période au', au],
          ['Durée totale', jours],
          ['Solde de congés restant', vp(d.solde ? U.fmt(U.n(d.solde), 0) + ' jour' + (U.n(d.solde) > 1 ? 's' : '') : '', 16)],
          ['Reprise du service', reprise]
        ])}
        <div class="rh-entete-texte" style="padding-top:10px">
          <p>
            L’intéressé(e) est autorisé(e) à s’absenter du <strong>${du}</strong> au <strong>${au}</strong> inclus,
            soit <strong>${jours}</strong>, et est tenu(e) de reprendre son service le <strong>${reprise}</strong>.
          </p>
          <p>
            ${d.reprise_salaire === 'non'
              ? 'Cette période n’est pas rémunérée.'
              : 'Le salaire est maintenu pendant toute la durée du congé conformément à la réglementation en vigueur.'}
            Le présent congé ne peut être prolongé qu’avec l’accord écrit préalable de la Direction ;
            à défaut, tout dépassement est considéré comme une absence non justifiée.
          </p>
          <p>
            La présente attestation est délivrée à l’intéressé(e) pour servir et valoir ce que de droit.
          </p>
        </div>
        ${(d.notes) ? `<div class="doc-notes"><h4>Observations</h4>${U.esc(d.notes)}</div>` : ''}
        ${faitA(lieu, d.date_signature)}
        <div class="doc-signs">
          <div class="doc-sign"><strong>Signature de l’employé(e)</strong>Reçu copie ce jour — date et signature</div>
          ${signataire(d.signature_role || 'Le Service du Personnel')}
        </div>
        ${piedDoc('attestation')}`;
    },

    /* =========================================================
       RELEVÉ DE COMPTE — compte SGT (épargne ou bancaire)
       ---------------------------------------------------------
       Chaque opération porte un débit (retrait) ou un crédit
       (dépôt) ; le solde est cumulé ligne par ligne, dans l'ordre
       chronologique, pour finir sur le solde actuel du compte.
       ========================================================= */
    releveCompte(c, ops, opts) {
      opts = opts || {};
      const s = Settings.current;
      const dev = (c && c.devise) || s.devise || 'USD';

      /* Ordre chronologique : un relevé se lit du plus ancien au plus récent.
         À date égale, l'ordre de saisie départage (created_at). */
      const lignes = (ops || []).slice().sort((a, b) => {
        const da = String(a.date || ''), db = String(b.date || '');
        if (da !== db) return da.localeCompare(db);
        return String(a.created_at || '').localeCompare(String(b.created_at || ''));
      });

      /* Solde d'ouverture : ce que le compte portait avant la première ligne
         imprimée. Sur un relevé complet, c'est le solde initial du compte. */
      const filtre = opts.debut || opts.fin;
      let ouverture = U.n(c && c.solde_initial);
      if (filtre) {
        ouverture = U.n(c && c.solde_initial);
        lignes.forEach(o => { if ((opts.debut && String(o.date) < opts.debut) || (opts.fin && String(o.date) > opts.fin)) ouverture += U.n(o.credit) - U.n(o.debit); });
      }

      let courant = ouverture;
      const rows = lignes.map((o, i) => {
        const credit = U.n(o.credit);
        const debit = U.n(o.debit);
        courant += credit - debit;
        return `<tr>
          <td style="width:20px;color:#8b9ab0">${i + 1}</td>
          <td class="nowrap" style="width:58px">${U.date(o.date)}</td>
          <td>
            <div>${U.esc(o.libelle || o.motif || '—')}</div>
            ${o.motif && o.motif !== o.libelle ? `<div style="color:#7a8aa0;font-size:9.3px;margin-top:2px">Motif : ${U.esc(o.motif)}</div>` : ''}
            ${o.reference ? `<div style="color:#9fb2c8;font-size:9px;margin-top:1px">Réf. ${U.esc(o.reference)}</div>` : ''}
          </td>
          <td class="r" style="color:#0f7a52;font-weight:700">${credit ? U.fmt(credit) : ''}</td>
          <td class="r" style="color:#b0242d;font-weight:700">${debit ? U.fmt(debit) : ''}</td>
          <td class="r"><strong>${U.fmt(courant)}</strong></td>
        </tr>`;
      }).join('');

      const totC = lignes.reduce((x, o) => x + U.n(o.credit), 0);
      const totD = lignes.reduce((x, o) => x + U.n(o.debit), 0);
      const soldeFinal = courant;
      const banque = (c && c.banque) || '';

      const meta = [
        ['Type de compte', (c && c.type) || 'Compte Épargne SGT'],
        ['Banque', banque || '—'],
        ['N° de compte', (c && c.numero_compte) || '—'],
        ['Devise', dev],
        ['Période', opts.debut || opts.fin
          ? (opts.debut ? U.date(opts.debut) : '…') + ' → ' + (opts.fin ? U.date(opts.fin) : '…')
          : 'Toutes les opérations'],
        ['Édité le', U.dateLong(U.today())]
      ];

      return `
        ${enteteDoc('RELEVÉ DE COMPTE', (c && c.numero) || '—',
          `<div style="font-size:9px;color:#9fb2c8;margin-top:5px;letter-spacing:.1em">${U.esc(String((c && c.type) || 'COMPTE ÉPARGNE SGT').toUpperCase())}</div>`)}
        <div class="doc-parties">
          <div class="doc-party">
            <div class="doc-label">Titulaire</div>
            <div class="pname">${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</div>
            <div class="pdet">
              ${banque ? `<span style="display:inline-flex;align-items:center;gap:6px;margin-bottom:2px">`
                + window.SELEX.Banque.badge(banque, 'sm')
                + `<span>${U.esc(banque)}</span></span><br>` : ''}
              ${(c && c.numero_compte) ? 'Compte n° ' + U.esc(c.numero_compte) + '<br>' : ''}
              ${U.esc((c && c.type) || 'Compte Épargne SGT')}
            </div>
          </div>
          <div class="doc-party meta">
            <div class="doc-label">Détails du compte</div>
            ${meta.map(r => `<div class="doc-meta-row"><span>${U.esc(r[0])}</span><span>${U.esc(r[1])}</span></div>`).join('')}
          </div>
        </div>
        <div class="doc-table-wrap">
          <table class="doc-table">
            <thead><tr>
              <th style="width:20px">#</th>
              <th style="width:58px">Date</th>
              <th>Opération / motif</th>
              <th class="r" style="width:76px">Débit</th>
              <th class="r" style="width:76px">Crédit</th>
              <th class="r" style="width:82px">Solde</th>
            </tr></thead>
            <tbody>
              <tr style="background:#f8fafc">
                <td colspan="5" style="font-weight:700;color:#54657d">Solde à reporter${opts.debut ? ' au ' + U.date(opts.debut) : ''}</td>
                <td class="r" style="font-weight:800">${U.fmt(ouverture)}</td>
              </tr>
              ${rows || `<tr><td colspan="6" style="color:#8b9ab0">Aucune opération sur la période</td></tr>`}
              <tr style="background:#f8fafc">
                <td colspan="3" style="font-weight:800">TOTAUX (${lignes.length} opération${lignes.length > 1 ? 's' : ''})</td>
                <td class="r" style="font-weight:800;color:#b0242d">${U.fmt(totD)}</td>
                <td class="r" style="font-weight:800;color:#0f7a52">${U.fmt(totC)}</td>
                <td class="r" style="font-weight:800">${U.fmt(soldeFinal)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="doc-totals-zone">
          <div class="doc-words">
            <strong>Solde du compte arrêté à</strong>
            ${U.esc(window.SELEX.montantEnLettres(soldeFinal, dev))}
          </div>
          <div class="doc-totals">
            <div class="dt"><span>Solde de départ</span><span>${U.fmt(ouverture)} ${U.deviseSym(dev)}</span></div>
            <div class="dt paid"><span>Total des dépôts (crédit)</span><span>+ ${U.fmt(totC)} ${U.deviseSym(dev)}</span></div>
            <div class="dt" style="color:#b0242d"><span>Total des retraits (débit)</span><span>− ${U.fmt(totD)} ${U.deviseSym(dev)}</span></div>
            <div class="dt net"><span>SOLDE ACTUEL</span><span>${U.fmt(soldeFinal)} ${U.deviseSym(dev)}</span></div>
          </div>
        </div>
        <div class="doc-notes">
          <h4>Mention</h4>
          Relevé établi à partir des opérations enregistrées dans l’application ${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}.
          Les montants sont exprimés en ${U.esc(dev)}. Prière de signaler toute anomalie dans les quinze jours.
        </div>
        <div class="doc-signs">
          <div class="doc-sign"><strong>Vérifié par</strong>Nom, date et signature</div>
          ${signataire('La Direction')}
        </div>
        ${piedDoc('finance')}`;
    }
  };

  /* ================= Export PDF / partage ================= */
  function nomFichier(prefixe, numero) {
    return `${prefixe}-${String(numero || 'doc').replace(/[^\w\-]+/g, '_')}.pdf`;
  }

  /* Filigrane : logo officiel, présent sur tous les documents générés (aperçu, PDF, impression) */
  function filigrane() {
    const url = String(window.SELEX.LOGO).replace(/'/g, '%27');
    return `<div class="doc-wm" aria-hidden="true" style="background-image:url('${url}')"></div>`;
  }

  /* Enveloppe commune : garantit le filigrane sur l'aperçu, le PDF et l'impression */
  function papier(html, style) {
    return `<div class="doc-paper"${style ? ` style="${style}"` : ''}>${filigrane()}${html}</div>`;
  }

  /* ---------------- Bibliothèque PDF -------------
     html2pdf n'était chargé que sur certaines pages : depuis Clients,
     Comptabilité ou Paramètres, les boutons PDF et partage ne faisaient
     donc strictement rien. On la charge maintenant à la demande. */
  let promesseLibPdf = null;
  function chargerLibPdf() {
    if (window.html2pdf) return Promise.resolve(window.html2pdf);
    if (promesseLibPdf) return promesseLibPdf;
    promesseLibPdf = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js';
      s.async = true;
      s.onload = () => (window.html2pdf ? resolve(window.html2pdf) : reject(new Error('Module PDF indisponible')));
      s.onerror = () => { promesseLibPdf = null; reject(new Error('Module PDF indisponible')); };
      document.head.appendChild(s);
    });
    return promesseLibPdf;
  }

  /* Copie hors écran du document, à sa largeur réelle (794 px = 210 mm).
     Elle doit rester rendue (pas de display:none) pour html2canvas. */
  function preparerPapier(html) {
    const holder = document.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff;z-index:-1';
    holder.innerHTML = papier(html, 'box-shadow:none');
    document.body.appendChild(holder);
    const paper = holder.querySelector('.doc-paper');

    /* Document plus long qu'une page : la hauteur minimale d'une page A4
       (1122 px) rejetait le pied de page seul sur une feuille presque vide.
       On la neutralise. La classe est ajoutée ici, sur le nœud réellement
       converti : html2pdf clone le document et perd les styles en ligne. */
    if (paper && paper.scrollHeight > 1123) {
      paper.classList.add('doc-flux');
    }
    return { holder, paper };
  }

  /* Blocs qui ne doivent jamais être coupés par un saut de page.
     Sans eux, le total, les mentions et les signatures se retrouvaient
     tranchés en deux au milieu d'une ligne. */
  const BLOCS_INSEPARABLES = [
    '.doc-parties', '.doc-totals-zone', '.doc-notes', '.doc-signs',
    '.doc-table thead', '.doc-table tr'
  ];

  /* Réglages communs de conversion.
     • `windowWidth` est volontairement absent : l'imposer à 794 px réduisait
       la zone de capture de html2canvas et rognait tout le bord droit du
       document (bandeau d'en-tête coupé à 62 % de la page).
     • scrollX / scrollY à 0 : le document est déjà hors écran.
     • margins 0 + format A4 : une page = 210 × 297 mm, sans débord. */
  function optionsPdf(filename) {
    const o = {
      margin: 0,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'], avoid: BLOCS_INSEPARABLES }
    };
    if (filename) o.filename = filename;
    return o;
  }

  async function htmlToPdf(html, filename) {
    const lib = await chargerLibPdf();
    const { holder, paper } = preparerPapier(html);
    try {
      await lib().set(optionsPdf(filename)).from(paper).save();
      return true;
    } finally {
      setTimeout(() => holder.remove(), 400);
    }
  }

  function printDoc(html, titre) {
    const w = window.open('', '_blank', 'width=920,height=1040');
    if (!w) { UI.toast('Autorisez les fenêtres pop-up pour imprimer', 'err'); return; }
    w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
      <title>${U.esc(titre || 'Document')}</title>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Marcellus&display=swap">
      <link rel="stylesheet" href="${location.origin}${location.pathname.replace(/[^/]*$/, '')}css/style.css">
      <style>@page{size:A4;margin:0}body{background:#fff;margin:0}
      .doc-paper{box-shadow:none!important;width:210mm!important;min-height:297mm}</style>
      </head><body>${papier(html)}</body></html>`);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) { } }, 650);
  }

  /* ================= PDF en mémoire =================
     Tout document doit pouvoir sortir en PDF : soit enregistré sur
     l'appareil, soit joint à WhatsApp ou à un e-mail. Le HTML est rendu
     hors écran puis converti en Blob : aucun téléchargement n'est déclenché
     à ce stade, ce qui permet de le joindre avant de partager. */
  async function htmlToPdfBlob(html) {
    const lib = await chargerLibPdf();
    const { holder, paper } = preparerPapier(html);
    try {
      const worker = lib().set(optionsPdf()).from(paper);
      /* outputPdf('blob') est l'API de html2pdf.js ; toBlob() sert de repli */
      return await (typeof worker.outputPdf === 'function' ? worker.outputPdf('blob') : worker.toBlob());
    } finally {
      setTimeout(() => holder.remove(), 400);
    }
  }

  /* Enregistre un Blob sur l'appareil (téléchargement local) */
  function enregistrerBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  /* Le partage de fichiers n'existe que sur les navigateurs mobiles récents
     (Android Chrome, Safari iOS). Ce test doit être SYNCHRONE : il décide,
     pendant le clic, s'il faut réserver une fenêtre pour WhatsApp / e-mail.
     canShare() exige un fichier réel : on lui donne un témoin minuscule. */
  function partageNatifDisponible() {
    try {
      if (!navigator.share || !navigator.canShare) return false;
      const temoin = new File([new Blob(['temoin'], { type: 'text/plain' })], 'temoin.txt', { type: 'text/plain' });
      return !!navigator.canShare({ files: [temoin] });
    } catch (e) { return false; }
  }

  /* Adresses des canaux — calculées sans attente, donc utilisables dans le clic */
  function urlWhatsApp(tel, texte) {
    const num = String(tel || '').replace(/[^\d]/g, '');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(texte || '');
  }

  function urlEmail(dest, sujet, texte) {
    /* Le texte est rédigé pour WhatsApp (*gras*) : on le dépouille
       du balisage avant de le placer dans le corps de l'e-mail. */
    const corps = String(texte || '').replace(/\*+/g, '').replace(/_+/g, '');
    return 'mailto:' + encodeURIComponent(dest || '') +
      '?subject=' + encodeURIComponent(sujet || '') +
      '&body=' + encodeURIComponent(corps);
  }

  /* Panneau d'envoi.
     Sur ordinateur, aucun navigateur ne permet de joindre un fichier à
     wa.me ou à un lien mailto: la pièce jointe doit être ajoutée depuis
     l'application de messagerie. Ce panneau dit donc clairement où est le
     PDF et comment l'attacher — au lieu d'un bouton qui semblait mort. */
  function secoursPartage(opts) {
    opts = opts || {};
    const ancien = document.getElementById('secoursPartage');
    if (ancien) ancien.remove();

    const nom = opts.nom || 'document.pdf';
    const urlPdf = opts.file ? URL.createObjectURL(opts.file) : '';
    const liens = [];
    if (opts.lienWhatsApp) liens.push(`<a class="btn btn-gold" href="${U.esc(opts.lienWhatsApp)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Ouvrir WhatsApp</a>`);
    if (opts.lienEmail) liens.push(`<a class="btn" href="${U.esc(opts.lienEmail)}"><i class="fa-regular fa-envelope"></i> Ouvrir l’e-mail</a>`);
    if (urlPdf) liens.push(`<a class="btn" href="${urlPdf}" download="${U.esc(nom)}"><i class="fa-solid fa-download"></i> Enregistrer le PDF</a>`);

    const el = document.createElement('div');
    el.id = 'secoursPartage';
    el.className = 'secours';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Envoyer le document');
    el.innerHTML = `
      <div class="secours-card">
        <div class="secours-head">
          <strong><i class="fa-solid fa-paperclip"></i> Envoyer le document</strong>
          <button type="button" data-fermer aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>
        </div>
        ${opts.file
          ? `<p class="small">Le PDF <strong>${U.esc(nom)}</strong> est enregistré dans les téléchargements de cet appareil. Ouvrez la conversation, puis joignez-le avec le trombone&nbsp;📎.</p>`
          : `<p class="small">Choisissez le canal d’envoi.</p>`}
        <div class="secours-links">${liens.join('')}</div>
        ${urlPdf ? `<p class="hint">Le bouton <strong>Enregistrer le PDF</strong> en garde une copie si le téléchargement automatique a été bloqué.</p>` : ''}
      </div>`;
    document.body.appendChild(el);

    const fermer = () => {
      if (urlPdf) setTimeout(() => URL.revokeObjectURL(urlPdf), 600);
      el.remove();
    };
    el.querySelector('[data-fermer]').onclick = fermer;
    return el;
  }

  const PDF = {
    async export(html, filename, label) {
      UI.toast('Génération du PDF…', 'info', 1800);
      try {
        await htmlToPdf(html, filename);
        UI.toast((label || 'Document') + ' exporté en PDF');
        return true;
      } catch (e) {
        console.warn(e);
        UI.toast('Export direct indisponible — utilisez l’impression pour enregistrer en PDF', 'err', 5200);
        printDoc(html, label);
        return false;
      }
    },
    print(html, titre) { printDoc(html, titre); },

    /* Fabrique le fichier PDF (objet File) prêt à être joint */
    async fichier(html, filename) {
      const blob = await htmlToPdfBlob(html);
      const nom = filename || 'document.pdf';
      try { return new File([blob], nom, { type: 'application/pdf' }); }
      catch (e) {
        /* Navigateur sans constructeur File : on renvoie le Blob habillé */
        blob.name = nom;
        return blob;
      }
    },

    /* Enregistrer le PDF sur l'appareil */
    async enregistrer(html, filename, label) {
      UI.toast('Préparation du PDF…', 'info', 1600);
      try {
        const blob = await htmlToPdfBlob(html);
        enregistrerBlob(blob, filename || 'document.pdf');
        UI.toast((label || 'Document') + ' enregistré sur l’appareil');
        /* Dans un cadre restreint (aperçu intégré), le téléchargement peut
           être bloqué : on laisse aussi un lien direct vers le fichier. */
        if (window.self !== window.top) {
          const f = (function () { try { return new File([blob], filename || 'document.pdf', { type: 'application/pdf' }); } catch (e) { return blob; } })();
          secoursPartage({ file: f, nom: filename || 'document.pdf' });
        }
        return true;
      } catch (e) {
        console.warn(e);
        UI.toast('PDF indisponible — utilisez l’impression', 'err', 5000);
        printDoc(html, label);
        return false;
      }
    },

    /* Partage du PDF en pièce jointe.
       canal : 'partage' (feuille de partage), 'whatsapp', 'email'.
       Sur téléphone, le PDF est réellement joint (Web Share API).
       Sur ordinateur, il est enregistré puis la conversation s'ouvre. */
    async partager(opts) {
      opts = opts || {};
      const canal = opts.canal || 'partage';
      const nom = opts.filename || 'document.pdf';
      const titre = opts.titre || nom;

      /* ---- 1. Décisions SYNCHRONES, encore dans le clic de l'utilisateur ----
         window.open() n'est autorisé que pendant le geste. Comme la fabrication
         du PDF prend ~1,5 s, ouvrir la fenêtre après cette attente la faisait
         bloquer par le navigateur : c'était la cause des partages sans effet.
         On réserve donc la fenêtre maintenant, avant toute attente. */
      const natif = partageNatifDisponible();
      const lienWhatsApp = urlWhatsApp(opts.tel, opts.texte);
      const lienEmail = urlEmail(opts.email, titre, opts.texte);
      const lien = canal === 'whatsapp' ? lienWhatsApp : canal === 'email' ? lienEmail : null;
      let fenetre = (lien && !natif) ? window.open('', '_blank') : null;

      UI.toast('Préparation du PDF…', 'info', 1800);

      /* ---- 2. Fabrication du PDF ---- */
      let file = null;
      try { file = await PDF.fichier(opts.html, nom); }
      catch (e) { console.warn('PDF non généré', e); }

      /* ---- 3. Téléphone : le PDF est réellement joint ----
         Web Share niveau 2 transmet le fichier au sélecteur d'applications :
         l'utilisateur choisit WhatsApp (ou Gmail) et la pièce jointe est déjà
         là, il n'a plus qu'à appuyer sur Envoyer. */
      if (file && natif) {
        if (fenetre) { try { fenetre.close(); } catch (e) { } fenetre = null; }
        try {
          await navigator.share({ files: [file], title: titre, text: opts.texte || '' });
          UI.toast('PDF envoyé');
          return true;
        } catch (e) {
          /* Partage annulé par l'utilisateur : rien de plus à faire */
          if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) return false;
          console.warn('Partage natif refusé', e);
        }
      }

      /* ---- 4. Ordinateur : le PDF est enregistré sur l'appareil ----
         Aucun navigateur de bureau ne peut joindre un fichier à wa.me ou à
         un lien mailto:. On enregistre donc le PDF et on ouvre la
         conversation ; le panneau explique ensuite où trouver le fichier. */
      if (file) enregistrerBlob(file, nom);

      /* ---- 5. Ouverture du canal dans la fenêtre réservée ---- */
      if (lien && fenetre) {
        try {
          fenetre.location.href = lien;
          fenetre = null;
        } catch (e) { fenetre = null; }
      } else if (lien) {
        try { window.open(lien, '_blank', 'noopener'); } catch (e) { }
      }

      /* ---- 6. Panneau d'envoi : dit où est le PDF et comment le joindre ---- */
      secoursPartage({ file, nom, lienWhatsApp, lienEmail });

      if (file) UI.toast('PDF enregistré — joignez-le à la conversation', 'ok', 6500);
      return true;
    },

    /* Alias court utilisé par les boutons d'aperçu */
    partagerPDF(html, filename, opts) {
      return PDF.partager(Object.assign({ html, filename }, opts || {}));
    },

    filtreVisible(el) {
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  /* ================= Aperçu dans une modale =================
     Tout document de l'application passe par ici : les actions PDF
     (enregistrer, partager, WhatsApp, e-mail) sont donc présentes sur
     chaque document, sans avoir à les recâbler page par page.
     opts.texte / opts.tel / opts.email alimentent le message et le destinataire. */
  function apercu(html, opts) {
    opts = opts || {};
    const filename = opts.filename || 'document.pdf';
    const titre = opts.title || 'Aperçu du document';
    const texte = opts.texte || (Settings.current.nom + '\n' + titre);
    const tel = opts.tel || '';
    const email = opts.email || '';

    const { box } = UI.modal({
      size: 'lg',
      title: titre,
      subtitle: opts.subtitle || '',
      body: `<div class="doc-scroll">${papier(html)}</div>`,
      footer: `
        <button class="btn btn-sm" data-doc="print"><i class="fa-solid fa-print"></i> Imprimer</button>
        <button class="btn btn-sm" data-doc="save"><i class="fa-solid fa-download"></i> Enregistrer le PDF</button>
        <button class="btn btn-sm" data-doc="share"><i class="fa-solid fa-share-nodes"></i> Partager le PDF</button>
        <button class="btn btn-sm" data-doc="wa"><i class="fa-brands fa-whatsapp" style="color:#25D366"></i> WhatsApp</button>
        <button class="btn btn-sm" data-doc="mail"><i class="fa-regular fa-envelope"></i> E-mail</button>
        <div class="spacer"></div>
        ${opts.extraFooter || ''}
        <button class="btn btn-primary btn-sm" data-doc="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-doc=close]').onclick = close;
        b.querySelector('[data-doc=print]').onclick = () => PDF.print(html, filename);

        /* Un seul PDF à la fois : on verrouille les boutons pendant la conversion */
        const pendant = (btn, fn) => {
          if (btn.disabled) return;
          const groupe = b.querySelectorAll('[data-doc]');
          groupe.forEach(x => { x.disabled = true; });
          Promise.resolve(fn()).finally(() => { groupe.forEach(x => { x.disabled = false; }); });
        };

        b.querySelector('[data-doc=save]').onclick = (e) =>
          pendant(e.currentTarget, () => PDF.enregistrer(html, filename, titre));

        b.querySelector('[data-doc=share]').onclick = (e) =>
          pendant(e.currentTarget, () => PDF.partager({
            html, filename, titre, texte, tel, email, canal: 'partage'
          }));

        b.querySelector('[data-doc=wa]').onclick = (e) =>
          pendant(e.currentTarget, () => PDF.partager({
            html, filename, titre, texte, tel, email, canal: 'whatsapp'
          }));

        b.querySelector('[data-doc=mail]').onclick = (e) =>
          pendant(e.currentTarget, () => PDF.partager({
            html, filename, titre, texte, tel, email, canal: 'email'
          }));

        if (typeof opts.onMount === 'function') opts.onMount(b, close);
      }
    });
    return box;
  }

  /* ================= Partage WhatsApp / e-mail ================= */
  const Partage = {
    message(f) {
      const s = Settings.current;
      const c = BIZ.compute(f);
      const dev = f.devise || s.devise;
      const titre = TITRES[f.type] || 'FACTURE';
      return `*${s.nom}*\n${titre} N° ${f.numero}\n\nClient : ${f.client_nom || '—'}\nDate : ${U.date(f.date)}\nMontant : ${U.money(c.net, dev)}${c.dejaPaye ? `\nDéjà versé : ${U.money(c.dejaPaye, dev)}` : ''}\n\n${s.telephone} · ${s.email1}`;
    },
    whatsapp(texte, tel) {
      const num = String(tel || '').replace(/[^\d]/g, '');
      const url = `https://wa.me/${num ? num : ''}?text=${encodeURIComponent(texte)}`;
      window.open(url, '_blank');
    },
    email(objet, texte, dest) {
      window.location.href = `mailto:${encodeURIComponent(dest || '')}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(texte)}`;
    },

    /* Message de partage d'une fiche conteneur (WhatsApp / e-mail) */
    conteneur(c) {
      const s = Settings.current;
      const dev = c.devise || s.devise || 'USD';
      const nb = U.n(c.quantite) > 0 ? U.n(c.quantite) : 1;
      const total = U.n(c.prix_conteneur) * nb + U.n(c.frais_transit) + U.n(c.frais_douane) + U.n(c.autres_frais);
      return `*${s.nom}*\nFICHE CONTENEUR ${c.reference || ''}\n\n`
        + `N° conteneur : ${c.numero || '—'}\n`
        + `Type : ${c.type_conteneur || '—'}${nb > 1 ? ' × ' + nb : ''}\n`
        + `Armateur : ${c.armateur || '—'}\n`
        + `Provenance : ${c.pays_provenance || '—'}\n`
        + `${c.port_embarquement || '—'} → ${c.port_debarquement || '—'}\n`
        + `Marchandise : ${c.marchandise || '—'}\n`
        + `Statut : ${c.statut || 'Réservé'}\n`
        + (c.date_arrivee_prevue ? `Arrivée prévue : ${U.date(c.date_arrivee_prevue)}\n` : '')
        + (c.date_arrivee ? `Arrivé le : ${U.date(c.date_arrivee)}\n` : '')
        + `*Coût total : ${U.money(total, dev)}*\n\n`
        + `${s.telephone} · ${s.email1}`;
    }
  };

  window.SELEX.BIZ = BIZ;
  window.SELEX.DOC = DOC;
  window.SELEX.PDF = PDF;
  window.SELEX.apercu = apercu;
  window.SELEX.Partage = Partage;
  window.SELEX.TITRES = TITRES;
  window.SELEX.nomFichier = nomFichier;
})();
