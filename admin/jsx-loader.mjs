import { transformSync } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export async function load(url, context, nextLoad) {
  if (!url.endsWith('.jsx')) return nextLoad(url, context);
  const filename = fileURLToPath(url);
  const source = await readFile(filename, 'utf8');
  const result = transformSync(source, {
    loader: 'jsx',
    jsx: 'automatic',
    format: 'esm',
    sourcefile: filename,
  });
  return { format: 'module', source: result.code, shortCircuit: true };
}
