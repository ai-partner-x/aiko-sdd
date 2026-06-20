#!/usr/bin/env node
/**
 * Dev 包执行流水线 CLI（流程状态唯一写入入口）。
 *
 *   node scripts/pipeline/pipeline.mjs init --change <name> [--demo shop-checkout-demo]
 *   node scripts/pipeline/pipeline.mjs status --change <name>
 *   node scripts/pipeline/pipeline.mjs check --change <name> [--min-node e2e_run]
 *   node scripts/pipeline/pipeline.mjs advance --change <name> --to <node> [--gate -- cmd...]
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { resolveDemoE2eScript } from '../lib/demo-e2e-registry.mjs';
import {
  findAikoProjectRoot,
  resolveAikoDistDir,
  resolveOpenspecPackageRoot,
} from '../lib/aiko-paths.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT =
  findAikoProjectRoot(process.cwd()) ??
  findAikoProjectRoot(path.resolve(__dirname, '../..')) ??
  path.resolve(__dirname, '../..');

function pipelineDistFile(name) {
  const dist = resolveAikoDistDir(ROOT);
  if (!dist) {
    return null;
  }
  return path.join(dist, name);
}

const DIST = pipelineDistFile('pipeline-state.js');

async function loadPipelineState() {
  if (!DIST || !fs.existsSync(DIST)) {
    const pkg = resolveOpenspecPackageRoot(ROOT);
    console.error(
      `[pipeline] OpenSpec Aiko 未编译。请先 npm run build（包: ${pkg ?? 'unknown'}）`
    );
    process.exit(2);
  }
  return import(pathToFileURL(DIST).href);
}

async function loadYamlModule() {
  const pkg = resolveOpenspecPackageRoot(ROOT);
  if (!pkg) {
    throw new Error('未找到 OpenSpec Aiko CLI 包');
  }
  const { createRequire } = await import('node:module');
  const requireYaml = createRequire(path.join(pkg, 'package.json'));
  return requireYaml('yaml');
}

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--change') args.change = argv[++i];
    else if (a === '--to') args.to = argv[++i];
    else if (a === '--min-node') args.minNode = argv[++i];
    else if (a === '--demo') args.demo = argv[++i];
    else if (a === '--gate') {
      args.gate = true;
      if (argv[i + 1] === '--') {
        i += 1;
        args.gateCmd = argv.slice(i + 1);
        break;
      }
    } else if (a === '--') {
      args.gateCmd = argv.slice(i + 1);
      break;
    } else args._.push(a);
  }
  return args;
}

function changeDir(name) {
  return path.join(ROOT, 'openspec/changes', name);
}

function readYaml(change) {
  const file = path.join(change, '.openspec.yaml');
  if (!fs.existsSync(file)) {
    console.error(`[pipeline] 找不到 ${file}`);
    process.exit(1);
  }
  return { file, data: fs.readFileSync(file, 'utf-8') };
}

async function writePipelineMeta(change, updater) {
  const yaml = await loadYamlModule();
  const { parse, stringify } = yaml;
  const { file, data } = readYaml(change);
  const doc = parse(data) ?? {};
  if (!doc.aiko || typeof doc.aiko !== 'object') doc.aiko = {};
  if (!doc.aiko.pipeline || typeof doc.aiko.pipeline !== 'object') {
    doc.aiko.pipeline = { node: 'dor', history: [] };
  }
  updater(doc.aiko.pipeline, doc);
  fs.writeFileSync(file, stringify(doc), 'utf-8');
}

function defaultValidateGate(projectRoot) {
  const script = path.join(projectRoot, 'scripts/aiko-validate.sh');
  if (fs.existsSync(script)) {
    return runGate(['bash', script], projectRoot, process.env);
  }
  const pkg = resolveOpenspecPackageRoot(projectRoot);
  const openspecJs = pkg ? path.join(pkg, 'bin/openspec.js') : null;
  if (openspecJs && fs.existsSync(openspecJs)) {
    return runGate([process.execPath, openspecJs, 'aiko', 'validate'], projectRoot, {
      ...process.env,
      AIKO_OPENSPEC_PACKAGE_ROOT: pkg,
    });
  }
  return runGate(['openspec', 'aiko', 'validate'], projectRoot, {
    ...process.env,
    AIKO_OPENSPEC_PACKAGE_ROOT: pkg ?? process.env.AIKO_OPENSPEC_PACKAGE_ROOT,
  });
}

function relativeGateLabel(cmdParts, projectRoot) {
  if (!cmdParts || cmdParts.length === 0) return null;
  const parts = cmdParts.map((part) => {
    if (path.isAbsolute(part) && (part === projectRoot || part.startsWith(`${projectRoot}${path.sep}`))) {
      return path.relative(projectRoot, part);
    }
    return part;
  });
  if (parts[0] === 'bash' && parts.length === 2) {
    return parts[1];
  }
  return parts.join(' ');
}

function runGate(cmdParts, projectRoot, env = process.env) {
  if (!cmdParts || cmdParts.length === 0) return { exit: 0, gate: null };
  const gate = relativeGateLabel(cmdParts, projectRoot);
  const res = spawnSync(cmdParts[0], cmdParts.slice(1), {
    cwd: projectRoot,
    stdio: 'inherit',
    shell: false,
    env,
  });
  return { exit: res.status ?? 1, gate };
}

function resolveE2eGate(pipeline, projectRoot) {
  if (pipeline['e2e-gate']) {
    const rel = pipeline['e2e-gate'];
    const abs = path.join(projectRoot, rel);
    return runGate(['bash', abs], projectRoot);
  }
  const demo = pipeline.demo;
  const script = resolveDemoE2eScript(projectRoot, demo);
  if (script) {
    return runGate(['bash', path.join(projectRoot, script)], projectRoot);
  }
  console.error('[pipeline] 进入 e2e_run 需要 --gate 或 aiko.pipeline.demo / e2e-gate');
  process.exit(1);
}

async function cmdInit(args, ps) {
  const dir = changeDir(args.change);
  if (!fs.existsSync(dir)) {
    console.error(`[pipeline] change 不存在: ${args.change}`);
    process.exit(1);
  }
  await writePipelineMeta(dir, (pipeline, doc) => {
    pipeline.node = 'dor';
    pipeline.history = [];
    if (args.demo) pipeline.demo = args.demo;
    if (!doc.group && args.change) doc.group = args.change.replace(/-(pd|test|arch)$/, '');
  });
  console.log(`[pipeline] 已初始化 ${args.change} → node=dor`);
}

async function cmdStatus(args, ps) {
  const dir = changeDir(args.change);
  const pipeline = ps.readPipelineConfig(dir);
  if (!pipeline) {
    console.error('[pipeline] 未启用 aiko.pipeline，请先 init');
    process.exit(1);
  }
  const tasks = ps.readTasksContent(dir);
  const sections = tasks ? ps.parseTaskSections(tasks) : new Map();
  console.log(`change: ${args.change}`);
  console.log(`node: ${pipeline.node}`);
  console.log(`history: ${pipeline.history.length} entries`);
  for (const n of [1, 2, 3, 4, 5]) {
    const s = sections.get(n);
    if (!s) continue;
    console.log(`§${n}: done=${s.done} open=${s.open}`);
  }
}

async function cmdCheck(args, ps) {
  const dir = changeDir(args.change);
  const pipeline = ps.readPipelineConfig(dir);
  if (!pipeline) {
    console.error('[pipeline] 未启用 aiko.pipeline');
    process.exit(1);
  }
  const minNode = args.minNode ?? pipeline.node;
  if (!ps.isPipelineNode(minNode)) {
    console.error(`[pipeline] 非法 min-node: ${minNode}`);
    process.exit(1);
  }
  if (ps.nodeIndex(pipeline.node) < ps.nodeIndex(minNode)) {
    console.error(
      `[pipeline] 当前 node=${pipeline.node} 低于要求 min-node=${minNode}`
    );
    process.exit(1);
  }
  console.log(`[pipeline] OK node=${pipeline.node} >= ${minNode}`);
}

async function loadActiveTaskSections(changeDir) {
  const yaml = await loadYamlModule();
  const { parse } = yaml;
  const { file, data } = readYaml(changeDir);
  const doc = parse(data) ?? {};
  const profileName = doc.workflowProfile;
  if (!profileName) return [1, 2, 3, 4, 5];

  const configPath = path.join(ROOT, 'openspec/config.yaml');
  if (!fs.existsSync(configPath)) return [1, 2, 3, 4, 5];
  const aiko = parse(fs.readFileSync(configPath, 'utf-8'))?.aiko ?? {};
  const profile = aiko.workflowProfiles?.[profileName];
  const keys = profile?.sections;
  const map = { impl: 1, tdd: 2, 'e2e-gen': 3, 'e2e-run': 4, evidence: 5 };
  if (!Array.isArray(keys) || keys.length === 0) return [1, 2, 3, 4, 5];
  const nums = keys.map((k) => map[k]).filter((n) => typeof n === 'number');
  return nums.length ? nums : [1, 2, 3, 4, 5];
}

async function cmdAdvance(args, ps) {
  const dir = changeDir(args.change);
  const pipeline = ps.readPipelineConfig(dir);
  if (!pipeline) {
    console.error('[pipeline] 未启用 aiko.pipeline，请先 init');
    process.exit(1);
  }
  if (!args.to || !ps.isPipelineNode(args.to)) {
    console.error('[pipeline] --to 必须为 dor|impl|tdd|e2e_gen|e2e_run|evidence|ready');
    process.exit(1);
  }

  const from = pipeline.node;
  const to = args.to;
  const activeSections = await loadActiveTaskSections(dir);
  const jumpErr = ps.assertAdvanceAllowed(from, to, activeSections);
  if (jumpErr) {
    console.error(`[pipeline] ${jumpErr}`);
    process.exit(1);
  }

  const tasks = ps.readTasksContent(dir);
  const sections = tasks ? ps.parseTaskSections(tasks) : new Map();
  const prereq = ps.prerequisitesForAdvance(to, sections, pipeline.history, activeSections);
  if (prereq) {
    console.error(`[pipeline] ${prereq}`);
    process.exit(1);
  }

  let gateResult = { exit: 0, gate: null };
  const required = ps.gateRequiredForAdvance(to);
  if (required === 'validate') {
    gateResult = defaultValidateGate(ROOT);
  } else if (required === 'e2e') {
    if (args.gateCmd?.length) {
      gateResult = runGate(args.gateCmd, ROOT);
    } else {
      gateResult = resolveE2eGate(pipeline, ROOT);
    }
  } else if (args.gateCmd?.length) {
    gateResult = runGate(args.gateCmd, ROOT);
  }

  if (gateResult.exit !== 0) {
    console.error(`[pipeline] gate 失败 exit=${gateResult.exit}`);
    process.exit(gateResult.exit || 1);
  }

  const at = new Date().toISOString();
  await writePipelineMeta(dir, (p) => {
    p.node = to;
    if (!Array.isArray(p.history)) p.history = [];
    p.history.push({
      node: to,
      at,
      by: 'scripts/pipeline/advance-node.sh',
      ...(gateResult.gate ? { gate: gateResult.gate, exit: gateResult.exit } : {}),
    });
  });

  console.log(`[pipeline] ${args.change}: ${from} → ${to}`);
}

async function main() {
  const ps = await loadPipelineState();
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];
  if (!args.change && cmd !== 'help') {
    console.error('[pipeline] 缺少 --change <name>');
    process.exit(1);
  }

  switch (cmd) {
    case 'init':
      await cmdInit(args, ps);
      break;
    case 'status':
      await cmdStatus(args, ps);
      break;
    case 'check':
      await cmdCheck(args, ps);
      break;
    case 'advance':
      await cmdAdvance(args, ps);
      break;
    default:
      console.log(`用法:
  pipeline.mjs init --change <dev-change> [--demo <demo-dir-name>]
  pipeline.mjs status --change <dev-change>
  pipeline.mjs check --change <dev-change> [--min-node <node>]
  pipeline.mjs advance --change <dev-change> --to <node> [--gate -- <cmd> ...]`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
