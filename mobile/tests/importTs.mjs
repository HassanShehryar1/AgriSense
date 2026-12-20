// Loads a TypeScript file in plain Node for the tests, using the TypeScript
// compiler the app already has (devDependency). Works on any Node version,
// including Node builds without built-in TypeScript support (e.g. Ubuntu's).
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import ts from 'typescript';

const outDir = mkdtempSync(join(tmpdir(), 'agrisense-tests-'));

/** importTs('../src/utils/yieldCalc.ts') -> the module's exports */
export async function importTs(relativePath) {
  const source = fileURLToPath(new URL(relativePath, import.meta.url));
  const { outputText } = ts.transpileModule(readFileSync(source, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
    fileName: source,
  });
  const out = join(outDir, `${source.split(/[\\/]/).pop()}.mjs`);
  writeFileSync(out, outputText);
  return import(pathToFileURL(out).href);
}
