// Frigo et placard : « j'ai des pâtes » ne doit pas retirer la pâte feuilletée, brisée, sablée ou à pizza (#8)
import { memeProduit } from '../src/lib/frigo';
import { cleDe, rayonDe } from '../src/lib/courses';
const cas: [string, string, boolean][] = [
  ['Pâtes', 'pâte feuilletée', false], ['Pâtes', 'pâte brisée', false], ['Pâtes', 'pâte sablée', false], ['Pâtes', 'pâte à pizza', false],
  ['Pâtes', '1 pâte', false], ['Pâtes', 'pâte', false], ['pâte brisée', 'pâte sablée', false], ['pâte feuilletée', 'rouleau de pâte feuilletée', true],
  ['Pâtes', '200 g de pâtes brisées', false], ['Pâtes', 'pâtes feuilletées', false], ['pâte brisée', 'pâtes brisées', true],
  ['Pâtes', 'spaghetti', true], ['pâte brisée', 'pâte brisée pur beurre', true], ['Emmental', 'emmental râpé', true], ['Lait', 'lait de coco', false],
];
let ok = 0;
for (const [a, b, att] of cas) { const r = memeProduit(a, b); if (r === att) ok++; else console.log('✗', a, '|', b, '→', r); }
if (cleDe('pâte') === cleDe('pâtes')) console.log('✗ clés pâte / pâtes'); else ok++;
if (rayonDe('pâte') !== 'cremerie' || rayonDe('pâtes brisées') !== 'cremerie' || rayonDe('pâtes') !== 'epicerie') console.log('✗ rayon pâte', rayonDe('pâte'), rayonDe('pâtes')); else ok++;
console.log(`${ok}/${cas.length + 2}`);
if (ok !== cas.length + 2) process.exit(1);

// Produits frais ≠ produits transformés : tomates fraîches au frigo ne retirent pas les tomates en boîte, séchées, en purée…
import { lireLigne } from '../src/lib/courses';
import { deSaison } from '../src/lib/saison';
const nomDe = (l: string) => lireLigne(l, 1)[0].nom;
const formes: [string, string, boolean][] = [
  ['Tomates', nomDe('1 boîte de tomates'), false], ['Tomates', 'tomates pelées', false], ['Tomates', 'tomates concassées', false], ['Tomates', 'tomates séchées', false],
  ['Tomates', 'purée de tomates', false], ['Tomates', 'concentré de tomate', false], ['Tomates', 'sauce tomate', false], ['Tomates', 'tomate', true],
  ['tomates pelées', nomDe('1 boîte de tomates pelées'), true], ['Champignons', nomDe('1 boîte de champignons'), false], ['Maïs', nomDe('1 petite boîte de maïs'), false],
  ['Citron', 'jus de citron', false], ['Saumon', 'saumon fumé', false], ['Ail', 'ail en poudre', false], ['Petits pois', 'petits pois surgelés', false],
  ['Olives', 'huile d’olive', false], ['Pommes de terre', 'purée de pommes de terre', false], ['Emmental', 'emmental râpé', true],
];
let ok2 = 0;
for (const [a, b, att] of formes) { const r = memeProduit(a, b); if (r === att) ok2++; else console.log('✗', a, '|', b, '→', r); }
if (rayonDe(nomDe('1 boîte de tomates')) === 'epicerie' && rayonDe('tomates concassées') === 'epicerie') ok2++; else console.log('✗ rayon tomates en boîte');
const r = (ingredients: string[]) => ({ id: '', titre: '', portions: 2, ingredients, etapes: [], themes: [], moments: [] }) as never;
if (deSaison(r(['1 boîte de tomates pelées']), 1).hors.length === 0 && deSaison(r(['4 tomates']), 1).hors.length === 1) ok2++; else console.log('✗ saison tomates en boîte');
console.log(`formes ${ok2}/${formes.length + 2}`);
if (ok2 !== formes.length + 2) process.exit(1);
