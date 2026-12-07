/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Actes de vente
   Génération des actes de vente des véhicules vendus :
   le vendeur est toujours SELEX GÉNÉRAL TRADING.
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, DOC, apercu, Partage, nomFichier } = window.SELEX;

  const MODES = ['Espèces', 'Virement bancaire', 'Chèque', 'Mobile Money', 'Compensation', 'Autre'];

  const state = {
    actes: [], vehicules: [], clients: [], factures: [], paiements: [],
    page: null, q: ''
  };

  /* Prochain numéro d'acte (AV-AAAA-NNN) : on ne réutilise jamais un numéro. */
  function prochainNumero() {
    const y = new Date().getFullYear();
    const re = new RegExp('^AV-' + y + '-(\\d{3,})$', 'i');
    let max = 0;
    (state.actes || []).forEach(a => {
      const m = String((a && a.numero) || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'AV-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  /* Véhicule d'origine d'un acte (pour retrouver client et châssis). */
  function vehiculeDe(a) {
    if (!a || !a.vehicule_id) return null;
    return (state.vehicules || []).find(v => String(v.id) === String(a.vehicule_id)) || null;
  }

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'actes',
      title: 'Actes de vente — Automobile',
      subtitle: 'Contrats de cession des véhicules vendus par SELEX GÉNÉRAL TRADING',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-file-contract"></i> Nouvel acte de vente</button>`
    });
    document.getElementById('btnNew').onclick = () => choisirVehicule();
    await reload();

    const params = new URLSearchParams(location.search);
    if (params.get('vehicule')) {
      const v = state.vehicules.find(x => String(x.id) === String(params.get('vehicule')));
      if (v) preparerDepuis(v);
    } else if (params.get('id')) {
      const a = state.actes.find(x => String(x.id) === String(params.get('id')));
      if (a) fiche(a);
    }
  }

  async function reload() {
    try {
      const [actes, vehicules, clients, factures, paiements] = await Promise.all([
        DB.all('actes_vente'), DB.all('vehicules'), DB.all('clients'),
        DB.all('factures'), DB.all('paiements')
      ]);
      Object.assign(state, { actes, vehicules, clients, factures, paiements });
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

    const rows = state.actes.filter(a => !q || [a.numero, a.acheteur_nom, a.marque,
      a.modele, a.chassis, a.immatriculation, a.acheteur_telephone, a.vehicule_numero]
      .some(x => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const totalVentes = state.actes.reduce((s, a) => s + U.n(a.prix_vente), 0);
    const totalEncaisse = state.actes.reduce((s, a) => s + U.n(a.montant_paye), 0);
    /* Véhicules livrés qui n'ont pas encore d'acte de vente */
    const sansActe = state.vehicules.filter(v => v.statut === 'Livré'
      && !BIZ.estCotation(v)
      && !state.actes.some(a => String(a.vehicule_id) === String(v.id)));

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-file-contract"></i></div>
          <div class="kpi-label">Actes de vente</div></div>
          <div class="kpi-value">${state.actes.length}</div>
          <div class="kpi-foot">Contrats de cession établis</div></div>

        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
          <div class="kpi-label">Montant des ventes</div></div>
          <div class="kpi-value">${U.fmt(totalVentes, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Prix de cession cumulés</div></div>

        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-circle-check"></i></div>
          <div class="kpi-label">Encaissé</div></div>
          <div class="kpi-value">${U.fmt(totalEncaisse, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Sur les véhicules vendus</div></div>

        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div>
          <div class="kpi-label">Reste à encaisser</div></div>
          <div class="kpi-value">${U.fmt(Math.max(0, totalVentes - totalEncaisse), 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${sansActe.length} véhicule(s) livré(s) sans acte</div></div>
      </div>

      ${sansActe.length ? `<div class="alert info" style="margin-bottom:14px">
        <i class="fa-solid fa-circle-info"></i>
        <div><strong>${sansActe.length} véhicule(s) livré(s) sans acte de vente.</strong>
          Générez le contrat de cession pour régulariser leur dossier.
          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">
            ${sansActe.slice(0, 6).map(v => `<button class="btn btn-xs" data-sansacte="${U.esc(v.id)}">
              <i class="fa-solid fa-file-contract"></i> ${U.esc([v.marque, v.modele].filter(Boolean).join(' '))} — ${U.esc(v.client_nom || '')}</button>`).join('')}
          </div></div></div>` : ''}

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un acte, un acheteur, un châssis…" value="${U.esc(state.q)}"></div>
        <div style="margin-left:auto;display:flex;gap:8px">
          <button class="btn btn-sm" id="btnCsv"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
        </div>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr>
            <th>Acte</th><th>Acheteur</th><th>Véhicule</th><th>Châssis / immat.</th>
            <th class="num">Prix de vente</th><th class="num">Réglé</th><th class="num">Reste</th>
            <th style="text-align:right">Actions</th>
          </tr></thead>
          <tbody>${rows.map(a => {
            const devA = a.devise || dev;
            const reste = Math.max(0, U.n(a.prix_vente) - U.n(a.montant_paye));
            return `<tr data-id="${U.esc(a.id)}">
              <td><span class="docno">${U.esc(a.numero || '—')}</span>
                <div class="cell-sub">${U.date(a.date)}${a.vehicule_numero ? ' · dossier ' + U.esc(a.vehicule_numero) : ''}</div></td>
              <td class="cell-title">${U.esc(a.acheteur_nom || '—')}
                <div class="cell-sub">${U.esc(window.SELEX.Phone.pretty(a.acheteur_telephone) || '')}</div></td>
              <td class="cell-m">${U.esc([a.marque, a.modele, a.annee].filter(Boolean).join(' ') || '—')}
                <div class="cell-sub">${U.esc(a.couleur || '')}</div></td>
              <td class="cell-m">${U.esc(a.chassis || '—')}
                <div class="cell-sub">${U.esc(a.immatriculation || '')}</div></td>
              <td class="num">${U.fmt(a.prix_vente, 0)} ${U.deviseSym(devA)}</td>
              <td class="num" style="color:#0f7a52">${U.fmt(a.montant_paye, 0)}</td>
              <td class="num strong" style="color:${reste > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(reste, 0)}</td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="voir" title="Acte de vente (PDF)"><i class="fa-solid fa-file-pdf"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}</tbody></table></div>` : UI.empty(
            state.q ? 'Aucun acte trouvé' : 'Aucun acte de vente',
            state.q ? 'Essayez un autre terme de recherche.'
              : 'Enregistrez une vente de véhicule pour établir son acte : SELEX GÉNÉRAL TRADING est automatiquement le vendeur, l’acheteur et le véhicule sont repris du dossier automobile.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-file-contract"></i> Nouvel acte de vente</button>')}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => {
      state.q = e.target.value;
      render();
      const n = state.page.querySelector('#q');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 260);
    p.querySelector('#btnCsv').onclick = exportCsv;

    p.querySelectorAll('[data-sansacte]').forEach(btn => {
      btn.onclick = () => {
        const v = state.vehicules.find(x => String(x.id) === String(btn.dataset.sansacte));
        if (v) preparerDepuis(v);
      };
    });

    p.querySelectorAll('tbody tr').forEach(tr => {
      const a = state.actes.find(x => String(x.id) === tr.dataset.id);
      if (!a) return;
      tr.querySelectorAll('[data-a]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const act = btn.dataset.a;
          if (act === 'voir') fiche(a);
          if (act === 'edit') editer(a, vehiculeDe(a));
          if (act === 'del') supprimer(a);
        };
      });
    });
  }

  function exportCsv() {
    const entetes = ['Numéro', 'Date', 'Acheteur', 'Téléphone', 'Véhicule', 'Châssis',
      'Immatriculation', 'Devise', 'Prix de vente', 'Montant réglé', 'Reste', 'Mode de règlement'];
    const esc = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
    const lignes = state.actes.map(a => [
      a.numero, a.date, a.acheteur_nom, a.acheteur_telephone,
      [a.marque, a.modele, a.annee].filter(Boolean).join(' '),
      a.chassis, a.immatriculation, a.devise || Settings.current.devise,
      U.n(a.prix_vente), U.n(a.montant_paye),
      Math.max(0, U.n(a.prix_vente) - U.n(a.montant_paye)), a.mode_reglement
    ].map(esc).join(';'));
    U.download('actes-de-vente-' + U.today() + '.csv',
      '\ufeff' + [entetes.map(esc).join(';')].concat(lignes).join('\r\n'),
      'text/csv;charset=utf-8');
    UI.toast('Export CSV généré');
  }

  /* ---------------- Choix du véhicule ---------------- */

  /* On ne propose pas les cotations : un acte de vente suppose une vente.
     Les véhicules livrés viennent en premier, puis ceux en cours. */
  function choisirVehicule() {
    const dispo = (state.vehicules || []).filter(v => !BIZ.estCotation(v));
    const dejaActe = v => (state.actes || []).some(a => String(a.vehicule_id) === String(v.id));
    const ordre = { 'Livré': 0, 'Dédouané': 1, 'Arrivé': 2, 'En transit': 3, 'Commande': 4 };
    const liste = dispo.slice().sort((a, b) => {
      const ra = ordre[a.statut] != null ? ordre[a.statut] : 5;
      const rb = ordre[b.statut] != null ? ordre[b.statut] : 5;
      if (ra !== rb) return ra - rb;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });

    if (!liste.length) {
      UI.toast('Aucun dossier véhicule : créez d’abord un dossier dans Automobile', 'err', 5200);
      return;
    }

    UI.modal({
      size: 'md',
      title: 'Choisir le véhicule vendu',
      subtitle: 'Le dossier automobile fournit l’acheteur, le véhicule et les montants.',
      body: `<div class="mini-list scroll-y" style="max-height:60vh">
        ${liste.map(v => {
          const tot = BIZ.vehiculeTotal(v);
          const paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
          return `<button class="mini-item" type="button" data-veh="${U.esc(v.id)}" style="width:100%;text-align:left">
            <div class="mini-ic"><i class="fa-solid fa-car-side"></i></div>
            <div class="mini-main">
              <div class="mini-title">${U.esc([v.marque, v.modele, v.annee].filter(Boolean).join(' ') || 'Véhicule')}
                ${dejaActe(v) ? '<span class="badge b-ok" style="margin-left:6px">acte existant</span>' : ''}</div>
              <div class="mini-sub">${U.esc(v.client_nom || '—')} · ${U.esc(BIZ.numeroVehicule(v))} · ${U.esc(v.statut || '')}</div>
            </div>
            <div style="text-align:right">
              <div class="mini-val">${U.money(tot, v.devise)}</div>
              <div class="mini-sub">réglé ${U.fmt(paye, 0)}</div>
            </div>
          </button>`;
        }).join('')}
      </div>`,
      footer: `<button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelectorAll('[data-veh]').forEach(el => {
          el.onclick = () => {
            const v = state.vehicules.find(x => String(x.id) === String(el.dataset.veh));
            close();
            if (v) preparerDepuis(v);
          };
        });
      }
    });
  }

  /* Ouvre le formulaire pré-rempli depuis un dossier véhicule.
     Si un acte existe déjà pour ce véhicule, il est rouvert au lieu d'en créer un second. */
  function preparerDepuis(v) {
    const existant = (state.actes || []).find(a => String(a.vehicule_id) === String(v.id));
    if (existant) { fiche(existant); return; }
    editer(null, v);
  }

  /* ---------------- Formulaire ---------------- */

  function editer(acte, veh) {
    const isNew = !acte;
    const v = veh || vehiculeDe(acte) || null;
    const paye = v ? BIZ.encaisseVehicule(state.factures, state.paiements, v) : 0;
    const a = Object.assign({
      date: U.today(),
      devise: (v && v.devise) || Settings.current.devise || 'USD',
      lieu: Settings.current.ville_pays || 'Kinshasa',
      mode_reglement: 'Espèces'
    }, acte || {}, v ? {
      /* Valeurs reprises du dossier automobile (un acte existant garde les siennes) */
      acheteur_nom: (acte && acte.acheteur_nom) || v.client_nom || '',
      acheteur_telephone: (acte && acte.acheteur_telephone) || v.client_telephone || '',
      acheteur_email: (acte && acte.acheteur_email) || v.client_email || '',
      acheteur_adresse: (acte && acte.acheteur_adresse) || v.client_adresse || '',
      marque: (acte && acte.marque) || v.marque || '',
      modele: (acte && acte.modele) || v.modele || '',
      annee: (acte && acte.annee) || v.annee || '',
      chassis: (acte && acte.chassis) || v.chassis || '',
      couleur: (acte && acte.couleur) || v.couleur || ''
    } : {});

    if (isNew) {
      a.prix_vente = v ? BIZ.vehiculeTotal(v) : 0;
      a.montant_paye = paye;
    }

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouvel acte de vente' : 'Modifier l’acte ' + (a.numero || ''),
      subtitle: 'Le vendeur est SELEX GÉNÉRAL TRADING. Renseignez l’acheteur et le véhicule cédé.',
      body: `
        <div class="form-grid">
          <div class="field"><label>N° de l’acte</label>
            <input type="text" id="a_num" value="${U.esc(a.numero || '')}" placeholder="Généré automatiquement (AV-…)"></div>
          <div class="field"><label>Date de la vente</label>
            <input type="date" id="a_date" value="${U.esc(a.date || U.today())}"></div>
          <div class="field"><label>Lieu de signature</label>
            <input type="text" id="a_lieu" value="${U.esc(a.lieu || '')}" placeholder="Ex. Kinshasa"></div>
          <div class="field"><label>Dossier véhicule d’origine</label>
            <div class="fieldset" style="padding:9px 12px">
              <strong style="font-size:13px">${U.esc(v ? BIZ.numeroVehicule(v) : 'Sans dossier rattaché')}</strong>
              <span style="display:block;font-size:10.6px;color:#6b7c93">${U.esc(v ? (v.statut || '') : 'Acte saisi manuellement')}</span></div></div>

          <div class="section-label span-2">Acheteur</div>
          <div class="field span-2"><label>Nom et prénom(s) <span class="req">*</span></label>
            <input type="text" id="a_acheteur" value="${U.esc(a.acheteur_nom || '')}" placeholder="Nom de l’acheteur"></div>
          <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(a.acheteur_telephone || '')}</div>
          <div class="field"><label>E-mail</label>
            <input type="email" id="a_email" value="${U.esc(a.acheteur_email || '')}"></div>
          <div class="field span-2"><label>Adresse</label>
            <input type="text" id="a_adr" value="${U.esc(a.acheteur_adresse || '')}" placeholder="Avenue, quartier, commune, ville"></div>
          <div class="field"><label>Pièce d’identité</label>
            <input type="text" id="a_piece" value="${U.esc(a.acheteur_piece || '')}" placeholder="Ex. Passeport, Carte d’électeur"></div>
          <div class="field"><label>N° de la pièce</label>
            <input type="text" id="a_piece_num" value="${U.esc(a.acheteur_piece_numero || '')}"></div>

          <div class="section-label span-2">Véhicule cédé</div>
          <div class="field"><label>Marque</label>
            <input type="text" id="a_marque" value="${U.esc(a.marque || '')}"></div>
          <div class="field"><label>Modèle</label>
            <input type="text" id="a_modele" value="${U.esc(a.modele || '')}"></div>
          <div class="field"><label>Année modèle</label>
            <input type="text" id="a_annee" value="${U.esc(a.annee || '')}"></div>
          <div class="field"><label>Couleur</label>
            <input type="text" id="a_couleur" value="${U.esc(a.couleur || '')}"></div>
          <div class="field"><label>N° de châssis (VIN)</label>
            <input type="text" id="a_chassis" value="${U.esc(a.chassis || '')}"></div>
          <div class="field"><label>N° d’immatriculation</label>
            <input type="text" id="a_immat" value="${U.esc(a.immatriculation || '')}" placeholder="Ex. 1234 AB 01"></div>
          <div class="field"><label>Kilométrage</label>
            <input type="text" id="a_km" value="${U.esc(a.kilometrage || '')}" placeholder="Ex. 45 000 km"></div>
          <div class="field"><label>N° carte grise</label>
            <input type="text" id="a_carte" value="${U.esc(a.carte_grise || '')}"></div>

          <div class="section-label span-2">Prix et règlement</div>
          <div class="field"><label>Prix de vente <span class="req">*</span></label>
            <input type="number" step="any" min="0" id="a_prix" value="${U.n(a.prix_vente)}"></div>
          <div class="field"><label>Montant déjà réglé</label>
            <input type="number" step="any" min="0" id="a_paye" value="${U.n(a.montant_paye)}"></div>
          <div class="field"><label>Devise</label>
            <select id="a_dev">
              <option value="USD"${a.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${a.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${a.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field"><label>Mode de règlement</label>
            <select id="a_mode">${MODES.map(m => `<option${a.mode_reglement === m ? ' selected' : ''}>${U.esc(m)}</option>`).join('')}</select></div>
          <div class="field span-2"><label>Reste à payer</label>
            <div class="fieldset" style="padding:10px 12px;background:var(--navy-800);border-color:var(--navy-800)">
              <strong id="a_reste" style="font-size:18px;color:#fff">—</strong></div></div>

          <div class="field span-2"><label>Observations (état du véhicule, accessoires, conditions particulières)</label>
            <textarea id="a_notes">${U.esc(a.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        function calc() {
          const dev = b.querySelector('#a_dev').value;
          const r = Math.max(0, U.n(b.querySelector('#a_prix').value) - U.n(b.querySelector('#a_paye').value));
          b.querySelector('#a_reste').textContent = U.money(r, dev);
        }
        ['#a_prix', '#a_paye'].forEach(id => { b.querySelector(id).oninput = calc; });
        b.querySelector('#a_dev').onchange = calc;
        calc();

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#a_acheteur').value.trim();
          if (!nom) { UI.toast('Renseignez le nom de l’acheteur', 'err'); return; }
          const prix = U.n(b.querySelector('#a_prix').value);
          if (prix <= 0) { UI.toast('Renseignez le prix de vente', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const numero = b.querySelector('#a_num').value.trim() || a.numero || prochainNumero();
            const row = {
              id: a.id || U.uid(),
              numero,
              date: b.querySelector('#a_date').value || U.today(),
              lieu: b.querySelector('#a_lieu').value.trim(),
              vehicule_id: v ? v.id : (a.vehicule_id || ''),
              vehicule_numero: v ? BIZ.numeroVehicule(v) : (a.vehicule_numero || ''),
              acheteur_nom: nom,
              acheteur_telephone: window.SELEX.Phone.get(b.querySelector('[data-phone]')),
              acheteur_email: b.querySelector('#a_email').value.trim(),
              acheteur_adresse: b.querySelector('#a_adr').value.trim(),
              acheteur_piece: b.querySelector('#a_piece').value.trim(),
              acheteur_piece_numero: b.querySelector('#a_piece_num').value.trim(),
              marque: b.querySelector('#a_marque').value.trim(),
              modele: b.querySelector('#a_modele').value.trim(),
              annee: b.querySelector('#a_annee').value.trim(),
              couleur: b.querySelector('#a_couleur').value.trim(),
              chassis: b.querySelector('#a_chassis').value.trim().toUpperCase(),
              immatriculation: b.querySelector('#a_immat').value.trim().toUpperCase(),
              kilometrage: b.querySelector('#a_km').value.trim(),
              carte_grise: b.querySelector('#a_carte').value.trim(),
              prix_vente: prix,
              montant_paye: U.n(b.querySelector('#a_paye').value),
              devise: b.querySelector('#a_dev').value,
              mode_reglement: b.querySelector('#a_mode').value,
              notes: b.querySelector('#a_notes').value.trim()
            };
            const enregistre = await DB.save('actes_vente', row);
            UI.toast(isNew ? 'Acte de vente ' + numero + ' enregistré' : 'Acte enregistré');
            close();
            await reload();
            const cible = state.actes.find(x => String(x.id) === String(enregistre && enregistre.id))
              || state.actes.find(x => String(x.numero) === String(numero));
            if (cible && isNew) fiche(cible);
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ---------------- Aperçu / impression ---------------- */

  function textePartage(a) {
    const s = Settings.current;
    const dev = a.devise || s.devise || 'USD';
    return `*${s.nom}*\nACTE DE VENTE DE VÉHICULE ${a.numero || ''}\n\n`
      + `Acheteur : ${a.acheteur_nom || '—'}\n`
      + `Véhicule : ${[a.marque, a.modele, a.annee].filter(Boolean).join(' ')}\n`
      + (a.chassis ? `Châssis : ${a.chassis}\n` : '')
      + (a.immatriculation ? `Immatriculation : ${a.immatriculation}\n` : '')
      + `Prix de vente : ${U.money(a.prix_vente, dev)}\n`
      + `Réglé : ${U.money(a.montant_paye, dev)}\n`
      + `Reste : ${U.money(Math.max(0, U.n(a.prix_vente) - U.n(a.montant_paye)), dev)}\n\n`
      + `${s.telephone} · ${s.email1}`;
  }

  function fiche(a) {
    const v = vehiculeDe(a);
    apercu(DOC.acteVente(a, v, state.factures), {
      title: 'ACTE DE VENTE ' + (a.numero || ''),
      subtitle: [a.acheteur_nom, [a.marque, a.modele, a.annee].filter(Boolean).join(' ')].filter(Boolean).join(' · '),
      filename: nomFichier('Acte-de-vente', a.numero),
      tel: a.acheteur_telephone || '',
      email: a.acheteur_email || '',
      texte: textePartage(a)
    });
  }

  async function supprimer(a) {
    const ok = await UI.confirm({
      title: 'Supprimer l’acte de vente',
      message: 'Supprimer l’acte ' + (a.numero || '') + ' ? Le dossier automobile n’est pas modifié.',
      confirm: 'Supprimer', danger: true
    });
    if (!ok) return;
    try { await DB.remove('actes_vente', a.id); UI.toast('Acte supprimé'); reload(); }
    catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
