// A native sheet closes only when dragged down from its top strip: the grab bar and the title row.
// react-native-screens makes the whole sheet draggable on Android and has no option for this, so on
// each touch-down the sheet is made draggable only if the touch starts in its top 56 dp; a drag
// lower down is the content's (a wheel, a list). A tap outside the sheet and Back still close it.

const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');

const root = resolve(dirname(process.argv[1]), '..');
const directory = resolve(root, 'node_modules/react-native-screens');
const file = resolve(
  directory,
  'android/src/main/java/com/swmansion/rnscreens/stack/views/ScreensCoordinatorLayout.kt',
);
const ORIGINAL_SHA256 = '5dc4c64bdebedb3de9a705d2914244bb25b0e21a0281e39892bbc67d2ecfa104';
const importAnchor = 'import android.view.WindowInsets\n';
const methodAnchor =
  '    override fun onApplyWindowInsets(insets: WindowInsets?): WindowInsets = super.onApplyWindowInsets(insets)\n';

const importLine = 'import android.view.MotionEvent\n';
const method = `
    // Fouadi: a sheet is dragged closed only from its top strip (its grab bar and title row).
    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
            val sheet = fragment.screen
            if (sheet.usesFormSheetPresentation()) {
                val strip = 56f * resources.displayMetrics.density
                sheet.sheetBehavior?.isDraggable = ev.y >= sheet.top && ev.y <= sheet.top + strip
            }
        }
        return super.onInterceptTouchEvent(ev)
    }
`;
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

function main() {
  const version = JSON.parse(readFileSync(resolve(directory, 'package.json'), 'utf8')).version;
  // Reviewed for 4.31.0 (22 Dec 2026): ScreensCoordinatorLayout.kt is unchanged from 4.30.0, and
  // Screen.sheetBehavior and usesFormSheetPresentation() are still there. Its sheets now also stop a
  // drag that began on a scrolled list at the list's top, which leaves isDraggable alone.
  if (version !== '4.31.0')
    throw new Error('Review the sheet drag patch for this react-native-screens version.');
  const source = readFileSync(file, 'utf8');
  const restored = source.replace(importLine, '').replace(method, '');
  if (sha256(restored) !== ORIGINAL_SHA256)
    throw new Error('Unknown ScreensCoordinatorLayout; inspect before applying the local patch.');
  const patched = restored
    .replace(importAnchor, importLine + importAnchor)
    .replace(methodAnchor, methodAnchor + method);
  if (process.argv.includes('--check')) {
    if (source !== patched)
      throw new Error('The sheet drag patch is missing. Run npm install before building.');
  } else if (source !== patched) writeFileSync(file, patched);
  console.log('react-native-screens sheet drag from the top: ready');
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
