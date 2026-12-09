import { useCallback, useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import { MOMENTS, MOMENT_LABEL, joursDe, libellePortions, nomPlatPour, portionsParRepas, sansCoche, type Case, type Gout, type Moment, type Recette } from '../types';
import { ajouterJours, aujourdhui, dateLongue, depuisIso, joursSemaine, lundi, nomJour, titreSemaine } from '../lib/dates';
import { Feuille, Icone, toast, useAppuiLong } from '../ui';
import Choisir from './Choisir';
import { aller } from '../App';
import { genes } from '../lib/gouts';

type Position = { date: string; moment: Moment };
type Choix = Position & { pour?: string }; // pour : plat de remplacement pour cette personne
type Mode = { type: 'deplacer' | 'copier'; depuis: Position } | null;

export default function Semaine() {
  const { planning, parId, mettreCase, modifierPlanning } = useStore();
  const [debut, setDebut] = useState(() => { const s = sessionStorage.getItem('semaine'); sessionStorage.removeItem('semaine'); return s ?? lundi(aujourdhui()); });
  const [choix, setChoix] = useState<Choix | null>(null);
  const [menu, setMenu] = useState<Position | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  const [detail, setDetail] = useState<string | null>(null); // jour affiché en détail
  const auj = aujourdhui();
  const jours = joursSemaine(debut);
  const estCourante = debut === lundi(auj);

  useEffect(() => {
    const f = () => setDebut(lundi(aujourdhui()));
    window.addEventListener('semaine-courante', f);
    return () => window.removeEventListener('semaine-courante', f);
  }, []);

  const nbSuivante = useMemo(() => joursSemaine(ajouterJours(debut, 7)).reduce((n, d) => n + Object.keys(planning[d] ?? {}).length, 0), [planning, debut]);
  const precedente = joursSemaine(ajouterJours(debut, -7));
  const casesVides = jours.reduce((n, d) => n + MOMENTS.filter(m => !planning[d]?.[m]).length, 0);
  const aReprendre = precedente.some((d, i) => MOMENTS.some(m => planning[d]?.[m] && !planning[jours[i]]?.[m]));

  const reprendre = () => {
    let n = 0;
    modifierPlanning(p => {
      const c = { ...p };
      precedente.forEach((d, i) => {
        for (const m of MOMENTS) {
          const src = p[d]?.[m];
          if (src && !p[jours[i]]?.[m] && (src.type !== 'recette' && src.type !== 'restes' || parId[src.recetteId])) {
            c[jours[i]] = { ...(c[jours[i]] ?? {}), [m]: sansCoche(src) }; n++;
          }
        }
      });
      return c;
    });
    setTimeout(() => toast(n ? `${n} repas repris de la semaine dernière` : 'Rien à reprendre'), 0);
  };

  const toucher = (pos: Position) => {
    if (mode) {
      const src = planning[mode.depuis.date]?.[mode.depuis.moment];
      if (src && !(pos.date === mode.depuis.date && pos.moment === mode.depuis.moment)) {
        mettreCase(pos.date, pos.moment, mode.type === 'copier' ? sansCoche(src) : src);
        if (mode.type === 'deplacer') mettreCase(mode.depuis.date, mode.depuis.moment, null);
        toast(mode.type === 'deplacer' ? 'Repas déplacé' : 'Repas copié');
      }
      setMode(null);
      return;
    }
    const c = planning[pos.date]?.[pos.moment];
    if (c && (c.type === 'recette' || c.type === 'restes') && parId[c.recetteId]) aller(`/recette/${c.recetteId}?portions=${c.portions}`);
    else setChoix(pos);
  };

  const vider = (pos: Position) => { mettreCase(pos.date, pos.moment, null); toast('Repas retiré'); };
  // Retirer le plat de remplacement d'une personne : sa portion revient au plat prévu
  const retirerPour = (pos: Position, personne: string) => {
    const c = planning[pos.date]?.[pos.moment];
    const p = c?.pour?.find(x => x.personne === personne);
    if (!c || !p) return;
    const reste = c.pour!.filter(x => x !== p);
    // la portion d'une personne revient au plat prévu ; un deuxième plat au choix ne change pas ses portions
    const n: Case = { ...c, ...('portions' in c && personne ? { portions: c.portions + p.portions } : {}) };
    if (reste.length) n.pour = reste; else delete n.pour;
    mettreCase(pos.date, pos.moment, n);
    toast(personne ? `Plat de ${personne} retiré` : 'Deuxième plat retiré');
  };

  const fermerChoix = useCallback(() => setChoix(null), []);
  const fermerMenu = useCallback(() => setMenu(null), []);

  return (
    <div className="page">
      {mode && (
        <div className="bandeau" role="status">
          <span>Touchez la case où {mode.type === 'deplacer' ? 'déplacer' : 'copier'} le repas</span>
          <button onClick={() => setMode(null)}>Annuler</button>
        </div>
      )}
      <div className="nav-semaine">
        <button className="icone" aria-label="Semaine précédente" onClick={() => setDebut(ajouterJours(debut, -7))}>{Icone.retour}</button>
        <div className="titre">
          <h1>{estCourante ? 'Cette semaine' : debut === lundi(ajouterJours(auj, 7)) ? 'Semaine prochaine' : 'Semaine'}</h1>
          <small>{titreSemaine(debut)}</small>
        </div>
        <button className="icone" aria-label="Semaine suivante" onClick={() => setDebut(ajouterJours(debut, 7))}>{Icone.avant}</button>
      </div>
      {!estCourante && <p style={{ textAlign: 'center', marginTop: -6 }}><button className="lien" onClick={() => setDebut(lundi(auj))}>Revenir à cette semaine</button></p>}
      {aReprendre && casesVides > 0 && !mode && (
        <button className="btn plein" style={{ marginBottom: 12 }} onClick={reprendre}>Reprendre la semaine dernière</button>
      )}

      <div className="grille-semaine">
        <div className="grille-tete" aria-hidden="true"><span />{MOMENTS.map(m => <span key={m}>{MOMENT_LABEL[m]}</span>)}</div>
        {jours.map(d => {
          const ouvert = detail === d && !mode;
          const props = (m: Moment) => ({
            date: d, moment: m, c: planning[d]?.[m], cible: !!mode,
            onToucher: () => toucher({ date: d, moment: m }),
            onLong: () => { if (!mode && planning[d]?.[m]) setMenu({ date: d, moment: m }); },
            onVider: () => vider({ date: d, moment: m }),
            onPour: (personne: string) => setChoix({ date: d, moment: m, pour: personne }),
            onRetirerPour: (personne: string) => retirerPour({ date: d, moment: m }, personne),
          });
          return (
            <section key={d} className={'jour' + (d === auj ? ' auj' : '') + (ouvert ? ' ouvert' : '')} aria-label={dateLongue(d)}>
              {ouvert ? <>
                <button className="jour-detail-tete" aria-expanded="true" onClick={() => setDetail(null)}>
                  <b>{dateLongue(d)}</b><span className="lien" style={{ minHeight: 0 }}>Réduire</span>
                </button>
                {MOMENTS.map(m => <LigneRepas key={m} {...props(m)} />)}
              </> : <>
                <button className="jour-court" aria-label={`Voir le détail de ${dateLongue(d)}`} aria-expanded="false" onClick={() => setDetail(d)}>
                  <b>{nomJour(d).slice(0, 3)}</b><span>{depuisIso(d).getDate()}</span>
                </button>
                {MOMENTS.map(m => <CaseRepas key={m} {...props(m)} />)}
              </>}
            </section>
          );
        })}
      </div>

      <button className="carte-suivante" onClick={() => setDebut(ajouterJours(debut, 7))}>
        <span>Voir la semaine suivante<br /><span className="doux petit">{nbSuivante ? `${nbSuivante} repas déjà prévu${nbSuivante > 1 ? 's' : ''}` : 'Rien de prévu pour l’instant'}</span></span>
        {Icone.avant}
      </button>

      {choix && <Choisir date={choix.date} moment={choix.moment} pour={choix.pour} onFermer={fermerChoix} />}
      {menu && <MenuCase pos={menu} onFermer={fermerMenu} onMode={t => { setMode({ type: t, depuis: menu }); setMenu(null); }}
        onPour={p => { setChoix({ ...menu, pour: p }); setMenu(null); }} onRetirerPour={p => { retirerPour(menu, p); setMenu(null); }} />}
    </div>
  );
}

type PropsCase = {
  date: string; moment: Moment; c?: Case; cible: boolean; onToucher: () => void; onLong: () => void; onVider: () => void;
  onPour: (personne: string) => void; onRetirerPour: (personne: string) => void;
};

// Plats de remplacement de la case, avec leur recette
const platsPour = (c: Case | undefined, parId: Record<string, Recette>) =>
  (c?.pour ?? []).map(p => ({ ...p, r: parId[p.recetteId] })).filter(p => p.r);

// Personnes qui ne mangent pas le plat prévu et n'ont pas encore de plat à elles : [['Marion', ['fromage']]]
function sansPlat(c: Case | undefined, parId: Record<string, Recette>, gouts: Gout[]): [string, string[]][] {
  if (c?.type !== 'recette' || !parId[c.recetteId]) return [];
  return [...genes(parId[c.recetteId], gouts)].filter(([p]) => !c.pour?.some(x => x.personne === p));
}

const decrire = (c: Case | undefined, parId: Record<string, { titre: string }>): string => {
  if (!c) return 'rien de prévu';
  if (c.mange) return `${decrire({ ...c, mange: false }, parId)}, déjà mangé`;
  if (c.type === 'dehors') return 'Repas dehors';
  if (c.type === 'note') return c.texte;
  const r = parId[c.recetteId];
  const autres = (c.pour ?? []).filter(p => parId[p.recetteId]).map(p => `, ${nomPlatPour(p).toLowerCase()} : ${parId[p.recetteId].titre}`).join('');
  return (r ? (c.type === 'restes' ? `Restes : ${r.titre}` : r.titre) : 'Recette supprimée') + autres;
};

// Case de la grille : titre du repas, portions et corbeille pour retirer le choix
function CaseRepas({ date, moment, c, cible, onToucher, onLong, onVider, onPour }: PropsCase) {
  const { parId } = useStore();
  const appui = useAppuiLong(onLong, onToucher);
  const texte = decrire(c, parId);
  const principal = c ? decrire({ ...c, mange: false, pour: undefined }, parId) : '';
  const autres = platsPour(c, parId);
  return (
    <div className={'case' + (cible ? ' cible' : '')}>
      <button className={'case-titre' + (c ? '' : ' vide') + (c?.mange ? ' mange' : '')} {...appui} aria-label={`${MOMENT_LABEL[moment]}, ${dateLongue(date)} : ${texte}`}>
        {c ? (c.mange ? `✓ ${principal}` : principal) : '+ Choisir'}
      </button>
      {autres.map(p => <div key={p.personne} className="case-pour" aria-hidden="true">{p.personne ? p.personne + ' : ' : '+ '}{p.r.titre}</div>)}
      {c && (
        <div className="case-pied">
          <span>{libellePortions(c)}</span>
          {!cible && c.type === 'recette' && <button className="corbeille plus-plat" aria-label={`Ajouter un autre plat au ${MOMENT_LABEL[moment].toLowerCase()} du ${dateLongue(date)}`} onClick={() => onPour('')}>+</button>}
          {!cible && <button className="corbeille" aria-label={`Retirer le repas du ${MOMENT_LABEL[moment].toLowerCase()}`} onClick={onVider}>{Icone.corbeille}</button>}
        </div>
      )}
    </div>
  );
}

// Ligne du détail d'un jour : photo, titre complet, portions et corbeille
function LigneRepas({ date, moment, c, cible, onToucher, onLong, onVider, onPour, onRetirerPour }: PropsCase) {
  const { parId, reglages } = useStore();
  const autres = platsPour(c, parId);
  const manque = cible ? [] : sansPlat(c, parId, reglages.gouts ?? []);
  const appui = useAppuiLong(onLong, onToucher);
  const r = c && (c.type === 'recette' || c.type === 'restes') ? parId[c.recetteId] : undefined;
  return (
    <div className="ligne-repas">
      <button className="case-ligne" {...appui} aria-label={`${MOMENT_LABEL[moment]}, ${dateLongue(date)} : ${decrire(c, parId)}`}>
        <span className="moment">{MOMENT_LABEL[moment]}</span>
        <span className={'contenu' + (c?.mange ? ' mange' : '')}>
          {c?.mange && <span aria-hidden="true">✓</span>}
          {!c && <span className="vide">+ Choisir</span>}
          {c?.type === 'dehors' && <span>Repas dehors</span>}
          {c?.type === 'note' && <span>{c.texte}</span>}
          {(c?.type === 'recette' || c?.type === 'restes') && (r ? <>
            {r.photo ? <img className="vignette" src={r.photo} alt="" /> : <span className="vignette sans-photo" style={{ fontSize: '1rem' }}>{r.titre[0]}</span>}
            <span>{c.type === 'restes' && <span className="etiquette restes">Restes</span>} {r.titre}</span>
          </> : <span className="vide">Recette supprimée</span>)}
        </span>
        {c && <span className="doux petit">{libellePortions(c)}</span>}
      </button>
      {c && !cible ? <button className="corbeille" aria-label={`Retirer le repas du ${MOMENT_LABEL[moment].toLowerCase()}`} onClick={onVider}>{Icone.corbeille}</button> : <span />}
      {autres.map(p => (
        <div key={p.personne} className="ligne-pour">
          <button className="lien-pour" onClick={() => aller(`/recette/${p.recetteId}?portions=${p.portions}`)}>
            <span className="doux">{nomPlatPour(p)} :</span> {p.r.titre} <span className="doux petit">· {p.portions} p.</span>
          </button>
          {!cible && <button className="corbeille" aria-label={p.personne ? `Retirer le plat de ${p.personne}` : `Retirer l’autre plat (${p.r.titre})`} onClick={() => onRetirerPour(p.personne)}>{Icone.corbeille}</button>}
        </div>
      ))}
      {manque.map(([p, mots]) => (
        <div key={p} className="ligne-pour">
          <span className="meta-gout petit">Pas pour {p} ({mots.join(', ')})</span>
          <button className="lien" onClick={() => onPour(p)}>Un plat pour {p}</button>
        </div>
      ))}
      {!cible && c?.type === 'recette' && parId[c.recetteId] && !c.pour?.some(p => !p.personne) && (
        <div className="ligne-pour"><span /><button className="lien" onClick={() => onPour('')}>+ Un autre plat</button></div>
      )}
    </div>
  );
}

function MenuCase({ pos, onFermer, onMode, onPour, onRetirerPour }: {
  pos: Position; onFermer: () => void; onMode: (t: 'deplacer' | 'copier') => void; onPour: (personne: string) => void; onRetirerPour: (personne: string) => void;
}) {
  const { planning, parId, mettreCase } = useStore();
  // Restes : jour (les 7 jours qui suivent le repas) et repas au choix ; par défaut le lendemain midi
  const [restesOuvert, setRestesOuvert] = useState(false);
  const [jourRestes, setJourRestes] = useState(() => ajouterJours(pos.date, 1));
  const [momentRestes, setMomentRestes] = useState<Moment>('midi');
  const c = planning[pos.date]?.[pos.moment];
  if (!c) return null;
  const r = 'recetteId' in c ? parId[c.recetteId] : undefined;
  const joursRestes = Array.from({ length: 7 }, (_, i) => ajouterJours(pos.date, i + (pos.moment === 'soir' ? 1 : 0)));
  // le même jour, seulement les repas d'après
  const momentsPossibles = (d: string) => MOMENTS.filter(m => d !== pos.date || MOMENTS.indexOf(m) > MOMENTS.indexOf(pos.moment));
  const restes = () => {
    if (c.type !== 'recette') return;
    const quand = `${nomJour(jourRestes)} ${MOMENT_LABEL[momentRestes].toLowerCase()}`;
    if (planning[jourRestes]?.[momentRestes] && !confirm(`Remplacer le repas prévu ${quand} ?`)) return;
    const parRepas = portionsParRepas(c), jours = joursDe(c) + 1;
    mettreCase(pos.date, pos.moment, { ...c, portions: parRepas * jours, jours });
    mettreCase(jourRestes, momentRestes, { type: 'restes', recetteId: c.recetteId, portions: parRepas });
    toast(`Quantités pour ${jours} jours, restes ${quand}`);
    onFermer();
  };
  return (
    <Feuille titre={r?.titre ?? (c.type === 'dehors' ? 'Repas dehors' : 'Repas')} sousTitre={`${dateLongue(pos.date)} · ${MOMENT_LABEL[pos.moment]}`} onFermer={onFermer}>
      {r && <button className="action" onClick={() => aller(`/recette/${r.id}?portions=${'portions' in c ? c.portions : r.portions}`)}>Voir la recette</button>}
      {'portions' in c && <Quantites pos={pos} c={c} />}
      <button className="action" onClick={() => onMode('deplacer')}>Déplacer</button>
      <button className="action" onClick={() => onMode('copier')}>Copier vers une autre case</button>
      <button className="action" onClick={() => { mettreCase(pos.date, pos.moment, c.mange ? sansCoche(c) : { ...c, mange: true }); toast(c.mange ? 'Repas à manger' : 'Repas marqué comme mangé'); onFermer(); }}>
        {c.mange ? 'Pas encore mangé' : 'Marquer comme mangé'}
      </button>
      {c.type === 'recette' && !restesOuvert && <button className="action" onClick={() => setRestesOuvert(true)}>Faire des restes…</button>}
      {c.type === 'recette' && restesOuvert && (
        <div className="choix-restes">
          <p className="petit" style={{ margin: '4px 0' }}>Restes pour quel jour ?</p>
          <div className="pastilles wrap">
            {joursRestes.map(d => <button key={d} className={'pastille petite' + (d === jourRestes ? ' on' : '')} aria-pressed={d === jourRestes}
              onClick={() => { setJourRestes(d); if (!momentsPossibles(d).includes(momentRestes)) setMomentRestes(momentsPossibles(d)[0]); }}>
              {d === pos.date ? 'Même jour' : d === ajouterJours(pos.date, 1) ? 'Demain' : nomJour(d)} {depuisIso(d).getDate()}</button>)}
          </div>
          <p className="petit" style={{ margin: '8px 0 4px' }}>Quel repas ?</p>
          <div className="pastilles wrap">
            {momentsPossibles(jourRestes).map(m => <button key={m} className={'pastille petite' + (m === momentRestes ? ' on' : '')} aria-pressed={m === momentRestes}
              onClick={() => setMomentRestes(m)}>{MOMENT_LABEL[m]}{planning[jourRestes]?.[m] ? ' (déjà prévu)' : ''}</button>)}
          </div>
          <button className="btn principal plein" style={{ marginTop: 10 }} onClick={restes}>Restes {nomJour(jourRestes)} {MOMENT_LABEL[momentRestes].toLowerCase()}</button>
        </div>
      )}
      {c.type === 'recette' && (c.pour ?? []).map(a => <div key={a.personne} style={{ display: 'contents' }}>
        <button className="action" onClick={() => onPour(a.personne)}>Changer {a.personne ? `le plat de ${a.personne}` : 'l’autre plat'}{parId[a.recetteId] ? ` (${parId[a.recetteId].titre})` : ''}</button>
        <button className="action" onClick={() => onRetirerPour(a.personne)}>Retirer {a.personne ? `le plat de ${a.personne}` : 'l’autre plat'}</button>
      </div>)}
      {c.type === 'recette' && <button className="action" onClick={() => onPour('')}>Ajouter un autre plat (pour tout le monde, Marion ou Charles…)</button>}
      <button className="action danger" onClick={() => { mettreCase(pos.date, pos.moment, null); toast('Case vidée'); onFermer(); }}>Vider la case</button>
    </Feuille>
  );
}

// Quantités d'un repas : portions par repas et, pour un plat, nombre de jours pour lesquels on le cuisine.
// Les courses, le coût et le batch cooking prennent le total (portions par repas × jours).
function Quantites({ pos, c }: { pos: Position; c: Extract<Case, { portions: number }> }) {
  const { planning, parId, mettreCase } = useStore();
  const jours = joursDe(c), parRepas = portionsParRepas(c);
  const plat = c.type === 'recette';
  const changer = (p: number, j: number) => {
    if (c.type === 'recette') { const { jours: _avant, ...reste } = c; void _avant; mettreCase(pos.date, pos.moment, j > 1 ? { ...reste, portions: p * j, jours: j } : { ...reste, portions: p }); }
    else mettreCase(pos.date, pos.moment, { ...c, portions: p });
  };
  // restes déjà prévus de ce plat dans les 7 jours qui suivent : on n'ajoute que ceux qui manquent,
  // au même repas des jours suivants, seulement dans les cases libres
  const semaineApres = Array.from({ length: 7 }, (_, i) => ajouterJours(pos.date, i + 1));
  const dejaRestes = 'recetteId' in c ? [pos.date, ...semaineApres].flatMap(d => MOMENTS.map(m => planning[d]?.[m]))
    .filter(x => x?.type === 'restes' && x.recetteId === c.recetteId).length : 0;
  const manquent = Math.max(0, jours - 1 - dejaRestes);
  const libres = semaineApres.filter(d => !planning[d]?.[pos.moment]).slice(0, manquent);
  const placerRestes = () => {
    if (c.type !== 'recette') return;
    for (const d of libres) mettreCase(d, pos.moment, { type: 'restes', recetteId: c.recetteId, portions: parRepas });
    toast(libres.length > 1 ? `Restes ajoutés sur ${libres.length} jours` : 'Restes ajoutés');
  };
  const titre = 'recetteId' in c ? parId[c.recetteId]?.titre : undefined;
  return (
    <div className="quantites">
      <div className="ligne-quantite">
        <span>{plat ? 'Portions par repas' : 'Portions'}</span>
        <span className="compteur">
          <button aria-label="Moins de portions" onClick={() => changer(Math.max(1, parRepas - 1), jours)}>−</button>
          <output>{parRepas}</output>
          <button aria-label="Plus de portions" onClick={() => changer(parRepas + 1, jours)}>+</button>
        </span>
      </div>
      {plat && <>
        <p className="petit" style={{ margin: '10px 0 4px' }}>Cuisiner pour combien de jours ?</p>
        <div className="pastilles wrap">
          {[1, 2, 3, 4, 5].map(j => <button key={j} className={'pastille petite' + (j === jours ? ' on' : '')} aria-pressed={j === jours}
            onClick={() => changer(parRepas, j)}>{j === 1 ? '1 jour' : `${j} jours`}</button>)}
        </div>
        {jours > 1 && <p className="petit doux" style={{ margin: '8px 0 0' }}>
          {titre ?? 'Ce plat'} : {c.portions} portions cuisinées ({parRepas} × {jours} jours). La liste de courses et le coût suivent.
        </p>}
        {jours > 1 && libres.length > 0 && (
          <button className="btn plein" style={{ marginTop: 8 }} onClick={placerRestes}>
            Mettre les restes au {MOMENT_LABEL[pos.moment].toLowerCase()} {libres.length > 1 ? `(${libres.length} jours : ${libres.map(nomJour).join(', ')})` : `(${nomJour(libres[0])})`}
          </button>
        )}
      </>}
    </div>
  );
}
