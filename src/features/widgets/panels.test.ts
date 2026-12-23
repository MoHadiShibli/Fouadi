// The widget library calls each widget as a plain function, outside React's render, so a widget may
// hold no hooks. The React Compiler would add a memo-cache hook to WirdWidget and ReviewsWidget,
// and the system would then show them as empty boxes: panels.tsx opts out with "use no memo". This
// runs the compiler as the app's build does and checks it leaves them alone.

import { createRequire } from 'node:module';

import { describe, expect, it } from 'vitest';

// Babel ships no types; the one call used is typed here.
const babel = createRequire(import.meta.url)('@babel/core') as {
  transformFileSync: (file: string, options: object) => { code?: string } | null;
};

describe('home-screen widget panels', () => {
  it('are left as plain functions by the React Compiler', () => {
    const result = babel.transformFileSync('src/features/widgets/panels.tsx', {
      babelrc: false,
      configFile: false,
      presets: [['@babel/preset-typescript', { isTSX: true, allExtensions: true }]],
      plugins: [['babel-plugin-react-compiler', { target: '19' }], '@babel/plugin-syntax-jsx'],
    });
    expect(result?.code).not.toContain('react/compiler-runtime');
    // Compiling the whole file takes seconds on a busy machine.
  }, 60_000);
});
