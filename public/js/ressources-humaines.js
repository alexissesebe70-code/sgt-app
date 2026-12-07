/* =========================================================
   SELEX GÉNÉRAL TRADING — Module Ressources humaines
   Modèles de documents RH à compléter puis à générer :
   contrat de travail, attestation de service, attestation de congé.
   ========================================================= */
(function () {
  'use strict';
  const { U, UI, Shell, Settings, DOC, apercu, nomFichier } = window.SELEX;

  const TYPES_CONTRAT = ['Contrat à durée indéterminée (CDI)', 'Contrat à durée déterminée (CDD)',
    'Contrat de stage', 'Contrat de prestation', 'Contrat d’essai', 'Autre'];
  const PERIODES = ['mois', 'quinzaine', 'semaine', 'jour', 'heure'];
  const TYPES_CONGE = ['Congé annuel payé', 'Congé de circonstance (mariage)', 'Congé de maternité',
    'Congé de paternité', 'Congé de maladie', 'Congé exceptionnel', 'Congé sans solde', 'Autre'];
  const ETATS_CIVIL = ['Célibataire', 'Marié(e)', 'Divorcé(e)', 'Veuf(ve)', 'Union libre'];
  const AFFECTATIONS = ['Le Service du Personnel', 'La Direction', 'La Direction des Ressources Humaines'];

  const state = { page: null };

  /* Référence par défaut : jamais imposée, toujours modifiable. */
  function reference(prefixe) {
    const y = new Date().getFullYear();
    return prefixe + '-' + y + '-001';
  }

  /* ---------------- Démarrage ---------------- */

  async function init() {
    await SGT_AUTH.exigerSession();
    await Settings.load();
    state.page = Shell.mount({
      page: 'rh',
      title: 'Ressources humaines',
      subtitle: 'Contrat de travail · Attestation de service · Attestation de congé'
    });
    render();
  }

  /* ---------------- Page : les trois modèles ---------------- */

  const MODELES = [
    {
      cle: 'contrat',
      icone: 'fa-file-signature',
      titre: 'Contrat de travail',
      texte: 'Engagement d’un employé : identité, fonction, conditions, rémunération, obligations et signatures.',
      badge: 'Modèle vierge'
    },
    {
      cle: 'service',
      icone: 'fa-certificate',
      titre: 'Attestation de service',
      texte: 'Certificat de travail délivré à la fin des fonctions : identité, poste occupé, période et appréciation.',
      badge: 'Modèle vierge'
    },
    {
      cle: 'conge',
      icone: 'fa-umbrella-beach',
      titre: 'Attestation de congé',
      texte: 'Autorisation d’absence : type de congé, période, durée, solde restant et date de reprise du service.',
      badge: 'Modèle vierge'
    }
  ];

  function render() {
    const s = Settings.current;
    state.page.innerHTML = `
      <div class="alert info" style="margin-bottom:16px">
        <i class="fa-solid fa-circle-info"></i>
        <div>
          <strong>Un modèle, pas un formulaire d’embauche.</strong>
          Choisissez un modèle, remplissez ce que vous savez, puis cliquez sur <strong>Générer</strong>.
          Tout champ laissé vide s’imprime en pointillés, pour être complété à la main sur le papier.
        </div>
      </div>

      <div class="grid-3" style="display:grid;gap:16px">
        ${MODELES.map(m => `
          <article class="card rh-carte" data-modele="${m.cle}">
            <div class="card-body">
              <div class="rh-carte-icone"><i class="fa-solid ${m.icone}"></i></div>
              <h3 class="rh-carte-titre">${U.esc(m.titre)}</h3>
              <p class="rh-carte-texte">${U.esc(m.texte)}</p>
              <span class="chip plain" style="margin-top:2px"><i class="fa-solid fa-file-lines"></i> ${U.esc(m.badge)}</span>
              <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
                <button class="btn btn-gold btn-sm" data-a="generer">
                  <i class="fa-solid fa-wand-magic-sparkles"></i> Générer
                </button>
                <button class="btn btn-sm" data-a="vierge">
                  <i class="fa-regular fa-eye"></i> Voir le modèle vierge
                </button>
              </div>
            </div>
          </article>`).join('')}
      </div>

      <div class="card" style="margin-top:18px">
        <div class="card-head">
          <div class="card-title">Identité imprimée sur les documents
            <small>Reprise des paramètres de l’entreprise</small></div>
        </div>
        <div class="card-body">
          <div class="grid-2" style="display:grid;gap:6px 24px">
            <div class="stat-line"><span>Société</span><strong>${U.esc(s.nom || 'SELEX GÉNÉRAL TRADING')}</strong></div>
            <div class="stat-line"><span>RCCM</span><strong>${U.esc(s.rccm || '—')}</strong></div>
            <div class="stat-line"><span>ID. NAT.</span><strong>${U.esc(s.id_nat || '—')}</strong></div>
            <div class="stat-line"><span>N° impôt</span><strong>${U.esc(s.impot || '—')}</strong></div>
            <div class="stat-line"><span>Adresse</span><strong>${U.esc(s.adresse1 || '—')}</strong></div>
            <div class="stat-line"><span>Téléphone</span><strong>${U.esc(s.telephone || '—')}</strong></div>
          </div>
          <p class="hint" style="margin:14px 0 0">
            Ces mentions proviennent de la page <a href="parametres.html">Paramètres</a>.
            Modifiez-les là-bas pour les corriger sur tous les documents à la fois.
          </p>
        </div>
      </div>`;

    state.page.querySelectorAll('[data-modele]').forEach(carte => {
      const cle = carte.dataset.modele;
      carte.querySelector('[data-a=generer]').onclick = () => ouvrir(cle);
      carte.querySelector('[data-a=vierge]').onclick = () => {
        apercu(documentDe(cle, {}), optionsApercu(cle, {}));
      };
    });
  }

  /* ---------------- Construction du document ---------------- */

  function documentDe(cle, d) {
    if (cle === 'contrat') return DOC.contratTravail(d);
    if (cle === 'service') return DOC.attestationService(d);
    return DOC.attestationConge(d);
  }

  function optionsApercu(cle, d) {
    const qui = (d.employe_nom || '').trim();
    const base = {
      contrat: ['CONTRAT DE TRAVAIL', 'Contrat-de-travail'],
      service: ['ATTESTATION DE SERVICE', 'Attestation-de-service'],
      conge: ['ATTESTATION DE CONGÉ', 'Attestation-de-conge']
    }[cle];
    return {
      title: base[0] + (d.numero ? ' ' + d.numero : ''),
      subtitle: qui || 'Modèle à compléter',
      filename: nomFichier(base[1], d.numero || 'modele'),
      tel: d.telephone || '',
      email: d.email || '',
      texte: qui
        ? `${base[0]} — ${qui}`
        : `${base[0]} — modèle SELEX GÉNÉRAL TRADING`
    };
  }

  /* ---------------- Formulaire de saisie ---------------- */

  function ouvrir(cle) {
    const cfg = {
      contrat: {
        titre: 'Contrat de travail',
        sous: 'Renseignez l’employé et les conditions du contrat. Les champs vides restent en pointillés.',
        prefixe: 'CT',
        corps: corpsContrat
      },
      service: {
        titre: 'Attestation de service',
        sous: 'Renseignez l’employé et la période travaillée. Les champs vides restent en pointillés.',
        prefixe: 'AS',
        corps: corpsService
      },
      conge: {
        titre: 'Attestation de congé',
        sous: 'Renseignez l’employé et les dates du congé. Les champs vides restent en pointillés.',
        prefixe: 'AC',
        corps: corpsConge
      }
    }[cle];

    const d = { numero: reference(cfg.prefixe), date_signature: U.today() };

    UI.modal({
      size: 'lg',
      title: cfg.titre,
      subtitle: cfg.sous,
      body: `<div class="form-grid">${cfg.corps(d)}</div>`,
      footer: `<button class="btn" data-act="no">Annuler</button><div class="spacer"></div>
        <button class="btn" data-act="vierge"><i class="fa-regular fa-file"></i> Modèle vierge</button>
        <button class="btn btn-gold" data-act="ok"><i class="fa-solid fa-wand-magic-sparkles"></i> Générer</button>`,
      onMount(b, close) {
        const lie = () => lire(cle, b);
        /* Calculs vivants : durée du congé et date de reprise suivent les dates. */
        if (cle === 'conge') {
          const du = b.querySelector('#w_debut');
          const au = b.querySelector('#w_fin');
          const jours = b.querySelector('#w_jours');
          const reprise = b.querySelector('#w_reprise');
          const maj = () => {
            if (du.value && au.value) {
              const n = Math.round((new Date(au.value + 'T12:00:00') - new Date(du.value + 'T12:00:00')) / 86400000) + 1;
              if (n > 0) jours.value = String(n);
              if (!reprise.dataset.touche) reprise.value = U.addDays(au.value, 1);
            }
          };
          du.onchange = maj;
          au.onchange = maj;
          reprise.oninput = () => { reprise.dataset.touche = '1'; };
        }
        /* Total de la rémunération dans le contrat : contrôle de lecture. */
        if (cle === 'contrat') {
          const sal = b.querySelector('#w_salaire');
          const dev = b.querySelector('#w_dev');
          const per = b.querySelector('#w_periode');
          const echo = b.querySelector('#w_salaire_echo');
          const maj = () => {
            const v = U.n(sal.value);
            echo.textContent = v > 0
              ? U.money(v, dev.value) + ' par ' + (per.value || 'mois')
              : 'Aucun montant saisi — la ligne restera en pointillés';
          };
          [sal, dev, per].forEach(el => { el.onchange = maj; el.oninput = maj; });
          maj();
        }

        b.querySelector('[data-act=no]').onclick = close;
        b.querySelector('[data-act=vierge]').onclick = () => {
          close();
          apercu(documentDe(cle, {}), optionsApercu(cle, {}));
        };
        b.querySelector('[data-act=ok]').onclick = () => {
          const data = lie();
          if (!String(data.employe_nom || '').trim()) {
            UI.toast('Renseignez au moins le nom de l’employé (ou utilisez le modèle vierge)', 'err', 4200);
            b.querySelector('#w_nom').focus();
            return;
          }
          close();
          apercu(documentDe(cle, data), optionsApercu(cle, data));
        };
      }
    });
  }

  /* ----- Champs communs ----- */

  function champIdentite() {
    return `
      <div class="section-label span-2">Employé(e)</div>
      <div class="field span-2"><label>Nom et prénom(s)</label>
        <input type="text" id="w_nom" placeholder="Ex. KABEYA MUKENDI Jean"></div>
      <div class="field"><label>Date de naissance</label>
        <input type="date" id="w_naiss"></div>
      <div class="field"><label>Lieu de naissance</label>
        <input type="text" id="w_lieunaiss" placeholder="Ex. Kinshasa"></div>
      <div class="field"><label>Nationalité</label>
        <input type="text" id="w_nat" placeholder="Ex. Congolaise (RDC)"></div>
      <div class="field"><label>État civil</label>
        <select id="w_etat"><option value="">—</option>
          ${ETATS_CIVIL.map(x => `<option>${U.esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label>Pièce d’identité</label>
        <input type="text" id="w_piece" placeholder="Ex. Passeport OP0123456"></div>
      <div class="field"><label>Téléphone</label>${window.SELEX.Phone.html('')}</div>
      <div class="field span-2"><label>Adresse (domicile)</label>
        <input type="text" id="w_adr" placeholder="Avenue, quartier, commune"></div>
      <div class="field span-2"><label>E-mail</label>
        <input type="email" id="w_email" placeholder="employe@email.com"></div>`;
  }

  function champSignature(roleParDefaut) {
    return `
      <div class="section-label span-2">Signature</div>
      <div class="field"><label>Fait à</label>
        <input type="text" id="w_lieu" placeholder="${U.esc(Settings.current.ville_pays || 'Kinshasa')}"></div>
      <div class="field"><label>Date de signature</label>
        <input type="date" id="w_date" value="${U.today()}"></div>
      <div class="field span-2"><label>Qualité du signataire</label>
        <select id="w_role">${AFFECTATIONS.map(x => `<option${x === roleParDefaut ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>`;
  }

  /* ----- Corps de chaque formulaire ----- */

  function corpsContrat() {
    return `
      <div class="field"><label>Référence du contrat</label>
        <input type="text" id="w_num" value="${reference('CT')}"></div>
      <div class="field"><label>Devise de la rémunération</label>
        <select id="w_dev">
          <option value="USD"${Settings.current.devise === 'USD' ? ' selected' : ''}>USD — Dollar</option>
          <option value="CDF"${Settings.current.devise === 'CDF' ? ' selected' : ''}>CDF — Franc congolais</option>
          <option value="EUR"${Settings.current.devise === 'EUR' ? ' selected' : ''}>EUR — Euro</option>
        </select></div>
      ${champIdentite()}

      <div class="section-label span-2">Emploi</div>
      <div class="field"><label>Fonction</label>
        <input type="text" id="w_fonction" placeholder="Ex. Comptable"></div>
      <div class="field"><label>Service / Département</label>
        <input type="text" id="w_service" placeholder="Ex. Finances"></div>
      <div class="field"><label>Lieu de travail</label>
        <input type="text" id="w_lieu_travail" placeholder="${U.esc(Settings.current.ville_pays || 'Kinshasa')}"></div>
      <div class="field"><label>Date d’embauche</label>
        <input type="date" id="w_debut"></div>
      <div class="field span-2"><label>Type de contrat</label>
        <select id="w_type">${TYPES_CONTRAT.map(x => `<option>${U.esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label>Durée</label>
        <input type="text" id="w_duree" placeholder="Ex. 12 mois, indéterminée"></div>
      <div class="field"><label>Période d’essai</label>
        <input type="text" id="w_essai" placeholder="Ex. 3 mois"></div>
      <div class="field"><label>Heures par semaine</label>
        <input type="text" id="w_heures" placeholder="Ex. 45"></div>
      <div class="field"><label>Horaires</label>
        <input type="text" id="w_horaires" placeholder="Ex. 08h00 – 17h00, du lundi au vendredi"></div>

      <div class="section-label span-2">Rémunération et congés</div>
      <div class="field"><label>Montant</label>
        <input type="number" step="any" min="0" id="w_salaire" placeholder="0,00"></div>
      <div class="field"><label>Période de paie</label>
        <select id="w_periode">${PERIODES.map(x => `<option${x === 'mois' ? ' selected' : ''}>${U.esc(x)}</option>`).join('')}</select></div>
      <div class="field span-2"><label>Aperçu</label>
        <div class="fieldset" style="padding:10px 12px;background:#f6f9fc">
          <strong id="w_salaire_echo" style="font-size:12.6px;color:#33465e">—</strong></div></div>
      <div class="field"><label>Modalité de paiement</label>
        <input type="text" id="w_paie" placeholder="Ex. virement bancaire, au plus tard le 5"></div>
      <div class="field"><label>Congé annuel (jours ouvrables)</label>
        <input type="text" id="w_conges" placeholder="Ex. 24"></div>

      ${champSignature('La Direction')}`;
  }

  function corpsService() {
    return `
      <div class="field span-2"><label>Référence de l’attestation</label>
        <input type="text" id="w_num" value="${reference('AS')}"></div>
      ${champIdentite()}

      <div class="section-label span-2">Service effectué</div>
      <div class="field"><label>Fonction occupée</label>
        <input type="text" id="w_fonction" placeholder="Ex. Chauffeur"></div>
      <div class="field"><label>Service / Département</label>
        <input type="text" id="w_service" placeholder="Ex. Logistique"></div>
      <div class="field span-2"><label>Type de contrat</label>
        <select id="w_type">${TYPES_CONTRAT.map(x => `<option>${U.esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label>Date d’entrée en service</label>
        <input type="date" id="w_debut"></div>
      <div class="field"><label>Date de fin des services</label>
        <input type="date" id="w_fin"></div>
      <div class="field span-2"><label>Motif du départ</label>
        <input type="text" id="w_motif_fin" placeholder="Ex. fin de contrat, démission, licenciement"></div>
      <div class="field span-2"><label>Appréciation du travail</label>
        <textarea id="w_appreciation" placeholder="Laissé vide : la phrase standard sur le sérieux et la loyauté est imprimée."></textarea></div>

      ${champSignature('Le Service du Personnel')}`;
  }

  function corpsConge() {
    return `
      <div class="field span-2"><label>Référence de l’attestation</label>
        <input type="text" id="w_num" value="${reference('AC')}"></div>

      <div class="section-label span-2">Employé(e)</div>
      <div class="field span-2"><label>Nom et prénom(s)</label>
        <input type="text" id="w_nom" placeholder="Ex. KABEYA MUKENDI Jean"></div>
      <div class="field"><label>Fonction</label>
        <input type="text" id="w_fonction" placeholder="Ex. Comptable"></div>
      <div class="field"><label>Service / Département</label>
        <input type="text" id="w_service" placeholder="Ex. Finances"></div>
      <div class="field"><label>Matricule</label>
        <input type="text" id="w_matricule" placeholder="Ex. SGT-014"></div>
      <div class="field"><label>Date d’embauche</label>
        <input type="date" id="w_embauche"></div>

      <div class="section-label span-2">Le congé</div>
      <div class="field"><label>Type de congé</label>
        <select id="w_type_conge">${TYPES_CONGE.map(x => `<option>${U.esc(x)}</option>`).join('')}</select></div>
      <div class="field"><label>Motif / Justification</label>
        <input type="text" id="w_motif" placeholder="Ex. repos annuel"></div>
      <div class="field"><label>Période — du</label>
        <input type="date" id="w_debut"></div>
      <div class="field"><label>Période — au</label>
        <input type="date" id="w_fin"></div>
      <div class="field"><label>Durée (jours)</label>
        <input type="number" min="0" step="1" id="w_jours" placeholder="Calculée automatiquement"></div>
      <div class="field"><label>Solde de congés restant</label>
        <input type="number" min="0" step="1" id="w_solde" placeholder="Ex. 8"></div>
      <div class="field span-2"><label>Date de reprise du service</label>
        <input type="date" id="w_reprise"></div>
      <div class="field span-2"><label>Salaire pendant le congé</label>
        <select id="w_remunere">
          <option value="oui">Maintenu (congé payé)</option>
          <option value="non">Non rémunéré (congé sans solde)</option>
        </select></div>
      <div class="field span-2"><label>Observations</label>
        <textarea id="w_notes" placeholder="Consignes de passation, remplaçant, etc."></textarea></div>

      ${champSignature('Le Service du Personnel')}`;
  }

  /* ----- Lecture du formulaire ----- */

  function val(b, sel) {
    const el = b.querySelector(sel);
    return el ? String(el.value || '').trim() : '';
  }

  function lire(cle, b) {
    const phones = b.querySelectorAll('[data-phone]');
    const commun = {
      numero: val(b, '#w_num'),
      employe_nom: val(b, '#w_nom'),
      fonction: val(b, '#w_fonction'),
      service: val(b, '#w_service'),
      lieu_signature: val(b, '#w_lieu'),
      date_signature: val(b, '#w_date'),
      signature_role: val(b, '#w_role')
    };

    if (cle === 'contrat') {
      return Object.assign(commun, {
        date_naissance: val(b, '#w_naiss'),
        lieu_naissance: val(b, '#w_lieunaiss'),
        nationalite: val(b, '#w_nat'),
        etat_civil: val(b, '#w_etat'),
        piece_identite: val(b, '#w_piece'),
        telephone: window.SELEX.Phone.get(phones[0]),
        adresse: val(b, '#w_adr'),
        email: val(b, '#w_email'),
        lieu_travail: val(b, '#w_lieu_travail'),
        date_debut: val(b, '#w_debut'),
        type_contrat: val(b, '#w_type'),
        duree: val(b, '#w_duree'),
        essai: val(b, '#w_essai'),
        heures: val(b, '#w_heures'),
        horaires: val(b, '#w_horaires'),
        salaire: U.n(val(b, '#w_salaire')),
        devise: val(b, '#w_dev'),
        salaire_periode: val(b, '#w_periode'),
        mode_paie: val(b, '#w_paie'),
        conges: val(b, '#w_conges')
      });
    }

    if (cle === 'service') {
      return Object.assign(commun, {
        date_naissance: val(b, '#w_naiss'),
        lieu_naissance: val(b, '#w_lieunaiss'),
        nationalite: val(b, '#w_nat'),
        etat_civil: val(b, '#w_etat'),
        piece_identite: val(b, '#w_piece'),
        telephone: window.SELEX.Phone.get(phones[0]),
        adresse: val(b, '#w_adr'),
        email: val(b, '#w_email'),
        type_contrat: val(b, '#w_type'),
        date_debut: val(b, '#w_debut'),
        date_fin: val(b, '#w_fin'),
        motif_fin: val(b, '#w_motif_fin'),
        appreciation: val(b, '#w_appreciation')
      });
    }

    return Object.assign(commun, {
      matricule: val(b, '#w_matricule'),
      date_embauche: val(b, '#w_embauche'),
      type_conge: val(b, '#w_type_conge'),
      motif: val(b, '#w_motif'),
      date_debut: val(b, '#w_debut'),
      date_fin: val(b, '#w_fin'),
      jours: U.n(val(b, '#w_jours')),
      solde: U.n(val(b, '#w_solde')),
      date_reprise: val(b, '#w_reprise'),
      reprise_salaire: val(b, '#w_remunere') || 'oui',
      notes: val(b, '#w_notes')
    });
  }

  init();
})();
