/**
 * `openspec aiko init` — 消费者项目脚手架（瘦 init：模板进项目，标准资产留 CLI）。
 */

import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';

import { InitCommand } from '../core/init.js';
import { copyPath, ensureDir } from './copy-tree.js';
import {
  getPackageSchemasDir,
  getRuntimeDir,
  getRuntimeTemplatesDir,
  getOpenspecPackageRoot,
  isAikoProjectRoot,
} from './package-paths.js';

function collectShellScripts(dir: string): string[] {
  /** @type {string[]} */
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectShellScripts(full));
    } else if (entry.isFile() && entry.name.endsWith('.sh')) {
      out.push(full);
    }
  }
  return out;
}

const AIKO_SCHEMA_LANES = ['pd-driven', 'arch-driven', 'spec-driven', 'test-driven'];

export interface AikoInitOptions {
  force?: boolean;
  tools?: string;
  skipOpenspecInit?: boolean;
  /** @deprecated 仅 monorepo / fork 场景：把 schemas/vocabulary/scripts 复制进项目 */
  copyPlatform?: boolean;
}

export class AikoInitCommand {
  constructor(private readonly options: AikoInitOptions = {}) {}

  async execute(targetPath: string = '.'): Promise<void> {
    const projectPath = path.resolve(targetPath);
    ensureDir(projectPath);

    const extendMode = isAikoProjectRoot(projectPath);
    if (extendMode && !this.options.force) {
      throw new Error(
        `已是 Aiko 项目（${projectPath}）。使用 --force 重新初始化模板，或继续 openspec new change。`
      );
    }

    this.ensurePackageBuilt();

    console.log(chalk.cyan(`[aiko init] 项目路径: ${projectPath}`));
    console.log(
      chalk.dim(
        this.options.copyPlatform
          ? '[aiko init] 模式: copy-platform（schemas/vocabulary/scripts 复制到项目）'
          : '[aiko init] 模式: slim（标准资产在 CLI 包，项目仅模板 + 业务目录）'
      )
    );

    if (this.options.force && !this.options.copyPlatform) {
      this.removeLegacyPlatformCopy(projectPath);
    }

    this.createProjectDirs(projectPath);
    this.installConfig(projectPath);
    this.installAgents(projectPath);
    this.installCiTemplate(projectPath);

    if (this.options.copyPlatform) {
      this.installSchemas(projectPath);
      this.installWorkflowVocabulary(projectPath);
      this.installRuntimeScripts(projectPath);
    }

    if (!this.options.skipOpenspecInit) {
      const tools = this.options.tools ?? 'claude';
      const init = new InitCommand({ tools, force: this.options.force ?? false, interactive: false });
      await init.execute(projectPath);
    }

    this.printSuccess(projectPath);
  }

  private ensurePackageBuilt(): void {
    const pkg = getOpenspecPackageRoot();
    const dist = path.join(pkg, 'dist/aiko/index.js');
    if (!fs.existsSync(dist)) {
      throw new Error(
        `OpenSpec Aiko CLI 未编译（缺少 ${dist}）。请在 ${pkg} 运行 npm run build。`
      );
    }
    const schemas = getPackageSchemasDir();
    if (!fs.existsSync(path.join(schemas, 'pd-driven', 'schema.yaml'))) {
      throw new Error(
        `缺少 Aiko schemas 包（${schemas}）。请在 ${pkg} 运行 npm run build。`
      );
    }
  }

  private createProjectDirs(projectPath: string): void {
    const dirs = [
      path.join(projectPath, 'openspec'),
      path.join(projectPath, 'openspec/changes'),
      path.join(projectPath, 'openspec/changes/archive'),
      path.join(projectPath, 'openspec/specs'),
      path.join(projectPath, 'examples'),
      path.join(projectPath, 'scripts/ci'),
    ];
    for (const dir of dirs) {
      ensureDir(dir);
    }
  }

  private removeLegacyPlatformCopy(projectPath: string): void {
    const schemas = path.join(projectPath, 'openspec/schemas');
    if (fs.existsSync(schemas)) {
      fs.rmSync(schemas, { recursive: true, force: true });
    }
    const vocab = path.join(projectPath, 'openspec/workflow-vocabulary.yaml');
    if (fs.existsSync(vocab)) {
      fs.unlinkSync(vocab);
    }
    for (const rel of ['scripts/pipeline', 'scripts/lib']) {
      const abs = path.join(projectPath, rel);
      if (fs.existsSync(abs)) {
        fs.rmSync(abs, { recursive: true, force: true });
      }
    }
  }

