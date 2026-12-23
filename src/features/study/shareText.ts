// What «مشاركة» sends: an ayah in its brackets with its reference, its meaning with
// the reference and who the meaning is from, or both. The texts are quoted whole,
// as their sources give them. Pure.

export type ShareChoice = 'ayah' | 'meaning' | 'both';

export interface SharedAyah {
  /** The ayah as the KFGQPC Hafs font writes it, without its number. */
  readonly text: string;
  /** e.g. «البقرة، آية ٣». */
  readonly reference: string;
}

export interface SharedMeaning {
  readonly text: string;
  /** The book or translator, e.g. "Saheeh International". */
  readonly credit: string;
}

export function shareText(
  choice: ShareChoice,
  ayah: SharedAyah,
  meaning: SharedMeaning | null,
): string {
  const quoted = `﴿${ayah.text}﴾ [${ayah.reference}]`;
  if (!meaning || choice === 'ayah') return quoted;
  if (choice === 'meaning') return `${meaning.text}\n[${ayah.reference}] — ${meaning.credit}`;
  return `${quoted}\n\n${meaning.text}\n— ${meaning.credit}`;
}
