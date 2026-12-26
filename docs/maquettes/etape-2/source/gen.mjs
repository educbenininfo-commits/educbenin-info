import { createRequire } from 'module';
import fs from 'fs';
const r = createRequire(
  'C:/Users/horac/Documents/VICODE/Projet/educbenin.info/frontend/package.json',
);
const L = r('lucide-react'),
  { renderToStaticMarkup: R } = r('react-dom/server'),
  { createElement: h } = r('react');
const i = (n, s = 20) => {
  if (!L[n]) throw Error(n);
  return R(h(L[n], { size: s, strokeWidth: 2, 'aria-hidden': true }));
};
const D = 'C:/Users/horac/AppData/Local/Temp/claude/s/987088580561/scratchpad/maq/';
fs.copyFileSync(
  'C:/Users/horac/Documents/VICODE/Projet/educbenin.info/frontend/public/logo/mark.svg',
  D + 'mark.svg',
);
const page = (n, t, b) =>
  fs.writeFileSync(
    D + n + '.html',
    `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t} (exemple)</title><link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="base.css"><script>document.documentElement.dataset.theme=location.hash.slice(1)||'light'</script><body>${b}</body></html>`,
  );
const ex = `<div class="ex">${i('FlaskConical', 14)} Données d’exemple, aucun vrai dossier</div>`;
const brand = `<div class="brand"><img src="mark.svg" alt=""><span>Educ Bénin</span></div>`;
const tag = (c, ic, t) => `<span class="tag ${c}">${i(ic, 13)}${t}</span>`;
const head = `<div class="ph-top"><button class="icb" aria-label="Étape précédente">${i('ArrowLeft')}</button>${brand}<span style="margin-left:auto"></span><button class="icb" aria-label="Aide sur WhatsApp">${i('MessageCircle')}</button></div>${ex}
<div><div class="row" style="justify-content:space-between;margin-bottom:8px"><span class="b">Étape 3 sur 4</span><span class="help">Ensuite : relire et envoyer</span></div><div class="bar" role="progressbar" aria-valuenow="75" aria-valuemin="0" aria-valuemax="100" aria-label="Avancement"><i style="width:75%"></i></div></div>`;
const saved = `<div class="row help" style="gap:7px"><span style="color:var(--ok)">${i('Check', 16)}</span>Brouillon gardé sur ce téléphone à 14:32</div>`;
const thumb = `<div class="thumb"><i></i><i></i><i></i><i style="width:70%"></i><i></i></div>`;
const P = [
  ['Demande manuscrite', 'Adressée au Doyen de la FSS', 1],
  ['Acte de naissance', 'Copie légalisée', 1],
  ['Attestation du Baccalauréat', 'Copie légalisée, un an au plus', 1],
  ['Attestation d’authenticité', 'Ou l’attestation de dépôt et le récapitulatif', 1],
  ['Certificat de nationalité', '', 0],
  ['Curriculum vitae', '', 0],
  ['Quittance CUCA', '10 000 FCFA, compte FSS', 0],
  ['Quittance CUO', '2 000 FCFA, compte Rectorat', 0],
  ['Relevés de notes', 'Seulement en cas de transfert', 0],
];
const dock = (m, b) =>
  `<div class="dock"><div><div class="help" style="margin-bottom:8px;text-align:center">${m}</div><button class="btn main block" style="min-height:50px;font-size:15px">${b} ${i('ArrowRight', 18)}</button></div></div>`;
