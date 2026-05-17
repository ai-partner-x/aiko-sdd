/**
 * Aiko 扩展: ChangeMetadata 字段强制约束。
 *
 * @compat OpenSpec 1.3.x
 *   - 兼容并扩展 src/core/artifact-graph/types.ts:ChangeMetadataSchema 的字段。
 *   - 通过替换 src/utils/change-metadata.ts 的 import,让 OpenSpec CLI 校验时
 *     自动应用本扩展(包括 writeChangeMetadata / readChangeMetadata 流程)。
 *
 * 第一批硬约束:
 *   1. change-type 字段必填,取值 ∈ {xs, s, tech, m, l}。
 *   2. schema 后缀与 change-type 一致(仅 spec-driven-* 系列)。
 *   3. tech 档不应配 pm-driven。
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
 * - schema=spec-driven-<X> 与 change-type=<X> 必须一致。
 * - change-type=tech 时 schema 不能为 pm-driven。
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
    references: z.array(z.string()).optional(),
  })
  .superRefine((data, ctx) => {
    // 跨字段约束 1: schema 后缀与 change-type 一致(仅 spec-driven-* 系列)
    if (data.schema.startsWith('spec-driven-')) {
      const suffix = data.schema.slice('spec-driven-'.length);
      if (suffix !== data['change-type']) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['schema'],
          message: AIKO_MESSAGES.SCHEMA_TYPE_SUFFIX_MISMATCH(
            data.schema,
            data['change-type'],
            suffix
          ),
        });
      }
    }

    // 跨字段约束 2: tech 档为工程主导,不应配 pm-driven
    if (data['change-type'] === 'tech' && data.schema === 'pm-driven') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['change-type'],
        message: AIKO_MESSAGES.TECH_INCOMPATIBLE_WITH_PM,
      });
    }
  });

export type AikoChangeMetadata = z.infer<typeof AikoChangeMetadataSchema>;
