import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';

fs.mkdirSync(path.resolve('api'), { recursive: true });

await build({
  entryPoints: ['vercel-handler.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  packages: 'external',
  sourcemap: false,
  logLevel: 'info',
  outfile: 'api/index.mjs',
});