page(
  '1-pieces-un-pdf',
  'Ajouter mes pièces',
  `<main class="ph">${head}
<div><h1>Ajoutez votre dossier</h1><p class="t2" style="margin-top:6px">Toutes vos pièces dans un seul PDF, 5 Mo au maximum.</p></div>
<section class="frame" style="display:flex;flex-direction:column;gap:12px"><div class="file">${thumb}<div class="grow"><div class="b el">dossier-exemple.pdf</div><div class="help">12 pages, 3,2 Mo</div><div style="margin-top:6px">${tag('ok', 'Check', 'Prêt')}</div></div></div>
<div class="acts"><button class="btn">${i('Eye', 17)} Voir</button><button class="btn">${i('RefreshCw', 17)} Remplacer</button></div>
<button class="btn block">${i('Camera', 18)} Photographier mes pièces</button><p class="help">Pas de PDF ? Nous réunissons vos photos en un seul PDF, qui remplacera celui-ci.</p></section>
<section class="frame"><div class="row" style="justify-content:space-between"><h2>Tout est dedans ?</h2><span class="tag now">4 sur 8</span></div><p class="help" style="margin:4px 0 12px">Cochez chaque pièce présente dans votre PDF.</p>
${P.map(([a, b, c]) => `<div class="chk" role="checkbox" tabindex="0" aria-checked="${!!c}"><span class="box ${c ? 'on' : ''}">${c ? i('Check', 16) : ''}</span><div class="grow"><div style="font-weight:500">${a}</div>${b ? `<div class="help">${b}</div>` : ''}</div></div>`).join('')}</section>
<div class="row help" style="align-items:flex-start;gap:8px">${i('Lock', 16)}<span>Vos pièces servent seulement à votre dossier. Seule l’équipe peut les ouvrir.</span></div>${saved}</main>${dock('Il reste 4 pièces à vérifier', 'Relire mon dossier')}`,
);
const pc = (t, h1, st, body, a) =>
  `<div class="piece"><div class="row" style="align-items:flex-start"><div class="grow"><div class="b">${t}</div><div class="help">${h1}</div></div>${st}</div>${body}<div class="acts">${a}</div></div>`;
const add = `<button class="btn">${i('Camera', 17)} Photo</button><button class="btn">${i('FileUp', 17)} Fichier</button>`,
  see = `<button class="btn">${i('Eye', 17)} Voir</button><button class="btn">${i('RefreshCw', 17)} Remplacer</button>`;
page(
  '1-option-piece-par-piece',
  'Pièce par pièce',
  `<main class="ph">${head}
<div><h1>Ajoutez vos pièces</h1><p class="t2" style="margin-top:6px">Une par une, en photo ou en PDF. 5 Mo au maximum par pièce.</p></div>
<section class="frame"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h2>Pièces obligatoires</h2><span class="tag now">2 sur 8</span></div>
${pc(P[0][0], P[0][1], tag('ok', 'Check', 'Ajoutée'), '', see)}${pc(P[1][0], P[1][1], tag('ok', 'Check', 'Ajoutée'), '', see)}
${pc(P[2][0], P[2][1], tag('err', 'CircleAlert', 'À refaire'), `<div style="color:var(--err);font-size:13px">Ce fichier fait 8 Mo, la limite est de 5 Mo. Prenez plutôt la pièce en photo : nous réduisons sa taille.</div>`, add)}
${P.slice(3, 8)
  .map((x) =>
    pc(x[0], x[1] || 'Copie lisible, page entière', tag('idle', 'Circle', 'À ajouter'), '', add),
  )
  .join('')}</section>${saved}</main>${dock('Il reste 6 pièces à ajouter', 'Relire mon dossier')}`,
);
const st = (c, ic, t, d, date, tg) =>
  `<div class="tl"><span class="dot ${c}">${i(ic, 16)}</span><div class="grow"><div class="row" style="justify-content:space-between;align-items:flex-start;gap:8px"><span class="b">${t}</span>${tg}</div>${date ? `<div class="help">${date}</div>` : ''}<div class="t2" style="margin-top:2px">${d}</div></div></div>`;
const nav = (l) =>
  `<nav class="dock" style="padding-bottom:10px" aria-label="Menu"><div class="nav5">${l.map(([a, b, c]) => `<a href="#" class="${c ? 'on' : ''}">${i(a, 21)}${b}</a>`).join('')}</div></nav>`;
