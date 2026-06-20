#!/usr/bin/env node
/**
 * PostToolUse hook: lint PlantUML / Mermaid in edited .md/.mdx
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { emitHookContext, readStdin } from './lib/hook-output.mjs';
import { findProjectRootFromFile, resolveAikoEntry } from './lib/project-root.mjs';

function extractEditedPath(input) {
  const toolInput = input.tool_input ?? input.toolInput ?? {};
  const candidates = [
    toolInput.file_path,
    toolInput.path,
    toolInput.filePath,
    toolInput.notebook_path,
    input.file_path,
    input.path,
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

  const toolName = String(input.tool_name ?? input.toolName ?? '');
  if (!/Write|Edit|MultiEdit|StrReplace|ApplyPatch|NotebookEdit/i.test(toolName)) {
    process.exit(0);
  }

  const edited = extractEditedPath(input);
  if (!edited || !/\.mdx?$/i.test(edited)) {
    process.exit(0);
  }

  const absPath = path.isAbsolute(edited) ? edited : path.resolve(process.cwd(), edited);
  if (!fs.existsSync(absPath)) {
    process.exit(0);
  }

  const projectRoot = findProjectRootFromFile(absPath);
  if (!projectRoot) {
    process.stderr.write('[aiko-openspec] 未找到 OpenSpec 项目根，跳过 diagram lint。\n');
    process.exit(0);
  }

  const aikoEntry = resolveAikoEntry(projectRoot);
  if (!aikoEntry) {
    process.stderr.write(
      '[aiko-openspec] 未找到 OpenSpec Aiko CLI（设置 AIKO_OPENSPEC_PACKAGE_ROOT 或 vendor tools/openspec-aiko），跳过 diagram lint。\n'
    );
    process.exit(0);
  }

  let aiko;
  try {
    aiko = await import(pathToFileURL(aikoEntry).href);
  } catch {
    process.stderr.write('[aiko-openspec] openspec-aiko 未编译，跳过 diagram lint。\n');
    process.exit(0);
  }

  const result = aiko.lintDiagramFieldsInFile(absPath, projectRoot);
  if (!result.issues?.length) {
    process.exit(0);
  }

  const report = aiko.formatFileDiagramLintReport(result);
  const rel = path.relative(projectRoot, absPath).split(path.sep).join('/');
  const message = [
    '【Diagram Lint】刚写入的文件含 PlantUML / Mermaid 语法问题，必须在继续前修正:',
    report,
    '',
    `修正后重跑: node scripts/lint-diagram-fields.mjs ${rel}`,
    '或 ./scripts/aiko-validate.sh 做全量校验。',
  ].join('\n');

  emitHookContext('PostToolUse', message);
}

main().catch(() => process.exit(0));
