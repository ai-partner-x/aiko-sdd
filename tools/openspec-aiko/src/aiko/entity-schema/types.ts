/**
 * Entity Schema 类型定义（制品内 ## ID + yaml 块的字段规则）。
 */

import { parse as parseYaml } from 'yaml';
import { z } from 'zod';

export const FieldRoleSchema = z.enum(['metadata', 'body', 'system']);
export const FieldTypeSchema = z.enum([
  'entity-id',
  'enum',
  'string',
  'markdown',
  'predicate',
  'string-list',
  'entity-ref',
  'entity-ref-list',
  'object',
  'object-list',
  'number',
  'plantuml',
  'mermaid',
  'prototype',
  'table',
]);
export const FieldLayoutSchema = z.enum([
  'row',
  'block',
  'list',
  'code-block',
  'table',
  'badge',
  'readonly',
  'diagram-block',
  'iframe',
]);
export const FieldTierSchema = z.enum(['core', 'extended', 'full']);

export const FieldDefSchema = z.object({
  role: FieldRoleSchema,
  type: FieldTypeSchema,
  label: z.string().min(1),
  layout: FieldLayoutSchema.optional(),
  inline: z.boolean().optional(),
  readonly: z.boolean().optional(),
  values: z.array(z.string()).optional(),
  default: z.union([z.string(), z.number(), z.boolean()]).optional(),
  refPrefixes: z.array(z.string()).optional(),
  tier: FieldTierSchema.optional(),
  /** false（默认）：非空值须为可访问文件路径；与 tier=core 叠加时字段必填 */
  nullable: z.boolean().optional(),
  notes: z.string().optional(),
  itemFields: z.record(z.string(), z.object({
    type: FieldTypeSchema,
    label: z.string().optional(),
  })).optional(),
});

export const DetailSectionSchema = z.object({
  title: z.string().min(1),
  fields: z.array(z.string()).min(1),
});

export const EntityTypeDefSchema = z.object({
  label: z.string().min(1),
  idPattern: z.string().min(1),
  idGenerator: z.object({
    kind: z.enum(['template', 'sequence']),
    template: z.string().optional(),
    prefix: z.string().optional(),
    width: z.number().int().positive().optional(),
  }).optional(),
  extends: z.string().optional(),
  detailLayout: z.object({
    sections: z.array(DetailSectionSchema).min(1),
  }).optional(),
});

export const EntityArtifactSchemaSchema = z.object({
  artifact: z.string().min(1),
  version: z.number().int().positive(),
  description: z.string().optional(),
  layouts: z.record(z.string(), z.unknown()).optional(),
  entityTypes: z.record(z.string(), EntityTypeDefSchema).refine(
    obj => Object.keys(obj).length > 0,
    { message: 'At least one entityType required' }
  ),
  fields: z.record(z.string(), FieldDefSchema).refine(
    obj => Object.keys(obj).length > 0,
    { message: 'At least one field required' }
  ),
});

export type FieldDef = z.infer<typeof FieldDefSchema>;
export type EntityTypeDef = z.infer<typeof EntityTypeDefSchema>;
export type EntityArtifactSchema = z.infer<typeof EntityArtifactSchemaSchema>;

export class EntitySchemaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EntitySchemaValidationError';
  }
}

export function parseEntityArtifactSchema(yamlContent: string): EntityArtifactSchema {
  const parsed = parseYaml(yamlContent);
  const result = EntityArtifactSchemaSchema.safeParse(parsed);
  if (!result.success) {
    const errors = result.error.issues.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
    throw new EntitySchemaValidationError(`Invalid entity schema: ${errors}`);
  }
  return result.data;
}
