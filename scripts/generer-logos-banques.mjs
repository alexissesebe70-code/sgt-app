/* Génère un logo vectoriel par banque du référentiel.
   ------------------------------------------------------
   Chaque fichier est un SVG autonome (aucune police externe),
   dessiné aux couleurs et avec la marque graphique de l'établissement :
   il s'affiche net de 22 px à l'impression A4 et reste valable en PDF.
   Pour remplacer un logo par le fichier officiel fourni par la banque,
   il suffit d'écraser le SVG correspondant dans public/images/banques/. */
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('public/images/banques');
fs.mkdirSync(OUT, { recursive: true });

const W = 96;
const socle = (corps, fond, radius = 18) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" role="img">
<rect width="${W}" height="${W}" rx="${radius}" fill="${fond}"/>
${corps}
</svg>`;

const txt = (x, y, taille, poids, couleur, contenu, extra = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif"`
  + ` font-size="${taille}" font-weight="${poids}" fill="${couleur}"${extra}>${contenu}</text>`;

/* ---------- Banques commerciales ---------- */

const equity = socle(`
  <path d="M48 12 L86 40 H72 L48 23 L24 40 H10 Z" fill="#9e1b32"/>
  <path d="M48 27 L76 47 H65 L48 35 L31 47 H20 Z" fill="#c8102e"/>
  ${txt(48, 68, 16, 800, '#1c1c1c', 'EQUITY', ' letter-spacing="0.6"')}
  <rect x="19" y="73" width="58" height="10" rx="2" fill="#3f3f3f"/>
  ${txt(48, 80.6, 6.4, 700, '#ffffff', 'BCDC  ·  1909', ' letter-spacing="0.9"')}
`, '#ffffff');

const rawbank = socle(`
  <path d="M20 66 L46 30 L72 66" stroke="#ffffff" stroke-width="8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M28 30 h20 a13 13 0 0 1 0 26 h-20 z" fill="#ffffff" opacity="0.18"/>
  ${txt(48, 85, 19, 800, '#ffffff', 'RAW', ' letter-spacing="1.6"')}
`, '#a1131d');

const tmb = socle(`
  ${txt(48, 52, 25, 800, '#ffffff', 'TMB', ' letter-spacing="1.2"')}
  <path d="M22 62 q26 14 52 0" stroke="#ffffff" stroke-width="5" fill="none" stroke-linecap="round"/>
  ${txt(48, 84, 6.4, 700, '#ffe0e1', 'TRUST MERCHANT BANK', ' letter-spacing="0.35"')}
`, '#d1232a');

const fbn = socle(`
  <path d="M22 76 V22 h34 v10 H34 v10 h19 v10 H34 v24 z" fill="#ffffff"/>
  <rect x="60" y="22" width="8" height="54" rx="4" fill="#f0a01e"/>
  <circle cx="70" cy="34" r="7" fill="#f0a01e" opacity="0.85"/>
`, '#12325c');

const stanbic = socle(`
  <path d="M48 16 a32 32 0 0 1 32 32" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round"/>
  <path d="M48 80 a32 32 0 0 1 -32 -32" stroke="#7ec8f2" stroke-width="7" fill="none" stroke-linecap="round"/>
  ${txt(48, 59, 30, 800, '#ffffff', 'S')}
`, '#00539b');

const standard = socle(`
  <rect x="14" y="30" width="68" height="7" rx="3.5" fill="#ffffff"/>
  <rect x="14" y="46" width="46" height="7" rx="3.5" fill="#ffffff" opacity="0.8"/>
  <rect x="14" y="62" width="60" height="7" rx="3.5" fill="#7ec8f2"/>
  ${txt(48, 26, 13, 800, '#ffffff', 'STANDARD', ' letter-spacing="0.8"')}
`, '#1560bd');

