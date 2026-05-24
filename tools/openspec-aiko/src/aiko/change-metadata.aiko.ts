/**
 * Aiko 扩展: ChangeMetadata 字段强制约束。
 *
 * @compat OpenSpec 1.3.x
 *   - 兼容并扩展 src/core/artifact-graph/types.ts:ChangeMetadataSchema 的字段。
 *   - 通过替换 src/utils/change-metadata.ts 的 import,让 OpenSpec CLI 校验时
 *     自动应用本扩展(包括 writeChangeMetadata / readChangeMetadata 流程)。
 *
 * 硬约束:
 *   1. change-type 字段必填,取值 ∈ {xs, s, tech, m, l}。
 *   2. tech 档不应配 pd-driven。
 *
 * **历史约束(已废弃)**:
 *   旧版本要求 `schema=spec-driven-<X>` 后缀必须 = `change-type`。
 *   现在开发层统一 `schema: spec-driven`,档位仅由 `change-type` 表达。
 *   旧 alias (spec-driven-xs/s/tech/m/l) 仍兼容,但不再校验后缀一致。
 */

import { z } from 'zod';
import { AIKO_MESSAGES } from './messages.js';

/** Aiko 5 档定义。详见 docs/agile-tiers.md。 */
export const AikoChangeType = z.enum(['xs', 's', 'tech', 'm', 'l'], {
  message: AIKO_MESSAGES.CHANGE_TYPE_REQUIRED,
});
export type AikoChangeTypeValue = z.infer<typeof AikoChangeType>;

/** Aiko 字段三档(项目规模),用于决定每个制品填多少字段。 */
export const AikoScale = z.enum(['small', 'medium', 'large']);
export type AikoScaleValue = z.infer<typeof AikoScale>;

/** 制品包状态机。详见 docs/master-design.md §7.4.2。 */
export const AikoStatus = z.enum([
  'draft',
  'in-progress',
  'in-review',
  'approved',
  'rejected',
  'ready-to-archive',
  'archived',
]);
export type AikoStatusValue = z.infer<typeof AikoStatus>;

/** 状态来源:本地手动 or 远端同步(aiko-ide)。 */
export const AikoStatusSource = z.enum(['local', 'remote']);
export type AikoStatusSourceValue = z.infer<typeof AikoStatusSource>;

/** 制品包关联引用(PD/Test/Arch 包引用)。 */
export const AikoReference = z.object({
  type: z.enum(['pd', 'test', 'arch', 'dev']),
  change: z.string().min(1),
});
export type AikoReferenceValue = z.infer<typeof AikoReference>;

/** 执行流水线节点（dev 包 aiko.pipeline.node）。详见 docs/pipeline-state.md */
export const AikoPipelineNode = z.enum([
  'dor',
  'impl',
  'tdd',
  'e2e_gen',
  'e2e_run',
  'evidence',
  'ready',
]);
export type AikoPipelineNodeValue = z.infer<typeof AikoPipelineNode>;

export const AikoPipelineHistoryEntry = z.object({
  node: AikoPipelineNode,
  at: z.string().min(1),
  by: z.string().min(1),
  gate: z.string().optional(),
  exit: z.number().int().optional(),
});

export const AikoPipelineConfig = z.object({
  node: AikoPipelineNode.default('dor'),
  history: z.array(AikoPipelineHistoryEntry).default([]),
  demo: z.string().min(1).optional(),
  'e2e-gate': z.string().min(1).optional(),
});

export const AikoExtensionConfig = z
  .object({
    'pd-package': z.literal('none').optional(),
    pipeline: AikoPipelineConfig.optional(),
  })
  .passthrough();

export type AikoExtensionConfigValue = z.infer<typeof AikoExtensionConfig>;

/**
 * 扩展后的 ChangeMetadata schema。
 *
 * 字段:
 * - schema, created: 与 OpenSpec 原 schema 字段一致(向后兼容)。
 * - change-type: Aiko 必填,5 档之一。
 * - scale: Aiko 选填,默认 medium。
 * - summary: Aiko 选填,简短描述。
 * - references: Aiko 选填,关联文档 / 规范链接。
 *
 * 跨字段约束:
 * - change-type=tech 时 schema 不能为 pd-driven(工程主导,无产品需求)。
 *
 * **已废弃**:
 * - 旧约束「schema=spec-driven-<X> 后缀必须 = change-type」不再校验。
 *   开发层统一 schema=spec-driven,档位由 change-type 决定。
 */
export const AikoChangeMetadataSchema = z
  .object({
    // ── OpenSpec 原字段(保留) ──────────────────────────────────────
    schema: z.string().min(1, { message: 'schema is required' }),
    created: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, {
        message: 'created must be YYYY-MM-DD format',
      })
      .optional(),

    // ── Aiko 扩展字段 ────────────────────────────────────────────
    'change-type': AikoChangeType,
    scale: AikoScale.optional(),
    summary: z.string().max(500).optional(),
    references: z.union([
      z.array(z.string()),
      z.array(AikoReference),
    ]).optional(),

    // ── 状态与协作字段(§7.4) ────────────────────────────────────
    status: AikoStatus.optional().default('draft'),
    'status-source': AikoStatusSource.optional().default('local'),
    'status-endpoint': z.string().url().nullable().optional(),
    'last-synced': z.string().optional(),
    group: z.string().min(1).optional(),  // 统一归档组 ID
    /** 需求类型 workflow profile（openspec/config.yaml#aiko.workflowProfiles 键名） */
    workflowProfile: z.string().min(1).optional(),
    /** Git 合流模型（openspec/config.yaml#aiko.gitPaths 键名） */
    gitPath: z.string().min(1).optional(),
    aiko: AikoExtensionConfig.optional(),
  })
  .superRefine((data, ctx) => {
    // 跨字段约束: tech 档为工程主导,不应配 pd-driven
    if (data['change-type'] === 'tech' && data.schema === 'pd-driven') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['change-type'],
        message: AIKO_MESSAGES.TECH_INCOMPATIBLE_WITH_PD,
      });
    }

    // 注: 旧约束「spec-driven-<X> 后缀必须 = change-type」已废弃。
    //     开发层 SSoT 收拢到 schema=spec-driven + change-type tag,
    //     不再校验后缀一致。spec-driven-* 旧 alias 仍可工作。
  });

export type AikoChangeMetadata = z.infer<typeof AikoChangeMetadataSchema>;