  private installCiTemplate(projectPath: string): void {
    const dst = path.join(projectPath, 'scripts/ci/demo-e2e.template.sh');
    if (fs.existsSync(dst) && !this.options.force) {
      return;
    }
    const src = path.join(getRuntimeDir(), 'scripts/ci/demo-e2e.template.sh');
    if (!fs.existsSync(src)) {
      return;
    }
    copyPath(src, dst, { force: true });
    fs.chmodSync(dst, 0o755);
    console.log(chalk.green('[aiko init] scripts/ci/demo-e2e.template.sh'));
  }

  private installSchemas(projectPath: string): void {
    const srcRoot = getPackageSchemasDir();
    const dstRoot = path.join(projectPath, 'openspec/schemas');
    ensureDir(dstRoot);
    for (const lane of AIKO_SCHEMA_LANES) {
      const src = path.join(srcRoot, lane);
      const dst = path.join(dstRoot, lane);
      if (!fs.existsSync(src)) {
        throw new Error(`包内缺少 schema: ${lane}`);
      }
      if (fs.existsSync(dst)) {
        fs.rmSync(dst, { recursive: true, force: true });
      }
      copyPath(src, dst);
    }
    console.log(chalk.green(`[aiko init] openspec/schemas (${AIKO_SCHEMA_LANES.join(', ')})`));
  }

  private installWorkflowVocabulary(projectPath: string): void {
    const src = path.join(getRuntimeDir(), 'openspec/workflow-vocabulary.yaml');
    const dst = path.join(projectPath, 'openspec/workflow-vocabulary.yaml');
    if (!fs.existsSync(src)) {
      throw new Error(`缺少 runtime workflow-vocabulary: ${src}`);
    }
    copyPath(src, dst, { force: true });
    console.log(chalk.green('[aiko init] openspec/workflow-vocabulary.yaml'));
  }

  private installConfig(projectPath: string): void {
    const dst = path.join(projectPath, 'openspec/config.yaml');
    if (fs.existsSync(dst) && !this.options.force) {
      console.log(chalk.dim('[aiko init] config.yaml 已存在，跳过'));
      return;
    }
    const template = path.join(getRuntimeTemplatesDir(), 'config.consumer.yaml');
    if (!fs.existsSync(template)) {
      throw new Error(`缺少 config 模板: ${template}`);
    }
    copyPath(template, dst, { force: true });
    console.log(chalk.green('[aiko init] openspec/config.yaml'));
  }

  private installAgents(projectPath: string): void {
    const dst = path.join(projectPath, 'AGENTS.md');
    if (fs.existsSync(dst) && !this.options.force) {
      return;
    }
    const template = path.join(getRuntimeTemplatesDir(), 'AGENTS.minimal.md');
    if (!fs.existsSync(template)) {
      return;
    }
    copyPath(template, dst, { force: this.options.force });
    console.log(chalk.green('[aiko init] AGENTS.md'));
  }

  private installRuntimeScripts(projectPath: string): void {
    const srcScripts = path.join(getRuntimeDir(), 'scripts');
    const dstScripts = path.join(projectPath, 'scripts');
    if (!fs.existsSync(srcScripts)) {
      throw new Error(`缺少 runtime/scripts: ${srcScripts}`);
    }
    copyPath(srcScripts, dstScripts, { force: this.options.force ?? false });
    for (const sh of collectShellScripts(dstScripts)) {
      fs.chmodSync(sh, 0o755);
    }
    console.log(chalk.green('[aiko init] scripts/ (pipeline + workflow gate)'));
  }

  private printSuccess(projectPath: string): void {
    console.log();
    console.log(chalk.bold.green('Aiko 消费者项目初始化完成'));
    console.log();
    console.log('标准资产（schemas / vocabulary / pipeline）在 OpenSpec CLI 包内，随 npm 升级。');
    console.log('项目内仅保留 config、changes、specs、examples 与按需生成的 ci 脚本。');
    console.log();
    console.log('下一步:');
    console.log(`  cd ${projectPath}`);
    console.log('  安装 Claude plugin: aiko-openspec');
    console.log('  openspec new change <feature>-pd --schema pd-driven');
    console.log('  openspec aiko validate');
    console.log('  openspec aiko pipeline init --change <dev> --demo <demo-name>');
    console.log();
  }
}
