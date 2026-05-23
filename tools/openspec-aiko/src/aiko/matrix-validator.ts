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
 *   从 schema.yaml 的 generates 字段解析(如 vision.mdx、specs 目录 glob)。
 *   特例: specs 对应 specs/ 目录(存在则视为"存在")。
 *   pd-driven legacy .md 仍视为存在(向后兼容)。
 *
 * 重要: Aiko 的 4 角色 4 schema 设计意味着每个 change 只承载"本 schema 的制品"。
 *   因此校验范围必须按 layer 限定:
 *     pd-driven         → 只校验 layer === 'pd' 的 10 件
 *     arch-driven       → 只校验 layer === 'arch' 的 3 件
 *     spec-driven-*     → 只校验 layer === 'dev' 的 4 件
 *     test-driven       → 只校验 layer === 'test' 的 2 件
 *     其他 / 未知 schema → 校验全部 19 件(单 change 一体化项目)
 *
 * 注意: 本校验只看"文件是否存在",不看内容质量。内容质量靠
 *   src/core/validation/validator.ts 的 OpenSpec 原校验 + 后续批次的 artifact-content-validator。
 */

import type { ValidationIssue } from '../core/validation/types.js';
import {
  artifactExistsInChange,
  expectedArtifactPath,
} from './artifact-sources.js';
import {
  getTierMatrix,
  type ArtifactMatrixEntry,
  type ChangeType,
  type TierRule,
} from './tier-matrix.js';
import { AIKO_MESSAGES } from './messages.js';

/**
 * 根据 schema 名决定本次校验涵盖矩阵中的哪些 layer。
 *
 * 返回 null 表示"涵盖全部 layer"(单 change 一体化项目使用)。
 *
 * `spec-driven-*` 旧 alias 与新 `spec-driven` 都映射到 dev layer,
 * 以兼容存量 change。新建 change 推荐使用 `spec-driven` + 显式 change-type。
 */
function pickLayersForSchema(schemaName: string): Set<ArtifactMatrixEntry['layer']> | null {
  if (schemaName === 'pd-driven') return new Set(['pd']);
  if (schemaName === 'arch-driven') return new Set(['arch']);
  if (schemaName === 'test-driven') return new Set(['test']);
  if (schemaName === 'spec-driven') return new Set(['dev']);
  if (schemaName.startsWith('spec-driven-')) return new Set(['dev']);
  // 其他 schema(如自定义 fork)按"全部 layer"校验,让用户自己负责
  return null;
}

/**
 * 按矩阵校验指定 change 的制品集合。
 *
 * @param changeDir   change 目录绝对路径
 * @param changeType  当前 change 的档位
 * @param schemaName  当前 change 的 schema 名(用于按 layer 限定校验范围)
 * @param projectRoot 项目根(用于解析 openspec/schemas 下的 generates)
 * @returns           校验问题列表
 */
export function validateMatrixCompliance(
  changeDir: string,
  changeType: ChangeType,
  schemaName: string,
  projectRoot?: string
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const layers = pickLayersForSchema(schemaName);
  const matrix = getTierMatrix(projectRoot);

  for (const entry of matrix) {
    // 按 layer 限定: 只校验本 schema 涵盖的 layer
    if (layers !== null && !layers.has(entry.layer)) continue;

    const rule: TierRule = entry.rules[changeType];
    const exists = artifactExistsInChange(changeDir, entry.id, schemaName, projectRoot);
    const artifactPath = expectedArtifactPath(entry.id, schemaName, projectRoot);

    if (rule === 'required' && !exists) {
      issues.push({
        level: 'ERROR',
        path: artifactPath,
        message: AIKO_MESSAGES.MATRIX_REQUIRED_MISSING(changeType, entry.id),
      });
    }

    if (rule === 'skip' && exists) {
      issues.push({
        level: 'ERROR',
        path: artifactPath,
        message: AIKO_MESSAGES.MATRIX_SKIP_PRESENT(changeType, entry.id),
      });
    }

    if (rule === 'conditional' && exists) {
      // 存在即合规,但提示一下让 reviewer 确认触发条件确实成立
      issues.push({
        level: 'INFO',
        path: artifactPath,
        message: AIKO_MESSAGES.MATRIX_CONDITIONAL_INFO(changeType, entry.id),
      });
    }
  }

  return issues;
}
