/**
 * Aiko Validator 接口与 Registry 类型定义。
 *
 * @compat OpenSpec 1.3.x
 *
 * 设计目标:
 *   - 每条硬约束 = 一个独立 Validator 实现(单文件 + 单 ID)。
 *   - Validator 之间互不依赖,可独立启用 / 禁用。
 *   - applyAikoChangeDirRules 自动遍历 registry,无需修改总入口。
 *   - Fail-soft: 单个 Validator 抛错不影响其他 Validator,也不影响 OpenSpec 原校验。
 *
 * 加新硬约束的步骤(参 src/aiko/README.md):
 *   1. 新建 src/aiko/<topic>-validator.ts,导出实现 AikoValidator 接口的对象。
 *   2. 在 src/aiko/registry.ts 的 VALIDATORS 数组里加一行 import + 注册。
 *   3. 在 src/aiko/messages.ts 加错误消息常量(可选)。
 *   4. npm run build。
 */

import type { ValidationIssue } from '../core/validation/types.js';
import type { AikoChangeMetadata } from './change-metadata.aiko.js';

/**
 * 单个 Validator 运行时拿到的上下文。
 *
 * 由 applyAikoChangeDirRules 在调用前组装,所有 Validator 共享同一份。
 * Validator 可以扩展自己的字段,但不应修改 ctx 内容(immutable 原则)。
 */
export interface ValidatorContext {
  /** change 目录绝对路径 */
  readonly changeDir: string;

  /** 项目根目录(若已知;跨 change 引用校验需要) */
  readonly projectRoot?: string;

  /**
   * 已 zod-parse 的 .openspec.yaml metadata。
   *
   * 重要: 进入 Validator 前,applyAikoChangeDirRules 已经做过 metadata gate,
   *       所以这里保证非 null 且字段合法(含 change-type / schema 等)。
   */
  readonly metadata: AikoChangeMetadata;
}

/**
 * 单个 Aiko 硬约束的统一实现接口。
 *
 * 例: matrixValidator 校验 19×5 矩阵; 后续 traceValidator 校验跨制品 ID 引用。
 */
export interface AikoValidator {
  /**
   * 稳定的 Validator ID(kebab-case)。
   * 用于:
   *   - CLI 过滤:`AIKO_VALIDATORS=matrix,trace` 仅启用指定 Validator
   *   - 错误消息归因:debug 模式下可在 path 前加 `[<id>]` 标记来源
   *   - 单元测试目标定位
   */
  readonly id: string;

  /**
   * 简短描述(中文,1-2 句话说明本 Validator 校验什么)。
   */
  readonly description: string;

  /**
   * 运行校验。
   *
   * 约定:
   *   - 不应抛错(抛错由 registry 安全捕获,不影响其他 Validator)。
   *   - 若不适用本 change,返回 [] 即可。
   *   - 返回的 ValidationIssue 不需要标 source,registry 可统一处理。
   *
   * @returns 校验问题列表(可能为空)
   */
  run(ctx: ValidatorContext): ValidationIssue[];

  /**
   * 是否对当前 change 启用本 Validator(可选)。
   *
   * 例:
   *   - aiConstraintsValidator 仅当 metadata 含 AI 能力声明时启用
   *   - traceValidator 仅当 projectRoot 已知时启用
   *
   * 未实现时默认 true(总是启用)。
   */
  enabled?(ctx: ValidatorContext): boolean;
}

/**
 * 安全运行单个 Validator,不让它的异常影响其他 Validator 或 OpenSpec 原校验。
 *
 * 异常会被转成 ERROR 级 issue 返回,path 标 `aiko-validator/<id>` 以便定位。
 */
export function safeRunValidator(
  validator: AikoValidator,
  ctx: ValidatorContext
): ValidationIssue[] {
  try {
    if (validator.enabled && !validator.enabled(ctx)) {
      return [];
    }
    return validator.run(ctx);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return [
      {
        level: 'ERROR',
        path: `aiko-validator/${validator.id}`,
        message: `Aiko Validator "${validator.id}" 内部错误: ${msg}`,
      },
    ];
  }
}

/**
 * 解析环境变量 AIKO_VALIDATORS,得到允许运行的 Validator ID 集合。
 *
 *   未设置        → null,表示运行全部
 *   "matrix"     → Set { 'matrix' }
 *   "matrix,trace" → Set { 'matrix', 'trace' }
 *   "" / 无效    → null
 *
 * 用于 debug 与渐进式启用新 Validator。
 */
export function getEnabledValidatorIds(): Set<string> | null {
  const raw = process.env.AIKO_VALIDATORS;
  if (!raw) return null;
  const ids = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (ids.length === 0) return null;
  return new Set(ids);
}
