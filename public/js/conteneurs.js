/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Conteneurs
   Gestion et suivi des conteneurs d'importation :
   provenance, armateur, ports, prix, étapes d'acheminement
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, Settings, DOC, apercu, Partage, nomFichier } = window.SELEX;

  /* ---------------- Référentiels de saisie ----------------
     Listes d'aide : une valeur libre reste toujours possible
     (les champs texte acceptent une saisie hors liste). */
  const PAYS = ['Chine', 'Dubaï (EAU)', 'Turquie', 'Inde', 'Pakistan', 'Japon', 'Corée du Sud',
    'Taïwan', 'Viêtnam', 'Thaïlande', 'Indonésie', 'Malaisie', 'Singapour', 'Europe',
    'Canada', 'États-Unis', 'Brésil', 'Afrique du Sud', 'Kenya', 'Tanzanie', 'Autre'];

  const ARMATEURS = ['Maersk', 'MSC', 'CMA CGM', 'Hapag-Lloyd', 'COSCO Shipping', 'Evergreen',
    'ONE — Ocean Network Express', 'PIL', 'Grimaldi Lines', 'MOL', 'Yang Ming', 'ZIM', 'Autre'];

  const TYPES = ["20' Dry", "40' Dry", "40' High Cube", "20' Reefer", "40' Reefer",
    "20' Open Top", "40' Open Top", "20' Flat Rack", "40' Flat Rack", "20' Tank", 'Autre'];

  /* Ports fréquents — saisie libre autorisée */
  const PORTS = ['Shanghai (Chine)', 'Ningbo (Chine)', 'Shenzhen (Chine)', 'Qingdao (Chine)',
    'Jebel Ali (EAU)', 'Mersin (Turquie)', 'Istanbul (Turquie)', 'Nhava Sheva (Inde)',
    'Karachi (Pakistan)', 'Yokohama (Japon)', 'Busan (Corée du Sud)', 'Kaohsiung (Taïwan)',
    'Singapour', 'Port Kelang (Malaisie)', 'Ho Chi Minh (Viêtnam)',
    'Anvers (Belgique)', 'Rotterdam (Pays-Bas)', 'Hambourg (Allemagne)', 'Montréal (Canada)',
    'Durban (Afrique du Sud)', 'Mombasa (Kenya)', 'Dar es Salaam (Tanzanie)',
    'Matadi (RDC)', 'Pointe-Noire (Congo)'];

  const STATUTS = ['Réservé', 'Embarqué', 'En mer', 'Arrivé', 'Dédouané', 'Livré', 'Annulé'];
  /* Étapes réelles d'acheminement — l'annulation est traitée à part */
  const ORDRE = ['Réservé', 'Embarqué', 'En mer', 'Arrivé', 'Dédouané', 'Livré'];

  const state = { conteneurs: [], page: null, q: '', pays: '', armateur: '', statut: '' };

  /* ---------------- Calculs ---------------- */

  function nb(c) { const n = U.n(c && c.quantite); return n > 0 ? n : 1; }

  /* Valeur marchande des conteneurs (prix unitaire × nombre) */
  function valeur(c) { return U.n(c.prix_conteneur) * nb(c); }

  /* Coût logistique : transit + douane + autres frais */
  function frais(c) { return U.n(c.frais_transit) + U.n(c.frais_douane) + U.n(c.autres_frais); }

  /* Coût de revient complet du dossier */
  function cout(c) { return valeur(c) + frais(c); }

  function rang(c) {
    const i = ORDRE.indexOf(String((c && c.statut) || ''));
    return i < 0 ? 0 : i;
  }

  function estActif(c) { return c.statut !== 'Livré' && c.statut !== 'Annulé'; }

  function estEnRetard(c) {
    if (!c.date_arrivee_prevue || c.date_arrivee) return false;
    if (!estActif(c)) return false;
    return String(c.date_arrivee_prevue) < U.today();
  }

  /* Jours restants avant l'arrivée prévue (négatif = retard) */
  function joursRestants(c) {
    if (!c.date_arrivee_prevue) return null;
    const a = new Date(c.date_arrivee_prevue + 'T12:00:00');
    const b = new Date(U.today() + 'T12:00:00');
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((a - b) / 86400000);
  }

  /* Prochaine référence de dossier (CT-AAAA-NNN).
     NUM.next() ne peut pas servir ici : il compte le champ `numero`, or dans
     cette table `numero` est le numéro physique inscrit sur le conteneur
     (MSCU 123 456 7) et la référence du dossier est dans `reference`.
     On compte donc les références déjà attribuées, sans jamais en réutiliser. */
  function prochaineReference() {
    const y = new Date().getFullYear();
    const re = new RegExp('^CT-' + y + '-(\\d{3,})$', 'i');
    let max = 0;
    (state.conteneurs || []).forEach(c => {
      const m = String((c && c.reference) || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'CT-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  /* ---------------- Démarrage ---------------- */

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'conteneurs',
      title: 'Conteneurs — Import & Suivi',
      subtitle: 'Provenance, armateur, ports, prix et acheminement jusqu’à Kinshasa',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-plus"></i> Nouveau conteneur</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
    const params = new URLSearchParams(location.search);
    if (params.get('id')) {
      const c = state.conteneurs.find(x => String(x.id) === String(params.get('id')));
      if (c) dossier(c);
    }
  }

  async function reload() {
    try {
      const conteneurs = await DB.all('conteneurs');
      state.conteneurs = conteneurs;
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

    const rows = state.conteneurs.filter(c => {
      if (state.pays && c.pays_provenance !== state.pays) return false;
      if (state.armateur && c.armateur !== state.armateur) return false;
      if (state.statut && c.statut !== state.statut) return false;
      return !q || [c.reference, c.numero, c.bl, c.armateur, c.pays_provenance,
        c.type_conteneur, c.port_embarquement, c.port_debarquement, c.client_nom,
        c.marchandise, c.transitaire].some(v => String(v || '').toLowerCase().includes(q));
    }).sort((a, b) => {
      /* Les dossiers en cours d'abord, puis du plus récent au plus ancien */
      const ra = estActif(a) ? 0 : 1, rb = estActif(b) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

    const actifs = state.conteneurs.filter(estActif);
    const enMer = state.conteneurs.filter(c => c.statut === 'En mer' || c.statut === 'Embarqué');
    const arrives = state.conteneurs.filter(c => c.statut === 'Arrivé');
    const retard = state.conteneurs.filter(estEnRetard);
    const totalValeur = state.conteneurs.filter(c => c.statut !== 'Annulé').reduce((s, c) => s + valeur(c), 0);
    const totalCout = state.conteneurs.filter(c => c.statut !== 'Annulé').reduce((s, c) => s + cout(c), 0);
    const unites = state.conteneurs.filter(c => c.statut !== 'Annulé').reduce((s, c) => s + nb(c), 0);

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-ship"></i></div>
          <div class="kpi-label">Dossiers conteneurs</div></div>
          <div class="kpi-value">${state.conteneurs.length}</div>
          <div class="kpi-foot">${unites} conteneur${unites > 1 ? 's' : ''} · ${actifs.length} en cours</div></div>

        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
          <div class="kpi-label">Valeur des conteneurs</div></div>
          <div class="kpi-value">${U.fmt(totalValeur, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Prix d’achat des conteneurs</div></div>

        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-water"></i></div>
          <div class="kpi-label">En mer / embarqués</div></div>
          <div class="kpi-value">${enMer.length}</div>
          <div class="kpi-foot">${arrives.length} arrivé${arrives.length > 1 ? 's' : ''} au port</div></div>

        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
          <div class="kpi-label">Arrivée en retard</div></div>
          <div class="kpi-value">${retard.length}</div>
          <div class="kpi-foot">Coût de revient total : ${U.fmt(totalCout, 0)} ${U.deviseSym(dev)}</div></div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un n° de conteneur, B/L, port, client…" value="${U.esc(state.q)}"></div>
        <select id="fPays"><option value="">Toutes provenances</option>
          ${PAYS.map(x => `<option${state.pays === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select>
        <select id="fArm"><option value="">Tous armateurs</option>
          ${ARMATEURS.map(x => `<option${state.armateur === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select>
        <select id="fSt"><option value="">Tous statuts</option>
          ${STATUTS.map(x => `<option${state.statut === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr>
            <th>Conteneur</th><th>Provenance</th><th>Armateur / type</th>
            <th>Trajet</th><th class="num">Prix</th><th class="num">Coût total</th>
            <th>Suivi</th><th style="text-align:right">Actions</th>
          </tr></thead>
          <tbody>${rows.map(c => {
            const devC = c.devise || dev;
            const av = U.pct(rang(c) + (c.statut === 'Livré' ? 0 : 1), ORDRE.length);
            const jr = joursRestants(c);
            return `<tr data-id="${U.esc(c.id)}">
              <td>
                <span class="docno">${U.esc(c.reference || '—')}</span>
                <div class="ctn-no"><i class="fa-solid fa-cube"></i> ${U.esc(c.numero || 'n° non renseigné')}</div>
                <div class="cell-sub">${U.date(c.date)}${nb(c) > 1 ? ' · ' + nb(c) + ' conteneurs' : ''}</div>
              </td>
              <td class="cell-m"><span class="chip plain">${U.esc(c.pays_provenance || '—')}</span>
                <div class="cell-sub">${U.esc(c.marchandise || '')}</div></td>
              <td class="cell-m"><strong>${U.esc(c.armateur || '—')}</strong>
                <div class="cell-sub">${U.esc(c.type_conteneur || '—')}</div></td>
              <td class="cell-m">
                <div class="ctn-route"><span>${U.esc(c.port_embarquement || '—')}</span>
                  <i class="fa-solid fa-arrow-right-long"></i>
                  <span>${U.esc(c.port_debarquement || '—')}</span></div>
                <div class="cell-sub">${c.date_arrivee
                  ? 'Arrivé le ' + U.date(c.date_arrivee)
                  : (c.date_arrivee_prevue ? 'ETA ' + U.date(c.date_arrivee_prevue) : 'ETA non renseignée')}</div>
              </td>
              <td class="num">${U.fmt(valeur(c), 0)} ${U.deviseSym(devC)}</td>
              <td class="num strong">${U.fmt(cout(c), 0)} ${U.deviseSym(devC)}</td>
              <td class="cell-m">
                <span class="badge ${UI.statutClass(c.statut)}">${U.esc(c.statut || 'Réservé')}</span>
                <div class="progress" style="width:80px;margin-top:5px"><span style="width:${av}%"></span></div>
                ${estEnRetard(c) ? `<div class="cell-sub" style="color:#b0242d;font-weight:700">Retard de ${Math.abs(jr)} j</div>`
                  : (jr !== null && estActif(c) ? `<div class="cell-sub">J−${jr}</div>` : '')}
              </td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="dossier" title="Ouvrir le suivi"><i class="fa-solid fa-folder-open"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon" data-a="pdf" title="Fiche conteneur (PDF)"><i class="fa-solid fa-file-pdf"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}</tbody></table></div>` : UI.empty(
            state.q || state.statut || state.pays || state.armateur ? 'Aucun conteneur trouvé' : 'Aucun dossier conteneur',
            state.q || state.statut || state.pays || state.armateur ? 'Modifiez les filtres de recherche.'
              : 'Enregistrez un conteneur : provenance, armateur, type, prix, ports d’embarquement et de débarquement, puis suivez chaque étape jusqu’à la livraison.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-ship"></i> Nouveau conteneur</button>')}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => {
      state.q = e.target.value;
      render();
      const n = state.page.querySelector('#q');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 280);
    p.querySelector('#fPays').onchange = e => { state.pays = e.target.value; render(); };
    p.querySelector('#fArm').onchange = e => { state.armateur = e.target.value; render(); };
    p.querySelector('#fSt').onchange = e => { state.statut = e.target.value; render(); };

    p.querySelectorAll('tbody tr').forEach(tr => {
      const c = state.conteneurs.find(x => String(x.id) === tr.dataset.id);
      if (!c) return;
      tr.querySelectorAll('[data-a]').forEach(b => {
        b.onclick = async (e) => {
          e.stopPropagation();
          const a = b.dataset.a;
          if (a === 'dossier') dossier(c);
          if (a === 'edit') editer(c);
          if (a === 'pdf') fiche(c);
          if (a === 'del') supprimer(c);
        };
      });
    });
  }

  /* ---------------- Fiche imprimable ---------------- */

  function fiche(c) {
    const html = DOC.conteneur(c);
    const texte = Partage.conteneur ? Partage.conteneur(c) : '';
    apercu(html, {
      title: 'FICHE CONTENEUR ' + (c.reference || c.numero || ''),
      subtitle: [c.armateur, c.type_conteneur, c.numero].filter(Boolean).join(' · '),
      filename: nomFichier('Fiche-conteneur', c.reference || c.numero),
      tel: c.client_telephone || '',
      email: c.client_email || '',
      texte
    });
  }

  /* ---------------- Suivi : étapes ---------------- */

  function etapeHTML(c, label, date, i) {
    const r = rang(c);
    /* i < r : étape franchie · i === r : étape en cours · i > r : à venir */
    const cls = i < r ? ' done' : (i === r ? ' now' : '');
    return `<div class="ctn-step${cls}">
      <span class="dot"><i class="fa-solid fa-check"></i></span>
      <strong>${U.esc(label)}</strong>
      <span>${date || '—'}</span>
    </div>`;
  }

  function suiviHTML(c) {
    const r = rang(c);
    const dates = [
      c.date ? U.date(c.date) : '',
      c.date_embarquement ? U.date(c.date_embarquement) : '',
      c.date_embarquement ? 'départ ' + U.date(c.date_embarquement) : '',
      c.date_arrivee ? U.date(c.date_arrivee) : (c.date_arrivee_prevue ? 'prévu ' + U.date(c.date_arrivee_prevue) : ''),
      '',
      ''
    ];
    if (c.statut === 'Annulé') {
      return `<div class="alert danger" style="margin-bottom:14px"><i class="fa-solid fa-ban"></i>
        <div><strong>Dossier annulé.</strong> Le suivi n’est plus actif.</div></div>`;
    }
    return `<div class="ctn-track">${ORDRE.map((s, i) => etapeHTML(c, s, dates[i], i)).join('')}</div>
      <div class="hint" style="margin:-4px 0 14px">
        <i class="fa-solid fa-circle-info"></i>
        Étape actuelle : <strong>${U.esc(c.statut || 'Réservé')}</strong>${r < ORDRE.length - 1 ? ' — ' + (ORDRE.length - 1 - r) + ' étape(s) restante(s)' : ' — acheminement terminé'}
      </div>`;
  }

  async function avancer(c) {
    const r = rang(c);
    if (c.statut === 'Annulé') { UI.toast('Ce dossier est annulé', 'err'); return; }
    if (r >= ORDRE.length - 1) { UI.toast('Le conteneur est déjà livré', 'info'); return; }
    const suivant = ORDRE[r + 1];
    const maj = Object.assign({}, c, { statut: suivant });
    /* On renseigne automatiquement la date de l'étape franchie */
    if (suivant === 'Embarqué' && !maj.date_embarquement) maj.date_embarquement = U.today();
    if (suivant === 'Arrivé' && !maj.date_arrivee) maj.date_arrivee = U.today();
    try {
      await DB.update('conteneurs', c.id, maj);
      UI.toast('Étape « ' + suivant + ' » enregistrée');
      await reload();
      const frais = state.conteneurs.find(x => String(x.id) === String(c.id));
      if (frais) dossier(frais);
    } catch (e) {
      UI.toast('Mise à jour impossible : ' + e.message, 'err', 5000);
    }
  }

  /* ---------------- Dossier conteneur ---------------- */

  function ligne(label, val, opts) {
    opts = opts || {};
    if (opts.hide && !val) return '';
    return `<div class="stat-line"><span>${U.esc(label)}</span>
      <strong${opts.style ? ` style="${opts.style}"` : ''}>${val === '' || val == null ? '—' : (opts.raw ? val : U.esc(val))}</strong></div>`;
  }

  function dossier(c) {
    const dev = c.devise || Settings.current.devise;
    const jr = joursRestants(c);
    const suivant = c.statut === 'Annulé' ? null : ORDRE[rang(c) + 1] || null;

    UI.modal({
      size: 'lg',
      title: 'Dossier conteneur ' + (c.reference || c.numero || ''),
      subtitle: [c.armateur, c.type_conteneur, c.numero].filter(Boolean).join(' · '),
      body: `
        ${suiviHTML(c)}

        <div class="grid grid-2" style="gap:14px">
          <div class="fieldset">
            <div class="doc-label">Identification</div>
            ${ligne('Référence dossier', c.reference || '—')}
            ${ligne('N° du conteneur', c.numero || '—')}
            ${ligne('Type / gabarit', c.type_conteneur || '—')}
            ${ligne('Nombre de conteneurs', nb(c) > 1 ? String(nb(c)) : '1')}
            ${ligne('Armateur', c.armateur || '—')}
            ${ligne('N° B/L (connaissement)', c.bl || '—')}
            ${ligne('Transitaire', c.transitaire || '—')}
          </div>

          <div class="fieldset">
            <div class="doc-label">Trajet</div>
            ${ligne('Pays de provenance', c.pays_provenance || '—')}
            ${ligne('Port d’embarquement', c.port_embarquement || '—')}
            ${ligne('Port de débarquement', c.port_debarquement || '—')}
            ${ligne('Date d’embarquement', c.date_embarquement ? U.date(c.date_embarquement) : '—')}
            ${ligne('Arrivée prévue (ETA)', c.date_arrivee_prevue ? U.date(c.date_arrivee_prevue) : '—')}
            ${ligne('Arrivée réelle', c.date_arrivee ? U.date(c.date_arrivee) : '—')}
            ${c.statut === 'Annulé' ? '' : (jr === null ? '' : ligne('Délai', estEnRetard(c)
              ? '<span style="color:#b0242d">retard de ' + Math.abs(jr) + ' jour(s)</span>'
              : (c.date_arrivee ? 'arrivé' : 'J−' + jr), { raw: true }))}
          </div>
        </div>

        <div class="grid grid-2" style="gap:14px;margin-top:14px">
          <div class="fieldset">
            <div class="doc-label">Marchandise</div>
            ${ligne('Nature', c.marchandise || '—')}
            ${ligne('Poids brut', c.poids || '—')}
            ${ligne('Colis', c.colis || '—')}
            ${ligne('Client', c.client_nom || '—')}
            ${ligne('Téléphone', c.client_telephone || '—')}
          </div>

          <div class="fieldset">
            <div class="doc-label">Prix et coûts</div>
            ${ligne('Prix du conteneur', U.money(c.prix_conteneur, dev))}
            ${nb(c) > 1 ? ligne('Valeur totale (' + nb(c) + ' ×)', U.money(valeur(c), dev)) : ''}
            ${ligne('Transit / manutention', U.money(c.frais_transit, dev))}
            ${ligne('Douane (DGDA)', U.money(c.frais_douane, dev))}
            ${ligne('Autres frais', U.money(c.autres_frais, dev))}
            <div class="stat-line" style="border-top:1px solid var(--line);padding-top:7px">
              <span><strong>Coût de revient total</strong></span>
              <strong style="color:#0b2e4f">${U.money(cout(c), dev)}</strong></div>
          </div>
        </div>

        ${c.notes ? `<div class="alert info" style="margin-top:14px"><i class="fa-solid fa-note-sticky"></i>
          <div>${U.esc(c.notes)}</div></div>` : ''}`,
      footer: `
        <button class="btn btn-sm" data-act="fiche"><i class="fa-solid fa-file-pdf"></i> Fiche conteneur</button>
        <button class="btn btn-sm" data-act="edit"><i class="fa-solid fa-pen"></i> Modifier</button>
        ${suivant ? `<button class="btn btn-sm btn-gold" data-act="next"><i class="fa-solid fa-forward"></i> Passer à « ${U.esc(suivant)} »</button>` : ''}
        <div class="spacer"></div>
        <button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelector('[data-act=fiche]').onclick = () => fiche(c);
        b.querySelector('[data-act=edit]').onclick = () => { close(); editer(c); };
        const nx = b.querySelector('[data-act=next]');
        if (nx) nx.onclick = () => { close(); avancer(c); };
      }
    });
  }

  /* ---------------- Formulaire ---------------- */

  function editer(ctn) {
    const isNew = !ctn;
    const c = Object.assign({
      date: U.today(), devise: Settings.current.devise || 'USD', statut: 'Réservé',
      quantite: 1, prix_conteneur: 0, frais_transit: 0, frais_douane: 0, autres_frais: 0,
      pays_provenance: 'Chine', type_conteneur: "40' Dry",
      port_debarquement: 'Matadi (RDC)'
    }, ctn || {});

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouveau conteneur' : 'Modifier ' + (c.reference || c.numero || 'le conteneur'),
      subtitle: 'Identification, transport, prix et suivi de l’acheminement.',
      body: `
        <div class="form-grid">
          <div class="field"><label>Référence du dossier</label>
            <input type="text" id="k_ref" value="${U.esc(c.reference || '')}" placeholder="Généré automatiquement (CT-…)"></div>
          <div class="field"><label>Date du dossier</label>
            <input type="date" id="k_date" value="${U.esc(c.date || U.today())}"></div>

          <div class="section-label span-2">Conteneur</div>
          <div class="field"><label>N° du conteneur</label>
            <input type="text" id="k_numero" value="${U.esc(c.numero || '')}" placeholder="Ex. MSCU 482 913 7">
            <span class="hint">Numéro d’identification à 4 lettres + 7 chiffres, inscrit sur la paroi.</span></div>
          <div class="field"><label>Type / gabarit</label>
            <select id="k_type">${TYPES.map(t => `<option${c.type_conteneur === t ? ' selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>
          <div class="field"><label>Nombre de conteneurs identiques</label>
            <input type="number" step="1" min="1" id="k_qte" value="${nb(c)}"></div>
          <div class="field"><label>Pays de provenance</label>
            <select id="k_pays">${PAYS.map(t => `<option${c.pays_provenance === t ? ' selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>

          <div class="section-label span-2">Armateur et connaissement</div>
          <div class="field"><label>Armateur</label>
            <select id="k_arm">${ARMATEURS.map(t => `<option${c.armateur === t ? ' selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>
          <div class="field"><label>N° B/L — connaissement</label>
            <input type="text" id="k_bl" value="${U.esc(c.bl || '')}" placeholder="Numéro de bill of lading"></div>
          <div class="field span-2"><label>Transitaire / agent en douane</label>
            <input type="text" id="k_trans" value="${U.esc(c.transitaire || '')}" placeholder="Ex. SGT Transit — Matadi"></div>

          <div class="section-label span-2">Ports et dates</div>
          <div class="field"><label>Port d’embarquement</label>
            <input type="text" id="k_port1" list="lstPorts" value="${U.esc(c.port_embarquement || '')}" placeholder="Ex. Shanghai (Chine)"></div>
          <div class="field"><label>Port de débarquement</label>
            <input type="text" id="k_port2" list="lstPorts" value="${U.esc(c.port_debarquement || '')}" placeholder="Ex. Matadi (RDC)"></div>
          <datalist id="lstPorts">${PORTS.map(x => `<option value="${U.esc(x)}"></option>`).join('')}</datalist>
          <div class="field"><label>Date d’embarquement (ETD)</label>
            <input type="date" id="k_dep" value="${U.esc(c.date_embarquement || '')}"></div>
          <div class="field"><label>Arrivée prévue (ETA)</label>
            <input type="date" id="k_eta" value="${U.esc(c.date_arrivee_prevue || '')}"></div>
          <div class="field"><label>Arrivée réelle</label>
            <input type="date" id="k_arr" value="${U.esc(c.date_arrivee || '')}"></div>
          <div class="field"><label>Statut du suivi</label>
            <select id="k_statut">${STATUTS.map(t => `<option${c.statut === t ? ' selected' : ''}>${U.esc(t)}</option>`).join('')}</select></div>

          <div class="section-label span-2">Marchandise et client</div>
          <div class="field span-2"><label>Nature de la marchandise</label>
            <input type="text" id="k_march" value="${U.esc(c.marchandise || '')}" placeholder="Ex. Téléviseurs LED 43 pouces"></div>
          <div class="field"><label>Poids brut</label>
            <input type="text" id="k_poids" value="${U.esc(c.poids || '')}" placeholder="Ex. 18 400 kg"></div>
          <div class="field"><label>Colis</label>
            <input type="text" id="k_colis" value="${U.esc(c.colis || '')}" placeholder="Ex. 180 cartons"></div>
          <div class="field"><label>Nom du client</label>
            <input type="text" id="k_cnom" value="${U.esc(c.client_nom || '')}"></div>
          <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(c.client_telephone || '')}</div>
          <div class="field span-2"><label>E-mail</label>
            <input type="email" id="k_email" value="${U.esc(c.client_email || '')}"></div>

          <div class="section-label span-2">Prix et frais</div>
          <div class="field"><label>Prix du conteneur (unitaire)</label>
            <input type="number" step="any" min="0" id="k_prix" value="${U.n(c.prix_conteneur)}"></div>
          <div class="field"><label>Devise</label>
            <select id="k_dev">
              <option value="USD"${c.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${c.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${c.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field"><label>Frais de transit / manutention</label>
            <input type="number" step="any" min="0" id="k_transit" value="${U.n(c.frais_transit)}"></div>
          <div class="field"><label>Douane — droits et taxes (DGDA)</label>
            <input type="number" step="any" min="0" id="k_douane" value="${U.n(c.frais_douane)}"></div>
          <div class="field"><label>Autres frais (magasinage, surestaries, transport)</label>
            <input type="number" step="any" min="0" id="k_autres" value="${U.n(c.autres_frais)}"></div>
          <div class="field"><label>Coût de revient total</label>
            <div class="fieldset" style="padding:9px 12px;background:var(--navy-800);border-color:var(--navy-800)">
              <strong id="k_total" style="font-size:16px;color:#fff">—</strong></div></div>

          <div class="field span-2"><label>Notes (transbordement, consignes, incidents)</label>
            <textarea id="k_notes">${U.esc(c.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        const montants = ['#k_prix', '#k_transit', '#k_douane', '#k_autres', '#k_qte', '#k_dev'];
        function calc() {
          const n = Math.max(1, U.n(b.querySelector('#k_qte').value) || 1);
          const dev = b.querySelector('#k_dev').value;
          const t = U.n(b.querySelector('#k_prix').value) * n
            + U.n(b.querySelector('#k_transit').value)
            + U.n(b.querySelector('#k_douane').value)
            + U.n(b.querySelector('#k_autres').value);
          b.querySelector('#k_total').textContent = U.money(t, dev);
        }
        montants.forEach(id => { const el = b.querySelector(id); if (el) el.oninput = calc; });
        b.querySelector('#k_qte').oninput = calc;
        b.querySelector('#k_dev').onchange = calc;
        calc();

        /* Pré-remplissage de la date d'embarquement et du statut */
        b.querySelector('#k_dep').onchange = (e) => {
          const st = b.querySelector('#k_statut');
          if (e.target.value && st.value === 'Réservé') st.value = 'Embarqué';
        };

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const reference = b.querySelector('#k_ref').value.trim()
              || c.reference || prochaineReference();
            const row = {
              reference,
              date: b.querySelector('#k_date').value || U.today(),
              numero: b.querySelector('#k_numero').value.trim().toUpperCase(),
              pays_provenance: b.querySelector('#k_pays').value,
              armateur: b.querySelector('#k_arm').value,
              type_conteneur: b.querySelector('#k_type').value,
              quantite: Math.max(1, U.n(b.querySelector('#k_qte').value) || 1),
              prix_conteneur: U.n(b.querySelector('#k_prix').value),
              port_embarquement: b.querySelector('#k_port1').value.trim(),
              port_debarquement: b.querySelector('#k_port2').value.trim(),
              transitaire: b.querySelector('#k_trans').value.trim(),
              bl: b.querySelector('#k_bl').value.trim(),
              date_embarquement: b.querySelector('#k_dep').value,
              date_arrivee_prevue: b.querySelector('#k_eta').value,
              date_arrivee: b.querySelector('#k_arr').value,
              statut: b.querySelector('#k_statut').value,
              client_nom: b.querySelector('#k_cnom').value.trim(),
              client_telephone: window.SELEX.Phone.get(b.querySelector('[data-phone]')),
              client_email: b.querySelector('#k_email').value.trim(),
              marchandise: b.querySelector('#k_march').value.trim(),
              poids: b.querySelector('#k_poids').value.trim(),
              colis: b.querySelector('#k_colis').value.trim(),
              frais_transit: U.n(b.querySelector('#k_transit').value),
              frais_douane: U.n(b.querySelector('#k_douane').value),
              autres_frais: U.n(b.querySelector('#k_autres').value),
              devise: b.querySelector('#k_dev').value,
              notes: b.querySelector('#k_notes').value.trim()
            };
            if (!row.numero && !row.marchandise) {
              UI.toast('Renseignez au moins le n° de conteneur ou la marchandise', 'err', 5000);
              btn.disabled = false;
              return;
            }
            /* Création : aucun id → POST. Modification : l'id existant → PUT.
               Fournir un id neuf à la création déclencherait une mise à jour
               sur une ligne inexistante au lieu de créer le dossier. */
            const enregistre = await DB.save('conteneurs',
              c.id ? Object.assign({ id: c.id }, row) : row);
            UI.toast(isNew ? 'Conteneur ' + reference + ' enregistré' : 'Conteneur enregistré');
            close();
            await reload();
            /* On rouvre le dossier créé pour enchaîner sur le suivi */
            const cible = state.conteneurs.find(x => String(x.id) === String(enregistre && enregistre.id))
              || state.conteneurs.find(x => String(x.reference) === String(reference));
            if (cible && isNew) dossier(cible);
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  async function supprimer(c) {
    const ok = await UI.confirm({
      title: 'Supprimer le conteneur',
      message: 'Supprimer le dossier ' + (c.reference || c.numero || '') + ' ? Cette action est définitive.',
      confirm: 'Supprimer', danger: true
    });
    if (!ok) return;
    try { await DB.remove('conteneurs', c.id); UI.toast('Conteneur supprimé'); reload(); }
    catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
