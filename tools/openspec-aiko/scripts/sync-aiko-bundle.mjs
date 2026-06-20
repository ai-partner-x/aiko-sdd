#!/usr/bin/env node
/**
 * 构建前同步 Aiko 消费者资产到 CLI 包：
 * - openspec/schemas（四套 lane + entities）
 * - runtime/openspec/workflow-vocabulary.yaml
 * - runtime/scripts（pipeline / workflow gate）
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(PKG_ROOT, '../..');

const SCHEMA_SRC = path.join(REPO_ROOT, 'openspec/schemas');
const SCHEMA_DST = path.join(PKG_ROOT, 'schemas');
const RUNTIME_ROOT = path.join(PKG_ROOT, 'runtime');
const RUNTIME_OPENSPEC = path.join(RUNTIME_ROOT, 'openspec');
const RUNTIME_SCRIPTS = path.join(RUNTIME_ROOT, 'scripts');

const REPO_SCRIPT_FILES = [
  ['scripts/lib/aiko-paths.mjs', 'scripts/lib/aiko-paths.mjs'],
  ['scripts/lib/demo-e2e-registry.mjs', 'scripts/lib/demo-e2e-registry.mjs'],
  ['scripts/lib/workflow-gate-runner.mjs', 'scripts/lib/workflow-gate-runner.mjs'],
  ['scripts/lib/workflow-atom-registry.mjs', 'scripts/lib/workflow-atom-registry.mjs'],
  ['scripts/pipeline/pipeline.mjs', 'scripts/pipeline/pipeline.mjs'],
  ['scripts/pipeline/init-pipeline.sh', 'scripts/pipeline/init-pipeline.sh'],
  ['scripts/pipeline/advance-node.sh', 'scripts/pipeline/advance-node.sh'],
  ['scripts/pipeline/pipeline-status.sh', 'scripts/pipeline/pipeline-status.sh'],
  ['scripts/pipeline/check-pipeline-gate.sh', 'scripts/pipeline/check-pipeline-gate.sh'],
  ['scripts/ci/demo-e2e.template.sh', 'scripts/ci/demo-e2e.template.sh'],
];

function copyDir(src, dst) {
  if (!fs.existsSync(src)) {
    throw new Error(`sync-aiko-bundle: 源目录不存在 ${src}`);
  }
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(from, to);
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

function copyFile(src, dst) {
  if (!fs.existsSync(src)) {
    throw new Error(`sync-aiko-bundle: 源文件不存在 ${src}`);
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function main() {
  if (!fs.existsSync(SCHEMA_SRC)) {
    console.warn(`[sync-aiko-bundle] 跳过 schemas（非 aiko-sdd monorepo）: ${SCHEMA_SRC}`);
  } else {
    if (fs.existsSync(SCHEMA_DST)) {
      fs.rmSync(SCHEMA_DST, { recursive: true, force: true });
    }
    copyDir(SCHEMA_SRC, SCHEMA_DST);
    console.log(`[sync-aiko-bundle] schemas → ${SCHEMA_DST}`);
  }

  const vocabSrc = path.join(REPO_ROOT, 'openspec/workflow-vocabulary.yaml');
  if (fs.existsSync(vocabSrc)) {
    copyFile(vocabSrc, path.join(RUNTIME_OPENSPEC, 'workflow-vocabulary.yaml'));
    console.log('[sync-aiko-bundle] workflow-vocabulary.yaml');
  }

  fs.mkdirSync(RUNTIME_SCRIPTS, { recursive: true });
  for (const [relSrc, relDst] of REPO_SCRIPT_FILES) {
    const src = path.join(REPO_ROOT, relSrc);
    const dst = path.join(RUNTIME_ROOT, relDst);
    if (!fs.existsSync(src)) {
      throw new Error(`sync-aiko-bundle: 缺少 ${src}`);
    }
    copyFile(src, dst);
  }
  console.log(`[sync-aiko-bundle] runtime/scripts (${REPO_SCRIPT_FILES.length} files)`);

  const templateSrc = path.join(PKG_ROOT, 'src/aiko/templates');
  const templateDst = path.join(RUNTIME_ROOT, 'templates');
  if (fs.existsSync(templateSrc)) {
    if (fs.existsSync(templateDst)) {
      fs.rmSync(templateDst, { recursive: true, force: true });
    }
    copyDir(templateSrc, templateDst);
    console.log('[sync-aiko-bundle] runtime/templates');
  }
}

main();
