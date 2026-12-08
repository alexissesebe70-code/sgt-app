/* =========================================================
   SELEX — Module Comptabilité
   Entrées / sorties de caisse, solde, journal, graphiques
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, Settings } = window.SELEX;
  const Banque = window.SELEX.Banque;

  const CATEGORIES_SORTIE = ['Achat marchandises', 'Fret', 'Douane & taxes', 'Transport', 'Salaires', 'Loyer & charges', 'Carburant', 'Frais bancaires', 'Autres dépenses'];
  const CATEGORIES_ENTREE = ['Vente marchandises', 'Vente véhicule', 'Encaissement facture', 'Acompte client', 'Autres recettes'];

  const state = { tx: [], page: null, q: '', type: '', cat: '', mois: '', chart: null, flash: '' };

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'comptabilite',
      title: 'Journal des opérations',
      subtitle: 'Comptabilité directe — entrées, sorties, solde et historique',
      actions: `
        <button class="btn btn-sm" id="btnCsv"><i class="fa-solid fa-file-csv"></i> CSV</button>
        <button class="btn btn-sm" id="btnPdf"><i class="fa-solid fa-file-pdf"></i> Journal PDF</button>
        <button class="btn btn-sm" id="btnOut"><i class="fa-solid fa-arrow-up"></i> Sortie</button>
        <button class="btn btn-gold btn-sm" id="btnIn"><i class="fa-solid fa-arrow-down"></i> Entrée</button>`
    });
    document.getElementById('btnIn').onclick = () => editer(null, 'entree');
    document.getElementById('btnOut').onclick = () => editer(null, 'sortie');
    document.getElementById('btnCsv').onclick = exportCsv;
    document.getElementById('btnPdf').onclick = ouvrirJournal;
    await reload();
  }

  async function reload() {
    const p = state.page;
    if (!state.tx.length) p.innerHTML = UI.loading('Chargement de la trésorerie…');
    try {
      state.tx = await DB.all('transactions');
      render();
    } catch (e) {
      console.error(e);
      p.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  /* Ordre de passage en caisse : date croissante, puis ordre stable dans la journée */
  function chrono(a, b) {
    const d = String(a.date || '').localeCompare(String(b.date || ''));
    if (d !== 0) return d;
    return String(a.id || '').localeCompare(String(b.id || ''));
  }

  /* Solde général cumulé : pour chaque opération, le solde APRÈS elle (entrées − sorties).
     Calculé sur toutes les opérations, les filtres n'affectent donc pas la valeur du solde. */
  function soldesParOperation() {
    const map = new Map();
    let cumul = 0;
    state.tx.slice().sort(chrono).forEach(t => {
      cumul += t.type === 'entree' ? U.n(t.montant) : -U.n(t.montant);
      map.set(String(t.id), cumul);
    });
    return map;
  }

  /* Solde général courant, en excluant éventuellement l'opération en cours de modification */
  function soldeActuel(excludeId) {
    return state.tx.reduce((s, t) => {
      if (excludeId && String(t.id) === String(excludeId)) return s;
      return s + (t.type === 'entree' ? U.n(t.montant) : -U.n(t.montant));
    }, 0);
  }

  /* Une opération passe-t-elle les filtres actifs du journal ? */
  function correspondFiltres(t) {
    const q = state.q.toLowerCase();
    if (state.type && t.type !== state.type) return false;
    if (state.cat && t.categorie !== state.cat) return false;
    if (state.mois && String(t.date || '').slice(0, 7) !== state.mois) return false;
    return !q || [t.libelle, t.categorie, t.reference, t.note, t.mode, t.banque].some(v => String(v || '').toLowerCase().includes(q));
  }

  function rowsFiltrees() {
    return state.tx.filter(correspondFiltres).sort((a, b) => -chrono(a, b));
  }

  /* Amène le bloc « Historique des opérations » à l'écran (ligne visée ou tête du bloc) */
  function allerHistorique(cible) {
    const bloc = document.getElementById('blocHistorique');
    if (!bloc) return;
    const y = (cible || bloc).getBoundingClientRect().top + window.pageYOffset - 74;
    try { window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); }
    catch (e) { window.scrollTo(0, Math.max(0, y)); }
  }

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const entrees = state.tx.filter(t => t.type === 'entree');
    const sorties = state.tx.filter(t => t.type === 'sortie');
    const totE = entrees.reduce((s, t) => s + U.n(t.montant), 0);
    const totS = sorties.reduce((s, t) => s + U.n(t.montant), 0);
    const solde = totE - totS;
    const m = U.today().slice(0, 7);
    const eM = entrees.filter(t => String(t.date || '').slice(0, 7) === m).reduce((s, t) => s + U.n(t.montant), 0);
    const sM = sorties.filter(t => String(t.date || '').slice(0, 7) === m).reduce((s, t) => s + U.n(t.montant), 0);

    const rows = rowsFiltrees();
    const soldes = soldesParOperation();
    const filtreActif = !!(state.q || state.type || state.cat || state.mois);
    const cats = Array.from(new Set([...CATEGORIES_ENTREE, ...CATEGORIES_SORTIE, ...state.tx.map(t => t.categorie).filter(Boolean)])).sort();
    const moisDispo = Array.from(new Set(state.tx.map(t => String(t.date || '').slice(0, 7)).filter(Boolean))).sort().reverse();

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-vault"></i></div>
          <div class="kpi-label">Solde actuel</div></div>
          <div class="kpi-value" style="color:${solde >= 0 ? '#12203a' : '#b0242d'}">${U.fmt(solde)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Cumul depuis l’ouverture</div></div>
        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-arrow-down"></i></div>
          <div class="kpi-label">Total entrées</div></div>
          <div class="kpi-value">${U.fmt(totE)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${entrees.length} opération${entrees.length > 1 ? 's' : ''} · ${U.fmt(eM, 0)} ce mois</div></div>
        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-arrow-up"></i></div>
          <div class="kpi-label">Total sorties</div></div>
          <div class="kpi-value">${U.fmt(totS)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${sorties.length} opération${sorties.length > 1 ? 's' : ''} · ${U.fmt(sM, 0)} ce mois</div></div>
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-scale-balanced"></i></div>
          <div class="kpi-label">Résultat du mois</div></div>
          <div class="kpi-value" style="color:${eM - sM >= 0 ? '#0f7a52' : '#b0242d'}">${U.fmt(eM - sM)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Entrées ${U.fmt(eM, 0)} − sorties ${U.fmt(sM, 0)}</div></div>
      </div>

      <div class="grid grid-2-1" style="margin-bottom:16px">
        <div class="card">
          <div class="card-head"><div class="card-title">Évolution mensuelle<small>Entrées et sorties de caisse</small></div>
            <div class="spacer"></div>
            <div class="legend"><span><i style="background:#0f7a52"></i>Entrées</span><span><i style="background:#b0242d"></i>Sorties</span></div></div>
          <div class="card-body"><div class="chart-box"><canvas id="chartFlux"></canvas></div></div>
        </div>
        <div class="card">
          <div class="card-head"><div class="card-title">Dépenses par catégorie</div></div>
          <div class="card-body"><div class="chart-box"><canvas id="chartCat"></canvas></div></div>
        </div>
      </div>

      <div class="card" id="blocHistorique">
        <div class="card-head">
          <div class="card-title">Historique des opérations
            <small>${rows.length} opération${rows.length > 1 ? 's' : ''} — de la plus récente à la plus ancienne, avec le solde après chacune</small></div>
          <div class="spacer"></div>
          ${filtreActif ? '<button class="btn btn-sm" id="btnResetFiltres"><i class="fa-solid fa-filter-circle-xmark"></i> Effacer les filtres</button>' : ''}
        </div>
        <div class="card-body" style="padding:14px 16px 0">
          <div class="filter-bar" style="margin-bottom:14px">
            <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
              <input type="search" id="q" placeholder="Rechercher un libellé, une référence…" value="${U.esc(state.q)}"></div>
            <select id="fType">
              <option value="">Entrées & sorties</option>
              <option value="entree"${state.type === 'entree' ? ' selected' : ''}>Entrées uniquement</option>
              <option value="sortie"${state.type === 'sortie' ? ' selected' : ''}>Sorties uniquement</option>
            </select>
            <select id="fCat"><option value="">Toutes catégories</option>
              ${cats.map(c => `<option${state.cat === c ? ' selected' : ''}>${U.esc(c)}</option>`).join('')}</select>
            <select id="fMois"><option value="">Tous les mois</option>
              ${moisDispo.map(x => `<option value="${x}"${state.mois === x ? ' selected' : ''}>${new Date(x + '-02').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</option>`).join('')}</select>
          </div>
        </div>
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Mode</th><th class="num">Entrée</th><th class="num">Sortie</th><th class="num">Solde après opération</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>${rows.map(t => {
            const s = soldes.has(String(t.id)) ? soldes.get(String(t.id)) : 0;
            return `
            <tr data-id="${U.esc(t.id)}">
              <td class="nowrap">${U.date(t.date)}</td>
              <td><div class="cell-title">${U.esc(t.libelle || '—')}</div>
                ${t.note ? `<div class="cell-sub cell-motif"><i class="fa-solid fa-quote-left"></i> ${U.esc(t.note)}</div>` : ''}
                ${t.reference ? `<div class="cell-sub">Réf. ${U.esc(t.reference)}</div>` : ''}</td>
              <td class="cell-m"><span class="chip plain">${U.esc(t.categorie || '—')}</span></td>
              <td class="cell-m small muted">${String(t.mode || '') === 'Banque' && String(t.banque || '').trim()
                ? `<span class="bk-ligne">${Banque.badge(t.banque, 'sm')}<span class="bk-nom ${banqueManquante(t) ? 'mode-warn' : ''}">${U.esc(String(t.banque).trim())}</span></span>`
                : `<i class="fa-solid ${iconeMode(t.mode)}" style="opacity:.6;margin-right:5px"></i><span class="${banqueManquante(t) ? 'mode-warn' : ''}">${U.esc(libelleMode(t))}</span>`}</td>
              <td class="num" style="color:#0f7a52;font-weight:700">${t.type === 'entree' ? U.fmt(t.montant) : ''}</td>
              <td class="num" style="color:#b0242d;font-weight:700">${t.type === 'sortie' ? U.fmt(t.montant) : ''}</td>
              <td class="num solde-cell" style="color:${s >= 0 ? '#12203a' : '#b0242d'}"><span class="solde-lab">Solde </span>${U.fmt(s)}</td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}
              <tr class="total-row">
                <td colspan="4" style="font-weight:800">TOTAL (${rows.length})</td>
                <td class="num" style="font-weight:800;color:#0f7a52">${U.fmt(rows.filter(t => t.type === 'entree').reduce((s, t) => s + U.n(t.montant), 0))}</td>
                <td class="num" style="font-weight:800;color:#b0242d">${U.fmt(rows.filter(t => t.type === 'sortie').reduce((s, t) => s + U.n(t.montant), 0))}</td>
                <td class="num" style="font-weight:800;color:${solde >= 0 ? '#12203a' : '#b0242d'}">${U.fmt(solde)}</td>
                <td></td>
              </tr>
          </tbody></table></div>
          <div class="journal-note">
            <i class="fa-solid fa-vault"></i>
            <span><strong>Solde général : ${U.money(solde, dev)}</strong> — entrées ${U.money(totE, dev)} − sorties ${U.money(totS, dev)}${filtreActif ? '. Le solde de chaque ligne reste calculé sur l’ensemble des opérations, même lorsque le journal est filtré.' : '.'}</span>
          </div>` : `<div class="card-body">${UI.empty('Aucune opération' + (filtreActif ? ' pour ces filtres' : ''),
            filtreActif ? 'Aucune opération ne correspond aux filtres choisis. Effacez-les pour revoir tout l’historique.' : 'Enregistrez vos entrées (ventes, encaissements) et sorties (achats, fret, douane, salaires) : elles apparaîtront ici, en bas de page.',
            filtreActif ? '<button class="btn btn-sm" id="btnResetFiltres2"><i class="fa-solid fa-filter-circle-xmark"></i> Effacer les filtres</button>'
              : '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnIn\').click()"><i class="fa-solid fa-plus"></i> Nouvelle opération</button>')}</div>`}
      </div>`;

    /* Chart 12 mois */
    if (window.Chart) {
      Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
      Chart.defaults.font.size = 11;
      Chart.defaults.color = '#6b7c93';
      const now = new Date();
      const labels = [], e = [], s = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toISOString().slice(0, 7);
        labels.push(d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }));
        e.push(entrees.filter(t => String(t.date || '').slice(0, 7) === key).reduce((a, t) => a + U.n(t.montant), 0));
        s.push(sorties.filter(t => String(t.date || '').slice(0, 7) === key).reduce((a, t) => a + U.n(t.montant), 0));
      }
      const c1 = document.getElementById('chartFlux');
      if (c1) new Chart(c1, {
        type: 'line',
        data: {
          labels,
          datasets: [
            { label: 'Entrées', data: e, borderColor: '#0f7a52', backgroundColor: 'rgba(15,122,82,.10)', fill: true, tension: .35, pointRadius: 2.5, borderWidth: 2 },
            { label: 'Sorties', data: s, borderColor: '#b0242d', backgroundColor: 'rgba(176,36,45,.08)', fill: true, tension: .35, pointRadius: 2.5, borderWidth: 2 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: c => ' ' + c.dataset.label + ' : ' + U.fmt(c.raw, 0) + ' ' + U.deviseSym(dev) } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 6 } },
            y: { beginAtZero: true, border: { display: false }, grid: { color: '#eef2f7' }, ticks: { callback: v => U.fmt(v, 0) } }
          }
        }
      });

      const parCat = {};
      sorties.forEach(t => { const k = t.categorie || 'Autres'; parCat[k] = (parCat[k] || 0) + U.n(t.montant); });
      const cl = Object.keys(parCat).sort((a, b) => parCat[b] - parCat[a]).slice(0, 7);
      const c2 = document.getElementById('chartCat');
      if (c2) new Chart(c2, {
        type: 'polarArea',
        data: {
          labels: cl.length ? cl : ['Aucune sortie'],
          datasets: [{
            data: cl.length ? cl.map(k => parCat[k]) : [1],
            backgroundColor: ['rgba(18,32,58,.85)', 'rgba(29,95,168,.8)', 'rgba(200,162,74,.85)', 'rgba(176,36,45,.75)', 'rgba(15,122,82,.75)', 'rgba(139,154,176,.8)', 'rgba(169,116,10,.75)'],
            borderWidth: 1, borderColor: '#fff'
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: 'rectRounded', padding: 10, font: { size: 10 } } },
            tooltip: { callbacks: { label: c => ' ' + c.label + ' : ' + U.fmt(c.raw, 0) + ' ' + U.deviseSym(dev) } }
          },
          scales: { r: { ticks: { display: false }, grid: { color: '#eef2f7' } } }
        }
      });
    }

    /* Filtres */
    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => { state.q = e.target.value; render(); const n = state.page.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 280);
    p.querySelector('#fType').onchange = e => { state.type = e.target.value; render(); };
    p.querySelector('#fCat').onchange = e => { state.cat = e.target.value; render(); };
    p.querySelector('#fMois').onchange = e => { state.mois = e.target.value; render(); };

    /* Effacer les filtres : on revient à l'historique complet */
    const reset = () => { state.q = ''; state.type = ''; state.cat = ''; state.mois = ''; render(); allerHistorique(); };
    const bR1 = p.querySelector('#btnResetFiltres');
    const bR2 = p.querySelector('#btnResetFiltres2');
    if (bR1) bR1.onclick = reset;
    if (bR2) bR2.onclick = reset;

    /* Opération qui vient d'être enregistrée : ligne mise en évidence + historique amené à l'écran */
    if (state.flash) {
      const idFlash = String(state.flash);
      let cible = null;
      p.querySelectorAll('tbody tr[data-id]').forEach(tr => {
        if (tr.dataset.id === idFlash) { tr.classList.add('row-flash'); cible = tr; }
      });
      if (cible) {
        setTimeout(() => allerHistorique(cible), 60);
        setTimeout(() => { const c = p.querySelector('.row-flash'); if (c) c.classList.remove('row-flash'); }, 4200);
      }
      state.flash = '';
    }

    p.querySelectorAll('tbody tr[data-id]').forEach(tr => {
      const t = state.tx.find(x => String(x.id) === tr.dataset.id);
      if (!t) return;
      tr.querySelectorAll('[data-a]').forEach(b => b.onclick = async (ev) => {
        ev.stopPropagation();
        if (b.dataset.a === 'edit') editer(t);
        if (b.dataset.a === 'del') {
          const ok = await UI.confirm({ title: 'Supprimer l’opération', message: `« ${t.libelle} » — ${U.money(t.montant, t.devise)}. Confirmer la suppression ?`, confirm: 'Supprimer', danger: true });
          if (!ok) return;
          try { await DB.remove('transactions', t.id); UI.toast('Opération supprimée'); reload(); }
          catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
        }
      });
    });
  }

  /* ---- Banques & microfinance : liste de saisie rapide (référentiel commun) ---- */
  const BANQUES = (window.SELEX.BANQUES || []);

  function optionsBanques(valeur) {
    const groupes = [
      { type: 'Banque', label: 'Banques' },
      { type: 'Microfinance', label: 'Institutions de microfinance' }
    ];
    const courante = String(valeur || '').trim();
    const connue = BANQUES.some(b => b.nom === courante);
    /* Valeur héritée ou saisie libre : on l'ajoute pour ne rien perdre */
    const extra = courante && !connue
      ? `<option value="${U.esc(courante)}" selected>${U.esc(courante)}</option>` : '';
    const vide = !courante ? '<option value="">— Choisir la banque —</option>' : '';
    const groups = groupes.map(g => {
      const items = BANQUES.filter(b => b.type === g.type);
      if (!items.length) return '';
      return `<optgroup label="${g.label}">` + items.map(b =>
        `<option value="${U.esc(b.nom)}"${b.nom === courante ? ' selected' : ''}>${b.sigle ? U.esc(b.sigle) + ' — ' : ''}${U.esc(b.nom)}</option>`
      ).join('') + '</optgroup>';
    }).join('');
    return vide + extra + groups;
  }

  /* Aperçu de l'écusson affiché sous le choix de la banque */
  function pastilleBanque(valeur) {
    const v = String(valeur || '').trim();
    return v ? Banque.badge(v, 'md') : '';
  }

  function estAutreBanque(v) {
    return /^Autre (banque|microfinance)/.test(String(v || ''));
  }

  /* Libellé du mode affiché dans le journal : « Banque : EQUITY BCDC » */
  function libelleMode(t) {
    const mode = String(t.mode || '').trim();
    const banque = String(t.banque || '').trim();
    if (mode === 'Banque') return banque ? 'Banque : ' + banque : 'Banque : à préciser';
    return mode || '—';
  }

  /* Opération bancaire enregistrée avant l'ajout du champ : le nom manque */
  function banqueManquante(t) {
    return String(t.mode || '').trim() === 'Banque' && !String(t.banque || '').trim();
  }

  function iconeMode(mode) {
    return {
      'Banque': 'fa-building-columns',
      'Espèces': 'fa-money-bill-wave',
      'Mobile Money': 'fa-mobile-screen-button',
      'Chèque': 'fa-money-check',
      'Autre': 'fa-ellipsis'
    }[mode] || 'fa-wallet';
  }

  function editer(t, type) {
    const isNew = !t;
    const tx = Object.assign({ type: type || 'entree', date: U.today(), devise: Settings.current.devise || 'USD', mode: 'Espèces' }, t || {});
    const cats = tx.type === 'entree' ? CATEGORIES_ENTREE : CATEGORIES_SORTIE;

    UI.modal({
      size: 'md',
      title: isNew ? (tx.type === 'entree' ? 'Nouvelle entrée de caisse' : 'Nouvelle sortie de caisse') : 'Modifier l’opération',
      body: `
        <div class="form-grid">
          <div class="field"><label>Type d’opération</label>
            <select id="t_type">
              <option value="entree"${tx.type === 'entree' ? ' selected' : ''}>Entrée (recette, encaissement)</option>
              <option value="sortie"${tx.type === 'sortie' ? ' selected' : ''}>Sortie (dépense, achat)</option>
            </select></div>
          <div class="field"><label>Date</label><input type="date" id="t_date" value="${U.esc(tx.date || U.today())}"></div>
          <div class="field span-2"><label>Libellé <span class="req">*</span></label>
            <input type="text" id="t_lib" value="${U.esc(tx.libelle || '')}" placeholder="Ex. Achat de 40 climatiseurs — fournisseur Dubaï"></div>
          <div class="field"><label>Catégorie</label>
            <select id="t_cat">${cats.map(c => `<option${tx.categorie === c ? ' selected' : ''}>${U.esc(c)}</option>`).join('')}</select></div>
          <div class="field"><label>Montant <span class="req">*</span></label>
            <input type="number" step="any" min="0" id="t_montant" value="${tx.montant ? U.n(tx.montant) : ''}" placeholder="0.00"></div>
          <div class="field"><label>Devise</label>
            <select id="t_dev">
              <option value="USD"${tx.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${tx.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${tx.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field"><label>Mode</label>
            <select id="t_mode">${window.SELEX.MODES.map(x => `<option${tx.mode === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
          <div class="field" id="t_banque_field"><label>Banque / microfinance <span class="req" id="t_banque_req">*</span></label>
            <select id="t_banque"></select>
            <input type="text" id="t_banque_libre" placeholder="Nom de la banque" style="margin-top:6px;display:none">
            <div id="t_banque_apercu" style="margin-top:8px;display:none"></div>
            <span class="hint">Obligatoire lorsque le mode est « Banque ». Le nom choisi apparaît ensuite dans le journal.</span></div>
          <div class="field span-2"><label>Référence (bordereau, n° pièce)</label><input type="text" id="t_ref" value="${U.esc(tx.reference || '')}"></div>
          <div class="field span-2"><label>Note</label><textarea id="t_note">${U.esc(tx.note || '')}</textarea></div>
          <div class="span-2">
            <div class="solde-preview">
              <div class="solde-ligne"><span>Solde général avant cette opération</span><strong id="t_solde_avant">—</strong></div>
              <div class="solde-ligne total"><span>Solde général après cette opération</span><strong id="t_solde_apres">—</strong></div>
            </div>
          </div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        const catSel = b.querySelector('#t_cat');
        const typeSel = b.querySelector('#t_type');
        const montantEl = b.querySelector('#t_montant');
        const modeSel = b.querySelector('#t_mode');
        const banqueField = b.querySelector('#t_banque_field');
        const banqueSel = b.querySelector('#t_banque');
        const banqueLibre = b.querySelector('#t_banque_libre');
        const dev = tx.devise || Settings.current.devise || 'USD';
        /* Solde général hors opération en cours : c'est la base du recalcul en direct */
        const base = soldeActuel(tx.id);

        /* --- Banque / microfinance --- */
        const banqueInitiale = String(tx.banque || '').trim();
        banqueSel.innerHTML = optionsBanques(banqueInitiale);
        if (estAutreBanque(banqueInitiale)) {
          banqueLibre.value = banqueInitiale.replace(/\s*\((préciser|à préciser)\)\s*$/i, '').trim();
        }

        function majBanque() {
          /* Le champ reste toujours visible : on doit pouvoir consulter et choisir sa banque.
             Si une banque est choisie et que le mode n'est pas encore « Banque », on y bascule. */
          banqueField.style.display = '';
          if (banqueSel.value && modeSel.value !== 'Banque') {
            modeSel.value = 'Banque';
          }
          banqueLibre.style.display = estAutreBanque(banqueSel.value) ? '' : 'none';
          /* L'astérisque n'apparaît que lorsque la banque est réellement exigée */
          const req = b.querySelector('#t_banque_req');
          if (req) req.style.display = modeSel.value === 'Banque' ? '' : 'none';
          majApercuBanque();
        }

        /* Écusson de la banque sélectionnée, sous la liste déroulante
           (un <select> natif ne peut pas afficher d'image dans ses options). */
        function majApercuBanque() {
          const box = b.querySelector('#t_banque_apercu');
          if (!box) return;
          const v = estAutreBanque(banqueSel.value) ? banqueLibre.value.trim() : banqueSel.value;
          if (!v) { box.style.display = 'none'; box.innerHTML = ''; return; }
          box.style.display = '';
          box.innerHTML = `<span class="bk-ligne">${pastilleBanque(v)}<span class="bk-nom">${U.esc(v)}</span></span>`;
        }

        banqueLibre.oninput = majApercuBanque;

        banqueSel.onchange = () => {
          const autre = estAutreBanque(banqueSel.value);
          banqueLibre.style.display = autre ? '' : 'none';
          if (autre) { banqueLibre.focus(); }
          if (banqueSel.value) modeSel.value = 'Banque';
          majApercuBanque();
        };
        modeSel.onchange = majBanque;
        majBanque();

        /* Valeur réellement enregistrée dans « banque » */
        function lectureBanque() {
          if (modeSel.value !== 'Banque') return '';
          const v = banqueSel.value;
          if (estAutreBanque(v)) {
            return banqueLibre.value.trim() || v.replace(/\s*\(préciser\)\s*$/i, '');
          }
          return v;
        }

        function majSolde() {
          const m = U.n(montantEl.value);
          const delta = typeSel.value === 'entree' ? m : -m;
          const avant = b.querySelector('#t_solde_avant');
          const apres = b.querySelector('#t_solde_apres');
          if (avant) avant.textContent = U.money(base, dev);
          if (apres) {
            const v = base + delta;
            apres.textContent = U.money(v, dev);
            apres.style.color = v >= 0 ? '#0f7a52' : '#b0242d';
          }
        }

        typeSel.onchange = (e) => {
          const list = e.target.value === 'entree' ? CATEGORIES_ENTREE : CATEGORIES_SORTIE;
          catSel.innerHTML = list.map(c => `<option>${U.esc(c)}</option>`).join('');
          majSolde();
        };
        montantEl.oninput = majSolde;
        majSolde();

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const lib = b.querySelector('#t_lib').value.trim();
          const montant = U.n(b.querySelector('#t_montant').value);
          if (!lib) { UI.toast('Renseignez le libellé', 'err'); return; }
          if (montant <= 0) { UI.toast('Saisissez un montant valide', 'err'); return; }
          /* Le nom de la banque est obligatoire dès que l'opération passe par une banque */
          if (modeSel.value === 'Banque' && !lectureBanque()) {
            UI.toast('Précisez le nom de la banque', 'err');
            banqueSel.classList.add('field-error');
            banqueSel.focus();
            setTimeout(() => banqueSel.classList.remove('field-error'), 2400);
            return;
          }
          const btn = e.currentTarget; btn.disabled = true;
          try {
            /* L'identifiant est calculé avant l'enregistrement : il permet de mettre
               la ligne en évidence et d'amener l'historique à l'écran juste après. */
            const idOp = tx.id || U.uid();
            const donnees = {
              id: idOp, date: b.querySelector('#t_date').value,
              type: b.querySelector('#t_type').value, categorie: catSel.value,
              libelle: lib, montant, devise: b.querySelector('#t_dev').value,
              mode: modeSel.value, banque: lectureBanque(),
              reference: b.querySelector('#t_ref').value.trim(),
              facture_id: tx.facture_id || '', note: b.querySelector('#t_note').value.trim()
            };
            await DB.save('transactions', donnees);
            /* Si un filtre actif masquait l'opération, on le neutralise pour qu'elle soit visible */
            if (!correspondFiltres(donnees)) { state.q = ''; state.type = ''; state.cat = ''; state.mois = ''; }
            state.flash = String(idOp);
            UI.toast('Opération enregistrée — voir l’historique en bas'); close(); reload();
          } catch (err) { UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000); }
          finally { btn.disabled = false; }
        };
      }
    });
  }

  function exportCsv() {
    const rows = rowsFiltrees();
    const soldes = soldesParOperation();
    const head = ['Date', 'Type', 'Categorie', 'Libelle', 'Motif', 'Montant', 'Devise', 'Mode', 'Banque', 'Reference', 'Solde apres operation'];
    const lines = [head.join(';')];
    rows.forEach(t => lines.push([t.date, t.type, t.categorie, (t.libelle || '').replace(/;/g, ','),
      (t.note || '').replace(/;/g, ','), U.n(t.montant).toFixed(2), t.devise, t.mode, t.banque || '', t.reference,
      U.n(soldes.get(String(t.id))).toFixed(2)]
      .map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')));
    U.download('journal-operations-' + U.today() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    UI.toast('Journal exporté en CSV');
  }

  /* ---- Journal des opérations : document PDF partageable ---- */
  function libellePeriode() {
    if (state.mois) {
      const d = new Date(state.mois + '-02');
      return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    }
    if (state.q || state.type || state.cat) return 'Sélection filtrée';
    return 'Toutes les opérations';
  }

  function construireJournal() {
    const soldes = soldesParOperation();
    /* Document : ordre chronologique (du plus ancien au plus récent) */
    const lignes = rowsFiltrees().slice().reverse().map(t =>
      Object.assign({}, t, { solde: U.n(soldes.get(String(t.id))) }));
    const totE = lignes.filter(t => t.type === 'entree').reduce((s, t) => s + U.n(t.montant), 0);
    const totS = lignes.filter(t => t.type === 'sortie').reduce((s, t) => s + U.n(t.montant), 0);
    const html = window.SELEX.DOC.journal({
      lignes,
      solde: state.q || state.type || state.cat || state.mois ? totE - totS : soldeActuel(),
      devise: Settings.current.devise || 'USD',
      periode: libellePeriode(),
      date: U.today(),
      numero: 'JRN-' + U.today().replace(/-/g, '')
    });
    return { html, lignes, totE, totS };
  }

  function messageJournal(j) {
    const s = Settings.current;
    const dev = s.devise || 'USD';
    const solde = j.totE - j.totS;
    return `*${s.nom}*\nJOURNAL DES OPÉRATIONS\n\nPériode : ${libellePeriode()}\nOpérations : ${j.lignes.length}\n\nEntrées : ${U.money(j.totE, dev)}\nSorties : ${U.money(j.totS, dev)}\n*Solde général : ${U.money(solde, dev)}*\n\n${s.telephone} · ${s.email1}`;
  }

  function ouvrirJournal() {
    const j = construireJournal();
    const texte = messageJournal(j);
    const filename = 'Journal-operations-' + U.today() + '.pdf';
    window.SELEX.apercu(j.html, {
      title: 'Journal des opérations',
      subtitle: libellePeriode(),
      filename,
      /* Le PDF du journal est joint via WhatsApp / e-mail */
      tel: Settings.current.telephone || '',
      email: Settings.current.email1 || '',
      texte
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
