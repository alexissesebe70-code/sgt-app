/* =========================================================
   SELEX — Module Commandes (marchandises)
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, NUM, DOC, PDF, apercu, TITRES, nomFichier, Forms } = window.SELEX;

  const state = { commandes: [], clients: [], livraisons: [], factures: [], page: null, q: '', statut: '' };

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'commandes',
      title: 'Commandes',
      subtitle: 'Bons de commande marchandises, suivi de livraison et facturation',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-plus"></i> Nouvelle commande</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
  }

  async function reload() {
    try {
      const [commandes, clients, livraisons, factures] = await Promise.all([
        DB.all('commandes'), DB.all('clients'), DB.all('livraisons'), DB.all('factures')
      ]);
      Object.assign(state, { commandes, clients, livraisons, factures });
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  function totalOf(c) { return BIZ.compute({ lignes: c.lignes }).total; }

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const q = state.q.toLowerCase();
    const rows = state.commandes.filter(c => {
      if (state.statut && c.statut !== state.statut) return false;
      return !q || [c.numero, c.client_nom, c.objet].some(v => String(v || '').toLowerCase().includes(q));
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const total = state.commandes.filter(c => c.statut !== 'annulee').reduce((s, c) => s + totalOf(c), 0);
    const enCours = state.commandes.filter(c => c.statut === 'en_cours').length;
    const livrees = state.commandes.filter(c => c.statut === 'livree').length;

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-boxes-stacked"></i></div>
          <div class="kpi-label">Commandes</div></div>
          <div class="kpi-value">${state.commandes.length}</div>
          <div class="kpi-foot">${enCours} en cours · ${livrees} livrée${livrees > 1 ? 's' : ''}</div></div>
        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-coins"></i></div>
          <div class="kpi-label">Valeur totale</div></div>
          <div class="kpi-value">${U.fmt(total, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Hors commandes annulées</div></div>
        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-truck-fast"></i></div>
          <div class="kpi-label">Bons de livraison</div></div>
          <div class="kpi-value">${state.livraisons.length}</div>
          <div class="kpi-foot"><a class="link" href="livraisons.html">Gérer les livraisons</a></div></div>
        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div>
          <div class="kpi-label">En attente de livraison</div></div>
          <div class="kpi-value">${enCours}</div>
          <div class="kpi-foot">Commandes à honorer</div></div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un numéro, un client, un objet…" value="${U.esc(state.q)}"></div>
        <select id="fSt">
          <option value="">Tous les statuts</option>
          <option value="en_cours"${state.statut === 'en_cours' ? ' selected' : ''}>En cours</option>
          <option value="livree"${state.statut === 'livree' ? ' selected' : ''}>Livrée</option>
          <option value="annulee"${state.statut === 'annulee' ? ' selected' : ''}>Annulée</option>
        </select>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr><th>Commande</th><th>Client</th><th>Objet</th><th class="num">Montant</th><th>Statut</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>${rows.map(c => `
            <tr data-id="${U.esc(c.id)}">
              <td><span class="docno">${U.esc(c.numero)}</span><div class="cell-sub">${U.date(c.date)}</div></td>
              <td class="cell-title">${U.esc(c.client_nom || '—')}</td>
              <td class="cell-m small muted" style="max-width:250px">${U.esc(c.objet || '—')}</td>
              <td class="num strong">${U.money(totalOf(c), c.devise || dev)}</td>
              <td><span class="badge ${c.statut === 'livree' ? 'b-livree' : c.statut === 'annulee' ? 'b-annulee' : 'b-en_cours'}">${c.statut === 'livree' ? 'Livrée' : c.statut === 'annulee' ? 'Annulée' : 'En cours'}</span></td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="view" title="Aperçu / PDF"><i class="fa-solid fa-eye"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon" data-a="liv" title="Générer un bon de livraison"><i class="fa-solid fa-truck-fast"></i></button>
                <button class="btn-icon" data-a="fac" title="Facturer"><i class="fa-solid fa-file-invoice-dollar"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty(
            state.q ? 'Aucune commande trouvée' : 'Aucune commande',
            state.q ? 'Essayez un autre terme.' : 'Enregistrez un bon de commande pour suivre la préparation et la livraison des marchandises.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-plus"></i> Nouvelle commande</button>')}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => { state.q = e.target.value; render(); const n = state.page.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 280);
    p.querySelector('#fSt').onchange = e => { state.statut = e.target.value; render(); };

    p.querySelectorAll('tbody tr').forEach(tr => {
      const c = state.commandes.find(x => String(x.id) === tr.dataset.id);
      if (!c) return;
      tr.querySelectorAll('[data-a]').forEach(b => {
        b.onclick = (e) => {
          e.stopPropagation();
          const a = b.dataset.a;
          if (a === 'view') voir(c);
          if (a === 'edit') editer(c);
          if (a === 'liv') location.href = 'livraisons.html?fromCmd=' + encodeURIComponent(c.id);
          if (a === 'fac') {
            Forms.deriverFacture({
              client_id: c.client_id, client_nom: c.client_nom, client_adresse: c.client_adresse,
              objet: c.objet, lignes: c.lignes, devise: c.devise, commande_id: c.id
            }, 'proforma', { clients: state.clients, factures: state.factures, paiements: [], onSaved: reload });
          }
          if (a === 'del') supprimer(c);
        };
      });
    });
  }

  function voir(c) {
    const html = DOC.commande(c);
    const dev = c.devise || Settings.current.devise;
    apercu(html, {
      title: TITRES.commande + ' ' + c.numero,
      filename: nomFichier('Bon-commande', c.numero),
      tel: c.client_telephone || '',
      email: c.client_email || '',
      texte: `*${Settings.current.nom}*\nBON DE COMMANDE N° ${c.numero}\n\nClient : ${c.client_nom || '—'}\nDate : ${U.date(c.date)}\nObjet : ${c.objet || '—'}\nMontant : ${U.money(totalOf(c), dev)}\n\n${Settings.current.telephone} · ${Settings.current.email1}`
    });
  }

  function editer(cmd) {
    const isNew = !cmd;
    const c = Object.assign({ statut: 'en_cours', date: U.today(), devise: Settings.current.devise || 'USD' }, cmd || {});
    let lignes = BIZ.lignes(c.lignes);
    if (!lignes.length) lignes = [{ designation: '', quantite: 1, unite: 'U', prix: 0 }];
    let numero = c.numero;
    if (isNew) numero = '…';

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouvelle commande' : 'Commande ' + c.numero,
      body: `
        <div class="form-grid">
          <div class="field"><label>Numéro</label><input type="text" id="c_num" value="${U.esc(numero)}" ${isNew ? 'readonly' : ''}></div>
          <div class="field"><label>Date</label><input type="date" id="c_date" value="${U.esc(c.date || U.today())}"></div>
          <div class="field span-2"><label>Client <span class="req">*</span></label>
            <select id="c_client"><option value="">— Saisie libre —</option>
              ${state.clients.map(x => `<option value="${U.esc(x.id)}"${String(x.id) === String(c.client_id) ? ' selected' : ''}>${U.esc(x.nom)}</option>`).join('')}
            </select></div>
          <div class="field"><label>Nom du client</label><input type="text" id="c_nom" value="${U.esc(c.client_nom || '')}"></div>
          <div class="field"><label>Adresse</label><input type="text" id="c_adr" value="${U.esc(c.client_adresse || '')}"></div>
          <div class="field span-2"><label>Objet de la commande</label><input type="text" id="c_objet" value="${U.esc(c.objet || '')}" placeholder="Ex. Lot de 180 téléviseurs LED 43 pouces"></div>
          <div class="field"><label>Devise</label>
            <select id="c_dev">
              <option value="USD"${c.devise === 'USD' ? ' selected' : ''}>USD</option>
              <option value="CDF"${c.devise === 'CDF' ? ' selected' : ''}>CDF</option>
              <option value="EUR"${c.devise === 'EUR' ? ' selected' : ''}>EUR</option>
            </select></div>
          <div class="field"><label>Statut</label>
            <select id="c_st">
              <option value="en_cours"${c.statut === 'en_cours' ? ' selected' : ''}>En cours</option>
              <option value="livree"${c.statut === 'livree' ? ' selected' : ''}>Livrée</option>
              <option value="annulee"${c.statut === 'annulee' ? ' selected' : ''}>Annulée</option>
            </select></div>
          <div class="section-label span-2">Articles commandés</div>
          <div class="span-2">
            <div class="items-editor">
              <div class="items-head"><div>Désignation</div><div>Qté</div><div>Unité</div><div>Prix unitaire</div><div></div></div>
              <div id="cmBody"></div>
              <div class="items-foot">
                <button type="button" class="btn btn-sm" id="addLine"><i class="fa-solid fa-plus"></i> Ajouter</button>
                <strong id="cmTotal" class="small"></strong>
              </div>
            </div>
          </div>
          <div class="field span-2"><label>Notes / conditions particulières</label><textarea id="c_notes">${U.esc(c.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        const body = b.querySelector('#cmBody');
        const totalEl = b.querySelector('#cmTotal');
        const devSel = b.querySelector('#c_dev');

        function draw() {
          body.innerHTML = lignes.map((l, i) => `
            <div class="items-row" data-i="${i}">
              <input type="text" data-k="designation" value="${U.esc(l.designation || '')}" placeholder="Désignation">
              <input type="number" step="any" min="0" data-k="quantite" value="${l.quantite}">
              <input type="text" data-k="unite" value="${U.esc(l.unite || 'U')}">
              <input type="number" step="any" min="0" data-k="prix" value="${l.prix}">
              <div style="display:flex;justify-content:flex-end"><button type="button" class="btn-icon danger" data-del="${i}"><i class="fa-solid fa-trash-can" style="font-size:11px"></i></button></div>
            </div>`).join('');
          body.querySelectorAll('[data-del]').forEach(x => x.onclick = () => {
            lignes.splice(Number(x.dataset.del), 1);
            if (!lignes.length) lignes.push({ designation: '', quantite: 1, unite: 'U', prix: 0 });
            draw();
          });
          body.querySelectorAll('input').forEach(inp => inp.oninput = () => {
            const i = Number(inp.closest('.items-row').dataset.i);
            const k = inp.dataset.k;
            lignes[i][k] = (k === 'designation' || k === 'unite') ? inp.value : U.n(inp.value);
            calc();
          });
          calc();
        }
        function calc() {
          const t = lignes.reduce((s, l) => s + U.n(l.quantite) * U.n(l.prix), 0);
          totalEl.textContent = 'Total : ' + U.money(t, devSel.value);
        }
        devSel.onchange = calc;
        b.querySelector('#addLine').onclick = () => { lignes.push({ designation: '', quantite: 1, unite: 'U', prix: 0 }); draw(); };
        b.querySelector('#c_client').onchange = (e) => {
          const cl = state.clients.find(x => String(x.id) === e.target.value);
          if (!cl) return;
          b.querySelector('#c_nom').value = cl.nom || '';
          b.querySelector('#c_adr').value = cl.adresse || '';
        };
        draw();

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#c_nom').value.trim();
          if (!nom) { UI.toast('Renseignez le client', 'err'); return; }
          const clean = lignes.filter(l => (l.designation || '').trim() || U.n(l.prix) > 0);
          if (!clean.length) { UI.toast('Ajoutez au moins un article', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const num = c.numero || await NUM.next('commandes', 'BC');
            await DB.save('commandes', {
              id: c.id || U.uid(), numero: b.querySelector('#c_num').value || num,
              client_id: b.querySelector('#c_client').value || '',
              client_nom: nom, client_adresse: b.querySelector('#c_adr').value.trim(),
              date: b.querySelector('#c_date').value, objet: b.querySelector('#c_objet').value.trim(),
              devise: devSel.value, lignes: clean,
              statut: b.querySelector('#c_st').value, notes: b.querySelector('#c_notes').value.trim()
            });
            UI.toast('Commande enregistrée');
            close(); reload();
          } catch (err) { UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000); }
          finally { btn.disabled = false; }
        };
      }
    });
  }

  async function supprimer(c) {
    const ok = await UI.confirm({ title: 'Supprimer la commande', message: `Supprimer ${c.numero} ?`, confirm: 'Supprimer', danger: true });
    if (!ok) return;
    try { await DB.remove('commandes', c.id); UI.toast('Commande supprimée'); reload(); }
    catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
  }

  void PDF;
  document.addEventListener('DOMContentLoaded', init);
})();
