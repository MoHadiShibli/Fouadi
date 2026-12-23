// A control drawn smaller than a finger takes touches past its edges (`target.min` in tokens.ts).
// Read from the code, since nothing drawn shows it.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import ts from 'typescript';
import { expect, it } from 'vitest';

import { layout, space, target } from './tokens';

const PRESSABLE = new Set(['Tap', 'Pressable', 'AnimatedPressable']);

/** What an expression comes to; undefined when it needs more than the tokens. */
function valueOf(expression: string): unknown {
  try {
    return new Function('space', 'layout', 'target', `return (${expression})`)(
      space,
      layout,
      target,
    );
  } catch {
    return undefined;
  }
}

/** The controls in `file` with a size of their own that a finger can miss. */
function tooSmall(file: string): string[] {
  const code = readFileSync(join('src', file), 'utf8');
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const styles = new Map<string, Record<string, unknown>>();
  const found: string[] = [];
  const walk = (node: ts.Node, visit: (node: ts.Node) => void): void => {
    visit(node);
    node.forEachChild((child) => walk(child, visit));
  };
  walk(source, (node) => {
    if (!ts.isPropertyAssignment(node) || !ts.isObjectLiteralExpression(node.initializer)) return;
    const sizes = node.initializer.properties
      .filter(ts.isPropertyAssignment)
      .map((size) => [size.name.getText(), valueOf(size.initializer.getText())] as const);
    styles.set(node.name.getText(), Object.fromEntries(sizes));
  });
  walk(source, (node) => {
    if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return;
    if (!PRESSABLE.has(node.tagName.getText())) return;
    const props = new Map(
      node.attributes.properties
        .filter(ts.isJsxAttribute)
        .map((prop) => [prop.name.getText(), prop.initializer?.getText().slice(1, -1) ?? '']),
    );
    const slop = valueOf(props.get('hitSlop') ?? '0');
    const past = (edge: string) =>
      typeof slop === 'number' ? slop : ((slop as Record<string, number>)?.[edge] ?? 0);
    const worn = [...(props.get('style') ?? '').matchAll(/styles\.(\w+)/g)].map(
      (match) => styles.get(match[1]!) ?? {},
    );
    for (const [names, from, to] of [
      [['minHeight', 'height'], 'top', 'bottom'],
      [['minWidth', 'width'], 'left', 'right'],
    ] as const) {
      const sizes = worn
        .flatMap((style) => names.map((name) => style[name]))
        .filter((size) => typeof size === 'number');
      if (sizes.length === 0) continue;
      const reach = Math.min(...sizes) + past(from) + past(to);
      const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      if (reach < target.min) found.push(`${file}:${line} ${names[1]} ${reach}`);
    }
  });
  return found;
}

it('every control with a size of its own can be pressed across 48 points', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => file.endsWith('.tsx'));
  expect(files.length).toBeGreaterThan(100);
  expect(files.flatMap(tooSmall)).toEqual([]);
});
