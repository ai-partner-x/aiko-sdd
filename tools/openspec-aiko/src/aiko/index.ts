/**
 * Aiko 扩展层公共入口。
 *
 * @compat OpenSpec 1.3.x
 *
 * 本模块暴露给 OpenSpec 原文件调用的稳定 API:
 *   - AikoChangeMetadataSchema / AikoChangeMetadata  扩展后的 metadata zod schema
 *   - readAikoChangeMetadataLoose                   读取 .openspec.yaml 但不抛错(用于 validate hook)
 *   - applyAikoChangeDirRules                       校验单个 change 目录
 *   - isAikoEnabled                                 项目是否启用 Aiko 扩展(由 config.yaml: aiko.enabled 控制)
 *
 * 设计原则:
 *   - Fail-soft: 任何 Aiko 校验崩溃必须返回空数组而不是抛错,以避免阻塞 OpenSpec 原校验。
 *   - Opt-in: Aiko 扩展默认关闭,需要项目显式在 config.yaml 中启用,以保持向后兼容。
 *   - 调用方负责用 try-catch 包裹本模块导出的函数(详见 // AIKO-PATCH: 注释)。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { ValidationIssue } from '../core/validation/types.js';

import {
  AikoChangeMetadataSchema,
  type AikoChangeMetadata,
  type AikoChangeTypeValue,
  type AikoScaleValue,
} from './change-metadata.aiko.js';
import { AIKO_MESSAGES } from './messages.js';
import { VALIDATORS } from './registry.js';
import {
  getEnabledValidatorIds,
  safeRunValidator,
  type ValidatorContext,
} from './validator-types.js';

// ── Re-exports(供 OpenSpec 原文件 import) ──────────────────────
export {
  AikoChangeMetadataSchema,
  AikoChangeType,
  AikoScale,
  type AikoChangeMetadata,
  type AikoChangeTypeValue,
  type AikoScaleValue,
} from './change-metadata.aiko.js';
export {
  TIER_MATRIX,
  getTierMatrix,
  getTierRule,
  listArtifactsByRule,
  clearTierMatrixCache,
  type ArtifactMatrixEntry,
  type ArtifactLayer,
  type ChangeType,
  type TierRule,
} from './tier-matrix.js';
export { validateMatrixCompliance } from './matrix-validator.js';
export { AIKO_MESSAGES } from './messages.js';
export {
  resolveBundle,
  applyBundleMetadata,
  applyPackageMetadata,
  buildInitialBundleFields,
  getExpectedReferences,
  slugForRole,
  slugsForGroup,
  referencesEqual,
  loadReferenceTemplatesSync,
  DEFAULT_REFERENCE_TEMPLATES,
  type FeatureBundle,
  type PackageRole,
  type FeatureSlugs,
} from './feature-bundle.js';
// Validator Registry 公共 API(供单元测试 / debug 工具使用):
export { VALIDATORS } from './registry.js';
export {
  type AikoValidator,
  type ValidatorContext,
  safeRunValidator,
  getEnabledValidatorIds,
} from './validator-types.js';
export {
  resolveEntityTypeDef,
  loadEntityArtifactSchemaForArtifact,
  loadEntityArtifactSchemaFile,
  resolveEntityTypeKey,
  metadataFieldKeys,
  clearEntitySchemaCache,
} from './entity-schema/load.js';
export {
  suggestNextEntityId,
  suggestNextEntityIdForEntity,
  collectEntityIdsFromChangeDir,
  collectEntityIdsFromText,
  type SuggestEntityIdOptions,
} from './entity-schema/id-generator.js';
export {
  lintDiagramSource,
  lintPlantumlSource,
  lintMermaidSource,
  lintDiagramSourceAsync,
  formatDiagramLintMessage,
  type DiagramKind,
  type DiagramLintIssue,
} from './entity-schema/diagram-lint.js';
export {
  lintDiagramFieldsInFile,
  formatFileDiagramLintReport,
  type FileDiagramLintResult,
} from './entity-schema/lint-file-diagrams.js';

// ── Opt-in 开关(向后兼容) ────────────────────────────────────────

/**
 * 检测项目是否启用 Aiko 扩展。
 *
 * 启用条件(任一满足):
 *   1. openspec/config.yaml 含 aiko.enabled: true
 *   2. openspec/config.yaml 含顶层字段 aiko: true
 *   3. 环境变量 AIKO_OPENSPEC_ENABLED=1 或 true
 *
 * 默认: 不启用(保持 OpenSpec 原行为,确保向后兼容)。
 *
 * @param projectRoot 项目根目录(含 openspec/ 子目录的路径)
 */
