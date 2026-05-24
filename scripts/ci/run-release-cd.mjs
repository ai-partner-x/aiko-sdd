#!/usr/bin/env node
/**
 * 通用 CD：main / tag 发布后执行 release gates + 归档 + 产物打包。
 *
 *   node scripts/ci/run-release-cd.mjs
 *   node scripts/ci/run-release-cd.mjs --dry-run
 *
 * 环境变量:
 *   AIKO_CD_ARCHIVE=1        真归档（默认 dry-run）
 *   AIKO_CD_NPM_PUBLISH=1    npm publish（需 NPM_TOKEN）
 *   AIKO_DRY_RUN_ARCHIVE     CD 未开 archive 时默认 1
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  loadAikoConfig,
  readChangeMeta,
} from '../lib/workflow-gate-runner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

/** @typedef {{ globalGates: string[], groupGates: string[], groups: string[], skipped: string[] }} ReleaseCdPlan */

/**
 * @param {Record<string, { merges?: Record<string, string[]> }>} gitPaths
 * @param {string} gitPathName
 */
export function resolveMergeEdgeToMain(gitPaths, gitPathName) {
  const gitPath = gitPaths?.[gitPathName];
  if (!gitPath?.merges) {
    throw new Error(`未知 gitPath: ${gitPathName}`);
  }
  for (const edge of ['release→main', 'hotfix→main', 'feature→main', 'develop→main']) {
    if (Array.isArray(gitPath.merges[edge])) {
      return { name: edge, gates: gitPath.merges[edge] };
    }
  }
  throw new Error(`gitPaths.${gitPathName} 无指向 main 的 merge 边`);
}

/**
 * @param {string} projectRoot
 */
export function listReadyArchiveGroups(projectRoot = ROOT) {
  /** @type {Map<string, { name: string, status: string }[]>} */
  const byGroup = new Map();
  const changesDir = path.join(projectRoot, 'openspec/changes');
  if (!fs.existsSync(changesDir)) return [];

  for (const name of fs.readdirSync(changesDir)) {
    if (name === 'archive' || name.startsWith('.')) continue;
    const dir = path.join(changesDir, name);
    if (!fs.statSync(dir).isDirectory()) continue;
    const meta = readChangeMeta(dir);
    if (!meta) continue;
    const group = typeof meta.group === 'string' ? meta.group : name;
    if (!byGroup.has(group)) byGroup.set(group, []);
    byGroup.get(group).push({
      name,
      status: typeof meta.status === 'string' ? meta.status : 'draft',
    });
  }

  /** @type {string[]} */
  const ready = [];
  for (const [group, packages] of byGroup) {
    if (packages.length === 0) continue;
    const allReady = packages.every((p) =>
      ['ready-to-archive', 'archived', 'archiving', 'approved'].includes(p.status)
    );
    if (allReady) ready.push(group);
  }
  return ready.sort();
}

/**
 * @param {string} [projectRoot]
 * @returns {ReleaseCdPlan}
 */
export function planReleaseCd(projectRoot = ROOT) {
  const aiko = loadAikoConfig(projectRoot);
  const gitPathName = aiko.project?.defaultGitPath ?? 'saas-trunk';
  const cd = aiko.cd ?? {};
  /** @type {string[]} */
  const skipped = [];

  let globalGates = Array.isArray(cd.gates) ? [...cd.gates] : [];
  let groupGates = Array.isArray(cd.groupGates) ? [...cd.groupGates] : [];

  if (globalGates.length === 0 && groupGates.length === 0) {
    try {
      const edge = resolveMergeEdgeToMain(aiko.gitPaths ?? {}, gitPathName);
      const perGroup = new Set(['archive-group', 'pre-archive', 'bundle']);
      globalGates = edge.gates.filter((g) => !perGroup.has(g));
      groupGates = edge.gates.filter((g) => perGroup.has(g));
      skipped.push(`gates 自 gitPaths.${gitPathName} ${edge.name} 推导`);
    } catch (err) {
      skipped.push(String(err instanceof Error ? err.message : err));
      globalGates = ['release', 'integration'];
    }
  }

  const groups = listReadyArchiveGroups(projectRoot);
  if (groupGates.length > 0 && groups.length === 0) {
    skipped.push('无 ready-to-archive group，跳过 groupGates');
  }

  return { globalGates, groupGates, groups, skipped };
}

/**
 * @param {string[]} argv
 * @param {string} projectRoot
 */
