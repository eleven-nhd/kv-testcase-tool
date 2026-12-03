import { build } from 'esbuild';

// TypeScript là CommonJS nên bản ESM cần khai lại require, __filename, __dirname.
const banner = [
  "import { createRequire as __createRequire } from 'node:module';",
  "import { fileURLToPath as __toPath } from 'node:url';",
  "import { dirname as __toDir } from 'node:path';",
  'const require = __createRequire(import.meta.url);',
  'const __filename = __toPath(import.meta.url);',
  'const __dirname = __toDir(__filename);',
].join('\n');

await build({
  entryPoints: ['src/cli.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  outfile: 'qc.mjs',
  minify: true,
  banner: { js: banner },
  logLevel: 'info',
});
