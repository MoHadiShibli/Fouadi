// How well the model's expectation matched what happened, from the learner's own
// log and nothing else. Before each assessed review the model has a strength for
// the ayat in it; the review then shows how well they were recited (100·q). Set
// side by side, per band of the prediction, they say whether the decay and the
// half-lives run too fast or too slow for this learner. Replay recomputes both, so
// changing a parameter and recalibrating is immediate. Local only: nothing here
// leaves the device. Strength is an index, not a probability, so this is a way to
// tune it, not to claim it is accurate. Pure.

import type { ActiveReview } from './replay';
import { bandOf, type Band } from './summary';

export const CALIBRATION_BANDS: readonly Band[] = ['strong', 'stable', 'review', 'weak'];

export interface CalibrationBand {
  readonly band: Band;
  /** Reviewed parts of surahs whose predicted strength fell in this band. */
  readonly parts: number;
  /** Words in them: what the means are weighted by. */
  readonly words: number;
  readonly meanPredicted: number | null;
  readonly meanObserved: number | null;
}

export interface Calibration {
  /** Reviewed parts that had a prediction (their ayat were assessed before). */
  readonly parts: number;
  /** Mean observed minus mean predicted: positive when the model is too pessimistic. */
  readonly bias: number | null;
  /** Mean size of the gap, whichever way it went. */
  readonly meanAbsoluteGap: number | null;
  readonly bands: readonly CalibrationBand[];
}

export function calibrate(reviews: readonly ActiveReview[]): Calibration {
  const sums = new Map<Band, { parts: number; words: number; predicted: number; observed: number }>(
    CALIBRATION_BANDS.map((band) => [band, { parts: 0, words: 0, predicted: 0, observed: 0 }]),
  );
  let parts = 0;
  let words = 0;
  let signed = 0;
  let absolute = 0;

  for (const review of reviews) {
    for (const part of review.parts) {
      // Practice and reading assess nothing, and a first assessment has nothing to compare with.
      if (part.quality === null || part.before === null || !(part.words > 0)) {
        continue;
      }
      const predicted = part.before;
      const observed = 100 * part.quality;
      const sum = sums.get(bandOf(predicted))!;
      sum.parts += 1;
      sum.words += part.words;
      sum.predicted += predicted * part.words;
      sum.observed += observed * part.words;
      parts += 1;
      words += part.words;
      signed += (observed - predicted) * part.words;
      absolute += Math.abs(observed - predicted) * part.words;
    }
  }

  return {
    parts,
    bias: words > 0 ? signed / words : null,
    meanAbsoluteGap: words > 0 ? absolute / words : null,
    bands: CALIBRATION_BANDS.map((band) => {
      const sum = sums.get(band)!;
      return {
        band,
        parts: sum.parts,
        words: sum.words,
        meanPredicted: sum.words > 0 ? sum.predicted / sum.words : null,
        meanObserved: sum.words > 0 ? sum.observed / sum.words : null,
      };
    }),
  };
}
