/**
 * `openspec aiko workflow` — run profile / merge gates via workflow-gate-runner.mjs.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import type { Command } from 'commander';

function projectRoot(): string {
  return process.cwd();
}

function runnerScript(root: string): string {
  return path.join(root, 'scripts/lib/workflow-gate-runner.mjs');
}

function execRunner(args: string[]): void {
  const root = projectRoot();
  const script = runnerScript(root);
  if (!fs.existsSync(script)) {
    throw new Error(
      `找不到 ${script}。请在 aiko-sdd 仓库根目录运行，或确认 scripts/lib/workflow-gate-runner.mjs 存在。`
    );
  }

  const bootstrap = path.join(root, 'scripts/bootstrap-openspec.sh');
  if (fs.existsSync(bootstrap)) {
    spawnSync('bash', [bootstrap], { cwd: root, stdio: 'ignore' });
  }

  const res = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  if ((res.status ?? 1) !== 0) {
    process.exit(res.status ?? 1);
  }
}

export function registerAikoCommand(program: Command): void {
  const aiko = program.command('aiko').description('[Aiko] 扩展命令（workflow / bundle 等）');

  const workflow = aiko
    .command('workflow')
    .description('按 workflowProfile 或 gitPath merge 边执行 gates');

  workflow
    .command('run')
    .description('执行 workflowProfile 声明的 gates（同 scripts/aiko-workflow-run.sh）')
    .requiredOption('--profile <name>', 'workflowProfiles 键名')
    .option('--change <name>', 'dev change 目录名')
    .option('--group <name>', 'group ID')
    .option('--git-path <name>', 'gitPaths 键名')
    .option('--demo <name>', 'aiko.demos 键名（E2E gate）')
    .option('--dry-run', 'archive-group 仅 dry-run')
    .action((opts) => {
      const args = ['--profile', opts.profile];
      if (opts.change) args.push('--change', opts.change);
      if (opts.group) args.push('--group', opts.group);
      if (opts.gitPath) args.push('--git-path', opts.gitPath);
      if (opts.demo) args.push('--demo', opts.demo);
      if (opts.dryRun) args.push('--dry-run');
      execRunner(args);
    });

  workflow
    .command('merge-gate')
    .description('执行 gitPath merge 边 gates（同 scripts/aiko-merge-gate.sh）')
    .requiredOption('--merge <edge>', '例如 feature→main')
    .option('--change <name>', 'dev change 目录名')
    .option('--group <name>', 'group ID')
    .option('--git-path <name>', 'gitPaths 键名')
    .option('--demo <name>', 'aiko.demos 键名（无 active change 时）')
    .option('--gates <list>', '逗号分隔 gate 列表（覆盖 config merge 边）')
    .option('--dry-run', 'archive-group 仅 dry-run')
    .action((opts) => {
      const args = ['--merge', opts.merge];
      if (opts.change) args.push('--change', opts.change);
      if (opts.group) args.push('--group', opts.group);
      if (opts.gitPath) args.push('--git-path', opts.gitPath);
      if (opts.demo) args.push('--demo', opts.demo);
      if (opts.gates) args.push('--gates', opts.gates);
      if (opts.dryRun) args.push('--dry-run');
      execRunner(args);
    });
}