page(
  '2-suivi',
  'Suivre mon dossier',
  `<main class="ph"><div class="ph-top">${brand}<span style="margin-left:auto"></span><button class="icb" aria-label="Actualiser">${i('RefreshCw')}</button></div>${ex}
<section class="banner"><div class="cap">Dossier EB-202612-000</div><h1 style="margin:8px 0 6px">Une pièce est à corriger</h1><p class="t2">Médecine &amp; Pharmacie, FSS. Votre dossier reprendra dès que nous aurons le nouveau PDF.</p></section>
<section class="frame" style="display:flex;flex-direction:column;gap:12px"><div class="row" style="align-items:flex-start"><span class="ic warn">${i('FilePenLine')}</span><div class="grow"><h2>Acte de naissance</h2><div class="help">Demandé le 24 déc. 2026</div></div></div><p class="t2">La photo est floue : le numéro de l’acte ne se lit pas. Refaites-la à la lumière du jour, page entière.</p><button class="btn main block">${i('Upload', 18)} Envoyer mon PDF corrigé</button><p class="help">Vos autres informations sont gardées : rien à ressaisir.</p></section>
<section class="frame"><h2 style="margin-bottom:16px">Où en est mon dossier</h2>
${st('ok', 'Check', 'Dossier reçu', 'Nous avons bien votre dossier.', '22 déc. 2026, 09:14', tag('ok', 'Check', 'Terminé'))}
${st('warn', 'FilePenLine', 'Vérification des pièces', 'En pause : nous attendons votre correction.', 'Depuis le 23 déc. 2026', tag('warn', 'FilePenLine', 'À corriger'))}
${st('idle', 'Globe', 'Inscription en ligne', 'Vous vous inscrirez sur le portail officiel.', '', tag('idle', 'Clock', 'À venir'))}
${st('idle', 'Building2', 'Dépôt du dossier', 'Nous déposerons votre dossier auprès de la FSS.', '', tag('idle', 'Clock', 'À venir'))}
${st('idle', 'FileCheck2', 'Dossier déposé', 'Votre preuve de dépôt sera à télécharger ici.', '', tag('idle', 'Clock', 'À venir'))}</section>
<a class="btn block" href="#">${i('MessageCircle', 18)} Poser une question sur WhatsApp</a></main>${nav(
    [
      ['House', 'Accueil'],
      ['PenLine', 'Demande'],
      ['Menu', 'Menu'],
      ['GraduationCap', 'École'],
      ['ClipboardCheck', 'Suivi', 1],
    ],
  )}`,
);
const S = [
  ['LayoutGrid', 'Tableau de bord', 0, 1],
  'Dossiers',
  ['FolderOpen', 'Dossiers', 9],
  ['FolderX', 'Dossiers rejetés'],
  'Messages',
  ['Inbox', 'Contact & messages', 2],
  ['Lightbulb', 'Suggestions'],
  'Pilotage',
  ['ChartColumn', 'Statistiques'],
  'Contenu du site',
  ['GraduationCap', 'École & WhatsApp'],
  ['Banknote', 'Tarifs'],
  'Administration',
  ['Users', 'Comptes admin & rôles'],
  ['Settings', 'Paramètres'],
];
const kpi = (c, ic, n, t, d) =>
  `<a href="#" class="frame kpi"><div class="row" style="justify-content:space-between"><span class="ic ${c}">${i(ic)}</span><span style="color:var(--help)">${i('ChevronRight', 18)}</span></div><div class="num" style="margin-top:10px">${n}</div><div class="b">${t}</div><div class="help">${d}</div></a>`;
