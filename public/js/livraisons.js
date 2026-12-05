/* =========================================================
   SELEX — Module Bons de livraison
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, NUM, DOC, PDF, apercu, Partage, TITRES, nomFichier } = window.SELEX;

  const state = { livraisons: [], commandes: [], factures: [], clients: [], page: null, q: '' };

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'livraisons',
      title: 'Bons de livraison',
      subtitle: 'Justificatifs de remise des marchandises — export PDF et partage',
      actions: `<button class="btn btn-sm" href="#"><i class="fa-solid fa-boxes-stacked"></i></button>
        <button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-plus"></i> Nouveau bon</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);

    const params = new URLSearchParams(location.search);
    await reload();

    if (params.get('from')) {
      const f = state.factures.find(x => String(x.id) === String(params.get('from')));
      if (f) editer(null, { facture: f });
    } else if (params.get('fromCmd')) {
      const c = state.commandes.find(x => String(x.id) === String(params.get('fromCmd')));
      if (c) editer(null, { commande: c });
    } else if (params.get('id')) {
      const l = state.livraisons.find(x => String(x.id) === String(params.get('id')));
      if (l) voir(l);
    }
  }

  async function reload() {
    try {
      const [livraisons, commandes, factures, clients] = await Promise.all([
        DB.all('livraisons'), DB.all('commandes'), DB.all('factures'), DB.all('clients')
      ]);
      Object.assign(state, { livraisons, commandes, factures, clients });
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  function render() {
    const p = state.page;
    const q = state.q.toLowerCase();
    const rows = state.livraisons.filter(l => !q || [l.numero, l.client_nom, l.transporteur, l.objet].some(v => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-truck-fast"></i></div>
          <div class="kpi-label">Bons de livraison</div></div><div class="kpi-value">${state.livraisons.length}</div>
          <div class="kpi-foot">Marchandises remises</div></div>
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-boxes-stacked"></i></div>
          <div class="kpi-label">Commandes liées</div></div><div class="kpi-value">${new Set(state.livraisons.map(l => l.commande_id).filter(Boolean)).size}</div>
          <div class="kpi-foot">Sur ${state.commandes.length} commandes</div></div>
        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-calendar-day"></i></div>
          <div class="kpi-label">Ce mois</div></div>
          <div class="kpi-value">${state.livraisons.filter(l => String(l.date || '').slice(0, 7) === U.today().slice(0, 7)).length}</div>
          <div class="kpi-foot">Livraisons du mois en cours</div></div>
        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div>
          <div class="kpi-label">À livrer</div></div>
          <div class="kpi-value">${state.commandes.filter(c => c.statut === 'en_cours').length}</div>
          <div class="kpi-foot"><a class="link" href="commandes.html">Voir les commandes</a></div></div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un bon, un client…" value="${U.esc(state.q)}"></div>
        <a class="btn btn-sm" href="commandes.html"><i class="fa-solid fa-box"></i> Commandes</a>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr><th>Bon</th><th>Client</th><th>Objet</th><th>Transporteur</th><th class="num">Articles</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>${rows.map(l => `
            <tr data-id="${U.esc(l.id)}">
              <td><span class="docno">${U.esc(l.numero)}</span><div class="cell-sub">${U.date(l.date)}</div></td>
              <td class="cell-title">${U.esc(l.client_nom || '—')}<div class="cell-sub">${U.esc(l.receptionnaire || '')}</div></td>
              <td class="cell-m small muted" style="max-width:240px">${U.esc(l.objet || '—')}</td>
              <td class="cell-m"><span class="chip plain">${U.esc(l.transporteur || 'Sur place')}</span></td>
              <td class="num">${BIZ.lignes(l.lignes).length}</td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="view" title="Aperçu / PDF"><i class="fa-solid fa-eye"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon" data-a="wa" title="WhatsApp"><i class="fa-brands fa-whatsapp"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`).join('')}</tbody></table></div>` : UI.empty(
            state.q ? 'Aucun bon trouvé' : 'Aucun bon de livraison',
            state.q ? 'Essayez un autre terme.' : 'Générez un bon de livraison après la remise des marchandises au client.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-plus"></i> Nouveau bon</button>')}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => { state.q = e.target.value; render(); const n = state.page.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 280);

    p.querySelectorAll('tbody tr').forEach(tr => {
      const l = state.livraisons.find(x => String(x.id) === tr.dataset.id);
      if (!l) return;
      tr.querySelectorAll('[data-a]').forEach(b => {
        b.onclick = async (e) => {
          e.stopPropagation();
          const a = b.dataset.a;
          if (a === 'view') voir(l);
          if (a === 'edit') editer(l);
          if (a === 'wa') {
            /* Le bon de livraison part en PDF joint, pas en simple texte */
            const txt = `*${Settings.current.nom}*\nBON DE LIVRAISON N° ${l.numero}\n\nClient : ${l.client_nom || '—'}\nDate : ${U.date(l.date)}\n\n${BIZ.lignes(l.lignes).map(x => `• ${x.designation} — ${x.quantite} ${x.unite || ''}`).join('\n')}`;
            PDF.partager({
              html: DOC.livraison(l),
              filename: nomFichier('Bon-livraison', l.numero),
              titre: TITRES.livraison + ' ' + l.numero,
              texte: txt,
              tel: l.client_telephone || '',
              canal: 'whatsapp'
            });
          }
          if (a === 'del') {
            const ok = await UI.confirm({ title: 'Supprimer le bon', message: `Supprimer ${l.numero} ?`, confirm: 'Supprimer', danger: true });
            if (!ok) return;
            try { await DB.remove('livraisons', l.id); UI.toast('Bon supprimé'); reload(); }
            catch (err) { UI.toast('Suppression impossible : ' + err.message, 'err'); }
          }
        };
      });
    });
  }

  function voir(l) {
    const html = DOC.livraison(l);
    apercu(html, {
      title: TITRES.livraison + ' ' + l.numero,
      subtitle: l.client_nom || '',
      filename: nomFichier('Bon-livraison', l.numero),
      tel: l.client_telephone || '',
      email: l.client_email || '',
      texte: `*${Settings.current.nom}*\nBON DE LIVRAISON N° ${l.numero}\nClient : ${l.client_nom || '—'}\nDate : ${U.date(l.date)}`
    });
  }

  function editer(liv, prefill) {
    prefill = prefill || {};
    const isNew = !liv;
    const l = Object.assign({ date: U.today() }, liv || {});

    if (!liv) {
      if (prefill.commande) {
        const c = prefill.commande;
        l.client_nom = c.client_nom; l.client_adresse = c.client_adresse;
        l.commande_id = c.id; l.commande_numero = c.numero;
        l.objet = c.objet; l.lignes = BIZ.lignes(c.lignes);
      } else if (prefill.facture) {
        const f = prefill.facture;
        l.client_nom = f.client_nom; l.client_adresse = f.client_adresse;
        l.facture_id = f.id; l.facture_numero = f.numero;
        l.objet = f.objet; l.lignes = BIZ.lignes(f.lignes);
      }
    }
    let lignes = BIZ.lignes(l.lignes);
    if (!lignes.length) lignes = [{ designation: '', quantite: 1, unite: 'U', prix: 0 }];

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouveau bon de livraison' : 'Bon ' + l.numero,
      subtitle: 'Le bon de livraison atteste la remise des marchandises (les prix ne sont pas affichés).',
      body: `
        <div class="form-grid">
          <div class="field"><label>Numéro</label><input type="text" id="l_num" value="${U.esc(l.numero || '')}" placeholder="Généré automatiquement"></div>
          <div class="field"><label>Date de livraison</label><input type="date" id="l_date" value="${U.esc(l.date || U.today())}"></div>
          <div class="field span-2"><label>Client <span class="req">*</span></label>
            <select id="l_client"><option value="">— Saisie libre —</option>
              ${state.clients.map(c => `<option value="${U.esc(c.id)}"${String(c.id) === String(l.client_id) ? ' selected' : ''}>${U.esc(c.nom)}</option>`).join('')}
            </select></div>
          <div class="field"><label>Nom du client</label><input type="text" id="l_nom" value="${U.esc(l.client_nom || '')}"></div>
          <div class="field"><label>Adresse de livraison</label><input type="text" id="l_adr" value="${U.esc(l.client_adresse || '')}"></div>
          <div class="field"><label>Commande liée</label>
            <select id="l_cmd"><option value="">— Aucune —</option>
              ${state.commandes.map(c => `<option value="${U.esc(c.id)}"${String(c.id) === String(l.commande_id) ? ' selected' : ''}>${U.esc(c.numero)} — ${U.esc(c.client_nom || '')}</option>`).join('')}
            </select></div>
          <div class="field"><label>Facture liée</label>
            <select id="l_fac"><option value="">— Aucune —</option>
              ${state.factures.map(f => `<option value="${U.esc(f.id)}"${String(f.id) === String(l.facture_id) ? ' selected' : ''}>${U.esc(f.numero)} — ${U.esc(f.client_nom || '')}</option>`).join('')}
            </select></div>
          <div class="field span-2"><label>Objet</label><input type="text" id="l_objet" value="${U.esc(l.objet || '')}"></div>
          <div class="field"><label>Transporteur</label><input type="text" id="l_trans" value="${U.esc(l.transporteur || '')}" placeholder="Enlèvement sur place"></div>
          <div class="field"><label>Réceptionnaire</label><input type="text" id="l_recep" value="${U.esc(l.receptionnaire || '')}" placeholder="Nom de la personne qui reçoit"></div>

          <div class="section-label span-2">Marchandises livrées</div>
          <div class="span-2">
            <div class="items-editor">
              <div class="items-head"><div>Désignation</div><div>Qté</div><div>Unité</div><div>Prix (info)</div><div></div></div>
              <div id="lvBody"></div>
              <div class="items-foot"><button type="button" class="btn btn-sm" id="addLine"><i class="fa-solid fa-plus"></i> Ajouter</button></div>
            </div>
          </div>
          <div class="field span-2"><label>Observations</label><textarea id="l_notes">${U.esc(l.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, close) {
        const body = b.querySelector('#lvBody');
        function draw() {
          body.innerHTML = lignes.map((x, i) => `
            <div class="items-row" data-i="${i}">
              <input type="text" data-k="designation" value="${U.esc(x.designation || '')}" placeholder="Désignation">
              <input type="number" step="any" min="0" data-k="quantite" value="${x.quantite}">
              <input type="text" data-k="unite" value="${U.esc(x.unite || 'U')}">
              <input type="number" step="any" min="0" data-k="prix" value="${x.prix}">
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
          });
        }
        b.querySelector('#addLine').onclick = () => { lignes.push({ designation: '', quantite: 1, unite: 'U', prix: 0 }); draw(); };
        b.querySelector('#l_client').onchange = (e) => {
          const c = state.clients.find(x => String(x.id) === e.target.value);
          if (!c) return;
          b.querySelector('#l_nom').value = c.nom || '';
          b.querySelector('#l_adr').value = c.adresse || '';
        };
        b.querySelector('#l_cmd').onchange = (e) => {
          const c = state.commandes.find(x => String(x.id) === e.target.value);
          if (!c) return;
          b.querySelector('#l_nom').value = c.client_nom || '';
          b.querySelector('#l_adr').value = c.client_adresse || '';
          b.querySelector('#l_objet').value = c.objet || '';
          lignes = BIZ.lignes(c.lignes).length ? BIZ.lignes(c.lignes) : lignes;
          draw();
        };
        draw();

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#l_nom').value.trim();
          if (!nom) { UI.toast('Renseignez le client', 'err'); return; }
          const clean = lignes.filter(x => (x.designation || '').trim() || U.n(x.quantite) > 0);
          if (!clean.length) { UI.toast('Ajoutez au moins une marchandise', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const num = b.querySelector('#l_num').value.trim() || await NUM.next('livraisons', 'BL');
            const cmdId = b.querySelector('#l_cmd').value;
            const facId = b.querySelector('#l_fac').value;
            const cmd = state.commandes.find(x => String(x.id) === String(cmdId));
            const fac = state.factures.find(x => String(x.id) === String(facId));
            await DB.save('livraisons', {
              id: l.id || U.uid(), numero: num,
              commande_id: cmdId, commande_numero: cmd ? cmd.numero : '',
              facture_id: facId, facture_numero: fac ? fac.numero : '',
              client_nom: nom, client_adresse: b.querySelector('#l_adr').value.trim(),
              date: b.querySelector('#l_date').value, objet: b.querySelector('#l_objet').value.trim(),
              lignes: clean, transporteur: b.querySelector('#l_trans').value.trim(),
              receptionnaire: b.querySelector('#l_recep').value.trim(),
              notes: b.querySelector('#l_notes').value.trim()
            });
            if (cmd && cmd.statut !== 'livree') {
              await DB.update('commandes', cmd.id, Object.assign({}, cmd, { statut: 'livree' }));
            }
            UI.toast('Bon de livraison enregistré');
            close(); reload();
          } catch (err) { UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000); }
          finally { btn.disabled = false; }
        };
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
