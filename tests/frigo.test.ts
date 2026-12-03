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