const ecobank = socle(`
  <circle cx="48" cy="50" r="30" fill="none" stroke="#ffffff" stroke-width="6"/>
  <path d="M68 66 a26 26 0 1 1 0 -32" fill="none" stroke="#7fd9e3" stroke-width="6" stroke-linecap="round"/>
  ${txt(48, 61, 30, 700, '#ffffff', 'e')}
`, '#00a0af');

const uba = socle(`
  <g stroke="#ffffff" stroke-width="5" stroke-linecap="round">
    <path d="M48 80 V34"/><path d="M48 78 L22 46"/><path d="M48 78 L74 46"/>
    <path d="M48 78 L16 62"/><path d="M48 78 L80 62"/>
  </g>
  ${txt(48, 30, 12, 800, '#ffffff', 'UBA', ' letter-spacing="1.4"')}
`, '#1a1a1a');

const access = socle(`
  <rect width="96" height="96" rx="18" fill="#f07d00"/>
  <path d="M0 52 h96 v26 a18 18 0 0 1 -18 18 H18 a18 18 0 0 1 -18 -18 z" fill="#0b3c68"/>
  ${txt(48, 44, 26, 800, '#ffffff', 'A')}
  ${txt(48, 78, 12, 800, '#ffffff', 'ACCESS', ' letter-spacing="1.2"')}
`, '#f07d00');

const citi = socle(`
  ${txt(48, 62, 30, 400, '#003b70', 'citi', ' letter-spacing="-1.2"')}
  <path d="M24 68 q24 16 48 0" stroke="#e4002b" stroke-width="5" fill="none" stroke-linecap="round"/>
`, '#ffffff');

const sofi = socle(`
  <circle cx="48" cy="42" r="22" fill="#ffffff" opacity="0.16"/>
  ${txt(48, 56, 34, 800, '#ffffff', 'S')}
  ${txt(48, 82, 11, 700, '#e6dcf7', 'SOFIBANQUE', ' letter-spacing="0.5"')}
`, '#6b4f9e');

const biac = socle(`
  <path d="M48 14 L82 32 v32 L48 82 L14 64 V32 Z" fill="none" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
  ${txt(48, 59, 22, 800, '#ffffff', 'B')}
  ${txt(48, 74, 7.6, 700, '#d8f0e4', 'BIAC', ' letter-spacing="1.2"')}
`, '#0d6b4f');

const afriland = socle(`
  <path d="M48 74 V44" stroke="#ffffff" stroke-width="7" stroke-linecap="round"/>
  <circle cx="48" cy="32" r="15" fill="#ffffff" opacity="0.95"/>
  <path d="M48 40 L26 66 M48 40 L70 66" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  ${txt(48, 86, 8, 700, '#ffffff', 'AFRILAND', ' letter-spacing="0.9"')}
`, '#115c2e');

const boa = socle(`
  <path d="M18 78 V34 L48 14 L78 34 V78 Z" fill="#ffffff" opacity="0.14"/>
  <path d="M18 78 V34 L48 14 L78 34 V78" fill="none" stroke="#ffffff" stroke-width="6" stroke-linejoin="round"/>
  ${txt(48, 62, 20, 800, '#ffffff', 'BOA', ' letter-spacing="1.4"')}
  ${txt(48, 88, 7.4, 700, '#ffe0c2', 'BANK OF AFRICA', ' letter-spacing="0.6"')}
`, '#a01b2b');

const illico = socle(`
  <circle cx="48" cy="48" r="29" fill="#ffffff"/>
  <path d="M48 31 v34 M31 48 h34" stroke="#c68a00" stroke-width="9" stroke-linecap="round"/>
  ${txt(48, 90, 7.4, 700, '#ffffff', 'ILLICOCASH', ' letter-spacing="0.8"')}
`, '#8a5f00');

