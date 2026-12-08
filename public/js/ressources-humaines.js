/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Ressources humaines
   ---------------------------------------------------------
   Les informations des collaborateurs sont enregistrées dans
   l'application (table `employes`). Chaque document se pré-remplit
   depuis la fiche : « Générer » produit directement le document
   complété. Les documents émis sont archivés dans `rh_documents`
   pour être réimprimés à l'identique.
   ========================================================= */
(function () {
  'use strict';
  const { U, DB, UI, Shell, Settings, DOC, apercu, nomFichier } = window.SELEX;

  const TYPES_CONTRAT = ['Contrat à durée indéterminée (CDI)', 'Contrat à durée déterminée (CDD)',
    'Contrat de stage', 'Contrat de prestation', 'Contrat d’essai', 'Autre'];
  const PERIODES = ['mois', 'quinzaine', 'semaine', 'jour', 'heure'];
  const TYPES_CONGE = ['Congé annuel payé', 'Congé de circonstance (mariage)', 'Congé de maternité',
    'Congé de paternité', 'Congé de maladie', 'Congé exceptionnel', 'Congé sans solde', 'Autre'];
  const ETATS_CIVIL = ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf(ve)', 'Union libre'];
  const STATUTS = ['Actif', 'Suspendu', 'Sorti'];
  const AFFECTATIONS = ['La Direction', 'Le Service du Personnel', 'La Direction des Ressources Humaines'];

  const TYPE_DOC = {
    contrat: { doc: 'contratTravail', prefixe: 'CT', titre: 'CONTRAT DE TRAVAIL', fichier: 'Contrat-de-travail' },
    service: { doc: 'attestationService', prefixe: 'AS', titre: 'ATTESTATION DE SERVICE', fichier: 'Attestation-de-service' },
    conge: { doc: 'attestationConge', prefixe: 'AC', titre: 'ATTESTATION DE CONGÉ', fichier: 'Attestation-de-conge' }
  };

  const state = { page: null, employes: [], docs: [], q: '', vue: 'employes' };

  const nom = e => String((e && e.nom) || '').trim() || 'Sans nom';
  const actif = e => (e && e.statut ? e.statut : 'Actif') === 'Actif';

  /* Ancienneté calculée : « 3 ans 4 mois ». Un champ saisi à la main serait
     faux dès le mois suivant, on la déduit donc de la date d'embauche. */
  function anciennete(e) {
    const iso = e && e.date_embauche;
    if (!iso) return '';
    const d = new Date(String(iso).length <= 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return '';
    const now = new Date();
    if (d > now) return 'embauche à venir';
    let mois = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (now.getDate() < d.getDate()) mois -= 1;
    if (mois < 0) mois = 0;
    const ans = Math.floor(mois / 12);
    const reste = mois % 12;
    const part = x => x + (x > 1 ? ' ans' : ' an');
    if (ans && reste) return part(ans) + ' ' + reste + ' mois';
    if (ans) return part(ans);
    if (reste) return reste + ' mois';
    return 'moins d’un mois';
  }

  /* ---------------- Démarrage ---------------- */

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'rh',
      title: 'Ressources humaines',
      subtitle: 'Collaborateurs, contrats de travail, attestations de service et de congé',
      actions: `<button class="btn btn-gold btn-sm" id="btnNew"><i class="fa-solid fa-user-plus"></i> Nouveau collaborateur</button>`
    });
    document.getElementById('btnNew').onclick = () => editer(null);
    await reload();
  }

  async function reload() {
    try {
      const [employes, docs] = await Promise.all([DB.all('employes'), DB.all('rh_documents')]);
      state.employes = employes;
      state.docs = docs;
      render();
    } catch (e) {
      console.error(e);
      state.page.innerHTML = `<div class="alert danger"><i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>Chargement impossible.</strong><br>${U.esc(e.message)}</div></div>`;
    }
  }

  /* ---------------- Numérotation ---------------- */

  /* Un numéro déjà émis n'est jamais réutilisé : on le cherche dans les
     documents archivés, pas dans une saisie libre. */
  function prochainNumero(prefixe) {
    const y = new Date().getFullYear();
    const re = new RegExp('^' + prefixe + '-' + y + '-(\\d{3,})$');
    let max = 0;
    (state.docs || []).forEach(d => {
      const m = String((d && d.numero) || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return prefixe + '-' + y + '-' + String(max + 1).padStart(3, '0');
  }

  /* ---------------- Page ---------------- */

  function render() {
    const p = state.page;
    const q = state.q.trim().toLowerCase();

    const liste = state.employes.filter(e => {
      if (state.q && ![
        e.nom, e.fonction, e.service, e.matricule, e.telephone, e.email, e.type_contrat
      ].some(x => String(x || '').toLowerCase().includes(q))) return false;
      return true;
    }).sort((a, b) => {
      const ra = actif(a) ? 0 : 1, rb = actif(b) ? 0 : 1;
      if (ra !== rb) return ra - rb;
      return nom(a).localeCompare(nom(b), 'fr');
    });

    const nbActifs = state.employes.filter(actif).length;
    const nbDocs = state.docs.length;

    p.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi k-blue"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-users"></i></div>
          <div class="kpi-label">Collaborateurs</div></div>
          <div class="kpi-value">${state.employes.length}</div>
          <div class="kpi-foot">${nbActifs} actif(s) · ${state.employes.length - nbActifs} sorti(s) ou suspendu(s)</div></div>

        <div class="kpi k-green"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-file-signature"></i></div>
          <div class="kpi-label">Contrats de travail</div></div>
          <div class="kpi-value">${state.docs.filter(d => d.type === 'contrat').length}</div>
          <div class="kpi-foot">Documents générés et archivés</div></div>

        <div class="kpi k-gold"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-certificate"></i></div>
          <div class="kpi-label">Attestations</div></div>
          <div class="kpi-value">${state.docs.filter(d => d.type !== 'contrat').length}</div>
          <div class="kpi-foot">${state.docs.filter(d => d.type === 'service').length} de service ·
            ${state.docs.filter(d => d.type === 'conge').length} de congé</div></div>

        <div class="kpi k-red"><div class="kpi-top"><div class="kpi-icon"><i class="fa-solid fa-archive"></i></div>
          <div class="kpi-label">Documents au total</div></div>
          <div class="kpi-value">${nbDocs}</div>
          <div class="kpi-foot">Réimprimables à l’identique</div></div>
      </div>

      <div class="tabs" style="margin-bottom:14px">
        <button class="tab${state.vue === 'employes' ? ' active' : ''}" data-vue="employes">
          Collaborateurs <span class="small muted">(${state.employes.length})</span></button>
        <button class="tab${state.vue === 'docs' ? ' active' : ''}" data-vue="docs">
          Documents générés <span class="small muted">(${nbDocs})</span></button>
      </div>

      ${state.vue === 'employes' ? vueEmployes(liste) : vueDocuments()}`;

    p.querySelectorAll('[data-vue]').forEach(b => {
      b.onclick = () => { state.vue = b.dataset.vue; render(); };
    });

    if (state.vue === 'employes') {
      const inp = p.querySelector('#q');
      if (inp) {
        inp.oninput = U.debounce(() => { state.q = inp.value; render(); const n = p.querySelector('#q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 260);
      }
      p.querySelectorAll('[data-emp]').forEach(btn => {
        const emp = state.employes.find(x => String(x.id) === btn.dataset.emp);
        if (!emp) return;
        const a = btn.dataset.a;
        btn.onclick = () => {
          if (a === 'edit') editer(emp);
          else if (a === 'contrat') genererContrat(emp);
          else if (a === 'service') genererService(emp);
          else if (a === 'conge') genererConge(emp);
          else if (a === 'del') supprimer(emp);
        };
      });
      const nb = p.querySelector('#btnNew2');
      if (nb) nb.onclick = () => editer(null);
    } else {
      p.querySelectorAll('[data-doc]').forEach(btn => {
        const d = state.docs.find(x => String(x.id) === btn.dataset.doc);
        if (!d) return;
        btn.onclick = () => {
          if (btn.dataset.a === 'voir') revoir(d);
          else supprimerDoc(d);
        };
      });
    }
  }

  /* ---------------- Vue : collaborateurs ---------------- */

  function vueEmployes(liste) {
    if (!state.employes.length) {
      return `<div class="card"><div class="card-body">
        ${UI.empty('Aucun collaborateur enregistré',
          'Créez la fiche d’un employé : son nom, sa fonction, sa date d’embauche et sa rémunération. Les trois documents se rempliront alors tout seuls.',
          '<button class="btn btn-gold" id="btnNew2"><i class="fa-solid fa-user-plus"></i> Créer la première fiche</button>')}
      </div></div>`;
    }

    return `
      <div class="filter-bar">
        <div class="search"><i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" id="q" placeholder="Rechercher un nom, une fonction, un matricule…" value="${U.esc(state.q)}"></div>
        <div style="margin-left:auto;display:flex;gap:8px">
          <button class="btn btn-sm" id="btnNew2"><i class="fa-solid fa-user-plus"></i> Nouveau collaborateur</button>
        </div>
      </div>

      <div class="card"><div class="card-body tight">
        ${liste.length ? `<div class="table-wrap"><table class="data">
          <thead><tr>
            <th>Collaborateur</th><th>Fonction</th><th>Embauche</th>
            <th>Contrat</th><th>Statut</th><th style="text-align:right">Documents</th>
          </tr></thead>
          <tbody>${liste.map(e => `<tr data-id="${U.esc(e.id)}">
            <td>
              <div class="cell-title">${U.esc(nom(e))}</div>
              <div class="cell-sub">${U.esc(e.matricule || 'sans matricule')}${e.telephone ? ' · ' + U.esc(window.SELEX.Phone.pretty(e.telephone)) : ''}</div>
            </td>
            <td class="cell-m">${U.esc(e.fonction || '—')}
              <div class="cell-sub">${U.esc(e.service || '')}</div></td>
            <td class="cell-m">${e.date_embauche ? U.date(e.date_embauche) : '—'}
              <div class="cell-sub">${U.esc(anciennete(e))}</div></td>
            <td class="cell-m">${U.esc((e.type_contrat || '—').replace(/ \(.*\)$/, ''))}
              <div class="cell-sub">${U.esc(e.salaire ? U.money(U.n(e.salaire), e.devise || Settings.current.devise) + ' / ' + (e.salaire_periode || 'mois') : '')}</div></td>
            <td><span class="badge ${actif(e) ? 'b-obtenu' : 'b-refuse'}">${U.esc(e.statut || 'Actif')}</span></td>
            <td><div class="cell-actions">
              <button class="btn-icon" data-a="edit" data-emp="${U.esc(e.id)}" title="Modifier la fiche"><i class="fa-solid fa-pen"></i></button>
              <button class="btn-icon" data-a="contrat" data-emp="${U.esc(e.id)}" title="Générer le contrat de travail"><i class="fa-solid fa-file-signature"></i></button>
              <button class="btn-icon" data-a="service" data-emp="${U.esc(e.id)}" title="Générer l’attestation de service"><i class="fa-solid fa-certificate"></i></button>
              <button class="btn-icon" data-a="conge" data-emp="${U.esc(e.id)}" title="Générer une attestation de congé"><i class="fa-solid fa-umbrella-beach"></i></button>
              <button class="btn-icon danger" data-a="del" data-emp="${U.esc(e.id)}" title="Supprimer la fiche"><i class="fa-solid fa-trash-can"></i></button>
            </div></td>
          </tr>`).join('')}</tbody>
        </table></div>` : UI.empty('Aucun résultat', 'Aucun collaborateur ne correspond à cette recherche.')}
      </div></div>

      <p class="hint" style="margin-top:12px">
        <i class="fa-solid fa-circle-info"></i>
        Les documents se remplissent avec la fiche du collaborateur. Seules les informations propres au document
        (dates du congé, date de fin de service) sont demandées au moment de la génération.
      </p>`;
  }

  /* ---------------- Vue : documents générés ---------------- */

  function vueDocuments() {
    if (!state.docs.length) {
      return `<div class="card"><div class="card-body">
        ${UI.empty('Aucun document généré',
          'Chaque contrat ou attestation produit depuis la fiche d’un collaborateur est archivé ici : vous pouvez le réimprimer à l’identique, même longtemps après.',
          '')}
      </div></div>`;
    }

    const rows = state.docs.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
    return `
      <div class="card"><div class="card-body tight">
        <div class="table-wrap"><table class="data">
          <thead><tr><th>Document</th><th>Type</th><th>Collaborateur</th><th>Émis le</th>
            <th style="text-align:right">Actions</th></tr></thead>
          <tbody>${rows.map(d => {
            const t = TYPE_DOC[d.type] || { titre: d.type, fichier: 'Document' };
            return `<tr>
              <td><span class="docno">${U.esc(d.numero || '—')}</span></td>
              <td class="cell-m">${U.esc(t.titre)}</td>
              <td class="cell-m">${U.esc(d.employe_nom || '—')}</td>
              <td class="cell-m">${U.date(d.date)}</td>
              <td><div class="cell-actions">
                <button class="btn-icon" data-a="voir" data-doc="${U.esc(d.id)}" title="Réimprimer"><i class="fa-solid fa-file-lines"></i></button>
                <button class="btn-icon danger" data-a="del" data-doc="${U.esc(d.id)}" title="Supprimer l’archive"><i class="fa-solid fa-trash-can"></i></button>
              </div></td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>
      </div></div>`;
  }

  /* ---------------- Fiche du collaborateur ---------------- */

  function editer(emp) {
    const isNew = !emp;
    const e = Object.assign({
      statut: 'Actif', devise: Settings.current.devise || 'USD', salaire_periode: 'mois',
      type_contrat: TYPES_CONTRAT[0]
    }, emp || {});

    UI.modal({
      size: 'lg',
      title: isNew ? 'Nouveau collaborateur' : 'Fiche de ' + nom(e),
      subtitle: 'Ces informations remplissent automatiquement le contrat et les attestations.',
      body: `
        <div class="form-grid">
          <div class="section-label span-2">Identité</div>
          <div class="field span-2"><label>Nom et prénom(s) <span class="req">*</span></label>
            <input type="text" id="w_nom" value="${U.esc(e.nom || '')}" placeholder="Ex. KABEYA MUKENDI Jean"></div>
          <div class="field"><label>Date de naissance</label>
            <input type="date" id="w_naiss" value="${U.esc(e.date_naissance || '')}"></div>
          <div class="field"><label>Lieu de naissance</label>
            <input type="text" id="w_lieunaiss" value="${U.esc(e.lieu_naissance || '')}" placeholder="Ex. Kinshasa"></div>
          <div class="field"><label>Nationalité</label>
            <input type="text" id="w_nat" value="${U.esc(e.nationalite || '')}" placeholder="Ex. Congolaise (RDC)"></div>
          <div class="field"><label>État civil</label>
            <select id="w_etat"><option value="">—</option>
              ${ETATS_CIVIL.map(x => `<option${e.etat_civil === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Pièce d’identité</label>
            <input type="text" id="w_piece" value="${U.esc(e.piece_identite || '')}" placeholder="Ex. Passeport OP0123456"></div>
          <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html(e.telephone || '')}</div>
          <div class="field"><label>E-mail</label>
            <input type="email" id="w_email" value="${U.esc(e.email || '')}" placeholder="employe@email.com"></div>
          <div class="field span-2"><label>Adresse (domicile)</label>
            <input type="text" id="w_adr" value="${U.esc(e.adresse || '')}" placeholder="Avenue, quartier, commune"></div>

          <div class="section-label span-2">Emploi</div>
          <div class="field"><label>Matricule</label>
            <input type="text" id="w_matricule" value="${U.esc(e.matricule || '')}" placeholder="Ex. SGT-014"></div>
          <div class="field"><label>Statut</label>
            <select id="w_statut">${STATUTS.map(x => `<option${(e.statut || 'Actif') === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Fonction <span class="req">*</span></label>
            <input type="text" id="w_fonction" value="${U.esc(e.fonction || '')}" placeholder="Ex. Comptable"></div>
          <div class="field"><label>Service / Département</label>
            <input type="text" id="w_service" value="${U.esc(e.service || '')}" placeholder="Ex. Finances"></div>
          <div class="field"><label>Lieu de travail</label>
            <input type="text" id="w_lieu_travail" value="${U.esc(e.lieu_travail || '')}" placeholder="${U.esc(Settings.current.ville_pays || 'Kinshasa')}"></div>
          <div class="field"><label>Date d’embauche <span class="req">*</span></label>
            <input type="date" id="w_embauche" value="${U.esc(e.date_embauche || '')}"></div>
          <div class="field"><label>Date de fin de service</label>
            <input type="date" id="w_sortie" value="${U.esc(e.date_sortie || '')}">
            <span class="hint">À renseigner au départ : elle pré-remplit l’attestation de service.</span></div>
          <div class="field span-2"><label>Type de contrat</label>
            <select id="w_type">${TYPES_CONTRAT.map(x => `<option${e.type_contrat === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Durée</label>
            <input type="text" id="w_duree" value="${U.esc(e.duree_contrat || '')}" placeholder="Ex. 12 mois, indéterminée"></div>
          <div class="field"><label>Période d’essai</label>
            <input type="text" id="w_essai" value="${U.esc(e.essai || '')}" placeholder="Ex. 3 mois"></div>
          <div class="field"><label>Heures par semaine</label>
            <input type="text" id="w_heures" value="${U.esc(e.heures || '')}" placeholder="Ex. 45"></div>
          <div class="field"><label>Horaires</label>
            <input type="text" id="w_horaires" value="${U.esc(e.horaires || '')}" placeholder="Ex. 08h00 – 17h00, du lundi au vendredi"></div>

          <div class="section-label span-2">Rémunération et congés</div>
          <div class="field"><label>Montant</label>
            <input type="number" step="any" min="0" id="w_salaire" value="${U.n(e.salaire) || ''}" placeholder="0,00"></div>
          <div class="field"><label>Devise</label>
            <select id="w_dev">
              ${['USD', 'CDF', 'EUR'].map(d => `<option value="${d}"${(e.devise || 'USD') === d ? ' selected' : ''}>${d}</option>`).join('')}
            </select></div>
          <div class="field"><label>Période de paie</label>
            <select id="w_periode">${PERIODES.map(x => `<option${(e.salaire_periode || 'mois') === x ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Modalité de paiement</label>
            <input type="text" id="w_paie" value="${U.esc(e.mode_paie || '')}" placeholder="Ex. virement bancaire, au plus tard le 5"></div>
          <div class="field"><label>Congé annuel (jours ouvrables)</label>
            <input type="text" id="w_conges" value="${U.esc(e.conges_annuels || '')}" placeholder="Ex. 24"></div>
          <div class="field"><label>Solde de congés actuel</label>
            <input type="number" min="0" step="1" id="w_solde" value="${e.solde_conges != null ? U.n(e.solde_conges) : ''}" placeholder="Ex. 8"></div>
          <div class="field span-2"><label>Notes</label>
            <textarea id="w_notes" placeholder="Observations internes…">${U.esc(e.notes || '')}</textarea></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-primary" data-act="ok"><i class="fa-solid fa-floppy-disk"></i> Enregistrer la fiche</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (ev) => {
          const n = b.querySelector('#w_nom').value.trim();
          if (!n) { UI.toast('Le nom du collaborateur est obligatoire', 'err'); b.querySelector('#w_nom').focus(); return; }
          const btn = ev.currentTarget; btn.disabled = true;
          try {
            const phones = b.querySelectorAll('[data-phone]');
            const row = {
              id: e.id || U.uid(),
              nom: n,
              date_naissance: b.querySelector('#w_naiss').value,
              lieu_naissance: b.querySelector('#w_lieunaiss').value.trim(),
              nationalite: b.querySelector('#w_nat').value.trim(),
              etat_civil: b.querySelector('#w_etat').value,
              piece_identite: b.querySelector('#w_piece').value.trim(),
              telephone: window.SELEX.Phone.get(phones[0]),
              email: b.querySelector('#w_email').value.trim(),
              adresse: b.querySelector('#w_adr').value.trim(),
              matricule: b.querySelector('#w_matricule').value.trim().toUpperCase(),
              statut: b.querySelector('#w_statut').value,
              fonction: b.querySelector('#w_fonction').value.trim(),
              service: b.querySelector('#w_service').value.trim(),
              lieu_travail: b.querySelector('#w_lieu_travail').value.trim(),
              date_embauche: b.querySelector('#w_embauche').value,
              date_sortie: b.querySelector('#w_sortie').value,
              type_contrat: b.querySelector('#w_type').value,
              duree_contrat: b.querySelector('#w_duree').value.trim(),
              essai: b.querySelector('#w_essai').value.trim(),
              heures: b.querySelector('#w_heures').value.trim(),
              horaires: b.querySelector('#w_horaires').value.trim(),
              salaire: U.n(b.querySelector('#w_salaire').value),
              devise: b.querySelector('#w_dev').value,
              salaire_periode: b.querySelector('#w_periode').value,
              mode_paie: b.querySelector('#w_paie').value.trim(),
              conges_annuels: b.querySelector('#w_conges').value.trim(),
              solde_conges: U.n(b.querySelector('#w_solde').value),
              notes: b.querySelector('#w_notes').value.trim()
            };
            /* Aucun id n'est envoyé à la création : la base attribue le sien. */
            const enregistre = await DB.save('employes', row);
            UI.toast(isNew ? 'Fiche de ' + n + ' créée' : 'Fiche enregistrée');
            close();
            await reload();
            /* On reste sur la liste : générer un document consomme un numéro,
               cela doit rester un geste volontaire, pas un effet de bord. */
            void enregistre;
          } catch (err) {
            UI.toast('Enregistrement impossible : ' + err.message, 'err', 5200);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ---------------- Pré-remplissage des documents ---------------- */

  /* Traduit la fiche du collaborateur dans le vocabulaire attendu par le
     moteur de documents : un seul endroit à corriger si un champ change. */
  function donneesDepuis(e, extra) {
    const s = Settings.current;
    return Object.assign({
      employe_nom: e.nom,
      fonction: e.fonction,
      service: e.service,
      date_naissance: e.date_naissance,
      lieu_naissance: e.lieu_naissance,
      nationalite: e.nationalite,
      etat_civil: e.etat_civil,
      piece_identite: e.piece_identite,
      telephone: e.telephone,
      email: e.email,
      adresse: e.adresse,
      matricule: e.matricule,
      lieu_travail: e.lieu_travail,
      date_debut: e.date_embauche,
      date_embauche: e.date_embauche,
      type_contrat: e.type_contrat,
      duree: e.duree_contrat,
      essai: e.essai,
      heures: e.heures,
      horaires: e.horaires,
      salaire: e.salaire,
      devise: e.devise || s.devise || 'USD',
      salaire_periode: e.salaire_periode,
      mode_paie: e.mode_paie,
      conges: e.conges_annuels,
      solde: e.solde_conges,
      lieu_signature: s.ville_pays || 'Kinshasa',
      date_signature: U.today(),
      signature_role: extra && extra.signature_role ? extra.signature_role : 'La Direction'
    }, extra || {});
  }

  /* Archive le document émis : c'est ce qui rend la réimpression fidèle
     même après modification de la fiche du collaborateur. */
  async function archiver(type, emp, numero, donnees) {
    try {
      await DB.create('rh_documents', {
        id: U.uid(),
        numero,
        type,
        employe_id: emp.id || '',
        employe_nom: emp.nom || '',
        date: U.today(),
        donnees: JSON.stringify(donnees)
      });
      await reload();
      return true;
    } catch (e) {
      console.error(e);
      UI.toast('Document généré, mais non archivé : ' + e.message, 'err', 5200);
      return false;
    }
  }

  function presenter(type, numero, emp, donnees) {
    const t = TYPE_DOC[type];
    apercu(DOC[t.doc](donnees), {
      title: t.titre + ' ' + numero,
      subtitle: [emp.nom, emp.fonction, emp.service].filter(Boolean).join(' · '),
      filename: nomFichier(t.fichier, numero),
      tel: emp.telephone || '',
      email: emp.email || '',
      texte: t.titre + ' — ' + (emp.nom || '')
    });
  }

  /* ----- Contrat de travail : tout vient de la fiche ----- */

  function genererContrat(emp) {
    const numero = prochainNumero('CT');
    const donnees = donneesDepuis(emp, { numero, signature_role: 'La Direction' });
    presenter('contrat', numero, emp, donnees);
    archiver('contrat', emp, numero, donnees);
  }

  /* ----- Attestation de service : il manque la fin de service ----- */

  function genererService(emp) {
    UI.modal({
      size: 'sm',
      title: 'Attestation de service',
      subtitle: nom(emp) + ' — ' + (emp.fonction || 'fonction non renseignée'),
      body: `
        <div class="alert info" style="margin-bottom:14px"><i class="fa-solid fa-circle-check"></i>
          <div>L’identité, la fonction et la date d’entrée sont reprises de la fiche. Il ne reste que la fin du service.</div></div>
        <div class="form-grid">
          <div class="field"><label>Date de fin des services <span class="req">*</span></label>
            <input type="date" id="w_fin" value="${U.esc(emp.date_sortie || U.today())}"></div>
          <div class="field"><label>Motif du départ</label>
            <input type="text" id="w_motif" placeholder="Ex. fin de contrat, démission"></div>
          <div class="field span-2"><label>Appréciation du travail</label>
            <textarea id="w_appr" placeholder="Laissé vide : la phrase standard sur le sérieux et la loyauté est imprimée."></textarea></div>
          <div class="field"><label>Fait à</label>
            <input type="text" id="w_lieu" value="${U.esc(Settings.current.ville_pays || 'Kinshasa')}"></div>
          <div class="field"><label>Date de signature</label>
            <input type="date" id="w_date" value="${U.today()}"></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-wand-magic-sparkles"></i> Générer</button>`,
      onMount(b, close) {
        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (ev) => {
          const fin = b.querySelector('#w_fin').value;
          if (!fin) { UI.toast('Renseignez la date de fin des services', 'err'); return; }
          const btn = ev.currentTarget; btn.disabled = true;
          try {
            const numero = prochainNumero('AS');
            const donnees = donneesDepuis(emp, {
              numero,
              date_fin: fin,
              motif_fin: b.querySelector('#w_motif').value.trim(),
              appreciation: b.querySelector('#w_appr').value.trim(),
              lieu_signature: b.querySelector('#w_lieu').value.trim(),
              date_signature: b.querySelector('#w_date').value || U.today(),
              signature_role: 'Le Service du Personnel'
            });
            close();
            presenter('service', numero, emp, donnees);
            await archiver('service', emp, numero, donnees);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ----- Attestation de congé : dates, le reste vient de la fiche ----- */

  function genererConge(emp) {
    const suggestionDebut = U.today();
    const suggestionFin = U.addDays(suggestionDebut, 13);

    UI.modal({
      size: 'sm',
      title: 'Attestation de congé',
      subtitle: nom(emp) + ' — ' + (emp.fonction || ''),
      body: `
        <div class="alert info" style="margin-bottom:14px"><i class="fa-solid fa-circle-check"></i>
          <div>Nom, fonction, matricule et solde sont repris de la fiche. Précisez seulement le congé.</div></div>
        <div class="form-grid">
          <div class="field span-2"><label>Type de congé</label>
            <select id="w_type">${TYPES_CONGE.map(x => `<option>${U.esc(x)}</option>`).join('')}</select></div>
          <div class="field"><label>Du <span class="req">*</span></label>
            <input type="date" id="w_debut" value="${suggestionDebut}"></div>
          <div class="field"><label>Au <span class="req">*</span></label>
            <input type="date" id="w_fin" value="${suggestionFin}"></div>
          <div class="field"><label>Durée (jours)</label>
            <input type="number" min="0" step="1" id="w_jours" value="14"></div>
          <div class="field"><label>Solde restant</label>
            <input type="number" min="0" step="1" id="w_solde" value="${emp.solde_conges != null ? U.n(emp.solde_conges) : ''}"></div>
          <div class="field"><label>Reprise du service</label>
            <input type="date" id="w_reprise" value="${U.addDays(suggestionFin, 1)}"></div>
          <div class="field"><label>Salaire pendant le congé</label>
            <select id="w_remu"><option value="oui">Maintenu (payé)</option><option value="non">Non rémunéré</option></select></div>
          <div class="field span-2"><label>Motif / Observations</label>
            <input type="text" id="w_motif" placeholder="Ex. repos annuel, remplacé par…"></div>
        </div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-wand-magic-sparkles"></i> Générer</button>`,
      onMount(b, close) {
        const du = b.querySelector('#w_debut');
        const au = b.querySelector('#w_fin');
        const jours = b.querySelector('#w_jours');
        const reprise = b.querySelector('#w_reprise');
        const maj = () => {
          if (!du.value || !au.value) return;
          const n = Math.round((new Date(au.value + 'T12:00:00') - new Date(du.value + 'T12:00:00')) / 86400000) + 1;
          if (n > 0) jours.value = String(n);
          reprise.value = U.addDays(au.value, 1);
        };
        du.onchange = maj;
        au.onchange = maj;

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=ok]').onclick = async (ev) => {
          if (!du.value || !au.value) { UI.toast('Renseignez la période du congé', 'err'); return; }
          const btn = ev.currentTarget; btn.disabled = true;
          try {
            const numero = prochainNumero('AC');
            const donnees = donneesDepuis(emp, {
              numero,
              type_conge: b.querySelector('#w_type').value,
              motif: b.querySelector('#w_motif').value.trim(),
              date_debut: du.value,
              date_fin: au.value,
              jours: U.n(jours.value),
              solde: U.n(b.querySelector('#w_solde').value),
              date_reprise: reprise.value,
              reprise_salaire: b.querySelector('#w_remu').value,
              signature_role: 'Le Service du Personnel'
            });
            close();
            presenter('conge', numero, emp, donnees);
            await archiver('conge', emp, numero, donnees);
          } finally { btn.disabled = false; }
        };
      }
    });
  }

  /* ---------------- Réimpression d'un document archivé ---------------- */

  function revoir(d) {
    const t = TYPE_DOC[d.type];
    if (!t) { UI.toast('Type de document inconnu', 'err'); return; }
    let donnees = {};
    try { donnees = JSON.parse(d.donnees || '{}'); } catch (e) { donnees = {}; }
    apercu(DOC[t.doc](donnees), {
      title: t.titre + ' ' + (d.numero || ''),
      subtitle: [d.employe_nom, U.dateLong(d.date)].filter(Boolean).join(' · '),
      filename: nomFichier(t.fichier, d.numero),
      texte: t.titre + ' — ' + (d.employe_nom || '')
    });
  }

  /* ---------------- Suppressions ---------------- */

  async function supprimer(emp) {
    const nb = state.docs.filter(d => String(d.employe_id) === String(emp.id)).length;
    const ok = await UI.confirm({
      title: 'Supprimer la fiche',
      message: 'Supprimer définitivement la fiche de ' + nom(emp) + ' ?'
        + (nb ? ' Les ' + nb + ' document(s) déjà générés restent archivés et réimprimables.' : ''),
      confirm: 'Supprimer',
      danger: true
    });
    if (!ok) return;
    try {
      await DB.remove('employes', emp.id);
      UI.toast('Fiche supprimée');
      await reload();
    } catch (e) {
      UI.toast('Suppression impossible : ' + e.message, 'err', 5000);
    }
  }

  async function supprimerDoc(d) {
    const t = TYPE_DOC[d.type] || { titre: 'Document' };
    const ok = await UI.confirm({
      title: 'Supprimer l’archive',
      message: 'Retirer ' + t.titre + ' ' + (d.numero || '') + ' de la liste des documents générés ? '
        + 'Le document papier déjà remis n’est pas concerné.',
      confirm: 'Supprimer',
      danger: true
    });
    if (!ok) return;
    try {
      await DB.remove('rh_documents', d.id);
      UI.toast('Archive supprimée');
      await reload();
    } catch (e) {
      UI.toast('Suppression impossible : ' + e.message, 'err', 5000);
    }
  }

  init();
})();