function runMergeGate(argv, projectRoot) {
  const script = path.join(projectRoot, 'scripts/aiko-merge-gate.sh');
  const res = spawnSync('bash', [script, ...argv], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

/**
 * @param {string} src
 * @param {string} dest
 */
function copyDir(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
}

/**
 * @param {string} projectRoot
 */
export function buildReleaseArtifacts(projectRoot = ROOT) {
  const aiko = loadAikoConfig(projectRoot);
  const cd = aiko.cd ?? {};
  const publicDir = path.join(projectRoot, 'public');
  const releaseDir = path.join(projectRoot, 'dist/release');
  fs.mkdirSync(publicDir, { recursive: true });
  fs.mkdirSync(releaseDir, { recursive: true });

  const demos = aiko.demos ?? {};
  /** @type {string[]} */
  const reportLinks = [];

  for (const demoKey of Object.keys(demos)) {
    const reportSrc = path.join(
      projectRoot,
      'examples',
      demoKey,
      'artifacts/playwright-report'
    );
    if (fs.existsSync(reportSrc)) {
      const dest = path.join(publicDir, 'e2e', demoKey);
      copyDir(reportSrc, dest);
      reportLinks.push(`<li><a href="e2e/${demoKey}/index.html">${demoKey}</a></li>`);
    }
  }

  const npmPackDir = cd.npmPack ?? 'tools/openspec-aiko';
  const packCwd = path.join(projectRoot, npmPackDir);
  if (fs.existsSync(path.join(packCwd, 'package.json'))) {
    const res = spawnSync(
      'npm',
      ['pack', '--pack-destination', releaseDir],
      { cwd: packCwd, stdio: 'inherit' }
    );
    if (res.status !== 0) {
      throw new Error(`npm pack failed in ${npmPackDir}`);
    }
  }

  const tarball = fs.readdirSync(releaseDir).find((f) => f.endsWith('.tgz'));
  const indexHtml = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>Aiko SDD Release</title></head>
<body><h1>Aiko SDD CD Artifacts</h1>
<h2>E2E Reports</h2><ul>${reportLinks.join('\n') || '<li>(none)</li>'}</ul>
${tarball ? `<h2>NPM</h2><p><code>${tarball}</code> in dist/release/</p>` : ''}
</body></html>`;
  fs.writeFileSync(path.join(publicDir, 'index.html'), indexHtml);
}

/**
 * @param {string} projectRoot
 */
function publishNpmIfConfigured(projectRoot) {
  if (process.env.AIKO_CD_NPM_PUBLISH !== '1') {
    console.log('[release-cd] skip npm publish (AIKO_CD_NPM_PUBLISH!=1)');
    return;
  }
  if (!process.env.NPM_TOKEN) {
    console.warn('[release-cd] skip npm publish: NPM_TOKEN not set');
    return;
  }
  const aiko = loadAikoConfig(projectRoot);
  const npmPackDir = aiko.cd?.npmPack ?? 'tools/openspec-aiko';
  const res = spawnSync('npm', ['publish', '--access', 'public'], {
    cwd: path.join(projectRoot, npmPackDir),
    stdio: 'inherit',
    env: { ...process.env, NPM_CONFIG_PROvenance: 'false' },
  });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

/**
 * @param {ReleaseCdPlan} plan
 * @param {string} projectRoot
 */
function executePlan(plan, projectRoot) {
  const archiveEnabled = process.env.AIKO_CD_ARCHIVE === '1';
  process.env.AIKO_DRY_RUN_ARCHIVE = archiveEnabled ? '0' : '1';

  for (const gate of plan.globalGates) {
    runMergeGate(['--gates', gate], projectRoot);
  }

  if (plan.groupGates.length > 0 && plan.groups.length > 0) {
    for (const group of plan.groups) {
      for (const gate of plan.groupGates) {
        runMergeGate(['--gates', gate, '--group', group], projectRoot);
      }
    }
  }

  buildReleaseArtifacts(projectRoot);
  publishNpmIfConfigured(projectRoot);
}

function printPlan(plan) {
  console.log('[release-cd] plan:');
  console.log(`  globalGates: ${plan.globalGates.join(' → ') || '(none)'}`);
  console.log(`  groupGates: ${plan.groupGates.join(' → ') || '(none)'}`);
  console.log(`  groups: ${plan.groups.join(', ') || '(none)'}`);
  for (const s of plan.skipped) console.log(`  note: ${s}`);
  console.log(`  archive: ${process.env.AIKO_CD_ARCHIVE === '1' ? 'REAL' : 'dry-run'}`);
}

async function main(argv) {
  const dryRun = argv.includes('--dry-run');
  const projectRoot = ROOT;

  if (!fs.existsSync(path.join(projectRoot, 'openspec/config.yaml'))) {
    console.error('[release-cd] openspec/config.yaml 不存在');
    process.exit(2);
  }

  const plan = planReleaseCd(projectRoot);
  printPlan(plan);

  if (dryRun) {
    console.log('[release-cd] dry-run — 不执行 CD');
    return;
  }

  executePlan(plan, projectRoot);
  console.log('\n[release-cd] ALL PASSED');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err);
    process.exit(2);
  });
}
