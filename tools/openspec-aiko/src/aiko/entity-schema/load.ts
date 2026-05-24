/**
 * 从 schema 包加载 entity schema 文件。
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { resolveSchema, getSchemaDir } from '../../core/artifact-graph/resolver.js';
import type { EntityArtifactSchema, EntityTypeDef } from './types.js';
import { parseEntityArtifactSchema } from './types.js';

const entitySchemaCache = new Map<string, EntityArtifactSchema>();

function cacheKey(schemaName: string, relPath: string, projectRoot?: string): string {
  return `${projectRoot ?? ''}:${schemaName}:${relPath}`;
}

export function loadEntityArtifactSchemaFile(
  schemaDir: string,
  relPath: string
): EntityArtifactSchema {
  const absPath = path.join(schemaDir, relPath);
  const content = fs.readFileSync(absPath, 'utf-8');
  return parseEntityArtifactSchema(content);
}

export function loadEntityArtifactSchemaForArtifact(
  schemaName: string,
  artifactId: string,
  projectRoot?: string
): EntityArtifactSchema | null {
  const schema = resolveSchema(schemaName, projectRoot);
  const artifact = schema.artifacts.find(a => a.id === artifactId);
  if (!artifact?.entitySchema) {
    return null;
  }
  const key = cacheKey(schemaName, artifact.entitySchema, projectRoot);
  const cached = entitySchemaCache.get(key);
  if (cached) {
    return cached;
  }
  const schemaDir = getSchemaDir(schemaName, projectRoot);
  if (!schemaDir) {
    return null;
  }
  const parsed = loadEntityArtifactSchemaFile(schemaDir, artifact.entitySchema);
  entitySchemaCache.clear();
  entitySchemaCache.set(key, parsed);
  return parsed;
}

export function clearEntitySchemaCache(): void {
  entitySchemaCache.clear();
}

/**
 * 解析 entityType 定义，合并 extends 链上的 detailLayout / idGenerator。
 */
export function resolveEntityTypeDef(
  entitySchema: EntityArtifactSchema,
  typeKey: string,
  visited: Set<string> = new Set()
): EntityTypeDef | null {
  const def = entitySchema.entityTypes[typeKey];
  if (!def) {
    return null;
  }
  if (visited.has(typeKey)) {
    return def;
  }
  visited.add(typeKey);
  if (!def.extends) {
    return def;
  }
  const parent = resolveEntityTypeDef(entitySchema, def.extends, visited);
  if (!parent) {
    return def;
  }
  return {
    ...parent,
    ...def,
    label: def.label,
    idPattern: def.idPattern,
    detailLayout: def.detailLayout ?? parent.detailLayout,
    idGenerator: def.idGenerator ?? parent.idGenerator,
  };
}

export function resolveEntityTypeKey(
  entitySchema: EntityArtifactSchema,
  entityId: string
): string | null {
  for (const key of Object.keys(entitySchema.entityTypes)) {
    const def = entitySchema.entityTypes[key];
    if (!def) continue;
    try {
      if (new RegExp(def.idPattern).test(entityId)) {
        return key;
      }
    } catch {
      // invalid pattern in schema — skip
    }
  }
  return null;
}

export function metadataFieldKeys(entitySchema: EntityArtifactSchema): Set<string> {
  const keys = new Set<string>();
  for (const key of Object.keys(entitySchema.fields)) {
    const def = entitySchema.fields[key];
    if (!def) continue;
    if (def.role === 'metadata' || def.role === 'system') {
      keys.add(key);
    }
  }
  return keys;
}
