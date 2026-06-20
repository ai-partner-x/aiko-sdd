/**
 * Workflow gate runner — resolve vocabulary + config, execute merge/profile gates.
 *
 * Used by:
 *   scripts/aiko-merge-gate.sh   (--merge feature→main)
 *   scripts/aiko-workflow-run.sh (--profile new-feature-s)
 *
 * @see docs/atomic-capabilities.md §3.3 / §7
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { loadWorkflowRegistry } from './workflow-atom-registry.mjs';
import {
  loadDemosFromConfig,
  listRegisteredDemoE2eScripts,
  resolveDemoE2eScript,
} from './demo-e2e-registry.mjs';
import { resolveOpenspecPackageRoot } from './aiko-paths.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function yamlFor(projectRoot) {
  const pkg =
    resolveOpenspecPackageRoot(projectRoot) ??
    path.join(projectRoot, 'tools/openspec-aiko');
  const requireYaml = createRequire(path.join(pkg, 'package.json'));
  return requireYaml('yaml');
}

/** @typedef {object} GateContext
 * @property {string} projectRoot
 * @property {string} [devChange]
 * @property {string} [group]
 * @property {string} [workflowProfile]
 * @property {string} [gitPath]
 * @property {string} [mergeEdge]
 * @property {string} [demo]
 * @property {Record<string, { e2e?: string, unit?: string }>} demos
 */

/**
 * @param {string} projectRoot
 */
export function loadAikoConfig(projectRoot) {
  const configPath = path.join(projectRoot, 'openspec/config.yaml');
  if (!fs.existsSync(configPath)) {
    throw new Error('openspec/config.yaml not found');
  }
  const { parse: parseYaml } = yamlFor(projectRoot);
  const raw = parseYaml(fs.readFileSync(configPath, 'utf8'));
  return raw?.aiko ?? {};
}

/**
 * @param {string} changeDir
 */
