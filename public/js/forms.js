/* =========================================================
   SELEX — Formulaires partagés
   Éditeur de factures, paiements, partage, aperçus
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, BIZ, Settings, NUM, DOC, PDF, apercu, Partage, TITRES, nomFichier } = window.SELEX;
  const Forms = {};

  /* ---------------- Choix du client ---------------- */
  function clientsOptions(clients, sel) {
    return `<option value="">— Saisie libre —</option>` +
      (clients || []).map(c => `<option value="${U.esc(c.id)}"${String(c.id) === String(sel) ? ' selected' : ''}>${U.esc(c.nom)}</option>`).join('');
  }

  function lignesEditor(lignes) {
    return `
      <div class="items-editor">
        <div class="items-head">
          <div>Désignation</div><div>Qté</div><div>Unité</div><div>Prix unitaire</div><div></div>
        </div>
        <div id="itemsBody"></div>
        <div class="items-foot">
          <button type="button" class="btn btn-sm" id="addLine"><i class="fa-solid fa-plus"></i> Ajouter une ligne</button>
          <span class="hint">Le total se calcule automatiquement</span>
        </div>
      </div>`;
  }

  function ligneRow(l, i) {
    return `<div class="items-row" data-idx="${i}">
      <input type="text" data-k="designation" placeholder="Désignation du produit ou service" value="${U.esc(l.designation || '')}">
      <input type="number" step="any" min="0" data-k="quantite" value="${l.quantite != null ? l.quantite : 1}">
      <input type="text" data-k="unite" placeholder="U" value="${U.esc(l.unite || 'U')}">
      <input type="number" step="any" min="0" data-k="prix" value="${l.prix != null ? l.prix : 0}">
      <div style="display:flex;justify-content:flex-end"><button type="button" class="btn-icon danger" data-del="${i}" aria-label="Supprimer la ligne"><i class="fa-solid fa-trash-can" style="font-size:11px"></i></button></div>
    </div>`;
  }

  function totalsHtml(f) {
    const c = BIZ.compute(f);
    const dev = f.devise || Settings.current.devise;
    const s = U.deviseSym(dev);
    return `
      <div class="trow"><span>Sous-total</span><span>${U.fmt(c.sousTotal)} ${s}</span></div>
      ${c.remise ? `<div class="trow"><span>Remise</span><span>− ${U.fmt(c.remise)} ${s}</span></div>` : ''}
      ${c.tvaTaux ? `<div class="trow"><span>TVA ${U.fmt(c.tvaTaux, 0)} %</span><span>${U.fmt(c.tva)} ${s}</span></div>` : ''}
      <div class="trow grand"><span>Total</span><span>${U.fmt(c.total)} ${s}</span></div>
      ${c.dejaPaye ? `<div class="trow"><span>Déjà versé</span><span>− ${U.fmt(c.dejaPaye)} ${s}</span></div>` : ''}
      <div class="trow net"><span>Net à payer</span><span>${U.fmt(c.net)} ${s}</span></div>`;
  }

  /* Préfixe de numérotation par type de document :
     PF- proforma · AC- acompte · FF- finale. */
  const PREFIXE_TYPE = { proforma: 'PF', acompte: 'AC', finale: 'FF' };
  const NUM_AUTO = /^(PF|AC|FF)-\d{4}-\d{3,}$/i;

  function numeroPour(type) { return PREFIXE_TYPE[type] || 'PF'; }

  /* ================= Éditeur de facture ================= */
  Forms.factureEditor = async function (opts) {
    opts = opts || {};
    const clients = opts.clients || await DB.all('clients');
    const dev = Settings.current.devise || 'USD';
    const f = Object.assign({
      type: 'proforma', devise: dev, date: U.today(),
      echeance: U.addDays(U.today(), 15), tva_taux: 0,
      remise: 0, deja_paye: 0, statut: 'brouillon', lignes: [{ designation: '', quantite: 1, unite: 'U', prix: 0 }]
    }, opts.facture || {});

    if (!f.id) {
      /* Un acompte est numéroté AC- et une finale FF- : le préfixe suit le type. */
      f.numero = opts.numero || f.numero || await NUM.next('factures', numeroPour(f.type));
    }
    f.lignes = BIZ.lignes(f.lignes);
    if (!f.lignes.length) f.lignes = [{ designation: '', quantite: 1, unite: 'U', prix: 0 }];

    const state = { lignes: f.lignes.map(l => Object.assign({}, l)) };

    const body = `
      <div class="form-grid">
        <div class="field"><label>Type de document</label>
          <select id="f_type">
            <option value="proforma"${f.type === 'proforma' ? ' selected' : ''}>Facture proforma</option>
            <option value="acompte"${f.type === 'acompte' ? ' selected' : ''}>Facture d’acompte</option>
            <option value="finale"${f.type === 'finale' ? ' selected' : ''}>Facture finale (solde)</option>
          </select>
        </div>
        <div class="field"><label>Numéro</label><input type="text" id="f_numero" value="${U.esc(f.numero || '')}"></div>

        <div class="section-label span-2">Client</div>
        <div class="field"><label>Client enregistré</label>
          <select id="f_client"><option value="">— Saisie libre —</option></select>
        </div>
        <div class="field"><label>Nom du client <span class="req">*</span></label>
          <input type="text" id="f_client_nom" value="${U.esc(f.client_nom || '')}" placeholder="Nom ou raison sociale">
        </div>
        <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(f.client_telephone || '')}</div>
        <div class="field"><label>E-mail</label><input type="email" id="f_client_email" value="${U.esc(f.client_email || '')}" placeholder="client@email.com"></div>
        <div class="field span-2"><label>Adresse</label><input type="text" id="f_client_adr" value="${U.esc(f.client_adresse || '')}" placeholder="Avenue, quartier, ville"></div>

        <div class="section-label span-2">Détails</div>
        <div class="field"><label>Date d’émission</label><input type="date" id="f_date" value="${U.esc(f.date || U.today())}"></div>
        <div class="field"><label>Échéance</label><input type="date" id="f_echeance" value="${U.esc(f.echeance || '')}"></div>
        <div class="field"><label>Devise</label>
          <select id="f_devise">
            <option value="USD"${f.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
            <option value="CDF"${f.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
            <option value="EUR"${f.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
          </select>
        </div>
        <div class="field"><label>Statut</label>
          <select id="f_statut">
            <option value="brouillon"${f.statut === 'brouillon' ? ' selected' : ''}>Brouillon</option>
            <option value="envoyee"${f.statut === 'envoyee' ? ' selected' : ''}>Envoyée</option>
            <option value="payee"${f.statut === 'payee' ? ' selected' : ''}>Payée</option>
            <option value="annulee"${f.statut === 'annulee' ? ' selected' : ''}>Annulée</option>
          </select>
        </div>
        <div class="field span-2"><label>Objet / description générale</label>
          <input type="text" id="f_objet" value="${U.esc(f.objet || '')}" placeholder="Ex. Importation Toyota Prado 2022 — Dubaï">
        </div>

        <div class="section-label span-2">Lignes de facturation</div>
        <div class="span-2">${lignesEditor(state.lignes)}</div>

        <div class="section-label span-2">Remise, TVA et règlement</div>
        <div class="field"><label>Remise</label><input type="number" step="any" min="0" id="f_remise" value="${U.n(f.remise)}"></div>
        <div class="field"><label>TVA (%)</label><input type="number" step="any" min="0" id="f_tva" value="${U.n(f.tva_taux)}">
          <span class="hint">Laissez 0 : aucune TVA ne sera appliquée.</span></div>
        <div class="field"><label>Déjà versé par le client</label><input type="number" step="any" min="0" id="f_dejapaye" value="${U.n(f.deja_paye)}"></div>
        <div class="field"><label>Devise d’affichage</label><input type="text" value="${U.deviseLabel(f.devise)}" disabled></div>

        <div class="span-2"><div class="totals" id="totalsBox"></div></div>

        <div class="section-label span-2">Mentions</div>
        <div class="field span-2"><label>Conditions de règlement</label>
          <textarea id="f_conditions" placeholder="${U.esc(Settings.current.conditions || '')}">${U.esc(f.conditions || '')}</textarea>
        </div>
        <div class="field span-2"><label>Observations internes</label>
          <textarea id="f_notes">${U.esc(f.notes || '')}</textarea>
        </div>
      </div>`;

    const { box, close } = UI.modal({
      size: 'lg',
      title: f.id ? 'Modifier la facture ' + f.numero : (opts.title || 'Nouvelle facture'),
      subtitle: 'Les montants sont calculés automatiquement. Export PDF disponible après enregistrement.',
      body,
      footer: `<button class="btn" data-act="cancel">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="save"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`,
      onMount(b, closeFn) {
        const itemsBody = b.querySelector('#itemsBody');
        const totalsBox = b.querySelector('#totalsBox');
        const clientSel = b.querySelector('#f_client');
        clientSel.innerHTML = clientsOptions(clients, f.client_id);

        function drawItems() {
          itemsBody.innerHTML = state.lignes.map(ligneRow).join('');
          itemsBody.querySelectorAll('[data-del]').forEach(btn => {
            btn.onclick = () => {
              const i = Number(btn.dataset.del);
              state.lignes.splice(i, 1);
              if (!state.lignes.length) state.lignes.push({ designation: '', quantite: 1, unite: 'U', prix: 0 });
              drawItems(); recalc();
            };
          });
          itemsBody.querySelectorAll('input').forEach(inp => {
            inp.oninput = () => {
              const row = inp.closest('.items-row');
              const i = Number(row.dataset.idx);
              const k = inp.dataset.k;
              state.lignes[i][k] = k === 'designation' || k === 'unite' ? inp.value : U.n(inp.value);
              recalc();
            };
          });
        }

        function currentDraft() {
          return {
            lignes: state.lignes,
            devise: b.querySelector('#f_devise').value,
            remise: U.n(b.querySelector('#f_remise').value),
            tva_taux: U.n(b.querySelector('#f_tva').value),
            deja_paye: U.n(b.querySelector('#f_dejapaye').value)
          };
        }

        function recalc() { totalsBox.innerHTML = totalsHtml(currentDraft()); }

        drawItems(); recalc();

        b.querySelector('#f_type').onchange = async (e) => {
          /* Le préfixe suit le type : PF- proforma, AC- acompte, FF- finale.
             On ne renumérote que si le numéro n'a pas été saisi à la main. */
          const numEl = b.querySelector('#f_numero');
          if (numEl && NUM_AUTO.test(numEl.value.trim())) {
            numEl.value = await NUM.next('factures', numeroPour(e.target.value));
          }
        };

        b.querySelector('#addLine').onclick = () => {
          state.lignes.push({ designation: '', quantite: 1, unite: 'U', prix: 0 });
          drawItems(); recalc();
        };
        ['#f_remise', '#f_tva', '#f_dejapaye', '#f_devise'].forEach(sel => {
          const el = b.querySelector(sel); if (el) el.onchange = recalc;
        });

        clientSel.onchange = () => {
          const c = clients.find(x => String(x.id) === String(clientSel.value));
          if (!c) return;
          b.querySelector('#f_client_nom').value = c.nom || '';
          window.SELEX.Phone.set(b.querySelector('[data-phone]'), c.telephone || '');
          b.querySelector('#f_client_email').value = c.email || '';
          b.querySelector('#f_client_adr').value = c.adresse || '';
        };

        b.querySelector('[data-act=cancel]').onclick = closeFn;
        b.querySelector('[data-act=save]').onclick = async (e) => {
          const btn = e.currentTarget;
          const nom = b.querySelector('#f_client_nom').value.trim();
          if (!nom) { b.querySelector('#f_client_nom').classList.add('field-error'); U && UI.toast('Renseignez le nom du client', 'err'); return; }
          const clean = state.lignes.filter(l => (l.designation || '').trim() || U.n(l.prix) > 0);
          if (!clean.length) { UI.toast('Ajoutez au moins une ligne de facturation', 'err'); return; }
          btn.disabled = true;
          const payload = {
            id: f.id || U.uid(),
            numero: b.querySelector('#f_numero').value.trim() || f.numero,
            type: b.querySelector('#f_type').value,
            client_id: clientSel.value || '',
            client_nom: nom,
            client_telephone: window.SELEX.Phone.get(b.querySelector('[data-phone]')),
            client_email: b.querySelector('#f_client_email').value.trim(),
            client_adresse: b.querySelector('#f_client_adr').value.trim(),
            date: b.querySelector('#f_date').value,
            echeance: b.querySelector('#f_echeance').value,
            devise: b.querySelector('#f_devise').value,
            objet: b.querySelector('#f_objet').value.trim(),
            lignes: clean,
            remise: U.n(b.querySelector('#f_remise').value),
            tva_taux: U.n(b.querySelector('#f_tva').value),
            deja_paye: U.n(b.querySelector('#f_dejapaye').value),
            statut: b.querySelector('#f_statut').value,
            conditions: b.querySelector('#f_conditions').value.trim(),
            notes: b.querySelector('#f_notes').value.trim(),
            parent_id: f.parent_id || '',
            vehicule_id: f.vehicule_id || '',
            commande_id: f.commande_id || ''
          };
          try {
            await DB.save('factures', payload);
            UI.toast('Facture ' + payload.numero + ' enregistrée');
            closeFn();
            if (typeof opts.onSaved === 'function') opts.onSaved(payload);
          } catch (err) {
            console.error(err);
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
    return box;
  };

  /* ================= Aperçu d'une facture ================= */
  Forms.voirFacture = async function (f, ctx) {
    ctx = ctx || {};
    const factures = ctx.factures || await DB.all('factures');
    const paiements = ctx.paiements || await DB.all('paiements');
    const situation = BIZ.situation(factures, paiements, f);
    /* Sur une facture, le net à payer est déjà diminué du « déjà versé » :
       l'encaissé affiché ici ne doit donc compter que les paiements reçus,
       sinon le reste à payer serait diminué deux fois. */
    const paye = BIZ.paidFor(paiements, f.id);
    const c = BIZ.compute(f);
    const html = DOC.facture(f, { situation });
    const dev = f.devise || Settings.current.devise;

    const extra = `
      <button class="btn btn-sm btn-gold" data-doc="pay"><i class="fa-solid fa-money-bill-wave"></i> Encaisser</button>`;

    const box = apercu(html, {
      title: (TITRES[f.type] || 'Facture') + ' ' + f.numero,
      subtitle: `Net à payer ${U.money(c.net, dev)} · Encaissé ${U.money(paye, dev)} · Reste ${U.money(Math.max(0, c.net - paye), dev)}`,
      filename: nomFichier(f.type === 'proforma' ? 'Proforma' : f.type === 'acompte' ? 'Facture-acompte' : 'Facture-finale', f.numero),
      tel: f.client_telephone || '',
      email: f.client_email || '',
      texte: Partage.message(f),
      extraFooter: extra,
      onMount(b, closeFn) {
        b.querySelector('[data-doc=pay]').onclick = () => {
          closeFn();
          Forms.paiementModal({
            facture: f,
            reste: Math.max(0, c.net - paye),
            onSaved: () => { if (typeof ctx.onRefresh === 'function') ctx.onRefresh(); Forms.voirFacture(f, ctx); }
          });
        };
      }
    });
    return box;
  };

  /* ================= Facturation automatique après paiement =================
     Même mécanique que l'acceptation d'une cotation, qui attribue le numéro
     du bon de commande, enregistre le document puis l'affiche : chaque
     paiement reçu sur un dossier automobile produit sa facture.
       · dossier non soldé → facture d'ACOMPTE du montant déjà encaissé
       · dossier soldé     → facture FINALE du solde
     La fonction ne facture que ce qui n'est pas déjà facturé : elle peut
     donc être rappelée sans jamais créer de doublon. */
  Forms.facturerApresPaiement = async function (vehicule, opts) {
    if (!vehicule || !vehicule.id) return null;
    opts = opts || {};
    const rattrapage = !!opts.rattrapage;
    const v = vehicule;
    const dev = v.devise || Settings.current.devise;
    const total = BIZ.vehiculeTotal(v);
    if (total <= 0) return null;

    const [factures, paiements] = await Promise.all([DB.all('factures'), DB.all('paiements')]);
    const paye = BIZ.encaisseVehicule(factures, paiements, v);
    /* Factures déjà rattachées à CE dossier. Les factures anciennes, créées
       avant l'existence de vehicule_id, sont reconnues par le nom du client —
       exactement comme la liste affichée dans le dossier. Sans ce repli, un
       dossier historique recevrait une seconde facture pour le même argent. */
    const mm = String(v.client_nom || '').trim().toLowerCase();
    const duDossier = factures.filter(x => {
      if (x.vehicule_id) return String(x.vehicule_id) === String(v.id);
      return !!mm && String(x.client_nom || '').trim().toLowerCase() === mm;
    });
    const dejaFacture = duDossier
      .filter(x => x.type === 'acompte' || x.type === 'finale')
      .reduce((s, x) => s + BIZ.compute(x).total, 0);
    const solde = paye + 0.01 >= total;

    /* Un dossier ne reçoit qu'une seule facture finale, définitivement */
    if (solde && duDossier.some(x => x.type === 'finale')) return null;

    const montant = solde ? (total - dejaFacture) : (paye - dejaFacture);
    if (!(montant > 0.01)) return null;

    const type = solde ? 'finale' : 'acompte';
    const numero = await NUM.next('factures', type === 'finale' ? 'FF' : 'AC');
    const ref = BIZ.numeroVehicule(v);
    const vehiculeTxt = [v.marque, v.modele, v.annee].filter(Boolean).join(' ') || 'Véhicule';

    /* Paiements du dossier encore sans facture, du plus ancien au plus récent */
    const libres = paiements
      .filter(p => String(p.vehicule_id || '') === String(v.id) && !p.facture_id)
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

    /* En rattrapage, le document est daté du jour où l'argent a été reçu :
       une facture émise après coup ne doit pas paraître postérieure au
       versement qu'elle justifie. */
    const dateDoc = (rattrapage && libres[0] && libres[0].date) ? libres[0].date : U.today();

    const doc = {
      type,
      numero,
      parent_id: '',
      vehicule_id: v.id,
      client_id: v.client_id || '',
      client_nom: v.client_nom || '',
      client_telephone: v.client_telephone || '',
      client_email: v.client_email || '',
      client_adresse: v.client_adresse || '',
      date: dateDoc,
      echeance: type === 'finale' ? dateDoc : U.addDays(dateDoc, 7),
      devise: dev,
      objet: (type === 'finale' ? 'Solde du dossier ' : 'Acompte sur le dossier ') + ref + ' — ' + vehiculeTxt,
      lignes: [{
        designation: (type === 'finale' ? 'Solde du dossier ' : 'Acompte sur véhicule ') + vehiculeTxt + ' (dossier ' + ref + ')',
        quantite: 1, unite: 'Forfait', prix: montant
      }],
      remise: 0, tva_taux: 0, deja_paye: 0,
      statut: 'payee',
      conditions: '',
      notes: ''
    };

    const cree = await DB.create('factures', doc);

    /* Les paiements encore non facturés sont rattachés à ce document :
       le montant encaissé apparaît ainsi sur la facture elle-même. */
    for (const p of libres) {
      try { await DB.update('paiements', p.id, Object.assign({}, p, { facture_id: cree.id })); }
      catch (e) { /* sans incidence sur la facture déjà créée */ }
    }

    if (rattrapage) {
      UI.toast((type === 'finale' ? 'Facture finale ' : 'Facture d’acompte ') + numero + ' créée pour le paiement déjà reçu');
    } else {
      UI.toast((type === 'finale' ? 'Facture finale ' : 'Facture d’acompte ') + numero + ' générée');
    }
    return cree;
  };

  /* ================= Encaissement ================= */
  Forms.paiementModal = function (opts) {
    opts = opts || {};
    const f = opts.facture || null;
    const v = opts.vehicule || null;
    const dev = (f && f.devise) || (v && v.devise) || Settings.current.devise;
    const reste = opts.reste != null ? opts.reste : 0;

    UI.modal({
      size: 'md',
      title: 'Enregistrer un paiement',
      subtitle: f ? `${TITRES[f.type] || 'Facture'} ${f.numero} — ${f.client_nom || ''}` : (v ? `Dossier ${v.numero} — ${v.client_nom || ''}` : ''),
      body: `
        <div class="form-grid">
          <div class="field"><label>Montant reçu <span class="req">*</span></label>
            <input type="number" step="any" min="0" id="p_montant" value="${reste > 0 ? reste : ''}" placeholder="0.00">
            ${reste > 0 ? `<span class="hint">Reste à payer : <strong>${U.money(reste, dev)}</strong></span>` : ''}
          </div>
          <div class="field"><label>Devise</label>
            <select id="p_devise">
              <option value="USD"${dev === 'USD' ? ' selected' : ''}>USD — Dollar</option>
              <option value="CDF"${dev === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
              <option value="EUR"${dev === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
            </select>
          </div>
          <div class="field"><label>Date</label><input type="date" id="p_date" value="${U.today()}"></div>
          <div class="field"><label>Mode de paiement</label>
            <select id="p_mode">
              <option>Espèces</option><option>Banque</option><option>Mobile Money</option><option>Chèque</option><option>Autre</option>
            </select>
          </div>
          <div class="field"><label>Référence (bordereau, n° transaction)</label><input type="text" id="p_ref" placeholder="Facultatif"></div>
          <div class="field"><label>Note</label><input type="text" id="p_note" placeholder="Facultatif"></div>
          <div class="field span-2">
            <label class="checkline"><input type="checkbox" id="p_compta" checked> Enregistrer aussi en comptabilité (entrée de caisse)</label>
          </div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-check"></i> Valider le paiement</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (e) => {
          const btn = e.currentTarget;
          const montant = U.n(b.querySelector('#p_montant').value);
          if (montant <= 0) { UI.toast('Saisissez un montant supérieur à zéro', 'err'); return; }
          btn.disabled = true;
          const p = {
            id: U.uid(),
            facture_id: f ? f.id : '',
            vehicule_id: v ? v.id : '',
            reference_doc: f ? f.numero : (v ? v.numero : ''),
            client_nom: (f && f.client_nom) || (v && v.client_nom) || '',
            date: b.querySelector('#p_date').value,
            montant,
            devise: b.querySelector('#p_devise').value,
            mode: b.querySelector('#p_mode').value,
            reference: b.querySelector('#p_ref').value.trim(),
            note: b.querySelector('#p_note').value.trim(),
            en_comptabilite: b.querySelector('#p_compta').checked
          };
          try {
            await DB.create('paiements', p);
            if (p.en_comptabilite) {
              await DB.create('transactions', {
                id: U.uid(), date: p.date, type: 'entree',
                categorie: v ? 'Vente véhicule' : 'Encaissement facture',
                libelle: (p.reference_doc ? 'Paiement ' + p.reference_doc : 'Paiement') + (p.client_nom ? ' — ' + p.client_nom : ''),
                montant: p.montant, devise: p.devise, mode: p.mode, reference: p.reference,
                facture_id: f ? f.id : '', note: p.note
              });
            }
            /* Mise à jour du statut de paiement de la facture */
            if (f) {
              const paiements = await DB.all('paiements');
              const c = BIZ.compute(f);
              const payeTotal = BIZ.paidFor(paiements, f.id);
              if (payeTotal + 0.01 >= c.net && f.statut !== 'annulee') {
                await DB.update('factures', f.id, Object.assign({}, f, { statut: 'payee' }));
              } else if (f.statut === 'brouillon') {
                await DB.update('factures', f.id, Object.assign({}, f, { statut: 'envoyee' }));
              }
            }
            UI.toast('Paiement de ' + U.money(montant, p.devise) + ' enregistré');
            close();
            if (typeof opts.onSaved === 'function') opts.onSaved(p);
          } catch (err) {
            console.error(err);
            UI.toast('Paiement non enregistré : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
  };

  /* ================= Partage libre =================
     Si un document est fourni (opts.html + opts.filename), le PDF est
     généré et joint ; sinon seul le message est envoyé. */
  Forms.partageModal = function (opts) {
    opts = opts || {};
    const txt = opts.message || '';
    const aDoc = !!(opts.html && opts.filename);
    UI.modal({
      size: 'sm',
      title: 'Envoyer au client',
      subtitle: opts.subtitle || '',
      body: `
        <div class="field"><label>Message</label>
          <textarea id="sh_txt" style="min-height:150px">${U.esc(txt)}</textarea></div>
        <div class="alert info" style="margin-top:12px"><i class="fa-solid fa-circle-info"></i>
          <div>${aDoc
            ? 'Le PDF <strong>' + U.esc(opts.filename) + '</strong> sera joint automatiquement sur téléphone. Sur ordinateur, il est enregistré et la conversation s’ouvre.'
            : 'Le message part sans pièce jointe.'}</div></div>`,
      footer: `<button class="btn" data-act="close">Fermer</button><div class="spacer"></div>
        <button class="btn" data-act="mail"><i class="fa-regular fa-envelope"></i> E-mail</button>
        <button class="btn btn-gold" data-act="wa"><i class="fa-brands fa-whatsapp"></i> WhatsApp</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=close]').onclick = close;
        const envoyer = (canal) => {
          const message = b.querySelector('#sh_txt').value;
          if (!aDoc) {
            if (canal === 'whatsapp') Partage.whatsapp(message, opts.tel);
            else Partage.email(opts.sujet || 'Document', message, opts.email);
            return;
          }
          PDF.partager({
            html: opts.html, filename: opts.filename,
            titre: opts.sujet || opts.filename,
            texte: message, tel: opts.tel, email: opts.email, canal
          });
        };
        b.querySelector('[data-act=wa]').onclick = () => envoyer('whatsapp');
        b.querySelector('[data-act=mail]').onclick = () => envoyer('email');
      }
    });
  };

  /* ================= Génération d'un document dérivé ================= */
  Forms.deriverFacture = async function (source, mode, ctx) {
    const factures = ctx.factures || await DB.all('factures');
    const paiements = ctx.paiements || await DB.all('paiements');
    const dev = source.devise || Settings.current.devise;
    const situation = BIZ.situation(factures, paiements, source);
    const rootId = source.parent_id || source.id;

    let draft;
    if (mode === 'acompte') {
      const reste = situation.resteAffacturer > 0 ? situation.resteAffacturer : situation.projet;
      const montant = ctx.montant != null ? ctx.montant : Math.round(reste * 0.5 * 100) / 100;
      draft = {
        type: 'acompte',
        numero: await NUM.next('factures', 'AC'),
        parent_id: rootId,
        client_id: source.client_id, client_nom: source.client_nom,
        client_telephone: source.client_telephone, client_email: source.client_email, client_adresse: source.client_adresse,
        date: U.today(), echeance: U.addDays(U.today(), 7), devise: dev,
        objet: 'Acompte sur dossier ' + (source.objet || source.numero),
        lignes: [{ designation: 'Acompte sur ' + (source.objet || 'dossier ' + source.numero), quantite: 1, unite: 'Forfait', prix: montant }],
        remise: 0, tva_taux: 0, deja_paye: 0, statut: 'envoyee', conditions: '', notes: ''
      };
    } else if (mode === 'finale') {
      const reste = situation.resteAffacturer;
      draft = {
        type: 'finale',
        numero: await NUM.next('factures', 'FF'),
        parent_id: rootId,
        client_id: source.client_id, client_nom: source.client_nom,
        client_telephone: source.client_telephone, client_email: source.client_email, client_adresse: source.client_adresse,
        date: U.today(), echeance: U.today(), devise: dev,
        objet: 'Solde du dossier ' + (source.objet || source.numero),
        lignes: [{ designation: 'Solde du dossier ' + (source.objet || source.numero), quantite: 1, unite: 'Forfait', prix: reste }],
        remise: 0, tva_taux: 0, deja_paye: situation.encaisse, statut: 'envoyee', conditions: '', notes: ''
      };
    } else { /* proforma depuis commande / véhicule */
      draft = {
        type: 'proforma', numero: await NUM.next('factures', 'PF'), parent_id: '',
        client_id: source.client_id || '', client_nom: source.client_nom || '',
        client_telephone: source.client_telephone || '', client_email: source.client_email || '',
        client_adresse: source.client_adresse || '',
        date: U.today(), echeance: U.addDays(U.today(), 15), devise: dev,
        objet: source.objet || '', lignes: BIZ.lignes(source.lignes),
        remise: 0, tva_taux: 0, deja_paye: 0, statut: 'brouillon', conditions: '', notes: ''
      };
    }
    draft.vehicule_id = source.vehicule_id || '';
    draft.commande_id = source.commande_id || '';
    Forms.factureEditor({ facture: draft, clients: ctx.clients, onSaved: ctx.onSaved });
  };

  window.SELEX.Forms = Forms;
})();
