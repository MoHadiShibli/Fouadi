// node topng.cjs in.svg out.png [width]  (run from the project, for @resvg/resvg-js)
const { readFileSync, writeFileSync } = require('node:fs');
const { Resvg } = require(require.resolve('@resvg/resvg-js', { paths: [process.cwd()] }));
const [, , input, output, width] = process.argv;
const resvg = new Resvg(
  readFileSync(input, 'utf8'),
  width ? { fitTo: { mode: 'width', value: Number(width) } } : {},
);
writeFileSync(output, resvg.render().asPng());