const W = [
  [
    'AE',
    'Awa Exemple',
    '001',
    'Médecine & Pharmacie · FSS',
    'err',
    'Clock',
    'En retard de 4 j',
    'Reçu il y a 9 jours',
  ],
  [
    'KE',
    'Koffi Exemple',
    '002',
    'Master · FSS',
    'err',
    'Clock',
    'En retard de 2 j',
    'Reçu il y a 7 jours',
  ],
  [
    'SE',
    'Sena Exemple',
    '003',
    'Cycle I · INMeS',
    'err',
    'Clock',
    'En retard de 1 j',
    'Reçu il y a 6 jours',
  ],
  [
    'ME',
    'Marius Exemple',
    '004',
    'D.E.S. · FSS',
    'now',
    'FileSearch',
    'À vérifier',
    'Reçu il y a 2 jours',
  ],
  [
    'BE',
    'Bella Exemple',
    '005',
    'Cycle II · INMeS',
    'now',
    'FileSearch',
    'À vérifier',
    'Reçu hier',
  ],
  [
    'YE',
    'Yao Exemple',
    '006',
    'Licence · FSS',
    'now',
    'FileSearch',
    'À vérifier',
    'Reçu aujourd’hui',
  ],
];
page(
  '3-tableau-de-bord',
  'Tableau de bord',
  `<div class="app"><aside class="side frame">${brand.replace('class="brand"', 'class="brand" style="padding:2px 8px 8px"')}<nav class="grow" aria-label="Menu principal">${S.map((x) => (typeof x === 'string' ? `<div class="cap">${x}</div>` : `<a href="#" class="it ${x[3] ? 'on' : ''}" title="${x[1]}">${i(x[0], 19)}<span class="el">${x[1]}</span>${x[2] ? `<b class="badge">${x[2]}</b>` : ''}</a>`)).join('')}</nav><div class="row who" style="padding:10px;border-radius:14px;background:var(--field)"><span class="av">EX</span><div class="grow"><div class="b el">Compte exemple</div><div class="help">Administrateur</div></div></div></aside>
<div class="col"><header class="frame top"><span class="only-s"><img src="mark.svg" width="34" height="34" alt="Educ Bénin" style="display:block"></span><div class="search">${i('Search', 18)}<span class="el">Nom, référence ou WhatsApp</span></div><span class="hide-s" style="margin-left:auto">${ex}</span><button class="icb" aria-label="Passer en mode sombre">${i('Moon')}</button><button class="icb" aria-label="Notifications">${i('Bell')}</button></header><div class="only-s">${ex}</div>
<section class="banner row" style="justify-content:space-between;flex-wrap:wrap;gap:18px"><div><div class="cap">Samedi 26 décembre</div><h1 style="font-size:28px;margin:6px 0">Bonjour</h1><p class="t2">9 dossiers attendent l’équipe, dont 3 en retard.</p></div><a href="#" class="btn" style="background:#fff;color:#1d4ed8;border-color:#fff">${i('FolderOpen', 18)} Traiter le plus ancien</a></section>
<section class="kpis">${kpi('now', 'FileSearch', 9, 'À traiter', 'pièces à vérifier')}${kpi('err', 'Clock', 3, 'En retard', 'plus de 5 jours sans mouvement')}${kpi('warn', 'FilePenLine', 5, 'Incomplets', 'correction attendue')}${kpi('ok', 'FileCheck2', 12, 'Traités', 'déposés en décembre')}</section>
<div class="two"><section class="frame"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h2>À traiter en premier</h2><a href="#">Voir les 9</a></div><div class="pills" style="margin-bottom:12px"><button class="pill on">Toutes les écoles 9</button><button class="pill">FSS 6</button><button class="pill">INMeS 3</button></div>
${W.map(
  (w) =>
    `<div class="dr"><div class="row"><span class="av">${w[0]}</span><div class="grow"><div class="b el">${w[1]}</div><div class="help el">EB-202612-${w[2]}</div></div></div><div>${w[3]
      .split(' · ')
      .map((x, k) => (k ? `<div class="help">${x}</div>` : `<div class="t2 el">${x}</div>`))
      .join(
        '',
      )}</div><div>${tag(w[4], w[5], w[6])}<div class="help" style="margin-top:3px">${w[7]}</div></div><button class="btn">Ouvrir</button><span class="go">${i('ChevronRight', 20)}</span></div>`,
).join('')}</section>
<div class="col"><section class="frame"><h2 style="margin-bottom:4px">Dates limites</h2><p class="help" style="margin-bottom:8px">Modifiables par l’équipe.</p>${[
    ['Master', 'FSS', '8 janv.', 'warn', '13 j'],
    ['Cycle I', 'INMeS', '15 janv.', 'idle', '20 j'],
    ['D.E.S.', 'FSS', '30 janv.', 'idle', '35 j'],
  ]
    .map(
      (d) =>
        `<div class="row" style="padding:11px 0;border-top:1px solid var(--line)"><div class="grow"><div class="b">${d[0]}</div><div class="help">${d[1]}, ${d[2]}</div></div>${tag(d[3], 'CalendarClock', 'dans ' + d[4])}</div>`,
    )
    .join('')}</section>
<section class="frame"><h2 style="margin-bottom:8px">Activité récente</h2>${[
    ['ok', 'FileCheck2', 'Dossier 011 déposé', 'il y a 20 min'],
    ['warn', 'FilePenLine', 'Correction demandée, dossier 008', 'il y a 1 h'],
    ['now', 'Eye', 'Dossier 004 ouvert par Compte exemple', 'il y a 2 h'],
  ]
    .map(
      (a) =>
        `<div class="row" style="padding:10px 0;border-top:1px solid var(--line)"><span class="ic ${a[0]}">${i(a[1], 18)}</span><div class="grow"><div style="font-weight:500">${a[2]}</div><div class="help">${a[3]}</div></div></div>`,
    )
    .join('')}</section></div></div></div></div>
<div class="only-s">${nav([
    ['LayoutGrid', 'Bord', 1],
    ['FolderOpen', 'Dossiers'],
    ['Menu', 'Menu'],
    ['FolderX', 'Rejetés'],
    ['Settings', 'Réglages'],
  ])}</div>`,
);