const keystone = socle(`
  <circle cx="48" cy="40" r="17" fill="none" stroke="#ffffff" stroke-width="7"/>
  <path d="M48 57 v25" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
  <path d="M48 74 l-9 -9 M48 74 l9 -9" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  ${txt(48, 22, 8.6, 700, '#cfe0f5', 'KEYSTONE', ' letter-spacing="1.1"')}
`, '#1f4e79');

const vista = socle(`
  <path d="M22 26 L48 74 L74 26" fill="none" stroke="#ffffff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
  ${txt(48, 90, 10, 800, '#ffffff', 'VISTA', ' letter-spacing="1.6"')}
`, '#0e7490');

const firstbank = socle(`
  <path d="M26 76 V24 h40 v12 H40 v12 h20 v12 H40 v16 z" fill="#ffffff"/>
  <circle cx="72" cy="30" r="8" fill="#e0eaff" opacity="0.7"/>
  ${txt(48, 91, 7.4, 700, '#dbe6f6', 'FIRSTBANK', ' letter-spacing="0.9"')}
`, '#0b2e59');

const bcc = socle(`
  ${txt(48, 50, 26, 800, '#ffffff', 'BCC', ' letter-spacing="1"')}
  <rect x="22" y="60" width="52" height="6" rx="3" fill="#ffffff" opacity="0.6"/>
  ${txt(48, 80, 7.2, 700, '#eef2f8', 'BANQUE DU CONGO', ' letter-spacing="0.5"')}
`, '#5c6b7a');

const cdc = socle(`
  <circle cx="48" cy="44" r="24" fill="none" stroke="#ffffff" stroke-width="6"/>
  <path d="M48 20 v10 M48 58 v10 M24 44 h10 M62 44 h10" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>
  ${txt(48, 50, 15, 800, '#ffffff', 'CDC')}
  ${txt(48, 86, 7.2, 700, '#d6e4f5', 'BANQUE CENTRALE', ' letter-spacing="0.5"')}
`, '#2c4a6b');

/* ---------- Microfinance ---------- */

const coopec = socle(`
  <path d="M32 68 a20 20 0 1 1 0 -36" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round"/>
  <path d="M64 32 a20 20 0 1 1 0 36" fill="none" stroke="#a7e0bd" stroke-width="8" stroke-linecap="round"/>
`, '#2f7d4f');

const hope = socle(`
  <path d="M48 74 C26 58 22 42 34 33 c9 -6 17 0 14 8 4 -8 12 -14 21 -8 12 9 6 25 -21 41 z" fill="#ffffff" opacity="0.95"/>
  ${txt(48, 90, 8.4, 700, '#f0e2fb', 'HOPE', ' letter-spacing="1.6"')}
`, '#7a3f9e');

const tujenge = socle(`
  <path d="M20 76 V46 L48 26 L76 46 V76 Z" fill="none" stroke="#ffffff" stroke-width="7" stroke-linejoin="round"/>
  <rect x="40" y="56" width="16" height="20" fill="#ffffff"/>
  ${txt(48, 88, 7, 700, '#ffe9c7', 'TUJENGE', ' letter-spacing="0.9"')}
`, '#b45309');

const hearts = socle(`
  <path d="M48 70 C28 56 25 42 35 34 c8 -6 15 0 13 7 2 -7 9 -13 17 -7 10 8 7 22 -17 36 z" fill="#ffffff" opacity="0.95"/>
  <circle cx="30" cy="24" r="6" fill="#f9c6d9"/>
  <circle cx="66" cy="24" r="6" fill="#f9c6d9"/>
  ${txt(48, 88, 6.4, 700, '#ffe4ee', 'HEARTS &amp; HANDS', ' letter-spacing="0.4"')}
`, '#9d174d');

const visionfund = socle(`
  <circle cx="48" cy="44" r="26" fill="none" stroke="#ffffff" stroke-width="6"/>
  <circle cx="48" cy="44" r="11" fill="#ffffff"/>
  <path d="M48 18 v-6 M48 70 v6 M22 44 h-6 M74 44 h6" stroke="#9fe0ef" stroke-width="5" stroke-linecap="round"/>
  ${txt(48, 90, 7, 700, '#d9f3f9', 'VISION FUND', ' letter-spacing="0.8"')}
`, '#0f5f7a');

