/**
 * `openspec aiko validate` — 校验 openspec/changes 下全部 active change。
 */

import fs from 'node:fs';
import path from 'node:path';

import { ValidateCommand } from '../commands/validate.js';
import { findAikoProjectRoot } from './package-paths.js';

const DEFAULT_VALIDATORS =
  'matrix,trace,entity-schema,ai-constraints,perf-budget,ssot,language,nfr-acceptance-coverage,glossary-usage,scenario-quality,id-uniqueness,dev-coverage,bundle-references';

export interface AikoValidateOptions {
  strict?: boolean;
  projectRoot?: string;
}

export class AikoValidateAllCommand {
  constructor(private readonly options: AikoValidateOptions = {}) {}

  async execute(): Promise<void> {
    const projectRoot = this.options.projectRoot ?? findAikoProjectRoot(process.cwd());
    if (!projectRoot) {
      throw new Error('未找到 Aiko 项目根（需要 openspec/config.yaml + openspec/changes/）');
    }

    const changesDir = path.join(projectRoot, 'openspec/changes');
    const changes = fs
      .readdirSync(changesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'archive' && !d.name.startsWith('.'))
      .map((d) => d.name)
      .filter((name) => fs.existsSync(path.join(changesDir, name, '.openspec.yaml')))
      .sort();

    if (changes.length === 0) {
      console.log('[aiko validate] 没有 active change 需要校验');
      return;
    }

    const prevValidators = process.env.AIKO_VALIDATORS;
    const prevCwd = process.cwd();
    if (!process.env.AIKO_VALIDATORS) {
      process.env.AIKO_VALIDATORS = DEFAULT_VALIDATORS;
    }

    try {
      process.chdir(projectRoot);
      const validator = new ValidateCommand();
      let failed = 0;
      console.log(`[aiko validate] 待校验 change: ${changes.length} 个`);
      for (const change of changes) {
        console.log(`\n[aiko validate] === ${change} ===`);
        const prevCode = process.exitCode;
        process.exitCode = 0;
        await validator.execute(change, {
          type: 'change',
          strict: this.options.strict ?? true,
          noInteractive: true,
          interactive: false,
        });
        if ((process.exitCode ?? 0) !== 0) {
          failed += 1;
        } else if (prevCode !== undefined) {
          process.exitCode = prevCode;
        }
      }

      console.log('\n[aiko validate] 汇总');
      console.log(`  通过: ${changes.length - failed} / ${changes.length}`);
      if (failed > 0) {
        process.exitCode = 1;
      }
    } finally {
      process.chdir(prevCwd);
      if (prevValidators === undefined) {
        delete process.env.AIKO_VALIDATORS;
      } else {
        process.env.AIKO_VALIDATORS = prevValidators;
      }
    }
  }
}
