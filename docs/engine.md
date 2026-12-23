# Memory engine — `fouadi-strength-v5`

Pure TypeScript in `src/engine/`, no React or platform imports. Time is always a parameter.
Strength is a product index from logged reviews, never a calibrated probability of recall or
a percentage of words correct.

## Inputs and compatibility

The append-only event log (`events.ts`) is the persisted source of truth:

| Event              | Meaning                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `review.logged`    | One sitting: passages, recitation counts, mistakes per surah, time, length |
| `review.edited`    | Field changes to an earlier review; later edits win per field              |
| `review.deleted`   | Removes a review from active history                                       |
| `coverage.added`   | Learner declares ranges memorized                                          |
| `coverage.removed` | Learner declares ranges no longer memorized                                |

**New entries use `inputVersion: 'session-episodes-v2'`.** One entry represents one sitting.
Each passage has a total recitation count `R >= 1`, including the first recitation; the
interface defaults to 1. Different passages can have different counts. One mistake remains
one episode, even when several words are involved: a correction, a prompt or a struggle, which
the learner counts in the same total (there is no separate first-attempt count). The learner enters
the total across all recitations, separately for every surah touched. New entries have no
assessment/practice selector and no persisted `mode`.

Each event retains its stable ID, reference-bundle ID and input version. A new session also
stores the model's prediction for each surah it touches, with `modelVersion`, before saving.
The prediction replays only sessions recited before the new one, so a backdated entry is never
predicted from later sessions. Passages and mistake totals are edited together. Target-dependent
validation prevents an edit from changing a legacy input into a session input or dropping
required recitation counts.

A session may also carry optional timing; absent means unknown, and old
events remain valid. `timePrecision: 'hour'` marks a time the learner picked afterwards, as a
day and an hour. Without it, `recitedAt` is the moment the log sheet opened, which closely
follows the end of the sitting when it is logged straight away. `durationMinutes` is the
sitting's length in whole minutes, from 1 to 1440. The model does not use either field yet;
they are kept for history, insights and calibration.

**Existing `episodes-v1` logs keep their original meaning.** Their mistakes describe the first
attempt. Legacy assessments still use `applyAssessment` in `model.ts`; legacy practice still
updates coverage and recency without updating memory state. New sessions use `applySession`
in `session.ts`. Replay dispatches explicitly; old events are neither rewritten nor reclassified.

## Words, repetitions and observations

A passage may cross surahs. For a particular surah, attempted words are the sum of that surah's
reference words in each entered passage, multiplied by that passage's recitation count:

`W_attempted = sum(reference words in this surah's part of passage p × R_p)`

`d = 100 × total correction episodes for this surah / W_attempted`

`q = 2^(−d / densityHalf)`

Overlapping passages contribute their actual repeated word attempts to this denominator.
Coverage uses their union, so an ayah is memorized once, and each covered ayah receives at most
one memory update from the session. A flawless entry with ten recitations gives the same
evidence increment as a flawless entry with one; `R` never multiplies evidence or half-life growth.

Each surah part's quality is applied to its covered ayat using each ayah's own history. An entry
can therefore update recently recited ayat gently while initializing previously unrecorded
ayat normally. Counts per surah cannot locate errors within that surah, so this distribution
is an explicit approximation. Uncovered ayat are untouched.

This `q` describes average correction burden across the sitting. Total mistakes and repetitions
cannot reveal the first-attempt result, the order of corrections, or delays between repetitions
inside the sitting. Automatic weighting uses time between entries; it does not recover those
missing observations.

## Session model (`session.ts`)

For each ayah, retain score `B`, half-life `H` in days, spaced evidence `E`, smoothed quality `Q`,
effective decay reference `A = assessedAt`, and actual last session time `L = lastSessionAt`.
For a legacy state without `lastSessionAt`, use its `assessedAt` as `L` for the first session.

The first session starts at `E = 0`, `H = H0`, `B = ceiling(0) × q`, and `A = L = session time`.
A flawless first observation therefore starts at 95 with a three-day half-life. Previously
declared memorization retains the long-gap baseline assumption: a flawless first observation
starts with `E = 1`, `H = H0 × exp(a)`, approximately 6.7 days.

For a later session at time `t`, compute the gap since the previous **actual** session,
`Δ = max(0, (t − L) / DAY_MS)`, using the previous half-life:

