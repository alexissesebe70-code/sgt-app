/* =========================================================
   SELEX — Catalogues & composants de sélection
   Marques/modèles de véhicules, années, couleurs, indicatifs
   ========================================================= */
(function () {
  'use strict';

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ================= Marques et modèles ================= */
  const BRANDS = {
    'Toyota': ['Corolla', 'Corolla Cross', 'Camry', 'Yaris', 'Yaris Cross', 'Vitz', 'Belta', 'Auris', 'Prius', 'Aqua', 'Starlet', 'Etios', 'RAV4', 'C-HR', 'Urban Cruiser', 'Highlander', 'Land Cruiser Prado', 'Land Cruiser 200', 'Land Cruiser 300', 'Land Cruiser 70', 'Hilux', 'Hilux Surf', 'Fortuner', 'Rush', 'Avanza', 'Innova', 'Hiace', 'Coaster', 'Noah', 'Voxy', 'Alphard', 'Sienna', 'Harrier', 'Crown', 'Tacoma', 'Tundra', '4Runner', 'Sequoia', 'Probox', 'Sprinter', 'bZ4X'],
    'Lexus': ['RX 350', 'RX 450h', 'LX 570', 'LX 600', 'NX 300', 'GX 460', 'ES 350', 'IS 250', 'LS 500', 'UX 250h'],
    'Nissan': ['Sunny', 'Almera', 'Sentra', 'Altima', 'Tiida', 'Note', 'Micra', 'Kicks', 'Juke', 'Qashqai', 'X-Trail', 'Murano', 'Pathfinder', 'Patrol', 'Navara', 'Frontier', 'NP300 Pickup', 'Terrano', 'Elgrand', 'Serena', 'Teana', 'Versa', 'Leaf', 'Armada'],
    'Honda': ['Civic', 'Accord', 'City', 'Jazz', 'Fit', 'Brio', 'Amaze', 'WR-V', 'BR-V', 'Mobilio', 'HR-V', 'Vezel', 'CR-V', 'Pilot', 'Passport', 'Odyssey', 'Stream', 'Stepwgn', 'Insight'],
    'Mitsubishi': ['Lancer', 'Lancer EX', 'Attrage', 'Mirage', 'Space Star', 'ASX', 'Outlander', 'Eclipse Cross', 'Xpander', 'Pajero', 'Pajero Sport', 'Montero', 'L200', 'Triton', 'Delica'],
    'Mazda': ['Mazda2', 'Mazda3', 'Mazda6', 'Demio', 'Axela', 'CX-3', 'CX-30', 'CX-5', 'CX-60', 'CX-9', 'MX-5', 'BT-50', 'Premacy', 'MPV', 'Tribute'],
    'Suzuki': ['Alto', 'Celerio', 'Swift', 'Dzire', 'Baleno', 'Ignis', 'Vitara', 'Grand Vitara', 'S-Cross', 'Jimny', 'Ertiga', 'Every', 'Carry', 'SX4'],
    'Subaru': ['Impreza', 'Legacy', 'Outback', 'Forester', 'XV', 'Crosstrek', 'Ascent', 'BRZ', 'WRX', 'Tribeca'],
    'Isuzu': ['D-Max', 'MU-X', 'Panther', 'Trooper', 'NPR', 'NQR', 'FVR', 'Forward'],
    'Daihatsu': ['Terios', 'Xenia', 'Gran Max', 'Sirion', 'Move', 'Rocky', 'Hijet', 'Copen'],
    'Hyundai': ['Grand i10', 'i10', 'i20', 'i30', 'Accent', 'Elantra', 'Sonata', 'Creta', 'Venue', 'Bayon', 'ix25', 'ix35', 'Kona', 'Tucson', 'Santa Fe', 'Palisade', 'Staria', 'H-1', 'H100', 'Porter', 'Ioniq 5'],
    'Kia': ['Picanto', 'Rio', 'Pegas', 'Cerato', 'Forte', 'K5', 'Optima', 'Carens', 'Seltos', 'Sonet', 'Soul', 'Sportage', 'Sorento', 'Carnival', 'K2700', 'K3000', 'EV6'],
    'Genesis': ['G70', 'G80', 'G90', 'GV70', 'GV80'],
    'Ford': ['Fiesta', 'Figo', 'Focus', 'Fusion', 'Mondeo', 'Taurus', 'Puma', 'EcoSport', 'Kuga', 'Escape', 'Edge', 'Explorer', 'Expedition', 'Everest', 'Bronco', 'Mustang', 'Ranger', 'F-150', 'F-250', 'Transit', 'Transit Custom', 'Tourneo'],
    'Chevrolet': ['Spark', 'Aveo', 'Sonic', 'Sail', 'Cruze', 'Malibu', 'Impala', 'Captiva', 'Trax', 'Tracker', 'Equinox', 'Traverse', 'Blazer', 'Tahoe', 'Suburban', 'Silverado', 'Colorado', 'Orlando', 'Montana'],
    'GMC': ['Sierra', 'Yukon', 'Acadia', 'Terrain', 'Canyon', 'Savana'],
    'Jeep': ['Wrangler', 'Gladiator', 'Grand Cherokee', 'Cherokee', 'Compass', 'Renegade', 'Patriot', 'Liberty'],
    'Dodge': ['Charger', 'Challenger', 'Durango', 'Journey'],
    'Ram': ['1500', '2500', '3500', 'ProMaster'],
    'Chrysler': ['300', 'Pacifica', 'Voyager', 'Town & Country'],
    'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'],
    'Mercedes-Benz': ['Classe A', 'Classe B', 'Classe C', 'Classe E', 'Classe S', 'CLA', 'CLS', 'GLA', 'GLB', 'GLC', 'GLE', 'GLS', 'Classe G', 'Classe V', 'Vito', 'Viano', 'Sprinter', 'Citan', 'ML', 'GLK', 'EQE', 'EQS', 'Actros', 'Atego'],
    'BMW': ['Série 1', 'Série 2', 'Série 3', 'Série 4', 'Série 5', 'Série 7', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'M3', 'M5', 'Z4', 'i3', 'i4', 'iX'],
    'Audi': ['A1', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'Q2', 'Q3', 'Q5', 'Q7', 'Q8', 'TT', 'e-tron', 'RS3', 'RS6'],
    'Volkswagen': ['up!', 'Fox', 'Polo', 'Golf', 'Jetta', 'Passat', 'Arteon', 'Beetle', 'T-Cross', 'T-Roc', 'Tiguan', 'Touareg', 'Touran', 'Sharan', 'Caddy', 'Transporter', 'Caravelle', 'Crafter', 'Amarok', 'Saveiro', 'ID.3', 'ID.4'],
    'Porsche': ['911', 'Cayenne', 'Macan', 'Panamera', 'Taycan', 'Boxster', 'Cayman'],
    'Volvo': ['S60', 'S90', 'V40', 'V60', 'V90', 'XC40', 'XC60', 'XC90', 'FH', 'FM'],
    'Peugeot': ['108', '205', '206', '207', '208', '301', '306', '307', '308', '406', '407', '408', '508', '607', '2008', '3008', '4008', '5008', 'Partner', 'Expert', 'Boxer', 'Traveller'],
    'Renault': ['Twingo', 'Clio', 'Symbol', 'Mégane', 'Talisman', 'Captur', 'Kadjar', 'Koleos', 'Duster', 'Logan', 'Sandero', 'Stepway', 'Scénic', 'Espace', 'Kangoo', 'Dokker', 'Lodgy', 'Trafic', 'Master'],
    'Citroën': ['C1', 'C3', 'C4', 'C5', 'Xsara', 'Saxo', 'C3 Aircross', 'C4 Cactus', 'C5 Aircross', 'Berlingo', 'Jumpy', 'Jumper', 'Spacetourer'],
    'DS': ['DS3', 'DS4', 'DS5', 'DS7 Crossback'],
    'Opel': ['Corsa', 'Astra', 'Insignia', 'Mokka', 'Crossland', 'Grandland', 'Zafira', 'Combo', 'Vivaro', 'Movano'],
    'Skoda': ['Fabia', 'Octavia', 'Superb', 'Rapid', 'Scala', 'Kamiq', 'Karoq', 'Kodiaq', 'Yeti', 'Citigo'],
    'Seat': ['Ibiza', 'Leon', 'Toledo', 'Arona', 'Ateca', 'Tarraco', 'Alhambra'],
    'Fiat': ['500', 'Panda', 'Punto', 'Tipo', 'Bravo', 'Palio', 'Uno', 'Siena', 'Strada', 'Doblo', 'Fiorino', 'Scudo', 'Ducato'],
    'Alfa Romeo': ['Giulietta', 'Giulia', 'Stelvio', 'MiTo', 'Tonale'],
    'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Range Rover', 'Range Rover Sport', 'Range Rover Evoque', 'Range Rover Velar', 'Freelander'],
    'Landwind': ['X5', 'X7', 'X8', 'X9', 'CV9', 'Fengshang'],
    'Jaguar': ['XE', 'XF', 'XJ', 'E-Pace', 'F-Pace', 'I-Pace', 'F-Type'],
    'Mini': ['Cooper', 'Countryman', 'Clubman', 'Paceman', 'Cabrio'],
    'Smart': ['Fortwo', 'Forfour'],
    'Dacia': ['Sandero', 'Sandero Stepway', 'Logan', 'Duster', 'Lodgy', 'Dokker', 'Jogger', 'Spring'],
    'Lada': ['Niva', 'Granta', 'Vesta', 'Largus'],
    'Chery': ['QQ', 'Cowin', 'Arrizo 5', 'Arrizo 6', 'Tiggo 2', 'Tiggo 4', 'Tiggo 5', 'Tiggo 7', 'Tiggo 8'],
    'Geely': ['Emgrand', 'Coolray', 'Tugella', 'Atlas', 'Monjaro', 'Preface', 'X7'],
    'Great Wall (GWM)': ['Wingle', 'Poer', 'Haval H6', 'Haval Jolion', 'Tank 300', 'Ora 03'],
    'Haval': ['H1', 'H2', 'H6', 'H9', 'Jolion', 'Dargo'],
    'BYD': ['F3', 'S6', 'Atto 3', 'Dolphin', 'Seal', 'Tang', 'Song', 'Han', 'Yuan'],
    'MG': ['MG3', 'MG4', 'MG5', 'MG6', 'MG7', 'ZS', 'HS', 'RX5', 'Marvel R'],
    'JAC': ['S2', 'S3', 'S5', 'T6', 'T8', 'N120', 'Sunray'],
    'Foton': ['Tunland', 'Aumark', 'Gratour', 'View', 'Sauvana'],
    'Dongfeng': ['AX4', 'AX7', 'Rich', 'H30', 'Joyear', 'Captain', 'M3', 'M5'],
    'FAW': ['V80', 'X80', 'R7', 'Besturn'],
    'Lifan': ['X50', 'X60', 'X70', 'Solano', 'Smily'],
    'Changan': ['CS15', 'CS35', 'CS55', 'CS75', 'Alsvin', 'Eado', 'Hunter', 'Star'],
    'Maxus': ['T60', 'T90', 'D60', 'G10', 'V80', 'Deliver 9'],
    'Jetour': ['X70', 'X90', 'Dashing', 'T2'],
    'Omoda': ['C5', 'O5'],
    'Jaecoo': ['J7', 'J8'],
    'Hongqi': ['H5', 'H7', 'HS5', 'HS7', 'E-HS9'],
    'Nio': ['ES6', 'ES8', 'ET5', 'ET7'],
    'Xpeng': ['G3', 'P7', 'G9'],
    'Leapmotor': ['T03', 'C11'],
    'Tata': ['Indica', 'Indigo', 'Nexon', 'Harrier', 'Safari', 'Xenon', 'Ace', 'Ultra'],
    'Mahindra': ['Scorpio', 'Bolero', 'Pik-Up', 'Thar', 'XUV500', 'XUV700'],
    'Sinotruk Howo': ['Howo 371', 'Howo 380', 'Howo A7', 'Howo 7', 'Sitrak'],
    'Shacman': ['F2000', 'F3000', 'X3000', 'H3000']
  };

  /* Marques mises en tête de la liste de choix, dans cet ordre.
     Les autres marques suivent, classées alphabétiquement. */
  const PRIORITY_BRANDS = [
    'Toyota', 'Nissan', 'Mercedes-Benz', 'Hyundai', 'Kia', 'Jetour',
    'Suzuki', 'Haval', 'Landwind', 'Jeep', 'Ford', 'BYD'
  ];

  /* ================= Couleurs ================= */
  const COLORS = [
    'Blanc', 'Blanc nacré', 'Crème', 'Noir', 'Noir métallisé', 'Gris', 'Gris graphite',
    'Gris argent', 'Argent', 'Anthracite', 'Bleu', 'Bleu marine', 'Bleu ciel',
    'Rouge', 'Rouge bordeaux', 'Vert', 'Vert olive', 'Beige', 'Marron', 'Brun',
    'Or', 'Doré', 'Champagne', 'Bronze', 'Cuivre', 'Jaune', 'Orange', 'Violet',
    'Turquoise', 'Bicolore', 'Camouflage', 'Autre'
  ];

  /* ================= Indicatifs téléphoniques ================= */
  // Ordre : RD Congo d'abord, puis Afrique centrale, Afrique, Amérique,
  // Europe (espace Schengen), Europe (autres), Asie/Moyen-Orient, Océanie
  const CODES = [
    { c: '+243', n: 'RD Congo', g: 'RD Congo' },

    { c: '+242', n: 'Congo-Brazzaville', g: 'Afrique centrale' },
    { c: '+237', n: 'Cameroun', g: 'Afrique centrale' },
    { c: '+241', n: 'Gabon', g: 'Afrique centrale' },
    { c: '+236', n: 'République centrafricaine', g: 'Afrique centrale' },
    { c: '+235', n: 'Tchad', g: 'Afrique centrale' },
    { c: '+240', n: 'Guinée équatoriale', g: 'Afrique centrale' },
    { c: '+239', n: 'São Tomé-et-Príncipe', g: 'Afrique centrale' },

    { c: '+250', n: 'Rwanda', g: 'Afrique' },
    { c: '+257', n: 'Burundi', g: 'Afrique' },
    { c: '+256', n: 'Ouganda', g: 'Afrique' },
    { c: '+255', n: 'Tanzanie', g: 'Afrique' },
    { c: '+260', n: 'Zambie', g: 'Afrique' },
    { c: '+244', n: 'Angola', g: 'Afrique' },
    { c: '+258', n: 'Mozambique', g: 'Afrique' },
    { c: '+27', n: 'Afrique du Sud', g: 'Afrique' },
    { c: '+254', n: 'Kenya', g: 'Afrique' },
    { c: '+251', n: 'Éthiopie', g: 'Afrique' },
    { c: '+234', n: 'Nigeria', g: 'Afrique' },
    { c: '+233', n: 'Ghana', g: 'Afrique' },
    { c: '+225', n: 'Côte d’Ivoire', g: 'Afrique' },
    { c: '+221', n: 'Sénégal', g: 'Afrique' },
    { c: '+223', n: 'Mali', g: 'Afrique' },
    { c: '+226', n: 'Burkina Faso', g: 'Afrique' },
    { c: '+228', n: 'Togo', g: 'Afrique' },
    { c: '+229', n: 'Bénin', g: 'Afrique' },
    { c: '+224', n: 'Guinée', g: 'Afrique' },
    { c: '+222', n: 'Mauritanie', g: 'Afrique' },
    { c: '+227', n: 'Niger', g: 'Afrique' },
    { c: '+212', n: 'Maroc', g: 'Afrique' },
    { c: '+213', n: 'Algérie', g: 'Afrique' },
    { c: '+216', n: 'Tunisie', g: 'Afrique' },
    { c: '+20', n: 'Égypte', g: 'Afrique' },
    { c: '+261', n: 'Madagascar', g: 'Afrique' },
    { c: '+230', n: 'Maurice', g: 'Afrique' },
    { c: '+263', n: 'Zimbabwe', g: 'Afrique' },
    { c: '+264', n: 'Namibie', g: 'Afrique' },
    { c: '+267', n: 'Botswana', g: 'Afrique' },
    { c: '+265', n: 'Malawi', g: 'Afrique' },

    { c: '+1', n: 'États-Unis / Canada', g: 'Amérique du Nord' },

    { c: '+55', n: 'Brésil', g: 'Amérique latine' },
    { c: '+52', n: 'Mexique', g: 'Amérique latine' },
    { c: '+54', n: 'Argentine', g: 'Amérique latine' },
    { c: '+56', n: 'Chili', g: 'Amérique latine' },
    { c: '+57', n: 'Colombie', g: 'Amérique latine' },
    { c: '+51', n: 'Pérou', g: 'Amérique latine' },

    { c: '+33', n: 'France', g: 'Europe — espace Schengen' },
    { c: '+32', n: 'Belgique', g: 'Europe — espace Schengen' },
    { c: '+31', n: 'Pays-Bas', g: 'Europe — espace Schengen' },
    { c: '+352', n: 'Luxembourg', g: 'Europe — espace Schengen' },
    { c: '+49', n: 'Allemagne', g: 'Europe — espace Schengen' },
    { c: '+41', n: 'Suisse', g: 'Europe — espace Schengen' },
    { c: '+43', n: 'Autriche', g: 'Europe — espace Schengen' },
    { c: '+39', n: 'Italie', g: 'Europe — espace Schengen' },
    { c: '+34', n: 'Espagne', g: 'Europe — espace Schengen' },
    { c: '+351', n: 'Portugal', g: 'Europe — espace Schengen' },
    { c: '+30', n: 'Grèce', g: 'Europe — espace Schengen' },
    { c: '+353', n: 'Irlande', g: 'Europe — espace Schengen' },
    { c: '+45', n: 'Danemark', g: 'Europe — espace Schengen' },
    { c: '+46', n: 'Suède', g: 'Europe — espace Schengen' },
    { c: '+47', n: 'Norvège', g: 'Europe — espace Schengen' },
    { c: '+358', n: 'Finlande', g: 'Europe — espace Schengen' },
    { c: '+48', n: 'Pologne', g: 'Europe — espace Schengen' },
    { c: '+420', n: 'Tchéquie', g: 'Europe — espace Schengen' },
    { c: '+421', n: 'Slovaquie', g: 'Europe — espace Schengen' },
    { c: '+36', n: 'Hongrie', g: 'Europe — espace Schengen' },
    { c: '+386', n: 'Slovénie', g: 'Europe — espace Schengen' },
    { c: '+385', n: 'Croatie', g: 'Europe — espace Schengen' },
    { c: '+372', n: 'Estonie', g: 'Europe — espace Schengen' },
    { c: '+371', n: 'Lettonie', g: 'Europe — espace Schengen' },
    { c: '+370', n: 'Lituanie', g: 'Europe — espace Schengen' },
    { c: '+356', n: 'Malte', g: 'Europe — espace Schengen' },
    { c: '+357', n: 'Chypre', g: 'Europe — espace Schengen' },
    { c: '+359', n: 'Bulgarie', g: 'Europe — espace Schengen' },
    { c: '+40', n: 'Roumanie', g: 'Europe — espace Schengen' },
    { c: '+423', n: 'Liechtenstein', g: 'Europe — espace Schengen' },
    { c: '+354', n: 'Islande', g: 'Europe — espace Schengen' },

    { c: '+44', n: 'Royaume-Uni', g: 'Europe — autres' },
    { c: '+90', n: 'Turquie', g: 'Europe — autres' },
    { c: '+7', n: 'Russie', g: 'Europe — autres' },
    { c: '+380', n: 'Ukraine', g: 'Europe — autres' },
    { c: '+381', n: 'Serbie', g: 'Europe — autres' },
    { c: '+387', n: 'Bosnie-Herzégovine', g: 'Europe — autres' },
    { c: '+389', n: 'Macédoine du Nord', g: 'Europe — autres' },
    { c: '+382', n: 'Monténégro', g: 'Europe — autres' },
    { c: '+355', n: 'Albanie', g: 'Europe — autres' },
    { c: '+373', n: 'Moldavie', g: 'Europe — autres' },
    { c: '+375', n: 'Biélorussie', g: 'Europe — autres' },

    { c: '+971', n: 'Émirats arabes unis (Dubaï)', g: 'Asie & Moyen-Orient' },
    { c: '+86', n: 'Chine', g: 'Asie & Moyen-Orient' },
    { c: '+852', n: 'Hong Kong', g: 'Asie & Moyen-Orient' },
    { c: '+81', n: 'Japon', g: 'Asie & Moyen-Orient' },
    { c: '+82', n: 'Corée du Sud', g: 'Asie & Moyen-Orient' },
    { c: '+91', n: 'Inde', g: 'Asie & Moyen-Orient' },
    { c: '+92', n: 'Pakistan', g: 'Asie & Moyen-Orient' },
    { c: '+880', n: 'Bangladesh', g: 'Asie & Moyen-Orient' },
    { c: '+966', n: 'Arabie saoudite', g: 'Asie & Moyen-Orient' },
    { c: '+974', n: 'Qatar', g: 'Asie & Moyen-Orient' },
    { c: '+965', n: 'Koweït', g: 'Asie & Moyen-Orient' },
    { c: '+968', n: 'Oman', g: 'Asie & Moyen-Orient' },
    { c: '+973', n: 'Bahreïn', g: 'Asie & Moyen-Orient' },
    { c: '+962', n: 'Jordanie', g: 'Asie & Moyen-Orient' },
    { c: '+961', n: 'Liban', g: 'Asie & Moyen-Orient' },
    { c: '+964', n: 'Irak', g: 'Asie & Moyen-Orient' },
    { c: '+98', n: 'Iran', g: 'Asie & Moyen-Orient' },
    { c: '+66', n: 'Thaïlande', g: 'Asie & Moyen-Orient' },
    { c: '+84', n: 'Vietnam', g: 'Asie & Moyen-Orient' },
    { c: '+60', n: 'Malaisie', g: 'Asie & Moyen-Orient' },
    { c: '+65', n: 'Singapour', g: 'Asie & Moyen-Orient' },
    { c: '+62', n: 'Indonésie', g: 'Asie & Moyen-Orient' },
    { c: '+63', n: 'Philippines', g: 'Asie & Moyen-Orient' },

    { c: '+61', n: 'Australie', g: 'Océanie' },
    { c: '+64', n: 'Nouvelle-Zélande', g: 'Océanie' }
  ];

  const DEFAULT_CODE = '+243';

  /* ================= Années modèles ================= */
  function years() {
    const max = new Date().getFullYear() + 1;
    const out = [];
    for (let y = max; y >= 1990; y--) out.push(String(y));
    return out;
  }

  /* ================= Téléphone : décomposition / composition ================= */
  function phoneSplit(value) {
    const raw = String(value == null ? '' : value).trim();
    if (!raw) return { code: DEFAULT_CODE, num: '' };
    const compact = raw.replace(/[^\d+]/g, '');
    if (compact.charAt(0) === '+') {
      let best = null;
      CODES.forEach(item => {
        if (compact.indexOf(item.c) === 0 && (!best || item.c.length > best.length)) best = item.c;
      });
      if (best) return { code: best, num: compact.slice(best.length).replace(/^0+/, '') };
      return { code: DEFAULT_CODE, num: compact.replace(/^\+/, '') };
    }
    return { code: DEFAULT_CODE, num: compact.replace(/^0+/, '') };
  }

  function phoneCompose(code, num) {
    const n = String(num == null ? '' : num).replace(/[^\d]/g, '').replace(/^0+/, '');
    if (!n) return '';
    return (code || DEFAULT_CODE) + ' ' + n;
  }

  function phonePretty(value) {
    const p = phoneSplit(value);
    if (!p.num) return '';
    const n = p.num;
    // Groupes de 3 chiffres pour la lisibilité
    const groups = [];
    for (let i = 0; i < n.length; i += 3) groups.push(n.slice(i, i + 3));
    return p.code + ' ' + groups.join(' ');
  }

  /* ================= Composant : champ téléphone ================= */
  function phoneHTML(value, opts) {
    opts = opts || {};
    const p = phoneSplit(value);
    const groups = [];
    let lastG = null;
    CODES.forEach(item => {
      if (item.g !== lastG) {
        if (lastG !== null) groups.push('</optgroup>');
        groups.push('<optgroup label="' + esc(item.g) + '">');
        lastG = item.g;
      }
      groups.push('<option value="' + esc(item.c) + '"' + (item.c === p.code ? ' selected' : '') + '>' +
        esc(item.c) + ' — ' + esc(item.n) + '</option>');
    });
    if (lastG !== null) groups.push('</optgroup>');

    return '<div class="phone-field" data-phone>' +
      '<select data-pcode aria-label="Indicatif pays">' + groups.join('') + '</select>' +
      '<input type="tel" data-pnum value="' + esc(p.num) + '" placeholder="' + esc(opts.placeholder || '991 234 567') + '"' +
      (opts.id ? ' id="' + esc(opts.id) + '"' : '') + ' aria-label="Numéro de téléphone">' +
      '</div>';
  }

  function phoneGet(wrapper) {
    if (!wrapper) return '';
    const codeEl = wrapper.querySelector('[data-pcode]');
    const numEl = wrapper.querySelector('[data-pnum]');
    if (!codeEl || !numEl) return '';
    return phoneCompose(codeEl.value, numEl.value);
  }

  function phoneSet(wrapper, value) {
    if (!wrapper) return;
    const p = phoneSplit(value);
    const codeEl = wrapper.querySelector('[data-pcode]');
    const numEl = wrapper.querySelector('[data-pnum]');
    if (codeEl) {
      const exists = Array.prototype.some.call(codeEl.options, o => o.value === p.code);
      if (!exists) {
        const opt = document.createElement('option');
        opt.value = p.code; opt.textContent = p.code;
        codeEl.insertBefore(opt, codeEl.firstChild);
      }
      codeEl.value = p.code;
    }
    if (numEl) numEl.value = p.num;
  }

  /* ================= Composant : champs véhicule ================= */
  function optionsHtml(list, current, emptyLabel) {
    const out = [];
    if (emptyLabel) out.push('<option value="">' + esc(emptyLabel) + '</option>');
    const has = list.indexOf(current) >= 0;
    if (current && !has) out.push('<option value="' + esc(current) + '" selected>' + esc(current) + '</option>');
    list.forEach(v => {
      out.push('<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(v) + '</option>');
    });
    return out.join('');
  }

  /* Liste des marques : d'abord les marques prioritaires dans l'ordre choisi,
     puis toutes les autres par ordre alphabétique. */
  function brandGroups(current) {
    const tous = Object.keys(BRANDS);
    const prio = PRIORITY_BRANDS.filter(b => BRANDS[b]);
    const autres = tous.filter(b => prio.indexOf(b) < 0).sort((a, b) => a.localeCompare(b, 'fr'));
    /* Marque héritée absente du catalogue : on l'ajoute pour ne rien perdre */
    const inconnue = current && tous.indexOf(current) < 0 ? current : '';
    return { prio, autres, inconnue };
  }

  function brandOptionsHtml(current) {
    const g = brandGroups(current);
    const opt = (v) => '<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(v) + '</option>';
    let html = '<option value="">— Choisir —</option>';
    if (g.inconnue) html += '<option value="' + esc(g.inconnue) + '" selected>' + esc(g.inconnue) + '</option>';
    html += '<optgroup label="Marques les plus demandées">' + g.prio.map(opt).join('') + '</optgroup>';
    html += '<optgroup label="Autres marques">' + g.autres.map(opt).join('') + '</optgroup>';
    return html;
  }

  function carHTML(v) {
    v = v || {};
    const brand = v.marque || '';
    const models = BRANDS[brand] || [];
    const model = v.modele || '';
    const year = v.annee || '';
    const color = v.couleur || '';

    const modelOptions = models.map(m =>
      '<option value="' + esc(m) + '"' + (m === model ? ' selected' : '') + '>' + esc(m) + '</option>').join('');

    return '' +
      '<div class="field"><label>Marque</label>' +
      '<select data-car-marque>' + brandOptionsHtml(brand) + '</select></div>' +

      '<div class="field"><label>Modèle</label>' +
      '<select data-car-modele' + (models.length ? '' : ' disabled') + '>' +
      (models.length ? modelOptions : '<option value="">— Choisir la marque d’abord —</option>') +
      '<option value="__libre">✎ Autre modèle (saisir)</option>' +
      '</select>' +
      '<input type="text" data-car-modele-libre class="mt-4" placeholder="Saisir le modèle" value="' +
      esc(model && models.indexOf(model) < 0 ? model : '') + '" style="display:none;margin-top:5px"></div>' +

      '<div class="field"><label>Année</label>' +
      '<select data-car-annee>' + optionsHtml(years(), year, '— Choisir —') + '</select></div>' +

      '<div class="field"><label>Couleur</label>' +
      '<select data-car-couleur>' + optionsHtml(COLORS, color, '— Choisir —') + '</select></div>';
  }

  function fillModels(scope, brand, keep) {
    const sel = scope.querySelector('[data-car-modele]');
    const libre = scope.querySelector('[data-car-modele-libre]');
    if (!sel) return;
    const models = BRANDS[brand] || [];
    if (!models.length) {
      sel.innerHTML = '<option value="">— Choisir la marque d’abord —</option><option value="__libre">✎ Autre modèle (saisir)</option>';
      sel.disabled = true;
      if (libre) { libre.style.display = 'none'; libre.value = ''; }
      return;
    }
    sel.disabled = false;
    sel.innerHTML = models.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') +
      '<option value="__libre">✎ Autre modèle (saisir)</option>';
    if (keep && models.indexOf(keep) >= 0) {
      sel.value = keep;
      if (libre) { libre.style.display = 'none'; libre.value = ''; }
    } else if (keep) {
      sel.value = '__libre';
      if (libre) { libre.style.display = 'block'; libre.value = keep; }
    } else {
      sel.selectedIndex = 0;
      if (libre) { libre.style.display = 'none'; libre.value = ''; }
    }
  }

  function carBind(scope) {
    const bSel = scope.querySelector('[data-car-marque]');
    const mSel = scope.querySelector('[data-car-modele]');
    const libre = scope.querySelector('[data-car-modele-libre]');
    if (!bSel || !mSel) return;
    // État initial : modèle éventuellement hors catalogue
    if (libre && libre.value.trim()) {
      mSel.value = '__libre';
      libre.style.display = 'block';
    }
    bSel.onchange = () => fillModels(scope, bSel.value, '');
    mSel.onchange = () => {
      if (!libre) return;
      const isLibre = mSel.value === '__libre';
      libre.style.display = isLibre ? 'block' : 'none';
      if (isLibre) { libre.value = ''; libre.focus(); }
    };
  }

  function carGet(scope) {
    const bSel = scope.querySelector('[data-car-marque]');
    const mSel = scope.querySelector('[data-car-modele]');
    const libre = scope.querySelector('[data-car-modele-libre]');
    const aSel = scope.querySelector('[data-car-annee]');
    const cSel = scope.querySelector('[data-car-couleur]');
    let modele = mSel ? mSel.value : '';
    if (modele === '__libre') modele = libre ? libre.value.trim() : '';
    return {
      marque: bSel ? bSel.value : '',
      modele: modele || '',
      annee: aSel ? aSel.value : '',
      couleur: cSel ? cSel.value : ''
    };
  }

  window.SELEX_CAT = {
    BRANDS, COLORS, CODES, DEFAULT_CODE, years,
    phoneSplit, phoneCompose, phonePretty, phoneHTML, phoneGet, phoneSet,
    carHTML, carBind, carGet
  };

  /* Exposer via l'espace SELEX si le noyau est déjà chargé */
  function merge() {
    if (window.SELEX) {
      window.SELEX.CAT = window.SELEX_CAT;
      window.SELEX.Phone = {
        split: phoneSplit, compose: phoneCompose, pretty: phonePretty,
        html: phoneHTML, get: phoneGet, set: phoneSet
      };
      window.SELEX.Car = { html: carHTML, bind: carBind, get: carGet, brands: BRANDS, colors: COLORS, years };
    }
  }
  merge();
  window.addEventListener('load', merge);
})();
