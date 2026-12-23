// Heart geometry: 114 regions keyed by surah. The drawing may be replaced; the
// surah keys are the contract (never persist coordinates). Development artwork:
// see assets/heart/NOTICE.md for provenance (rights unresolved).

import data from '../../../assets/heart/geometry.json';

export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface HeartRegion {
  readonly surahId: number;
  /** SVG path data in heart (viewBox) units. */
  readonly d: string;
  readonly bounds: Box;
  readonly zone: string;
  readonly label: { readonly x: number; readonly y: number; readonly fontSize: number };
}

export interface ViewBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const HEART_VIEWBOX: ViewBox = data.viewBox;

export const HEART_REGIONS: readonly HeartRegion[] = data.regions.map((region) => ({
  surahId: region.surahId,
  d: region.paths.map((path) => path.d).join(' '),
  bounds: region.bb,
  zone: region.zone,
  label: { x: region.label.anchor.x, y: region.label.anchor.y, fontSize: region.label.fontSize },
}));

if (HEART_REGIONS.length !== 114 || HEART_REGIONS.some((r, i) => r.surahId !== i + 1)) {
  throw new Error('Heart geometry must map surahs 1–114 in order');
}

/** The six classical groups the heart is divided into; named in `zones.*`. */
export type Zone = 'tiwal' | 'miun' | 'mathani' | 'tiwalM' | 'awsatM' | 'qisarM';
const ZONES: readonly string[] = ['tiwal', 'miun', 'mathani', 'tiwalM', 'awsatM', 'qisarM'];

/** Each zone's own view of the heart, for zooming in on it. */
export const HEART_ZONES: Readonly<Record<Zone, ViewBox>> = Object.fromEntries(
  data.zones.map((zone) => [zone.id, zone.viewBox]),
) as Record<Zone, ViewBox>;

export const ZONE_ORDER: readonly Zone[] = data.zones.map((zone) => zone.id as Zone);

export function zoneOfSurah(surahId: number): Zone {
  const zone = HEART_REGIONS[surahId - 1]?.zone;
  if (zone === undefined || !ZONES.includes(zone))
    throw new RangeError(`No zone for surah ${surahId}`);
  return zone as Zone;
}