| Symbol | Formula                                                 | Default               |
| ------ | ------------------------------------------------------- | --------------------- |
| w      | `1 − exp(−Δ / τ)` — influence of this observation       | `τ = 0.25 days` (6 h) |
| g      | `1 − exp(−Δ / H)` — spaced evidence weight              |                       |
| E'     | `E + g × q`                                             |                       |
| H'     | `clamp(H × exp(a × g × q − b × w × (1−q)), Hmin, Hmax)` | `a = 0.8`, `b = 0.6`  |
| C(E')  | `100 − ceilingGap × exp(−E')`                           | `ceilingGap = 5`      |
| B'     | `B + w × (C(E') × q − B)`                               |                       |
| A'     | `A + w × (t − A)`                                       | Times in milliseconds |
| Q'     | `Q + w × (q − Q)`                                       |                       |
| L'     | `t`                                                     | Actual session time   |

Each later session increments the observation count once, independently of repetitions.
A zero gap leaves the memory state unchanged; the entry remains in history and coverage.
Constants shared with the legacy model remain `H0 = 3 days`, `Hmin = 0.25 days`,
`Hmax = 180 days`, and `densityHalf = 10` in `params.ts`. The session influence timescale is
`SESSION_INFLUENCE_TIME_MS` in `session.ts`. Defaults and this policy are versioned together.

Current strength is computed at read time:

`S(now) = B × 2^(−max(0, (now − A) / DAY_MS) / H)`

A quick correct retry cannot replace a poor observation with a full score, and quick errors
receive a small half-life penalty. Using the gap since the last raw session also limits how
much splitting a short period into many entries changes the result. A later spaced observation
has much more influence: `w` is about 63% after six hours and 98% after a day.

`assessedAt` is an effective reference in v2, not the actual last recitation timestamp. Short
retries move it only slightly, so they do not restart a full scheduling cooldown. Sustained
active logging can advance the reference and delay suggestions; after logging stops, strength
continues decaying from that reference. Actual history dates and recency remain separate.

## Scientific basis and limits

Retrieval practice can improve delayed retention, as shown for prose in
[Roediger and Karpicke (2006)](https://pubmed.ncbi.nlm.nih.gov/16507066/). Relearning conceptual
material across sessions also improved durable retention in
[Rawson and Dunlosky (2011)](https://doi.org/10.1037/a0023956). Spacing benefits depend on the
later retention interval, as demonstrated with factual material by
[Cepeda et al. (2008)](https://escholarship.org/uc/item/0kp5q19x).

These findings motivate retrieval and spaced review. They do not validate this Qur'an tracker,
its correction-count mapping, its decay formula, the maturity ceiling, or a six-hour influence
timescale. Six hours is a tunable product-policy choice, not a scientifically established
boundary between practice and independent recall. The averaging of repeated recitations and
all numerical defaults remain engineering assumptions. Synthetic tests check internal behavior;
validation needs prospective learner data and comparison against simple baselines.

**Calibration stays on the device.** Each session pairs the stored
prediction with the observed correction density, so the learner's own history can later test
and tune these defaults locally, alongside the timing fields. No calibration method is chosen
yet; any change to defaults or policy still requires a new `MODEL_VERSION`.

## Derived state (`replay.ts`, `summary.ts`)

- Replay is deterministic and order-independent; edits and backdating recompute active history.
- Coverage uses the latest action per ayah by recording time. Reciting a passage marks it
  memorized; decay never removes coverage.
- Surah strength is the word-weighted mean of `S` over assessed, memorized ayat. Unassessed
  coverage remains unknown (`null`), never zero. Bands: mastered ≥ 99.5 (full coverage only),
  strong ≥ 90, stable ≥ 75, review ≥ 55, weak below.

## Scheduling (`scheduler.ts`)

- Due when strength reaches `T = 75`, or at the learner's maximum review-cycle interval,
  whichever is first. If `B <= T`, the strength-based due reference is `A`; otherwise it is
  `A + H × log2(B/T) × DAY_MS`.
- The default review cycle is 30 days, measured from `A`. Suggestions wait until `A + 12 h`.
  For legacy assessments `A` is the actual assessment time; for sessions it is the effective
  reference above. A flawless new passage is due about a day later.
- Due ayat form contiguous candidates split at surah and page boundaries. **Consolidation**
  covers `H < 7 days` or `B <= T`; **maintenance** covers established material. Priority combines
  relative lateness `(now − due)/H` with weakness.
- Reasons are new follow-up, relearning, overdue, due, routine, and baseline (memorized but
  never assessed). The suggested session alternates consolidation and maintenance within the
  page budget, then uses remaining capacity for baseline work. All due material stays accessible.

## Historical tuning decisions — 17 Oct 2026

1. Mistakes were softened from `densityHalf = 5` to `10` and `penalty = 1.2` to `0.6`
   after synthetic v1 scenarios showed occasional slips trapping passages in near-daily review.
2. Memorization never graduates: strength determines priority, while a personal review cycle
   caps the interval. The preference defaults to 30 days, with an allowed range of 7–120.
3. Declared existing memorization uses the long-gap baseline rather than assuming it was just
   learned. The session model preserves this starting assumption.

The 18 Oct session decisions change the input definition and automatic weighting, not these
shared defaults. `npm run simulate` explores synthetic behavior; it cannot demonstrate real
learning benefits. For onboarding, a cycle of `N` days requires roughly `memorized pages / N`
pages per day to keep up. Changing released defaults or policies requires a new `MODEL_VERSION`.

## v3 — reading from the mushaf (`fouadi-strength-v3`, 31 Oct 2026; replaced by v5)

Reviews done by reading (نظرًا), not reciting from memory, are logged with an effect of their own. Input version `reading-v1` (`events.ts`): passages with how often
each was read (`recitations`), no mistakes, `prediction: null`. Edits to a reading carry
`inputVersion: 'reading-v1'` and apply only to readings; changing the method of a saved sitting is
a delete and a new log, in one save.

Reading is exposure, not retrieval: it shows nothing about how well a passage is held. So
(`reading.ts`, `replay.ts`):

- It never adds coverage (reading a passage is not holding it) and never creates a state:
  unassessed stays unknown.
- It changes no score `B`, evidence `E`, quality `Q`, half-life `H` or last recitation `L`.
- It moves the decay reference `A` a share `ρ` of the way to its time, weighted like a session
  by the time since the passage was last seen: `w = 1 − e^(−Δ/6h)`, `A' = A + ρ·w·(t − A)`.
  Ten readings in a minute count about as one. Strength never falls and never exceeds `B`.
- The state keeps `R` (`recalledAt`), the decay reference as recitations alone have moved it
  (set at the first reading, moved by each recitation like `A`), `lastReadAt` and `readings`.

A recitation after reading (`session.ts`): its influence `w` still counts from the last
recitation, but its spaced evidence `g` counts from the last exposure, reading included. A
recitation within six hours of reading earns little evidence and little half-life growth, and its
parts are marked `primed`; calibration leaves them out. The first recitation of declared ayat
just after reading them uses `g = 1 − e^(−(t − read)/H0)` instead of the long-gap baseline.

Scheduling (`scheduler.ts`): the review cycle and the 12-hour minimum gap count from `R`, and the
due time is the earliest of the strength due time (from `A`), the cycle from `R`, and
`R + (1 + λ)·H·log2(B/T)`: readings may postpone a recitation by at most `λ` of its own interval.
Reading alone therefore never keeps a passage from coming back. Never read, `R` is `A` and every
result is v2's exactly (tests check that states carry no reading fields then).

Defaults, product assumptions chosen from `npm run simulate -- --only=4,5,6,7`:
`readingRefresh ρ = 0.3` (replaced in v4, below), `readingPostponeShare λ = 0.5`. On the 31 Oct run: daily reading of
juz 30 kept the longest gap between recitations under the 30-day cycle (29 days at day 110); a weak
passage read daily held at about 27 instead of decaying, and stayed due; ten readings in an hour
equalled one; and reading ten minutes before every recitation kept the half-life at 3 days, so such
a passage keeps coming back every two days (the recitation tests little after a reading).

Where readings count in the app: the streak, History, the surah sheet and its curve (a hollow
square), and a line under today's portion. Not in the portion, the weekly volume, the pace or the
stumbles, which are about recitation from memory.

## v4 — a reading weight each surah earns (`fouadi-strength-v4`, 14 Nov 2026; replaced by v5)

A lower refresh, raised where it is earned: from 0.15 up to 0.3, by how well the surah holds at the
next review. So `ρ` belongs to the surah (`replay.ts`, `readingWeights`; `reading.ts`):

- Every surah starts at `readingRefreshMin = 0.15`. A reading refreshes as in v3 with its surah's
  current `ρ`.
- A recitation (a session or an assessment, not practice) **tests** a surah when it recites ayat
  that were read since they were last recited, at least six hours after that reading (sooner, it
  shows only that the reading is fresh: the `primed` rule of v3), and that already had a state.
- After a tested recitation of quality `q`, the surah's `ρ` moves a share
  `readingWeightRate κ = 0.5` of the way to a target: `0.15` at or below the floor quality
  `readingWeightFloor = 0.75` (the due threshold as a quality), `readingRefreshMax = 0.3` for a
  flawless recitation, linear between. `ρ' = ρ + κ·(target − ρ)`; it stays within 0.15–0.3.
- Replay applies this in recitation order, so the weight a reading uses is the one its surah had
  earned before it; edits and deletions recompute it.

Examples (al-Mulk, 333 words): a flawless recitation after reading takes `ρ` from 0.15 to 0.225,
another to about 0.26, towards 0.3. One with 30 mistakes (q ≈ 0.54) takes it halfway back to 0.15.
A history without readings is v3's exactly. The bounds, rate and floor are product assumptions.

## v5 — reading has no effect on memory (`fouadi-strength-v5`, 20 Nov 2026)

Reading from the mushaf (نظرًا) is reading, not a review of memorization, exactly as the Mushaf's own
detected reading is, and an effect of its own complicated the engine for little. So v3's refresh, v4's
per-surah weight, the postponement λ and the rule that a recitation straight after reading tests
memory less are all gone (`reading.ts` deleted; `replay.ts`, `session.ts`, `scheduler.ts`,
`model.ts`, `params.ts`, `calibration.ts`).

- A reading is still a `review.logged` event (`reading-v1`), validated, edited and deleted as
  before. Replay keeps it in `reviews` for the history, totals, the khatma and goals, with no
  quality and `before`/`after` null.
- It never reaches an ayah's memory state: never a refresh, never a later due time, never a
  lighter recitation after it. A history with readings replays to the same states, strengths and
  schedule as the same history without them (`readingReplay.test.ts`).
- Past readings stay in the log and are simply recomputed; nothing is migrated. Surahs a reader
  kept going by reading may come due sooner than under v4.
- Outside the engine, readings no longer fill the daily wird or keep the streak; both are for
  memorization and its review only.
