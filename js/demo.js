/* =========================================================
   SELEX — jeu de données de démonstration
   Chargé uniquement avec ?demo=1 (jamais enregistré en base)
   ========================================================= */
window.buildDemoData = function () {
  const T = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };
  const y = new Date().getFullYear();
  const id = (p, n) => p + '-' + n;

  const clients = [
    { id: id('cli', 1), nom: 'Groupe Kin Transport SARL', type: 'Entreprise', telephone: '+243 991 234 567', email: 'achats@kintransport.cd', adresse: '12, Av. Lumumba, Gombe', ville: 'Kinshasa', pays: 'RDC', note: 'Client grands volumes — paiement banque.' },
    { id: id('cli', 2), nom: 'M. José Kabeya', type: 'Particulier', telephone: '+243 824 556 771', email: 'jose.kabeya@gmail.com', adresse: '45, Rue Kasa-Vubu, Lemba', ville: 'Kinshasa', pays: 'RDC', note: '' },
    { id: id('cli', 3), nom: 'Société Minière du Katanga', type: 'Entreprise', telephone: '+243 970 118 220', email: 'logistique@smk-atanga.cd', adresse: 'Av. Mobutu, Lubumbashi', ville: 'Lubumbashi', pays: 'RDC', note: 'Facturation en USD, virement.' },
    { id: id('cli', 4), nom: 'Mme Grâce Mbuyi', type: 'Particulier', telephone: '+243 812 004 900', email: 'grace.mbuyi@yahoo.fr', adresse: '78, Av. de la Paix, Ngaliema', ville: 'Kinshasa', pays: 'RDC', note: 'Achat véhicule Dubaï.' },
    { id: id('cli', 5), nom: 'Ets Bonheur & Fils', type: 'Revendeur', telephone: '+243 899 771 003', email: 'bonheur.fils@gmail.com', adresse: 'Marché central, Matete', ville: 'Kinshasa', pays: 'RDC', note: 'Revendeur électronique.' }
  ];

  const factures = [
    {
      id: 'fac-1', numero: 'PF-' + y + '-001', type: 'proforma', client_id: 'cli-1',
      client_nom: 'Groupe Kin Transport SARL', client_telephone: '+243 991 234 567',
      client_email: 'achats@kintransport.cd', client_adresse: '12, Av. Lumumba, Gombe',
      date: T(-24), echeance: T(6), devise: 'USD', objet: 'Fourniture de 40 climatiseurs split 1,5 CV',
      lignes: [
        { designation: 'Climatiseur split 1,5 CV — marque Midea', quantite: 40, unite: 'U', prix: 285 },
        { designation: 'Installation et mise en service', quantite: 40, unite: 'U', prix: 25 }
      ],
      remise: 0, tva_taux: 16, deja_paye: 0, statut: 'envoyee', conditions: '', notes: ''
    },
    {
      id: 'fac-2', numero: 'AC-' + y + '-001', type: 'acompte', client_id: 'cli-4', parent_id: 'fac-6',
      client_nom: 'Mme Grâce Mbuyi', client_telephone: '+243 812 004 900',
      client_email: 'grace.mbuyi@yahoo.fr', client_adresse: '78, Av. de la Paix, Ngaliema',
      date: T(-18), echeance: T(2), devise: 'USD', objet: 'Acompte 40 % — Toyota Land Cruiser Prado 2022 (Dubaï)',
      lignes: [{ designation: 'Acompte 40 % sur dossier véhicule Toyota Prado 2022', quantite: 1, unite: 'Forfait', prix: 12000 }],
      remise: 0, tva_taux: 0, deja_paye: 0, statut: 'payee', conditions: '', notes: 'Reçu par virement — réf. BCDC/88213.'
    },
    {
      id: 'fac-3', numero: 'FF-' + y + '-001', type: 'finale', client_id: 'cli-3', parent_id: 'fac-7',
      client_nom: 'Société Minière du Katanga', client_telephone: '+243 970 118 220',
      client_email: 'logistique@smk-atanga.cd', client_adresse: 'Av. Mobutu, Lubumbashi',
      date: T(-9), echeance: T(11), devise: 'USD', objet: 'Solde de facture — lot de pièces détachées et pneus',
      lignes: [
        { designation: 'Lot pneus 12.00R20 (camion)', quantite: 24, unite: 'U', prix: 340 },
        { designation: 'Filtres à huile poids lourd', quantite: 120, unite: 'U', prix: 18 },
        { designation: 'Transport Lubumbashi', quantite: 1, unite: 'Forfait', prix: 1200 }
      ],
      remise: 500, tva_taux: 16, deja_paye: 5000, statut: 'envoyee', conditions: '', notes: ''
    },
    {
      id: 'fac-4', numero: 'PF-' + y + '-002', type: 'proforma', client_id: 'cli-5',
      client_nom: 'Ets Bonheur & Fils', client_telephone: '+243 899 771 003',
      client_email: 'bonheur.fils@gmail.com', client_adresse: 'Marché central, Matete',
      date: T(-4), echeance: T(11), devise: 'USD', objet: 'Import téléviseurs LED 43" — conteneur 20 pieds',
      lignes: [{ designation: 'Téléviseur LED 43" Smart', quantite: 180, unite: 'U', prix: 128 }],
      remise: 0, tva_taux: 16, deja_paye: 0, statut: 'brouillon', conditions: '', notes: ''
    },
    {
      id: 'fac-5', numero: 'AC-' + y + '-002', type: 'acompte', client_id: 'cli-2', parent_id: 'fac-8',
      client_nom: 'M. José Kabeya', client_telephone: '+243 824 556 771',
      client_email: 'jose.kabeya@gmail.com', client_adresse: '45, Rue Kasa-Vubu, Lemba',
      date: T(-2), echeance: T(3), devise: 'USD', objet: 'Acompte — Honda Civic 2019 (Japon)',
      lignes: [{ designation: 'Acompte sur dossier véhicule Honda Civic 2019', quantite: 1, unite: 'Forfait', prix: 4500 }],
      remise: 0, tva_taux: 0, deja_paye: 0, statut: 'payee', conditions: '', notes: ''
    },
    {
      id: 'fac-6', numero: 'PF-' + y + '-003', type: 'proforma', client_id: 'cli-4',
      client_nom: 'Mme Grâce Mbuyi', client_telephone: '+243 812 004 900',
      client_email: 'grace.mbuyi@yahoo.fr', client_adresse: '78, Av. de la Paix, Ngaliema',
      date: T(-30), echeance: T(0), devise: 'USD', objet: 'Dossier import — Toyota Land Cruiser Prado 2022 (Dubaï)',
      lignes: [
        { designation: 'Toyota Land Cruiser Prado 2022 — véhicule', quantite: 1, unite: 'U', prix: 24000 },
        { designation: 'Fret Dubaï → Kinshasa', quantite: 1, unite: 'Forfait', prix: 4200 },
        { designation: 'Douane (RDC)', quantite: 1, unite: 'Forfait', prix: 6800 }
      ],
      remise: 0, tva_taux: 0, deja_paye: 12000, statut: 'envoyee', conditions: '', notes: ''
    },
    {
      id: 'fac-7', numero: 'PF-' + y + '-004', type: 'proforma', client_id: 'cli-3',
      client_nom: 'Société Minière du Katanga', client_telephone: '+243 970 118 220',
      client_email: 'logistique@smk-atanga.cd', client_adresse: 'Av. Mobutu, Lubumbashi',
      date: T(-20), echeance: T(0), devise: 'USD', objet: 'Pièces détachées et pneumatiques poids lourd',
      lignes: [
        { designation: 'Lot pneus 12.00R20 (camion)', quantite: 24, unite: 'U', prix: 340 },
        { designation: 'Filtres à huile poids lourd', quantite: 120, unite: 'U', prix: 18 },
        { designation: 'Transport Lubumbashi', quantite: 1, unite: 'Forfait', prix: 1200 }
      ],
      remise: 500, tva_taux: 16, deja_paye: 5000, statut: 'envoyee', conditions: '', notes: ''
    },
    {
      id: 'fac-8', numero: 'PF-' + y + '-005', type: 'proforma', client_id: 'cli-2',
      client_nom: 'M. José Kabeya', client_telephone: '+243 824 556 771',
      client_email: 'jose.kabeya@gmail.com', client_adresse: '45, Rue Kasa-Vubu, Lemba',
      date: T(-12), echeance: T(2), devise: 'USD', objet: 'Dossier import — Honda Civic 2019 (Japon)',
      lignes: [
        { designation: 'Honda Civic 2019 — véhicule', quantite: 1, unite: 'U', prix: 11500 },
        { designation: 'Fret Japon → Kinshasa', quantite: 1, unite: 'Forfait', prix: 2600 },
        { designation: 'Douane (RDC)', quantite: 1, unite: 'Forfait', prix: 3400 }
      ],
      remise: 0, tva_taux: 0, deja_paye: 4500, statut: 'envoyee', conditions: '', notes: ''
    }
  ];

  const paiements = [
    { id: 'pay-1', facture_id: 'fac-2', vehicule_id: 'veh-1', reference_doc: 'AC-' + y + '-001', client_nom: 'Mme Grâce Mbuyi', date: T(-18), montant: 12000, devise: 'USD', mode: 'Banque', reference: 'BCDC/88213', note: 'Acompte 40 %', en_comptabilite: true },
    { id: 'pay-2', facture_id: 'fac-5', vehicule_id: 'veh-2', reference_doc: 'AC-' + y + '-002', client_nom: 'M. José Kabeya', date: T(-2), montant: 4500, devise: 'USD', mode: 'Mobile Money', reference: 'M-PESA 77231', note: 'Acompte véhicule', en_comptabilite: true },
    { id: 'pay-3', facture_id: 'fac-3', reference_doc: 'FF-' + y + '-001', client_nom: 'Société Minière du Katanga', date: T(-6), montant: 5000, devise: 'USD', mode: 'Banque', reference: 'RAWBANK/55120', note: 'Acompte sur solde', en_comptabilite: true }
  ];

  const vehicules = [
    { id: 'veh-1', numero: 'BCV-' + y + '-001', client_id: 'cli-4', client_nom: 'Mme Grâce Mbuyi', client_telephone: '+243 812 004 900', client_email: 'grace.mbuyi@yahoo.fr', date: T(-30), marque: 'Toyota', modele: 'Land Cruiser Prado', annee: '2022', chassis: 'JTEBH9FJX0K123456', couleur: 'Blanc nacré', pays_origine: 'Dubaï (EAU)', prix_vehicule: 24000, fret: 4200, douane: 6800, douane_tva: 0, autres_frais: 900, manutention: 250, tva_active: true, tva_taux: 16, devise: 'USD', statut: 'En transit', date_arrivee: T(14), notes: 'Conteneur 40 pieds — départ Jebel Ali.' },
    { id: 'veh-2', numero: 'BCV-' + y + '-002', client_id: 'cli-2', client_nom: 'M. José Kabeya', client_telephone: '+243 824 556 771', client_email: 'jose.kabeya@gmail.com', date: T(-12), marque: 'Honda', modele: 'Civic', annee: '2019', chassis: 'SHHFK2F5XKU004821', couleur: 'Gris graphite', pays_origine: 'Japon', prix_vehicule: 11500, fret: 2600, douane: 3400, douane_tva: 0, autres_frais: 600, manutention: 0, tva_active: false, tva_taux: 16, devise: 'USD', statut: 'Commande', date_arrivee: T(38), notes: '' },
    { id: 'veh-3', numero: 'BCV-' + y + '-003', client_id: 'cli-3', client_nom: 'Société Minière du Katanga', client_telephone: '+243 970 118 220', client_email: 'logistique@smk-atanga.cd', date: T(-52), marque: 'Toyota', modele: 'Hilux Double Cabine', annee: '2021', chassis: 'MR0HA8CDX00112233', couleur: 'Blanc', pays_origine: 'Chine', prix_vehicule: 19800, fret: 3100, douane: 5200, douane_tva: 0, autres_frais: 750, manutention: 150, tva_active: false, tva_taux: 16, devise: 'USD', statut: 'Dédouané', date_arrivee: T(-8), notes: 'Attente enlèvement client.' },
    { id: 'veh-4', numero: 'BCV-' + y + '-004', client_id: 'cli-1', client_nom: 'Groupe Kin Transport SARL', client_telephone: '+243 991 234 567', client_email: 'achats@kintransport.cd', date: T(-70), marque: 'Hyundai', modele: 'Tucson', annee: '2020', chassis: 'KM8J3CA46LU098711', couleur: 'Noir', pays_origine: 'Canada', prix_vehicule: 15600, fret: 3800, douane: 4100, douane_tva: 0, autres_frais: 500, manutention: 0, tva_active: false, tva_taux: 16, devise: 'USD', statut: 'Livré', date_arrivee: T(-22), notes: '' }
  ];

  const commandes = [
    { id: 'cmd-1', numero: 'BC-' + y + '-001', client_id: 'cli-1', client_nom: 'Groupe Kin Transport SARL', client_adresse: '12, Av. Lumumba, Gombe', date: T(-25), objet: 'Climatiseurs split 1,5 CV', devise: 'USD', lignes: [{ designation: 'Climatiseur split 1,5 CV — Midea', quantite: 40, unite: 'U', prix: 285 }, { designation: 'Installation', quantite: 40, unite: 'U', prix: 25 }], statut: 'en_cours', notes: 'Livraison par lots de 10.' },
    { id: 'cmd-2', numero: 'BC-' + y + '-002', client_id: 'cli-5', client_nom: 'Ets Bonheur & Fils', client_adresse: 'Marché central, Matete', date: T(-3), objet: 'Téléviseurs LED 43"', devise: 'USD', lignes: [{ designation: 'Téléviseur LED 43" Smart', quantite: 180, unite: 'U', prix: 128 }], statut: 'en_cours', notes: '' },
    { id: 'cmd-3', numero: 'BC-' + y + '-003', client_id: 'cli-3', client_nom: 'Société Minière du Katanga', client_adresse: 'Av. Mobutu, Lubumbashi', date: T(-21), objet: 'Pièces détachées poids lourd', devise: 'USD', lignes: [{ designation: 'Lot pneus 12.00R20', quantite: 24, unite: 'U', prix: 340 }, { designation: 'Filtres à huile', quantite: 120, unite: 'U', prix: 18 }], statut: 'livree', notes: '' }
  ];

  const livraisons = [
    { id: 'liv-1', numero: 'BL-' + y + '-001', commande_id: 'cmd-3', facture_id: 'fac-3', client_nom: 'Société Minière du Katanga', client_adresse: 'Av. Mobutu, Lubumbashi', date: T(-7), objet: 'Pneus et filtres — lot 1', lignes: [{ designation: 'Lot pneus 12.00R20', quantite: 24, unite: 'U', prix: 340 }, { designation: 'Filtres à huile poids lourd', quantite: 120, unite: 'U', prix: 18 }], transporteur: 'Trans-Lubumbashi Express', receptionnaire: 'M. Ilunga (Chef magasin)', notes: '' }
  ];

  const transactions = [
    { id: 'trx-1', date: T(-18), type: 'entree', categorie: 'Vente véhicule', libelle: 'Acompte Toyota Prado — Mme Mbuyi', montant: 12000, devise: 'USD', mode: 'Banque', banque: 'EQUITY BCDC', reference: 'BCDC/88213', facture_id: 'fac-2', note: 'Acompte 40 % dossier véhicule' },
    { id: 'trx-2', date: T(-16), type: 'sortie', categorie: 'Achat marchandises', libelle: 'Achat 40 climatiseurs (fournisseur Dubaï)', montant: 7800, devise: 'USD', mode: 'Banque', banque: 'RAWBANK', reference: 'SWIFT-9912', note: 'Commande fournisseur — conteneur 20 pieds' },
    { id: 'trx-3', date: T(-14), type: 'sortie', categorie: 'Fret', libelle: 'Fret maritime conteneur 40 pieds', montant: 3150, devise: 'USD', mode: 'Banque', banque: 'TMB — Trust Merchant Bank', reference: 'MAERSK-4471', note: 'Fret Dubaï → Kinshasa' },
    { id: 'trx-4', date: T(-11), type: 'entree', categorie: 'Vente marchandises', libelle: 'Vente téléviseurs — acompte', montant: 3400, devise: 'USD', mode: 'Espèces', reference: '', note: 'Encaissement espèces — Ets Bonheur' },
    { id: 'trx-5', date: T(-9), type: 'sortie', categorie: 'Douane & taxes', libelle: 'Douane + TVA Hilux', montant: 5200, devise: 'USD', mode: 'Banque', banque: 'RAWBANK', reference: 'DGDA-772', note: 'Dédouanement véhicule — DGDA' },
    { id: 'trx-6', date: T(-6), type: 'entree', categorie: 'Vente marchandises', libelle: 'Acompte pièces détachées — SMK', montant: 5000, devise: 'USD', mode: 'Banque', banque: 'RAWBANK', reference: 'RAWBANK/55120', facture_id: 'fac-3', note: 'Acompte sur facture finale' },
    { id: 'trx-7', date: T(-5), type: 'sortie', categorie: 'Salaires', libelle: 'Salaires du mois — 4 employés', montant: 2400, devise: 'USD', mode: 'Espèces', reference: '', note: 'Paie novembre — personnel boutique' },
    { id: 'trx-8', date: T(-4), type: 'sortie', categorie: 'Loyer & charges', libelle: 'Loyer boutique SEDEC Shop 4', montant: 1200, devise: 'USD', mode: 'Espèces', reference: '', note: 'Loyer mensuel — Gombe/Forescom' },
    { id: 'trx-9', date: T(-2), type: 'entree', categorie: 'Vente véhicule', libelle: 'Acompte Honda Civic — M. Kabeya', montant: 4500, devise: 'USD', mode: 'Mobile Money', reference: 'M-PESA 77231', facture_id: 'fac-5', note: 'Acompte véhicule Japon' },
    { id: 'trx-10', date: T(-1), type: 'sortie', categorie: 'Transport', libelle: 'Transport marchandises Kinshasa', montant: 480, devise: 'USD', mode: 'Espèces', reference: '', note: 'Livraison client Matete' }
  ];

  /* Dossiers conteneurs — suivi import (provenance → ports → dédouanement) */
  const conteneurs = [
    {
      id: 'ctn-1', reference: 'CT-' + y + '-001', date: T(-38),
      numero: 'MSCU 482 913 7', pays_provenance: 'Chine', armateur: 'MSC',
      type_conteneur: "40' High Cube", prix_conteneur: 2450, quantite: 1,
      port_embarquement: 'Shanghai (Chine)', port_debarquement: 'Matadi (RDC)',
      transitaire: 'SGT Transit — Matadi', bl: 'MSCUSH8841207',
      date_embarquement: T(-34), date_arrivee_prevue: T(-4), date_arrivee: '',
      statut: 'En mer', client_id: 'cli-5', client_nom: 'Ets Bonheur & Fils',
      client_telephone: '+243 899 771 003', client_email: 'bonheur.fils@gmail.com',
      marchandise: 'Téléviseurs LED 43" Smart + accessoires', poids: '18 400 kg', colis: '180 cartons',
      frais_transit: 900, frais_douane: 0, autres_frais: 0, devise: 'USD',
      notes: 'Départ Shanghai le ' + T(-34) + '. Transbordement annoncé à Singapour.'
    },
    {
      id: 'ctn-2', reference: 'CT-' + y + '-002', date: T(-70),
      numero: 'MSKU 771 204 3', pays_provenance: 'Dubaï (EAU)', armateur: 'Maersk',
      type_conteneur: "40' Dry", prix_conteneur: 1980, quantite: 1,
      port_embarquement: 'Jebel Ali (EAU)', port_debarquement: 'Matadi (RDC)',
      transitaire: 'Kin Transit Services', bl: 'MAEU4471982',
      date_embarquement: T(-66), date_arrivee_prevue: T(-16), date_arrivee: T(-14),
      statut: 'Dédouané', client_id: 'cli-1', client_nom: 'Groupe Kin Transport SARL',
      client_telephone: '+243 991 234 567', client_email: 'achats@kintransport.cd',
      marchandise: 'Climatiseurs split 1,5 CV — 40 unités', poids: '12 100 kg', colis: '40 palettes',
      frais_transit: 1250, frais_douane: 3180, autres_frais: 420, devise: 'USD',
      notes: 'Dédouanement DGDA réglé. Enlèvement client programmé.'
    },
    {
      id: 'ctn-3', reference: 'CT-' + y + '-003', date: T(-95),
      numero: 'TCLU 903 561 2', pays_provenance: 'Chine', armateur: 'COSCO Shipping',
      type_conteneur: "20' Dry", prix_conteneur: 1620, quantite: 2,
      port_embarquement: 'Ningbo (Chine)', port_debarquement: 'Matadi (RDC)',
      transitaire: 'SGT Transit — Matadi', bl: 'COSU6620348',
      date_embarquement: T(-90), date_arrivee_prevue: T(-42), date_arrivee: T(-40),
      statut: 'Livré', client_id: 'cli-3', client_nom: 'Société Minière du Katanga',
      client_telephone: '+243 970 118 220', client_email: 'logistique@smk-atanga.cd',
      marchandise: 'Pneus poids lourd 12.00R20 et pièces détachées', poids: '24 800 kg', colis: '96 colis',
      frais_transit: 1400, frais_douane: 5260, autres_frais: 760, devise: 'USD',
      notes: 'Deux conteneurs 20 pieds. Livraison finale à Lubumbashi.'
    },
    {
      id: 'ctn-4', reference: 'CT-' + y + '-004', date: T(-12),
      numero: 'CMAU 118 447 0', pays_provenance: 'Turquie', armateur: 'CMA CGM',
      type_conteneur: "40' Reefer", prix_conteneur: 3850, quantite: 1,
      port_embarquement: 'Mersin (Turquie)', port_debarquement: 'Matadi (RDC)',
      transitaire: 'Kin Transit Services', bl: 'CMDUMER8891',
      date_embarquement: '', date_arrivee_prevue: T(26), date_arrivee: '',
      statut: 'Réservé', client_id: '', client_nom: '',
      client_telephone: '', client_email: '',
      marchandise: 'Produits alimentaires sous température dirigée', poids: '21 000 kg', colis: '1 200 cartons',
      frais_transit: 1100, frais_douane: 0, autres_frais: 0, devise: 'USD',
      notes: 'Conteneur frigorifique — consigne à −18 °C. En attente du connaissement définitif.'
    },
    {
      id: 'ctn-5', reference: 'CT-' + y + '-005', date: T(-22),
      numero: 'HLXU 330 772 9', pays_provenance: 'Japon', armateur: 'ONE — Ocean Network Express',
      type_conteneur: "40' Dry", prix_conteneur: 2760, quantite: 1,
      port_embarquement: 'Yokohama (Japon)', port_debarquement: 'Matadi (RDC)',
      transitaire: 'SGT Transit — Matadi', bl: 'ONEYYOK2214',
      date_embarquement: T(-19), date_arrivee_prevue: T(16), date_arrivee: '',
      statut: 'Embarqué', client_id: 'cli-2', client_nom: 'M. José Kabeya',
      client_telephone: '+243 824 556 771', client_email: 'jose.kabeya@gmail.com',
      marchandise: 'Véhicule Honda Civic 2019 + pièces', poids: '2 150 kg', colis: '1 véhicule',
      frais_transit: 700, frais_douane: 0, autres_frais: 150, devise: 'USD',
      notes: 'Chargement confirmé à Yokohama. ETA Matadi à confirmer par l’armateur.'
    }
  ];

  return {
    clients, factures, paiements, vehicules, commandes, livraisons, transactions, conteneurs,
    parametres: []
  };
};
