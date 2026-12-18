import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export async function buildStarter(outDir) {
  const [template, license, bundle] = await Promise.all([
    readFile(new URL('./starter.html', import.meta.url), 'utf8'),
    readFile(new URL('../LICENSE', import.meta.resolve('three')), 'utf8'),
    build({
      entryPoints: [fileURLToPath(new URL('./room.js', import.meta.url))],
      bundle: true,
      format: 'iife',
      minify: true,
      target: 'es2022',
      write: false,
    }),
  ]);

  const runtime = `/*! Three.js\n${license}\n*/\n${bundle.outputFiles[0].text}`
    .replace(/<\/script/gi, '<\\/script');
  const html = template.replace('/* INLINE_ROOM_RUNTIME */', () => runtime);
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'listelusk-starter.html'), html);
}
