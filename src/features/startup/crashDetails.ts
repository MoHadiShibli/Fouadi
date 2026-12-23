// What the crash screen copies for a tester to send: the app and Android versions, the error and
// the first frames of where it was thrown. Never anything the learner wrote.

/** Frames of the stack kept: enough to find the place, short enough to paste. */
const FRAMES = 20;

export function crashDetails(
  error: unknown,
  versions: { readonly app: string; readonly android: string | number },
): string {
  const header = `Fouadi ${versions.app}, Android ${versions.android}`;
  if (!(error instanceof Error)) return `${header}\n${String(error)}`;
  const frames = (error.stack ?? '')
    .split('\n')
    .filter((line) => line.trimStart().startsWith('at '))
    .slice(0, FRAMES);
  return [header, `${error.name}: ${error.message}`, ...frames].join('\n');
}