export function isAikoEnabled(projectRoot: string): boolean {
  // 1. 环境变量(优先)
  const env = process.env.AIKO_OPENSPEC_ENABLED;
  if (env === '1' || env === 'true') return true;
  if (env === '0' || env === 'false') return false;

  // 2. 项目 config.yaml
  const configPath = path.join(projectRoot, 'openspec', 'config.yaml');
  const configPathYml = path.join(projectRoot, 'openspec', 'config.yml');
  const cfgFile = fs.existsSync(configPath) ? configPath : (fs.existsSync(configPathYml) ? configPathYml : null);
  if (!cfgFile) return false;

  try {
    const raw = parseYaml(fs.readFileSync(cfgFile, 'utf-8')) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return false;

    // 顶层字段 aiko: true(简化形式)
    if (raw.aiko === true) return true;

    // aiko.enabled: true(标准形式)
    const aiko = raw.aiko;
    if (aiko && typeof aiko === 'object' && (aiko as { enabled?: unknown }).enabled === true) {
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

// ── 默认值推导 ────────────────────────────────────────────────────

/**
 * Aiko 自定义 schema 是否要求 spec delta?
 *
 * 规则:
 *   - 统一 `spec-driven`:由 change-type 决定(xs/tech=skip → false, s/m/l=required → true)
 *   - 旧 alias `spec-driven-xs` / `spec-driven-tech`:false(specs 矩阵为 skip)
 *   - 旧 alias `spec-driven-s/m/l`:true(specs 矩阵为 required)
 *   - pd-driven / arch-driven / test-driven:false(不产 spec delta)
 *   - 未知 schema(用户自定义 fork):按 OpenSpec 默认行为(true,要求 delta)
 *
 * 注: 新 schema=spec-driven 时,本函数无法仅靠 schema 名判断,
 *     默认返回 true(要求 delta);上层应改为传入 change-type,详见
 *     `schemaRequiresDeltaForChange(schemaName, changeType)`。
 */
export function schemaRequiresDelta(schemaName: string): boolean {
  // xs / tech 档旧 alias:1-3 件套,无 spec
  if (schemaName === 'spec-driven-xs') return false;
  if (schemaName === 'spec-driven-tech') return false;
  // s / m / l 旧 alias 必须有 spec
  if (schemaName.startsWith('spec-driven')) return true;
  // 其他 Aiko schema(pd/arch/test)
  if (schemaName === 'pd-driven' || schemaName === 'arch-driven' || schemaName === 'test-driven') {
    return false;
  }
  // 未知 schema(用户自定义 fork)按 OpenSpec 默认行为(true,要求 delta)
  return true;
}

/**
 * 配对 schema + change-type 判断是否需要 spec delta。
 *
 * 优先用本函数(传 change-type),仅在拿不到 change-type 时回退到 `schemaRequiresDelta`。
 */
export function schemaRequiresDeltaForChange(
  schemaName: string,
  changeType: AikoChangeTypeValue
): boolean {
  if (schemaName === 'spec-driven') {
    return changeType === 's' || changeType === 'm' || changeType === 'l';
  }
  return schemaRequiresDelta(schemaName);
}

/**
 * 判断给定 schema 是否属于开发层(dev lane)。
 *
 * 主路径只识别 `spec-driven`。`spec-driven-*` 旧 alias 已删除,
 * 但本函数仍保留 startsWith 兜底,以便外部系统(如 Collab 中旧绑定)发来的
 * 旧 schema 名仍能被识别为 dev layer,Validator 给出合适的提示。
 */
export function isDevSchema(schemaName: string): boolean {
  return schemaName === 'spec-driven' || schemaName.startsWith('spec-driven-');
}

/** PD 层 schema 判断。 */
export function isPdSchema(schemaName: string): boolean {
  return schemaName === 'pd-driven';
}

/** 架构层 schema 判断。 */
export function isArchSchema(schemaName: string): boolean {
  return schemaName === 'arch-driven';
}

/** 测试层 schema 判断。 */
export function isTestSchema(schemaName: string): boolean {
  return schemaName === 'test-driven';
}

/**
 * 过滤 OpenSpec 原 delta 校验产生的"No deltas found"错误。
 *
 * 用于 pd-driven / arch-driven / test-driven 等不产出 spec delta 的 schema。
 * 这些 schema 的 change 应该跑 Aiko 矩阵校验,而不是 OpenSpec 原 delta 校验。
 */
export function filterDeltaErrors(issues: ValidationIssue[]): ValidationIssue[] {
  return issues.filter((issue) => {
    if (issue.level !== 'ERROR') return true;
    // OpenSpec 原 delta 缺失错误的 message 关键字
    const msg = issue.message;
    if (msg.includes('Change must have at least one delta')) return false;
    if (msg.includes('No delta sections found')) return false;
    return true;
  });
}

/**
 * 从 schema 名推导 Aiko change-type(仅用于 .openspec.yaml 缺 change-type 时的兜底默认)。
 *
 * 规则:
 *   - spec-driven-<X>(旧 alias) → <X>(若 X ∈ {xs, s, tech, m, l})
 *   - spec-driven / pd-driven / arch-driven / test-driven / 任意 fork → 'm'(标准档默认)
 *
 * 推荐: 新建 change 应在 .openspec.yaml 显式声明 change-type,
 *       不依赖本函数推导(尤其新统一的 spec-driven 无法从 schema 名得出档位)。
 */
export function inferChangeTypeFromSchema(schemaName: string): AikoChangeTypeValue {
  const match = schemaName.match(/^spec-driven-(xs|s|tech|m|l)$/);
  if (match) {
    return match[1] as AikoChangeTypeValue;
  }
  return 'm';
}

/**
 * 从 change-type 推导默认 scale。
 *
 * 规则:
 *   xs    → small
 *   s     → small
 *   tech  → small
 *   m     → medium(默认)
 *   l     → large
 */
export function inferScaleFromChangeType(changeType: AikoChangeTypeValue): AikoScaleValue {
  switch (changeType) {
    case 'xs':
    case 's':
    case 'tech':
      return 'small';
    case 'l':
      return 'large';
    case 'm':
    default:
      return 'medium';
  }
}

/**
 * 推导 Aiko metadata 字段默认值。
 *
 * 给 createChange 等创建场景调用,确保新 change 一开始就具备 Aiko 硬约束所需字段。
 *
 * @param schemaName  当前选择的 schema 名
 * @param overrides   显式传入的字段(优先于推导)
 */
export function inferAikoMetadataDefaults(
  schemaName: string,
  overrides: { changeType?: AikoChangeTypeValue; scale?: AikoScaleValue } = {}
): { changeType: AikoChangeTypeValue; scale: AikoScaleValue } {
  const changeType = overrides.changeType ?? inferChangeTypeFromSchema(schemaName);
  const scale = overrides.scale ?? inferScaleFromChangeType(changeType);
  return { changeType, scale };
}

// ── 内部 helper ──────────────────────────────────────────────────

const METADATA_FILENAME = '.openspec.yaml';

/**
 * 宽松读取 change 目录下的 .openspec.yaml,只返回 zod parse 成功的部分。
 *
 * 与 src/utils/change-metadata.ts:readChangeMetadata 不同,本函数:
 *   - 不抛错,任何失败都返回 null
 *   - 不校验 schema 是否存在(避免与 OpenSpec 自己的 schema 校验重复报错)
 *
 * 用于 validate 命令的 hook 场景(在 OpenSpec 原校验完成后再补 Aiko 校验)。
 */
export function readAikoChangeMetadataLoose(changeDir: string): AikoChangeMetadata | null {
  const metaPath = path.join(changeDir, METADATA_FILENAME);
  if (!fs.existsSync(metaPath)) return null;

  let raw: unknown;
  try {
    const content = fs.readFileSync(metaPath, 'utf-8');
    raw = parseYaml(content);
  } catch {
    return null;
  }

  const parsed = AikoChangeMetadataSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

/**
 * 仅读取 schema 字段(不做 Aiko 严格校验)。
 *
 * 用于 delta 过滤判断: 即使 .openspec.yaml 缺少 change-type 等 Aiko 必填字段,
 * 仍能根据 schema 名决定要不要过滤 OpenSpec 原 delta 错误。
 */
export function readSchemaFromMetadata(changeDir: string): string | null {
  const metaPath = path.join(changeDir, METADATA_FILENAME);
  if (!fs.existsSync(metaPath)) return null;

  try {
    const content = fs.readFileSync(metaPath, 'utf-8');
    const raw = parseYaml(content) as { schema?: unknown } | null;
    if (raw && typeof raw.schema === 'string' && raw.schema.length > 0) {
      return raw.schema;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * 当 .openspec.yaml 完全缺失或无法读取时,如何报告?
 *
 * 业务约束: AGENTS.md §0 要求所有 change 必须显式声明 change-type。
 *           因此 .openspec.yaml 缺失即视为违反硬约束,返回 ERROR。
 */
function reportMissingMetadata(changeDir: string): ValidationIssue[] {
  const metaPath = path.join(changeDir, METADATA_FILENAME);

  if (!fs.existsSync(metaPath)) {
    return [
      {
        level: 'ERROR',
        path: METADATA_FILENAME,
        message: `${METADATA_FILENAME} 缺失。${AIKO_MESSAGES.CHANGE_TYPE_REQUIRED}`,
      },
    ];
  }

  // 文件存在但 zod 校验失败,跑一次严格 parse 拿到详细错误
  let raw: unknown;
  try {
    const content = fs.readFileSync(metaPath, 'utf-8');
    raw = parseYaml(content);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [
      {
        level: 'ERROR',
        path: METADATA_FILENAME,
        message: `${METADATA_FILENAME} YAML 解析失败: ${msg}`,
      },
    ];
  }

  const parsed = AikoChangeMetadataSchema.safeParse(raw);
  if (parsed.success) return [];

  return parsed.error.issues.map((issue) => ({
    level: 'ERROR' as const,
    path: METADATA_FILENAME + (issue.path.length ? `:${issue.path.join('.')}` : ''),
    message: issue.message,
  }));
}

/**
 * Aiko 单 change 目录扩展校验入口。
 *
 * 调用方(例如 validate 命令)在 OpenSpec 原校验完成后调用本函数补充 Aiko 校验。
 *
 * 工作流程:
 *   1. 读取 + zod 校验 .openspec.yaml,失败直接返回 metadata 错误(门禁式)。
 *   2. 组装 ValidatorContext,遍历 VALIDATORS 逐个运行。
 *   3. 单个 Validator 抛错被 safeRunValidator 转成 issue,不影响其他 Validator。
 *
 * 启用 / 禁用单个 Validator:
 *   - 环境变量 AIKO_VALIDATORS=matrix,trace 仅运行指定 Validator。
 *   - Validator 自身的 enabled() 钩子按 ctx 判断是否运行。
 *
 * Fail-soft 保证:
 *   - 本函数不抛错,任何内部异常都转成 ERROR 级 issue 返回。
 *   - 调用方仍应用 try-catch 包裹以保证最严格的隔离。
 *
 * @param changeDir   change 目录绝对路径
 * @param projectRoot 项目根目录(可选,用于跨 change 引用类校验)
 * @returns           校验问题列表(可能为空)
 */
// ── 流转为中心的校验模式(flow mode) ────────────────────────────────
//
// config.yaml 的 aiko.validation.mode: flow 时,关掉「格式类」Validator,
// 只跑「流转类」(制品齐全 + trace 闭环 + 顺序 + 覆盖)。让单个制品(如 PRD)
// 的内部格式随项目自由,不被 entity-yaml / predicate 等格式校验卡住。

/** flow 模式下默认关闭的「格式类」Validator id。 */
const FLOW_MODE_DISABLED = new Set<string>(['entity-schema', 'perf-budget']);

/**
 * 读 openspec/config.yaml 的 aiko.validation,得到要关闭的 Validator id 集合。
 *   - mode: flow       → 关闭 FLOW_MODE_DISABLED(格式类)
 *   - disabled: [...]  → 额外手动关闭的 id
 * 读不到 / 出错 → 空集合(回到严格模式,向后兼容)。
 */
function getConfigDisabledValidatorIds(changeDir: string): Set<string> {
  const disabled = new Set<string>();
  try {
    const cfgPath = path.join(changeDir, '..', '..', 'config.yaml');
    const cfg = parseYaml(fs.readFileSync(cfgPath, 'utf-8')) as
      | { aiko?: { validation?: { mode?: string; disabled?: unknown } } }
      | null;
    const v = cfg?.aiko?.validation;
    if (v?.mode === 'flow') {
      for (const id of FLOW_MODE_DISABLED) disabled.add(id);
    }
    if (Array.isArray(v?.disabled)) {
      for (const id of v.disabled) disabled.add(String(id));
    }
  } catch {
    // 读不到 config → 严格模式
  }
  return disabled;
}

export function applyAikoChangeDirRules(
  changeDir: string,
  projectRoot?: string
): ValidationIssue[] {
  try {
    // 1. 门禁: .openspec.yaml 必须存在且字段合法
    const metadata = readAikoChangeMetadataLoose(changeDir);
    if (!metadata) {
      return reportMissingMetadata(changeDir);
    }

    // 2. 组装上下文,跑全部已注册 Validator
    const ctx: ValidatorContext = { changeDir, projectRoot, metadata };
    const allowedIds = getEnabledValidatorIds();
    const disabledIds = getConfigDisabledValidatorIds(changeDir);
    const issues: ValidationIssue[] = [];

    for (const validator of VALIDATORS) {
      if (allowedIds && !allowedIds.has(validator.id)) continue;
      if (disabledIds.has(validator.id)) continue;
      issues.push(...safeRunValidator(validator, ctx));
    }

    return issues;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [
      {
        level: 'ERROR',
        path: 'aiko-extension',
        message: `Aiko 扩展校验内部错误: ${msg}`,
      },
    ];
  }
}
