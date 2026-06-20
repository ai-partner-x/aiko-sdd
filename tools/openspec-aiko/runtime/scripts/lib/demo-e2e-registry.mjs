/**
 * Demo E2E 脚本注册表 — 单源读取 openspec/config.yaml#aiko.demos。
 *
 * pipeline.mjs 与 workflow-gate-runner.mjs 共用，避免硬编码 drift。
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { resolveOpenspecPackageRoot } from './aiko-paths.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function yamlRequireFor(projectRoot) {
  const pkg =
    resolveOpenspecPackageRoot(projectRoot) ??
    path.join(projectRoot, 'tools/openspec-aiko');
  const requireYaml = createRequire(path.join(pkg, 'package.json'));
  return requireYaml('yaml');
}

/**
 * @param {string} projectRoot
 * @returns {Record<string, { e2e?: string, unit?: string }>}
 */
export function loadDemosFromConfig(projectRoot) {
  const configPath = path.join(projectRoot, 'openspec/config.yaml');
  if (!fs.existsSync(configPath)) return {};
  const { parse: parseYaml } = yamlRequireFor(projectRoot);
  const raw = parseYaml(fs.readFileSync(configPath, 'utf8'));
  return raw?.aiko?.demos ?? {};
}

/**
 * @param {string} projectRoot
 * @param {string | undefined} demoKey
 * @returns {string | null} 相对 projectRoot 的 e2e 脚本路径
 */
export function resolveDemoE2eScript(projectRoot, demoKey) {
  if (!demoKey) return null;
  const rel = loadDemosFromConfig(projectRoot)[demoKey]?.e2e;
  if (!rel || typeof rel !== 'string') return null;
  const abs = path.join(projectRoot, rel);
  if (!fs.existsSync(abs)) return null;
  return rel;
}

/**
 * @param {string} projectRoot
 * @param {{ skipDemo?: string }} [opts]
 * @returns {string[]}
 */
export function listRegisteredDemoE2eScripts(projectRoot, opts = {}) {
  const demos = loadDemosFromConfig(projectRoot);
  /** @type {string[]} */
  const scripts = [];
  const seen = new Set();
  for (const key of Object.keys(demos)) {
    if (opts.skipDemo && key === opts.skipDemo) continue;
    const rel = demos[key]?.e2e;
    if (!rel || seen.has(rel)) continue;
    const abs = path.join(projectRoot, rel);
    if (!fs.existsSync(abs)) continue;
    seen.add(rel);
    scripts.push(rel);
  }
  return scripts;
}
