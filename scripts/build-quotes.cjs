// Turns citations_philosophes.json into the app's bundled library: { id, text, themes }.
const fs = require('fs');
const [src, out] = process.argv.slice(2);
const d = JSON.parse(fs.readFileSync(src, 'utf8'));
const MERGE = {
  inspirant: 'inspiration', 'citations inspirantes': 'inspiration', 'inspirational quotes': 'inspiration',
  inspirer: 'inspiration', inspire: 'inspiration', inspiring: 'inspiration', 'vie inspirante': 'inspiration',
  'attitude inspirante': 'inspiration', inspirational: 'inspiration', 'inspirational attitude': 'inspiration',
  'inspirational life': 'inspiration', motivationnel: 'motivation',
  aimer: 'amour', romance: 'amour', coeur: 'amour', 'coup de coeur': 'amour', 'peine d\'amour': 'amour',
  drôle: 'humour', sarcasme: 'humour', rire: 'humour',
  vivre: 'vie', life: 'vie', 'leçons de vie': 'vie', 'life quotes': 'vie', 'vie et vie': 'vie',
  'citations de vie': 'vie', living: 'vie', vivant: 'vie',
  amis: 'amitié',
  optimiste: 'optimisme', positif: 'optimisme', 'pensée positive': 'optimisme', 'vie positive': 'optimisme',
  'affirmation positive': 'optimisme', optimism: 'optimisme', sourire: 'optimisme',
  'en écrivant': 'écriture', mots: 'écriture', 'pouvoir des mots': 'écriture',
  lecture: 'livres', 'en lisant': 'livres', bibliothèque: 'livres', bibliothèques: 'livres', littérature: 'livres', histoires: 'livres',
  dieu: 'religion', christianisme: 'religion', croyance: 'foi', croire: 'foi', spiritualité: 'foi',
  chagrin: 'tristesse', triste: 'tristesse', pleurs: 'tristesse', larmes: 'tristesse', dépression: 'tristesse',
  souffrance: 'douleur', blessé: 'douleur', cicatrices: 'douleur', perte: 'douleur',
  rêve: 'rêves', rêver: 'rêves', imagination: 'rêves',
  bravoure: 'courage', force: 'courage', persévérance: 'courage', adversité: 'courage',
  changer: 'changement', change: 'changement', 'passer à autre chose': 'changement', 'lâcher prise': 'changement',
  connaissance: 'savoir', apprentissage: 'savoir', éducation: 'savoir', intelligence: 'savoir', ignorance: 'savoir', stupidité: 'savoir',
  'être soi même': 'identité', individualité: 'identité', 'découverte de soi': 'identité', autodétermination: 'liberté',
  indépendance: 'liberté', autonomie: 'liberté', empowerment: 'liberté', autonomisation: 'liberté',
  'nature humaine': 'humanité', gens: 'humanité', bonté: 'gentillesse', compassion: 'gentillesse', empathie: 'gentillesse',
  mensonges: 'vérité', mensonge: 'vérité', honnêteté: 'vérité', intégrité: 'vérité',
  futur: 'temps', passé: 'temps', âge: 'temps', mémoire: 'temps', souvenirs: 'temps', destin: 'temps',
  hommes: 'relations', homme: 'relations', femmes: 'relations', mariage: 'relations', famille: 'relations', enfants: 'relations',
  succès: 'succès', échec: 'succès', erreurs: 'succès', travail: 'succès',
  esprit: 'pensée', réalité: 'pensée', raison: 'pensée', perception: 'pensée',
  croissance: 'grandir', 'au revoir': 'mort', suicide: 'mort', guerre: 'paix', combat: 'paix', haine: 'paix',
  voyage: 'aventure', âme: 'foi', sagesse: 'sagesse', philosophie: 'sagesse',
};
const norm = (k) => k.toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
const theme = (k) => MERGE[norm(k)] ?? norm(k);
const count = {};
for (const q of d) for (const t of new Set(q.mots_cles.map(theme))) count[t] = (count[t] || 0) + 1;
// Character and book names are not themes.
const NOT_THEMES = new Set(['jace wayland', 'jace', 'clary fray', 'clary', 'harry potter', 'dumbledore', 'percy jackson',
  'will herondale', 'beatles', 'katniss', 'john green', 'magnus bane', 'peeta', 'simon', 'mortal instruments',
  'la faute de nos étoiles', 'paraphrasé', 'comparaison', 'monde', 'sexe']);
const MIN = 12;
const seen = new Set();
const lib = [];
for (const q of d) {
  const text = q.citation.trim().replace(/^["«“\s]+|["»”\s]+$/g, '').trim();
  if (!text || seen.has(text)) continue;
  seen.add(text);
  const themes = [...new Set(q.mots_cles.map(theme))].filter((t) => count[t] >= MIN && !NOT_THEMES.has(t));
  lib.push({ id: q.id, text, themes });
}
fs.writeFileSync(out, JSON.stringify(lib));
const used = {};
lib.forEach((q) => q.themes.forEach((t) => (used[t] = (used[t] || 0) + 1)));
console.log(lib.length, 'quotes,', lib.filter((q) => !q.themes.length).length, 'without theme');
console.log(Object.entries(used).sort((a, b) => b[1] - a[1]).map((e) => e.join(':')).join(', '));
