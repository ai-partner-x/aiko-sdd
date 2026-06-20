#!/usr/bin/env node
/**
 * 扫描 .md/.mdx 中 PlantUML / Mermaid 字段与 fenced 块。
 * 用法: node scripts/lint-diagram-fields.mjs <file> [--json]
 */

import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const aikoEntry = path.join(ROOT, 'tools/openspec-aiko/dist/aiko/index.js');

const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const fileArg = args.find(a => !a.startsWith('--'));

if (!fileArg) {
  console.error('用法: node scripts/lint-diagram-fields.mjs <file.mdx> [--json]');
  process.exit(2);
}

const absPath = path.isAbsolute(fileArg) ? fileArg : path.resolve(process.cwd(), fileArg);

let aiko;
try {
  aiko = await import(pathToFileURL(aikoEntry).href);
} catch (err) {
  console.error('[diagram-lint] 请先编译 openspec-aiko: cd tools/openspec-aiko && npm run build');
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

const result = aiko.lintDiagramFieldsInFile(absPath, ROOT);

if (jsonMode) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.issues.length > 0 ? 1 : 0);
}

if (result.issues.length === 0) {
  process.exit(0);
}

console.error(aiko.formatFileDiagramLintReport(result));
process.exit(1);
