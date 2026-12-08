/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Finances SGT
   ---------------------------------------------------------
   Comptes SGT (épargne) et comptes bancaires : dépôts, retraits,
   motifs, historique débit / crédit et solde courant.
   Le relevé s'imprime et se partage comme tout autre document.
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, Settings, DOC, apercu, nomFichier, Partage, Banque } = window.SELEX;

  const MOTIFS_DEPOT = ['Versement en espèces', 'Virement reçu', 'Encaissement client',
    'Vente marchandises', 'Vente véhicule', 'Vente journalière',
    'Commission Dubaï', 'Commission Chine', 'Autres commissions',
    'Remboursement', 'Apport', 'Transfert interne', 'Autre'];
  const MOTIFS_RETRAIT = ['Retrait en espèces', 'Virement émis', 'Paiement fournisseur',
    'Frais bancaires', 'Salaires', 'Transfert interne', 'Autre'];
  const TYPES_COMPTE = ['Compte Épargne SGT', 'Compte courant bancaire', 'Compte à terme', 'Caisse SGT'];

  const state = { page: null, comptes: [], ops: [], compteId: null, q: '', type: '' };

  const compte = id => (state.comptes || []).find(c => String(c.id) === String(id)) || null;
  const opsDu = id => (state.ops || []).filter(o => String(o.compte_id) === String(id));

  /* Solde d'un compte : solde initial + crédits − débits. */
  function solde(id) {
    const c = compte(id);
    if (!c) return 0;
    return opsDu(id).reduce((s, o) => s + U.n(o.credit) - U.n(o.debit), U.n(c.solde_initial));
  }

  const nomCompte = c => String((c && c.libelle) || (c && c.type) || 'Compte');
  const banqueDe = c => String((c && c.banque) || '').trim();

  /* Écusson de la banque du compte ; un tiret neutre si le compte est interne. */
  const ecusson = (nom, taille) => nom
    ? Banque.badge(nom, taille || 'md')
    : '<span class="bk-logo bk-' + (taille || 'md') + '" style="background:#9aa7b6;--bk:#9aa7b6">—</span>';

  /* ---------------- Démarrage ---------------- */

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'finances',
      title: 'Finances SGT',
      subtitle: 'Comptes, banques, dépôts et retraits — relevés imprimables',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-plus"></i> Nouveau compte</button>`
    });
    document.getElementById('btnNew').onclick = () => editerCompte(null);
    await reload();
    const p = new URLSearchParams(location.search);
    if (p.get('compte')) { state.compteId = p.get('compte'); render(); }
  }

  async function reload() {
    try {
      const [comptes, ops] = await Promise.all([DB.all('finances'), DB.all('finances_ops')]);
      state.comptes = comptes;
      state.ops = ops;
      /* On reste sur un compte qui existe encore : après une suppression,
         la sélection ne doit pas pointer dans le vide. */
      if (state.compteId && !compte(state.compteId)) state.compteId = null;
      if (!state.compteId && state.comptes.length) state.compteId = state.comptes[0].id;
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  /* ---------------- Page ---------------- */

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';

    if (!state.comptes.length) {
      p.innerHTML = `<div class="card"><div class="card-body">
        ${UI.empty('Aucun compte enregistré',
          'Créez le compte Épargne SGT ou un compte bancaire : choisissez la banque, puis enregistrez vos dépôts et retraits.',
          '<button class="btn btn-gold" id="btnNew2"><i class="fa-solid fa-plus"></i> Créer le premier compte</button>')}
      </div></div>`;
      const b = p.querySelector('#btnNew2');
      if (b) b.onclick = () => editerCompte(null);
      return;
    }

    const total = state.comptes.reduce((s, c) => s + solde(c.id), 0);
    const tous = state.comptes.reduce((s, c) => s + opsDu(c.id).length, 0);
    const c = compte(state.compteId) || state.comptes[0];
    const ops = opsDu(c.id).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    const q = state.q.trim().toLowerCase();
    const filtrees = ops.filter(o => !q || [o.libelle, o.motif, o.reference, o.categorie]
      .some(x => String(x || '').toLowerCase().includes(q)));

    const s = solde(c.id);
    const credits = opsDu(c.id).reduce((x, o) => x + U.n(o.credit), 0);
    const debits = opsDu(c.id).reduce((x, o) => x + U.n(o.debit), 0);

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
          <div class="kpi-label">Solde total SGT</div></div>
          <div class="kpi-value">${U.fmt(total, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${state.comptes.length} compte(s) · ${tous} opération(s)</div></div>

        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-arrow-down-to-bracket"></i></div>
          <div class="kpi-label">Solde du compte</div></div>
          <div class="kpi-value">${U.fmt(s, 0)} <small>${U.deviseSym(c.devise || dev)}</small></div>
          <div class="kpi-foot">${banqueDe(c)
            ? `<span class="bk-ligne">${ecusson(banqueDe(c), 'sm')}<span class="bk-nom">${U.esc(banqueDe(c))}</span></span>`
            : U.esc(nomCompte(c))}</div></div>

        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-plus"></i></div>
          <div class="kpi-label">Total des dépôts</div></div>
          <div class="kpi-value">${U.fmt(credits, 0)} <small>${U.deviseSym(c.devise || dev)}</small></div>
          <div class="kpi-foot">Crédits enregistrés</div></div>

        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-minus"></i></div>
          <div class="kpi-label">Total des retraits</div></div>
          <div class="kpi-value">${U.fmt(debits, 0)} <small>${U.deviseSym(c.devise || dev)}</small></div>
          <div class="kpi-foot">Débits enregistrés</div></div>
      </div>

      <div class="filter-bar">
        <span class="bk-ligne" style="gap:9px">
          ${ecusson(banqueDe(c), 'md')}
          <select id="fCompte" style="min-width:240px">
            ${state.comptes.map(x => `<option value="${U.esc(x.id)}"${String(x.id) === String(c.id) ? ' selected' : ''}>
              ${U.esc(nomCompte(x))}${banqueDe(x) ? ' — ' + U.esc(banqueDe(x)) : ''} · ${U.fmt(solde(x.id), 0)} ${U.deviseSym(x.devise || dev)}
            </option>`).join('')}
          </select>
        </span>
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un motif, une référence…" value="${U.esc(state.q)}"></div>
        <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm btn-gold" id="btnDepot"><i class="fa-solid fa-arrow-down-to-bracket"></i> Dépôt</button>
          <button class="btn btn-sm" id="btnRetrait"><i class="fa-solid fa-arrow-up-from-bracket"></i> Retrait</button>
          <button class="btn btn-sm" id="btnReleve"><i class="fa-solid fa-file-lines"></i> Relevé</button>
          <button class="btn btn-sm" id="btnEdit"><i class="fa-solid fa-pen"></i> Compte</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="bk-ligne" style="gap:11px;flex:1 1 auto">
            ${ecusson(banqueDe(c), 'lg')}
            <div class="card-title" style="margin:0">${U.esc(nomCompte(c))}
              <small>${[banqueDe(c), c.numero_compte, c.type].filter(Boolean).map(U.esc).join(' · ') || 'Aucune précision'}</small></div>
          </span>
          <div class="spacer"></div>
          <span class="badge ${s >= 0 ? 'b-obtenu' : 'b-refuse'}">${U.fmt(s, 0)} ${U.deviseSym(c.devise || dev)}</span>
        </div>
        <div class="card-body tight">
          ${filtrees.length ? `<div class="table-wrap"><table class="data">
            <thead><tr>
              <th>Date</th><th>Opération / motif</th><th>Mode</th>
              <th class="num">Débit</th><th class="num">Crédit</th><th class="num">Solde</th>
              <th style="text-align:right">Actions</th>
            </tr></thead>
            <tbody>${lignesSoldees(filtrees).map(o => `<tr>
              <td class="cell-m nowrap">${U.date(o.date)}</td>
              <td>
                <div class="cell-title">${U.esc(o.libelle || o.motif || '—')}</div>
                <div class="cell-sub">${U.esc(o.motif || '')}${o.reference ? (o.motif ? ' · ' : '') + 'Réf. ' + U.esc(o.reference) : ''}</div>
              </td>
              <td class="cell-m">${U.esc(o.mode || '—')}</td>
              <td class="num" style="color:#b0242d;font-weight:700">${U.n(o.debit) ? U.fmt(o.debit, 0) : ''}</td>
              <td class="num" style="color:#0f7a52;font-weight:700">${U.n(o.credit) ? U.fmt(o.credit, 0) : ''}</td>
              <td class="num strong">${U.fmt(o._solde, 0)}</td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="edit" data-op="${U.esc(o.id)}" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon danger" data-a="del" data-op="${U.esc(o.id)}" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`).join('')}</tbody>
          </table></div>` : UI.empty('Aucune opération',
            q ? 'Aucune opération ne correspond à cette recherche.'
              : 'Enregistrez le premier dépôt ou retrait de ce compte.',
            q ? '' : '<button class="btn btn-gold btn-sm" id="btnDepot2"><i class="fa-solid fa-arrow-down-to-bracket"></i> Enregistrer un dépôt</button>')}
        </div>
      </div>

      <p class="hint" style="margin-top:12px">
        <i class="fa-solid fa-circle-info"></i>
        Le solde est recalculé à partir du solde initial du compte et de toutes ses opérations.
        Le bouton <strong>Relevé</strong> produit un document daté, imprimable et partageable.
      </p>`;

    /* Sélection du compte */
    p.onchange = null;
    p.querySelector('#fCompte').onchange = (e) => {
      state.compteId = e.target.value;
      render();
    };
    const inp = p.querySelector('#q');
    if (inp) inp.oninput = U.debounce(() => {
      state.q = inp.value; render();
      const n = p.querySelector('#q');
      if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); }
    }, 260);

    p.querySelector('#btnDepot').onclick = () => operation(c, 'depot');
    p.querySelector('#btnRetrait').onclick = () => operation(c, 'retrait');
    p.querySelector('#btnReleve').onclick = () => imprimerReleve(c);
    p.querySelector('#btnEdit').onclick = () => editerCompte(c);
    const d2 = p.querySelector('#btnDepot2');
    if (d2) d2.onclick = () => operation(c, 'depot');

    p.querySelectorAll('[data-op]').forEach(btn => {
      const o = state.ops.find(x => String(x.id) === btn.dataset.op);
      if (!o) return;
      btn.onclick = () => {
        if (btn.dataset.a === 'edit') operation(c, o.credit ? 'depot' : 'retrait', o);
        else supprimerOp(o);
      };
    });
  }

  /* Solde cumulé ligne par ligne, recalculé dans l'ordre chronologique.
     L'affichage est antéchronologique (le plus récent en haut) mais le
     solde d'une ligne doit rester celui de son instant, pas du haut de liste. */
  function lignesSoldees(ops) {
    const chrono = ops.slice().sort((a, b) => {
      const da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return da.localeCompare(db);
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
    const c = compte(state.compteId) || {};
    let s = U.n(c.solde_initial);
    /* Les opérations plus anciennes que celles affichées comptent quand même
       dans le solde : on part du solde réel de départ, pas de zéro. */
    const ids = new Set(ops.map(o => String(o.id)));
    opsDu(state.compteId).sort((a, b) => {
      const da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return da.localeCompare(db);
      return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    }).forEach(o => {
      if (ids.has(String(o.id))) return;
      s += U.n(o.credit) - U.n(o.debit);
    });
    const base = s;
    s = base;
    chrono.forEach(o => {
      s += U.n(o.credit) - U.n(o.debit);
      o._solde = s;
    });
    return chrono.slice().reverse();
  }

  /* ---------------- Compte : création et modification ---------------- */

  function editerCompte(c) {
    const isNew = !c;
    const BANQUES = window.SELEX.BANQUES || [];
    const e = Object.assign({
      type: 'Compte Épargne SGT', devise: Settings.current.devise || 'USD', solde_initial: 0
    }, c || {});

    const banqueLibre = e.banque && !BANQUES.some(b => b.nom === e.banque);
    /* La grille d'écussons remplace la liste déroulante : la valeur choisie
       est écrite dans le champ caché #w_banque, lu plus bas à l'enregistrement. */
    const grilleBanques = Banque.select(e.banque || '');
    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouveau compte' : 'Compte ' + nomCompte(e),
      subtitle: 'Compte Épargne SGT ou compte bancaire. Le solde de départ est celui du compte avant toute opération.',
      body: `
        <div class="form-grid">
          <div class="field span-2"><label>Libellé du compte <span class="req">*</span></label>
            <input type="text" id="w_lib" value="${U.esc(e.libelle || (e.type === 'Compte Épargne SGT' ? 'Compte Épargne SGT' : ''))}" placeholder="Ex. Compte Épargne SGT, Compte courant EQUITY"></div>
          <div class="field"><label>Type de compte</label>
            <select id="w_type">${TYPES_COMPTE.map(x => `<option${(e.type || '') === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Devise</label>
            <select id="w_dev">${['USD', 'CDF', 'EUR'].map(d => `<option value="${d}"${(e.devise || 'USD') === d ? ' selected' : ''}>${d}</option>`).join('')}</select></div>

          <div class="section-label span-2">Banque</div>
          <div class="field span-2"><label>Banque / institution</label>
            <input type="hidden" id="w_banque" value="${U.esc(e.banque || '')}">
            ${grilleBanques}
            <span class="hint">Cliquez sur l’écusson de la banque. « Aucune » pour un compte interne (caisse, épargne SGT non bancarisée).</span></div>
          <div class="field span-2"><label>Autre banque (si absente de la liste)</label>
            <input type="text" id="w_banque_libre" value="${banqueLibre ? U.esc(e.banque) : ''}" placeholder="Écrivez le nom exact de la banque"></div>
          <div class="field"><label>N° de compte</label>
            <input type="text" id="w_num" value="${U.esc(e.numero_compte || '')}" placeholder="Ex. 00123456789"></div>
          <div class="field"><label>Titulaire du compte</label>
            <input type="text" id="w_tit" value="${U.esc(e.titulaire || Settings.current.nom || '')}"></div>

          <div class="section-label span-2">Situation de départ</div>
          <div class="field"><label>Solde initial</label>
            <input type="number" step="any" id="w_solde0" value="${U.n(e.solde_initial)}">
            <span class="hint">Solde déjà présent sur le compte à l’ouverture du suivi.</span></div>
          <div class="field"><label>Date d’ouverture</label>
            <input type="date" id="w_ouvert" value="${U.esc(e.date_ouverture || U.today())}"></div>
          <div class="field span-2"><label>Notes</label>
            <textarea id="w_notes" placeholder="Conditions, agence, observations…">${U.esc(e.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        ${isNew ? '' : '<button class="btn btn-danger" data-act="del"><i class="fa-solid fa-trash-can"></i> Supprimer</button>'}
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        /* Grille d'écussons ↔ champ caché (et champ libre pour un autre nom).
           Après la création d'une banque, la grille est redessinée et la
           nouvelle banque se retrouve sélectionnée avec son logo. */
        const brancherGrille = (selection) => {
          const boite = b.querySelector('.bk-pick');
          if (!boite) return;
          Banque.lier(boite, b.querySelector('#w_banque'), {
            rafraichir(creee) {
              const hote = b.querySelector('.bk-pick');
              if (!hote) return;
              const neuf = document.createElement('div');
              neuf.innerHTML = Banque.select(creee ? creee.nom : (selection || ''));
              hote.replaceWith(neuf.firstElementChild);
              b.querySelector('#w_banque').value = creee ? creee.nom : (selection || '');
              const libre = b.querySelector('#w_banque_libre');
              if (libre) libre.value = '';
              brancherGrille(creee ? creee.nom : (selection || ''));
            }
          });
        };
        brancherGrille(e.banque || '');
        const libres = b.querySelector('#w_banque_libre');
        if (libres) libres.oninput = () => {
          if (!libres.value.trim()) return;
          b.querySelectorAll('.bk-card').forEach(x => x.classList.remove('on'));
          b.querySelector('#w_banque').value = '';
        };
        const del = b.querySelector('[data-act=del]');
        if (del) del.onclick = async () => {
          close();
          await supprimerCompte(e);
        };
        b.querySelector('[data-act=ok]').onclick = async (ev) => {
          const lib = b.querySelector('#w_lib').value.trim() || b.querySelector('#w_type').value;
          if (!lib) { UI.toast('Donnez un libellé au compte', 'err'); return; }
          const btn = ev.currentTarget; btn.disabled = true;
          try {
            const choix = b.querySelector('#w_banque').value;
            const libre = b.querySelector('#w_banque_libre').value.trim();
            const row = {
              id: e.id || U.uid(),
              libelle: lib,
              type: b.querySelector('#w_type').value,
              devise: b.querySelector('#w_dev').value,
              banque: libre || choix || '',
              numero_compte: b.querySelector('#w_num').value.trim(),
              titulaire: b.querySelector('#w_tit').value.trim(),
              solde_initial: U.n(b.querySelector('#w_solde0').value),
              date_ouverture: b.querySelector('#w_ouvert').value,
              notes: b.querySelector('#w_notes').value.trim()
            };
            const enregistre = await DB.save('finances', row);
            UI.toast(isNew ? 'Compte créé' : 'Compte enregistré');
            close();
            if (isNew) state.compteId = (enregistre && enregistre.id) || row.id;
            await reload();
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  async function supprimerCompte(c) {
    const n = opsDu(c.id).length;
    const ok = await UI.confirm({
      title: 'Supprimer le compte',
      message: 'Supprimer « ' + nomCompte(c) + ' » ?'
        + (n ? ' Ses ' + n + ' opération(s) seront aussi supprimées. Cette action est définitive.' : ''),
      confirm: 'Supprimer',
      danger: true
    });
    if (!ok) return;
    try {
      const ops = opsDu(c.id);
      for (const o of ops) await DB.remove('finances_ops', o.id);
      await DB.remove('finances', c.id);
      if (String(state.compteId) === String(c.id)) state.compteId = null;
      UI.toast('Compte supprimé');
      await reload();
    } catch (e) {
      UI.toast('Suppression impossible : ' + e.message, 'err', 5200);
    }
  }

  /* ---------------- Opération : dépôt ou retrait ---------------- */

  function operation(c, sens, op) {
    const isDepot = sens === 'depot';
    const o = op || {};
    const existant = !!op;
    const motifs = isDepot ? MOTIFS_DEPOT : MOTIFS_RETRAIT;
    const dispo = solde(c.id);

    UI.modal({
      size: 'md',
      title: existant
        ? (isDepot ? 'Modifier le dépôt' : 'Modifier le retrait')
        : (isDepot ? 'Nouveau dépôt' : 'Nouveau retrait'),
      subtitle: nomCompte(c) + (banqueDe(c) ? ' · ' + banqueDe(c) : '') + ' — solde actuel ' + U.fmt(dispo, 0) + ' ' + U.deviseSym(c.devise),
      body: `
        <div class="form-grid">
          <div class="field"><label>Date de l’opération <span class="req">*</span></label>
            <input type="date" id="w_date" value="${U.esc(o.date || U.today())}"></div>
          <div class="field"><label>Montant <span class="req">*</span></label>
            <input type="number" step="any" min="0" id="w_montant" value="${o.credit || o.debit ? (isDepot ? U.n(o.credit) : U.n(o.debit)) : ''}" placeholder="0,00"></div>

          <div class="field span-2"><label>Motif <span class="req">*</span></label>
            <select id="w_motif">${motifs.map(m => `<option${o.motif === m ? ' selected' : ''}>${U.esc(m)}</option>`).join('')}</select></div>

          <div class="field span-2"><label>Précision / libellé</label>
            <input type="text" id="w_lib" value="${U.esc(o.libelle || '')}" placeholder="${isDepot ? 'Ex. versement de la recette du jour' : 'Ex. paiement du loyer'}"></div>

          <div class="field"><label>Mode</label>
            <select id="w_mode">
              ${['Espèces', 'Virement', 'Chèque', 'Mobile Money', 'Autre'].map(m => `<option${(o.mode || 'Espèces') === m ? ' selected' : ''}>${U.esc(m)}</option>`).join('')}
            </select></div>
          <div class="field"><label>Référence (bordereau, chèque…)</label>
            <input type="text" id="w_ref" value="${U.esc(o.reference || '')}" placeholder="Ex. BORD-2026-041"></div>

          <div class="field span-2"><label>Bénéficiaire / provenance</label>
            <input type="text" id="w_tiers" value="${U.esc(o.tiers || '')}" placeholder="${isDepot ? 'Ex. Client SOTRACOM' : 'Ex. Fournisseur Général Import'}"></div>

          <div class="field span-2"><label>Notes</label>
            <textarea id="w_notes" placeholder="Observations…">${U.esc(o.notes || '')}</textarea></div>

          <div class="field span-2">
            <div class="fieldset" style="background:${isDepot ? '#f2fbf6' : '#fdf4f4'};border-color:${isDepot ? '#cbe9d9' : '#f3cdcf'}">
              <div class="stat-line" style="border:0;padding:2px 0">
                <span>Solde après opération</span>
                <strong id="w_apres">—</strong>
              </div>
            </div>
          </div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        ${existant ? '<button class="btn btn-danger" data-act="del"><i class="fa-solid fa-trash-can"></i> Supprimer</button>' : ''}
        <button class="btn ${isDepot ? 'btn-gold' : 'btn-primary'}" data-act="ok">
          <i class="fa-solid ${isDepot ? 'fa-arrow-down-to-bracket' : 'fa-arrow-up-from-bracket'}"></i>
          ${existant ? 'Enregistrer' : (isDepot ? 'Enregistrer le dépôt' : 'Enregistrer le retrait')}</button>`,
      onMount(b, close) {
        const mt = b.querySelector('#w_montant');
        const apres = b.querySelector('#w_apres');
        /* Aperçu du solde : on montre aussi le découvert, sans le bloquer —
           le compte peut légitimement passer en négatif (frais bancaires). */
        const calc = () => {
          const v = U.n(mt.value);
          const nouveau = dispo + (isDepot ? v : -v);
          apres.textContent = U.fmt(nouveau) + ' ' + U.deviseSym(c.devise || Settings.current.devise);
          apres.style.color = nouveau < 0 ? '#b0242d' : '#0f7a52';
        };
        mt.oninput = calc;
        calc();

        b.querySelector('[data-act=no]').onclick = close;
        const del = b.querySelector('[data-act=del]');
        if (del) del.onclick = async () => { close(); await supprimerOp(o); };

        b.querySelector('[data-act=ok]').onclick = async (ev) => {
          const montant = U.n(mt.value);
          if (!(montant > 0)) { UI.toast('Saisissez un montant supérieur à zéro', 'err'); mt.focus(); return; }
          const btn = ev.currentTarget; btn.disabled = true;
          try {
            const row = {
              id: o.id || U.uid(),
              compte_id: c.id,
              date: b.querySelector('#w_date').value || U.today(),
              montant,
              credit: isDepot ? montant : 0,
              debit: isDepot ? 0 : montant,
              motif: b.querySelector('#w_motif').value,
              libelle: b.querySelector('#w_lib').value.trim(),
              mode: b.querySelector('#w_mode').value,
              reference: b.querySelector('#w_ref').value.trim(),
              tiers: b.querySelector('#w_tiers').value.trim(),
              devise: c.devise || Settings.current.devise,
              notes: b.querySelector('#w_notes').value.trim()
            };
            await DB.save('finances_ops', row);
            UI.toast(isDepot ? 'Dépôt enregistré' : 'Retrait enregistré');
            close();
            await reload();
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  async function supprimerOp(o) {
    const ok = await UI.confirm({
      title: 'Supprimer l’opération',
      message: 'Supprimer cette opération du ' + U.date(o.date) + ' ('
        + U.fmt(U.n(o.credit) || U.n(o.debit)) + ' ' + U.deviseSym(o.devise) + ') ? Le solde sera recalculé.',
      confirm: 'Supprimer',
      danger: true
    });
    if (!ok) return;
    try {
      await DB.remove('finances_ops', o.id);
      UI.toast('Opération supprimée');
      await reload();
    } catch (e) {
      UI.toast('Suppression impossible : ' + e.message, 'err', 5200);
    }
  }

  /* ---------------- Relevé : impression, PDF, partage ---------------- */

  function imprimerReleve(c) {
    const ops = opsDu(c.id);
    if (!ops.length) {
      UI.toast('Aucune opération à imprimer pour ce compte', 'err');
      return;
    }
    apercu(DOC.releveCompte(c, ops, {}), {
      title: 'RELEVÉ DE COMPTE — ' + nomCompte(c),
      subtitle: [banqueDe(c), c.numero_compte, U.fmt(solde(c.id), 2) + ' ' + U.deviseSym(c.devise)].filter(Boolean).join(' · '),
      filename: nomFichier('Releve-' + nomCompte(c), c.date_ouverture || U.today()),
      texte: texteReleve(c),
      extraFooter: `<button class="btn btn-sm" data-doc="csv"><i class="fa-solid fa-file-csv"></i> CSV</button>`,
      onMount(b, close) {
        const bc = b.querySelector('[data-doc=csv]');
        if (bc) bc.onclick = () => exportCsv(c);
        void close;
      }
    });
  }

  function texteReleve(c) {
    const s = solde(c.id);
    return [
      'RELEVÉ DE COMPTE — ' + nomCompte(c),
      banqueDe(c) ? 'Banque : ' + banqueDe(c) : '',
      c.numero_compte ? 'Compte n° ' + c.numero_compte : '',
      'Solde actuel : ' + U.fmt(s) + ' ' + U.deviseSym(c.devise),
      'Édité le ' + U.dateLong(U.today()),
      Settings.current.nom || 'SELEX GÉNÉRAL TRADING'
    ].filter(Boolean).join('\n');
  }

  function exportCsv(c) {
    const ops = opsDu(c.id).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const entetes = ['Date', 'Libelle', 'Motif', 'Mode', 'Reference', 'Debit', 'Credit', 'Solde'];
    let s = U.n(c.solde_initial);
    const lignes = ops.map(o => {
      s += U.n(o.credit) - U.n(o.debit);
      return [o.date || '', o.libelle || '', o.motif || '', o.mode || '', o.reference || '',
        U.n(o.debit) || '', U.n(o.credit) || '', s];
    });
    const csv = [entetes].concat(lignes)
      .map(r => r.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(';'))
      .join('\n');
    U.download(nomFichier('Releve-' + nomCompte(c), U.today()).replace('.pdf', '.csv'),
      '\ufeff' + csv, 'text/csv;charset=utf-8');
    UI.toast('Relevé exporté en CSV');
  }

  void Partage;

  init();
})();
