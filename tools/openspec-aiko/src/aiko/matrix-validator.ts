/**
 * Aiko 矩阵校验器: 按 change-type 检查制品集合是否符合 19×5 矩阵。
 *
 * @compat OpenSpec 1.3.x
 *
 * 校验规则:
 *   - required 的制品必须存在(缺失 → ERROR)。
 *   - skip 的制品不应存在(存在 → ERROR,提示升档)。
 *   - conditional 的制品按"是否存在"放过,但记 INFO 提示主笔人确认触发条件。
 *   - optional 的制品不报。
 *
 * 制品到文件的映射规则:
 *   制品 id <artifact> 对应 change 目录下 <artifact>.md。
 *   特例: specs 对应 specs/ 目录(存在则视为"存在")。
 *
 * 重要: Aiko 的 4 角色 4 schema 设计意味着每个 change 只承载"本 schema 的制品"。
 *   因此校验范围必须按 layer 限定:
 *     pm-driven         → 只校验 layer === 'pm' 的 10 件
 *     arch-driven       → 只校验 layer === 'arch' 的 3 件
 *     spec-driven-*     → 只校验 layer === 'dev' 的 4 件
 *     test-driven       → 只校验 layer === 'test' 的 2 件
 *     其他 / 未知 schema → 校验全部 19 件(单 change 一体化项目)
 *
 * 注意: 本校验只看"文件是否存在",不看内容质量。内容质量靠
 *   src/core/validation/validator.ts 的 OpenSpec 原校验 + 后续批次的 artifact-content-validator。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import type { ValidationIssue } from '../core/validation/types.js';
import {
  TIER_MATRIX,
  type ArtifactMatrixEntry,
  type ChangeType,
  type TierRule,
} from './tier-matrix.js';
import { AIKO_MESSAGES } from './messages.js';

/**
 * 根据 schema 名决定本次校验涵盖矩阵中的哪些 layer。
 *
 * 返回 null 表示"涵盖全部 layer"(单 change 一体化项目使用)。
 */
function pickLayersForSchema(schemaName: string): Set<ArtifactMatrixEntry['layer']> | null {
  if (schemaName === 'pm-driven') return new Set(['pm']);
  if (schemaName === 'arch-driven') return new Set(['arch']);
  if (schemaName === 'test-driven') return new Set(['test']);
  if (schemaName.startsWith('spec-driven-')) return new Set(['dev']);
  if (schemaName === 'spec-driven') return new Set(['dev']);
  // 其他 schema(如自定义 fork)按"全部 layer"校验,让用户自己负责
  return null;
}

/**
 * 检查指定制品是否在 change 目录中存在。
 *
 * 制品 id → 文件路径:
 *   - 'specs' → 'specs/' 目录(任何子文件即视为存在)
 *   - 其他    → '<id>.md'
 */
function artifactExists(changeDir: string, artifactId: string): boolean {
  if (artifactId === 'specs') {
    const specsDir = path.join(changeDir, 'specs');
    if (!fs.existsSync(specsDir) || !fs.statSync(specsDir).isDirectory()) {
      return false;
    }
    // 至少有一个子目录或文件即视为存在
    try {
      const entries = fs.readdirSync(specsDir);
      return entries.length > 0;
    } catch {
      return false;
    }
  }
  const filePath = path.join(changeDir, `${artifactId}.md`);
  return fs.existsSync(filePath) && fs.statSync(filePath).isFile();
}

/**
 * 按矩阵校验指定 change 的制品集合。
 *
 * @param changeDir   change 目录绝对路径
 * @param changeType  当前 change 的档位
 * @param schemaName  当前 change 的 schema 名(用于按 layer 限定校验范围)
 * @returns           校验问题列表
 */
export function validateMatrixCompliance(
  changeDir: string,
  changeType: ChangeType,
  schemaName: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const layers = pickLayersForSchema(schemaName);

  for (const entry of TIER_MATRIX) {
    // 按 layer 限定: 只校验本 schema 涵盖的 layer
    if (layers !== null && !layers.has(entry.layer)) continue;

    const rule: TierRule = entry.rules[changeType];
    const exists = artifactExists(changeDir, entry.id);

    if (rule === 'required' && !exists) {
      issues.push({
        level: 'ERROR',
        path: `${entry.id}.md`,
        message: AIKO_MESSAGES.MATRIX_REQUIRED_MISSING(changeType, entry.id),
      });
    }

    if (rule === 'skip' && exists) {
      issues.push({
        level: 'ERROR',
        path: `${entry.id}.md`,
        message: AIKO_MESSAGES.MATRIX_SKIP_PRESENT(changeType, entry.id),
      });
    }

    if (rule === 'conditional' && exists) {
      // 存在即合规,但提示一下让 reviewer 确认触发条件确实成立
      issues.push({
        level: 'INFO',
        path: `${entry.id}.md`,
        message: AIKO_MESSAGES.MATRIX_CONDITIONAL_INFO(changeType, entry.id),
      });
    }
  }

  return issues;
}
