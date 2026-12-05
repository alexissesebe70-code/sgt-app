/* =========================================================
   SELEX — Module Clients
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, Forms } = window.SELEX;

  const state = { clients: [], factures: [], paiements: [], vehicules: [], page: null, q: '', tri: 'recent' };

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'clients',
      title: 'Clients',
      subtitle: 'Répertoire, historique des documents et encaissements',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-user-plus"></i> Nouveau client</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
  }

  async function reload() {
    const p = state.page;
    if (!state.clients.length) p.innerHTML = UI.loading('Chargement des clients…');
    try {
      const [clients, factures, paiements, vehicules] = await Promise.all([
        DB.all('clients'), DB.all('factures'), DB.all('paiements'), DB.all('vehicules')
      ]);
      Object.assign(state, { clients, factures, paiements, vehicules });
      render();
    } catch (e) {
      console.error(e);
      p.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  function statsFor(c) {
    const byName = (x) => String(x.client_nom || '').toLowerCase().trim() === String(c.nom || '').toLowerCase().trim()
      || String(x.client_id || '') === String(c.id);
    const facs = state.factures.filter(f => byName(f) && f.statut !== 'annulee');
    /* Deux montants distincts, à ne pas confondre :
         · `facture`  = ce qui reste dû sur les factures (net de leur « déjà
           versé ») ; le reste se calcule sur cette base, avec les paiements
           enregistrés comme déduction ;
         · `encaisse` = l'argent réellement reçu, en tenant compte aussi des
           versements saisis directement sur une facture. */
    const facture = facs.reduce((s, f) => s + BIZ.compute(f).net, 0);
    const paiementsFacs = facs.reduce((s, f) => s + BIZ.paidFor(state.paiements, f.id), 0);
    const encaisse = facs.reduce((s, f) => s + BIZ.encaisseFacture(f, state.paiements), 0);
    const veh = state.vehicules.filter(v => byName(v));
    const resteVeh = veh.reduce((s, v) => s + Math.max(0, BIZ.vehiculeTotal(v) - BIZ.encaisseVehicule(state.factures, state.paiements, v)), 0);
    return { nbFac: facs.length, facture, encaisse, reste: Math.max(0, facture - paiementsFacs) + resteVeh, nbVeh: veh.length };
  }

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const q = state.q.toLowerCase();
    let rows = state.clients.filter(c => !q || [c.nom, c.telephone, c.email, c.ville, c.type].some(v => String(v || '').toLowerCase().includes(q)));
    rows = rows.slice().sort((a, b) => {
      if (state.tri === 'nom') return String(a.nom || '').localeCompare(String(b.nom || ''));
      if (state.tri === 'solde') return statsFor(b).reste - statsFor(a).reste;
      return String(b.created_at || 0).localeCompare(String(a.created_at || 0));
    });

    const totalCreance = state.clients.reduce((s, c) => s + statsFor(c).reste, 0);

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-users"></i></div><div class="kpi-label">Clients</div></div>
          <div class="kpi-value">${state.clients.length}</div>
          <div class="kpi-foot">Répertoire commercial</div>
        </div>
        <div class="kpi k-gold">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div><div class="kpi-label">Chiffre facturé</div></div>
          <div class="kpi-value">${U.fmt(state.factures.filter(f => f.statut !== 'annulee').reduce((s, f) => s + BIZ.compute(f).net, 0), 0)} <small>${U.deviseSym(dev)}</small></div>
        </div>
        <div class="kpi k-red">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div><div class="kpi-label">Soldes à recouvrer</div></div>
          <div class="kpi-value">${U.fmt(totalCreance, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Factures et dossiers véhicules</div>
        </div>
        <div class="kpi k-green">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-car-side"></i></div><div class="kpi-label">Dossiers véhicules</div></div>
          <div class="kpi-value">${state.vehicules.length}</div>
          <div class="kpi-foot">Importations enregistrées</div>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un client, téléphone, e-mail…" value="${U.esc(state.q)}">
        </div>
        <select id="tri">
          <option value="recent"${state.tri === 'recent' ? ' selected' : ''}>Plus récents</option>
          <option value="nom"${state.tri === 'nom' ? ' selected' : ''}>Nom (A-Z)</option>
          <option value="solde"${state.tri === 'solde' ? ' selected' : ''}>Solde décroissant</option>
        </select>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr><th>Client</th><th>Contact</th><th>Ville</th><th class="num">Facturé</th><th class="num">Encaissé</th><th class="num">Solde</th><th>Docs</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>
            ${rows.map(c => {
              const s = statsFor(c);
              return `<tr data-id="${U.esc(c.id)}">
                <td><div class="cell-title">${U.esc(c.nom)}</div>
                  <div class="cell-sub">${U.esc(c.type || 'Client')}${c.adresse ? ' · ' + U.esc(c.adresse) : ''}</div></td>
                <td class="cell-m"><div class="small">${U.esc(c.telephone || '—')}</div>
                  <div class="cell-sub">${U.esc(c.email || '')}</div></td>
                <td class="cell-m"><span class="chip plain">${U.esc(c.ville || '—')}</span></td>
                <td class="num">${U.fmt(s.facture, 0)}</td>
                <td class="num" style="color:#0f7a52">${U.fmt(s.encaisse, 0)}</td>
                <td class="num strong" style="color:${s.reste > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(s.reste, 0)}</td>
                <td class="cell-m small muted">${s.nbFac} fact. · ${s.nbVeh} véh.</td>
                <td><div class="cell-actions">
                  <button class="btn-icon" data-a="fiche" title="Fiche client"><i class="fa-solid fa-address-card"></i></button>
                  <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                  <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
                </div></td>
              </tr>`;
            }).join('')}
          </tbody></table></div>` : UI.empty(
            state.q ? 'Aucun client trouvé' : 'Aucun client enregistré',
            state.q ? 'Essayez un autre terme de recherche.' : 'Créez votre premier client pour émettre des factures et des bons de commande.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-user-plus"></i> Nouveau client</button>'
          )}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => { state.q = e.target.value; render(); const n = state.page.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 280);
    p.querySelector('#tri').onchange = e => { state.tri = e.target.value; render(); };

    p.querySelectorAll('tbody tr').forEach(tr => {
      const c = state.clients.find(x => String(x.id) === tr.dataset.id);
      if (!c) return;
      tr.querySelectorAll('[data-a]').forEach(b => {
        b.onclick = (e) => {
          e.stopPropagation();
          if (b.dataset.a === 'edit') editer(c);
          if (b.dataset.a === 'fiche') fiche(c);
          if (b.dataset.a === 'del') supprimer(c);
        };
      });
    });
  }

  function editer(c) {
    const isNew = !c;
    c = c || { type: 'Particulier', pays: 'RDC', ville: 'Kinshasa' };
    UI.modal({
      size: 'md',
      title: isNew ? 'Nouveau client' : 'Modifier le client',
      body: `
        <div class="form-grid">
          <div class="field span-2"><label>Nom / raison sociale <span class="req">*</span></label>
            <input type="text" id="c_nom" value="${U.esc(c.nom || '')}" placeholder="Ex. Groupe Kin Transport SARL"></div>
          <div class="field"><label>Type</label>
            <select id="c_type">
              ${['Particulier', 'Entreprise', 'Administration', 'Revendeur'].map(t =>
                `<option${c.type === t ? ' selected' : ''}>${t}</option>`).join('')}
            </select></div>
          <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(c.telephone || '')}</div>
          <div class="field"><label>E-mail</label><input type="email" id="c_email" value="${U.esc(c.email || '')}" placeholder="client@email.com"></div>
          <div class="field"><label>Ville</label><input type="text" id="c_ville" value="${U.esc(c.ville || '')}"></div>
          <div class="field span-2"><label>Adresse</label><input type="text" id="c_adr" value="${U.esc(c.adresse || '')}" placeholder="Avenue, quartier"></div>
          <div class="field"><label>Pays</label><input type="text" id="c_pays" value="${U.esc(c.pays || 'RDC')}"></div>
          <div class="field"><label>Note interne</label><input type="text" id="c_note" value="${U.esc(c.note || '')}"></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        const phoneWrap = b.querySelector('[data-phone]');
        if (phoneWrap) {
          const numEl = phoneWrap.querySelector('[data-pnum]');
          if (numEl) numEl.oninput = () => { numEl.value = numEl.value.replace(/[^\d\s]/g, ''); };
        }
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#c_nom').value.trim();
          if (!nom) { b.querySelector('#c_nom').classList.add('field-error'); UI.toast('Le nom est obligatoire', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          const payload = {
            id: c.id || U.uid(), nom,
            type: b.querySelector('#c_type').value,
            telephone: window.SELEX.Phone.get(phoneWrap),
            email: b.querySelector('#c_email').value.trim(),
            ville: b.querySelector('#c_ville').value.trim(),
            adresse: b.querySelector('#c_adr').value.trim(),
            pays: b.querySelector('#c_pays').value.trim(),
            note: b.querySelector('#c_note').value.trim()
          };
          try {
            await DB.save('clients', payload);
            UI.toast(isNew ? 'Client créé' : 'Client mis à jour');
            close(); reload();
          } catch (err) { UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000); }
          finally { btn.disabled = false; }
        };
      }
    });
  }

  function fiche(c) {
    const s = statsFor(c);
    const dev = Settings.current.devise || 'USD';
    const name = String(c.nom || '').toLowerCase().trim();
    const facs = state.factures.filter(f => String(f.client_nom || '').toLowerCase().trim() === name || f.client_id === c.id)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const vehs = state.vehicules.filter(v => String(v.client_nom || '').toLowerCase().trim() === name || v.client_id === c.id);
    const pays = state.paiements.filter(p => String(p.client_nom || '').toLowerCase().trim() === name)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));

    UI.modal({
      size: 'md',
      title: c.nom,
      subtitle: `${c.type || 'Client'} · ${c.telephone || 'sans téléphone'}`,
      body: `
        <div class="grid grid-2" style="gap:12px;margin-bottom:14px">
          <div class="fieldset"><div class="hint">Coordonnées</div>
            <div class="small" style="margin-top:5px;line-height:1.7">
              ${U.esc(c.adresse || '—')}<br>${U.esc(c.ville || '')}${c.pays ? ', ' + U.esc(c.pays) : ''}<br>
              ${U.esc(c.email || '—')}
            </div></div>
          <div class="fieldset"><div class="hint">Situation</div>
            <div class="stat-line" style="margin-top:4px"><span>Facturé</span><strong>${U.money(s.facture, dev)}</strong></div>
            <div class="stat-line"><span>Encaissé</span><strong style="color:#0f7a52">${U.money(s.encaisse, dev)}</strong></div>
            <div class="stat-line"><span>Solde dû</span><strong style="color:${s.reste > 0 ? '#b0242d' : '#0f7a52'}">${U.money(s.reste, dev)}</strong></div>
          </div>
        </div>

        <div class="section-label">Documents (${facs.length})</div>
        ${facs.length ? `<div class="mini-list scroll-y">${facs.map(f => `
          <div class="mini-item">
            <div class="mini-ic"><i class="fa-solid fa-file-invoice"></i></div>
            <div class="mini-main"><div class="mini-title">${U.esc(f.numero)} — ${U.esc((window.SELEX.TITRES[f.type] || '').toLowerCase())}</div>
              <div class="mini-sub">${U.date(f.date)} · ${U.esc(f.objet || '')}</div></div>
            <div class="mini-val">${U.money(BIZ.compute(f).net, f.devise || dev)}</div>
          </div>`).join('')}</div>` : '<p class="small muted">Aucun document.</p>'}

        ${vehs.length ? `<div class="section-label" style="margin-top:14px">Véhicules</div>
          <div class="mini-list">${vehs.map(v => {
            const total = BIZ.vehiculeTotal(v), paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
            return `<div class="mini-item"><div class="mini-ic"><i class="fa-solid fa-car"></i></div>
              <div class="mini-main"><div class="mini-title">${U.esc([v.marque, v.modele, v.annee].filter(Boolean).join(' '))}</div>
              <div class="mini-sub">${U.esc(v.numero)} · ${U.esc(v.statut || '')}</div></div>
              <div class="mini-val">${U.money(total - paye, v.devise || dev)}</div></div>`;
          }).join('')}</div>` : ''}

        ${pays.length ? `<div class="section-label" style="margin-top:14px">Paiements (${pays.length})</div>
          <div class="mini-list scroll-y">${pays.map(p => `
            <div class="mini-item"><div class="mini-ic" style="background:#e6f5ee;color:#0f7a52"><i class="fa-solid fa-arrow-down"></i></div>
              <div class="mini-main"><div class="mini-title">${U.esc(p.reference_doc || 'Paiement')} · ${U.esc(p.mode || '')}</div>
              <div class="mini-sub">${U.date(p.date)}${p.reference ? ' · ' + U.esc(p.reference) : ''}</div></div>
              <div class="mini-val" style="color:#0f7a52">${U.money(p.montant, p.devise)}</div></div>`).join('')}</div>` : ''}

        ${c.note ? `<div class="alert info" style="margin-top:14px"><i class="fa-solid fa-note-sticky"></i><div>${U.esc(c.note)}</div></div>` : ''}`,
      footer: `<button class="btn btn-sm" data-act="wa"><i class="fa-brands fa-whatsapp" style="color:#25D366"></i> WhatsApp</button>
        <button class="btn btn-sm" data-act="mail"><i class="fa-regular fa-envelope"></i> E-mail</button>
        <div class="spacer"></div>
        <button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelector('[data-act=wa]').onclick = () => window.open(`https://wa.me/${String(c.telephone || '').replace(/\D/g, '')}?text=${encodeURIComponent('Bonjour ' + c.nom + ', ')}`, '_blank');
        b.querySelector('[data-act=mail]').onclick = () => { window.location.href = `mailto:${c.email || ''}?subject=${encodeURIComponent('SELEX GÉNÉRAL TRADING')}`; };
      }
    });
  }

  async function supprimer(c) {
    const ok = await UI.confirm({
      title: 'Supprimer le client',
      message: `Supprimer « ${c.nom} » du répertoire ? Les factures et dossiers existants sont conservés.`,
      confirm: 'Supprimer', danger: true
    });
    if (!ok) return;
    try { await DB.remove('clients', c.id); UI.toast('Client supprimé'); reload(); }
    catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
  }

  void Forms;
  document.addEventListener('DOMContentLoaded', init);
})();
