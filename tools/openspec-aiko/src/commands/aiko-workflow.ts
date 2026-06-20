/**
 * `openspec aiko` — init / validate / workflow / pipeline 子命令。
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';

import type { Command } from 'commander';

import { AikoInitCommand } from '../aiko/init-command.js';
import { AikoValidateAllCommand } from '../aiko/validate-all-changes.js';
import {
  findAikoProjectRoot,
  getOpenspecPackageRoot,
  resolveOpenspecPackageRootForProject,
} from '../aiko/package-paths.js';

function projectRoot(): string {
  return findAikoProjectRoot(process.cwd()) ?? process.cwd();
}

function withPackageEnv(root: string): NodeJS.ProcessEnv {
  const pkg =
    resolveOpenspecPackageRootForProject(root) ?? getOpenspecPackageRoot();
  return {
    ...process.env,
    AIKO_OPENSPEC_PACKAGE_ROOT: pkg,
  };
}

async function loadBundledScript(root: string, relPath: string): Promise<string> {
  const pkg =
    resolveOpenspecPackageRootForProject(root) ?? getOpenspecPackageRoot();
  const runtimeScript = path.join(pkg, 'runtime', relPath);
  const { access } = await import('node:fs/promises');
  try {
    await access(runtimeScript);
    return runtimeScript;
  } catch {
    const local = path.join(root, relPath);
    try {
      await access(local);
      return local;
    } catch {
      throw new Error(
        `找不到 ${relPath}。请确认 OpenSpec CLI 已 build（runtime/），或 monorepo 项目 scripts/ 存在。`
      );
    }
  }
}

async function execRunner(args: string[]): Promise<void> {
  const root = projectRoot();
  const script = await loadBundledScript(root, 'scripts/lib/workflow-gate-runner.mjs');

  const res = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: withPackageEnv(root),
  });
  if ((res.status ?? 1) !== 0) {
    process.exit(res.status ?? 1);
  }
}

async function execPipeline(args: string[]): Promise<void> {
  const root = projectRoot();
  const script = await loadBundledScript(root, 'scripts/pipeline/pipeline.mjs');

  const res = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: withPackageEnv(root),
  });
  if ((res.status ?? 1) !== 0) {
    process.exit(res.status ?? 1);
  }
}

export function registerAikoCommand(program: Command): void {
  const aiko = program
    .command('aiko')
    .description('[Aiko] 消费者项目 init / validate / pipeline / workflow');

  aiko
    .command('init [path]')
    .description('初始化 Aiko 消费者项目（slim：模板进项目，标准资产在 CLI）')
    .option('--force', '覆盖已有 config/AGENTS；slim 模式下移除旧版复制的 schemas/scripts')
    .option(
      '--copy-platform',
      '旧行为：把 schemas/vocabulary/runtime scripts 复制进项目（fork/monorepo 用）'
    )
    .option('--with-opsx-skills', '额外运行 openspec init 生成通用 opsx skills')
    .option('--tools <tools>', '配合 --with-opsx-skills：claude,cursor,...')
    .action(async (targetPath = '.', opts?: { force?: boolean; copyPlatform?: boolean; withOpsxSkills?: boolean; tools?: string }) => {
      try {
        const cmd = new AikoInitCommand({
          force: opts?.force,
          copyPlatform: opts?.copyPlatform,
          tools: opts?.tools,
          skipOpenspecInit: !opts?.withOpsxSkills,
        });
        await cmd.execute(targetPath);
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exitCode = 1;
      }
    });

  aiko
    .command('validate')
    .description('校验 openspec/changes 下全部 active change（等同 aiko-validate.sh）')
    .option('--no-strict', '关闭 strict 模式')
    .action(async (opts?: { strict?: boolean }) => {
      try {
        const cmd = new AikoValidateAllCommand({ strict: opts?.strict !== false });
        await cmd.execute();
      } catch (err) {
        console.error(`Error: ${(err as Error).message}`);
        process.exitCode = 1;
      }
    });

  const pipeline = aiko.command('pipeline').description('Dev 包执行流水线（CLI runtime）');

  pipeline
    .command('init')
    .description('初始化 dev change 的 aiko.pipeline (node=dor)')
    .requiredOption('--change <name>', 'dev change 名')
    .option('--demo <name>', 'aiko.demos 键名')
    .action(async (opts) => {
      const args = ['init', '--change', opts.change];
      if (opts.demo) args.push('--demo', opts.demo);
      await execPipeline(args);
    });

  pipeline
    .command('status')
    .description('查看 pipeline node 与 tasks § 进度')
    .requiredOption('--change <name>', 'dev change 名')
    .action(async (opts) => {
      await execPipeline(['status', '--change', opts.change]);
    });

  pipeline
    .command('check')
    .description('检查 pipeline node 是否达到 min-node')
    .requiredOption('--change <name>', 'dev change 名')
    .option('--min-node <node>', '最低 node', 'e2e_run')
    .action(async (opts) => {
      const args = ['check', '--change', opts.change, '--min-node', opts.minNode];
      await execPipeline(args);
    });

  pipeline
    .command('advance')
    .description('推进 pipeline node（唯一写入 aiko.pipeline.history 的入口）')
    .requiredOption('--change <name>', 'dev change 名')
    .requiredOption('--to <node>', '目标 node')
    .option('--gate', '执行 gate（可与 -- 后的命令联用）')
    .allowExcessArguments(true)
    .action(async (opts, command) => {
      const args = ['advance', '--change', opts.change, '--to', opts.to];
      const excess = command.args.slice(command.args.indexOf(opts.to) + 1);
      if (opts.gate || excess.length > 0) {
        args.push('--gate');
        if (excess.length > 0) {
          args.push('--', ...excess);
        }
      }
      await execPipeline(args);
    });

  const workflow = aiko
    .command('workflow')
    .description('按 workflowProfile 或 gitPath merge 边执行 gates（CLI runtime）');

  workflow
    .command('run')
    .description('执行 workflowProfile 声明的 gates')
    .requiredOption('--profile <name>', 'workflowProfiles 键名')
    .option('--change <name>', 'dev change 目录名')
    .option('--group <name>', 'group ID')
    .option('--git-path <name>', 'gitPaths 键名')
    .option('--demo <name>', 'aiko.demos 键名（E2E gate）')
    .option('--dry-run', 'archive-group 仅 dry-run')
    .action(async (opts) => {
      const args = ['--profile', opts.profile];
      if (opts.change) args.push('--change', opts.change);
      if (opts.group) args.push('--group', opts.group);
      if (opts.gitPath) args.push('--git-path', opts.gitPath);
      if (opts.demo) args.push('--demo', opts.demo);
      if (opts.dryRun) args.push('--dry-run');
      await execRunner(args);
    });

  workflow
    .command('merge-gate')
    .description('执行 gitPath merge 边 gates')
    .requiredOption('--merge <edge>', '例如 feature→main')
    .option('--change <name>', 'dev change 目录名')
    .option('--group <name>', 'group ID')
    .option('--git-path <name>', 'gitPaths 键名')
    .option('--demo <name>', 'aiko.demos 键名')
    .option('--gates <list>', '逗号分隔 gate 列表')
    .option('--dry-run', 'archive-group 仅 dry-run')
    .action(async (opts) => {
      const args = ['--merge', opts.merge];
      if (opts.change) args.push('--change', opts.change);
      if (opts.group) args.push('--group', opts.group);
      if (opts.gitPath) args.push('--git-path', opts.gitPath);
      if (opts.demo) args.push('--demo', opts.demo);
      if (opts.gates) args.push('--gates', opts.gates);
      if (opts.dryRun) args.push('--dry-run');
      await execRunner(args);
    });
}
