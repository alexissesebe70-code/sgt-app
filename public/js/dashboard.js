/* =========================================================
   SELEX — Tableau de bord
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings } = window.SELEX;

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    const page = Shell.mount({
      page: 'dashboard',
      title: 'Tableau de bord',
      subtitle: 'Vue d’ensemble des activités — ' + U.dateLong(U.today()),
      actions: `
        <a class="btn btn-sm" href="comptabilite.html"><i class="fa-solid fa-scale-balanced"></i> Comptabilité</a>
        <a class="btn btn-gold btn-sm" href="factures.html?new=1"><i class="fa-solid fa-plus"></i> Nouvelle facture</a>`
    });
    page.innerHTML = UI.loading('Chargement des données…');

    try {
      const [factures, paiements, vehicules, clients, transactions, livraisons, visas] = await Promise.all([
        DB.all('factures'), DB.all('paiements'), DB.all('vehicules'),
        DB.all('clients'), DB.all('transactions'), DB.all('livraisons'), DB.all('visas')
      ]);
      render(page, { factures, paiements, vehicules, clients, transactions, livraisons, visas });
    } catch (e) {
      console.error(e);
      page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>Impossible de charger les données.</strong><br>${U.esc(e.message)}<br>
        <span class="small">Vérifiez la connexion puis rechargez la page.</span></div></div>`;
    }
  }

  function render(page, d) {
    const dev = Settings.current.devise || 'USD';
    const now = new Date();
    const moisCourant = now.toISOString().slice(0, 7);

    /* --- Trésorerie --- */
    const entrees = d.transactions.filter(t => t.type === 'entree');
    const sorties = d.transactions.filter(t => t.type === 'sortie');
    const totalEntrees = entrees.reduce((s, t) => s + U.n(t.montant), 0);
    const totalSorties = sorties.reduce((s, t) => s + U.n(t.montant), 0);
    const solde = totalEntrees - totalSorties;

    const inMonth = (t, m) => String(t.date || '').slice(0, 7) === m;
    const eMois = entrees.filter(t => inMonth(t, moisCourant)).reduce((s, t) => s + U.n(t.montant), 0);
    const sMois = sorties.filter(t => inMonth(t, moisCourant)).reduce((s, t) => s + U.n(t.montant), 0);

    /* --- Visas (dossiers suivis à part des ventes) --- */
    const visas = Array.isArray(d.visas) ? d.visas : [];
    const visasEnCours = visas.filter(v => v.statut === 'Nouvelle demande' || v.statut === 'En attente');
    const visasObtenus = visas.filter(v => v.statut === 'Obtenu').length;
    const visasAttente = visas.filter(v => v.statut === 'En attente').length;
    const zoneVisa = ['Dubaï', 'Chine', 'Turquie', 'RSA', 'Europe', 'Canada', 'Autres']
      .map(z => ({ z, n: visas.filter(v => v.destination === z).length }))
      .filter(x => x.n > 0);

    /* --- Véhicules livrés : candidats à l'acte de vente --- */
    const vehVendus = d.vehicules.filter(v => v.statut === 'Livré' && !BIZ.estCotation(v));

    /* --- Créances (factures non soldées) --- */
    let creancesTotal = 0, creancesNb = 0;
    const creances = [];
    d.factures.filter(f => f.type !== 'proforma' && f.statut !== 'annulee').forEach(f => {
      const c = BIZ.compute(f);
      const paye = BIZ.paidFor(d.paiements, f.id);
      const reste = Math.max(0, c.net - paye);
      if (reste > 0.01) {
        creancesTotal += reste; creancesNb++;
        creances.push({ f, reste, paye });
      }
    });

    /* --- Dossiers véhicules --- */
    /* Une cotation n'est pas encore une commande : elle ne pèse ni dans la
       valeur du carnet ni dans l'encours client. */
    let attenduVeh = 0, encaisseVeh = 0;
    d.vehicules.filter(v => v.statut !== 'Annulé' && !BIZ.estCotation(v)).forEach(v => {
      const total = BIZ.vehiculeTotal(v);
      const paye = BIZ.encaisseVehicule(d.factures, d.paiements, v);
      attenduVeh += total; encaisseVeh += paye;
    });

    const resa = [
      { route: 'factures.html', n: d.factures.filter(f => f.type === 'proforma').length, l: 'Proformas', i: 'fa-file-lines' },
      { route: 'factures.html', n: d.factures.filter(f => f.type === 'acompte').length, l: 'Factures d’acompte', i: 'fa-money-bill-wave' },
      { route: 'factures.html', n: d.factures.filter(f => f.type === 'finale').length, l: 'Factures finales', i: 'fa-file-signature' },
      { route: 'livraisons.html', n: d.livraisons.length, l: 'Bons de livraison', i: 'fa-truck-fast' }
    ];

    /* --- Graphique 12 derniers mois --- */
    const moisLabels = [], moisE = [], moisS = [];
    for (let i = 11; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = dt.toISOString().slice(0, 7);
      moisLabels.push(dt.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }));
      moisE.push(entrees.filter(t => inMonth(t, key)).reduce((s, t) => s + U.n(t.montant), 0));
      moisS.push(sorties.filter(t => inMonth(t, key)).reduce((s, t) => s + U.n(t.montant), 0));
    }

    /* --- Répartition catégories dépenses --- */
    const parCat = {};
    sorties.forEach(t => { const k = t.categorie || 'Autres'; parCat[k] = (parCat[k] || 0) + U.n(t.montant); });
    const catLabels = Object.keys(parCat).sort((a, b) => parCat[b] - parCat[a]).slice(0, 6);
    const catVals = catLabels.map(k => parCat[k]);

    /* --- Activité récente --- */
    const activite = [
      ...d.factures.map(f => ({ date: f.date, icon: 'fa-file-invoice-dollar', title: (window.SELEX.TITRES[f.type] || 'Facture') + ' ' + f.numero, sub: f.client_nom || '—', val: BIZ.compute(f).net, dev: f.devise, href: 'factures.html?id=' + encodeURIComponent(f.id) })),
      ...d.vehicules.map(v => ({ date: v.date, icon: BIZ.estCotation(v) ? 'fa-file-signature' : 'fa-car-side', title: (BIZ.estCotation(v) ? 'Cotation ' : 'Bon de commande ') + BIZ.numeroVehicule(v), sub: (v.marque || '') + ' ' + (v.modele || '') + ' — ' + v.client_nom, val: BIZ.vehiculeTotal(v), dev: v.devise, href: 'vehicules.html?id=' + encodeURIComponent(v.id) })),
      ...d.livraisons.map(l => ({ date: l.date, icon: 'fa-truck-fast', title: 'Bon de livraison ' + l.numero, sub: l.client_nom || '—', val: null, href: 'livraisons.html?id=' + encodeURIComponent(l.id) }))
    ].filter(a => a.date).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 7);

    /* --- Véhicules en cours --- */
    const vehEnCours = d.vehicules.filter(v => ['Commande', 'En transit', 'Arrivé', 'Dédouané'].includes(v.statut)).slice(0, 4);

    page.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-gold">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-vault"></i></div><div class="kpi-label">Solde de caisse</div></div>
          <div class="kpi-value">${U.fmt(solde)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Entrées ${U.fmt(totalEntrees, 0)} · Sorties ${U.fmt(totalSorties, 0)}</div>
        </div>
        <div class="kpi k-blue">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-arrow-trend-up"></i></div><div class="kpi-label">Encaissé ce mois</div></div>
          <div class="kpi-value">${U.fmt(eMois)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Sorties du mois ${U.fmt(sMois, 0)} ${U.deviseSym(dev)}</div>
        </div>
        <div class="kpi k-red">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div><div class="kpi-label">Créances clients</div></div>
          <div class="kpi-value">${U.fmt(creancesTotal)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${creancesNb} facture${creancesNb > 1 ? 's' : ''} non soldée${creancesNb > 1 ? 's' : ''}</div>
        </div>
        <div class="kpi k-green">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-car-side"></i></div><div class="kpi-label">Dossiers véhicules</div></div>
          <div class="kpi-value">${U.fmt(encaisseVeh)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">sur ${U.fmt(attenduVeh, 0)} ${U.deviseSym(dev)} attendus · ${d.vehicules.length} dossiers</div>
        </div>
      </div>

      <div class="grid grid-2-1" style="margin-bottom:16px">
        <div class="card">
          <div class="card-head">
            <div class="card-title">Évolution de la trésorerie<small>12 derniers mois — entrées et sorties</small></div>
            <div class="spacer"></div>
            <div class="legend"><span><i style="background:#1d5fa8"></i>Entrées</span><span><i style="background:#c8a24a"></i>Sorties</span></div>
          </div>
          <div class="card-body"><div class="chart-box"><canvas id="chartTre"></canvas></div></div>
        </div>

        <div class="stack">
          <div class="card">
            <div class="card-head"><div class="card-title">Répartition des dépenses</div></div>
            <div class="card-body">
              ${catLabels.length ? '<div class="chart-box sm"><canvas id="chartCat"></canvas></div>' : UI.empty('Aucune dépense', 'Enregistrez des sorties pour voir la répartition.')}
            </div>
          </div>
        </div>
      </div>

      <div class="grid grid-2" style="margin-bottom:16px">
        <div class="card">
          <div class="card-head">
            <div class="card-title">Documents émis<small>Répartition par type</small></div>
            <div class="spacer"></div>
            <a class="btn btn-xs" href="factures.html">Tout voir</a>
          </div>
          <div class="card-body">
            <div class="grid grid-2" style="gap:10px">
              ${resa.map(r => `
                <a href="${r.route}" class="chip" style="justify-content:flex-start;padding:11px 12px;border-radius:11px;gap:10px">
                  <span class="mini-ic" style="flex:0 0 30px;width:30px;height:30px"><i class="fa-solid ${r.i}"></i></span>
                  <span style="flex:1"><span style="display:block;font-size:19px;font-weight:800;line-height:1.1">${r.n}</span>
                  <span class="small muted" style="font-weight:500">${r.l}</span></span>
                </a>`).join('')}
            </div>
            ${creances.length ? `
              <div class="section-label" style="margin-top:16px">À relancer</div>
              <div class="mini-list">
                ${creances.sort((a, b) => b.reste - a.reste).slice(0, 4).map(x => `
                  <div class="mini-item">
                    <div class="mini-ic"><i class="fa-solid fa-file-invoice"></i></div>
                    <div class="mini-main">
                      <div class="mini-title">${U.esc(x.f.numero)} · ${U.esc(x.f.client_nom || '—')}</div>
                      <div class="mini-sub">Reste à payer · ${U.date(x.f.date)}</div>
                    </div>
                    <div class="mini-val" style="color:#b0242d">${U.fmt(x.reste, 0)} ${U.deviseSym(x.f.devise || dev)}</div>
                  </div>`).join('')}
              </div>` : ''}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div class="card-title">Activité récente</div>
            <div class="spacer"></div>
            <a class="btn btn-xs btn-gold" href="factures.html?new=1"><i class="fa-solid fa-plus"></i> Créer</a>
          </div>
          <div class="card-body">
            ${activite.length ? `<div class="mini-list">${activite.map(a => `
              <a class="mini-item" href="${a.href}">
                <div class="mini-ic"><i class="fa-solid ${a.icon}"></i></div>
                <div class="mini-main">
                  <div class="mini-title">${U.esc(a.title)}</div>
                  <div class="mini-sub">${U.esc(a.sub)}</div>
                </div>
                <div style="text-align:right">
                  ${a.val != null ? `<div class="mini-val">${U.fmt(a.val, 0)} ${U.deviseSym(a.dev || dev)}</div>` : ''}
                  <div class="mini-sub">${U.date(a.date)}</div>
                </div>
              </a>`).join('')}</div>` : UI.empty('Aucune activité', 'Créez votre première facture pour démarrer.', '<a class="btn btn-primary btn-sm" href="factures.html?new=1"><i class="fa-solid fa-plus"></i> Nouvelle facture</a>')}
          </div>
        </div>
      </div>

      <div class="grid grid-2" style="margin-bottom:16px">
        <div class="card">
          <div class="card-head">
            <div class="card-title">Gestion des visas<small>Dubaï · Chine · Turquie · RSA · Europe · Canada · Autres</small></div>
            <div class="spacer"></div>
            <a class="btn btn-xs btn-gold" href="visas.html"><i class="fa-solid fa-passport"></i> Ouvrir</a>
          </div>
          <div class="card-body">
            ${visas.length ? `
              <div class="grid grid-2" style="gap:10px;margin-bottom:12px">
                <div class="fieldset" style="padding:11px 13px">
                  <div class="kpi-label">Dossiers en cours</div>
                  <div style="font-size:20px;font-weight:800">${visasEnCours.length}</div>
                  <div class="cell-sub">${visasAttente} en attente de décision</div>
                </div>
                <div class="fieldset" style="padding:11px 13px">
                  <div class="kpi-label">Visas obtenus</div>
                  <div style="font-size:20px;font-weight:800;color:#0f7a52">${visasObtenus}</div>
                  <div class="cell-sub">sur ${visas.length} demande(s)</div>
                </div>
              </div>
              <div class="section-label">Répartition par destination</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px">
                ${zoneVisa.map(x => `<a class="chip plain" href="visas.html"><i class="fa-solid fa-location-dot"></i> ${U.esc(x.z)} <strong style="margin-left:2px">${x.n}</strong></a>`).join('')}
              </div>
              <div class="section-label" style="margin-top:14px">Dernières demandes</div>
              <div class="mini-list scroll-y">
                ${visas.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 4).map(v => `
                  <a class="mini-item" href="visas.html?id=${encodeURIComponent(v.id)}">
                    <div class="mini-ic"><i class="fa-solid fa-passport"></i></div>
                    <div class="mini-main">
                      <div class="mini-title">${U.esc(v.demandeur_nom || '—')}</div>
                      <div class="mini-sub">${U.esc(v.numero || '')} · ${U.esc(v.destination || '—')}</div>
                    </div>
                    <span class="badge ${v.statut === 'Obtenu' ? 'b-obtenu' : v.statut === 'Refusé' ? 'b-refuse' : v.statut === 'En attente' ? 'b-attente' : 'b-nouvelle'}">${U.esc(v.statut || 'Nouvelle demande')}</span>
                  </a>`).join('')}
              </div>` : UI.empty('Aucune demande de visa',
                'Enregistrez les demandeurs, leurs coordonnées et le suivi de leur dossier — rapport et facture imprimables.',
                '<a class="btn btn-primary btn-sm" href="visas.html"><i class="fa-solid fa-passport"></i> Gestion des visas</a>')}
          </div>
        </div>

        <div class="card">
          <div class="card-head">
            <div class="card-title">Actes de vente<small>Véhicules vendus par SELEX GÉNÉRAL TRADING</small></div>
            <div class="spacer"></div>
            <a class="btn btn-xs" href="actes.html"><i class="fa-solid fa-file-contract"></i> Ouvrir</a>
          </div>
          <div class="card-body">
            ${vehVendus.length ? `
              <div class="mini-list">
                ${vehVendus.slice(0, 4).map(v => `
                  <a class="mini-item" href="actes.html?vehicule=${encodeURIComponent(v.id)}">
                    <div class="mini-ic" style="background:var(--green-bg);color:var(--green)"><i class="fa-solid fa-car-side"></i></div>
                    <div class="mini-main">
                      <div class="mini-title">${U.esc([v.marque, v.modele, v.annee].filter(Boolean).join(' '))}</div>
                      <div class="mini-sub">${U.esc(v.client_nom || '—')} · ${U.esc(BIZ.numeroVehicule(v))}</div>
                    </div>
                    <div class="mini-val">${U.fmt(BIZ.vehiculeTotal(v), 0)} ${U.deviseSym(v.devise || dev)}</div>
                  </a>`).join('')}
              </div>` : UI.empty('Aucun véhicule livré',
                'Les actes de vente se génèrent depuis les dossiers automobiles livrés.',
                '<a class="btn btn-primary btn-sm" href="vehicules.html"><i class="fa-solid fa-car"></i> Ouvrir l’automobile</a>')}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div class="card-title">Importations de véhicules en cours<small>Suivi des dossiers automobile</small></div>
          <div class="spacer"></div>
          <a class="btn btn-xs" href="vehicules.html">Gérer les dossiers</a>
        </div>
        <div class="card-body tight">
          ${vehEnCours.length ? `
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>Dossier</th><th>Client</th><th>Véhicule</th><th>Origine</th><th class="num">Total</th><th class="num">Avancé</th><th class="num">Restant</th><th>Statut</th></tr></thead>
              <tbody>
                ${vehEnCours.map(v => {
                  const total = BIZ.vehiculeTotal(v);
                  const paye = BIZ.encaisseVehicule(d.factures, d.paiements, v);
                  return `<tr class="rowlink" onclick="location.href='vehicules.html?id=${encodeURIComponent(v.id)}'">
                    <td><span class="docno">${U.esc(v.numero)}</span><div class="cell-sub">${U.date(v.date)}</div></td>
                    <td class="cell-title">${U.esc(v.client_nom || '—')}</td>
                    <td class="cell-m">${U.esc([v.marque, v.modele, v.annee].filter(Boolean).join(' '))}</td>
                    <td class="cell-m"><span class="chip plain">${U.esc(v.pays_origine || '—')}</span></td>
                    <td class="num">${U.fmt(total, 0)} ${U.deviseSym(v.devise || dev)}</td>
                    <td class="num" style="color:#0f7a52">${U.fmt(paye, 0)}</td>
                    <td class="num strong" style="color:#b0242d">${U.fmt(total - paye, 0)}</td>
                    <td><span class="badge ${UI.statutClass(v.statut)}">${U.esc(v.statut || 'Commande')}</span></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : UI.empty('Aucun dossier véhicule', 'Créez un bon de commande véhicule pour suivre fret, douane et paiements.', '<a class="btn btn-primary btn-sm" href="vehicules.html"><i class="fa-solid fa-car"></i> Ouvrir l’automobile</a>')}
        </div>
      </div>

      <p class="small muted" style="margin-top:16px;text-align:center">
        ${U.esc(Settings.current.nom)} · RCCM ${U.esc(Settings.current.rccm)} · N° IMPÔT ${U.esc(Settings.current.impot)}
      </p>`;

    /* --- Graphiques --- */
    if (window.Chart) {
      Chart.defaults.font.family = '"Plus Jakarta Sans", system-ui, sans-serif';
      Chart.defaults.font.size = 11;
      Chart.defaults.color = '#6b7c93';
      const ctx1 = document.getElementById('chartTre');
      if (ctx1) {
        new Chart(ctx1, {
          type: 'bar',
          data: {
            labels: moisLabels,
            datasets: [
              { label: 'Entrées', data: moisE, backgroundColor: '#1d5fa8', borderRadius: 5, maxBarThickness: 22 },
              { label: 'Sorties', data: moisS, backgroundColor: '#c8a24a', borderRadius: 5, maxBarThickness: 22 }
            ]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: { label: c => ' ' + c.dataset.label + ' : ' + U.fmt(c.raw, 0) + ' ' + U.deviseSym(dev) }
              }
            },
            scales: {
              x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 8 } },
              y: { beginAtZero: true, border: { display: false }, grid: { color: '#eef2f7' }, ticks: { callback: v => U.fmt(v, 0) } }
            }
          }
        });
      }
      const ctx2 = document.getElementById('chartCat');
      if (ctx2) {
        new Chart(ctx2, {
          type: 'doughnut',
          data: {
            labels: catLabels,
            datasets: [{
              data: catVals,
              backgroundColor: ['#12203a', '#1d5fa8', '#c8a24a', '#0f7a52', '#b0242d', '#8b9ab0'],
              borderWidth: 2, borderColor: '#fff'
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false, cutout: '62%',
            plugins: {
              legend: { position: 'bottom', labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: 'rectRounded', padding: 12 } },
              tooltip: { callbacks: { label: c => ' ' + c.label + ' : ' + U.fmt(c.raw, 0) + ' ' + U.deviseSym(dev) } }
            }
          }
        });
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
