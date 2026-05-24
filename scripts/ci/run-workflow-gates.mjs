#!/usr/bin/env node
/**
 * GitLab / 通用 CI：按 MR 变更 + openspec/config.yaml 自动规划并执行 workflow gates。
 *
 * 不 per-feature 写 job；工程级入口，功能目标由 diff + aiko.demos + change 元数据推导。
 *
 *   node scripts/ci/run-workflow-gates.mjs
 *   node scripts/ci/run-workflow-gates.mjs --dry-run
 *
 * 环境变量（可选）:
 *   AIKO_MERGE_EDGE     默认 feature→main
 *   AIKO_DRY_RUN_ARCHIVE  默认 1
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAikoConfig, readChangeMeta } from '../lib/workflow-gate-runner.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

/** @typedef {{ kind: 'merge', change: string, group?: string, mergeEdge: string, gitPath?: string }} MergeTarget */
/** @typedef {{ kind: 'demo', demo: string, gates: string[] }} DemoTarget */
/** @typedef {{ merges: MergeTarget[], demos: DemoTarget[], skipped: string[] }} WorkflowCiPlan */

/**
 * @param {string} projectRoot
 */
export function gitChangedFiles(projectRoot = ROOT) {
  const after =
    process.env.CI_COMMIT_SHA || process.env.GITHUB_SHA || 'HEAD';
  const before =
    process.env.CI_MERGE_REQUEST_DIFF_BASE_SHA ||
    process.env.GITHUB_BASE_SHA ||
    process.env.CI_COMMIT_BEFORE_SHA ||
    null;

  /** @type {string[]} */
  const attempts = [];
  if (before && before !== '0000000000000000000000000000000000000000') {
    attempts.push(`${before}...${after}`);
    attempts.push(`${before}..${after}`);
  }
  attempts.push('HEAD~1..HEAD');

  for (const range of attempts) {
    const res = spawnSync('git', ['diff', '--name-only', range], {
      cwd: projectRoot,
      encoding: 'utf8',
    });
    if (res.status === 0 && res.stdout.trim()) {
      return res.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
    }
  }
  return [];
}

/**
 * @param {string} name
 * @param {string} schema
 */
function isDevChange(name, schema) {
  if (schema === 'spec-driven' || schema?.startsWith('spec-driven')) return true;
  return !name.endsWith('-pd') && !name.endsWith('-test') && !name.endsWith('-arch');
}

/**
 * @param {string} projectRoot
 * @param {string} groupId
 */
function resolveDevChangeForGroup(projectRoot, groupId) {
  const changesDir = path.join(projectRoot, 'openspec/changes');
  if (!fs.existsSync(changesDir)) return groupId;

  for (const name of fs.readdirSync(changesDir)) {
    if (name === 'archive' || name.startsWith('.')) continue;
    const dir = path.join(changesDir, name);
    if (!fs.statSync(dir).isDirectory()) continue;
    const meta = readChangeMeta(dir);
    if (!meta || meta.group !== groupId) continue;
    if (isDevChange(name, meta.schema ?? '')) return name;
  }

  const direct = path.join(changesDir, groupId);
  if (fs.existsSync(path.join(direct, '.openspec.yaml'))) return groupId;
  return groupId;
}

/**
 * @param {string} e2eScript
 * @param {Record<string, { e2e?: string }>} demos
 */
function demoKeyFromE2eScript(e2eScript, demos) {
  for (const [key, cfg] of Object.entries(demos)) {
    if (cfg.e2e === e2eScript) return key;
  }
  return null;
}

/**
 * @param {string[]} changedFiles
 * @param {string} [projectRoot]
 * @returns {WorkflowCiPlan}
 */