const finca = socle(`
  <path d="M26 76 V26 h40 v11 H38 v11 h22 v11 H38 v17 z" fill="#ffffff"/>
  <path d="M70 26 l6 -8" stroke="#8fe0a8" stroke-width="5" stroke-linecap="round"/>
`, '#166534');

const microcred = socle(`
  <circle cx="48" cy="48" r="26" fill="none" stroke="#ffffff" stroke-width="7"/>
  <path d="M48 30 v36 M32 48 h32" stroke="#ffd9b8" stroke-width="6" stroke-linecap="round"/>
  ${txt(48, 90, 7, 700, '#ffe8d6', 'MICROCRED', ' letter-spacing="0.9"')}
`, '#c2410c');

const mbm = socle(`
  ${txt(48, 44, 17, 800, '#ffffff', 'M')}
  <rect x="20" y="54" width="56" height="6" rx="3" fill="#ffffff" opacity="0.75"/>
  <rect x="20" y="66" width="36" height="6" rx="3" fill="#ffffff" opacity="0.45"/>
  ${txt(48, 87, 7, 700, '#e6edf6', 'MICRO FINANCE', ' letter-spacing="0.6"')}
`, '#475569');

const sidi = socle(`
  <path d="M48 18 l8 20 h22 l-18 13 7 21 -19 -13 -19 13 7 -21 -18 -13 h22 z" fill="#ffffff" opacity="0.95"/>
  ${txt(48, 90, 7.6, 700, '#ffdfc4', 'SIDI', ' letter-spacing="1.4"')}
`, '#7c2d12');

/* ---------- Génériques ---------- */

const autreBanque = socle(`
  <path d="M16 44 L48 22 L80 44" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="22" y="50" width="52" height="26" rx="4" fill="none" stroke="#ffffff" stroke-width="6"/>
  <path d="M40 50 v26 M56 50 v26" stroke="#ffffff" stroke-width="5"/>
  ${txt(48, 90, 6.4, 700, '#e6edf6', 'BANQUE', ' letter-spacing="1.2"')}
`, '#64748b');

const autreMicro = socle(`
  <circle cx="48" cy="40" r="18" fill="none" stroke="#ffffff" stroke-width="6"/>
  <path d="M30 78 c4 -14 32 -14 36 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  ${txt(48, 92, 6.4, 700, '#e6edf6', 'MICROFINANCE', ' letter-spacing="0.5"')}
`, '#64748b');

const modeles = {
  'equity-bcdc': equity,
  'rawbank': rawbank,
  'tmb': tmb,
  'fbnbank': fbn,
  'stanbic': stanbic,
  'standard-bank': standard,
  'ecobank': ecobank,
  'uba': uba,
  'access-bank': access,
  'citibank': citi,
  'sofibanque': sofi,
  'biac': biac,
  'afriland': afriland,
  'bank-of-africa': boa,
  'illicocash': illico,
  'keystone': keystone,
  'vista-bank': vista,
  'firstbank': firstbank,
  'bcc': bcc,
  'bcc-cdc': cdc,
  'coopec': coopec,
  'hope': hope,
  'tujenge': tujenge,
  'hearts-hands': hearts,
  'vision-fund': visionfund,
  'finca': finca,
  'microcred': microcred,
  'mbm': mbm,
  'sidi': sidi,
  'autre-banque': autreBanque,
  'autre-microfinance': autreMicro
};

for (const [cle, svg] of Object.entries(modeles)) {
  fs.writeFileSync(path.join(OUT, cle + '.svg'), svg, 'utf8');
}
console.log(Object.keys(modeles).length + ' logos générés dans ' + OUT);
