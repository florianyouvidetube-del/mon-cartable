export const SUBJECT_PRESETS = [
  {
    match: /fran[cç]ais|lettres|hlp/i,
    color: '#DC2626',
    bg: '#FEF2F2',
    suggestions: [
      'Cahier de Français',
      'Classeur de Français',
      'Manuel de Français',
      'Livre en cours de lecture',
      'Cahier de brouillon',
      'Copie double',
    ],
  },
  {
    match: /math/i,
    color: '#2563EB',
    bg: '#EFF6FF',
    suggestions: [
      'Cahier de Maths',
      'Cahier d’exercices',
      'Manuel de Maths',
      'Calculatrice',
      'Compas, équerre & rapporteur',
      'Règle 30 cm',
    ],
  },
  {
    match: /histoire|g[eé]o|emc|hggsp/i,
    color: '#D97706',
    bg: '#FFFBEB',
    suggestions: [
      'Cahier d’Histoire-Géo',
      'Manuel d’Histoire-Géo',
      'Crayons de couleur',
      'Feutres fins',
      'Cahier d’EMC',
    ],
  },
  {
    match: /anglais|espagnol|allemand|italien|lv1|lv2|langue/i,
    color: '#7C3AED',
    bg: '#F5F3FF',
    suggestions: [
      'Cahier de langue',
      'Workbook / Cahier d’activités',
      'Manuel',
      'Dictionnaire bilingue',
      'Écouteurs filaires',
    ],
  },
  {
    match: /svt|biologie|sciences de la vie/i,
    color: '#059669',
    bg: '#ECFDF5',
    suggestions: [
      'Cahier de SVT',
      'Classeur de SVT',
      'Manuel de SVT',
      'Blouse blanche',
      'Crayon à papier & gomme',
    ],
  },
  {
    match: /physique|chimie/i,
    color: '#0891B2',
    bg: '#ECFEFF',
    suggestions: [
      'Cahier de Physique-Chimie',
      'Manuel de Physique-Chimie',
      'Calculatrice scientifique',
      'Blouse en coton',
      'Fiches de TP',
    ],
  },
  {
    match: /eps|sport/i,
    color: '#EA580C',
    bg: '#FFF7ED',
    suggestions: [
      'Tenue de sport (t-shirt + short/jogging)',
      'Baskets de sport',
      'Gourde d’eau',
      'Serviette / Déodorant',
      'Maillot & bonnet de bain',
    ],
  },
  {
    match: /techno|snt|nsi|informatique/i,
    color: '#4F46E5',
    bg: '#EEF2FF',
    suggestions: [
      'Classeur de Techno',
      'Clé USB',
      'Ordinateur / Tablette',
      'Chargeur',
      'Écouteurs',
    ],
  },
  {
    match: /arts|plastiques|dessin/i,
    color: '#DB2777',
    bg: '#FDF2F8',
    suggestions: [
      'Cahier d’Arts Plastiques',
      'Pochette feuilles Canson',
      'Crayons de couleur & feutres',
      'Gouache & pinceaux',
      'Ciseaux & colle',
    ],
  },
  {
    match: /musique|musical/i,
    color: '#9333EA',
    bg: '#FAF5FF',
    suggestions: [
      'Porte-vues de Musique',
      'Cahier de Musique',
      'Flûte / Instrument',
    ],
  },
  {
    match: /ses|[eé]co|philo/i,
    color: '#0D9488',
    bg: '#F0FDFA',
    suggestions: [
      'Classeur / Cahier',
      'Manuel',
      'Feuilles simples & copies doubles',
      'Surligneurs',
    ],
  },
];

const FALLBACK_COLORS = [
  { color: '#2563EB', bg: '#EFF6FF' },
  { color: '#059669', bg: '#ECFDF5' },
  { color: '#D97706', bg: '#FFFBEB' },
  { color: '#7C3AED', bg: '#F5F3FF' },
  { color: '#DC2626', bg: '#FEF2F2' },
  { color: '#0891B2', bg: '#ECFEFF' },
];

export function getSubjectMeta(subjectName) {
  const found = SUBJECT_PRESETS.find((p) => p.match.test(subjectName || ''));
  if (found) return found;

  let hash = 0;
  for (let i = 0; i < (subjectName || '').length; i++) {
    hash = (hash * 31 + subjectName.charCodeAt(i)) % 997;
  }
  const palette = FALLBACK_COLORS[hash % FALLBACK_COLORS.length];
  return {
    ...palette,
    suggestions: [
      `Cahier de ${subjectName}`,
      `Classeur de ${subjectName}`,
      `Manuel de ${subjectName}`,
      'Feuilles & copies doubles',
    ],
  };
}

export const ESSENTIALS_DEFAULT = [
  'Trousse complète',
  'Agenda / Carnet de correspondance',
  'Gourde',
];