export function planWorkflowCiTargets(changedFiles, projectRoot = ROOT) {
  const aiko = loadAikoConfig(projectRoot);
  const demos = aiko.demos ?? {};
  const mergeEdge = process.env.AIKO_MERGE_EDGE || 'feature→main';
  const gitPath = aiko.project?.defaultGitPath;

  /** @type {Set<string>} */
  const touchedChanges = new Set();
  /** @type {Set<string>} */
  const touchedDemos = new Set();
  /** @type {string[]} */
  const skipped = [];

  for (const file of changedFiles) {
    const changeMatch = file.match(/^openspec\/changes\/(?!archive\/)([^/]+)\//);
    if (changeMatch) touchedChanges.add(changeMatch[1]);

    const exampleMatch = file.match(/^examples\/([^/]+)\//);
    if (exampleMatch && demos[exampleMatch[1]]) {
      touchedDemos.add(exampleMatch[1]);
    }

    const ciMatch = file.match(/^scripts\/ci\/(.+-e2e\.sh)$/);
    if (ciMatch) {
      const key = demoKeyFromE2eScript(`scripts/ci/${ciMatch[1]}`, demos);
      if (key) touchedDemos.add(key);
    }
  }

  /** @type {Map<string, MergeTarget>} */
  const mergeByDev = new Map();
  /** @type {Set<string>} */
  const groupsDone = new Set();

  for (const changeName of touchedChanges) {
    const dir = path.join(projectRoot, 'openspec/changes', changeName);
    const meta = readChangeMeta(dir);
    if (!meta) {
      skipped.push(`change ${changeName}: 无 .openspec.yaml`);
      continue;
    }

    const group = typeof meta.group === 'string' ? meta.group : null;
    if (group) {
      if (groupsDone.has(group)) continue;
      groupsDone.add(group);
      const devChange = resolveDevChangeForGroup(projectRoot, group);
      const devMeta = readChangeMeta(path.join(projectRoot, 'openspec/changes', devChange));
      if (!devMeta?.workflowProfile) {
        skipped.push(`group ${group}: dev ${devChange} 无 workflowProfile`);
        continue;
      }
      mergeByDev.set(devChange, {
        kind: 'merge',
        change: devChange,
        group,
        mergeEdge,
        gitPath: devMeta.gitPath ?? gitPath,
      });
      const demo = devMeta.aiko?.pipeline?.demo;
      if (typeof demo === 'string') touchedDemos.delete(demo);
      continue;
    }

    if (!isDevChange(changeName, meta.schema ?? '')) {
      skipped.push(`change ${changeName}: 非 dev 包，跳过 merge-gate`);
      continue;
    }
    if (!meta.workflowProfile) {
      skipped.push(`change ${changeName}: 无 workflowProfile`);
      continue;
    }
    mergeByDev.set(changeName, {
      kind: 'merge',
      change: changeName,
      mergeEdge,
      gitPath: meta.gitPath ?? gitPath,
    });
    const demo = meta.aiko?.pipeline?.demo;
    if (typeof demo === 'string') touchedDemos.delete(demo);
  }

  /** @type {DemoTarget[]} */
  const demoTargets = [...touchedDemos].map((demo) => ({
    kind: 'demo',
    demo,
    gates: ['validate', 'ci-e2e'],
  }));

  return {
    merges: [...mergeByDev.values()],
    demos: demoTargets,
    skipped,
  };
}

/**
 * @param {WorkflowCiPlan} plan
 * @param {string} projectRoot
 */
function executePlan(plan, projectRoot) {
  const mergeGate = path.join(projectRoot, 'scripts/aiko-merge-gate.sh');
  if (!fs.existsSync(mergeGate)) {
    throw new Error('scripts/aiko-merge-gate.sh 不存在');
  }

  for (const target of plan.merges) {
    const args = [
      mergeGate,
      '--merge',
      target.mergeEdge,
      '--change',
      target.change,
    ];
    if (target.group) args.push('--group', target.group);
    if (target.gitPath) args.push('--git-path', target.gitPath);

    console.log(`\n[workflow-ci] merge-gate ${target.change}${target.group ? ` (group=${target.group})` : ''}`);
    const res = spawnSync('bash', args, { cwd: projectRoot, stdio: 'inherit' });
    if (res.status !== 0) process.exit(res.status ?? 1);
  }

  for (const target of plan.demos) {
    const args = [
      mergeGate,
      '--gates',
      target.gates.join(','),
      '--demo',
      target.demo,
    ];
    console.log(`\n[workflow-ci] demo-gate ${target.demo} (${target.gates.join('→')})`);
    const res = spawnSync('bash', args, { cwd: projectRoot, stdio: 'inherit' });
    if (res.status !== 0) process.exit(res.status ?? 1);
  }
}

function printPlan(plan) {
  console.log('[workflow-ci] plan:');
  if (plan.merges.length === 0 && plan.demos.length === 0) {
    console.log('  (无 workflow 目标 — validate job 已覆盖 OpenSpec 硬约束)');
  }
  for (const m of plan.merges) {
    console.log(
      `  merge: change=${m.change} group=${m.group ?? '-'} edge=${m.mergeEdge}`
    );
  }
  for (const d of plan.demos) {
    console.log(`  demo: ${d.demo} gates=${d.gates.join(',')}`);
  }
  for (const s of plan.skipped) {
    console.log(`  skip: ${s}`);
  }
}

async function main(argv) {
  const dryRun = argv.includes('--dry-run');
  const projectRoot = ROOT;

  if (!fs.existsSync(path.join(projectRoot, 'openspec/config.yaml'))) {
    console.error('[workflow-ci] openspec/config.yaml 不存在');
    process.exit(2);
  }

  const changed = gitChangedFiles(projectRoot);
  console.log(`[workflow-ci] changed files: ${changed.length}`);

  const plan = planWorkflowCiTargets(changed, projectRoot);
  printPlan(plan);

  if (plan.merges.length === 0 && plan.demos.length === 0) {
    console.log('[workflow-ci] OK (nothing to run)');
    return;
  }

  if (dryRun) {
    console.log('[workflow-ci] dry-run — 不执行 gates');
    return;
  }

  executePlan(plan, projectRoot);
  console.log('\n[workflow-ci] ALL PASSED');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err);
    process.exit(2);
  });
}
