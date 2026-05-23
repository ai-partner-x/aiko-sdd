/**
 * Pre-Archive Validator: 归档前完整性检查。
 *
 * @compat OpenSpec 1.3.x
 *
 * 触发条件(opt-in,默认关闭以避免对在编辑的 change 误报):
 *   - 环境变量 AIKO_PRE_ARCHIVE=1 / true,或
 *   - .openspec.yaml 含 status: ready-to-archive
 *
 * 校验范围(共 3 类):
 *
 *   A. **tasks.md 任务勾选完成度**(WARNING)
 *      统计 `- [ ]` 出现次数 > 0 即报警(允许保留未完成项,但需要显式自觉)。
 *      仅扫顶层 tasks.md(子目录 task 列表通常是 spec 内嵌示例,不计)。
 *
 *   B. **test-evidence.md 必填(m/l 档)**(ERROR / WARNING)
 *      m/l 档:test-evidence.md 必须存在且非空(ERROR)
 *      s/tech 档:存在则要求非空(WARNING),不存在不报错
 *      xs 档:不要求
 *
 *   C. **review-log.md 建议存在(s/tech/m/l 档)**(WARNING)
 *      升降档、SKIPPED-CONDITIONAL 决策必须在 review-log 留痕。
 *      xs 档不要求。
 *
 * 设计原则:
 *   - 默认关闭:正常 validate 不跑(避免对 in-progress change 误报)。
 *   - 严重度分档:m/l 档归档证据 ERROR;s/tech 档 WARNING;xs 档跳过。
 *   - 不依赖 OpenSpec 原 archive 命令,纯静态文件检查,任何时点可跑。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { ValidationIssue } from '../../core/validation/types.js';
import { resolveNamedArtifactFile } from '../artifact-sources.js';
import { AIKO_MESSAGES } from '../messages.js';
import type { AikoValidator, ValidatorContext } from '../validator-types.js';

// ── 配置 ──────────────────────────────────────────────────────────

/** 视为 "空内容" 的判定阈值(去掉空白后字符数) */
const EMPTY_CONTENT_THRESHOLD = 20;

/** xs 档不需要 review-log / test-evidence */
const NO_PROCESS_DOC_TIERS = new Set(['xs']);

// ── Validator 入口 ────────────────────────────────────────────────

export const preArchiveValidator: AikoValidator = {
  id: 'pre-archive',
  description:
    '归档前完整性检查(opt-in):tasks 已勾完、m/l 档 test-evidence 存在、review-log 留痕。',
  enabled(ctx: ValidatorContext): boolean {
    // 1. 环境变量优先
    const env = process.env.AIKO_PRE_ARCHIVE;
    if (env === '1' || env === 'true') return true;
    if (env === '0' || env === 'false') return false;

    // 2. metadata 中的 status 字段(扩展自定义,兼容未来 schema 升级)
    //    ready-to-archive / archived / archiving 都视为开启
    const metadata = ctx.metadata as Record<string, unknown>;
    const status = typeof metadata.status === 'string' ? metadata.status : '';
    if (/(^|\W)(ready-to-archive|archiving|archived)($|\W)/.test(status)) {
      return true;
    }

    return false;
  },
  run({ changeDir, metadata }: ValidatorContext): ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const changeType = metadata['change-type'];
    const schema = metadata.schema;

    // A. tasks.md 任务勾选完成度
    //    所有 schema 都校验(任何 change 都可能有 tasks)
    issues.push(...checkTasksCompleted(changeDir));

    // B. test-evidence.md
    //    仅对 test-driven schema 启用(test-evidence 是测试包的主笔件)。
    //    pd-driven / arch-driven / spec-driven-* 本身不承载 test-evidence,
    //    跨 change 协作时 test-evidence 落在配套的 test-driven change 里。
    if (schema === 'test-driven') {
      issues.push(...checkTestEvidence(changeDir, changeType));
    }

    // C. review-log.md(xs 档跳过)
    if (!NO_PROCESS_DOC_TIERS.has(changeType)) {
      issues.push(...checkReviewLog(changeDir, changeType));
    }

    return issues;
  },
};

// ── 单项检查 ──────────────────────────────────────────────────────

function checkTasksCompleted(changeDir: string): ValidationIssue[] {
  const tasks = resolveNamedArtifactFile(changeDir, 'tasks');
  if (!tasks) return [];

  let content: string;
  try {
    content = fs.readFileSync(tasks.absPath, 'utf-8');
  } catch {
    return [];
  }

  // 仅匹配行首(允许前导空白 + 列表标记)的未勾选 checkbox
  // 形如 "- [ ]" 或 "* [ ]" 或 "  - [ ]" 等
  const re = /^\s*[-*+]\s+\[ \]/gm;
  const matches = content.match(re);
  if (!matches || matches.length === 0) return [];

  return [
    {
      level: 'WARNING',
      path: tasks.relPath,
      message: AIKO_MESSAGES.PRE_ARCHIVE_TASKS_INCOMPLETE(tasks.relPath, matches.length),
    },
  ];
}

function checkTestEvidence(changeDir: string, changeType: string): ValidationIssue[] {
  if (changeType === 'xs') return []; // xs 档不要求

  const evidence = resolveNamedArtifactFile(changeDir, 'test-evidence');
  const exists = !!evidence;
  const isMandatory = changeType === 'm' || changeType === 'l';

  if (!exists) {
    if (isMandatory) {
      return [
        {
          level: 'ERROR',
          path: 'test-evidence.md',
          message: AIKO_MESSAGES.PRE_ARCHIVE_TEST_EVIDENCE_MISSING(changeType),
        },
      ];
    }
    // s / tech 档不存在不报错
    return [];
  }

  // 存在则检查是否为空
  let content = '';
  try {
    content = fs.readFileSync(evidence!.absPath, 'utf-8');
  } catch {
    return [];
  }
  // 去掉所有空白后字符数 < 阈值视为空
  const meaningful = content.replace(/\s+/g, '');
  if (meaningful.length < EMPTY_CONTENT_THRESHOLD) {
    return [
      {
        level: isMandatory ? 'ERROR' : 'WARNING',
        path: evidence!.relPath,
        message: AIKO_MESSAGES.PRE_ARCHIVE_TEST_EVIDENCE_EMPTY(evidence!.relPath),
      },
    ];
  }

  return [];
}

function checkReviewLog(changeDir: string, changeType: string): ValidationIssue[] {
  if (resolveNamedArtifactFile(changeDir, 'review-log')) return [];

  return [
    {
      level: 'WARNING',
      path: 'review-log.mdx',
      message: AIKO_MESSAGES.PRE_ARCHIVE_REVIEW_LOG_MISSING(changeType),
    },
  ];
}
