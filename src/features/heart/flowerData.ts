// The heart's flower styles (crown.ts), each of flowers painted for Fouadi, cleaned and cut into
// pieces by scripts/build-flower-atlas.py, in a crown designed by hand
// (scripts/import-crown-design.py): the Damascene jasmine, the Damask rose (الورد الجوري), the red
// anemone (شقائق النعمان), almond blossom (زهر اللوز) and bougainvillea (المجنونة, as Damascenes
// call it); and the five together, mostly jasmine, the Damascene bouquet («باقة شامية»). Their
// pieces and crowns, without the images (flowers.ts), so they can be tested.

import type { HeartStyle } from '@/storage/preferences';

import almondCrown from '../../../assets/heart/flowers/almond.crown.json';
import almond from '../../../assets/heart/flowers/almond.json';
import anemoneCrown from '../../../assets/heart/flowers/anemone.crown.json';
import anemone from '../../../assets/heart/flowers/anemone.json';
import bougainvilleaCrown from '../../../assets/heart/flowers/bougainvillea.crown.json';
import bougainvillea from '../../../assets/heart/flowers/bougainvillea.json';
import bouquetCrown from '../../../assets/heart/flowers/bouquet.crown.json';
import bouquet from '../../../assets/heart/flowers/bouquet.json';
import jasmineCrown from '../../../assets/heart/flowers/jasmine.crown.json';
import jasmine from '../../../assets/heart/flowers/jasmine.json';
import roseCrown from '../../../assets/heart/flowers/rose.crown.json';
import rose from '../../../assets/heart/flowers/rose.json';
import type { Flower, FlowerPiece, Planted } from './crown';

export type FlowerStyle = Exclude<HeartStyle, 'plain'>;

const flower = (pieces: unknown, crown: { placements: unknown }): Flower => ({
  pieces: pieces as FlowerPiece[],
  planted: crown.placements as Planted[],
});

export const FLOWER_DATA: Readonly<Record<FlowerStyle, Flower>> = {
  jasmine: flower(jasmine, jasmineCrown),
  rose: flower(rose, roseCrown),
  anemone: flower(anemone, anemoneCrown),
  almond: flower(almond, almondCrown),
  bougainvillea: flower(bougainvillea, bougainvilleaCrown),
  bouquet: flower(bouquet, bouquetCrown),
};
