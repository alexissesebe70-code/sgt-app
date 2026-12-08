/* =========================================================
   SELEX — Paramètres de l'entreprise
   Identité, adresses imprimées sur les documents, facturation
   ========================================================= */
(function () {
  'use strict';
  const { U, UI, Shell, Settings, SOCIETE_DEFAUT, ADR } = window.SELEX;

  let page;
  let adresses = [];      // adresses en cours d'édition (état de l'écran)

  async function init() {
    await SGT_AUTH.exigerSession();
    const s = await Settings.load(true);
    adresses = ADR.list().map(a => Object.assign({}, a));
    page = Shell.mount({
      page: 'parametres',
      title: 'Paramètres',
      subtitle: 'Identité et adresses imprimées sur tous les documents',
      actions: `<button class="btn btn-gold btn-sm" id="btnSave"><i class="fa-solid fa-floppy-disk"></i> Enregistrer</button>`
    });
    render(s);
    document.getElementById('btnSave').onclick = save;
  }

  /* ---------- Carte d'une adresse ---------- */
  function carteAdresse(a, i) {
    /* Une liste vide signifie « aucun document coché » : c'est un état de
       saisie valide, à ne pas confondre avec « tous les documents ». */
    const docs = Array.isArray(a.documents) ? a.documents : ['tous'];
    const tous = docs.indexOf('tous') >= 0;
    return `
      <div class="adr-card" data-i="${i}">
        <div class="adr-head">
          <label class="checkline adr-main">
            <input type="radio" name="adrPrincipal" value="${i}"${a.principal ? ' checked' : ''}>
            Principale
          </label>
          <input type="text" class="adr-libelle" data-f="libelle" value="${U.esc(a.libelle || '')}" placeholder="Libellé : Siège, Bureau, Dépôt…">
          <button class="btn-icon danger" type="button" data-del title="Supprimer cette adresse"><i class="fa-solid fa-trash-can"></i></button>
        </div>
        <div class="form-grid" style="gap:12px 14px">
          <div class="field span-2"><label>Adresse — ligne 1</label>
            <input type="text" data-f="ligne1" value="${U.esc(a.ligne1 || '')}" placeholder="33 Bis, Av. Ubangi, Q/ Salongo — Lemba"></div>
          <div class="field span-2"><label>Adresse — ligne 2 <span class="muted">(facultative)</span></label>
            <input type="text" data-f="ligne2" value="${U.esc(a.ligne2 || '')}" placeholder="Immeuble, référence, quartier"></div>
          <div class="field"><label>Téléphone de ce lieu</label>
            <input type="tel" data-f="telephone" value="${U.esc(a.telephone || '')}"></div>
          <div class="field"><label>E-mail de ce lieu</label>
            <input type="email" data-f="email" value="${U.esc(a.email || '')}"></div>
          <div class="field span-2"><label>Imprimer cette adresse sur</label>
            <div class="adr-docs">
              <label class="checkline"><input type="checkbox" data-doc="tous"${tous ? ' checked' : ''}> <strong>Tous les documents</strong></label>
              ${ADR.KEYS.map(k => `<label class="checkline"><input type="checkbox" data-doc="${k.key}"${docs.indexOf(k.key) >= 0 ? ' checked' : ''}${tous ? ' disabled' : ''}> ${U.esc(k.court)}</label>`).join('')}
            </div>
            <span class="hint">La principale ouvre l’en-tête et le pied de page ; les autres apparaissent en complément sous l’en-tête.</span>
          </div>
        </div>
      </div>`;
  }

  function render(s) {
    const ville = s.ville_pays || 'Kinshasa — RDC';
    page.innerHTML = `
      <div class="grid grid-2-1">
        <form class="card" id="form" onsubmit="return false">
          <div class="card-head"><div class="card-title">Identité de l’entreprise<small>Ces données figurent en en-tête et en pied de chaque document</small></div></div>
          <div class="card-body">
            <div class="form-grid">
              <div class="field span-2"><label>Dénomination</label><input type="text" id="s_nom" value="${U.esc(s.nom || '')}"></div>
              <div class="field"><label>RCCM</label><input type="text" id="s_rccm" value="${U.esc(s.rccm || '')}"></div>
              <div class="field"><label>ID. NAT.</label><input type="text" id="s_idnat" value="${U.esc(s.id_nat || '')}"></div>
              <div class="field"><label>N° IMPÔT</label><input type="text" id="s_impot" value="${U.esc(s.impot || '')}"></div>
              <div class="field"><label>Ville — pays (en-tête)</label><input type="text" id="s_ville" value="${U.esc(ville)}">
                <span class="hint">Imprimé en tête de chaque document, à droite.</span></div>
              <div class="field"><label>Téléphone principal</label><input type="tel" id="s_tel" value="${U.esc(s.telephone || '')}"></div>
              <div class="field"><label>E-mail principal</label><input type="email" id="s_email1" value="${U.esc(s.email1 || '')}"></div>
              <div class="field span-2"><label>E-mail secondaire</label><input type="email" id="s_email2" value="${U.esc(s.email2 || '')}"></div>

              <div class="section-label span-2">Adresses imprimées sur les documents</div>
              <div class="span-2">
                <div id="adrList" class="adr-list"></div>
                <div style="display:flex;gap:9px;margin-top:11px;flex-wrap:wrap">
                  <button class="btn btn-sm" type="button" id="btnAddAdr"><i class="fa-solid fa-plus"></i> Ajouter une adresse</button>
                  <button class="btn btn-sm" type="button" id="btnReprise"><i class="fa-solid fa-rotate-left"></i> Recharger les adresses enregistrées</button>
                </div>
              </div>

              <div class="section-label span-2">Facturation</div>
              <div class="field"><label>Devise par défaut</label>
                <select id="s_dev">
                  <option value="USD"${s.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
                  <option value="CDF"${s.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
                  <option value="EUR"${s.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
                </select></div>
              <div class="field"><label>TVA par défaut (%) — laisser 0</label><input type="number" step="any" min="0" id="s_tva" value="${U.n(s.tva_taux)}">
                <span class="hint">Valeur indicative seulement. La TVA ne s’applique jamais seule : vous décidez dossier par dossier.</span></div>
              <div class="field"><label>Taux USD → CDF (indicatif)</label><input type="number" step="any" min="0" id="s_taux" value="${U.n(s.taux_cdf)}"></div>
              <div class="field"><label>Préfixe documents</label><input type="text" id="s_prefix" value="${U.esc(s.prefixe_facture || 'SGT')}"></div>
              <div class="field span-2"><label>Conditions de règlement par défaut</label>
                <textarea id="s_cond" style="min-height:92px">${U.esc(s.conditions || '')}</textarea></div>
              <div class="field span-2"><label>Coordonnées bancaires</label>
                <textarea id="s_banque" style="min-height:70px">${U.esc(s.banque || '')}</textarea></div>
            </div>
            <div style="display:flex;gap:9px;margin-top:16px;flex-wrap:wrap">
              <button class="btn btn-primary" id="btnSave2" type="button"><i class="fa-solid fa-floppy-disk"></i> Enregistrer les paramètres</button>
              <button class="btn" id="btnReset" type="button"><i class="fa-solid fa-rotate-left"></i> Rétablir les valeurs d’origine</button>
            </div>
          </div>
        </form>

        <div class="stack">
          <div class="card">
            <div class="card-head"><div class="card-title">Aperçu de l’en-tête</div></div>
            <div class="card-body">
              <div class="doc-band" style="border-radius:11px">
                <div class="doc-logo-wrap"><img class="doc-logo" src="${window.SELEX.LOGO}" alt="Logo SELEX GÉNÉRAL TRADING"></div>
                <div style="flex:1;min-width:0">
                  <div class="doc-co-name" id="pv_nom">${U.esc(s.nom || '')}</div>
                  <div class="doc-co-tag">Commerce général · Import-Export & Logistique</div>
                  <div class="doc-co-lines" id="pv_adr"></div>
                </div>
                <div class="doc-doc-title"><h2>FACTURE</h2><div class="no">N° SGT-2026-001</div>
                  <div id="pv_ville" style="font-size:9px;color:#9fb2c8;margin-top:5px;letter-spacing:.1em"></div></div>
              </div>
              <p class="small muted" style="margin-top:11px">
                <i class="fa-solid fa-circle-info"></i> Aperçu d’une facture. Les mentions légales (RCCM, ID. NAT., N° IMPÔT) apparaissent en pied de page de chaque document exporté.
              </p>
            </div>
          </div>

          <div class="card">
            <div class="card-head"><div class="card-title">Stockage des données</div></div>
            <div class="card-body">
              <div class="alert info"><i class="fa-solid fa-database"></i>
                <div>Toutes les données (clients, factures, paiements, dossiers véhicules, comptabilité) sont enregistrées dans la base de données de l’application — elles sont partagées entre tous les appareils connectés.</div></div>
              <div class="stat-line" style="margin-top:10px"><span>Version</span><strong>1.1</strong></div>
              <div class="stat-line"><span>Devise par défaut</span><strong id="pv_dev">${U.esc(s.devise || 'USD')}</strong></div>
              <div class="stat-line"><span>TVA par défaut</span><strong id="pv_tva">${U.n(s.tva_taux)} %</strong></div>
            </div>
          </div>

          <div class="card">
            <div class="card-head"><div class="card-title">Aide rapide</div></div>
            <div class="card-body small" style="line-height:1.7;color:#46586f">
              <p style="margin-bottom:8px"><strong>1. Créer un client</strong> → menu Clients.</p>
              <p style="margin-bottom:8px"><strong>2. Émettre une facture</strong> → Factures › Nouvelle facture (proforma).</p>
              <p style="margin-bottom:8px"><strong>3. Dossier véhicule</strong> → Automobile › Nouvelle cotation.</p>
              <p><strong>4. Exporter</strong> → sur chaque aperçu : Télécharger PDF, Imprimer, WhatsApp, E-mail.</p>
            </div>
          </div>

          <div class="card card-danger">
            <div class="card-head">
              <div class="card-title">Zone dangereuse<small>Actions irréversibles sur les données de l’application</small></div>
            </div>
            <div class="card-body">
              <div class="danger-item">
                <div>
                  <strong>Vider toutes les données</strong>
                  <p class="hint" style="margin-top:3px">
                    Efface clients, factures, paiements, commandes, livraisons, dossiers véhicules,
                    conteneurs, visas, actes de vente, écritures comptables, fiches du personnel et
                    documents RH archivés. Les paramètres de l’entreprise et les comptes utilisateurs
                    sont conservés.
                  </p>
                </div>
                <button class="btn btn-danger btn-sm" type="button" id="btnPurge">
                  <i class="fa-solid fa-triangle-exclamation"></i> Tout vider
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    document.getElementById('btnSave2').onclick = save;
    document.getElementById('btnSave').onclick = save;
    document.getElementById('btnReset').onclick = reset;
    const btnPurge = document.getElementById('btnPurge');
    if (btnPurge) btnPurge.onclick = purger;
    document.getElementById('btnAddAdr').onclick = () => {
      adresses.push(ADR.nouvelle());
      if (!adresses.some(a => a.principal)) adresses[0].principal = true;
      renderListe();
    };
    document.getElementById('btnReprise').onclick = async () => {
      const ok = await UI.confirm({
        title: 'Recharger les adresses',
        message: 'Remplacer la saisie en cours par les adresses déjà enregistrées ? Les modifications non enregistrées seront perdues.',
        confirm: 'Recharger'
      });
      if (!ok) return;
      await Settings.load(true);
      adresses = ADR.list().map(a => Object.assign({}, a));
      renderListe();
    };

    ['s_nom', 's_ville', 's_tel', 's_email1'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.oninput = majApercu;
    });

    renderListe();
  }

  /* ---------- Liste des adresses ---------- */
  function renderListe() {
    const wrap = page.querySelector('#adrList');
    if (!wrap) return;
    wrap.innerHTML = adresses.length
      ? adresses.map(carteAdresse).join('')
      : '<p class="small muted">Aucune adresse : ajoutez-en une pour qu’elle apparaisse sur vos documents.</p>';
    lierCartes();
    majApercu();
  }

  function lierCartes() {
    page.querySelectorAll('.adr-card').forEach(card => {
      const i = Number(card.dataset.i);

      card.querySelectorAll('[data-f]').forEach(el => {
        el.oninput = () => {
          if (adresses[i]) adresses[i][el.dataset.f] = el.value;
          majApercu();
        };
      });

      card.querySelectorAll('[data-doc]').forEach(cb => {
        cb.onchange = () => {
          const a = adresses[i];
          if (!a) return;
          if (cb.dataset.doc === 'tous') {
            /* Décocher « Tous les documents » laisse la liste vide : les cases
               individuelles s'activent et l'utilisateur choisit les documents.
               On ne recoche jamais tout automatiquement. */
            a.documents = cb.checked ? ['tous'] : [];
          } else {
            let docs = (a.documents || []).filter(d => d !== 'tous');
            if (cb.checked) { if (docs.indexOf(cb.dataset.doc) < 0) docs.push(cb.dataset.doc); }
            else docs = docs.filter(d => d !== cb.dataset.doc);
            a.documents = docs;   // l'enregistrement refusera une adresse sans document
          }
          renderListe();
        };
      });

      const radio = card.querySelector('input[name=adrPrincipal]');
      if (radio) radio.onchange = () => {
        adresses.forEach((a, j) => { a.principal = (j === i); });
        renderListe();
      };

      const del = card.querySelector('[data-del]');
      if (del) del.onclick = async () => {
        if (adresses.length <= 1) { UI.toast('Conservez au moins une adresse', 'err'); return; }
        const ok = await UI.confirm({
          title: 'Supprimer cette adresse',
          message: 'Elle ne s’imprimera plus sur les documents. Cette action ne prend effet qu’après enregistrement.',
          confirm: 'Supprimer', danger: true
        });
        if (!ok) return;
        const etaitPrincipale = adresses[i].principal;
        adresses.splice(i, 1);
        if (etaitPrincipale && adresses.length) adresses[0].principal = true;
        renderListe();
      };
    });
  }

  /* ---------- Aperçu vivant de l'en-tête ---------- */
  function majApercu() {
    const nomEl = page.querySelector('#s_nom');
    const villeEl = page.querySelector('#s_ville');
    const arr = adresses.map(ADR.normalize);
    const sel = arr.filter(a => ADR.appliesTo(a, 'facture'));
    const use = sel.length ? sel : arr;
    const main = use.filter(a => a.principal)[0] || use[0];
    const autres = use.filter(a => a !== main);
    const lignes = main ? ADR.lignes(main) : [];
    const tel = (main && main.telephone) || '';
    const mail = (main && main.email) || '';

    const pvNom = page.querySelector('#pv_nom');
    if (pvNom && nomEl) pvNom.textContent = nomEl.value;

    const pvAdr = page.querySelector('#pv_adr');
    if (pvAdr) {
      const html = [];
      lignes.forEach(x => html.push(U.esc(x)));
      html.push('Tél. ' + U.esc(tel) + ' · ' + U.esc(mail));
      if (autres.length) {
        html.push('<span class="doc-co-more">' + autres.map(a =>
          U.esc((a.libelle ? a.libelle + ' : ' : '') + ADR.resume(a))).join(' · ') + '</span>');
      }
      pvAdr.innerHTML = html.join('<br>');
    }

    const pvVille = page.querySelector('#pv_ville');
    if (pvVille && villeEl) pvVille.textContent = String(villeEl.value || '').toUpperCase();
  }

  /* ---------- Enregistrement ---------- */
  async function save() {
    const g = (id) => document.getElementById(id);
    const arr = adresses.map(ADR.normalize).filter(a => a.ligne1 || a.ligne2 || a.libelle);
    if (!arr.length) { UI.toast('Ajoutez au moins une adresse', 'err'); return; }
    if (!arr.some(a => a.ligne1)) { UI.toast('Renseignez l’adresse ligne 1', 'err'); return; }
    /* Une adresse sans document coché ne s'imprimerait nulle part : on refuse
       plutôt que de laisser croire qu'elle est active. */
    const sansDoc = arr.find(a => !(a.documents || []).length);
    if (sansDoc) {
      UI.toast('Cochez au moins un document pour « ' + (sansDoc.libelle || sansDoc.ligne1) + ' »', 'err', 5200);
      return;
    }

    /* Une seule adresse principale */
    let dejaPrincipale = false;
    arr.forEach(a => {
      if (!a.principal) return;
      if (dejaPrincipale) a.principal = false; else dejaPrincipale = true;
    });
    if (!dejaPrincipale) arr[0].principal = true;

    /* Miroir des anciens champs : le code historique continue de fonctionner */
    const legacy = ADR.syncLegacy(arr);
    const data = {
      nom: g('s_nom').value.trim(),
      rccm: g('s_rccm').value.trim(),
      id_nat: g('s_idnat').value.trim(),
      impot: g('s_impot').value.trim(),
      ville_pays: g('s_ville').value.trim() || 'Kinshasa — RDC',
      telephone: g('s_tel').value.trim(),
      email1: g('s_email1').value.trim(),
      email2: g('s_email2').value.trim(),
      adresses: arr,
      adresse1: legacy.adresse1 || '',
      adresse2: legacy.adresse2 || '',
      devise: g('s_dev').value,
      tva_taux: U.n(g('s_tva').value),
      taux_cdf: U.n(g('s_taux').value),
      prefixe_facture: g('s_prefix').value.trim() || 'SGT',
      conditions: g('s_cond').value.trim(),
      banque: g('s_banque').value.trim()
    };
    if (!data.nom) { UI.toast('La dénomination est obligatoire', 'err'); return; }

    try {
      await Settings.save(data);
      adresses = ADR.list().map(a => Object.assign({}, a));
      renderListe();
      UI.toast('Paramètres et adresses enregistrés');
      const dv = page.querySelector('#pv_dev');
      if (dv) dv.textContent = data.devise;
      const tv = page.querySelector('#pv_tva');
      if (tv) tv.textContent = U.fmt(data.tva_taux, 0) + ' %';
    } catch (e) {
      console.error(e);
      UI.toast('Enregistrement impossible : ' + e.message, 'err', 5000);
    }
  }

  async function reset() {
    const ok = await UI.confirm({
      title: 'Rétablir les valeurs',
      message: 'Remplacer les champs par les informations d’origine de SELEX GÉNÉRAL TRADING ? Enregistrez ensuite pour valider.',
      confirm: 'Rétablir'
    });
    if (!ok) return;
    const base = Object.assign({}, SOCIETE_DEFAUT, { id: 'societe', cle: 'societe' });
    adresses = ADR.depuisAnciens(base).map(a => Object.assign({}, a));
    render(base);
  }

  /* ---------- Zone dangereuse : vider toutes les données ----------
     Action sans retour : on demande de recopier SUPPRIMER, et le serveur
     revérifie ce mot. Un clic malheureux ne peut rien effacer. */
  async function purger() {
    const role = window.SGT_AUTH.role();
    if (role !== 'admin') {
      UI.toast('Seul un administrateur peut vider les données', 'err', 4200);
      return;
    }

    UI.modal({
      size: 'sm',
      title: 'Vider toutes les données',
      subtitle: 'Cette action est définitive et ne peut pas être annulée.',
      body: `
        <div class="alert danger" style="margin-bottom:14px">
          <i class="fa-solid fa-triangle-exclamation"></i>
          <div>
            Clients, factures, paiements, commandes, livraisons, dossiers véhicules,
            conteneurs, visas, actes de vente et écritures comptables seront
            <strong>effacés de la base partagée</strong>, pour tous les appareils.
            Les paramètres de l’entreprise et les comptes utilisateurs sont conservés.
          </div>
        </div>
        <div class="field">
          <label>Recopiez <strong>SUPPRIMER</strong> pour confirmer</label>
          <input type="text" id="purgeMot" autocomplete="off" placeholder="SUPPRIMER">
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-danger" data-act="ok" id="purgeGo" disabled>
          <i class="fa-solid fa-trash-can"></i> Tout vider définitivement</button>`,
      onMount(b, close) {
        const champ = b.querySelector('#purgeMot');
        const go = b.querySelector('#purgeGo');
        const valide = () => String(champ.value || '').trim().toUpperCase() === 'SUPPRIMER';
        champ.oninput = () => { go.disabled = !valide(); };
        champ.focus();

        b.querySelector('[data-act=no]').onclick = close;
        go.onclick = async () => {
          if (!valide()) return;
          go.disabled = true;
          go.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"></span> Suppression…';
          try {
            const res = await window.SGT_AUTH.appelApi('api/purge', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ confirmation: 'SUPPRIMER' })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(json.message || 'Suppression impossible (' + res.status + ')');
            close();
            UI.toast(`${json.total || 0} enregistrement(s) supprimé(s). Les données sont vides.`, 'ok', 5200);
            /* Les listes en mémoire des autres pages sont périmées : on repart
               d'un chargement propre plutôt que d'afficher des lignes mortes. */
            setTimeout(() => location.reload(), 1400);
          } catch (e) {
            UI.toast(e.message, 'err', 6000);
            go.disabled = false;
            go.innerHTML = '<i class="fa-solid fa-trash-can"></i> Tout vider définitivement';
          }
        };
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
