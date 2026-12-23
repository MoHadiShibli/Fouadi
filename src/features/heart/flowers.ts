// The heart's flower styles with their images (flowerData.ts holds their pieces and crowns).

import type { DataSourceParam } from '@shopify/react-native-skia';

import type { Flower } from './crown';
import { FLOWER_DATA, type FlowerStyle } from './flowerData';

const IMAGES: Readonly<Record<FlowerStyle, DataSourceParam>> = {
  jasmine: require('../../../assets/heart/flowers/jasmine.webp'),
  rose: require('../../../assets/heart/flowers/rose.webp'),
  anemone: require('../../../assets/heart/flowers/anemone.webp'),
  almond: require('../../../assets/heart/flowers/almond.webp'),
  bougainvillea: require('../../../assets/heart/flowers/bougainvillea.webp'),
  bouquet: require('../../../assets/heart/flowers/bouquet.webp'),
};

/**
 * The same atlases with soft shadows, for the light theme (scripts/build-flower-atlas.py): the dark
 * theme's shadows showed there as a grey haze.
 */
const LIGHT_IMAGES: Readonly<Record<FlowerStyle, DataSourceParam>> = {
  jasmine: require('../../../assets/heart/flowers/jasmine-light.webp'),
  rose: require('../../../assets/heart/flowers/rose-light.webp'),
  anemone: require('../../../assets/heart/flowers/anemone-light.webp'),
  almond: require('../../../assets/heart/flowers/almond-light.webp'),
  bougainvillea: require('../../../assets/heart/flowers/bougainvillea-light.webp'),
  bouquet: require('../../../assets/heart/flowers/bouquet-light.webp'),
};

/**
 * The atlases at half their size, for the crown cards in Settings and the welcome, where a crown is
 * drawn small: decoded in a moment (scripts/build-flower-atlas.py's CARD_SCALE).
 */
export const CARD_SCALE = 0.5;
const CARD_IMAGES: Readonly<Record<FlowerStyle, DataSourceParam>> = {
  jasmine: require('../../../assets/heart/flowers/jasmine-card.webp'),
  rose: require('../../../assets/heart/flowers/rose-card.webp'),
  anemone: require('../../../assets/heart/flowers/anemone-card.webp'),
  almond: require('../../../assets/heart/flowers/almond-card.webp'),
  bougainvillea: require('../../../assets/heart/flowers/bougainvillea-card.webp'),
  bouquet: require('../../../assets/heart/flowers/bouquet-card.webp'),
};
const CARD_LIGHT_IMAGES: Readonly<Record<FlowerStyle, DataSourceParam>> = {
  jasmine: require('../../../assets/heart/flowers/jasmine-card-light.webp'),
  rose: require('../../../assets/heart/flowers/rose-card-light.webp'),
  anemone: require('../../../assets/heart/flowers/anemone-card-light.webp'),
  almond: require('../../../assets/heart/flowers/almond-card-light.webp'),
  bougainvillea: require('../../../assets/heart/flowers/bougainvillea-card-light.webp'),
  bouquet: require('../../../assets/heart/flowers/bouquet-card-light.webp'),
};

type FlowerLook = Flower & {
  readonly image: DataSourceParam;
  readonly lightImage: DataSourceParam;
  readonly card: DataSourceParam;
  readonly cardLight: DataSourceParam;
};

export const FLOWERS: Readonly<Record<FlowerStyle, FlowerLook>> = Object.fromEntries(
  (Object.keys(FLOWER_DATA) as FlowerStyle[]).map((style) => [
    style,
    {
      ...FLOWER_DATA[style],
      image: IMAGES[style],
      lightImage: LIGHT_IMAGES[style],
      card: CARD_IMAGES[style],
      cardLight: CARD_LIGHT_IMAGES[style],
    },
  ]),
) as Record<FlowerStyle, FlowerLook>;
