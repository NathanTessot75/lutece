// Written by the pipeline (`uv run python -m lutece_pipeline.badge_art`):
// do not edit by hand.
import type { ImageSourcePropType } from 'react-native';

/**
 * The drawing of a badge: in colour once won, in grey until then, and the
 * share of its square it fills.
 */
export type BadgeArt = {
  won: ImageSourcePropType;
  locked: ImageSourcePropType;
  scale: number;
};

/** The drawing of each badge that has one, by badge. */
export const BADGE_ART_FILES: Readonly<Record<string, BadgeArt>> = {
  'arpenteur': {
    won: require('../../../assets/badges/arpenteur.webp'),
    locked: require('../../../assets/badges/locked/arpenteur.webp'),
    scale: 0.8,
  },
  'bon-marcheur': {
    won: require('../../../assets/badges/bon-marcheur.webp'),
    locked: require('../../../assets/badges/locked/bon-marcheur.webp'),
    scale: 0.8,
  },
  'chasseur-de-legendes': {
    won: require('../../../assets/badges/chasseur-de-legendes.webp'),
    locked: require('../../../assets/badges/locked/chasseur-de-legendes.webp'),
    scale: 0.8,
  },
  'collectionneur': {
    won: require('../../../assets/badges/collectionneur.webp'),
    locked: require('../../../assets/badges/locked/collectionneur.webp'),
    scale: 0.8,
  },
  'deux-rives': {
    won: require('../../../assets/badges/deux-rives.webp'),
    locked: require('../../../assets/badges/locked/deux-rives.webp'),
    scale: 1,
  },
  'encyclopediste': {
    won: require('../../../assets/badges/encyclopediste.webp'),
    locked: require('../../../assets/badges/locked/encyclopediste.webp'),
    scale: 0.8,
  },
  'erudit': {
    won: require('../../../assets/badges/erudit.webp'),
    locked: require('../../../assets/badges/locked/erudit.webp'),
    scale: 0.8,
  },
  'explorateur': {
    won: require('../../../assets/badges/explorateur.webp'),
    locked: require('../../../assets/badges/locked/explorateur.webp'),
    scale: 0.8,
  },
  'flaneur': {
    won: require('../../../assets/badges/flaneur.webp'),
    locked: require('../../../assets/badges/locked/flaneur.webp'),
    scale: 0.8,
  },
  'incontournable': {
    won: require('../../../assets/badges/incontournable.webp'),
    locked: require('../../../assets/badges/locked/incontournable.webp'),
    scale: 1,
  },
  'journee-chargee': {
    won: require('../../../assets/badges/journee-chargee.webp'),
    locked: require('../../../assets/badges/locked/journee-chargee.webp'),
    scale: 0.8,
  },
  'legende': {
    won: require('../../../assets/badges/legende.webp'),
    locked: require('../../../assets/badges/locked/legende.webp'),
    scale: 0.8,
  },
  'leve-tot': {
    won: require('../../../assets/badges/leve-tot.webp'),
    locked: require('../../../assets/badges/locked/leve-tot.webp'),
    scale: 1,
  },
  'marathonien': {
    won: require('../../../assets/badges/marathonien.webp'),
    locked: require('../../../assets/badges/locked/marathonien.webp'),
    scale: 0.8,
  },
  'noctambule': {
    won: require('../../../assets/badges/noctambule.webp'),
    locked: require('../../../assets/badges/locked/noctambule.webp'),
    scale: 0.8,
  },
  'premiere-capture': {
    won: require('../../../assets/badges/premiere-capture.webp'),
    locked: require('../../../assets/badges/locked/premiere-capture.webp'),
    scale: 0.8,
  },
  'quartier-conquis': {
    won: require('../../../assets/badges/quartier-conquis.webp'),
    locked: require('../../../assets/badges/locked/quartier-conquis.webp'),
    scale: 0.8,
  },
  'quatre-saisons': {
    won: require('../../../assets/badges/quatre-saisons.webp'),
    locked: require('../../../assets/badges/locked/quatre-saisons.webp'),
    scale: 0.8,
  },
  'serie-cabarets-et-salles': {
    won: require('../../../assets/badges/serie-cabarets-et-salles.webp'),
    locked: require('../../../assets/badges/locked/serie-cabarets-et-salles.webp'),
    scale: 0.8,
  },
  'serie-cafes': {
    won: require('../../../assets/badges/serie-cafes.webp'),
    locked: require('../../../assets/badges/locked/serie-cafes.webp'),
    scale: 0.8,
  },
  'serie-cimetieres': {
    won: require('../../../assets/badges/serie-cimetieres.webp'),
    locked: require('../../../assets/badges/locked/serie-cimetieres.webp'),
    scale: 0.8,
  },
  'serie-couvents': {
    won: require('../../../assets/badges/serie-couvents.webp'),
    locked: require('../../../assets/badges/locked/serie-couvents.webp'),
    scale: 0.8,
  },
  'serie-cultes': {
    won: require('../../../assets/badges/serie-cultes.webp'),
    locked: require('../../../assets/badges/locked/serie-cultes.webp'),
    scale: 0.8,
  },
  'serie-ecoles': {
    won: require('../../../assets/badges/serie-ecoles.webp'),
    locked: require('../../../assets/badges/locked/serie-ecoles.webp'),
    scale: 0.8,
  },
  'serie-eglises': {
    won: require('../../../assets/badges/serie-eglises.webp'),
    locked: require('../../../assets/badges/locked/serie-eglises.webp'),
    scale: 0.8,
  },
  'serie-fontaines': {
    won: require('../../../assets/badges/serie-fontaines.webp'),
    locked: require('../../../assets/badges/locked/serie-fontaines.webp'),
    scale: 0.8,
  },
  'serie-gares': {
    won: require('../../../assets/badges/serie-gares.webp'),
    locked: require('../../../assets/badges/locked/serie-gares.webp'),
    scale: 0.8,
  },
  'serie-grands-magasins': {
    won: require('../../../assets/badges/serie-grands-magasins.webp'),
    locked: require('../../../assets/badges/locked/serie-grands-magasins.webp'),
    scale: 0.8,
  },
  'serie-hopitaux': {
    won: require('../../../assets/badges/serie-hopitaux.webp'),
    locked: require('../../../assets/badges/locked/serie-hopitaux.webp'),
    scale: 0.8,
  },
  'serie-hotels-du-marais': {
    won: require('../../../assets/badges/serie-hotels-du-marais.webp'),
    locked: require('../../../assets/badges/locked/serie-hotels-du-marais.webp'),
    scale: 0.8,
  },
  'serie-hotels-particuliers': {
    won: require('../../../assets/badges/serie-hotels-particuliers.webp'),
    locked: require('../../../assets/badges/locked/serie-hotels-particuliers.webp'),
    scale: 0.8,
  },
  'serie-monuments-et-statues': {
    won: require('../../../assets/badges/serie-monuments-et-statues.webp'),
    locked: require('../../../assets/badges/locked/serie-monuments-et-statues.webp'),
    scale: 0.8,
  },
  'serie-musees': {
    won: require('../../../assets/badges/serie-musees.webp'),
    locked: require('../../../assets/badges/locked/serie-musees.webp'),
    scale: 0.8,
  },
  'serie-passages-couverts': {
    won: require('../../../assets/badges/serie-passages-couverts.webp'),
    locked: require('../../../assets/badges/locked/serie-passages-couverts.webp'),
    scale: 0.8,
  },
  'serie-places-et-jardins': {
    won: require('../../../assets/badges/serie-places-et-jardins.webp'),
    locked: require('../../../assets/badges/locked/serie-places-et-jardins.webp'),
    scale: 0.8,
  },
  'serie-ponts': {
    won: require('../../../assets/badges/serie-ponts.webp'),
    locked: require('../../../assets/badges/locked/serie-ponts.webp'),
    scale: 1,
  },
  'serie-portes-et-barrieres': {
    won: require('../../../assets/badges/serie-portes-et-barrieres.webp'),
    locked: require('../../../assets/badges/locked/serie-portes-et-barrieres.webp'),
    scale: 0.8,
  },
  'serie-stades': {
    won: require('../../../assets/badges/serie-stades.webp'),
    locked: require('../../../assets/badges/locked/serie-stades.webp'),
    scale: 0.8,
  },
  'serie-theatres': {
    won: require('../../../assets/badges/serie-theatres.webp'),
    locked: require('../../../assets/badges/locked/serie-theatres.webp'),
    scale: 0.8,
  },
  'tour-de-paris': {
    won: require('../../../assets/badges/tour-de-paris.webp'),
    locked: require('../../../assets/badges/locked/tour-de-paris.webp'),
    scale: 0.8,
  },
  'une-semaine-a-paris': {
    won: require('../../../assets/badges/une-semaine-a-paris.webp'),
    locked: require('../../../assets/badges/locked/une-semaine-a-paris.webp'),
    scale: 0.8,
  },
};