export function readChangeMeta(changeDir) {
  const file = path.join(changeDir, '.openspec.yaml');
  if (!fs.existsSync(file)) return null;
  try {
    const projectRoot = path.resolve(changeDir, '../..');
    const { parse: parseYaml } = yamlFor(projectRoot);
    return parseYaml(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * @param {string} projectRoot
 * @param {string} changeName
 */
export function resolveDevChangeContext(projectRoot, changeName) {
  const changeDir = path.join(projectRoot, 'openspec/changes', changeName);
  const meta = readChangeMeta(changeDir);
  if (!meta) return null;

  const aiko = meta.aiko && typeof meta.aiko === 'object' ? meta.aiko : {};
  const pipeline = aiko.pipeline && typeof aiko.pipeline === 'object' ? aiko.pipeline : {};

  const aikoCfg = loadAikoConfig(projectRoot);
  const gitPath =
    typeof meta.gitPath === 'string'
      ? meta.gitPath
      : aikoCfg.project?.defaultGitPath ?? null;

  return {
    devChange: changeName,
    group: typeof meta.group === 'string' ? meta.group : undefined,
    workflowProfile:
      typeof meta.workflowProfile === 'string' ? meta.workflowProfile : undefined,
    gitPath: gitPath ?? undefined,
    demo: typeof pipeline.demo === 'string' ? pipeline.demo : undefined,
  };
}

/**
 * @param {Record<string, { e2e?: string, unit?: string }>} demos
 * @param {string | undefined} demoKey
 * @param {string} projectRoot
 */
function resolveDemoScript(demos, demoKey, projectRoot) {
  if (!demoKey) return null;
  const fromConfig = resolveDemoE2eScript(projectRoot, demoKey);
  if (fromConfig) return fromConfig;
  const entry = demos[demoKey];
  if (entry?.e2e) return entry.e2e;
  return null;
}

/**
 * @param {GateContext} ctx
 */
function runBashScript(ctx, relScript, extraEnv = {}) {
  const abs = path.join(ctx.projectRoot, relScript);
  if (!fs.existsSync(abs)) {
    return { ok: false, message: `脚本不存在: ${relScript}` };
  }
  const res = spawnSync('bash', [abs], {
    cwd: ctx.projectRoot,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  const code = res.status ?? 1;
  return { ok: code === 0, message: code === 0 ? 'OK' : `exit ${code}`, exit: code };
}

/**
 * @param {GateContext} ctx
 * @param {string[]} args
 */
function runNodePipeline(ctx, args) {
  const script = path.join(ctx.projectRoot, 'scripts/pipeline/pipeline.mjs');
  if (!fs.existsSync(script)) {
    return { ok: false, message: 'scripts/pipeline/pipeline.mjs 不存在' };
  }
  const res = spawnSync(process.execPath, [script, ...args], {
    cwd: ctx.projectRoot,
    stdio: 'inherit',
  });
  const code = res.status ?? 1;
  return { ok: code === 0, message: code === 0 ? 'OK' : `exit ${code}`, exit: code };
}

/**
 * @param {GateContext} ctx
 * @param {string} [skipDemo]
 */
function listDemoE2eScripts(ctx, skipDemo) {
  return listRegisteredDemoE2eScripts(ctx.projectRoot, { skipDemo });
}

/**
 * @param {GateContext} ctx
 * @param {string} [skipDemo]
 */
function runAllDemoE2e(ctx, skipDemo) {
  const scripts = listDemoE2eScripts(ctx, skipDemo);
  if (scripts.length === 0) {
    return { ok: false, message: 'integration: 无可用 demo E2E 脚本' };
  }
  for (const script of scripts) {
    console.log(`[workflow-gate] integration → ${script}`);
    const result = runBashScript(ctx, script);
    if (!result.ok) {
      return { ok: false, message: `integration ${script}: ${result.message}` };
    }
  }
  return { ok: true, message: 'OK' };
}

/**
 * @param {GateContext} ctx
 * @param {string} gateKey
 * @param {object} registry
 */
export function runGate(ctx, gateKey, registry) {
  switch (gateKey) {
    case 'validate':
      return runBashScript(ctx, 'scripts/aiko-validate.sh');

    case 'pipeline': {
      if (!ctx.devChange) {
        return { ok: false, message: 'pipeline gate 需要 --change <dev-change>' };
      }
      const profile = ctx.workflowProfile
        ? loadAikoConfig(ctx.projectRoot).workflowProfiles?.[ctx.workflowProfile]
        : null;
      const sections = profile?.sections ?? [];
      const hasE2e = sections.some((s) => s === 'e2e-run' || s === 'e2e-gen');
      const minNode = hasE2e ? 'e2e_run' : 'tdd';
      return runNodePipeline(ctx, [
        'check',
        '--change',
        ctx.devChange,
        '--min-node',
        minNode,
      ]);
    }

    case 'change-e2e':
    case 'ci-e2e': {
      const demoKey = ctx.demo;
      const demos = ctx.demos ?? loadDemosFromConfig(ctx.projectRoot);
      let script = resolveDemoScript(demos, demoKey, ctx.projectRoot);
      if (!script && ctx.devChange) {
        const meta = readChangeMeta(
          path.join(ctx.projectRoot, 'openspec/changes', ctx.devChange)
        );
        const pipeline = meta?.aiko?.pipeline;
        const fromMeta = typeof pipeline?.demo === 'string' ? pipeline.demo : null;
        script = resolveDemoScript(demos, fromMeta ?? undefined, ctx.projectRoot);
      }
      if (!script) {
        return {
          ok: false,
          message: `E2E gate 需要 aiko.pipeline.demo 或 config aiko.demos（gate=${gateKey}）`,
        };
      }
      return runBashScript(ctx, script);
    }

    case 'unit': {
      const demoKey = ctx.demo;
      const unitScript = demoKey ? ctx.demos?.[demoKey]?.unit : null;
      if (!unitScript) {
        if (process.env.AIKO_STRICT_GATES === '1') {
          return {
            ok: false,
            message: `unit gate 未配置 demo unit 脚本（demo=${demoKey ?? 'none'}）`,
          };
        }
        console.warn(`[workflow-gate] SKIP unit (no aiko.demos.${demoKey ?? '?'}.unit)`);
        return { ok: true, message: 'SKIPPED' };
      }
      return runBashScript(ctx, unitScript);
    }

    case 'integration': {
      // 跨 demo 回归：跑 config 内全部 demo E2E（跳过本 change 已跑的 demo）
      return runAllDemoE2e(ctx, ctx.demo);
    }

    case 'release': {
      // 发版前：全量 validate + pre-archive 条件校验
      const validate = runBashScript(ctx, 'scripts/aiko-validate.sh');
      if (!validate.ok) return validate;
      return runBashScript(ctx, 'scripts/aiko-validate.sh', { AIKO_PRE_ARCHIVE: '1' });
    }

    case 'pre-archive':
      return runBashScript(ctx, 'scripts/aiko-validate.sh', { AIKO_PRE_ARCHIVE: '1' });

    case 'bundle': {
      if (!ctx.group) {
        return { ok: false, message: 'bundle gate 需要 group（--change 或 --group）' };
      }
      const openspec = path.join(ctx.projectRoot, 'tools/openspec-aiko/bin/openspec.js');
      if (!fs.existsSync(openspec)) {
        return runBashScript(ctx, 'scripts/aiko-validate.sh');
      }
      const res = spawnSync(process.execPath, [openspec, 'bundle', 'resolve', ctx.group], {
        cwd: ctx.projectRoot,
        stdio: 'inherit',
      });
      const code = res.status ?? 1;
      return { ok: code === 0, message: code === 0 ? 'OK' : `exit ${code}`, exit: code };
    }

    case 'archive-group': {
      if (!ctx.group) {
        return { ok: false, message: 'archive-group gate 需要 --group' };
      }
      const openspec = path.join(ctx.projectRoot, 'tools/openspec-aiko/bin/openspec.js');
      if (!fs.existsSync(openspec)) {
        return { ok: false, message: 'openspec CLI 未编译' };
      }
      const dryRun = process.env.AIKO_DRY_RUN_ARCHIVE !== '0';
      const archiveArgs = dryRun
        ? ['archive', '--group', ctx.group, '--dry-run']
        : ['archive', '--group', ctx.group, '--yes'];
      const res = spawnSync(process.execPath, [openspec, ...archiveArgs], {
        cwd: ctx.projectRoot,
        stdio: 'inherit',
      });
      const code = res.status ?? 1;
      return { ok: code === 0, message: code === 0 ? (dryRun ? 'DRY-RUN OK' : 'OK') : `exit ${code}`, exit: code };
    }

    case 'hook-local': {
      const res = spawnSync('pre-commit', ['run', '--all-files'], {
        cwd: ctx.projectRoot,
        stdio: 'inherit',
      });
      if (res.error?.code === 'ENOENT') {
        console.warn('[workflow-gate] SKIP hook-local (pre-commit not installed)');
        return { ok: true, message: 'SKIPPED' };
      }
      const code = res.status ?? 1;
      return { ok: code === 0, message: code === 0 ? 'OK' : `exit ${code}`, exit: code };
    }

    default: {
      const inGates = gateKey in (registry.gates ?? {});
      const inTests = gateKey in (registry.tests ?? {});
      if (!inGates && !inTests) {
        return { ok: false, message: `未知 gate "${gateKey}"（不在 workflow 注册表）` };
      }
      return { ok: false, message: `gate "${gateKey}" 尚未实现 runner` };
    }
  }
}

/**
 * Resolve gate list for merge edge or profile.
 *
 * @param {object} opts
 * @param {string} opts.projectRoot
 * @param {string} [opts.mergeEdge]
 * @param {string} [opts.gitPath]
 * @param {string} [opts.gatesOverride]
 * @param {string} [opts.profileName]
 */
export function resolveGateList(opts) {
  if (opts.gatesOverride?.length) {
    return opts.gatesOverride;
  }
  const aiko = loadAikoConfig(opts.projectRoot);

  if (opts.profileName) {
    const profile = aiko.workflowProfiles?.[opts.profileName];
    if (!profile) {
      throw new Error(`未知 workflowProfile: ${opts.profileName}`);
    }
    if (Array.isArray(profile.gates)) {
      return [...profile.gates];
    }
    return [];
  }

  if (opts.mergeEdge) {
    const gitPathName =
      opts.gitPath ?? aiko.project?.defaultGitPath ?? 'saas-trunk';
    const gitPath = aiko.gitPaths?.[gitPathName];
    if (!gitPath) {
      throw new Error(`未知 gitPath: ${gitPathName}`);
    }
    const edgeGates = gitPath.merges?.[opts.mergeEdge];
    if (!Array.isArray(edgeGates)) {
      throw new Error(`gitPaths.${gitPathName} 无 merge 边 "${opts.mergeEdge}"`);
    }
    return edgeGates;
  }

  throw new Error('需要 --merge 或 --profile');
}

/**
 * @param {object} opts
 * @param {string} opts.projectRoot
 * @param {string[]} opts.gates
 * @param {GateContext} opts.context
 */
export async function runGateSequence(opts) {
  const registry = await loadWorkflowRegistry(opts.projectRoot);
  const errors = [];

  for (const gate of opts.gates) {
    console.log(`\n[workflow-gate] === ${gate} ===`);
    const result = runGate(opts.context, gate, registry);
    if (!result.ok) {
      errors.push(`${gate}: ${result.message}`);
      console.error(`[workflow-gate] FAIL ${gate}: ${result.message}`);
      break;
    }
    console.log(`[workflow-gate] OK ${gate}`);
  }

  return { ok: errors.length === 0, errors };
}

/**
 * CLI entry (also imported by shell wrappers).
 *
 * @param {string[]} argv
 */
export async function main(argv) {
  const args = { projectRoot: path.resolve(__dirname, '../..') };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--project-root') args.projectRoot = path.resolve(argv[++i]);
    else if (a === '--merge') args.mergeEdge = argv[++i];
    else if (a === '--profile') args.profileName = argv[++i];
    else if (a === '--git-path') args.gitPath = argv[++i];
    else if (a === '--change') args.devChange = argv[++i];
    else if (a === '--group') args.group = argv[++i];
    else if (a === '--demo') args.demo = argv[++i];
    else if (a === '--gates') {
      args.gatesOverride = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    }
    else if (a === '--dry-run') args.dryRun = true;
  }

  if (args.dryRun) {
    process.env.AIKO_DRY_RUN_ARCHIVE = '1';
  }

  const aiko = loadAikoConfig(args.projectRoot);
  /** @type {GateContext} */
  const context = {
    projectRoot: args.projectRoot,
    demos: aiko.demos ?? {},
    gitPath: args.gitPath,
    group: args.group,
    devChange: args.devChange,
    demo: args.demo,
  };

  if (args.devChange) {
    const resolved = resolveDevChangeContext(args.projectRoot, args.devChange);
    if (resolved) {
      Object.assign(context, resolved);
    }
  }

  if (args.gitPath) context.gitPath = args.gitPath;
  if (args.group) context.group = args.group;
  if (args.demo) context.demo = args.demo;

  const gates = resolveGateList({
    projectRoot: args.projectRoot,
    mergeEdge: args.mergeEdge,
    gitPath: args.gitPath ?? context.gitPath,
    profileName: args.profileName,
    gatesOverride: args.gatesOverride,
  });

  console.log(`[workflow-gate] gates: ${gates.join(' → ')}`);
  if (context.devChange) console.log(`[workflow-gate] devChange: ${context.devChange}`);
  if (context.demo) console.log(`[workflow-gate] demo: ${context.demo}`);
  if (context.group) console.log(`[workflow-gate] group: ${context.group}`);
  if (context.workflowProfile) {
    console.log(`[workflow-gate] workflowProfile: ${context.workflowProfile}`);
  }

  const { ok, errors } = await runGateSequence({ projectRoot: args.projectRoot, gates, context });
  if (!ok) {
    console.error('\n[workflow-gate] FAILED');
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log('\n[workflow-gate] ALL PASSED');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err);
    process.exit(2);
  });
}
