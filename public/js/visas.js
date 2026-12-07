/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Gestion des visas
   Demandes par destination (Dubaï, Chine, Turquie, RSA,
   Europe, Canada, Autres), dossier du demandeur, frais,
   suivi du statut, rapport et facture imprimables.
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, DOC, apercu, Partage, nomFichier } = window.SELEX;

  /* ---------------- Référentiels ---------------- */

  /* Les sept zones demandées, dans cet ordre. La valeur est stockée telle
     quelle ; « Autres » reste libre et accepte une précision (v. pays). */
  const DESTINATIONS = ['Dubaï', 'Chine', 'Turquie', 'RSA', 'Europe', 'Canada', 'Autres'];

  const STATUTS = ['Nouvelle demande', 'En attente', 'Obtenu', 'Refusé'];
  const CLASS_STATUT = {
    'Nouvelle demande': 'b-nouvelle',
    'En attente': 'b-attente',
    'Obtenu': 'b-obtenu',
    'Refusé': 'b-refuse'
  };

  const TYPES_VISA = ['Touristique', 'Affaires', 'Études', 'Travail', 'Transit', 'Visite familiale', 'Autre'];
  const SEXES = ['Masculin', 'Féminin'];
  const SITUATIONS = ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf(ve)'];
  const PIECES = ['Passeport valide', 'Photos d’identité', 'Formulaire de demande',
    'Billet d’avion', 'Réservation d’hôtel', 'Relevé bancaire', 'Attestation de travail',
    'Assurance voyage', 'Lettre d’invitation', 'Certificat de vaccination'];

  const state = { visas: [], paiements: [], page: null, q: '', dest: '', statut: '' };

  /* ---------------- Calculs ---------------- */

  function total(v) { return BIZ.visaTotal(v); }
  function paye(v) { return BIZ.paidForVisa(state.paiements, v && v.id); }
  function reste(v) { return Math.max(0, total(v) - paye(v)); }

  /* Prochain numéro de dossier VIS-AAAA-NNN. On compte les numéros déjà
     attribués : un dossier supprimé ne doit pas faire réutiliser son numéro. */
  function prochainNumero() {
    const y = new Date().getFullYear();
    const re = new RegExp('^VIS-' + y + '-(\\d{3,})$', 'i');
    let max = 0;
    (state.visas || []).forEach(v => {
      const m = String((v && v.numero) || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'VIS-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  /* Numéro de facture du dossier : VIS-F-AAAA-NNN, indépendant du dossier. */
  function prochainNumeroFacture() {
    const y = new Date().getFullYear();
    const re = new RegExp('^VIS-F-' + y + '-(\\d{3,})$', 'i');
    let max = 0;
    (state.visas || []).forEach(v => {
      const m = String((v && v.facture_numero) || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'VIS-F-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  /* ---------------- Démarrage ---------------- */

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'visas',
      title: 'Gestion des visas',
      subtitle: 'Dubaï · Chine · Turquie · RSA · Europe · Canada · Autres — demandeurs, frais et suivi',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-passport"></i> Nouvelle demande</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
    const params = new URLSearchParams(location.search);
    if (params.get('id')) {
      const v = state.visas.find(x => String(x.id) === String(params.get('id')));
      if (v) dossier(v);
    }
  }

  async function reload() {
    try {
      const [visas, paiements] = await Promise.all([DB.all('visas'), DB.all('paiements')]);
      state.visas = visas;
      state.paiements = paiements;
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  /* ---------------- Liste ---------------- */

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const q = state.q.toLowerCase();

    /* Un dossier « Obtenu » ou « Refusé » est clos : il passe en fin de liste. */
    const clos = v => v.statut === 'Obtenu' || v.statut === 'Refusé';

    const rows = state.visas.filter(v => {
      if (state.dest && v.destination !== state.dest) return false;
      if (state.statut && v.statut !== state.statut) return false;
      return !q || [v.numero, v.demandeur_nom, v.passeport, v.telephone, v.whatsapp,
        v.email, v.destination, v.type_visa, v.pays, v.profession]
        .some(x => String(x || '').toLowerCase().includes(q));
    }).sort((a, b) => {
      const ra = clos(a) ? 1 : 0, rb = clos(b) ? 1 : 0;
      if (ra !== rb) return ra - rb;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

    const nb = s => state.visas.filter(v => v.statut === s).length;
    const encaisse = state.visas.reduce((s, v) => s + paye(v), 0);
    const attendu = state.visas.filter(v => v.statut !== 'Refusé').reduce((s, v) => s + total(v), 0);
    const impayes = state.visas.reduce((s, v) => s + reste(v), 0);

    const onglets = [`<button class="tab${state.dest === '' ? ' active' : ''}" data-dest="">
        Toutes <span class="small muted">(${state.visas.length})</span></button>`]
      .concat(DESTINATIONS.map(d => {
        const n = state.visas.filter(v => v.destination === d).length;
        return `<button class="tab${state.dest === d ? ' active' : ''}" data-dest="${U.esc(d)}">
          ${U.esc(d)} <span class="small muted">(${n})</span></button>`;
      })).join('');

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-passport"></i></div>
          <div class="kpi-label">Dossiers de visa</div></div>
          <div class="kpi-value">${state.visas.length}</div>
          <div class="kpi-foot">${nb('Nouvelle demande')} nouvelle(s) · ${nb('En attente')} en attente</div></div>

        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-stamp"></i></div>
          <div class="kpi-label">Visas obtenus</div></div>
          <div class="kpi-value">${nb('Obtenu')}</div>
          <div class="kpi-foot">${nb('Refusé')} refusé(s)</div></div>

        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
          <div class="kpi-label">Encaissé sur les visas</div></div>
          <div class="kpi-value">${U.fmt(encaisse, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">sur ${U.fmt(attendu, 0)} ${U.deviseSym(dev)} de frais</div></div>

        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div>
          <div class="kpi-label">Reste à encaisser</div></div>
          <div class="kpi-value">${U.fmt(impayes, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Frais de dossier non réglés</div></div>
      </div>

      <div class="tabs" style="margin-bottom:12px;flex-wrap:wrap">${onglets}</div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un demandeur, un passeport, un téléphone…" value="${U.esc(state.q)}"></div>
        <select id="fSt"><option value="">Tous les statuts</option>
          ${STATUTS.map(s => `<option${state.statut === s ? ' selected' : ''}>${U.esc(s)}</option>`).join('')}</select>
        <div style="margin-left:auto;display:flex;gap:8px">
          <button class="btn btn-sm" id="btnCsv"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
        </div>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr>
            <th>Dossier / demandeur</th><th>Destination</th><th>Type de visa</th>
            <th>Coordonnées</th><th class="num">Frais</th><th class="num">Reste</th>
            <th>Statut</th><th style="text-align:right">Actions</th>
          </tr></thead>
          <tbody>${rows.map(v => {
            const devV = v.devise || dev;
            const r = reste(v);
            return `<tr data-id="${U.esc(v.id)}">
              <td>
                <span class="docno">${U.esc(v.numero || '—')}</span>
                <div class="cell-title" style="margin-top:2px">${U.esc(v.demandeur_nom || '—')}</div>
                <div class="cell-sub">${U.date(v.date)}${v.passeport ? ' · passeport ' + U.esc(v.passeport) : ''}</div>
              </td>
              <td class="cell-m"><span class="chip plain"><i class="fa-solid fa-location-dot"></i> ${U.esc(v.destination || '—')}</span>
                ${v.destination === 'Autres' && v.pays ? `<div class="cell-sub">${U.esc(v.pays)}</div>` : ''}</td>
              <td class="cell-m">${U.esc(v.type_visa || '—')}
                <div class="cell-sub">${v.date_depart ? 'départ ' + U.date(v.date_depart) : ''}</div></td>
              <td class="cell-m">${U.esc(window.SELEX.Phone.pretty(v.telephone) || '—')}
                <div class="cell-sub">${U.esc(v.email || v.ville_residence || '')}</div></td>
              <td class="num">${U.fmt(total(v), 0)} ${U.deviseSym(devV)}</td>
              <td class="num strong" style="color:${r > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(r, 0)}</td>
              <td><span class="badge ${CLASS_STATUT[v.statut] || 'b-nouvelle'}">${U.esc(v.statut || 'Nouvelle demande')}</span></td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="dossier" title="Ouvrir le dossier"><i class="fa-solid fa-folder-open"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon" data-a="rapport" title="Imprimer le rapport"><i class="fa-solid fa-file-lines"></i></button>
                <button class="btn-icon" data-a="facture" title="Imprimer la facture"><i class="fa-solid fa-file-invoice-dollar"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}</tbody></table></div>` : UI.empty(
            state.q || state.statut || state.dest ? 'Aucun dossier de visa trouvé' : 'Aucune demande de visa',
            state.q || state.statut || state.dest ? 'Modifiez les filtres de recherche.'
              : 'Enregistrez un demandeur, sa destination et ses coordonnées, puis suivez son dossier jusqu’à l’obtention du visa. Le rapport et la facture s’impriment depuis la fiche.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-passport"></i> Nouvelle demande</button>')}
      </div></div>`;

    /* Filtres */
    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => {
      state.q = e.target.value;
      render();
      const n = state.page.querySelector('#q');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 260);
    p.querySelector('#fSt').onchange = e => { state.statut = e.target.value; render(); };
    p.querySelectorAll('[data-dest]').forEach(b => {
      b.onclick = () => { state.dest = b.dataset.dest; render(); };
    });
    p.querySelector('#btnCsv').onclick = exportCsv;

    /* Actions de ligne */
    p.querySelectorAll('tbody tr').forEach(tr => {
      const v = state.visas.find(x => String(x.id) === tr.dataset.id);
      if (!v) return;
      tr.querySelectorAll('[data-a]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const a = btn.dataset.a;
          if (a === 'dossier') dossier(v);
          if (a === 'edit') editer(v);
          if (a === 'rapport') imprimerRapport(v);
          if (a === 'facture') imprimerFacture(v);
          if (a === 'del') supprimer(v);
        };
      });
    });
  }

  /* ---------------- Export CSV ---------------- */

  function exportCsv() {
    const entetes = ['Numéro', 'Date', 'Demandeur', 'Destination', 'Pays', 'Type de visa',
      'Passeport', 'Téléphone', 'WhatsApp', 'E-mail', 'Statut', 'Devise',
      'Frais consulaires', 'Frais de service', 'Autres frais', 'Total', 'Payé', 'Reste'];
    const esc = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
    const lignes = state.visas.map(v => [
      v.numero, v.date, v.demandeur_nom, v.destination, v.pays, v.type_visa,
      v.passeport, v.telephone, v.whatsapp, v.email, v.statut, v.devise || Settings.current.devise,
      U.n(v.frais_consulaire), U.n(v.frais_service), U.n(v.autres_frais),
      total(v), paye(v), reste(v)
    ].map(esc).join(';'));
    const csv = '\ufeff' + [entetes.map(esc).join(';')].concat(lignes).join('\r\n');
    U.download('visas-' + U.today() + '.csv', csv, 'text/csv;charset=utf-8');
    UI.toast('Export CSV généré');
  }

  /* ---------------- Documents imprimables ---------------- */

  function partageTexte(v) {
    const s = Settings.current;
    const dev = v.devise || s.devise || 'USD';
    return `*${s.nom}*\nDOSSIER VISA ${v.numero || ''}\n\n`
      + `Demandeur : ${v.demandeur_nom || '—'}\n`
      + `Destination : ${v.destination || '—'}${v.pays ? ' (' + v.pays + ')' : ''}\n`
      + `Type de visa : ${v.type_visa || '—'}\n`
      + `Passeport : ${v.passeport || '—'}\n`
      + `Statut : ${v.statut || 'Nouvelle demande'}\n`
      + `Frais de dossier : ${U.money(total(v), dev)}\n`
      + `Déjà réglé : ${U.money(paye(v), dev)}\n`
      + `*Reste à payer : ${U.money(reste(v), dev)}*\n\n`
      + `${s.telephone} · ${s.email1}`;
  }

  function imprimerRapport(v) {
    apercu(DOC.visa(v, state.paiements), {
      title: 'RAPPORT DE DEMANDE DE VISA ' + (v.numero || ''),
      subtitle: [v.demandeur_nom, v.destination, v.statut].filter(Boolean).join(' · '),
      filename: nomFichier('Rapport-visa', v.numero),
      tel: v.telephone || '',
      email: v.email || '',
      texte: partageTexte(v)
    });
  }

  function imprimerFacture(v) {
    /* Le numéro de facture est attribué au premier tirage puis conservé :
       réimprimer une facture ne doit jamais changer son numéro. */
    if (!v.facture_numero) {
      v.facture_numero = prochainNumeroFacture();
      DB.update('visas', v.id, Object.assign({}, v, { facture_numero: v.facture_numero }))
        .then(() => reload()).catch(() => { /* document imprimable même si la sauvegarde échoue */ });
    }
    apercu(DOC.factureVisa(v, state.paiements, v.facture_numero), {
      title: 'FACTURE FRAIS DE VISA ' + (v.facture_numero || ''),
      subtitle: [v.demandeur_nom, v.destination].filter(Boolean).join(' · '),
      filename: nomFichier('Facture-visa', v.facture_numero || v.numero),
      tel: v.telephone || '',
      email: v.email || '',
      texte: partageTexte(v),
      extraFooter: reste(v) > 0.01
        ? `<button class="btn btn-sm btn-gold" data-doc="payvisa"><i class="fa-solid fa-money-bill-wave"></i> Encaisser</button>`
        : '',
      onMount(b, close) {
        const bp = b.querySelector('[data-doc=payvisa]');
        if (bp) bp.onclick = () => { close(); paiement(v); };
      }
    });
  }

  /* ---------------- Fiche du dossier ---------------- */

  function ligne(label, val, opts) {
    opts = opts || {};
    if (opts.hide && !val) return '';
    return `<div class="stat-line"><span>${U.esc(label)}</span>
      <strong${opts.style ? ` style="${opts.style}"` : ''}>${val === '' || val == null ? '—' : (opts.raw ? val : U.esc(val))}</strong></div>`;
  }

  function dossier(v) {
    const dev = v.devise || Settings.current.devise;
    const t = total(v), pg = paye(v), r = Math.max(0, t - pg);
    const pc = U.pct(pg, t);
    const pays = (state.paiements || [])
      .filter(p => String(p.visa_id) === String(v.id))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const pieces = U.parseArray(v.pieces);

    UI.modal({
      size: 'lg',
      title: 'Dossier visa ' + (v.numero || ''),
      subtitle: [v.demandeur_nom, v.destination, v.type_visa].filter(Boolean).join(' · '),
      body: `
        <div class="chain">
          ${STATUTS.map(s => `<div class="chain-step${v.statut === s ? ' done' : ''}">
            <i class="fa-solid ${v.statut === s ? 'fa-circle-check' : 'fa-circle'}"></i>
            <div><strong>${U.esc(s)}</strong></div>
          </div>`).join('')}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap;margin-bottom:12px">
          <div><div class="kpi-label">Statut du dossier</div>
            <span class="badge ${CLASS_STATUT[v.statut] || 'b-nouvelle'}" style="margin-top:5px">${U.esc(v.statut || 'Nouvelle demande')}</span></div>
          <div style="text-align:right"><div class="kpi-label">Frais de dossier</div>
            <div style="font-size:20px;font-weight:800">${U.money(t, dev)}</div></div>
        </div>

        <div class="grid grid-2" style="gap:14px">
          <div class="fieldset">
            <div class="doc-label">Demandeur</div>
            ${ligne('Nom et prénom(s)', v.demandeur_nom)}
            ${ligne('Date de naissance', v.date_naissance ? U.date(v.date_naissance) : '')}
            ${ligne('Lieu de naissance', v.lieu_naissance)}
            ${ligne('Nationalité', v.nationalite)}
            ${ligne('Sexe', v.sexe)}
            ${ligne('Profession', v.profession)}
            ${ligne('Situation matrimoniale', v.situation_famille)}
          </div>

          <div class="fieldset">
            <div class="doc-label">Coordonnées</div>
            ${ligne('Téléphone', window.SELEX.Phone.pretty(v.telephone))}
            ${ligne('WhatsApp', window.SELEX.Phone.pretty(v.whatsapp))}
            ${ligne('E-mail', v.email)}
            ${ligne('Adresse', v.adresse)}
            ${ligne('Ville / pays de résidence', v.ville_residence)}
          </div>

          <div class="fieldset">
            <div class="doc-label">Voyage</div>
            ${ligne('Destination', v.destination)}
            ${ligne('Pays (si Autres)', v.pays)}
            ${ligne('Type de visa', v.type_visa)}
            ${ligne('Motif du voyage', v.motif)}
            ${ligne('Départ souhaité', v.date_depart ? U.date(v.date_depart) : '')}
            ${ligne('Durée du séjour', v.duree_sejour)}
          </div>

          <div class="fieldset">
            <div class="doc-label">Passeport et démarches</div>
            ${ligne('Type de passeport', v.type_passeport)}
            ${ligne('N° de passeport', v.passeport)}
            ${ligne('Délivré le', v.passeport_delivre ? U.date(v.passeport_delivre) : '')}
            ${ligne('Expire le', v.passeport_expire ? U.date(v.passeport_expire) : '')}
            ${ligne('Rendez-vous ambassade', v.date_rendez_vous ? U.date(v.date_rendez_vous) : '')}
            ${ligne('Dépôt du dossier', v.date_depot ? U.date(v.date_depot) : '')}
            ${ligne('Décision', v.date_decision ? U.date(v.date_decision) : '')}
            ${ligne('N° de visa délivré', v.numero_visa)}
            ${ligne('Validité du visa', v.validite_visa)}
          </div>
        </div>

        <div class="section-label" style="margin-top:16px">Comptabilité du dossier</div>
        <div class="fieldset">
          ${ligne('Frais consulaires', U.money(v.frais_consulaire, dev))}
          ${ligne('Frais de service SELEX', U.money(v.frais_service, dev))}
          ${ligne('Autres frais (traduction, légalisation, photos)', U.money(v.autres_frais, dev))}
          <div class="stat-line" style="border-top:1px solid var(--line);padding-top:7px">
            <span><strong>Total des frais</strong></span><strong>${U.money(t, dev)}</strong></div>
          <div class="stat-line"><span>Déjà réglé</span><strong style="color:#0f7a52">${U.money(pg, dev)}</strong></div>
          <div class="stat-line"><span>Reste à payer</span>
            <strong style="color:${r > 0.01 ? '#b0242d' : '#0f7a52'}">${U.money(r, dev)}</strong></div>
          <div class="progress ${pc >= 99.9 ? 'g' : ''}" style="margin-top:9px;height:7px"><span style="width:${pc}%"></span></div>
          <div class="hint" style="margin-top:4px">${U.fmt(pc, 1)} % réglé</div>
        </div>

        ${pieces.length ? `<div class="section-label" style="margin-top:14px">Pièces du dossier</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">${pieces.map(x => `<span class="chip plain"><i class="fa-solid fa-check" style="color:#0f7a52"></i> ${U.esc(x)}</span>`).join('')}</div>` : ''}

        <div class="section-label" style="margin-top:16px">Paiements reçus (${pays.length})</div>
        ${pays.length ? `<div class="mini-list">${pays.map(p2 => `
          <div class="mini-item">
            <div class="mini-ic" style="background:#e6f5ee;color:#0f7a52"><i class="fa-solid fa-arrow-down"></i></div>
            <div class="mini-main"><div class="mini-title">${U.esc(p2.mode || 'Paiement')}${p2.reference ? ' · ' + U.esc(p2.reference) : ''}</div>
              <div class="mini-sub">${U.date(p2.date)}${p2.note ? ' · ' + U.esc(p2.note) : ''}</div></div>
            <div class="mini-val" style="color:#0f7a52">${U.money(p2.montant, p2.devise)}</div>
          </div>`).join('')}</div>`
          : '<p class="small muted">Aucun paiement enregistré sur ce dossier.</p>'}

        ${v.notes ? `<div class="alert info" style="margin-top:14px"><i class="fa-solid fa-note-sticky"></i>
          <div>${U.esc(v.notes)}</div></div>` : ''}`,
      footer: `
        <button class="btn btn-sm" data-act="rapport"><i class="fa-solid fa-file-lines"></i> Rapport</button>
        <button class="btn btn-sm" data-act="facture"><i class="fa-solid fa-file-invoice-dollar"></i> Facture</button>
        <button class="btn btn-sm" data-act="edit"><i class="fa-solid fa-pen"></i> Modifier</button>
        ${r > 0.01 ? `<button class="btn btn-sm btn-gold" data-act="pay"><i class="fa-solid fa-money-bill-wave"></i> Paiement</button>` : ''}
        <div class="spacer"></div>
        <button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelector('[data-act=rapport]').onclick = () => { close(); imprimerRapport(v); };
        b.querySelector('[data-act=facture]').onclick = () => { close(); imprimerFacture(v); };
        b.querySelector('[data-act=edit]').onclick = () => { close(); editer(v); };
        const payBtn = b.querySelector('[data-act=pay]');
        if (payBtn) payBtn.onclick = () => { close(); paiement(v); };
      }
    });
  }

  /* ---------------- Encaissement ---------------- */

  function paiement(v) {
    const dev = v.devise || Settings.current.devise;
    const r = reste(v);
    UI.modal({
      size: 'md',
      title: 'Encaisser les frais de visa',
      subtitle: `${v.numero || ''} — ${v.demandeur_nom || ''}`,
      body: `
        <div class="form-grid">
          <div class="field"><label>Montant reçu <span class="req">*</span></label>
            <input type="number" step="any" min="0" id="pv_montant" value="${r > 0 ? r : ''}" placeholder="0.00">
            <span class="hint">Reste à payer : <strong>${U.money(r, dev)}</strong></span></div>
          <div class="field"><label>Devise</label>
            <select id="pv_dev">
              <option value="USD"${dev === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${dev === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${dev === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field"><label>Date</label><input type="date" id="pv_date" value="${U.today()}"></div>
          <div class="field"><label>Mode de paiement</label>
            <select id="pv_mode"><option>Espèces</option><option>Banque</option>
              <option>Mobile Money</option><option>Chèque</option><option>Autre</option></select></div>
          <div class="field"><label>Référence</label><input type="text" id="pv_ref" placeholder="Bordereau, n° transaction"></div>
          <div class="field"><label>Note</label><input type="text" id="pv_note" placeholder="Facultatif"></div>
          <div class="field span-2"><label class="checkline">
            <input type="checkbox" id="pv_compta" checked> Enregistrer aussi en comptabilité (entrée de caisse)</label></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-check"></i> Valider le paiement</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const btn = e.currentTarget;
          const montant = U.n(b.querySelector('#pv_montant').value);
          if (montant <= 0) { UI.toast('Saisissez un montant supérieur à zéro', 'err'); return; }
          btn.disabled = true;
          const devP = b.querySelector('#pv_dev').value;
          const date = b.querySelector('#pv_date').value || U.today();
          const mode = b.querySelector('#pv_mode').value;
          const reference = b.querySelector('#pv_ref').value.trim();
          const note = b.querySelector('#pv_note').value.trim();
          try {
            await DB.create('paiements', {
              id: U.uid(), visa_id: v.id, facture_id: '', vehicule_id: '',
              reference_doc: v.numero || '',
              client_nom: v.demandeur_nom || '',
              date, montant, devise: devP, mode, reference, note,
              en_comptabilite: b.querySelector('#pv_compta').checked
            });
            if (b.querySelector('#pv_compta').checked) {
              await DB.create('transactions', {
                id: U.uid(), date, type: 'entree', categorie: 'Autres recettes',
                libelle: 'Frais de visa ' + (v.numero || '') + (v.demandeur_nom ? ' — ' + v.demandeur_nom : ''),
                montant, devise: devP, mode, reference, visa_id: v.id, note
              });
            }
            UI.toast('Paiement de ' + U.money(montant, devP) + ' enregistré');
            close();
            await reload();
            const maj = state.visas.find(x => String(x.id) === String(v.id));
            if (maj) dossier(maj);
          } catch (err) {
            UI.toast('Paiement non enregistré : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ---------------- Formulaire ---------------- */

  function editer(visa) {
    const isNew = !visa;
    const v = Object.assign({
      date: U.today(), devise: Settings.current.devise || 'USD', statut: 'Nouvelle demande',
      destination: 'Dubaï', type_visa: 'Touristique', nationalite: 'Congolaise (RDC)',
      frais_consulaire: 0, frais_service: 0, autres_frais: 0
    }, visa || {});
    const piecesActuelles = U.parseArray(v.pieces);

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouvelle demande de visa' : 'Modifier ' + (v.numero || 'le dossier'),
      subtitle: 'Demandeur, coordonnées, destination, frais et statut du dossier.',
      body: `
        <div class="form-grid">
          <div class="field"><label>N° de dossier</label>
            <input type="text" id="w_num" value="${U.esc(v.numero || '')}" placeholder="Généré automatiquement (VIS-…)"></div>
          <div class="field"><label>Date de la demande</label>
            <input type="date" id="w_date" value="${U.esc(v.date || U.today())}"></div>

          <div class="section-label span-2">Demandeur</div>
          <div class="field span-2"><label>Nom et prénom(s) <span class="req">*</span></label>
            <input type="text" id="w_nom" value="${U.esc(v.demandeur_nom || '')}" placeholder="Ex. KABEYA MUKENDI Jean"></div>
          <div class="field"><label>Date de naissance</label>
            <input type="date" id="w_naiss" value="${U.esc(v.date_naissance || '')}"></div>
          <div class="field"><label>Lieu de naissance</label>
            <input type="text" id="w_lieunaiss" value="${U.esc(v.lieu_naissance || '')}" placeholder="Ex. Kinshasa"></div>
          <div class="field"><label>Nationalité</label>
            <input type="text" id="w_nat" value="${U.esc(v.nationalite || '')}" placeholder="Ex. Congolaise (RDC)"></div>
          <div class="field"><label>Sexe</label>
            <select id="w_sexe"><option value="">—</option>
              ${SEXES.map(s => `<option${v.sexe === s ? ' selected' : ''}>${U.esc(s)}</option>`).join('')}</select></div>
          <div class="field"><label>Profession</label>
            <input type="text" id="w_prof" value="${U.esc(v.profession || '')}" placeholder="Ex. Commerçant"></div>
          <div class="field"><label>Situation matrimoniale</label>
            <select id="w_sit"><option value="">—</option>
              ${SITUATIONS.map(s => `<option${v.situation_famille === s ? ' selected' : ''}>${U.esc(s)}</option>`).join('')}</select></div>

          <div class="section-label span-2">Coordonnées</div>
          <div class="field"><label>Téléphone <span class="req">*</span></label>${window.SELEX.Phone.html(v.telephone || '')}</div>
          <div class="field"><label>WhatsApp</label>${window.SELEX.Phone.html(v.whatsapp || '')}</div>
          <div class="field"><label>E-mail</label>
            <input type="email" id="w_email" value="${U.esc(v.email || '')}" placeholder="client@email.com"></div>
          <div class="field"><label>Ville / pays de résidence</label>
            <input type="text" id="w_ville" value="${U.esc(v.ville_residence || '')}" placeholder="Ex. Kinshasa, RDC"></div>
          <div class="field span-2"><label>Adresse</label>
            <input type="text" id="w_adr" value="${U.esc(v.adresse || '')}" placeholder="Avenue, quartier, commune"></div>

          <div class="section-label span-2">Destination et voyage</div>
          <div class="field"><label>Destination <span class="req">*</span></label>
            <select id="w_dest">${DESTINATIONS.map(d => `<option${v.destination === d ? ' selected' : ''}>${U.esc(d)}</option>`).join('')}</select></div>
          <div class="field"><label>Pays (si « Autres »)</label>
            <input type="text" id="w_pays" value="${U.esc(v.pays || '')}" placeholder="Ex. Émirats, Afrique du Sud, Japon…"></div>
          <div class="field"><label>Type de visa</label>
            <select id="w_type">${TYPES_VISA.map(t => `<option${v.type_visa === t ? ' selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Motif du voyage</label>
            <input type="text" id="w_motif" value="${U.esc(v.motif || '')}" placeholder="Ex. Mission commerciale"></div>
          <div class="field"><label>Départ souhaité</label>
            <input type="date" id="w_depart" value="${U.esc(v.date_depart || '')}"></div>
          <div class="field"><label>Durée du séjour</label>
            <input type="text" id="w_duree" value="${U.esc(v.duree_sejour || '')}" placeholder="Ex. 30 jours"></div>

          <div class="section-label span-2">Passeport et suivi</div>
          <div class="field"><label>Type de passeport</label>
            <input type="text" id="w_tpass" value="${U.esc(v.type_passeport || '')}" placeholder="Ex. Ordinaire, Diplomatique"></div>
          <div class="field"><label>N° de passeport</label>
            <input type="text" id="w_pass" value="${U.esc(v.passeport || '')}" placeholder="Ex. OP0123456"></div>
          <div class="field"><label>Délivré le</label>
            <input type="date" id="w_pdeliv" value="${U.esc(v.passeport_delivre || '')}"></div>
          <div class="field"><label>Expire le</label>
            <input type="date" id="w_pexp" value="${U.esc(v.passeport_expire || '')}"></div>
          <div class="field"><label>Rendez-vous ambassade</label>
            <input type="date" id="w_rdv" value="${U.esc(v.date_rendez_vous || '')}"></div>
          <div class="field"><label>Dépôt du dossier</label>
            <input type="date" id="w_depot" value="${U.esc(v.date_depot || '')}"></div>
          <div class="field"><label>Date de décision</label>
            <input type="date" id="w_decision" value="${U.esc(v.date_decision || '')}"></div>
          <div class="field"><label>Statut du dossier</label>
            <select id="w_statut">${STATUTS.map(s => `<option${v.statut === s ? ' selected' : ''}>${U.esc(s)}</option>`).join('')}</select></div>
          <div class="field"><label>N° de visa délivré</label>
            <input type="text" id="w_nvisa" value="${U.esc(v.numero_visa || '')}"></div>
          <div class="field"><label>Validité du visa</label>
            <input type="text" id="w_validite" value="${U.esc(v.validite_visa || '')}" placeholder="Ex. du 01/03/2027 au 30/06/2027"></div>

          <div class="section-label span-2">Frais de dossier</div>
          <div class="field"><label>Frais consulaires</label>
            <input type="number" step="any" min="0" id="w_frais_cons" value="${U.n(v.frais_consulaire)}"></div>
          <div class="field"><label>Frais de service SELEX</label>
            <input type="number" step="any" min="0" id="w_frais_serv" value="${U.n(v.frais_service)}"></div>
          <div class="field"><label>Autres frais (traduction, légalisation, photos)</label>
            <input type="number" step="any" min="0" id="w_autres" value="${U.n(v.autres_frais)}"></div>
          <div class="field"><label>Devise</label>
            <select id="w_dev">
              <option value="USD"${v.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${v.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${v.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field span-2"><label>Total des frais</label>
            <div class="fieldset" style="padding:10px 12px;background:var(--navy-800);border-color:var(--navy-800)">
              <strong id="w_total" style="font-size:18px;color:#fff">—</strong></div></div>

          <div class="section-label span-2">Pièces du dossier</div>
          <div class="field span-2"><div style="display:flex;flex-wrap:wrap;gap:8px 16px">
            ${PIECES.map((x, i) => `<label class="checkline"><input type="checkbox" data-piece="${i}"${piecesActuelles.includes(x) ? ' checked' : ''}> ${U.esc(x)}</label>`).join('')}
          </div></div>

          <div class="field span-2"><label>Notes internes</label>
            <textarea id="w_notes" placeholder="Observations, consignes, échanges avec l’ambassade…">${U.esc(v.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        const champs = ['#w_frais_cons', '#w_frais_serv', '#w_autres'];
        function calc() {
          const t = champs.reduce((s, id) => s + U.n(b.querySelector(id).value), 0);
          b.querySelector('#w_total').textContent = U.money(t, b.querySelector('#w_dev').value);
        }
        champs.forEach(id => { b.querySelector(id).oninput = calc; });
        b.querySelector('#w_dev').onchange = calc;
        calc();

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#w_nom').value.trim();
          if (!nom) { UI.toast('Renseignez le nom du demandeur', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const phones = b.querySelectorAll('[data-phone]');
            const pieces = [];
            b.querySelectorAll('[data-piece]').forEach(cb => {
              if (cb.checked) pieces.push(PIECES[Number(cb.dataset.piece)]);
            });
            const numero = b.querySelector('#w_num').value.trim() || v.numero || prochainNumero();
            const row = {
              id: v.id || U.uid(),
              numero,
              date: b.querySelector('#w_date').value || U.today(),
              demandeur_nom: nom,
              date_naissance: b.querySelector('#w_naiss').value,
              lieu_naissance: b.querySelector('#w_lieunaiss').value.trim(),
              nationalite: b.querySelector('#w_nat').value.trim(),
              sexe: b.querySelector('#w_sexe').value,
              profession: b.querySelector('#w_prof').value.trim(),
              situation_famille: b.querySelector('#w_sit').value,
              telephone: window.SELEX.Phone.get(phones[0]),
              whatsapp: window.SELEX.Phone.get(phones[1]),
              email: b.querySelector('#w_email').value.trim(),
              ville_residence: b.querySelector('#w_ville').value.trim(),
              adresse: b.querySelector('#w_adr').value.trim(),
              destination: b.querySelector('#w_dest').value,
              pays: b.querySelector('#w_pays').value.trim(),
              type_visa: b.querySelector('#w_type').value,
              motif: b.querySelector('#w_motif').value.trim(),
              date_depart: b.querySelector('#w_depart').value,
              duree_sejour: b.querySelector('#w_duree').value.trim(),
              type_passeport: b.querySelector('#w_tpass').value.trim(),
              passeport: b.querySelector('#w_pass').value.trim().toUpperCase(),
              passeport_delivre: b.querySelector('#w_pdeliv').value,
              passeport_expire: b.querySelector('#w_pexp').value,
              date_rendez_vous: b.querySelector('#w_rdv').value,
              date_depot: b.querySelector('#w_depot').value,
              date_decision: b.querySelector('#w_decision').value,
              statut: b.querySelector('#w_statut').value,
              numero_visa: b.querySelector('#w_nvisa').value.trim(),
              validite_visa: b.querySelector('#w_validite').value.trim(),
              frais_consulaire: U.n(b.querySelector('#w_frais_cons').value),
              frais_service: U.n(b.querySelector('#w_frais_serv').value),
              autres_frais: U.n(b.querySelector('#w_autres').value),
              devise: b.querySelector('#w_dev').value,
              pieces,
              facture_numero: v.facture_numero || '',
              notes: b.querySelector('#w_notes').value.trim()
            };
            /* Création : pas d'id existant → POST. Modification : PUT.
               On n'envoie jamais un id neuf à la création. */
            const enregistre = await DB.save('visas', row);
            UI.toast(isNew ? 'Dossier ' + numero + ' enregistré' : 'Dossier enregistré');
            close();
            await reload();
            const cible = state.visas.find(x => String(x.id) === String(enregistre && enregistre.id))
              || state.visas.find(x => String(x.numero) === String(numero));
            if (cible && isNew) dossier(cible);
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  async function supprimer(v) {
    const ok = await UI.confirm({
      title: 'Supprimer le dossier de visa',
      message: 'Supprimer ' + (v.numero || '') + ' (' + (v.demandeur_nom || '') + ') ? Les paiements déjà enregistrés seront conservés en comptabilité.',
      confirm: 'Supprimer', danger: true
    });
    if (!ok) return;
    try {
      await DB.remove('visas', v.id);
      UI.toast('Dossier supprimé');
      reload();
    } catch (e) {
      UI.toast('Suppression impossible : ' + e.message, 'err');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
