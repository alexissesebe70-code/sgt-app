/* =========================================================
   SELEX — Module Automobile
   Chaîne documentaire : Cotation → Bon de commande →
   Facture d'acompte → Facture finale → Bon de livraison
   (Dubaï, Chine, Canada, Japon, Europe)
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, BIZ, Settings, NUM, DOC, PDF, apercu, Partage, TITRES, nomFichier, Forms } = window.SELEX;

  const PAYS = ['Dubaï (EAU)', 'Chine', 'Canada', 'Japon', 'Europe', 'Autre'];
  /* « Cotation » n'est pas une étape d'importation : c'est l'état d'une
     proposition de prix qui n'est pas encore une commande ferme. */
  const STATUTS = ['Cotation', 'Commande', 'En transit', 'Arrivé', 'Dédouané', 'Livré', 'Annulé'];
  const state = { vehicules: [], clients: [], paiements: [], factures: [], livraisons: [], page: null, q: '', statut: '', pays: '' };

  /* Nombre de dossiers encore au stade de la cotation */
  function statutCot(liste) {
    return (liste || []).filter(v => BIZ.estCotation(v)).length;
  }

  /* Prochain numéro de bon de commande. On tient compte des numéros déjà
     attribués, y compris ceux stockés dans numero_commande (cotations
     acceptées) : le numéro de la cotation (COT-) n'est jamais réutilisé. */
  function prochainNumeroCommande() {
    const y = new Date().getFullYear();
    const re = new RegExp('^BCV-' + y + '-(\\d{3,})$');
    let max = 0;
    (state.vehicules || []).forEach(v => {
      [v.numero, v.numero_commande].forEach(n => {
        const m = String(n || '').match(re);
        if (m) max = Math.max(max, parseInt(m[1], 10));
      });
    });
    return 'BCV-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'vehicules',
      title: 'Automobile — Importation',
      subtitle: 'Cotation → Bon de commande → Factures → Bon de livraison',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-file-signature"></i> Nouvelle cotation</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
    const params = new URLSearchParams(location.search);
    if (params.get('id')) {
      const v = state.vehicules.find(x => String(x.id) === String(params.get('id')));
      if (v) dossier(v);
    }
  }

  async function reload() {
    try {
      const [vehicules, clients, paiements, factures, livraisons] = await Promise.all([
        DB.all('vehicules'), DB.all('clients'), DB.all('paiements'), DB.all('factures'), DB.all('livraisons')
      ]);
      Object.assign(state, { vehicules, clients, paiements, factures, livraisons });
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  function render() {
    const p = state.page;
    const dev = Settings.current.devise || 'USD';
    const q = state.q.toLowerCase();
    const rows = state.vehicules.filter(v => {
      if (state.statut && v.statut !== state.statut) return false;
      if (state.pays && v.pays_origine !== state.pays) return false;
      return !q || [v.numero, v.numero_commande, v.client_nom, v.marque, v.modele, v.chassis, v.annee, v.client_adresse].some(x => String(x || '').toLowerCase().includes(q));
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const actives = state.vehicules.filter(v => v.statut !== 'Annulé');
    /* Les cotations ne sont pas encore des commandes : elles ne pèsent pas
       dans la valeur du carnet ni dans l'encours client. */
    const engagees = actives.filter(v => !BIZ.estCotation(v));
    const cotationEnCours = statutCot(state.vehicules);
    const totalDossiers = engagees.reduce((s, v) => s + BIZ.vehiculeTotal(v), 0);
    const totalEncaisse = engagees.reduce((s, v) => s + BIZ.encaisseVehicule(state.factures, state.paiements, v), 0);
    const enTransit = state.vehicules.filter(v => v.statut === 'En transit').length;

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-car-side"></i></div>
          <div class="kpi-label">Dossiers véhicules</div></div><div class="kpi-value">${engagees.length}</div>
          <div class="kpi-foot">${cotationEnCours} cotation${cotationEnCours > 1 ? 's' : ''} · ${enTransit} en transit</div></div>
        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-sack-dollar"></i></div>
          <div class="kpi-label">Valeur des dossiers</div></div>
          <div class="kpi-value">${U.fmt(totalDossiers, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Véhicule + fret + douane</div></div>
        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-arrow-down"></i></div>
          <div class="kpi-label">Montants avancés</div></div>
          <div class="kpi-value">${U.fmt(totalEncaisse, 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">${U.fmt(U.pct(totalEncaisse, totalDossiers), 0)} % du total</div></div>
        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-hourglass-half"></i></div>
          <div class="kpi-label">Restant à encaisser</div></div>
          <div class="kpi-value">${U.fmt(Math.max(0, totalDossiers - totalEncaisse), 0)} <small>${U.deviseSym(dev)}</small></div>
          <div class="kpi-foot">Soldes clients véhicules</div></div>
      </div>

      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un véhicule, châssis, client…" value="${U.esc(state.q)}"></div>
        <select id="fPays"><option value="">Toutes origines</option>
          ${PAYS.map(x => `<option${state.pays === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
        <select id="fSt"><option value="">Tous statuts</option>
          ${STATUTS.map(x => `<option${state.statut === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
      </div>

      <div class="card"><div class="card-body tight">
        ${rows.length ? `<div class="table-wrap"><table class="data">
          <thead><tr><th>Dossier</th><th>Client</th><th>Véhicule</th><th>Origine</th>
            <th class="num">Total</th><th class="num">Avancé</th><th class="num">Restant</th><th>Avancement</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>${rows.map(v => {
            const total = BIZ.vehiculeTotal(v), paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
            const reste = Math.max(0, total - paye);
            const pc = U.pct(paye, total);
            return `<tr data-id="${U.esc(v.id)}">
              <td><span class="docno">${U.esc(v.numero || '—')}</span>
                ${v.numero_commande ? `<div class="cell-sub">BC ${U.esc(v.numero_commande)}</div>` : ''}
                <div class="cell-sub">${U.date(v.date)}</div>
                <div style="margin-top:4px"><span class="badge ${UI.statutClass(v.statut)}">${U.esc(v.statut || 'Commande')}</span></div></td>
              <td class="cell-title">${U.esc(v.client_nom || '—')}<div class="cell-sub">${U.esc(v.client_telephone || '')}</div></td>
              <td class="cell-m"><strong>${U.esc([v.marque, v.modele].filter(Boolean).join(' ') || '—')}</strong>
                <div class="cell-sub">${U.esc(v.annee || '')}${v.chassis ? ' · ' + U.esc(v.chassis) : ''}</div></td>
              <td class="cell-m"><span class="chip plain">${U.esc(v.pays_origine || '—')}</span></td>
              <td class="num strong">${U.fmt(total, 0)} ${U.deviseSym(v.devise || dev)}</td>
              <td class="num" style="color:#0f7a52">${U.fmt(paye, 0)}</td>
              <td class="num strong" style="color:${reste > 0.01 ? '#b0242d' : '#0f7a52'}">${U.fmt(reste, 0)}</td>
              <td class="cell-m"><div class="progress ${pc >= 99.9 ? 'g' : ''}" style="width:76px"><span style="width:${pc}%"></span></div>
                <div class="cell-sub">${U.fmt(pc, 0)} %</div></td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="dossier" title="Ouvrir le dossier"><i class="fa-solid fa-folder-open"></i></button>
                <button class="btn-icon" data-a="edit" title="Modifier"><i class="fa-solid fa-pen"></i></button>
                <button class="btn-icon" data-a="pdf" title="${BIZ.estCotation(v) ? 'Cotation PDF' : 'Bon de commande PDF'}"><i class="fa-solid fa-file-pdf"></i></button>
                <button class="btn-icon danger" data-a="del" title="Supprimer"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}</tbody></table></div>` : UI.empty(
            state.q || state.statut || state.pays ? 'Aucun dossier trouvé' : 'Aucun dossier véhicule',
            state.q || state.statut || state.pays ? 'Modifiez les filtres.' : 'Créez une cotation : prix, fret rendu Kinshasa et douane/TVA sont calculés automatiquement. Elle devient un bon de commande dès que le client accepte.',
            '<button class="btn btn-primary btn-sm" onclick="document.getElementById(\'btnNew\').click()"><i class="fa-solid fa-car"></i> Nouvelle cotation</button>')}
      </div></div>`;

    const qEl = p.querySelector('#q');
    if (qEl) qEl.oninput = U.debounce(e => { state.q = e.target.value; render(); const n = state.page.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 280);
    p.querySelector('#fPays').onchange = e => { state.pays = e.target.value; render(); };
    p.querySelector('#fSt').onchange = e => { state.statut = e.target.value; render(); };

    p.querySelectorAll('tbody tr').forEach(tr => {
      const v = state.vehicules.find(x => String(x.id) === tr.dataset.id);
      if (!v) return;
      tr.querySelectorAll('[data-a]').forEach(b => {
        b.onclick = async (e) => {
          e.stopPropagation();
          const a = b.dataset.a;
          if (a === 'dossier') dossier(v);
          if (a === 'edit') editer(v);
          if (a === 'pdf') pdfBon(v);
          if (a === 'del') {
            const ok = await UI.confirm({ title: 'Supprimer le dossier', message: `Supprimer ${v.numero} (${v.marque} ${v.modele}) ? Les paiements enregistrés sont conservés.`, confirm: 'Supprimer', danger: true });
            if (!ok) return;
            try { await DB.remove('vehicules', v.id); UI.toast('Dossier supprimé'); reload(); }
            catch (err) { UI.toast('Suppression impossible : ' + err.message, 'err'); }
          }
        };
      });
    });
  }

  /* Aperçu du document du dossier : cotation ou bon de commande selon l'étape.
     `force` permet de revoir la cotation même après acceptation. */
  function pdfBon(v, paiements, force) {
    const cot = force ? force === 'cotation' : BIZ.estCotation(v);
    const paye = paiements != null ? paiements : BIZ.encaisseVehicule(state.factures, state.paiements, v);
    const html = cot ? DOC.cotation(v, paye) : DOC.vehicule(v, paye);
    const numero = cot ? (v.numero || '—') : (v.numero_commande || v.numero || '—');
    const veh = [v.marque, v.modele, v.annee].filter(Boolean).join(' ');
    apercu(html, {
      title: (cot ? TITRES.cotation : TITRES.vehicule) + ' ' + numero,
      subtitle: veh + ' — ' + (v.client_nom || ''),
      filename: nomFichier(cot ? 'Cotation-vehicule' : 'Bon-commande-vehicule', numero),
      /* Le PDF est joint par WhatsApp/e-mail grâce à ces informations */
      tel: v.client_telephone || '',
      email: v.client_email || '',
      texte: (function () {
        const total = BIZ.vehiculeTotal(v);
        return `*${Settings.current.nom}*\n${cot ? 'COTATION' : 'BON DE COMMANDE VÉHICULE'} N° ${numero}\n\nClient : ${v.client_nom || '—'}\nVéhicule : ${veh}\nOrigine : ${v.pays_origine || '—'}${cot ? `\nValable jusqu'au : ${U.date(v.validite || U.addDays(v.date || U.today(), 15))}` : ''}\n\nPrix véhicule : ${U.money(v.prix_vehicule, v.devise)}\nFret Kinshasa : ${U.money(v.fret, v.devise)}\nDouane + Taxes : ${U.money(BIZ.vehiculeDouane(v), v.devise)}${BIZ.vehiculeManutention(v) > 0 ? `\nManutention : ${U.money(BIZ.vehiculeManutention(v), v.devise)}` : ''}${(v.tva_active && BIZ.vehiculeTvaTaux(v) > 0) ? `\nTVA ${U.fmt(BIZ.vehiculeTvaTaux(v), 0)} % : ${U.money(BIZ.vehiculeTva(v), v.devise)}` : ''}\n*Coût général TTC : ${U.money(total, v.devise)}*${cot ? '\n\n_Cette cotation ne vaut pas commande : elle devient un bon de commande après votre accord._' : `\nAvancé : ${U.money(paye, v.devise)}\n*Restant : ${U.money(total - paye, v.devise)}*`}`;
      })()
    });
  }

  /* ================= Acceptation de la cotation → bon de commande =========
     Tant que le client n'a pas accepté, le dossier reste une cotation (COT-).
     À l'acceptation on attribue un numéro de bon de commande (BCV-) sans
     jamais réécrire le numéro de la cotation : les deux références coexistent. */
  async function accepterCotation(v) {
    const dev = v.devise || Settings.current.devise;
    const total = BIZ.vehiculeTotal(v);
    const veh = [v.marque, v.modele, v.annee].filter(Boolean).join(' ') || 'Véhicule';

    UI.modal({
      size: 'md',
      title: 'Accepter la cotation ' + (v.numero || ''),
      subtitle: 'Le dossier devient une commande ferme : un numéro de bon de commande lui est attribué.',
      body: `
        <div class="alert info" style="margin-bottom:14px">
          <i class="fa-solid fa-file-signature"></i>
          <div><strong>${U.esc(veh)}</strong> — ${U.esc(v.client_nom || '')}<br>
            Coût général TTC <strong>${U.money(total, dev)}</strong> · cotation du ${U.date(v.date)}</div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Date d’acceptation (date de la commande)</label>
            <input type="date" id="ac_date" value="${U.today()}"></div>
          <div class="field"><label>Statut après acceptation</label>
            <select id="ac_statut">
              <option value="Commande" selected>Commande — en attente de l’acompte</option>
              <option value="En transit">En transit — véhicule déjà en route</option>
              <option value="Arrivé">Arrivé à Kinshasa</option>
            </select></div>
          <div class="field span-2"><label>Note interne (facultatif)</label>
            <input type="text" id="ac_note" placeholder="Ex. accord reçu par WhatsApp, acompte annoncé le…"></div>
        </div>
        <div class="hint" style="margin-top:10px">La cotation ${U.esc(v.numero || '')} est conservée comme référence. Les factures d’acompte et la facture finale se créent ensuite depuis le dossier.</div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-check"></i> Accepter et créer le bon de commande</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const btn = e.currentTarget; btn.disabled = true;
          try {
            /* Numéro de bon de commande distinct de celui de la cotation */
            const numeroCommande = v.numero_commande || prochainNumeroCommande();
            const note = b.querySelector('#ac_note').value.trim();
            const maj = Object.assign({}, v, {
              numero_commande: numeroCommande,
              date_commande: b.querySelector('#ac_date').value || U.today(),
              statut: b.querySelector('#ac_statut').value,
              notes: note ? ((v.notes ? v.notes + ' — ' : '') + note) : (v.notes || '')
            });
            await DB.update('vehicules', v.id, maj);
            UI.toast('Bon de commande ' + numeroCommande + ' créé');
            close();
            await reload();
            const frais = state.vehicules.find(x => String(x.id) === String(v.id));
            if (frais) pdfBon(frais);
          } catch (err) {
            UI.toast('Acceptation impossible : ' + err.message, 'err', 5000);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ================= Bon de livraison du véhicule ================= */
  /* Aperçu / impression / partage d'un bon de livraison déjà enregistré */
  function ouvrirBonLivraison(bl, v) {
    const html = DOC.livraison(bl);
    const veh = v ? [v.marque, v.modele, v.annee].filter(Boolean).join(' ') : '';
    const texte = `*${Settings.current.nom}*\nBON DE LIVRAISON N° ${bl.numero}\n\nClient : ${bl.client_nom || '—'}\nDate : ${U.date(bl.date)}${veh ? `\nVéhicule : ${veh}` : ''}\n\n${BIZ.lignes(bl.lignes).map(x => `• ${x.designation}`).join('\n')}`;
    apercu(html, {
      title: TITRES.livraison + ' ' + bl.numero,
      subtitle: bl.client_nom || '',
      filename: nomFichier('Bon-livraison', bl.numero),
      tel: bl.client_telephone || (v && v.client_telephone) || '',
      email: (v && v.client_email) || bl.client_email || '',
      texte
    });
  }

  /* Formulaire de remise : pré-rempli avec le véhicule du dossier,
     il crée le bon de livraison puis passe le dossier en « Livré ». */
  function livrerVehicule(v, reste) {
    const dev = v.devise || Settings.current.devise;
    const total = BIZ.vehiculeTotal(v);
    const paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
    const vehiculeTxt = [v.marque, v.modele, v.annee].filter(Boolean).join(' ') || 'Véhicule';
    const designation = vehiculeTxt
      + (v.chassis ? ' — châssis ' + v.chassis : '')
      + (v.couleur ? ' — ' + v.couleur : '');
    /* Adresse : celle du dossier, sinon celle de la fiche client */
    const fiche = (state.clients || []).find(c => String(c.id) === String(v.client_id)) || {};
    const adresse = v.client_adresse || fiche.adresse || '';

    UI.modal({
      size: 'md',
      title: 'Bon de livraison — ' + vehiculeTxt,
      subtitle: 'Remise du véhicule au client. Le bon atteste la livraison (aucun montant n’y figure).',
      body: `
        <div class="alert info" style="margin-bottom:14px">
          <i class="fa-solid fa-car-side"></i>
          <div><strong>Dossier ${U.esc(v.numero)}</strong> — ${U.esc(v.client_nom || '')}<br>
            Coût général TTC ${U.money(total, dev)} · déjà versé ${U.money(paye, dev)}${reste > 0.01 ? ` · reste ${U.money(reste, dev)}` : ' · <strong>payé intégralement</strong>'}</div>
        </div>
        <div class="form-grid">
          <div class="field"><label>Date de livraison</label><input type="date" id="bl_date" value="${U.today()}"></div>
          <div class="field"><label>Transporteur / livreur</label><input type="text" id="bl_trans" placeholder="Enlèvement sur place"></div>
          <div class="field span-2"><label>Adresse de livraison</label>
            <input type="text" id="bl_adr" value="${U.esc(adresse)}" placeholder="Lieu de remise du véhicule"></div>
          <div class="field span-2"><label>Nom du réceptionnaire</label>
            <input type="text" id="bl_recep" value="${U.esc(v.client_nom || '')}" placeholder="Personne qui reçoit les clés"></div>
          <div class="field span-2"><label>Objet du bon</label>
            <input type="text" id="bl_objet" value="${U.esc('Remise du véhicule ' + vehiculeTxt + ' — dossier ' + v.numero)}"></div>
          <div class="field span-2"><label>Observations (état du véhicule, accessoires remis)</label>
            <textarea id="bl_notes" placeholder="Ex. Clés (2), carte grise, tapis, roue de secours…"></textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-truck-fast"></i> Générer le bon</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const btn = e.currentTarget; btn.disabled = true;
          try {
            const numero = await NUM.next('livraisons', 'BL');
            const bl = {
              id: U.uid(), numero,
              vehicule_id: v.id, facture_id: '', commande_id: '',
              client_nom: v.client_nom || '',
              client_telephone: v.client_telephone || '',
              client_email: v.client_email || '',
              client_adresse: b.querySelector('#bl_adr').value.trim(),
              date: b.querySelector('#bl_date').value || U.today(),
              objet: b.querySelector('#bl_objet').value.trim(),
              lignes: [{ designation, quantite: 1, unite: 'U', prix: 0 }],
              transporteur: b.querySelector('#bl_trans').value.trim(),
              receptionnaire: b.querySelector('#bl_recep').value.trim(),
              notes: b.querySelector('#bl_notes').value.trim()
            };
            await DB.save('livraisons', bl);
            /* Le dossier passe en « Livré » (sauf s'il a été annulé) */
            if (v.statut !== 'Annulé') {
              await DB.update('vehicules', v.id, Object.assign({}, v, { statut: 'Livré' }));
            }
            UI.toast('Bon de livraison ' + numero + ' généré');
            close();
            await reload();
            ouvrirBonLivraison(bl, v);
          } catch (err) {
            UI.toast('Génération impossible : ' + err.message, 'err', 5000);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ================= Factures du dossier =================
     Une facture déjà émise reste toujours rouvrable : le client peut l'avoir
     perdue et il suffit de la lui renvoyer (PDF, impression, WhatsApp, e-mail). */
  function ouvrirFacture(f) {
    if (!f) return;
    Forms.voirFacture(f, {
      factures: state.factures,
      paiements: state.paiements,
      onRefresh: () => reload()
    });
  }

  /* Plusieurs acomptes sur un dossier : on laisse choisir lequel renvoyer. */
  function choisirFacture(liste, titre) {
    if (!liste || !liste.length) return;
    if (liste.length === 1) { ouvrirFacture(liste[0]); return; }
    const dev = Settings.current.devise;
    UI.modal({
      size: 'sm',
      title: titre || 'Choisir la facture',
      subtitle: 'Chaque facture reste consultable et partageable à tout moment.',
      body: `<div class="mini-list">${liste.map(f => {
        const c = BIZ.compute(f);
        return `<button class="mini-item" type="button" data-fac="${U.esc(f.id)}">
          <div class="mini-ic"><i class="fa-solid fa-file-invoice"></i></div>
          <div class="mini-main" style="text-align:left">
            <div class="mini-title">${U.esc(f.numero)}</div>
            <div class="mini-sub">${U.date(f.date)} · ${U.esc((TITRES[f.type] || '').toLowerCase())}</div>
          </div>
          <div class="mini-val">${U.money(c.net, f.devise || dev)}</div>
        </button>`;
      }).join('')}</div>`,
      footer: `<button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelectorAll('[data-fac]').forEach(el => {
          el.onclick = () => {
            const f = liste.find(x => String(x.id) === String(el.dataset.fac));
            close();
            ouvrirFacture(f);
          };
        });
      }
    });
  }

  /* Après l'émission d'une facture depuis le dossier, on l'affiche
     immédiatement (PDF, impression, WhatsApp, e-mail) : c'est le document
     que le client attend, pas le bon de commande. */
  async function apresEmissionFacture(facture) {
    await reload();
    if (!facture) return;
    const frais = state.factures.find(x => String(x.id) === String(facture.id)) || facture;
    ouvrirFacture(frais);
  }

  /* ================= Rattrapage des factures manquantes =================
     Des dossiers ont reçu des paiements avant que la facturation automatique
     n'existe : l'argent est encaissé, mais aucune facture ne le justifie.
     À l'ouverture du dossier, on émet la facture qui manque (acompte si le
     dossier n'est pas soldé, finale s'il l'est), datée du jour du versement.
     La fonction sous-jacente étant idempotente, un dossier déjà à jour ne
     produit rien ; on mémorise en plus les dossiers traités pour ne pas
     relire la base à chaque ouverture. */
  const rattrapageFaits = new Set();
  const rattrapageEnCours = new Set();

  async function rattraperFactures(v) {
    if (!v || !v.id) return false;
    const cle = String(v.id);
    /* Un double clic ne doit pas produire deux factures : la clé est
       réservée avant toute lecture, pas seulement après écriture. */
    if (rattrapageFaits.has(cle) || rattrapageEnCours.has(cle)) return false;
    /* Réservé aux profils qui peuvent écrire : un lecteur ne doit pas
       déclencher d'émission de document en consultant un dossier. */
    if (!window.SGT_AUTH || typeof SGT_AUTH.peutEcrire !== 'function' || !SGT_AUTH.peutEcrire()) return false;
    if (BIZ.estCotation(v)) return false;

    rattrapageEnCours.add(cle);
    try {
      const paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
      if (!(paye > 0.01)) { rattrapageFaits.add(cle); return false; }

      const mm = String(v.client_nom || '').trim().toLowerCase();
      const duDossier = (state.factures || []).filter(f => {
        if (f.vehicule_id) return String(f.vehicule_id) === String(v.id);
        return !!mm && String(f.client_nom || '').trim().toLowerCase() === mm;
      });
      const dejaFacture = duDossier
        .filter(f => f.type === 'acompte' || f.type === 'finale')
        .reduce((s, f) => s + BIZ.compute(f).total, 0);

      const total = BIZ.vehiculeTotal(v);
      const solde = paye + 0.01 >= total;
      const manque = solde ? (total - dejaFacture) : (paye - dejaFacture);
      if (!(manque > 0.01)) { rattrapageFaits.add(cle); return false; }

      const f = await Forms.facturerApresPaiement(v, { rattrapage: true });
      rattrapageFaits.add(cle);
      if (!f) return false;
      await reload();
      return true;
    } catch (e) {
      console.error('Rattrapage de facture impossible', e);
      return false;
    } finally {
      rattrapageEnCours.delete(cle);
    }
  }

  /* ================= Dossier véhicule (vue détaillée) ================= */
  async function dossier(v) {
    /* Une facture manquante est émise avant l'affichage : le dossier
       s'ouvre alors avec son document déjà en place. */
    try { if (await rattraperFactures(v)) v = state.vehicules.find(x => String(x.id) === String(v.id)) || v; }
    catch (e) { /* l'ouverture du dossier ne doit jamais échouer pour cela */ }
    const dev = v.devise || Settings.current.devise;
    const estCotation = BIZ.estCotation(v);
    const total = BIZ.vehiculeTotal(v);
    const paye = BIZ.encaisseVehicule(state.factures, state.paiements, v);
    const reste = Math.max(0, total - paye);
    const pc = U.pct(paye, total);
    const paysV = state.paiements.filter(p => String(p.vehicule_id) === String(v.id))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
    /* Un bon de livraison déjà émis pour ce dossier ? */
    const blExistant = (state.livraisons || []).filter(l => String(l.vehicule_id) === String(v.id))
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
    const solde = reste <= 0.01;
    /* Factures rattachées à CE dossier. Le rattachement se fait par
       vehicule_id : deux dossiers du même client ne doivent jamais partager
       leurs factures. Les factures anciennes, créées avant l'existence de
       vehicule_id, restent reconnues par le nom du client. */
    const facsV = state.factures.filter(f => {
      if (f.vehicule_id) return String(f.vehicule_id) === String(v.id);
      const mm = String(f.client_nom || '').trim().toLowerCase();
      return !!mm && mm === String(v.client_nom || '').trim().toLowerCase();
    }).sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const numCotation = v.numero || '—';
    /* Dossiers récents : la cotation (COT-) et le bon de commande (BCV-)
       coexistent. Anciens dossiers : le numéro BCV- est resté dans `numero`.
       On retombe donc sur BIZ.numeroVehicule() pour ne jamais afficher « — ». */
    const numCommande = v.numero_commande || (estCotation ? '' : BIZ.numeroVehicule(v));
    const nbAcomptes = facsV.filter(f => f.type === 'acompte').length;
    const nbFinale = facsV.filter(f => f.type === 'finale').length;
    /* Chaque étape franchie peut être rouverte et partagée (PDF, WhatsApp, e-mail) */
    const etape = (fait, libelle, sous, action) => `
      <div class="chain-step${fait ? ' done' : ''}${action ? ' actionnable' : ''}"${action
        ? ` data-doc-open="${action}" role="button" tabindex="0" title="Revoir le document et le partager"`
        : ''}>
        <i class="fa-solid ${fait ? 'fa-circle-check' : 'fa-circle'}"></i>
        <div><strong>${U.esc(libelle)}</strong>${sous ? `<span>${U.esc(sous)}</span>` : ''}</div>
      </div>`;

    UI.modal({
      size: 'lg',
      title: estCotation ? 'Cotation ' + numCotation : 'Dossier ' + (numCommande || numCotation),
      subtitle: `${[v.marque, v.modele, v.annee].filter(Boolean).join(' ')} · ${v.client_nom || ''}`,
      body: `
        <div class="chain">
          ${etape(true, 'Cotation', numCotation, 'cotation')}
          ${etape(!estCotation, 'Bon de commande', numCommande || (estCotation ? 'à accepter' : '—'), estCotation ? '' : 'commande')}
          ${etape(nbAcomptes > 0, 'Facture acompte', nbAcomptes ? nbAcomptes + (nbAcomptes > 1 ? ' émises' : ' émise') : '', nbAcomptes ? 'acomptes' : '')}
          ${etape(nbFinale > 0, 'Facture finale', nbFinale ? 'émise' : '', nbFinale ? 'finale' : '')}
          ${etape(!!blExistant, 'Bon de livraison', blExistant ? blExistant.numero : '')}
        </div>
        <div class="hint" style="margin:-4px 0 14px">
          <i class="fa-solid fa-hand-pointer"></i>
          Cliquez sur <strong>Cotation</strong>${estCotation ? '' : ' ou <strong>Bon de commande</strong>'} pour revoir le document à tout moment et l’envoyer au client (PDF, WhatsApp, e-mail).
        </div>

        <div class="grid grid-2" style="gap:14px">
          <div class="fieldset">
            <div class="doc-label">Véhicule</div>
            <div class="stat-line"><span>Origine</span><strong>${U.esc(v.pays_origine || '—')}</strong></div>
            <div class="stat-line"><span>Châssis / VIN</span><strong>${U.esc(v.chassis || '—')}</strong></div>
            <div class="stat-line"><span>Couleur</span><strong>${U.esc(v.couleur || '—')}</strong></div>
            <div class="stat-line"><span>Statut</span><strong>${U.esc(v.statut || 'Cotation')}</strong></div>
            ${estCotation
              ? `<div class="stat-line"><span>Cotation valable jusqu’au</span><strong>${U.date(v.validite || U.addDays(v.date || U.today(), 15))}</strong></div>`
              : `<div class="stat-line"><span>Commande acceptée le</span><strong>${v.date_commande ? U.date(v.date_commande) : '—'}</strong></div>`}
            <div class="stat-line"><span>Arrivée prévue</span><strong>${v.date_arrivee ? U.date(v.date_arrivee) : '—'}</strong></div>
          </div>
          <div class="fieldset">
            <div class="doc-label">Décomposition du prix</div>
            <div class="stat-line"><span>Prix du véhicule</span><strong>${U.money(v.prix_vehicule, dev)}</strong></div>
            <div class="stat-line"><span>Fret rendu Kinshasa</span><strong>${U.money(v.fret, dev)}</strong></div>
            <div class="stat-line"><span>Douane + Taxes</span><strong>${U.money(BIZ.vehiculeDouane(v), dev)}</strong></div>
            ${U.n(v.autres_frais) ? `<div class="stat-line"><span>Autres frais</span><strong>${U.money(v.autres_frais, dev)}</strong></div>` : ''}
            ${BIZ.vehiculeManutention(v) > 0 ? `<div class="stat-line"><span>Manutention</span><strong>${U.money(BIZ.vehiculeManutention(v), dev)}</strong></div>` : ''}
            <div class="stat-line"><span>Sous-total hors TVA</span><strong>${U.money(BIZ.vehiculeSousTotal(v), dev)}</strong></div>
            ${(v.tva_active && BIZ.vehiculeTvaTaux(v) > 0) ? `<div class="stat-line"><span>TVA ${U.fmt(BIZ.vehiculeTvaTaux(v), 0)} % (sur le total)</span><strong>${U.money(BIZ.vehiculeTva(v), dev)}</strong></div>` : ''}
            <div class="stat-line" style="border-top:1px solid var(--line);padding-top:7px"><span><strong>Coût général TTC</strong></span><strong>${U.money(total, dev)}</strong></div>
          </div>
        </div>

        ${estCotation ? `
        <div class="card" style="margin-top:14px;box-shadow:none">
          <div class="card-body">
            <div class="alert info" style="margin-bottom:0">
              <i class="fa-solid fa-file-signature"></i>
              <div><strong>Cotation en attente d’accord.</strong> Aucun paiement n’est attendu à ce stade.
                Valable jusqu’au <strong>${U.date(v.validite || U.addDays(v.date || U.today(), 15))}</strong>.
                Dès que le client accepte, cliquez sur <strong>« Accepter la cotation »</strong> : le bon de commande est créé et la facture d’acompte devient possible.</div>
            </div>
          </div>
        </div>` : `
        <div class="card" style="margin-top:14px;box-shadow:none">
          <div class="card-body">
            <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap">
              <div>
                <div class="kpi-label">Montant avancé</div>
                <div style="font-size:21px;font-weight:800;color:#0f7a52">${U.money(paye, dev)}</div>
              </div>
              <div style="text-align:right">
                <div class="kpi-label">Montant restant</div>
                <div style="font-size:21px;font-weight:800;color:${reste > 0.01 ? '#b0242d' : '#0f7a52'}">${U.money(reste, dev)}</div>
              </div>
            </div>
            <div class="progress ${pc >= 99.9 ? 'g' : ''}" style="margin-top:11px;height:8px"><span style="width:${pc}%"></span></div>
            <div class="hint" style="margin-top:5px">${U.fmt(pc, 1)} % réglé sur ${U.money(total, dev)}</div>
            ${solde
              ? `<div class="alert info" style="margin-top:11px"><i class="fa-solid fa-circle-check" style="color:#0f7a52"></i><div><strong>Paiement intégral reçu.</strong> Le bon de livraison est accessible en bas : générez-le dès que le véhicule est remis au client.</div></div>`
              : `<div class="alert" style="margin-top:11px"><i class="fa-solid fa-hourglass-half"></i><div>Reste à encaisser <strong>${U.money(reste, dev)}</strong>. Le bon de livraison reste disponible, avec une confirmation.</div></div>`}
          </div>
        </div>`}

        <div class="section-label" style="margin-top:16px">Documents du dossier (${facsV.length})</div>
        ${facsV.length ? `<div class="mini-list">${facsV.map(f => {
          const c = BIZ.compute(f);
          return `<div class="mini-item mini-click" data-fac-open="${U.esc(f.id)}" role="button" tabindex="0"
              title="Rouvrir ${U.esc(f.numero)} — PDF, impression, WhatsApp, e-mail">
            <div class="mini-ic"><i class="fa-solid fa-file-invoice"></i></div>
            <div class="mini-main"><div class="mini-title">${U.esc(f.numero)} · ${U.esc((TITRES[f.type] || '').toLowerCase())}</div>
              <div class="mini-sub">${U.date(f.date)} · ${U.esc(f.statut)}</div></div>
            <div class="mini-val">${U.money(c.net, f.devise || dev)}</div>
            <i class="fa-solid fa-arrow-up-right-from-square mini-open"></i>
          </div>`;
        }).join('')}</div>` : `<p class="small muted">${estCotation
          ? 'Aucune facture : une cotation est une proposition de prix. Acceptez-la pour ouvrir le bon de commande et émettre la facture d’acompte.'
          : 'Aucune facture émise sur ce dossier. Utilisez « Facture acompte » ci-dessous.'}</p>`}
        ${facsV.length ? `<div class="hint" style="margin-top:7px"><i class="fa-solid fa-hand-pointer"></i>
          Cliquez sur une facture pour la rouvrir et la renvoyer au client, même longtemps après son émission.</div>` : ''}

        <div class="section-label" style="margin-top:16px">Paiements reçus (${paysV.length})</div>
        ${paysV.length ? `<div class="mini-list scroll-y">${paysV.map((p, i) => `
          <div class="mini-item"><div class="mini-ic" style="background:#e6f5ee;color:#0f7a52"><i class="fa-solid fa-arrow-down"></i></div>
            <div class="mini-main"><div class="mini-title">${U.esc(p.mode || 'Paiement')}${p.reference ? ' · ' + U.esc(p.reference) : ''}</div>
              <div class="mini-sub">${U.date(p.date)}${p.note ? ' · ' + U.esc(p.note) : ''}</div></div>
            <div style="display:flex;align-items:center;gap:6px">
              <div class="mini-val" style="color:#0f7a52">${U.money(p.montant, p.devise)}</div>
              <button class="btn-icon" data-delpay="${U.esc(p.id)}" title="Supprimer le paiement"><i class="fa-solid fa-xmark" style="font-size:11px"></i></button>
            </div>
          </div>`).join('')}</div>` : '<p class="small muted">Aucun paiement enregistré.</p>'}

        ${v.notes ? `<div class="alert info" style="margin-top:14px"><i class="fa-solid fa-note-sticky"></i><div>${U.esc(v.notes)}</div></div>` : ''}`,
      footer: estCotation ? `
        <button class="btn btn-sm" data-act="pdf"><i class="fa-solid fa-file-pdf"></i> Voir la cotation</button>
        <button class="btn btn-sm btn-gold" data-act="accepter"><i class="fa-solid fa-check"></i> Accepter la cotation</button>
        <div class="spacer"></div>
        <button class="btn btn-primary btn-sm" data-act="close">Fermer</button>` : `
        <button class="btn btn-sm" data-act="cotation"><i class="fa-solid fa-file-signature"></i> Cotation</button>
        <button class="btn btn-sm" data-act="pdf"><i class="fa-solid fa-file-pdf"></i> Bon de commande</button>
        <button class="btn btn-sm" data-act="acompte"><i class="fa-solid fa-money-bill-wave"></i> Facture acompte</button>
        ${reste > 0.01 ? `<button class="btn btn-sm btn-gold" data-act="pay"><i class="fa-solid fa-plus"></i> Paiement</button>`
          : `<button class="btn btn-sm btn-gold" data-act="finale"><i class="fa-solid fa-check"></i> Facture finale</button>`}
        <button class="btn btn-sm${solde && !blExistant ? ' btn-gold' : ''}" data-act="bl"><i class="fa-solid fa-truck-fast"></i> ${blExistant ? 'Voir le bon de livraison' : 'Bon de livraison'}</button>
        <div class="spacer"></div>
        <button class="btn btn-primary btn-sm" data-act="close">Fermer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        b.querySelector('[data-act=pdf]').onclick = () => { close(); pdfBon(v); };

        /* --- Chaîne documentaire : chaque étape franchie est consultable et
           partageable (PDF, impression, WhatsApp, e-mail), exactement comme
           les autres documents du dossier. Une facture perdue par le client
           peut donc toujours être renvoyée. --- */
        const ouvrirEtape = (kind) => {
          close();                                            // on libère la modale du dossier
          if (kind === 'acomptes') {
            choisirFacture(facsV.filter(f => f.type === 'acompte'), 'Factures d’acompte du dossier');
            return;
          }
          if (kind === 'finale') {
            choisirFacture(facsV.filter(f => f.type === 'finale'), 'Facture finale du dossier');
            return;
          }
          pdfBon(v, null, kind);
        };
        b.querySelectorAll('[data-doc-open]').forEach(el => {
          el.onclick = () => ouvrirEtape(el.dataset.docOpen);
          el.onkeydown = (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ouvrirEtape(el.dataset.docOpen); }
          };
        });

        /* Chaque facture de la liste s'ouvre d'un clic (PDF, WhatsApp, e-mail) */
        b.querySelectorAll('[data-fac-open]').forEach(el => {
          el.onclick = () => {
            const f = facsV.find(x => String(x.id) === String(el.dataset.facOpen));
            close();
            ouvrirFacture(f);
          };
        });

        /* Raccourci explicite en pied : revoir la cotation même après acceptation */
        const cotBtn = b.querySelector('[data-act=cotation]');
        if (cotBtn) cotBtn.onclick = () => ouvrirEtape('cotation');

        /* --- Cotation : seul l'accord du client fait avancer le dossier --- */
        const acc = b.querySelector('[data-act=accepter]');
        if (acc) acc.onclick = () => { close(); accepterCotation(v); };

        /* Le bouton « Paiement » n'existe plus quand le dossier est soldé
           (remplacé par « Facture finale ») : on teste avant de lier.
           Après enregistrement, la facture du paiement est produite
           automatiquement puis présentée, comme le bon de commande. */
        const payBtn = b.querySelector('[data-act=pay]');
        if (payBtn) payBtn.onclick = () => {
          close();
          Forms.paiementModal({
            vehicule: v, reste,
            onSaved: async () => {
              await reload();
              const frais = state.vehicules.find(x => String(x.id) === String(v.id)) || v;
              const facture = await Forms.facturerApresPaiement(frais);
              await reload();
              if (facture) {
                const enregistree = state.factures.find(x => String(x.id) === String(facture.id)) || facture;
                ouvrirFacture(enregistree);
              }
            }
          });
        };
        /* Plus de « Facture proforma » : la cotation en tient lieu, et les
           factures d'acompte partent du bon de commande accepté. */
        const profBtn = b.querySelector('[data-act=proforma]');
        if (profBtn) profBtn.onclick = () => {
          close();
          Forms.factureEditor({
            clients: state.clients,
            facture: {
              type: 'proforma', numero: '', client_id: v.client_id || '', client_nom: v.client_nom || '',
              client_telephone: v.client_telephone || '', client_email: v.client_email || '',
              client_adresse: '', devise: dev, date: U.today(), echeance: U.addDays(U.today(), 15),
              objet: 'Importation ' + [v.marque, v.modele, v.annee].filter(Boolean).join(' ') + ' — ' + (v.pays_origine || ''),
              lignes: [
                { designation: [v.marque, v.modele, v.annee].filter(Boolean).join(' ') + ' — véhicule (châssis ' + (v.chassis || 'n/a') + ')', quantite: 1, unite: 'U', prix: U.n(v.prix_vehicule) },
                { designation: 'Fret du véhicule rendu Kinshasa', quantite: 1, unite: 'Forfait', prix: U.n(v.fret) },
                { designation: 'Douane (RDC)', quantite: 1, unite: 'Forfait', prix: BIZ.vehiculeDouane(v) },
                ...(U.n(v.autres_frais) ? [{ designation: 'Autres frais (transit, immatriculation)', quantite: 1, unite: 'Forfait', prix: U.n(v.autres_frais) }] : []),
                ...(BIZ.vehiculeManutention(v) > 0 ? [{ designation: 'Manutention', quantite: 1, unite: 'Forfait', prix: BIZ.vehiculeManutention(v) }] : [])
              ],
              remise: 0, tva_taux: (v.tva_active && BIZ.vehiculeTvaTaux(v) > 0) ? BIZ.vehiculeTvaTaux(v) : 0, deja_paye: paye, statut: 'envoyee', vehicule_id: v.id, parent_id: '', conditions: '', notes: ''
            },
            onSaved: () => reload()
          });
        };
        /* Ces boutons n'existent pas sur une cotation : on teste avant de lier,
           sinon le dossier cotation plante à l'ouverture. */
        const acompteBtn = b.querySelector('[data-act=acompte]');
        if (acompteBtn) acompteBtn.onclick = () => {
          close();
          const montant = Math.round(reste * 0.4 * 100) / 100;
          Forms.factureEditor({
            clients: state.clients,
            facture: {
              type: 'acompte', numero: '', client_id: v.client_id || '', client_nom: v.client_nom || '',
              client_telephone: v.client_telephone || '', client_email: v.client_email || '',
              client_adresse: '', devise: dev, date: U.today(), echeance: U.addDays(U.today(), 7),
              objet: 'Acompte sur dossier ' + v.numero + ' — ' + [v.marque, v.modele].filter(Boolean).join(' '),
              lignes: [{ designation: 'Acompte sur véhicule ' + [v.marque, v.modele, v.annee].filter(Boolean).join(' ') + ' (dossier ' + v.numero + ')', quantite: 1, unite: 'Forfait', prix: montant }],
              remise: 0, tva_taux: 0, deja_paye: 0, statut: 'envoyee', vehicule_id: v.id, conditions: '', notes: ''
            },
            onSaved: (f) => apresEmissionFacture(f)
          });
        };
        const blBtn = b.querySelector('[data-act=bl]');
        if (blBtn) blBtn.onclick = async () => {
          /* Bon déjà émis : on l'ouvre au lieu d'en créer un second */
          if (blExistant) { close(); ouvrirBonLivraison(blExistant, v); return; }
          if (!solde) {
            const ok = await UI.confirm({
              title: 'Dossier non soldé',
              message: `Il reste ${U.money(reste, dev)} à encaisser sur ce dossier. Générer le bon de livraison malgré tout ?`,
              confirm: 'Continuer'
            });
            if (!ok) return;
          }
          close();
          livrerVehicule(v, reste);
        };
        const fin = b.querySelector('[data-act=finale]');
        if (fin) fin.onclick = () => {
          close();
          Forms.factureEditor({
            clients: state.clients,
            facture: {
              type: 'finale', numero: '', client_id: v.client_id || '', client_nom: v.client_nom || '',
              client_telephone: v.client_telephone || '', client_email: v.client_email || '',
              client_adresse: '', devise: dev, date: U.today(), echeance: U.today(),
              objet: 'Solde dossier ' + v.numero + ' — ' + [v.marque, v.modele].filter(Boolean).join(' '),
              lignes: [{ designation: 'Solde du dossier véhicule ' + v.numero, quantite: 1, unite: 'Forfait', prix: 0 }],
              remise: 0, tva_taux: 0, deja_paye: paye, statut: 'envoyee', vehicule_id: v.id, conditions: '', notes: ''
            },
            onSaved: (f) => apresEmissionFacture(f)
          });
        };
        b.querySelectorAll('[data-delpay]').forEach(btn => btn.onclick = async () => {
          const ok = await UI.confirm({ title: 'Supprimer le paiement', message: 'Confirmer la suppression de ce paiement ? La trésorerie ne sera pas ajustée automatiquement.', confirm: 'Supprimer', danger: true });
          if (!ok) return;
          try { await DB.remove('paiements', btn.dataset.delpay); UI.toast('Paiement supprimé'); close(); reload(); }
          catch (e) { UI.toast('Suppression impossible : ' + e.message, 'err'); }
        });
      }
    });
  }

  /* ================= Formulaire dossier ================= */
  function editer(veh) {
    const isNew = !veh;
    const v = Object.assign({
      date: U.today(), devise: Settings.current.devise || 'USD', pays_origine: 'Dubaï (EAU)', statut: 'Cotation',
      prix_vehicule: 0, fret: 0, douane: 0, douane_tva: 0, autres_frais: 0,
      tva_active: false, tva_taux: 0
    }, veh || {});

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouvelle cotation véhicule' : 'Modifier ' + (v.numero || 'le dossier'),
      subtitle: 'Une cotation est une proposition de prix. Elle devient un bon de commande dès que le client l’accepte.',
      body: `
        <div class="form-grid">
          <div class="field"><label>N° de cotation</label>
            <input type="text" id="v_num" value="${U.esc(v.numero || '')}" placeholder="Généré automatiquement (COT-…)"></div>
          <div class="field"><label>Date de la cotation</label><input type="date" id="v_date" value="${U.esc(v.date || U.today())}"></div>
          <div class="field"><label>Valable jusqu’au</label>
            <input type="date" id="v_validite" value="${U.esc(v.validite || U.addDays(v.date || U.today(), 15))}">
            <span class="hint">Durée de validité des prix proposés au client (15 jours par défaut).</span></div>
          ${v.numero_commande ? `<div class="field"><label>Bon de commande émis</label>
            <div class="fieldset" style="padding:9px 12px"><strong style="font-size:14px">${U.esc(v.numero_commande)}</strong>
            <span style="display:block;font-size:10.6px;color:#6b7c93">le ${U.date(v.date_commande)}</span></div></div>` : ''}

          <div class="section-label span-2">Client</div>
          <div class="field span-2"><label>Client enregistré</label>
            <select id="v_client"><option value="">— Saisie libre —</option>
              ${state.clients.map(c => `<option value="${U.esc(c.id)}"${String(c.id) === String(v.client_id) ? ' selected' : ''}>${U.esc(c.nom)}</option>`).join('')}
            </select></div>
          <div class="field"><label>Nom du client <span class="req">*</span></label><input type="text" id="v_nom" value="${U.esc(v.client_nom || '')}"></div>
          <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(v.client_telephone || '')}</div>
          <div class="field span-2"><label>Adresse du client</label><input type="text" id="v_adresse" value="${U.esc(v.client_adresse || '')}" placeholder="Av. …, quartier, commune, ville"></div>
          <div class="field span-2"><label>E-mail</label><input type="email" id="v_email" value="${U.esc(v.client_email || '')}"></div>

          <div class="section-label span-2">Véhicule proposé</div>
          <div class="span-2"><div class="form-grid" style="gap:14px 16px">${window.SELEX.Car.html(v)}</div></div>
          <div class="field"><label>Châssis / VIN</label><input type="text" id="v_chassis" value="${U.esc(v.chassis || '')}"></div>
          <div class="field"><label>Pays d’origine</label>
            <select id="v_pays">${PAYS.map(p => `<option${v.pays_origine === p ? ' selected' : ''}>${p}</option>`).join('')}</select></div>

          <div class="section-label span-2">Montants (devise du dossier)</div>
          <div class="field"><label>Prix du véhicule</label><input type="number" step="any" min="0" id="v_prix" value="${U.n(v.prix_vehicule)}"></div>
          <div class="field"><label>Fret du véhicule rendu Kinshasa</label><input type="number" step="any" min="0" id="v_fret" value="${U.n(v.fret)}"></div>
          <div class="field"><label>Douane + Taxes</label>
            <input type="number" step="any" min="0" id="v_douane" value="${U.n(window.SELEX.BIZ.vehiculeDouane(v))}">
            <span class="hint">Vous saisissez vous-même le montant total des droits et taxes (douane + taxes). Aucun calcul automatique.</span></div>
          <div class="field"><label>Autres frais (transit, immatriculation)</label><input type="number" step="any" min="0" id="v_autres" value="${U.n(v.autres_frais)}"></div>
          <div class="field"><label>Devise</label>
            <select id="v_dev">
              <option value="USD"${v.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${v.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${v.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select></div>
          <div class="field"><label>Sous-total (hors TVA)</label>
            <div class="fieldset" style="padding:9px 12px"><strong id="v_soustotal" style="font-size:15px">—</strong></div></div>

          <div class="section-label span-2">Frais administratifs — manutention &amp; TVA</div>
          <div class="field">
            <label>Manutention</label>
            <input type="number" step="any" min="0" id="v_manutention" value="${U.n(v.manutention)}" placeholder="0">
            <span class="hint">Appliquée seulement si vous saisissez un montant. Laissez 0 pour ne rien ajouter.</span>
          </div>
          <div class="field">
            <label class="checkline" style="margin-top:19px"><input type="checkbox" id="v_tva_on"${v.tva_active ? ' checked' : ''}> Appliquer la TVA</label>
            <span class="hint">Aucune TVA n’est appliquée par défaut : c’est vous qui décidez.</span>
          </div>
          <div class="field"><label>Taux de TVA (%)</label>
            <input type="number" step="any" min="0" id="v_tva_taux" value="${U.n(window.SELEX.BIZ.vehiculeTvaTaux(v))}"${v.tva_active ? '' : ' disabled'} placeholder="0">
            <span class="hint">Calculée sur le sous-total (manutention incluse).</span></div>
          <div class="field"><label>Montant de la TVA</label>
            <div class="fieldset" style="padding:9px 12px"><strong id="v_tva_montant" style="font-size:15px">—</strong></div></div>
          <div class="field span-2"><label>Coût général TTC (sous-total + TVA)</label>
            <div class="fieldset" style="padding:10px 12px;background:var(--navy-800);border-color:var(--navy-800)">
              <strong id="v_total" style="font-size:18px;color:#fff">—</strong>
              <span style="display:block;font-size:10.6px;color:#9fb2c8;margin-top:3px;letter-spacing:.06em">TTC — toutes taxes comprises</span></div></div>

          <div class="section-label span-2">Suivi</div>
          <div class="field"><label>Statut</label>
            <select id="v_statut">${STATUTS.map(s => `<option${v.statut === s ? ' selected' : ''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Arrivée prévue à Kinshasa</label><input type="date" id="v_arrivee" value="${U.esc(v.date_arrivee || '')}"></div>
          <div class="field span-2"><label>Notes (conteneur, transitaire, suivi)</label><textarea id="v_notes">${U.esc(v.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer le dossier</button>`,
      onMount(b, close) {
        const ids = ['#v_prix', '#v_fret', '#v_douane', '#v_autres', '#v_manutention'];
        const tvaOn = b.querySelector('#v_tva_on');
        const tauxEl = b.querySelector('#v_tva_taux');

        function calc() {
          const sousTotal = ids.reduce((s, id) => {
            const el = b.querySelector(id);
            return s + (el ? U.n(el.value) : 0);
          }, 0);
          const dev = b.querySelector('#v_dev').value;
          const actif = tvaOn.checked;
          tauxEl.disabled = !actif;
          const taux = actif ? U.n(tauxEl.value) : 0;
          const tva = actif && taux > 0 ? sousTotal * taux / 100 : 0;
          b.querySelector('#v_soustotal').textContent = U.money(sousTotal, dev);
          b.querySelector('#v_tva_montant').textContent = (!actif || taux <= 0)
            ? 'Non appliquée'
            : U.money(tva, dev) + ' (' + U.fmt(taux, taux % 1 === 0 ? 0 : 2) + ' %)';
          b.querySelector('#v_total').textContent = U.money(sousTotal + tva, dev);
        }
        ids.forEach(id => {
          const el = b.querySelector(id);
          if (el) el.oninput = calc;
        });
        b.querySelector('#v_dev').onchange = calc;
        tvaOn.onchange = calc;
        tauxEl.oninput = calc;
        calc();

        b.querySelector('#v_client').onchange = (e) => {
          const c = state.clients.find(x => String(x.id) === e.target.value);
          if (!c) return;
          b.querySelector('#v_nom').value = c.nom || '';
          window.SELEX.Phone.set(b.querySelector('[data-phone]'), c.telephone || '');
          b.querySelector('#v_email').value = c.email || '';
        };

        /* Sélecteurs marque → modèle, année, couleur */
        window.SELEX.Car.bind(b);
        const phoneWrap = b.querySelector('[data-phone]');
        if (phoneWrap) {
          const numEl = phoneWrap.querySelector('[data-pnum]');
          if (numEl) numEl.oninput = () => { numEl.value = numEl.value.replace(/[^\d\s]/g, ''); };
        }

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const nom = b.querySelector('#v_nom').value.trim();
          if (!nom) { UI.toast('Renseignez le client', 'err'); return; }
          const btn = e.currentTarget; btn.disabled = true;
          const car = window.SELEX.Car.get(b);
          try {
            /* Une cotation est numérotée COT- ; un dossier déjà transformé en
               commande conserve son numéro COT- et son numero_commande BCV-. */
            const numero = b.querySelector('#v_num').value.trim()
              || await NUM.next('vehicules', 'COT');
            const statut = b.querySelector('#v_statut').value;
            await DB.save('vehicules', {
              id: v.id || U.uid(), numero,
              /* Ne jamais écraser un bon de commande déjà émis */
              numero_commande: v.numero_commande || '',
              date_commande: v.date_commande || '',
              client_id: b.querySelector('#v_client').value || '', client_nom: nom,
              client_telephone: window.SELEX.Phone.get(b.querySelector('[data-phone]')),
              client_email: b.querySelector('#v_email').value.trim(),
              client_adresse: b.querySelector('#v_adresse').value.trim(),
              date: b.querySelector('#v_date').value,
              validite: b.querySelector('#v_validite').value || U.addDays(b.querySelector('#v_date').value, 15),
              marque: car.marque,
              modele: car.modele,
              annee: car.annee,
              chassis: b.querySelector('#v_chassis').value.trim(),
              couleur: car.couleur,
              pays_origine: b.querySelector('#v_pays').value,
              prix_vehicule: U.n(b.querySelector('#v_prix').value),
              fret: U.n(b.querySelector('#v_fret').value),
              douane: U.n(b.querySelector('#v_douane').value),
              douane_tva: 0,
              autres_frais: U.n(b.querySelector('#v_autres').value),
              manutention: U.n(b.querySelector('#v_manutention').value),
              tva_active: b.querySelector('#v_tva_on').checked,
              tva_taux: U.n(b.querySelector('#v_tva_taux').value),
              devise: b.querySelector('#v_dev').value,
              statut,
              date_arrivee: b.querySelector('#v_arrivee').value,
              notes: b.querySelector('#v_notes').value.trim()
            });
            UI.toast(isNew ? 'Cotation ' + numero + ' enregistrée' : 'Dossier enregistré');
            close(); reload();
          } catch (err) { UI.toast('Enregistrement impossible : ' + err.message, 'err', 5000); }
          finally { btn.disabled = false; }
        };
      }
    });
  }

  void PDF;
  document.addEventListener('DOMContentLoaded', init);
})();
