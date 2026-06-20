/**
 * 按 entity schema 校验单个 YAML 实体块。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { parse as parseYaml } from 'yaml';

import type { EntityArtifactSchema, FieldDef } from './types.js';
import { resolveEntityTypeDef, resolveEntityTypeKey } from './load.js';
import { lintDiagramSource } from './diagram-lint.js';

export interface EntityBlockIssue {
  field?: string;
  message: string;
}

export interface ValidateEntityBlockOptions {
  enforceCoreTier?: boolean;
  /** 项目根；提供时对 prototype 非空值做文件存在性校验 */
  projectRoot?: string;
  /** 制品源文件所在目录，用于解析相对路径 */
  sourceFileDir?: string;
}

const PROJECT_ROOT_REL_PREFIX = /^(examples|openspec|docs|scripts)\//;

const ENTITY_HEADING_RE = /^#{2,3}\s+([A-Z][\w-]+)\s*[：:]/;

export function extractEntityYamlBlocks(content: string): Array<{
  entityId: string;
  line: number;
  data: Record<string, unknown>;
}> {
  const lines = content.split('\n');
  const blocks: Array<{ entityId: string; line: number; data: Record<string, unknown> }> = [];

  for (let i = 0; i < lines.length; i++) {
    const headingMatch = lines[i].match(ENTITY_HEADING_RE);
    if (!headingMatch) {
      continue;
    }
    const entityId = headingMatch[1];
    let j = i + 1;
    while (j < lines.length && lines[j].trim() === '') {
      j++;
    }
    if (j >= lines.length || !/^```ya?ml\s*$/i.test(lines[j].trim())) {
      continue;
    }
    j++;
    const yamlLines: string[] = [];
    while (j < lines.length && !/^```\s*$/.test(lines[j].trim())) {
      yamlLines.push(lines[j]);
      j++;
    }
    if (j >= lines.length) {
      continue;
    }
    let data: Record<string, unknown> = {};
    try {
      const parsed = parseYaml(yamlLines.join('\n'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      blocks.push({ entityId, line: i + 1, data: {} });
      continue;
    }
    blocks.push({ entityId, line: i + 1, data });
    i = j;
  }
  return blocks;
}

function asString(v: unknown): string | null {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return null;
}

function extractPrototypeSrc(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    const src = asString((value as Record<string, unknown>).src);
    if (!src) {
      return null;
    }
    const trimmed = src.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  return null;
}

function resolvePrototypePath(rawPath: string, projectRoot: string, sourceFileDir?: string): string {
  if (path.isAbsolute(rawPath)) {
    return rawPath;
  }
  if (PROJECT_ROOT_REL_PREFIX.test(rawPath)) {
    return path.resolve(projectRoot, rawPath);
  }
  if (sourceFileDir) {
    return path.resolve(sourceFileDir, rawPath);
  }
  return path.resolve(projectRoot, rawPath);
}

function isAccessiblePrototypeFile(filePath: string): boolean {
  try {
    fs.accessSync(filePath, fs.constants.R_OK);
    return fs.statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function validateFieldValue(
  fieldKey: string,
  def: FieldDef,
  value: unknown,
  ctx: ValidateEntityBlockOptions = {}
): EntityBlockIssue[] {
  const issues: EntityBlockIssue[] = [];
  if (value === undefined || value === null) {
    return issues;
  }

  switch (def.type) {
    case 'entity-id': {
      const s = asString(value);
      if (!s) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为字符串 ID。` });
      }
      break;
    }
    case 'enum': {
      const s = asString(value);
      if (!s) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为 enum 字符串。` });
        break;
      }
      if (def.values && !def.values.includes(s)) {
        issues.push({
          field: fieldKey,
          message: `字段 "${fieldKey}" 取值 "${s}" 不在允许范围 [${def.values.join(', ')}] 内。`,
        });
      }
      break;
    }
    case 'string':
    case 'markdown':
    case 'predicate': {
      if (asString(value) === null) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为字符串。` });
      }
      break;
    }
    case 'number': {
      if (typeof value !== 'number') {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为数字。` });
      }
      break;
    }
    case 'string-list':
    case 'entity-ref-list': {
      if (!Array.isArray(value)) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为字符串数组。` });
        break;
      }
      for (const item of value) {
        if (asString(item) === null) {
          issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 数组项应为字符串。` });
          break;
        }
      }
      if (def.type === 'entity-ref-list' && def.refPrefixes && Array.isArray(value)) {
        for (const item of value) {
          const s = asString(item);
          if (s && !def.refPrefixes.some(p => s.startsWith(`${p}-`) || s.startsWith(p))) {
            issues.push({
              field: fieldKey,
              message: `引用 "${s}" 不符合前缀 [${def.refPrefixes.join(', ')}]。`,
            });
          }
        }
      }
      break;
    }
    case 'entity-ref': {
      const s = asString(value);
      if (!s) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为实体引用字符串。` });
        break;
      }
      if (def.refPrefixes && !def.refPrefixes.some(p => s.startsWith(`${p}-`) || s.startsWith(p))) {
        issues.push({
          field: fieldKey,
          message: `引用 "${s}" 不符合前缀 [${def.refPrefixes.join(', ')}]。`,
        });
      }
      break;
    }
    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为对象。` });
      }
      break;
    }
    case 'object-list':
    case 'table': {
      if (!Array.isArray(value)) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为对象数组。` });
        break;
      }
      for (const item of value) {
        if (typeof item !== 'object' || item === null || Array.isArray(item)) {
          issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 数组项应为对象。` });
          break;
        }
      }
      break;
    }
    case 'plantuml':
    case 'mermaid': {
      const s = asString(value);
      if (!s || s.trim().length === 0) {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为非空 diagram 源码字符串。` });
        break;
      }
      const kind = def.type === 'plantuml' ? 'plantuml' : 'mermaid';
      for (const li of lintDiagramSource(kind, s)) {
        const hint = li.hint ? ` ${li.hint}` : '';
        issues.push({
          field: fieldKey,
          message: `${li.message}${hint}`,
        });
      }
      break;
    }
    case 'prototype': {
      const nullable = def.nullable ?? false;
      if (typeof value === 'string') {
        if (!value.trim()) {
          if (!nullable) {
            issues.push({ field: fieldKey, message: `prototype 路径不能为空（nullable=false）。` });
          }
          break;
        }
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        const src = asString((value as Record<string, unknown>).src);
        if (!src || !src.trim()) {
          issues.push({
            field: fieldKey,
            message: nullable
              ? `prototype 对象含 src 时不得为空字符串。`
              : `prototype 对象必须含非空 src 路径（nullable=false）。`,
          });
          break;
        }
      } else {
        issues.push({ field: fieldKey, message: `字段 "${fieldKey}" 应为路径字符串或 { src, height? } 对象。` });
        break;
      }

      const src = extractPrototypeSrc(value);
      if (src && ctx.projectRoot) {
        const resolved = resolvePrototypePath(src, ctx.projectRoot, ctx.sourceFileDir);
        if (!isAccessiblePrototypeFile(resolved)) {
          issues.push({
            field: fieldKey,
            message: `prototype 路径 "${src}" 无法访问（解析为 ${resolved}，文件不存在或不可读）。`,
          });
        }
      }
      break;
    }
    default:
      break;
  }
  return issues;
}

export function validateEntityYamlBlock(
  entitySchema: EntityArtifactSchema,
  entityId: string,
  data: Record<string, unknown>,
  opts: ValidateEntityBlockOptions = {}
): EntityBlockIssue[] {
  const issues: EntityBlockIssue[] = [];
  const typeKey = resolveEntityTypeKey(entitySchema, entityId);
  if (!typeKey) {
    issues.push({ message: `实体 ID "${entityId}" 不匹配任何 entityTypes.idPattern。` });
    return issues;
  }

  const yamlId = asString(data.id);
  if (yamlId && yamlId !== entityId) {
    issues.push({ field: 'id', message: `标题 ID "${entityId}" 与 yaml id "${yamlId}" 不一致。` });
  }

  for (const [fieldKey, rawValue] of Object.entries(data)) {
    const def = entitySchema.fields[fieldKey];
    if (!def) {
      issues.push({ field: fieldKey, message: `未在 entity schema 中定义的字段 "${fieldKey}"。` });
      continue;
    }
    issues.push(...validateFieldValue(fieldKey, def, rawValue, opts));
  }

  if (opts.enforceCoreTier) {
    const typeDef = resolveEntityTypeDef(entitySchema, typeKey);
    const sectionFields = typeDef?.detailLayout?.sections.flatMap((s: { fields: string[] }) => s.fields) ?? Object.keys(entitySchema.fields);
    const seen = new Set<string>(sectionFields);
    for (const fieldKey of seen) {
      const def = entitySchema.fields[fieldKey];
      if (!def || def.tier !== 'core') {
        continue;
      }
      if (def.role === 'metadata' && fieldKey === 'id') {
        continue;
      }
      const val = data[fieldKey];
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        issues.push({ field: fieldKey, message: `core 字段 "${fieldKey}" 缺失或为空。` });
      }
    }
  }

  return issues;
}
