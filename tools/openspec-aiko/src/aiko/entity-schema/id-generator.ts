/**
 * 按 entityTypes.idGenerator 建议下一条实体 ID。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import type { EntityArtifactSchema } from './types.js';
import { extractEntityYamlBlocks } from './validate-block.js';
import { resolveEntityTypeDef, resolveEntityTypeKey } from './load.js';

const ENTITY_HEADING_RE = /^#{2,3}\s+([A-Z][\w-]+)\s*[：:]/;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function collectEntityIdsFromText(content: string): string[] {
  const ids = new Set<string>();
  for (const block of extractEntityYamlBlocks(content)) {
    ids.add(block.entityId);
  }
  for (const line of content.split('\n')) {
    const m = line.match(ENTITY_HEADING_RE);
    if (m) {
      ids.add(m[1]);
    }
  }
  return [...ids];
}

export function collectEntityIdsFromChangeDir(changeDir: string): string[] {
  const ids = new Set<string>();
  function walk(dir: string) {
    if (!fs.existsSync(dir)) {
      return;
    }
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory() && entry.name !== 'node_modules') {
        walk(abs);
        continue;
      }
      if (!/\.mdx?$/i.test(entry.name)) {
        continue;
      }
      try {
        for (const id of collectEntityIdsFromText(fs.readFileSync(abs, 'utf-8'))) {
          ids.add(id);
        }
      } catch {
        // skip unreadable
      }
    }
  }
  walk(changeDir);
  return [...ids];
}

export interface SuggestEntityIdOptions {
  /** idGenerator.template 中的占位符，如 { module: 'NLP', domain: 'NLP' } */
  vars?: Record<string, string>;
  /** 已有 ID 列表；缺省时仅基于 template 占位符 */
  existingIds?: string[];
}

/**
 * 根据 schema 中 idGenerator 规则建议下一条 ID。
 * 返回 null 表示缺少 generator 或占位符未填齐。
 */
export function suggestNextEntityId(
  entitySchema: EntityArtifactSchema,
  entityTypeKey: string,
  opts: SuggestEntityIdOptions = {}
): string | null {
  const typeDef = resolveEntityTypeDef(entitySchema, entityTypeKey);
  if (!typeDef?.idGenerator) {
    return null;
  }
  const gen = typeDef.idGenerator;
  const existingIds = opts.existingIds ?? [];
  const vars = { ...(opts.vars ?? {}) };

  if (gen.kind === 'sequence' && gen.prefix) {
    const width = gen.width ?? 3;
    const re = new RegExp(`^${escapeRegExp(gen.prefix)}(\\d+)$`);
    let max = 0;
    for (const id of existingIds) {
      const m = id.match(re);
      if (m) {
        max = Math.max(max, parseInt(m[1], 10));
      }
    }
    return `${gen.prefix}${String(max + 1).padStart(width, '0')}`;
  }

  if (gen.kind === 'template' && gen.template) {
    const template = gen.template;
    if (/\{seq\}/.test(template)) {
      let regexStr = '^' + escapeRegExp(template);
      for (const [key, value] of Object.entries(vars)) {
        regexStr = regexStr.replace(escapeRegExp(`{${key}}`), escapeRegExp(value));
      }
      regexStr = regexStr.replace(escapeRegExp('{seq}'), '(\\d+)');
      regexStr = regexStr.replace(/\\\{(\w+)\\\}/g, '[A-Z0-9_-]+');
      const re = new RegExp(regexStr);
      let maxSeq = 0;
      for (const id of existingIds) {
        const m = id.match(re);
        if (m?.[1]) {
          maxSeq = Math.max(maxSeq, parseInt(m[1], 10));
        }
      }
      let result = template;
      for (const [key, value] of Object.entries(vars)) {
        result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
      }
      result = result.replace(/\{seq\}/, String(maxSeq + 1).padStart(3, '0'));
      if (/\{\w+\}/.test(result)) {
        return null;
      }
      return result;
    }

    let result = template;
    for (const [key, value] of Object.entries(vars)) {
      result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
    }
    if (/\{\w+\}/.test(result)) {
      return null;
    }
    if (existingIds.includes(result)) {
      return null;
    }
    return result;
  }

  return null;
}

export function suggestNextEntityIdForEntity(
  entitySchema: EntityArtifactSchema,
  sampleEntityId: string,
  opts: SuggestEntityIdOptions = {}
): string | null {
  const typeKey = resolveEntityTypeKey(entitySchema, sampleEntityId);
  if (!typeKey) {
    return null;
  }
  return suggestNextEntityId(entitySchema, typeKey, opts);
}
