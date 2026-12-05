/* =========================================================
   SELEX — Module Factures
   Proforma · Acompte · Finale (+ encaissements, PDF, partage)
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, DOC, PDF, apercu, Partage, TITRES, nomFichier, Forms } = window.SELEX;

  const state = { factures: [], paiements: [], clients: [], page: null, filtreType: '', filtreStatut: '', q: '' };

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'factures',
      title: 'Factures',
      subtitle: 'Proforma, acompte et facture finale — export PDF, WhatsApp et e-mail',
      actions: `
        <a class="btn btn-sm" href="livraisons.html"><i class="fa-solid fa-truck-fast"></i> Bons de livraison</a>
        <button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-plus"></i> Nouvelle facture</button>`
    });
    document.getElementById('btnNew').onclick = () => Forms.factureEditor({ clients: state.clients, onSaved: reload });

    const params = new URLSearchParams(location.search);
    if (params.get('new') === '1') {
      setTimeout(() => Forms.factureEditor({ clients: state.clients, onSaved: reload }), 150);
    }
    await reload();
    if (params.get('id')) {
      const f = state.factures.find(x => String(x.id) === String(params.get('id')));
      if (f) voir(f);
    }
  }

  async function reload() {
    const p = state.page;
    if (!state.factures.length) p.innerHTML = UI.loading('Chargement des factures…');
    try {
      const [factures, paiements, clients] = await Promise.all([DB.all('factures'), DB.all('paiements'), DB.all('clients')]);
      state.factures = factures;
      state.paiements = paiements;
      state.clients = clients;
      render();
    } catch (e) {
      console.error(e);
      p.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  function filtered() {
    const q = state.q.toLowerCase();
    return state.factures.filter(f => {
      if (state.filtreType && f.type !== state.filtreType) return false;
      if (state.filtreStatut === 'impayee' && f.statut === 'payee') return false;
      if (state.filtreStatut && state.filtreStatut !== 'impayee' && f.statut !== state.filtreStatut) return false;
      if (!q) return true;
      return [f.numero, f.client_nom, f.objet, f.client_telephone].some(v => String(v || '').toLowerCase().includes(q));
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const actives = state.factures.filter(f => f.statut !== 'annulee');
    const totalFacture = actives.reduce((s, f) => s + BIZ.compute(f).net, 0);
    const totalEncaisse = actives.reduce((s, f) => s + BIZ.paidFor(state.paiements, f.id), 0);
    const reste = Math.max(0, totalFacture - totalEncaisse);
    const nbProforma = state.factures.filter(f => f.type === 'proforma').length;
    const nbAcompte = state.factures.filter(f => f.type === 'acompte').length;
    const nbFinale = state.factures.filter(f => f.type === 'finale').length;

    const rows = filtered();

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div><div class="kpi-label">Total facturé</div></div>
          <div class="kpi-value">${U.fmt(totalFacture)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${actives.length} document${actives.length > 1 ? 's' : ''} actif${actives.length > 1 ? 's' : ''}</div>
        </div>
        <div class="kpi k-green">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-circle-check"></i></div><div class="kpi-label">Encaissé</div></div>
          <div class="kpi-value">${U.fmt(totalEncaisse)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${state.paiements.length} paiement${state.paiements.length > 1 ? 's' : ''} enregistré${state.paiements.length > 1 ? 's' : ''}</div>
        </div>
        <div class="kpi k-red">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div><div class="kpi-label">Reste à encaisser</div></div>
          <div class="kpi-value">${U.fmt(reste)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Solde client à recouvrer</div>
        </div>
        <div class="kpi k-gold">
          <div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-layer-group"></i></div><div class="kpi-label">Répartition</div></div>
          <div class="kpi-value" style="font-size:16px">${nbProforma} · ${nbAcompte} · ${nbFinale}</div>
          <div class="kpi-foot">Proforma · Acompte · Finale</div>
        </div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un numéro, un client…" value="${U.esc(state.q)}">
        </div>
        <select id="fType">
          <option value="">Tous les types</option>
          <option value="proforma"${state.filtreType === 'proforma' ? ' selected' : ''}>Factures proforma</option>
          <option value="acompte"${state.filtreType === 'acompte' ? ' selected' : ''}>Factures d’acompte</option>
          <option value="finale"${state.filtreType === 'finale' ? ' selected' : ''}>Factures finales</option>
        </select>
        <select id="fStatut">
          <option value="">Tous les statuts</option>
          <option value="brouillon"${state.filtreStatut === 'brouillon' ? ' selected' : ''}>Brouillon</option>
          <option value="envoyee"${state.filtreStatut === 'envoyee' ? ' selected' : ''}>Envoyée</option>
          <option value="payee"${state.filtreStatut === 'payee' ? ' selected' : ''}>Payée</option>
          <option value="impayee"${state.filtreStatut === 'impayee' ? ' selected' : ''}>Non soldée</option>
          <option value="annulee"${state.filtreStatut === 'annulee' ? ' selected' : ''}>Annulée</option>
        </select>
        <div style="margin-left:auto;display:flex;gap:8px">
          <button class="btn btn-sm" id="btnCsv"><i class="fa-solid fa-file-csv"></i> Export CSV</button>
        </div>
      </div>

      <div class="card">
        <div class="card-body tight">
          ${rows.length ? `
          <div class="table-wrap">
            <table class="data">
              <thead>
                <tr>
                  <th>Document</th><th>Client</th><th>Objet</th>
                  <th class="num">Total</th><th class="num">Encaissé</th><th class="num">Reste</th>
                  <th>Statut</th><th style="text-align:right">Actions</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(f => {
                  const c = BIZ.compute(f);
                  const paye = BIZ.paidFor(state.paiements, f.id);
                  const r = Math.max(0, c.net - paye);
                  const sDev = U.deviseSym(f.devise || dev);
                  return `<tr data-id="${U.esc(f.id)}">
                    <td>
                      <span class="docno">${U.esc(f.numero)}</span>
                      <div class="cell-sub">${U.date(f.date)}</div>
                      <div style="margin-top:4px">${UI.badgeForFacture(f)}</div>
                    </td>
                    <td class="cell-title">${U.esc(f.client_nom || '—')}
                      <div class="cell-sub">${U.esc(f.client_telephone || '')}</div>
                    </td>
                    <td class="cell-m small muted" style="max-width:230px">${U.esc(f.objet || '—')}</td>
                    <td class="num strong">${U.fmt(c.net, 2)} ${sDev}</td>
                    <td class="num" style="color:#0f7a52">${U.fmt(paye, 2)}</td>
                    <td class="num strong" style="color:${r > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(r, 2)}</td>
                    <td class="cell-m">
                      <div class="progress ${r <= 0.01 ? 'g' : ''}" style="width:80px"><span style="width:${U.pct(paye, c.net)}%"></span></div>
                    </td>
                    <td>
                      <div class="cell-actions">
                        <button class="btn-icon" data-a="view" title="Aperçu / PDF"><i class="fa-solid fa-eye"></i></button>
                        <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                        <button class="btn-icon" data-a="pay" title="Encaisser" ${r <= 0.01 ? 'disabled style="opacity:.4"' : ''}><i class="fa-solid fa-money-bill-wave"></i></button>
                        <button class="btn-icon" data-a="more" title="Plus d’actions"><i class="fa-solid fa-ellipsis"></i></button>
                      </div>
                    </td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : UI.empty(
            state.q || state.filtreType || state.filtreStatut ? 'Aucun résultat' : 'Aucune facture',
            state.q || state.filtreType || state.filtreStatut
              ? 'Modifiez vos filtres ou votre recherche.'
              : 'Créez une facture proforma, puis une facture d’acompte à chaque paiement et enfin la facture finale.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-plus"></i> Nouvelle facture</button>'
          )}
        </div>
      </div>

      <p class="small muted" style="margin-top:14px">
        <i class="fa-solid fa-circle-info"></i> Chaque étape de paiement permet de générer un document : proforma → acompte(s) → finale, puis un bon de livraison.
      </p>`;

    /* Filtres */
    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce((e) => { state.q = e.target.value; render(); const el = state.page.querySelector('#q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 300);
    p.querySelector('#fType').onchange = (e) => { state.filtreType = e.target.value; render(); };
    p.querySelector('#fStatut').onchange = (e) => { state.filtreStatut = e.target.value; render(); };
    p.querySelector('#btnCsv').onclick = exportCsv;

    /* Actions lignes */
    p.querySelectorAll('tbody tr').forEach(tr => {
      const f = state.factures.find(x => String(x.id) === tr.dataset.id);
      if (!f) return;
      tr.querySelectorAll('[data-a]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const a = btn.dataset.a;
          if (a === 'view') voir(f);
          if (a === 'edit') Forms.factureEditor({ facture: f, clients: state.clients, onSaved: reload });
          if (a === 'pay') encaisser(f);
          if (a === 'more') menuPlus(f);
        };
      });
      tr.querySelector('td').onclick = () => voir(f);
    });
  }

  function voir(f) {
    Forms.voirFacture(f, {
      factures: state.factures, paiements: state.paiements, onRefresh: reload
    });
  }

  function encaisser(f) {
    const c = BIZ.compute(f);
    const paye = BIZ.paidFor(state.paiements, f.id);
    Forms.paiementModal({
      facture: f, reste: Math.max(0, c.net - paye),
      onSaved: () => reload()
    });
  }

  function menuPlus(f) {
    const dev = f.devise || Settings.current.devise;
    const dossier = BIZ.dossier(state.factures, f);
    const sit = BIZ.situation(state.factures, state.paiements, f);
    const hasFinale = !!dossier.finale;
    const rowStyle = 'display:flex;align-items:center;gap:11px;width:100%;padding:11px 12px;border:0;border-bottom:1px solid #eef2f7;background:#fff;cursor:pointer;text-align:left;font-size:13.2px';
    UI.modal({
      size: 'sm',
      title: 'Document ' + f.numero,
      subtitle: `${U.esc(f.client_nom || '—')} · Total dossier ${U.money(sit.projet, dev)}`,
      body: `
        <div style="border:1px solid var(--line);border-radius:11px;overflow:hidden">
          <button style="${rowStyle}" data-m="pdf"><i class="fa-solid fa-file-pdf" style="color:#b0242d;width:17px"></i> Enregistrer le PDF</button>
          <button style="${rowStyle}" data-m="print"><i class="fa-solid fa-print" style="color:#41566f;width:17px"></i> Imprimer</button>
          <button style="${rowStyle}" data-m="wa"><i class="fa-brands fa-whatsapp" style="color:#25D366;width:17px"></i> Envoyer le PDF par WhatsApp</button>
          <button style="${rowStyle}" data-m="mail"><i class="fa-regular fa-envelope" style="color:#1d5fa8;width:17px"></i> Envoyer le PDF par e-mail</button>
          <button style="${rowStyle}" data-m="acompte"><i class="fa-solid fa-money-bill-wave" style="color:#a9740a;width:17px"></i> Créer une facture d’acompte</button>
          <button style="${rowStyle}" data-m="finale"><i class="fa-solid fa-file-signature" style="color:#1d5fa8;width:17px"></i> Créer la facture finale (solde)</button>
          <button style="${rowStyle}" data-m="livraison"><i class="fa-solid fa-truck-fast" style="color:#0f7a52;width:17px"></i> Générer un bon de livraison</button>
          <button style="${rowStyle}" data-m="dupli"><i class="fa-regular fa-copy" style="color:#5b6b80;width:17px"></i> Dupliquer</button>
          <button style="${rowStyle}color:#b0242d" data-m="del"><i class="fa-solid fa-trash-can" style="width:17px"></i> Supprimer</button>
        </div>
        ${hasFinale ? `<div class="alert" style="margin-top:12px"><i class="fa-solid fa-circle-check"></i><div>La facture finale <strong>${U.esc(dossier.finale.numero)}</strong> existe déjà pour ce dossier.</div></div>` : ''}
        ${sit.resteAffacturer > 0.01 ? `<div class="alert info" style="margin-top:12px"><i class="fa-solid fa-circle-info"></i><div>Reste à facturer sur le dossier : <strong>${U.money(sit.resteAffacturer, dev)}</strong></div></div>` : ''}`,
      footer: `<button class="btn btn-primary btn-sm" data-m="close">Fermer</button>`,
      onMount(b, close) {
        const html = DOC.facture(f, { situation: sit });
        const fname = nomFichier(f.type === 'proforma' ? 'Proforma' : f.type === 'acompte' ? 'Facture-acompte' : 'Facture-finale', f.numero);
        b.querySelectorAll('[data-m]').forEach(el => {
          el.onclick = async () => {
            const m = el.dataset.m;
            if (m === 'close') return close();
            if (m === 'pdf') return PDF.enregistrer(html, fname, TITRES[f.type]);
            if (m === 'print') return PDF.print(html, TITRES[f.type]);
            if (m === 'wa') return PDF.partager({ html, filename: fname, titre: (TITRES[f.type] || 'Facture') + ' ' + f.numero, texte: Partage.message(f), tel: f.client_telephone, canal: 'whatsapp' });
            if (m === 'mail') return PDF.partager({ html, filename: fname, titre: (TITRES[f.type] || 'Facture') + ' ' + f.numero + ' — ' + (Settings.current.nom || ''), texte: Partage.message(f), email: f.client_email, canal: 'email' });
            if (m === 'acompte') { close(); return Forms.deriverFacture(f, 'acompte', { factures: state.factures, paiements: state.paiements, clients: state.clients, onSaved: reload }); }
            if (m === 'finale') { close(); return Forms.deriverFacture(f, 'finale', { factures: state.factures, paiements: state.paiements, clients: state.clients, onSaved: reload }); }
            if (m === 'livraison') { close(); location.href = 'livraisons.html?from=' + encodeURIComponent(f.id); return; }
            if (m === 'dupli') {
              close();
              const copy = Object.assign({}, f, { id: '', numero: '', statut: 'brouillon', date: U.today() });
              copy.id = undefined;
              return Forms.factureEditor({ facture: copy, clients: state.clients, onSaved: reload });
            }
            if (m === 'del') {
              close();
              const ok = await UI.confirm({ title: 'Supprimer la facture', message: `Supprimer définitivement ${f.numero} ? Les paiements liés ne seront pas supprimés.`, confirm: 'Supprimer', danger: true });
              if (!ok) return;
              try { await DB.remove('factures', f.id); UI.toast('Facture supprimée'); reload(); }
              catch (err) { UI.toast('Suppression impossible : ' + err.message, 'err'); }
            }
          };
        });
      }
    });
  }

  function exportCsv() {
    const rows = filtered();
    const head = ['Numero', 'Type', 'Date', 'Client', 'Objet', 'Devise', 'Total', 'Encaisse', 'Reste', 'Statut'];
    const lines = [head.join(';')];
    rows.forEach(f => {
      const c = BIZ.compute(f);
      const paye = BIZ.paidFor(state.paiements, f.id);
      lines.push([f.numero, f.type, f.date, f.client_nom, (f.objet || '').replace(/;/g, ','), f.devise,
        c.net.toFixed(2), paye.toFixed(2), Math.max(0, c.net - paye).toFixed(2), f.statut]
        .map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';'));
    });
    U.download('factures-' + U.today() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    UI.toast('Export CSV généré');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
