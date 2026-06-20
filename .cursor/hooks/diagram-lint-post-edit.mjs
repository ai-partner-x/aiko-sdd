#!/usr/bin/env node
/**
 * Cursor postToolUse hook: 编辑 .md/.mdx 后 lint PlantUML / Mermaid，注入纠正上下文。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const AIKO_ENTRY = path.join(ROOT, 'tools/openspec-aiko/dist/aiko/index.js');

function readStdin() {
  return new Promise<string>((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', chunk => { data += chunk; });
    process.stdin.on('end', () => resolve(data));
  });
}

function extractEditedPath(input) {
  const candidates = [
    input.tool_input?.file_path,
    input.tool_input?.path,
    input.file_path,
    input.path,
    input.toolInput?.filePath,
    input.toolInput?.path,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.length > 0) {
      return c;
    }
  }
  return null;
}

async function main() {
  const raw = await readStdin();
  let input = {};
  try {
    input = raw ? JSON.parse(raw) : {};
  } catch {
    process.exit(0);
  }

  const toolName = input.tool_name ?? input.toolName ?? '';
  if (!/Write|StrReplace|Edit|ApplyPatch/i.test(String(toolName))) {
    process.exit(0);
  }

  const edited = extractEditedPath(input);
  if (!edited || !/\.mdx?$/i.test(edited)) {
    process.exit(0);
  }

  const absPath = path.isAbsolute(edited) ? edited : path.join(ROOT, edited);
  if (!fs.existsSync(absPath)) {
    process.exit(0);
  }

  if (!fs.existsSync(AIKO_ENTRY)) {
    process.stderr.write('[diagram-lint-hook] openspec-aiko 未编译，跳过 diagram lint。\n');
    process.exit(0);
  }

  let aiko;
  try {
    aiko = await import(pathToFileURL(AIKO_ENTRY).href);
  } catch {
    process.exit(0);
  }

  const result = aiko.lintDiagramFieldsInFile(absPath, ROOT);
  if (result.issues.length === 0) {
    process.exit(0);
  }

  const report = aiko.formatFileDiagramLintReport(result);
  const payload = {
    additional_context: [
      '【Diagram Lint】刚写入的文件含 PlantUML / Mermaid 语法问题，必须在继续前修正:',
      report,
      '',
      '修正后重跑: node scripts/lint-diagram-fields.mjs ' + path.relative(ROOT, absPath),
    ].join('\n'),
  };
  process.stdout.write(JSON.stringify(payload));
  process.exit(0);
}

main().catch(() => process.exit(0));
